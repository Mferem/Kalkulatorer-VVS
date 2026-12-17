# VVS-kalkulatorer

En samling av 33 VVS-kalkulatorer for ventilasjon, sanitær, overvann, varme, energi og kjøl,
bygget som en installerbar nettapp (PWA) uten avhengigheter. Fungerer i nettleseren på
iPhone, Android og PC — kan installeres/lastes ned som en app fra nettleseren.

**[Åpne appen live](#)** *(sett inn lenke til GitHub Pages her når den er slått på — se
«Kjøre appen» under)*

---

## Kalkulatorer

**Ventilasjon** — Kanaldimensjonering · Fuktig luft (psykrometri) · CO₂-nivå i inneluft ·
Garasjeventilasjon · Ventilasjon av ladestasjoner · Overgang firkant–rund · Røykventilasjon av sjakter

**Sanitær** — Avløp (NS-EN 12056) · Beredere (enkel/avansert/simulering) · Gråvann-gjenvinning ·
Nomogram for ulike rørmaterialer · Normalreglementet (oppslag) · Sirkulasjon varmtvann ·
Vannrør kald/varm

**Overvann** — Rasjonell metode · Fordrøyning

**Varme** — Ekspansjonskar · Gulvvarme · PCM · PID-regulator simulator · Radiatorkalkulator ·
Rør til varmeanlegg · Rørisolering · Snøsmelteanlegg · Vann–glykolblanding · Varmepumpe + tank ·
Varmeveksler (LMTD)

**Energi** — Energibrønner (enkel)

**Kjøl** — Kjøl- og fryserom

**Øvrig** — Perfekt promille · TEK17 fun facts (oppslag)

## Om beregningene

Alle formler er uavhengig implementert ut fra anerkjente, offentlig tilgjengelige kilder —
blant annet NS-EN 12056 (sanitær), EN 1264 (gulvvarme), ASHRAE-metoder, Engineering ToolBox
(glykol-frysepunkt, rørfriksjon) og Kell (1975) for vanns tetthet. Appen er **ikke kopiert fra
eller basert på kildekoden til noen andre nettsider**.

Resultatene er veiledende overslag for tidligfase og prosjekteringshjelp. De skal alltid
kontrolleres av kvalifisert fagperson mot gjeldende forskrift, standard og produsentdata før
praktisk bruk — se forbeholdet i bunnteksten i appen.

## Teknologi

Ren HTML, CSS og JavaScript — ingen rammeverk, ingen bygg-steg, ingen avhengigheter.

```
index.html         Appens struktur
manifest.json       Web-manifest (gjør appen installerbar)
service-worker.js   Cacher app-skallet for offline-bruk
css/styles.css       Alle stiler (farger, skrift, mørk modus)
js/calculators.js    Kalkulator-motoren: alle 33 verktøy med formler
js/app.js            Navigasjon, søk, skjema-rendering, kreditt-modal
assets/              Logo og app-ikoner
fonts/               Schibsted Grotesk (SIL Open Font License)
```

## Kjøre appen

**Lokalt:** Åpne `index.html` direkte i en nettleser, eller kjør en enkel lokal server:

```bash
python3 -m http.server 8000
# åpne http://localhost:8000
```

**GitHub Pages:** Gå til repoets *Settings → Pages*, velg branch `main` og mappe `/ (root)`.
Appen blir da tilgjengelig på `https://<brukernavn>.github.io/<repo-navn>/`.

## Installere appen

Appen har en web-manifest og en service worker, så nettleseren tilbyr installasjon når den
kjøres over HTTPS (GitHub Pages) eller på `localhost`:

- **iPhone (Safari):** Del-knappen → «Legg til på Hjemskjerm»
- **Android (Chrome):** Meny (⋮) → «Installer app» / «Legg til på startskjerm»
- **PC (Chrome/Edge):** Installer-ikonet i adressefeltet, eller meny (⋮) → «Installer VVS-kalkulatorer»

Etter installasjon åpnes appen i eget vindu uten adressefelt, og virker offline siden
app-skallet caches lokalt.

## Lisens

Kildekoden er lisensiert under MIT-lisensen, se [LICENSE](LICENSE).

Logoen i `assets/` tilhører Mads Fjærem og omfattes ikke av MIT-lisensen.

---

Laget av Mads Fjærem.
