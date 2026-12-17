(function(){
  "use strict";

  const CATS_ORDER = ["Ventilasjon","Sanitær","Overvann","Varme","Energi","Varme/Kjøl","Øvrig"];

  const state = { view:"home", id:null };

  function byCat(){
    const map = {};
    CATS_ORDER.forEach(c=>map[c]=[]);
    CALCULATORS.forEach(c=>{ if(!map[c.cat]) map[c.cat]=[]; map[c.cat].push(c); });
    return map;
  }

  function esc(s){ return String(s).replace(/[&<>"']/g, m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }

  function renderDrawer(){
    const map = byCat();
    let html = "";
    CATS_ORDER.forEach(cat=>{
      const tools = map[cat];
      if(!tools || !tools.length) return;
      html += `<div class="drawer-cat"><h3>${esc(cat)}</h3>`;
      tools.forEach(t=>{
        html += `<button class="drawer-tool${state.id===t.id?' active':''}" data-id="${t.id}">${esc(t.title)}</button>`;
      });
      html += `</div>`;
    });
    document.getElementById("drawerContent").innerHTML = html;
    document.querySelectorAll(".drawer-tool").forEach(btn=>{
      btn.addEventListener("click", ()=>{ openCalc(btn.dataset.id); closeDrawer(); });
    });
  }

  function openDrawer(){ document.getElementById("drawer").classList.add("open"); document.getElementById("overlay").classList.add("open"); }
  function closeDrawer(){ document.getElementById("drawer").classList.remove("open"); document.getElementById("overlay").classList.remove("open"); }

  function renderHome(filterText){
    const filter = (filterText||"").trim().toLowerCase();
    const map = byCat();
    let html = `<div class="home-lede">
      <h2>VVS-kalkulatorer</h2>
      <p>33 verktøy for ventilasjon, sanitær, overvann, varme, energi og kjøl — samlet på ett sted.
      Trykk på et verktøy for å beregne, eller søk øverst.</p>
    </div>`;
    let totalHits = 0;
    CATS_ORDER.forEach(cat=>{
      const tools = (map[cat]||[]).filter(t=>{
        if(!filter) return true;
        return (t.title+" "+t.cat+" "+(t.desc||"")).toLowerCase().includes(filter);
      });
      if(!tools.length) return;
      totalHits += tools.length;
      html += `<div class="cat-block"><h3>${esc(cat)}</h3>`;
      tools.forEach(t=>{
        html += `<button class="tool-row${t.type==='info'?' info-type':''}" data-id="${t.id}">
                   <span class="navn">${esc(t.title)}</span><span class="pil">→</span>
                 </button>`;
      });
      html += `</div>`;
    });
    if(filter && totalHits===0){
      html += `<p id="no-hits" style="display:block;">Ingen treff på «${esc(filterText)}». Prøv et annet søkeord, f.eks. «kanal», «gulvvarme» eller «avløp».</p>`;
    }
    document.getElementById("mainView").innerHTML = html;
    document.querySelectorAll(".tool-row").forEach(btn=>{
      btn.addEventListener("click", ()=>openCalc(btn.dataset.id));
    });
  }

  function fieldHtml(inp){
    const val = inp.def;
    if(inp.type==="select"){
      let opts = inp.options.map(o=>`<option value="${esc(o.v)}" ${o.v===val?"selected":""}>${esc(o.l)}</option>`).join("");
      return `<div class="vk-field">
        <label for="f_${inp.key}">${esc(inp.label)}</label>
        <select id="f_${inp.key}" data-key="${inp.key}" data-type="select">${opts}</select>
        ${inp.hjelp?`<div class="hjelp">${esc(inp.hjelp)}</div>`:""}
      </div>`;
    }
    return `<div class="vk-field">
      <label for="f_${inp.key}">${esc(inp.label)} ${inp.unit?`<span class="enhet">(${esc(inp.unit)})</span>`:""}</label>
      <input type="number" id="f_${inp.key}" data-key="${inp.key}" data-type="number"
        value="${val}" ${inp.min!==undefined?`min="${inp.min}"`:""} ${inp.max!==undefined?`max="${inp.max}"`:""}
        step="${inp.step||"any"}">
      ${inp.hjelp?`<div class="hjelp">${esc(inp.hjelp)}</div>`:""}
    </div>`;
  }

  function readValues(calc){
    const v = {};
    calc.inputs.forEach(inp=>{
      const el = document.getElementById("f_"+inp.key);
      if(inp.type==="select"){
        const raw = el.value;
        const match = inp.options.find(o=>String(o.v)===raw);
        v[inp.key] = match ? match.v : raw;
      } else {
        v[inp.key] = parseFloat(el.value);
      }
    });
    return v;
  }

  function runCalc(calc){
    const v = readValues(calc);
    let out;
    try{
      out = calc.calc(v);
    }catch(e){
      document.getElementById("resultatWrap").innerHTML =
        `<div class="resultat-boks"><h4>Feil</h4><p>Kunne ikke beregne — sjekk at alle felt har gyldige tall.</p></div>`;
      return;
    }
    let html = `<div class="resultat-boks"><h4>Resultat</h4>`;
    out.results.forEach(r=>{
      html += `<div class="resultat-rad"><span>${esc(r.label)}</span><span class="verdi">${r.value} ${esc(r.unit||"")}</span></div>`;
    });
    html += `</div>`;
    if(out.warn){
      html += `<div class="resultat-advarsel">${esc(out.warn)}</div>`;
    }
    if(out.note){
      html += `<p class="resultat-merknad">${esc(out.note)}</p>`;
    }
    if(out.extraHtml){
      html += out.extraHtml;
    }
    document.getElementById("resultatWrap").innerHTML = html;
  }

  function renderCalc(id){
    const calc = CALCULATORS.find(c=>c.id===id);
    if(!calc){ renderHome(); return; }
    let html = `<button class="calc-back" id="backBtn">← Tilbake til oversikt</button>
      <div class="calc-head">
        <div class="calc-cat-label">${esc(calc.cat)}</div>
        <h2>${esc(calc.title)}</h2>
        <p class="calc-desc">${esc(calc.desc)}</p>
      </div>`;

    if(calc.type==="info"){
      html += calc.infoHtml;
      document.getElementById("mainView").innerHTML = html;
      document.getElementById("backBtn").addEventListener("click", ()=>{ state.view="home"; state.id=null; renderDrawer(); renderHome(); });
      return;
    }

    html += `<div class="calc-disclaimer">Resultatet er veiledende og skal kontrolleres av kvalifisert fagperson før bruk i prosjektering.</div>
      <form class="vk-form" id="calcForm">`;
    calc.inputs.forEach(inp=>{ html += fieldHtml(inp); });
    html += `<button type="submit" class="vk-knapp">Beregn</button>
      </form>
      <div id="resultatWrap"></div>`;
    document.getElementById("mainView").innerHTML = html;

    document.getElementById("backBtn").addEventListener("click", ()=>{ state.view="home"; state.id=null; renderDrawer(); renderHome(); });
    const form = document.getElementById("calcForm");
    form.addEventListener("submit", function(e){ e.preventDefault(); runCalc(calc); });
    runCalc(calc); // vis resultat med standardverdier med en gang
  }

  function openCalc(id){
    state.view="calc"; state.id=id;
    renderDrawer();
    renderCalc(id);
    try{ window.scrollTo(0,0); }catch(e){ /* ignorer i miljøer uten scroll-støtte */ }
  }

  // ---- kreditt-modal (vises ved klikk på logoen) ----
  function openCredit(){ document.getElementById("creditOverlay").classList.add("open"); }
  function closeCredit(){ document.getElementById("creditOverlay").classList.remove("open"); }

  // ---- init ----
  document.getElementById("menuBtn").addEventListener("click", openDrawer);
  document.getElementById("drawerClose").addEventListener("click", closeDrawer);
  document.getElementById("overlay").addEventListener("click", closeDrawer);
  document.getElementById("searchInput").addEventListener("input", (e)=>{
    if(state.view!=="home"){ state.view="home"; state.id=null; }
    renderHome(e.target.value);
  });
  document.getElementById("logoBtn").addEventListener("click", openCredit);
  document.getElementById("creditClose").addEventListener("click", closeCredit);
  document.getElementById("creditOverlay").addEventListener("click", (e)=>{
    if(e.target.id==="creditOverlay") closeCredit();
  });

  renderDrawer();
  renderHome();
})();
