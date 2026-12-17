/* ==========================================================================
   VVS-kalkulatorer. Laget av Mads Fjærem.
   Uavhengig implementasjon basert på anerkjente ingeniørformler og standarder.
   Ikke kopiert fra eller tilknyttet vvskalkulatorer.no.
   ========================================================================== */

function round(x, d){ if(d===undefined) d=2; if(x===null||x===undefined||isNaN(x)) return x; const f=Math.pow(10,d); return Math.round((x+Number.EPSILON)*f)/f; }
function clamp(x,a,b){ return Math.max(a,Math.min(b,x)); }

/* Vanntetthet (Kell 1975), kg/m3, T i °C, gyldig ca. 0–150°C */
function vannTetthet(T){
  const num = 999.83952 + 16.945176*T -7.9870401e-3*T*T -46.170461e-6*Math.pow(T,3) +105.56302e-9*Math.pow(T,4) -280.54253e-12*Math.pow(T,5);
  const den = 1 + 16.879850e-3*T;
  return num/den;
}

/* Lineær interpolasjon i en tabell [[x0,y0],[x1,y1],...] (x stigende) */
function interpTabell(tabell, x){
  if(x<=tabell[0][0]) return tabell[0][1];
  if(x>=tabell[tabell.length-1][0]) return tabell[tabell.length-1][1];
  for(let i=0;i<tabell.length-1;i++){
    const [x0,y0]=tabell[i], [x1,y1]=tabell[i+1];
    if(x>=x0 && x<=x1){ const t=(x-x0)/(x1-x0); return y0+t*(y1-y0); }
  }
  return null;
}

/* Enkel SVG-linjediagram-generator (ingen eksterne biblioteker) */
function svgLineChart(seriesArr, opts){
  opts = opts||{};
  const w = opts.w||520, h = opts.h||220, pad=40;
  let allX=[], allY=[];
  seriesArr.forEach(s=>s.points.forEach(p=>{allX.push(p.x); allY.push(p.y);}));
  const minX=Math.min(...allX), maxX=Math.max(...allX);
  let minY=Math.min(...allY,0), maxY=Math.max(...allY);
  if(minY===maxY){minY-=1;maxY+=1;}
  const sx = x => pad + (x-minX)/(maxX-minX||1)*(w-2*pad);
  const sy = y => h-pad - (y-minY)/(maxY-minY||1)*(h-2*pad);
  let svg = `<svg class="mini-chart" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;
  svg += `<line x1="${pad}" y1="${h-pad}" x2="${w-pad}" y2="${h-pad}" stroke="#C9D8DA" stroke-width="1"/>`;
  svg += `<line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h-pad}" stroke="#C9D8DA" stroke-width="1"/>`;
  const colors = ["#0D3A45","#12A096","#D98A00"];
  seriesArr.forEach((s,i)=>{
    const pts = s.points.map(p=>`${sx(p.x)},${sy(p.y)}`).join(" ");
    svg += `<polyline points="${pts}" fill="none" stroke="${colors[i%colors.length]}" stroke-width="2.5"/>`;
  });
  svg += `<text x="${pad}" y="${h-12}" font-family="Schibsted Grotesk, sans-serif" font-size="11" fill="#0D3A45">${opts.xlabel||""}</text>`;
  svg += `<text x="${pad}" y="${pad-10}" font-family="Schibsted Grotesk, sans-serif" font-size="11" fill="#0D3A45">${opts.ylabel||""}</text>`;
  svg += `</svg>`;
  return svg;
}

const CALCULATORS = [];

/* ==================== VENTILASJON ==================== */

CALCULATORS.push({
  id:"kanal", cat:"Ventilasjon", title:"Kanaldimensjonering",
  desc:"Beregner kanaldiameter for sirkulær kanal ut fra luftmengde og ønsket lufthastighet, samt trykkfall per meter.",
  inputs:[
    {key:"q", label:"Luftmengde", unit:"l/s", def:150, min:1},
    {key:"v", label:"Ønsket lufthastighet", unit:"m/s", def:5, min:0.5, step:0.1,
      hjelp:"Vanlig 3–5 m/s i hovedkanaler, 1,5–3 m/s i stikkledninger for å begrense støy."}
  ],
  calc(v){
    const q = v.q/1000;
    const A = q/v.v;
    const d = Math.sqrt(4*A/Math.PI)*1000;
    const rho=1.2, lambda=0.02;
    const dp = lambda/(d/1000) * (rho*v.v*v.v)/2;
    return {
      results:[
        {label:"Beregnet innvendig diameter", value:round(d,0), unit:"mm"},
        {label:"Nærmeste standard kanaldimensjon", value:naermesteStandardKanal(d), unit:"mm"},
        {label:"Tverrsnittareal", value:round(A*10000,0), unit:"cm²"},
        {label:"Trykkfall (rett kanal, glatt stål)", value:round(dp,2), unit:"Pa/m"}
      ],
      note:"Trykkfall er forenklet beregnet med Darcy-Weisbach (λ≈0,02 for galvanisert stålkanal) og tar ikke hensyn til bend, avgreninger eller spjeld. Bruk produsentens nomogram for endelig dimensjonering."
    };
  }
});
function naermesteStandardKanal(d){
  const std=[80,100,125,140,160,180,200,224,250,280,315,355,400,450,500,560,630,710,800,900,1000,1120,1250];
  let best=std[0];
  std.forEach(s=>{ if(s>=d && (best<d || s<best)) best=s; });
  if(best<d) best = std[std.length-1];
  return best;
}

CALCULATORS.push({
  id:"fuktigluft", cat:"Ventilasjon", title:"Fuktig luft",
  desc:"Psykrometriske beregninger: metningstrykk, duggpunkt og fuktighetsinnhold ut fra temperatur og relativ fuktighet.",
  inputs:[
    {key:"T", label:"Lufttemperatur", unit:"°C", def:20, step:0.5},
    {key:"RH", label:"Relativ fuktighet", unit:"%", def:50, min:1, max:100}
  ],
  calc(v){
    const es = 6.1094*Math.exp(17.625*v.T/(v.T+243.04));
    const e = v.RH/100*es;
    const p=1013.25;
    const x = 0.622*e/(p-e);
    const gamma = Math.log(v.RH/100) + 17.625*v.T/(243.04+v.T);
    const Td = 243.04*gamma/(17.625-gamma);
    return {
      results:[
        {label:"Metningstrykk (es)", value:round(es,2), unit:"hPa"},
        {label:"Faktisk damptrykk (e)", value:round(e,2), unit:"hPa"},
        {label:"Fuktighetsinnhold (x)", value:round(x*1000,2), unit:"g/kg tørr luft"},
        {label:"Duggpunkt", value:round(Td,1), unit:"°C"}
      ],
      note:"Beregnet med Magnus-formelen ved standard atmosfæretrykk (1013,25 hPa). Ved annen høyde over havet/trykk vil verdiene avvike noe."
    };
  }
});

CALCULATORS.push({
  id:"co2", cat:"Ventilasjon", title:"CO₂-nivå i inneluft",
  desc:"Beregner stasjonært CO₂-nivå i et rom ut fra personbelastning og luftmengde (massebalanse).",
  inputs:[
    {key:"n", label:"Antall personer", unit:"stk", def:4, min:0},
    {key:"G", label:"CO₂-produksjon per person", unit:"l/h", def:20, min:1,
      hjelp:"20 l/h er en vanlig verdi for stillesittende voksen (lett aktivitet gir høyere verdi)."},
    {key:"Q", label:"Tilluftmengde", unit:"l/s", def:20, min:0.1},
    {key:"Cout", label:"CO₂-nivå uteluft", unit:"ppm", def:420}
  ],
  calc(v){
    const Q = v.Q/1000;
    const Gm3s = v.n*(v.G/1000)/3600;
    const C = v.Cout + (Gm3s/Q)*1e6;
    let vurdering;
    if(C<1000) vurdering="God luftkvalitet (< 1000 ppm, iht. vanlig anbefaling for skoler/kontor).";
    else if(C<1400) vurdering="Akseptabel, men bør vurderes økt luftmengde ved lengre opphold.";
    else vurdering="Høyt nivå — vurder økt luftmengde eller behovsstyrt ventilasjon.";
    return {
      results:[
        {label:"Stasjonært CO₂-nivå", value:round(C,0), unit:"ppm"}
      ],
      note: vurdering + " Beregningen forutsetter fullt omrørt luft og konstant belastning (steady state)."
    };
  }
});

CALCULATORS.push({
  id:"garasjevent", cat:"Ventilasjon", title:"Garasjeventilasjon",
  desc:"Nødvendig luftmengde for lukket parkeringsgarasje basert på volum og valgt luftskifte per time.",
  inputs:[
    {key:"A", label:"Gulvareal", unit:"m²", def:500, min:1},
    {key:"h", label:"Takhøyde", unit:"m", def:2.5, min:2, step:0.1},
    {key:"ach", label:"Luftskifte (ACH)", unit:"1/h", def:6, min:1, step:0.5,
      hjelp:"Typisk 3–6 luftskifter/time for normal drift; høyere ved brann-/røykventilasjon (egen dimensjonering)."}
  ],
  calc(v){
    const V = v.A*v.h;
    const m3h = V*v.ach;
    const ls = m3h/3.6;
    return {
      results:[
        {label:"Garasjevolum", value:round(V,0), unit:"m³"},
        {label:"Nødvendig luftmengde", value:round(m3h,0), unit:"m³/h"},
        {label:"Nødvendig luftmengde", value:round(ls,0), unit:"l/s"}
      ],
      note:"Faktisk krav til luftskifte og CO/NO₂-grenseverdier følger av TEK17 §13-3, NS 3931 og eventuell kommunal/brannteknisk føring — sjekk alltid gjeldende krav for det aktuelle bygget."
    };
  }
});

CALCULATORS.push({
  id:"battvent", cat:"Ventilasjon", title:"Ventilasjon av ladestasjoner",
  desc:"Fortynningsbasert overslag for ventilasjon av lukkede ladeanlegg for elbil/batteri, basert på valgt luftskifte.",
  inputs:[
    {key:"V", label:"Rom-/anleggsvolum", unit:"m³", def:150, min:1},
    {key:"ach", label:"Ønsket luftskifte", unit:"1/h", def:6, min:1, step:0.5,
      hjelp:"Verdi må hentes fra gjeldende veileder for anlegget (DSB, brannvesenets krav, leverandørens dokumentasjon) — ikke en fastsatt norm."}
  ],
  calc(v){
    const m3h = v.V*v.ach;
    return {
      results:[
        {label:"Nødvendig luftmengde", value:round(m3h,0), unit:"m³/h"},
        {label:"Nødvendig luftmengde", value:round(m3h/3.6,0), unit:"l/s"}
      ],
      note:"Dette er en generell fortynningsberegning, ikke en fastsatt bransjenorm. Krav til luftmengde ved lading av batterier (avgassing/gassopphopning) skal alltid dimensjoneres etter gjeldende veileder og leverandørens anvisninger."
    };
  }
});

CALCULATORS.push({
  id:"firksirk", cat:"Ventilasjon", title:"Overgang firkant–rund",
  desc:"Beregner hydraulisk ekvivalent rund diameter for en rektangulær kanal (lik trykkfall-metode, ASHRAE).",
  inputs:[
    {key:"a", label:"Kanalbredde (a)", unit:"mm", def:300, min:10},
    {key:"b", label:"Kanalhøyde (b)", unit:"mm", def:200, min:10}
  ],
  calc(v){
    const De = 1.30*Math.pow(v.a*v.b,0.625)/Math.pow(v.a+v.b,0.25);
    return {
      results:[
        {label:"Ekvivalent rund diameter", value:round(De,0), unit:"mm"},
        {label:"Nærmeste standard kanaldimensjon", value:naermesteStandardKanal(De), unit:"mm"}
      ],
      note:"Basert på ASHRAE sin formel for hydraulisk ekvivalent diameter ved lik trykkfall (equal friction method)."
    };
  }
});

CALCULATORS.push({
  id:"sjaktvent", cat:"Ventilasjon", title:"Røykventilasjon av sjakter",
  desc:"Overslag over naturlig røykgasstrøm gjennom en sjakt drevet av oppdrift (skorsteinseffekt).",
  inputs:[
    {key:"A", label:"Fri åpningsareal", unit:"m²", def:1.0, min:0.05, step:0.05},
    {key:"H", label:"Sjakthøyde (drivende trykkhøyde)", unit:"m", def:20, min:1},
    {key:"Ti", label:"Røykgasstemperatur", unit:"°C", def:300, min:50},
    {key:"Ta", label:"Omgivelsestemperatur", unit:"°C", def:20},
    {key:"Cd", label:"Utstrømningskoeffisient (Cd)", unit:"–", def:0.6, min:0.3, max:1, step:0.05}
  ],
  calc(v){
    const TiK = v.Ti+273.15, TaK=v.Ta+273.15;
    const g=9.81;
    const dT = TiK-TaK;
    const Q = v.Cd*v.A*Math.sqrt(2*g*v.H*Math.max(dT,0)/TaK);
    const rho = 1.2*TaK/TiK;
    const massestrom = Q*rho;
    return {
      results:[
        {label:"Volumstrøm (oppdriftsdrevet)", value:round(Q,2), unit:"m³/s"},
        {label:"Volumstrøm", value:round(Q*3600,0), unit:"m³/h"},
        {label:"Massestrøm (overslag)", value:round(massestrom,2), unit:"kg/s"}
      ],
      note:"Forenklet beregning av skorsteinseffekt (buoyancy-driven flow). Reelle anlegg påvirkes også av vindtrykk, motstand i kanalnettet og branndynamikk — dette er et overslag, ikke en fullstendig CFD- eller branntekniske dimensjonering."
    };
  }
});

/* ==================== SANITÆR ==================== */

CALCULATORS.push({
  id:"avlop", cat:"Sanitær", title:"Avløp – dimensjonering",
  desc:"Dimensjonerende spillvannsmengde etter forbruksenhet-metoden (NS-EN 12056-2), og kapasitetskontroll av valgt rørdimensjon.",
  inputs:[
    {key:"sumDU", label:"Sum forbruksenheter (DU)", unit:"DU", def:6, min:0.1, step:0.1,
      hjelp:"Typiske DU-verdier: WC 2,0 · dusj 0,8 · håndvask 0,5 · kjøkkenvask 0,8 · vaskemaskin 0,8 (iht. NS-EN 12056-2, tabellverdier kan variere noe med utgave)."},
    {key:"K", label:"Belastningstype (K-faktor)", unit:"", type:"select", def:0.5, options:[
      {v:0.5, l:"Bolig – periodisk bruk (K=0,5)"},
      {v:0.7, l:"Hotell/kontor – hyppig bruk (K=0,7)"},
      {v:1.0, l:"Sykehus/lab – nær kontinuerlig bruk (K=1,0)"},
      {v:1.2, l:"Spesialanlegg – kontinuerlig bruk (K=1,2)"}
    ]},
    {key:"DN", label:"Valgt rørdimensjon (innv.)", unit:"mm", def:110, min:20},
    {key:"S", label:"Fall på ledning", unit:"‰ (promille)", def:20, min:1,
      hjelp:"Vanlig minimumsfall for spillvannsledning er ofte 10–20‰ avhengig av dimensjon — sjekk VA-norm/prosjekteringsanvisning."}
  ],
  calc(v){
    const Qww = v.K*Math.sqrt(v.sumDU);
    const D = v.DN/1000, S = v.S/1000, n=0.011; // n: glatt plastrør
    const fyll = 0.5; // kontrollberegning ved halvfullt rør (vanlig prosjekteringskriterium for selvfall)
    const theta = 2*Math.acos(1-2*fyll);
    const A = (D*D/8)*(theta-Math.sin(theta));
    const P = D*theta/2;
    const R = A/P;
    const Qkap = (1/n)*A*Math.pow(R,2/3)*Math.sqrt(S)*1000; // l/s
    const vHast = (Qkap/1000)/A;
    const ok = Qkap>=Qww;
    return {
      results:[
        {label:"Dimensjonerende spillvannsmengde (Qww)", value:round(Qww,2), unit:"l/s"},
        {label:"Kapasitet valgt dimensjon ved halvfullt rør", value:round(Qkap,2), unit:"l/s"},
        {label:"Hastighet ved halvfullt rør", value:round(vHast,2), unit:"m/s"}
      ],
      note:"Kapasitet er beregnet med Manning-formelen for et halvfylt sirkulært rør (n=0,011, glatt plastrør) — et vanlig prosjekteringskriterium for selvfallsledninger. Kontroller mot faktisk rørmateriale og krav i gjeldende VA-norm.",
      warn: ok? null : "Valgt dimensjon har mindre kapasitet enn dimensjonerende mengde ved halvfullt rør — vurder større dimensjon eller brattere fall."
    };
  }
});

function berederFormel(){/* placeholder for organisering, se under */}

CALCULATORS.push({
  id:"beredenkel", cat:"Sanitær", title:"Beredere – enkel",
  desc:"Enkel dimensjonering av varmtvannsbereder: nødvendig volum og oppvarmingstid ut fra antall personer.",
  inputs:[
    {key:"n", label:"Antall personer/brukere", unit:"stk", def:4, min:1},
    {key:"behov", label:"Døgnbehov varmtvann per person", unit:"l/døgn", def:50, min:5,
      hjelp:"Vanlig overslagsverdi for bolig er 40–60 l/person/døgn ved 60°C."},
    {key:"P", label:"Beslektet effekt (element/varmekilde)", unit:"kW", def:3, min:0.5, step:0.1},
    {key:"Tkald", label:"Kaldtvannstemperatur", unit:"°C", def:8},
    {key:"Tsett", label:"Settpunkt bereder", unit:"°C", def:65}
  ],
  calc(v){
    const V = v.n*v.behov;
    const dT = v.Tsett - v.Tkald;
    const t = (V*4.19*dT)/(v.P*3600); // timer, cp vann ~4,19 kJ/kgK, 1 l ≈ 1 kg
    return {
      results:[
        {label:"Anbefalt beredervolum", value:round(V,0), unit:"liter"},
        {label:"Oppvarmingstid fra kaldt til settpunkt", value:round(t,1), unit:"timer"}
      ],
      note:"Grovt overslag basert på energibalanse (ingen varmetap fra tank er medregnet). For nøyaktig dimensjonering, se «Beredere – avansert»."
    };
  }
});

CALCULATORS.push({
  id:"beredkompl", cat:"Sanitær", title:"Beredere – avansert",
  desc:"Dimensjonering med varmetap fra tank, blandevann og kontinuerlig tappekapasitet ved gitt effekt.",
  inputs:[
    {key:"Vtank", label:"Tankvolum", unit:"liter", def:200, min:10},
    {key:"P", label:"Installert effekt", unit:"kW", def:3, min:0.3, step:0.1},
    {key:"Tkald", label:"Kaldtvannstemperatur", unit:"°C", def:8},
    {key:"Tsett", label:"Settpunkt bereder", unit:"°C", def:65},
    {key:"Ttapp", label:"Ønsket tappetemperatur (blandet)", unit:"°C", def:40, min:20},
    {key:"Utank", label:"Varmetapstall tank (U·A)", unit:"W/K", def:2.0, min:0,
      hjelp:"Typisk 1,5–3 W/K for en normalt isolert bereder på 150–300 liter."},
    {key:"Tomgivelse", label:"Omgivelsestemperatur (rom)", unit:"°C", def:20}
  ],
  calc(v){
    const dTopp = v.Tsett-v.Tkald;
    const oppvarmingstid = (v.Vtank*4.19*dTopp)/(v.P*3600);
    const tapEffekt = v.Utank*(v.Tsett-v.Tomgivelse)/1000; // kW
    const tapDogn = tapEffekt*24; // kWh/døgn
    // kontinuerlig tappekapasitet ved blandet temp Ttapp, gitt at bereder klarer å holde Tsett ved uttak = P dekker varmetap i tappevannet
    const kontQ = v.Ttapp>v.Tkald ? (v.P)/(4.19*(v.Tsett-v.Tkald)) : null; // kg/s (=l/s), P i kW og cp i kJ/kgK gir konsistente enheter
    const kontQls = kontQ ? kontQ : null;
    return {
      results:[
        {label:"Oppvarmingstid (kald → settpunkt)", value:round(oppvarmingstid,1), unit:"timer"},
        {label:"Stillestående varmetap", value:round(tapEffekt*1000,0), unit:"W"},
        {label:"Varmetap per døgn (standby)", value:round(tapDogn,2), unit:"kWh/døgn"},
        {label:"Maks kontinuerlig tappemengde ved full effekt", value: kontQls? round(kontQls,3): "–", unit:"l/s"}
      ],
      note:"Kontinuerlig tappekapasitet forutsetter at all installert effekt går til å varme innkommende kaldtvann opp til settpunkt — i praksis vil tanken bidra med lagret energi i korte tappeperioder. Blandeventil ved tappestedet forutsettes for å oppnå ønsket tappetemperatur."
    };
  }
});

CALCULATORS.push({
  id:"beredersim", cat:"Sanitær", title:"Beredersimulering",
  desc:"Simulerer tanktemperatur over tid ved ett tappeuttak og etterfølgende oppvarming, ut fra energibalanse.",
  inputs:[
    {key:"Vtank", label:"Tankvolum", unit:"liter", def:200, min:10},
    {key:"P", label:"Installert effekt", unit:"kW", def:3, min:0.3, step:0.1},
    {key:"T0", label:"Starttemperatur i tank", unit:"°C", def:65},
    {key:"Vtapp", label:"Tappet volum (engangsuttak)", unit:"liter", def:80, min:1},
    {key:"Tkald", label:"Kaldtvannstemperatur", unit:"°C", def:8}
  ],
  calc(v){
    // Forenklet: full miksing. Etter tapping: ny gjennomsnittstemp = vektet snitt av gjenværende varmt vann og innkommet kaldtvann
    const Vtapp = Math.min(v.Vtapp, v.Vtank);
    const Tgjenv = ((v.Vtank-Vtapp)*v.T0 + Vtapp*v.Tkald)/v.Vtank;
    const punkter=[{x:0,y:v.T0},{x:0.01,y:Tgjenv}];
    // deretter oppvarming tilbake til T0 med gitt effekt
    const dT = v.T0-Tgjenv;
    const tOppv = dT>0 ? (v.Vtank*4.19*dT)/(v.P*3600) : 0;
    const steps=20;
    for(let i=1;i<=steps;i++){
      const t = tOppv*i/steps;
      const Tt = Tgjenv + dT*(i/steps);
      punkter.push({x: t, y: Tt});
    }
    const svg = svgLineChart([{points:punkter}], {xlabel:"Tid etter tapping (timer)", ylabel:"Tanktemp (°C)"});
    return {
      results:[
        {label:"Blandingstemperatur rett etter tapping", value:round(Tgjenv,1), unit:"°C"},
        {label:"Tid tilbake til starttemperatur", value:round(tOppv,2), unit:"timer"}
      ],
      note:"Forenklet modell med full momentan miksing i tanken (ingen sjiktning) og konstant effekt under oppvarming. Beredere med god sjiktning vil normalt levere varmt vann lenger enn denne modellen viser.",
      extraHtml: svg
    };
  }
});

CALCULATORS.push({
  id:"graav", cat:"Sanitær", title:"Gråvann – gjenvinning",
  desc:"Beregner gjenvunnet varmeeffekt og energi fra en gråvannsvarmeveksler ut fra avløpsstrøm og virkningsgrad.",
  inputs:[
    {key:"qflow", label:"Avløpsstrøm (dusj/vask)", unit:"l/min", def:8, min:1},
    {key:"Tavlop", label:"Avløpstemperatur", unit:"°C", def:35, min:10},
    {key:"Tkald", label:"Innkommende kaldtvann", unit:"°C", def:8},
    {key:"eta", label:"Virkningsgrad varmeveksler", unit:"%", def:50, min:5, max:90},
    {key:"timerDogn", label:"Driftstid", unit:"min/døgn", def:30, min:1}
  ],
  calc(v){
    const massestrom = v.qflow/60; // kg/s
    const dTmax = v.Tavlop-v.Tkald;
    const dTgjenv = dTmax*v.eta/100;
    const effekt = massestrom*4.19*dTgjenv; // kW
    const energiDogn = effekt*(v.timerDogn/60); // kWh/døgn
    return {
      results:[
        {label:"Gjenvunnet temperaturløft på kaldtvann", value:round(dTgjenv,1), unit:"°C"},
        {label:"Gjenvunnet effekt", value:round(effekt,2), unit:"kW"},
        {label:"Gjenvunnet energi per døgn", value:round(energiDogn,2), unit:"kWh/døgn"},
        {label:"Gjenvunnet energi per år (est.)", value:round(energiDogn*365,0), unit:"kWh/år"}
      ],
      note:"Forutsetter samtidig forbruk av kaldtvann og avløp (f.eks. dusj med gjennomstrømsveksler). Faktisk virkningsgrad avhenger av veksler-type og fabrikat — bruk produsentens dokumenterte verdi der den finnes."
    };
  }
});

CALCULATORS.push({
  id:"nomogram", cat:"Sanitær", title:"Nomogram til ulike rør",
  desc:"Beregner hastighet og trykkfall i vannrør av ulike materialer, ut fra dimensjon og vannmengde (Darcy-Weisbach/Swamee-Jain).",
  inputs:[
    {key:"Q", label:"Vannmengde", unit:"l/s", def:0.5, min:0.01, step:0.01},
    {key:"D", label:"Innvendig diameter", unit:"mm", def:20, min:5},
    {key:"material", label:"Rørmateriale", unit:"", type:"select", def:0.0015, options:[
      {v:0.0015, l:"Kobber (ru≈0,0015 mm)"},
      {v:0.007, l:"PEX/plast (ru≈0,007 mm)"},
      {v:0.045, l:"Stål, nytt (ru≈0,045 mm)"},
      {v:0.15, l:"Stål, korrodert (ru≈0,15 mm)"}
    ]}
  ],
  calc(v){
    const D = v.D/1000, Q = v.Q/1000;
    const A = Math.PI*D*D/4;
    const vel = Q/A;
    const rho=998, mu=0.001; // vann ~20°C
    const Re = rho*vel*D/mu;
    const rel = v.material/1000/D; // relativ ruhet (ru i mm -> m / D)
    let f;
    if(Re<2300){ f = 64/Re; }
    else{
      // Swamee-Jain eksplisitt approksimasjon til Colebrook-White
      f = 0.25/Math.pow(Math.log10(rel/3.7 + 5.74/Math.pow(Re,0.9)),2);
    }
    const dp = f*(1/D)*(rho*vel*vel/2); // Pa/m
    return {
      results:[
        {label:"Vannhastighet", value:round(vel,2), unit:"m/s"},
        {label:"Reynolds tall", value:round(Re,0), unit:""},
        {label:"Strømningstype", value: Re<2300?"Laminær":(Re<4000?"Overgang":"Turbulent"), unit:""},
        {label:"Trykkfall", value:round(dp,0), unit:"Pa/m"},
        {label:"Trykkfall", value:round(dp/1000*100,2), unit:"kPa/100m"}
      ],
      note:"Friksjonsfaktor beregnet med Swamee-Jain-approksimasjonen til Colebrook-White (turbulent strømning) eller Hagen-Poiseuille (laminær). Lokale tap i bend, ventiler o.l. er ikke inkludert.",
      warn: vel>2.5 ? "Hastigheten er høy (>2,5 m/s) — vurder større dimensjon for å begrense støy og erosjon." : null
    };
  }
});

CALCULATORS.push({
  id:"sanitaernormer", cat:"Sanitær", title:"Normalreglementet – oppslag", type:"info",
  desc:"Referanseverdier fra sanitærnormer (bl.a. NS-EN 12056) samlet for rask oppslag.",
  infoHtml:`
    <div class="info-boks">
      <h4>Typiske forbruksenheter (DU) – NS-EN 12056-2</h4>
      <table><tr><th>Utstyr</th><th>DU</th></tr>
        <tr><td>WC (6/9 liter)</td><td class="tall">2,0</td></tr>
        <tr><td>Dusj</td><td class="tall">0,8</td></tr>
        <tr><td>Håndvask</td><td class="tall">0,5</td></tr>
        <tr><td>Kjøkkenvask</td><td class="tall">0,8</td></tr>
        <tr><td>Vaskemaskin (husholdning)</td><td class="tall">0,8</td></tr>
        <tr><td>Oppvaskmaskin (husholdning)</td><td class="tall">0,8</td></tr>
        <tr><td>Badekar</td><td class="tall">0,8</td></tr>
        <tr><td>Sluk, gulv (normal belastning)</td><td class="tall">0,8–1,5</td></tr>
      </table>
      <h4>Vanlig minimumsfall, spillvannsledning</h4>
      <table><tr><th>Dimensjon</th><th>Anbefalt fall</th></tr>
        <tr><td>DN 50–75</td><td class="tall">≥ 20 ‰</td></tr>
        <tr><td>DN 100–110</td><td class="tall">≥ 10–20 ‰</td></tr>
        <tr><td>DN ≥ 125</td><td class="tall">≥ 7–10 ‰</td></tr>
      </table>
      <p style="font-size:14px;color:var(--tekst-svak);margin-top:14px;">
        Verdiene er vanlige, mye siterte referansetall og kan variere mellom utgaver av standarden og
        lokale VA-normer. Bruk alltid gjeldende utgave av NS-EN 12056 og kommunal VA-norm i faktisk prosjektering.
      </p>
    </div>`
});

CALCULATORS.push({
  id:"sirkvv", cat:"Sanitær", title:"Sirkulasjon varmtvann",
  desc:"Beregner varmetap i sirkulasjonsledning og nødvendig sirkulasjonsmengde for å holde ønsket temperaturfall.",
  inputs:[
    {key:"L", label:"Rørlengde (sirkulasjonsledning)", unit:"m", def:40, min:1},
    {key:"tapPrM", label:"Varmetap per meter (isolert rør)", unit:"W/m", def:8, min:1,
      hjelp:"Typisk 6–12 W/m for en normalt isolert kobber-/stålledning ved ΔT rør–omgivelse ≈ 40–50°C."},
    {key:"dTcirc", label:"Akseptert temperaturfall i sløyfa", unit:"°C", def:5, min:1}
  ],
  calc(v){
    const tapTotal = v.L*v.tapPrM; // W
    const massestrom = tapTotal/(4190*v.dTcirc); // kg/s = l/s (vann)
    return {
      results:[
        {label:"Totalt varmetap i sirkulasjonsledning", value:round(tapTotal,0), unit:"W"},
        {label:"Nødvendig sirkulasjonsmengde", value:round(massestrom,4), unit:"l/s"},
        {label:"Nødvendig sirkulasjonsmengde", value:round(massestrom*3600,2), unit:"l/h"}
      ],
      note:"Varmetap per meter må hentes fra isolasjonsberegning eller produsentdata for faktisk rør/isolasjon (se «Rørisolering») for nøyaktig resultat."
    };
  }
});

CALCULATORS.push({
  id:"ror", cat:"Sanitær", title:"Vannrør kald/varm",
  desc:"Dimensjonering av tappevannsledning etter forbruksenhet-metoden, med kontroll av maks vannhastighet.",
  inputs:[
    {key:"sumDU", label:"Sum forbruksenheter (DU)", unit:"DU", def:5, min:0.1, step:0.1},
    {key:"K", label:"Belastningstype (K-faktor)", unit:"", type:"select", def:0.5, options:[
      {v:0.5, l:"Bolig – periodisk bruk (K=0,5)"},
      {v:0.7, l:"Hotell/kontor – hyppig bruk (K=0,7)"},
      {v:1.0, l:"Sykehus/spesialanlegg (K=1,0)"}
    ]},
    {key:"vmax", label:"Maks tillatt hastighet", unit:"m/s", def:2.0, min:0.5, step:0.1,
      hjelp:"Vanlig grense: ≤2 m/s kaldtvann, ≤1,5 m/s varmtvann for å unngå støy og erosjon."}
  ],
  calc(v){
    const Q = v.K*Math.sqrt(v.sumDU); // l/s
    const Qm3s = Q/1000;
    const A = Qm3s/v.vmax;
    const d = Math.sqrt(4*A/Math.PI)*1000;
    const standardDim = [12,15,18,22,28,35,42,54,66,76,89,108];
    let valgt = standardDim.find(s=>s>=d) || standardDim[standardDim.length-1];
    return {
      results:[
        {label:"Dimensjonerende vannmengde", value:round(Q,2), unit:"l/s"},
        {label:"Beregnet nødvendig innv. diameter", value:round(d,1), unit:"mm"},
        {label:"Nærmeste standard rørdimensjon (utv., overslag)", value:valgt, unit:"mm"}
      ],
      note:"Forenklet metode basert på forbruksenheter (samme prinsipp som NS-EN 806-3/12056). Endelig dimensjonering skal kontrolleres mot trykktap over hele anlegget og faktisk produktserie."
    };
  }
});

/* ==================== OVERVANN ==================== */

CALCULATORS.push({
  id:"overvann", cat:"Overvann", title:"Overvann – rasjonell metode",
  desc:"Beregner dimensjonerende avrenning fra et nedbørfelt med den rasjonelle metoden (Q = C·i·A).",
  inputs:[
    {key:"C", label:"Avrenningskoeffisient (C)", unit:"–", def:0.9, min:0.05, max:1, step:0.05,
      hjelp:"Eksempler: tak/asfalt 0,85–0,95 · grus 0,4–0,6 · plen/grøntareal 0,1–0,3."},
    {key:"i", label:"Nedbørintensitet", unit:"mm/h", def:130, min:1,
      hjelp:"Hent fra lokal IVF-kurve (f.eks. NEVINA/Klima i Norge) for valgt gjentaksintervall og varighet."},
    {key:"A", label:"Nedbørfelt", unit:"ha", def:0.5, min:0.001, step:0.01}
  ],
  calc(v){
    const Q = v.C*v.i*v.A*2.78;
    return {
      results:[
        {label:"Dimensjonerende avrenning", value:round(Q,1), unit:"l/s"}
      ],
      note:"Den rasjonelle metoden egner seg best for mindre, homogene nedbørfelt (typisk < 50 ha). For større/komplekse felt bør hydrologisk modellering benyttes."
    };
  }
});

CALCULATORS.push({
  id:"fordroy", cat:"Overvann", title:"Fordrøyning",
  desc:"Overslag over nødvendig fordrøyningsvolum ut fra innløps- og utløpsmengde over en gitt regnvarighet (blokkregn-metode).",
  inputs:[
    {key:"Qinn", label:"Dimensjonerende innløpsmengde", unit:"l/s", def:150, min:1},
    {key:"Qut", label:"Tillatt utslippsmengde", unit:"l/s", def:20, min:0.1},
    {key:"varighet", label:"Regnvarighet", unit:"min", def:30, min:1}
  ],
  calc(v){
    const diff = Math.max(v.Qinn-v.Qut,0);
    const V = diff*v.varighet*60/1000; // m3
    return {
      results:[
        {label:"Nødvendig fordrøyningsvolum (blokkregn)", value:round(V,1), unit:"m³"}
      ],
      note:"Forenklet blokkregn-metode (konstant intensitet i valgt varighet). For dimensjonerende volum bør flere varigheter fra IVF-kurven kontrolleres, da verste tilfelle ikke alltid er kortest varighet."
    };
  }
});

/* ==================== VARME ==================== */

CALCULATORS.push({
  id:"ekspkar", cat:"Varme", title:"Ekspansjonskar varmeanlegg",
  desc:"Dimensjonerer lukket ekspansjonskar ut fra anleggsvolum, temperaturløft og trykknivåer.",
  inputs:[
    {key:"Vsystem", label:"Vanninnhold i anlegget", unit:"liter", def:200, min:5},
    {key:"Tkald", label:"Fylletemperatur (kald)", unit:"°C", def:10},
    {key:"Tvarm", label:"Maks driftstemperatur", unit:"°C", def:70, min:11},
    {key:"p0", label:"Fortrykk i kar (statisk høyde)", unit:"bar", def:1.5, min:0.2, step:0.1},
    {key:"pe", label:"Sikkerhetsventilens åpningstrykk", unit:"bar", def:2.5, min:0.5, step:0.1}
  ],
  calc(v){
    const rho1=vannTetthet(v.Tkald), rho2=vannTetthet(v.Tvarm);
    const e = (rho1/rho2)-1;
    const Ve = v.Vsystem*e;
    const Vn = Ve*(v.pe+1)/(v.pe-v.p0);
    return {
      results:[
        {label:"Volumutvidelse av vannet", value:round(e*100,2), unit:"%"},
        {label:"Ekspansjonsvolum (Ve)", value:round(Ve,2), unit:"liter"},
        {label:"Nødvendig karvolum (Vn)", value:round(Vn,1), unit:"liter"}
      ],
      note:"Beregnet med vanns tetthet ved gitte temperaturer (Kell-formelen). Legg til et vanlig sikkerhetspåslag (f.eks. 10–20%) og velg nærmeste standardstørrelse fra leverandør.",
      warn: (v.pe<=v.p0)? "Åpningstrykket må være høyere enn fortrykket — kontroller trykknivåene." : null
    };
  }
});

CALCULATORS.push({
  id:"gulvv", cat:"Varme", title:"Gulvvarme",
  desc:"Overslag over varmeavgivelse fra vannbåren gulvvarme ut fra temperaturdifferanse og gulvbelegg.",
  inputs:[
    {key:"Tgulv", label:"Ønsket gulvoverflatetemp.", unit:"°C", def:26, min:18, max:33},
    {key:"Trom", label:"Romtemperatur", unit:"°C", def:21},
    {key:"belegg", label:"Gulvbelegg", unit:"", type:"select", def:11, options:[
      {v:11, l:"Fliser/klinker (k≈11 W/m²K)"},
      {v:8.5, l:"Vinyl/linoleum (k≈8,5 W/m²K)"},
      {v:7, l:"Laminat/parkett (k≈7 W/m²K)"},
      {v:6, l:"Tepper (k≈6 W/m²K)"}
    ]},
    {key:"areal", label:"Gulvareal", unit:"m²", def:20, min:1}
  ],
  calc(v){
    const dT = v.Tgulv-v.Trom;
    const q = v.belegg*dT;
    const total = q*v.areal;
    const maksGulv = 29; // TEK17-veiledning, oppholdsrom
    return {
      results:[
        {label:"Spesifikk varmeeffekt", value:round(q,1), unit:"W/m²"},
        {label:"Total effekt for gulvet", value:round(total,0), unit:"W"}
      ],
      note:"Forenklet lineær tilnærming (q = k·ΔT). Faktisk ytelse avhenger av rørdimensjon, senteravstand og konstruksjonsoppbygging — bruk leverandørens EN 1264-baserte diagrammer for detaljprosjektering.",
      warn: v.Tgulv>maksGulv ? `Gulvoverflatetemperatur over ${maksGulv}°C anbefales normalt ikke i oppholdsrom (våtrom kan tillate høyere, typisk inntil 33°C) — sjekk TEK17 §13-4 og komfortkrav.` : null
    };
  }
});

CALCULATORS.push({
  id:"pcm", cat:"Varme", title:"PCM – faseendringsmateriale",
  desc:"Beregner lagret termisk energi i et PCM-lager, inkludert sensibel varme før/etter faseovergang og latent varme i selve overgangen.",
  inputs:[
    {key:"m", label:"Masse PCM", unit:"kg", def:100, min:1},
    {key:"cpFast", label:"Spesifikk varmekapasitet, fast fase", unit:"kJ/kg·K", def:2.0, min:0.1, step:0.1},
    {key:"cpVaeske", label:"Spesifikk varmekapasitet, væskefase", unit:"kJ/kg·K", def:2.5, min:0.1, step:0.1},
    {key:"L", label:"Latent smeltevarme", unit:"kJ/kg", def:200, min:1},
    {key:"T1", label:"Starttemperatur", unit:"°C", def:15},
    {key:"Tsmelt", label:"Smeltetemperatur (fasepunkt)", unit:"°C", def:24},
    {key:"T2", label:"Sluttemperatur", unit:"°C", def:35, min:24}
  ],
  calc(v){
    const dT1 = Math.max(v.Tsmelt-v.T1,0);
    const dT2 = Math.max(v.T2-v.Tsmelt,0);
    const Esensibel1 = v.m*v.cpFast*dT1;
    const Elatent = v.m*v.L;
    const Esensibel2 = v.m*v.cpVaeske*dT2;
    const Etotal = Esensibel1+Elatent+Esensibel2;
    return {
      results:[
        {label:"Sensibel varme før faseovergang", value:round(Esensibel1,0), unit:"kJ"},
        {label:"Latent varme i faseovergangen", value:round(Elatent,0), unit:"kJ"},
        {label:"Sensibel varme etter faseovergang", value:round(Esensibel2,0), unit:"kJ"},
        {label:"Total lagret energi", value:round(Etotal,0), unit:"kJ"},
        {label:"Total lagret energi", value:round(Etotal/3600,2), unit:"kWh"}
      ],
      note:"Forutsetter at sluttemperatur er lik eller høyere enn smeltepunktet. Faktiske PCM-produkter har ofte et smelteintervall snarere enn ett fast punkt."
    };
  }
});

CALCULATORS.push({
  id:"pidsim", cat:"Varme", title:"PID-regulator simulator",
  desc:"Simulerer trinnrespons for en PID-regulator som styrer en 1.-ordens prosess (f.eks. temperaturregulering).",
  inputs:[
    {key:"Kp", label:"Proporsjonalforsterkning (Kp)", unit:"", def:2, step:0.1},
    {key:"Ki", label:"Integraltid, forsterkning (Ki)", unit:"1/s", def:0.1, step:0.01},
    {key:"Kd", label:"Derivatforsterkning (Kd)", unit:"s", def:0, step:0.01},
    {key:"K", label:"Prosessforsterkning", unit:"", def:1, step:0.1},
    {key:"tau", label:"Prosessens tidskonstant", unit:"s", def:20, min:1},
    {key:"SP", label:"Settpunkt (steg)", unit:"", def:1, step:0.1}
  ],
  calc(v){
    const dt=0.1, N=Math.round(v.tau*15/dt);
    let PV=0, integral=0, prevErr=0;
    const punkter=[];
    for(let i=0;i<=N;i++){
      const t=i*dt;
      const err = v.SP-PV;
      integral += err*dt;
      const deriv = (err-prevErr)/dt;
      const u = v.Kp*err + v.Ki*integral + v.Kd*deriv;
      PV += ((v.K*u)-PV)/v.tau*dt;
      prevErr = err;
      if(i%Math.max(1,Math.round(N/120))===0) punkter.push({x:round(t,1), y:round(PV,4)});
    }
    const maxPV = Math.max(...punkter.map(p=>p.y));
    const overshoot = v.SP!==0 ? Math.max(0,(maxPV-v.SP)/v.SP*100) : 0;
    // settling time: siste gang |PV-SP| > 2% av SP
    let settle=null;
    for(let i=punkter.length-1;i>=0;i--){
      if(Math.abs(punkter[i].y-v.SP) > 0.02*Math.abs(v.SP||1)){ settle=punkter[i+1]? punkter[i+1].x : punkter[i].x; break; }
    }
    const svg = svgLineChart([{points:punkter},{points:punkter.map(p=>({x:p.x,y:v.SP}))}], {xlabel:"Tid (s)", ylabel:"Prosessverdi"});
    return {
      results:[
        {label:"Maks overslag (overshoot)", value:round(overshoot,1), unit:"%"},
        {label:"Innsvingningstid (±2%)", value: settle!==null? round(settle,1):"–", unit:"s"},
        {label:"Sluttverdi (simulert)", value: round(punkter[punkter.length-1].y,3), unit:""}
      ],
      note:"Enkel diskret simulering av 1.-ordens prosess med PID-regulator. Reelle anlegg har ofte dødtid, metningseffekter og støy som ikke er med i denne modellen.",
      extraHtml: svg
    };
  }
});

CALCULATORS.push({
  id:"radikalk", cat:"Varme", title:"Radiatorkalkulator",
  desc:"Korrigerer oppgitt radiatoreffekt (ved standard ΔT) til faktisk driftstemperatur i anlegget.",
  inputs:[
    {key:"Pnorm", label:"Radiatorens merkeeffekt", unit:"W", def:1000, min:10,
      hjelp:"Oppgis normalt ved ΔT=50°C (75/65/20) iht. EN 442."},
    {key:"dTnorm", label:"ΔT ved merkeeffekt", unit:"°C", def:50, min:5},
    {key:"Tturv", label:"Faktisk turtemperatur", unit:"°C", def:55},
    {key:"Treturv", label:"Faktisk returtemperatur", unit:"°C", def:45},
    {key:"Trom", label:"Romtemperatur", unit:"°C", def:20},
    {key:"n", label:"Radiatoreksponent (n)", unit:"", def:1.3, step:0.01,
      hjelp:"Typisk 1,3 for panelradiatorer (EN 442). Kan variere 1,25–1,35 avhengig av type."}
  ],
  calc(v){
    const dTfaktisk = ((v.Tturv+v.Treturv)/2)-v.Trom;
    const P = v.Pnorm*Math.pow(dTfaktisk/v.dTnorm, v.n);
    return {
      results:[
        {label:"Faktisk logaritmisk/aritmetisk ΔT", value:round(dTfaktisk,1), unit:"°C"},
        {label:"Faktisk avgitt effekt", value:round(P,0), unit:"W"},
        {label:"Andel av merkeeffekt", value:round(P/v.Pnorm*100,0), unit:"%"}
      ],
      note:"Bruker aritmetisk temperaturdifferanse ((tur+retur)/2 − rom), som er vanlig i praktisk overslagsberegning. For høy nøyaktighet ved store ΔT bør logaritmisk temperaturdifferanse benyttes."
    };
  }
});

CALCULATORS.push({
  id:"effektror", cat:"Varme", title:"Rør til varmeanlegg",
  desc:"Beregner nødvendig massestrøm og rørdimensjon for et varmeanlegg ut fra effektbehov og temperaturprogram.",
  inputs:[
    {key:"P", label:"Effektbehov", unit:"kW", def:15, min:0.1},
    {key:"Tturv", label:"Turtemperatur", unit:"°C", def:70},
    {key:"Treturv", label:"Returtemperatur", unit:"°C", def:50, max:200},
    {key:"vmax", label:"Maks tillatt hastighet", unit:"m/s", def:1.0, min:0.2, step:0.1,
      hjelp:"Typisk 0,5–1,0 m/s i fordelingsnett, opp mot 1,5–2 m/s i hovedstammer."}
  ],
  calc(v){
    const dT = v.Tturv-v.Treturv;
    const massestrom = (v.P*1000)/(4190*dT); // kg/s
    const Qm3s = massestrom/980; // ~ tetthet ved middels temp
    const A = Qm3s/v.vmax;
    const d = Math.sqrt(4*A/Math.PI)*1000;
    return {
      results:[
        {label:"Massestrøm", value:round(massestrom*3600,1), unit:"kg/h"},
        {label:"Volumstrøm", value:round(Qm3s*1000,3), unit:"l/s"},
        {label:"Beregnet nødvendig innv. rørdiameter", value:round(d,1), unit:"mm"}
      ],
      note:"Vanntetthet er satt til ca. 980 kg/m³ (typisk middeltemperatur i varmeanlegg). Velg nærmeste standard rørdimensjon og kontroller trykkfall for hele kretsen."
    };
  }
});

CALCULATORS.push({
  id:"roriso", cat:"Varme", title:"Rørisolering",
  desc:"Beregner varmetap per meter og overflatetemperatur for et isolert rør (radiell varmeledning).",
  inputs:[
    {key:"Dr", label:"Rørets ytre diameter", unit:"mm", def:60, min:5},
    {key:"tykkelse", label:"Isolasjonstykkelse", unit:"mm", def:40, min:1},
    {key:"lambda", label:"Isolasjonens λ-verdi", unit:"W/m·K", def:0.040, min:0.01, step:0.001,
      hjelp:"Mineralull ≈ 0,035–0,045 W/m·K ved normale temperaturer."},
    {key:"Ti", label:"Medietemperatur", unit:"°C", def:80},
    {key:"Ta", label:"Omgivelsestemperatur", unit:"°C", def:20},
    {key:"hout", label:"Overgangstall, utvendig", unit:"W/m²K", def:10, min:1,
      hjelp:"Typisk 8–12 W/m²K for fri konveksjon + stråling i rom."}
  ],
  calc(v){
    const r1 = v.Dr/2/1000;
    const r2 = r1 + v.tykkelse/1000;
    const Rins = Math.log(r2/r1)/(2*Math.PI*v.lambda);
    const Rout = 1/(v.hout*2*Math.PI*r2);
    const Rtot = Rins+Rout;
    const q = (v.Ti-v.Ta)/Rtot;
    const Toverflate = v.Ta + q*Rout;
    return {
      results:[
        {label:"Varmetap", value:round(q,1), unit:"W/m"},
        {label:"Overflatetemperatur, isolasjon", value:round(Toverflate,1), unit:"°C"}
      ],
      note:"Endimensjonal radiell varmeledning gjennom isolasjonen; varmeledning i selve rørveggen er neglisjert (liten betydning for metall).",
      warn: Toverflate>60 ? "Overflatetemperatur over 60°C — vurder personvernstiltak (berøringsfare) iht. gjeldende HMS-krav." : null
    };
  }
});

CALCULATORS.push({
  id:"snosm", cat:"Varme", title:"Snøsmelteanlegg",
  desc:"Overslag over nødvendig varmeeffekt for et snøsmelteanlegg (bakkevarme) ut fra driftsklasse og areal.",
  inputs:[
    {key:"areal", label:"Areal som skal snøsmeltes", unit:"m²", def:50, min:1},
    {key:"klasse", label:"Driftsklasse (design snøfall)", unit:"", type:"select", def:300, options:[
      {v:150, l:"Idriftsklar/opptining, lett klima (≈150 W/m²)"},
      {v:300, l:"Moderat snøfall (≈300 W/m²)"},
      {v:500, l:"Kraftig snøfall / fullverdig smelting (≈500 W/m²)"}
    ]},
    {key:"marginal", label:"Marginpåslag for kanter/oppstart", unit:"%", def:15, min:0}
  ],
  calc(v){
    const P = v.klasse*v.areal*(1+v.marginal/100);
    return {
      results:[
        {label:"Nødvendig total effekt", value:round(P/1000,1), unit:"kW"},
        {label:"Spesifikk designeffekt", value:v.klasse, unit:"W/m²"}
      ],
      note:"De spesifikke effekttallene er vanlige, mye brukte overslagsverdier for norske forhold (typisk 150–500 W/m² avhengig av krav og klima) og ikke en beregning fra grunnleggende varme-/massebalanse. For dimensjonerende anlegg bør ASHRAE-metoden (Snow Melting Design) eller leverandørens prosjekteringsverktøy benyttes."
    };
  }
});

const GLYKOL_TABELL = {
  etylen:  [[0,0],[10,-3.4],[20,-7.9],[30,-13.7],[40,-23.5],[50,-36.8],[60,-52.8]],
  propylen:[[0,0],[10,-3],[20,-8],[30,-14],[40,-22],[50,-34],[60,-48]]
};
CALCULATORS.push({
  id:"glykol", cat:"Varme", title:"Vann–glykolblanding",
  desc:"Finner frysepunkt for en vann/glykol-blanding ved gitt volumandel, basert på publiserte referansetabeller.",
  inputs:[
    {key:"type", label:"Glykoltype", unit:"", type:"select", def:"propylen", options:[
      {v:"propylen", l:"Propylenglykol (ikke-giftig, vanlig i VVS)"},
      {v:"etylen", l:"Etylenglykol (giftig – ikke nær drikkevann)"}
    ]},
    {key:"pct", label:"Glykolandel", unit:"vol%", def:30, min:0, max:60}
  ],
  calc(v){
    const tabell = GLYKOL_TABELL[v.type];
    const T = interpTabell(tabell, v.pct);
    const punkter = tabell.map(p=>({x:p[0], y:p[1]}));
    const svg = svgLineChart([{points:punkter}], {xlabel:"Glykol (vol%)", ylabel:"Frysepunkt (°C)"});
    return {
      results:[
        {label:"Frysepunkt", value:round(T,1), unit:"°C"}
      ],
      note:"Interpolert fra publiserte referanseverdier (Engineering ToolBox) for "+ (v.type==='etylen'?"etylenglykol":"propylenglykol") +"/vann-blandinger, 0–60 vol%. Over ca. 60% stiger frysepunktet igjen (eutektisk punkt er passert) og tabellen gjelder ikke lenger — bruk ikke høyere konsentrasjon uten leverandørdata. Propylenglykol anbefales i systemer med fare for kontakt med drikkevann.",
      extraHtml: svg
    };
  }
});

CALCULATORS.push({
  id:"vp", cat:"Varme", title:"Varmepumpe + tank",
  desc:"Overslag over elektrisk effektbehov og bufferkapasitet for en varmepumpeinstallasjon.",
  inputs:[
    {key:"Pbygg", label:"Bygningens dimensjonerende effektbehov", unit:"kW", def:10, min:0.5},
    {key:"dekning", label:"Ønsket effektdekning fra varmepumpe", unit:"%", def:70, min:20, max:100,
      hjelp:"Typisk 60–80% effektdekning gir ofte 90–95% energidekning for luft/vann-varmepumper i Norge."},
    {key:"COP", label:"COP ved dimensjonerende punkt", unit:"", def:2.8, min:1, step:0.1},
    {key:"literPerKW", label:"Buffertank, tommelfingerregel", unit:"liter/kW", def:25, min:0}
  ],
  calc(v){
    const Pvp = v.Pbygg*v.dekning/100;
    const Pel = Pvp/v.COP;
    const tank = Pvp*v.literPerKW;
    return {
      results:[
        {label:"Dimensjonerende effekt fra varmepumpe", value:round(Pvp,1), unit:"kW"},
        {label:"Elektrisk effektbehov ved dette punktet", value:round(Pel,1), unit:"kW"},
        {label:"Veiledende buffertankvolum", value:round(tank,0), unit:"liter"}
      ],
      note:"Effektdekning under 100% forutsetter spisslast (el-kolbe e.l.) ved de kaldeste periodene. Buffertank-tommelfingerregelen er et grovt overslag — endelig størrelse avhenger av varmepumpetype, avriming og systemutforming."
    };
  }
});

CALCULATORS.push({
  id:"varmeveksler", cat:"Varme", title:"Varmeveksler",
  desc:"Beregner nødvendig overføringsflate for en motstrøms varmeveksler med LMTD-metoden.",
  inputs:[
    {key:"Q", label:"Overført effekt", unit:"kW", def:50, min:0.1},
    {key:"U", label:"Varmegjennomgangstall (U)", unit:"W/m²K", def:1500, min:50,
      hjelp:"Plateveksler vann/vann typisk 2000–4000, rørveksler 500–1500 (grovt, avhenger sterkt av medium og design)."},
    {key:"Thi", label:"Varm side, inn", unit:"°C", def:80},
    {key:"Tho", label:"Varm side, ut", unit:"°C", def:60},
    {key:"Tci", label:"Kald side, inn", unit:"°C", def:40},
    {key:"Tco", label:"Kald side, ut", unit:"°C", def:55}
  ],
  calc(v){
    const dT1 = v.Thi-v.Tco, dT2=v.Tho-v.Tci;
    let LMTD;
    if(Math.abs(dT1-dT2)<1e-6) LMTD=dT1;
    else LMTD=(dT1-dT2)/Math.log(dT1/dT2);
    const A = (v.Q*1000)/(v.U*LMTD);
    return {
      results:[
        {label:"Logaritmisk temperaturdifferanse (LMTD)", value:round(LMTD,2), unit:"°C"},
        {label:"Nødvendig overføringsflate (motstrøm)", value:round(A,3), unit:"m²"}
      ],
      note:"Forutsetter ren motstrømsveksler og konstante U-verdier. For likestrøm eller kryssstrøm må korreksjonsfaktor (F) inkluderes.",
      warn: (dT1<=0||dT2<=0) ? "Temperaturene gir null eller negativ drivende ΔT i én ende — kontroller at varm side faktisk er varmest gjennom hele veksleren (motstrøm)." : null
    };
  }
});

/* ==================== ENERGI ==================== */

CALCULATORS.push({
  id:"bronnenkel", cat:"Energi", title:"Energibrønner – enkel",
  desc:"Enkel dimensjonering av total brønndybde for en energibrønnpark ut fra effektbehov og spesifikk uttaksytelse.",
  inputs:[
    {key:"effekt", label:"Dimensjonerende uttakseffekt", unit:"kW", def:8, min:0.5},
    {key:"spes", label:"Spesifikk uttaksytelse", unit:"W/m", def:40, min:5,
      hjelp:"Typisk 30–50 W/m i norsk fjell/berggrunn, avhenger av bergart, grunnvann og brønnavstand — hent verdi fra grunnundersøkelse der mulig."}
  ],
  calc(v){
    const L = (v.effekt*1000)/v.spes;
    return {
      results:[
        {label:"Nødvendig total brønndybde", value:round(L,0), unit:"m"}
      ],
      note:"Svært forenklet overslag for førstevurdering. Ved flere brønner må termisk interferens mellom brønner og langtidsbalanse (uttak vs. tilbakeføring) vurderes med egnet programvare (f.eks. EED)."
    };
  }
});

/* ==================== KJØL ==================== */

CALCULATORS.push({
  id:"kjolfrys", cat:"Varme/Kjøl", title:"Kjøl og fryserom",
  desc:"Overslag over kjølebehov (last) for et kjøle- eller fryserom: transmisjon, infiltrasjon og interne laster.",
  inputs:[
    {key:"A", label:"Omsluttende areal (vegger/tak/gulv)", unit:"m²", def:80, min:1},
    {key:"U", label:"U-verdi klimaskall", unit:"W/m²K", def:0.3, min:0.05, step:0.01},
    {key:"Tute", label:"Utenfor-/naboromstemperatur", unit:"°C", def:20},
    {key:"Tinne", label:"Romtemperatur (kjøl/frys)", unit:"°C", def:-18},
    {key:"ach", label:"Luftskifte fra infiltrasjon/døråpning", unit:"1/h", def:2, min:0, step:0.1},
    {key:"volum", label:"Romvolum", unit:"m³", def:200, min:1},
    {key:"internkW", label:"Interne laster (belysning, personer, vifter)", unit:"kW", def:1.0, min:0},
    {key:"sikkerhet", label:"Sikkerhetsmargin", unit:"%", def:20, min:0}
  ],
  calc(v){
    const dT = v.Tute-v.Tinne;
    const Qtrans = v.A*v.U*dT/1000; // kW
    const rho=1.2, cp=1.0;
    const Qinf = (v.volum*v.ach/3600)*rho*cp*dT; // kW (cp i kJ/kgK ~1.0)
    const Qsum = (Qtrans+Qinf+v.internkW)*(1+v.sikkerhet/100);
    return {
      results:[
        {label:"Transmisjonslast", value:round(Qtrans,2), unit:"kW"},
        {label:"Infiltrasjons-/luftskiftelast", value:round(Qinf,2), unit:"kW"},
        {label:"Interne laster", value:round(v.internkW,2), unit:"kW"},
        {label:"Total kjølelast (inkl. margin)", value:round(Qsum,2), unit:"kW"}
      ],
      note:"Forenklet overslagsmodell for tidligfase. Produktrespirasjon, nedkjøling av varer ved innsetting og faktisk døråpningsfrekvens kan gi vesentlige tillegg i reelle anlegg — se NEK/EN 378 og bransjeveiledere for detaljert dimensjonering."
    };
  }
});

/* ==================== ØVRIG ==================== */

CALCULATORS.push({
  id:"promille", cat:"Øvrig", title:"Perfekt promille",
  desc:"Grovt overslag over promille ut fra Widmarks formel. Kun til generell informasjon.",
  inputs:[
    {key:"vekt", label:"Kroppsvekt", unit:"kg", def:80, min:30},
    {key:"kjonn", label:"Kjønn (Widmark-faktor)", unit:"", type:"select", def:"mann", options:[
      {v:"mann", l:"Mann (r=0,68)"},
      {v:"kvinne", l:"Kvinne (r=0,55)"}
    ]},
    {key:"gram", label:"Alkoholmengde inntatt", unit:"gram ren alkohol", def:20, min:0,
      hjelp:"Overslag: 1 flaske øl (0,5 l, 4,7%) ≈ 18 g · 1 glass vin (12 cl, 12%) ≈ 11 g."},
    {key:"timer", label:"Timer siden start av inntak", unit:"timer", def:2, min:0, step:0.1}
  ],
  calc(v){
    const r = v.kjonn==='mann'?0.68:0.55;
    const c0 = v.gram/(v.vekt*r);
    const forbrenning = 0.15;
    const c = Math.max(0, c0-forbrenning*v.timer);
    return {
      results:[
        {label:"Promille rett etter inntak (teoretisk)", value:round(c0,2), unit:"‰"},
        {label:"Beregnet promille nå", value:round(c,2), unit:"‰"}
      ],
      note:"Widmarks formel er en grov forenkling og tar ikke hensyn til f.eks. matinntak, individuell metabolisme eller inntaksforløp. Ikke bruk dette til å vurdere kjøreevne — kjør aldri i alkoholpåvirket tilstand."
    };
  }
});

CALCULATORS.push({
  id:"tek17", cat:"Øvrig", title:"TEK17 – fun facts", type:"info",
  desc:"Generell bakgrunnsinformasjon om byggteknisk forskrift (TEK17).",
  infoHtml:`
    <div class="info-boks">
      <h4>Om TEK17</h4>
      <p>TEK17 (Forskrift om tekniske krav til byggverk) trådte i kraft 1. juli 2017 og avløste TEK10.
      Forskriften er hjemlet i plan- og bygningsloven og forvaltes av Direktoratet for byggkvalitet (DiBK).</p>
      <h4>Oppbygning</h4>
      <p>Forskriften er delt inn i kapitler som blant annet dekker sikkerhet (§10–11), miljø og helse (§12–14),
      energi (§14) og installasjoner (§15–16). VVS-faget berøres særlig av kapitlene om inneklima, ventilasjon,
      energi og sanitæranlegg.</p>
      <p style="font-size:14px;color:var(--tekst-svak);margin-top:14px;">
        Dette er generell bakgrunnsinformasjon, ikke en gjengivelse av konkrete tallkrav. Eksakte krav
        (energirammer, luftmengder, m.m.) endres over tid og skal alltid hentes fra gjeldende forskriftstekst
        og veiledning på dibk.no.
      </p>
    </div>`
});

/* Kanal-nomogram info (dekker "Nomogram"-behovet visuelt for kanaldimensjonering) */
