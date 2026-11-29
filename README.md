# TriQuest ⚔️

Et RPG for triatleter, hvor al fremgang kommer fra din rigtige træning fra Garmin. Hver træning bliver til et samlekort med point. Du får en klasse, går gennem sæsoner mod løbsdagen, kæmper mod ugentlige bosser og samler badges – og en energibar belønner fornuftig restitution.

- **Mobil-først PWA** – kan installeres på telefonen og virker offline.
- **Kun statiske filer** – ingen backend, intet build-trin. Hostes direkte på GitHub Pages.
- **Alt gemmes lokalt** i browserens IndexedDB. Intet login. Backup/gendan som JSON.
- **Al tekst er på dansk.**

## Kør lokalt

Kræver Node 18+ (kun til dev-server og tests – appen har ingen afhængigheder).

```bash
cd triquest
npm start          # http://localhost:5173
npm test           # enhedstests (node --test, ingen pakker skal installeres)
```

Alle statiske servere virker også, fx `python3 -m http.server 5173`. Åbn ikke `index.html` direkte som fil – ES-moduler og service worker kræver http(s).

Tryk **"Prøv med eksempeldata"** på velkomstskærmen for at se appen med 10 ugers realistisk træning (en 70.3-atlet i base-fasen med morgenintervaller, vinterbadning, bricks, en bakket langtur og en overbelastet uge). Til at prøve importen ligger der to små Garmin-CSV-filer i `tests/fixtures/`.

## Deploy til GitHub Pages

Der er intet build-trin – de filer, der ligger i mappen, er appen.

**Som eget repo (anbefalet):**
1. Opret et nyt repo (fx `triquest`) og kopiér *indholdet* af `triquest/` til roden.
2. Kør `npm run sw` (opdaterer service workerens filliste og cache-version) og commit.
3. På GitHub: *Settings → Pages → Build and deployment → Deploy from a branch*, vælg `main` og `/ (root)`.
4. Appen ligger nu på `https://<bruger>.github.io/triquest/`. `.github/workflows/test.yml` kører testene ved hvert push.

**Som undermappe i et eksisterende Pages-repo:** læg mappen som den er – den virker på `https://<bruger>.github.io/<repo>/triquest/`, fordi alle stier er relative.

**Ved hver ændring:** kør `npm run sw` før commit. Service workeren svarer fra cachen (offline) og henter en frisk kopi i baggrunden, så brugerne får den nye version ved næste åbning.

## Mappestruktur

```
triquest/
├── index.html, styles.css, manifest.webmanifest, sw.js
├── icons/                     App-ikoner (SVG + PNG; `npm run icons` laver PNG'erne igen)
├── vendor/fit-file-parser.js  fit-file-parser 6.2 (MIT) bundlet som ét ES-modul
├── src/
│   ├── main.js                Router, rendering og handlinger
│   ├── config/                ⇦ Spilbalance og indhold som data
│   │   ├── game.js            Zoner, faktorer, bonusser, energi, sjældenhed, niveauer
│   │   ├── bosses.js          Ugentlige bosser (datadrevne)
│   │   ├── badges.js          Præstationer
│   │   ├── seasons.js         Sæsoner og deres bonusser
│   │   ├── classes.js         Klasser
│   │   └── distances.js       Måldistancer og sportsgrene
│   ├── data/
│   │   ├── db.js              IndexedDB
│   │   ├── sample.js          Eksempeldata
│   │   └── importers/         ⇦ Al import: fit.js, csv.js, normalize.js, dedupe.js, index.js
│   ├── game/                  Ren spillogik (ingen DOM): engine.js samler alt
│   ├── ui/                    Skærme, komponenter, grafer, store
│   └── util/                  Dato- og talformatering
├── tests/                     Enhedstests + CSV-fixtures
└── scripts/                   Dev-server, service worker-generator, ikoner
```

Spiltilstanden gemmes ikke – den **beregnes** hver gang ud fra aktiviteter og indstillinger (`computeGame(activities, settings, now)`). Det gør logikken nem at teste, og ændringer i balancen slår igennem på al historik.

## Dataimport

| Kilde | Hvad hentes |
|---|---|
| **.FIT** (én eller flere) | sportsgren, starttid, varighed, distance, gns./maks-puls, højdemeter og vandtemperatur (session eller gennemsnit af records). Multisport-filer giver én aktivitet pr. disciplin. |
| **CSV fra Garmin Connect** | Danske og engelske kolonnenavne ("Aktivitetstype"/"Activity Type", "Dato"/"Date", "Tid"/"Time", "Gns. puls"/"Avg HR", "Maks. puls"/"Max HR", "Samlet stigning"/"Total Ascent" …). Danske (`1.234,5`) og engelske (`1,234.5`) talformater. Svømning i meter, ellers km. |

Sportsgrene normaliseres til `swim` (bassin + åbent vand), `bike` (alle cykeltyper), `run` (løb, trail, løbebånd) og `other`.
**Dubletter:** samme sportsgren, start inden for 60 sek. og næsten samme distance (±5 % eller ±50 m) bliver flettet – den mest komplette version vinder, og huller udfyldes fra den anden.

**Ny kilde?** Tilføj et objekt i `src/data/importers/index.js` med `{ id, label, accepts(file), parse(file) }`, der returnerer aktiviteter lavet med `makeActivity()`. En officiel Garmin Connect-integration skal desuden bruge en lille backend til OAuth (se *Fremtid*).

## Spilmekanik

| Mekanik | Regel (justeres i `src/config/`) |
|---|---|
| **Point** | Minutter × zonefaktor (Z1 1,0 · Z2 1,5 · Z3 2,0 · Z4 2,5 · Z5 3,0) ud fra gns. puls i % af maks-puls. Uden puls: × sportsgrensfaktor. **Normaliseret:** en træning på dit eget 4-ugers gennemsnit giver 100 point; over det aftager udbyttet logaritmisk (loft 300). Bonus for *sund fremgang* (7-dagesbelastning 100–120 % af 4-ugers gennemsnit) og *stabilitet* (2+ træninger i hver af de sidste 4 uger). |
| **Maks-puls** | Indtastet værdi → højeste puls i data → 190. |
| **Kort** | Almindelig, sjælden, episk, legendarisk ud fra point og antal bonusser. Tryk på et kort for at se hele pointberegningen. |
| **Klasser** | Ud fra tidsfordelingen de sidste 4 uger: Hajen, Rytteren, Gazellen eller Allrounderen (ingen over 45 % og alle mindst 20 %). Den svageste disciplin giver +25 %. |
| **Sæsoner** | >14 uger: Base (zone 2 +20 %) · 7–14: Opbygning (intervaller +20 %) · 3–6: Top (brick +25 %) · ≤2: Nedtrapning (korte lette pas +15 %, hviledage giver ekstra energi). |
| **Brick/combo** | Løb, der starter højst 30 min efter en cykeltur → combo-kort med 30 % af de to korts point (mindst 40). |
| **Energi** | Hvile +30 (nedtrapning +40), let dag +10, moderat −3, hård −10, 3. hårde dag i træk og frem −25. Energien ved dagens start giver point ×1,0 (≥50), ×0,85 (træt, ≥25) eller ×0,6 (overtrænet). |
| **Bosser** | 3 pr. uge, valgt deterministisk ud fra ugenummer og måned. HP skaleres efter måldistancen. Se `src/config/bosses.js` – en ny boss er ét objekt. |
| **Badges** | 17 i alt, bl.a. Frostrune, Morgenfugl, Bjerggeden, Jernvilje og stribe-badges. Se `src/config/badges.js`. |

## Fremtid (forberedt, ikke bygget)

- **Garmin Connect API** – kræver godkendelse i Garmins udviklerprogram og en backend til OAuth/webhooks. Lægges som en ny importer.
- **Klubligaer, raid-bosser og dueller** – kræver backend. Bosserne er allerede data, så et raid er en boss med fælles HP.
- **Søvn, HRV og Body Battery som energi** – `energyTimeline()` i `src/game/energy.js` er det sted, hvor en ekstra energikilde skal kobles på.

## Licens

MIT. `vendor/fit-file-parser.js` er fra [fit-file-parser](https://github.com/jimmykane/fit-parser) (MIT, se `vendor/fit-file-parser.LICENSE`).
