# TriQuest ⚔️

Et RPG for triatleter, hvor al fremgang kommer fra din rigtige træning fra Garmin. Hver træning bliver til et samlekort med point. Du får en klasse, går gennem sæsoner mod løbsdagen, kæmper mod ugentlige bosser og samler badges – og en energibar belønner fornuftig restitution.

- **Mobil-først PWA** – kan installeres på telefonen og virker offline.
- **Kun statiske filer** – ingen backend, intet build-trin. Hostes direkte på GitHub Pages.
- **Alt gemmes lokalt** i browserens IndexedDB. Intet login. Backup/gendan som JSON.
- **Al tekst er på dansk.**

## Kør lokalt

Kræver Node 22+ (kun til dev-server og tests – appen har ingen afhængigheder).

```bash
git clone https://github.com/SebastianBalslev/triquest.git
cd triquest
npm start          # http://localhost:5173
npm test           # enhedstests (node --test, ingen pakker skal installeres)
```

Alle statiske servere virker også, fx `python3 -m http.server 5173`. Åbn ikke `index.html` direkte som fil – ES-moduler og service worker kræver http(s).

Gå gennem introens 3 trin og vælg **"Prøv med eksempeldata"** for at se appen med 10 ugers realistisk træning (en 70.3-atlet i base-fasen med morgenintervaller, havsvømning i september, bricks, en bakket langtur og en overbelastet uge). Til at prøve importen ligger der to små Garmin-CSV-filer i `tests/fixtures/`.

## Deploy til GitHub Pages

Der er intet build-trin – de filer, der ligger i mappen, er appen.

1. På GitHub: *Settings → Pages → Build and deployment → Deploy from a branch*, vælg `main` og `/ (root)`, og tryk *Save*.
2. Efter et minut ligger appen på **https://sebastianbalslev.github.io/triquest/**. Åbn den på telefonen og vælg "Føj til hjemmeskærm" for at installere den.

`.github/workflows/test.yml` kører testene ved hvert push. Appen virker også fra en undermappe i et andet Pages-repo, fordi alle stier er relative.

**Ved hver ændring:** kør `npm run sw` før commit. Service workeren svarer fra cachen (offline) og henter en frisk kopi i baggrunden, så brugerne får den nye version ved næste åbning.

## Mappestruktur

```
./
├── index.html, styles.css, manifest.webmanifest, sw.js
├── icons/                     App-ikoner (SVG + PNG; `npm run icons` laver PNG'erne igen)
├── vendor/                    fit-file-parser 6.2 (MIT, bundlet som ét ES-modul) og Leaflet 1.9.4 (BSD-2)
├── src/
│   ├── main.js                Router, rendering og handlinger
│   ├── config/                ⇦ Spilbalance og indhold som data
│   │   ├── game.js            Zoner, faktorer, bonusser, energi, sjældenhed, niveauer
│   │   ├── bosses.js          Ugentlige bosser (datadrevne)
│   │   ├── badges.js          Præstationer
│   │   ├── seasons.js         Sæsoner og deres bonusser
│   │   ├── classes.js         Klasser (subclasses.js: underklasser fra niveau 15)
│   │   ├── gear.js            Udstyr og udstyrssæt · bikes.js: cykler, komponenter, slid og mesterskab
│   │   ├── materials.js       Materialer og drop-regler · skills.js: færdighedstræet · mastery.js: mesterskab
│   │   ├── areas.js           Områder (krav, bosser, kapitler) · merchant.js: den rejsende købmand
│   │   └── distances.js       Måldistancer og sportsgrene
│   ├── data/
│   │   ├── db.js, schema.js   IndexedDB og migreringer (v2: streams)
│   │   ├── unzip.js           ZIP-læser (Garmins FIT-download)
│   │   ├── sample.js          Eksempeldata
│   │   └── importers/         ⇦ Al import: fit.js, csv.js, garmin.js, strava.js, normalize.js, dedupe.js, index.js
│   ├── game/                  Ren spillogik (ingen DOM): engine.js samler alt
│   ├── ui/                    Skærme, komponenter, grafer, store (navigation: Rejsen · Kort · Helt · Eventyr · Statistik, ⚙️ i topbjælken)
│   └── util/                  Dato- og talformatering
├── proxy/                     Valgfri Cloudflare Worker-proxy til Garmin (kun hvis CORS blokerer)
├── tests/                     Enhedstests + CSV-fixtures
└── scripts/                   Dev-server, service worker-generator, ikoner og balance-scriptet (balance.js + balance/)
```

Spiltilstanden gemmes ikke – den **beregnes** hver gang ud fra aktiviteter og indstillinger (`computeGame(activities, settings, now)`). Det gør logikken nem at teste, og ændringer i balancen slår igennem på al historik.

## Dataimport

| Kilde | Hvad hentes |
|---|---|
| **.FIT** (én eller flere) | sportsgren, starttid, varighed, distance, gns./maks-puls, højdemeter og vandtemperatur (session eller gennemsnit af records). Multisport-filer giver én aktivitet pr. disciplin. |
| **CSV fra Garmin Connect** | Danske og engelske kolonnenavne ("Aktivitetstype"/"Activity Type", "Dato"/"Date", "Tid"/"Time", "Gns. puls"/"Avg HR", "Maks. puls"/"Max HR", "Samlet stigning"/"Total Ascent" …). Danske (`1.234,5`) og engelske (`1,234.5`) talformater. Svømning i meter, ellers km. |

| **Garmin Connect** (automatisk) | Personlig API-nøgle fra Garmin Connect. Nye aktiviteter hentes, når appen åbnes (højst hvert 15. min.) og med "Hent nu". Første gang hentes ca. et halvt år. Varighed, distance, puls, højdemeter og vandtemperatur. |
| **Strava** (automatisk) | Forbind kontoen under *Mere*. Nye aktiviteter hentes, når appen åbnes (højst hvert 15. min.) og med "Hent nu". Første gang hentes ca. et halvt år. Bevægelsestid, distance, puls, højdemeter og temperatur (svøm). Svøm med GPS = åbent vand, uden = bassin. Trainer-flaget giver hometrainer/løbebånd. |

### Dataserier

FIT-filer, Garmin Connect (FIT-filen hentes via proxyen) og Strava (streams-API'et) giver også **dataserier** sekund for sekund: tid, puls, fart, distance, watt, kadence, højde, temperatur og GPS. De nedsamples til højst ét punkt pr. 5 sek. og gemmes i IndexedDB-storet `streams` (nøgle = aktivitets-id), adskilt fra aktivitetsoversigten. Ved gemning beregnes et kompakt **resumé** på aktiviteten (pulshistogram, bedste præstationer, pulsdrift, GPS-celler …), så spilmotoren ikke skal læse de rå serier. Ændres beregningen, hæves `STREAMS.summaryVersion` i `src/config/streams.js`, og resuméerne genberegnes automatisk. Garmin og Strava henter højst 30/20 serier pr. hentning (Strava tillader 100 kald pr. 15 min.); resten kommer de næste gange.

CSV har ingen dataserier. Funktioner, der kræver dem, viser "Kræver FIT-import", og statistiksiden fortæller, hvor mange aktiviteter der skal importeres igen som FIT. Dataserier kommer med i JSON-backup (version 2; backups fra version 1 kan stadig gendannes).

Vandtemperatur importeres og vises som information på aktiviteten, men har ingen betydning i spillet.

Sportsgrene normaliseres til `swim` (bassin + åbent vand), `bike` (alle cykeltyper), `run` (løb, trail, løbebånd) og `other`.
**Dubletter:** samme sportsgren, start inden for 60 sek. og næsten samme distance (±5 % eller ±50 m) bliver flettet – den mest komplette version vinder, og huller udfyldes fra den anden.

### Garmin Connect-forbindelse

Garmin Connect Personal API giver gratis læseadgang til dine egne data med en personlig API-nøgle ([Garmins dokumentation](https://developer.garmin.com/gc-developer-program/personal/personal-api), [Swagger](https://developer.garmin.com/gc-developer-program/personal/swagger-docs/)).

1. Log ind på Garmin Connect i en browser og åbn <https://connect.garmin.com/app/settings/personalApiToken>.
2. Tryk *Create Key*, acceptér vilkårene, vælg udløb, og kopiér nøglen (den vises kun én gang).
3. I TriQuest: *Mere → Garmin Connect*. Indsæt nøglen og tryk "Forbind med Garmin Connect".

Nøglen byttes til et kortlivet adgangstoken (`POST /personalapitoken-service/personal-api/personal-api-key/token` med `Authorization: ApiKey …`), som bruges til `GET /activitylist-service/activities/search/activities`. Nøgle og token gemmes kun i browserens IndexedDB og kommer ikke med i JSON-backup.

**Proxy er nødvendig:** Garmin tillader ikke kald direkte fra en hjemmeside (CORS), så TriQuest skal bruge en lille gratis Cloudflare Worker, der videresender kaldene. Deploy den med ét tryk og indsæt dens adresse under *Avanceret: proxy* (appen viser vejledningen, når forbindelsen fejler):

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/SebastianBalslev/triquest/tree/main/proxy)

Proxyen gemmer intet, videresender kun de stier TriQuest bruger, og er låst til appens oprindelse. Se [`proxy/README.md`](proxy/README.md) for den manuelle metode.

### Strava-forbindelse

Strava kræver en *client secret* for at udstede login-tokens, og en statisk side kan ikke skjule en hemmelighed. Derfor opretter hver bruger sin egen gratis Strava API-app. Det passer med, at nye Strava-apps alligevel kun må bruges af ejeren, indtil Strava godkender dem til flere brugere.

1. Gå til <https://www.strava.com/settings/api> og opret en app (kategori "Training", hjemmeside = appens adresse).
2. Sæt **Authorization Callback Domain** til `sebastianbalslev.github.io` (eller `localhost` under udvikling).
3. I TriQuest: *Mere → Strava*. Indtast Client ID og Client Secret, og tryk "Forbind med Strava".

Client Secret og tokens gemmes kun i browserens IndexedDB på enheden og kommer **ikke** med i JSON-backup. Afbryd forbindelsen under *Mere → Strava*. Du kan vælge at beholde eller fjerne de hentede aktiviteter.

Skal appen senere bruges af mange, kan en lille token-proxy (fx en Cloudflare Worker), der holder hemmeligheden og videresender `code`/`refresh_token` til `https://www.strava.com/oauth/token`, angives under *Avanceret: token-proxy*. Så skal brugerne ikke have deres egen app. Strava-aktiviteter, der også er importeret som FIT/CSV, flettes af dubletfjernelsen.

Hentning sker kun, når appen er åben. Automatisk hentning i baggrunden kræver Stravas webhooks og dermed en backend.

**Ny kilde?** Tilføj et objekt i `src/data/importers/index.js` med `{ id, label, accepts(file), parse(file) }`, der returnerer aktiviteter lavet med `makeActivity()`. En officiel Garmin Connect-integration skal desuden bruge en lille backend til OAuth (se *Fremtid*).

## Spilmekanik

| Mekanik | Regel (justeres i `src/config/`) |
|---|---|
| **Point** | Minutter × zonefaktor (Z1 1,0 · Z2 1,5 · Z3 2,0 · Z4 2,5 · Z5 3,0) ud fra gns. puls i % af maks-puls. Uden puls: × sportsgrensfaktor. **Normaliseret:** en træning på dit eget 4-ugers gennemsnit giver 100 point; over det aftager udbyttet logaritmisk (loft 300). Bonus for *sund fremgang* (7-dagesbelastning 100–120 % af 4-ugers gennemsnit) og *stabilitet* (2+ træninger i hver af de sidste 4 uger). |
| **Maks-puls** | Indtastet værdi → højeste puls i data → 190. |
| **Kort** | Almindelig, sjælden, episk, legendarisk ud fra point og antal bonusser. Kortsiden kan vises som kort (med distance, tid, zone, tempo/fart, puls og højdemeter) eller som en sorterbar liste med én række pr. aktivitet; filtrene viser samlet tid, distance og point. Tryk på et kort for detaljer: nøgletal (tempo/fart, puls, watt og normaliseret watt, kadence, temperatur, TRIMP, pulsdrift, effektivitet), tid i pulszoner, kurver over turen (puls, tempo/fart, watt, højde, kadence), mellemtider pr. km/5 km/100 m, rutens form (privatzonen skjult), turens bedste præstationer og hele pointberegningen (`src/game/activityDetail.js`). |
| **Klasser** | Ud fra tidsfordelingen de sidste 4 uger: Hajen, Rytteren, Gazellen eller Allrounderen (ingen over 45 % og alle mindst 20 %). Den svageste disciplin giver +25 %. |
| **Sæsoner** | >14 uger: Base (zone 2 +20 %) · 7–14: Opbygning (intervaller +20 %) · 3–6: Top (brick +25 %) · ≤2: Nedtrapning (korte lette pas +15 %, hviledage giver ekstra energi). |
| **Brick/combo** | Løb, der starter højst 30 min efter en cykeltur → combo-kort med 30 % af de to korts point (mindst 40). |
| **Delbelønninger** | Ved 25 %, 50 % og 75 % af hvert niveau får man en lille belønning: guld (5 + 1,5 × niveau), materialer (4 + niveau, materialet skifter) og en lille kiste. Markeringerne vises på XP-baren på forsiden og under Helt, og belønningerne afspilles i "Siden sidst". XP fra startpakken og tidligere sæsoner giver ingen (`LEVEL_MILESTONES` i `src/config/economy.js`). |
| **Niveauer og udhvilet XP** | XP-kurven er fladere op til niveau 20 (ender på 90 % af den oprindelige XP for niveau 20) og har samme skridt som før derover (`XP_CURVE` i `src/config/game.js`). Efter 7+ dage uden aktivitet er man *udhvilet*: de næste ture giver dobbelt XP (kun XP, ikke guld) op til en halv uges gennemsnitlige XP (`RESTED`). Det vises på forsiden, i "Siden sidst" og i kortets detaljer. |
| **Energi** | Hvile +30 (nedtrapning +40), let dag +10, moderat −3, hård −10, 3. hårde dag i træk og frem −25. En dag er hård ved mindst 20 min i zone 4–5 eller over 1,8 × spillerens eget gennemsnit pr. træningsdag (de sidste 28 dage, mindst 240 råpoint) og let under 0,6 × gennemsnittet (mindst 80) – så atleter med stor volumen ikke straffes for normal træning. Energien ved dagens start giver point ×1,0 (≥50), ×0,85 (træt, ≥25) eller ×0,6 (overtrænet). |
| **Bosser** | Hver uge trækkes 3 bosser deterministisk fra de områder, du har låst op; spilleren vælger én (vælger man ikke, tæller den med mest fremgang, når ugen er slut). Hver boss har replikker (start, halv HP, besejret) og en særevne – fx heler Dybets Kraken 15 %, hvis du ikke svømmer i 3 dage, og Pulsfyrsten tager kun skade af zone 4–5. En besejret boss giver point, guld og en kiste. HP skaleres efter spillerens egen træning (gns. timer pr. uge de sidste 4 uger ÷ 7,5 t, gulv 0,35 og loft 1,5 i `src/config/scaling.js`; uden historik bruges måldistancen) og +10 % pr. prestige-stjerne. Uger før denne regel følger de gamle regler (alle 3 tæller). Se `src/config/bosses.js` – en ny boss er ét objekt. |
| **Skaderisiko** | Belastning pr. tur = TRIMP (Banister) ud fra pulsen sekund for sekund, ellers gennemsnitspuls, ellers varighed × sportsfaktor (kræver hvilepuls under *Mere*). Akut/kronisk-ratio = sidste 7 dage / gns. uge de sidste 28 dage: grøn 0,8–1,3, gul 1,3–1,5 eller under 0,8, rød over 1,5 (`src/config/load.js`). |
| **Kalender** | Heatmap over de sidste 52 uger farvet efter belastning eller timer; farvetrinene følger dine egne percentiler. Tryk på en dag for dagens kort. Viser hvilke ugedage der oftest falder ud, og længste/nuværende stribe (`src/game/calendar.js`). |
| **Rekorder** | Hurtigste 1 km/5 km/10 km/halvmaraton (løb), 100/400/1.500 m (svøm), bedste 5 og 20 min (watt eller fart) og 40 km (cykel), fundet med glidende vindue i dataserierne. Uden serie bruges hele turens tid som groft skøn (≈). En ny rekord (mindst 0,5 % bedre) giver +15 % og "Ny rekord!" på kortet (`src/config/records.js`). |
| **Aerob udvikling** | Løb: tempo i zone 2 pr. uge og aerob effektivitet (fart pr. pulsslag). Cykel: gennemsnitsfart, watt (med wattmåler) og effektivitet. Svøm: tempo pr. 100 m. Pulsdrift for ture over 60 min (fart/puls i første vs. anden halvdel; under 5 % = god grundform) (`src/config/aerobic.js`). |
| **Guld og butik** | Guld = 10 % af pointene + guld for bosser, badges, rekorder, prøvelser og udforskning (`src/config/economy.js`). Butikken sælger udstyr til fem pladser (Hoved, Krop, Fødder, Svøm, Tilbehør – cyklen har sit eget værksted) i fire sjældenheder; noget kræver niveau, klasse eller badge. Engangsudstyr giver energi. Alt udstyr er data i `src/config/gear.js`, og den samlede udstyrsbonus pr. tur er højst +30 %. Udstyr virker kun på ture **efter**, det er taget på, så køb ikke ændrer gamle kort. |
| **Områder** | Rejsen er delt i Vadehavet, Skovene, Alperne, Vulkanøen og Kona. Hvert område har oplåsningskrav (km pr. sportsgren efter startdatoen, beståede prøvelser, niveau, mesterskab – fx Skovene 60 km løb, Vulkanøen niveau 16, Kona niveau 25), egne bosser (Skovtrolden, Lavinen, Lavaslangen, Konavinden, Lavamarken …), egne butiksvarer (udstyr og cykler med `unlock.area`) og et kapitel i historien. Rejsekortet viser områderne med lås og fremgang mod kravene. Ugens 3 bosser trækkes fra de områder, der var låst op ved ugens start; områder overføres ved Ny sæson+ (`src/config/areas.js`). |
| **Materialer** | Bolte (1 pr. 5 cykel-km), kulfiber (bosser og kister), aero-fragmenter (1 pr. 2 min i zone 4–5), neopren (5 pr. km åbent vand), gummi (1 pr. 2 løbe-km) og kildevand (3 pr. hel hviledag) – kun efter startdatoen. Bruges sammen med guld til opgraderinger og service. Vises på karakterfanen og i "Siden sidst" (`src/config/materials.js`). |
| **Cykelværksted** | Fanen *Værksted* under Helt. Landevejscykel (start), Gravelcykel (grus/trail/MTB), Smart-hometrainer (indendørs – indendørs ture tæller automatisk på den) og TT-cykel (ture over 60 min med under 8 hm/km); krav og priser i `src/config/bikes.js`, én aktiv cykel ad gangen. Syv komponenter (stel, hjul, drivlinje, styr/aero, sadel, dæk, computer/wattmåler) på niveau 1–5 giver mest guld, materialer, energi og mesterskab; rene pointbonusser (cykel, hjul, dæk) deler loftet med udstyret. Komponenter slides efter rigtige km (fx drivlinje 3.000, dæk 4.000) og giver halv effekt, indtil de serviceres for guld og bolte. Mangler man bolte, kan guld veksles til bolte med en dårlig kurs (`BOLT_EXCHANGE`: 10 guld pr. bolt); løbesko slides efter 700 km og får nye såler for guld og gummi. Cykel-mesterskab (km på cyklen) låser lak og navneplade op, og cyklen tegnes som SVG efter delene. Med Strava kan en rigtig cykel (gear_id) kobles til en cykel i værkstedet. Alt virker kun fremover. Gamle cykeldele fra butikken er refunderet som guld. |
| **Færdighedstræ** | Fanen *Færdigheder* under Helt. Ét færdighedspoint pr. niveau; fire grene (Svøm, Cykel, Løb, Restitution) med seks færdigheder i tre trin. Trin 1 koster 1 point, trin 2 koster 2 og trin 3 koster 3 (`SKILL_COST`); trin 2 og 3 kræver en færdighed fra forrige trin, trin 3 også mesterskab, og i trin 3 kan man kun have én af grenens to færdigheder. Gemte spil blev migreret: færdigheder, der ikke længere var råd til, blev fjernet, og pointene givet tilbage. Fx Negativ split (anden halvdel hurtigst, fra dataserien), Draftmester (cykelture over 2 t), Andet pust (+energi på hviledage), Lang vejrtrækning (+guld på svømmeture over 2 km), Kadenskonge (gns. kadence over 90) og Morgenrytme (før kl. 7). Pointbonusserne er 2–5 %; de virker kun fremover og deler loftet med udstyret. Omfordeling koster guld og bliver dobbelt så dyr hver gang (`src/config/skills.js`). Dataseriernes resumé har nu halvdele og gns. kadence (genberegnes automatisk). |
| **Mesterskab** | Svøm, cykel og løb har hver deres XP (pointene fra sportsgrenens kort efter startdatoen) og niveau; milepæle låser udstyr (`unlock.mastery`) og færdigheder op og vises under *Færdigheder*. Overføres ved Ny sæson+ (`src/config/mastery.js`). |
| **Underklasser** | Fra niveau 15 vælger hver klasse en af to retninger med en lille passiv effekt, fx Hajen → Havhajen (åbent vand) / Poolsprinteren (bassin). Effekten gælder på ture, hvor du var klassen, og kun fremover (`src/config/subclasses.js`). |
| **Udstyrssæt** | Havets, Bjergets og Tidskørerens sæt: 3 dele på én gang giver en ekstra effekt (point under loftet + flere materialer) og en aura om figuren (`SETS` i `src/config/gear.js`). |
| **Hemmelige badges** | Vises som "???", indtil de er låst op – fx træning juleaften, præcis 42,2 km og start kl. 00:00. |
| **Den rejsende købmand** | Øverst i butikken: én sjælden vare pr. uge (udstyr, kosmetik eller en kasse materialer), valgt deterministisk ud fra ugen og kun til salg én gang. Varerne findes ikke i butikken eller i kister (`src/config/merchant.js`). |
| **Trofærum** | Fanen *Trofæer* under Helt: dine cykler, boss-trofæer (antal sejre pr. boss) og Hall of Fame samlet. |
| **Træningsbyen** | Siden *Byen* under Helt og et udsnit på forsiden. Byen vokser over flere sæsoner: byens tal (km, hviledage, bricks …) lægges sammen på tværs af sæsoner og overføres ved Ny sæson+. **Centrum** har fire kernebygninger på trin 0–10 – svømmeanlæg (svømme-km), veje (cykel-km), løbeanlæg (løbe-km) og have (hviledage; lette restitutionsdage med kun zone 1 under 45 min tæller halvt). Ved trin 5 vælger man én af to retninger med eget navn og udseende for trin 6–10 (fx Konkurrencebassinet / Wellnessbadet, Banecykling / Landevejsbyen, Atletikstadionet / Trailcentret, Den botaniske have / Spa-resortet); valget kan kun skiftes for 3.000 guld. Efter trin 10 kommer uendelig pynt: en ny detalje (flag, lys, tilskuere, træer, bænke …) for hver X km, hvor X vokser 15 % pr. detalje, placeret deterministisk. **Kvarterer**: Havnen (niveau 15: havnebad, cykelværksted), Bjergkvarteret (niveau 25: bjergbane, vandrerhjem) og Strandkvarteret (niveau 40: skiftezone, museum med dine badges) – præstationsbygningerne låses op af svøm i åbent vand, cykelopgraderinger, højdemeter, udforskede felter, bricks og badges. **Indbyggere** stiger med uger med stabil træning (mindst 3 ture eller 3 timer); ved 50, 100, 250, 500 og 1.000 holder byen fest med en kiste. Statuer på torvet for bosser og prøvelser, årstid, tid på dagen og figurer som før. Alle krav og navne står i `src/config/town.js` (skaleret efter måldistance, Ironman 1,5). |
| **Dengang mod nu** | Et animeret kapløb mellem spillerens første og nuværende præstation efter spilstartdatoen på 5 km løb (løbebane), 400 m svøm (bassin) og 20 min cykel (landevej – watt omregnet til fart, ellers fart). "Dengang" er den bedste præstation i de første 4 uger (ellers den første), "nu" den bedste senere; begge fra dataseriernes rekorder (også prøvelser). Forskellen vises i meter og sekunder, fx "Dit nye jeg vinder med 293 m". Vises under Helt → Karakter → Egenskaber og automatisk i "Siden sidst" efter en ny rekord eller bestået prøvelse, og kan deles som billede i Instagram-story-format (`src/config/thennow.js`). |
| **Figuren vokser** | Figuren har udseendetrin ved niveau 1, 10, 20, 35 og 50: Nybegynderen i joggingtøj, Motionisten i t-shirt og shorts, Atleten i tri-top, Mesteren i trisuit med pandebånd og Legenden med guldkanter og gylden aura. Udstyr og kosmetik tegnes oven på trinnets standardtøj. Små, positive kropsændringer efter egenskaberne: lidt bredere skuldre ved høj Vandfølelse, kraftigere ben ved høj Kraft, slankere talje ved høj Udholdenhed. Karakterfanen viser en tidslinje med trinene (kommende trin som silhuetter), og et nyt trin afspilles som en forvandling i "Siden sidst" (`src/config/appearance.js`). |
| **Karakter** | Håndtegnet SVG-figur (ingen emoji, `src/ui/art/`), hvor hvert stykke udstyr tegnes på kroppen med en glød i sjældenhedens farve og "popper" ind, når det tages på; alt udstyr har sit eget tegnede ikon. Tryk på en plads for at vælge udstyr. Under figuren er siden delt i Udstyr, Lager, Egenskaber og Garderobe. Figuren viser det udstyr, du har på, niveau, XP, klasse, sæson, egenskaber (Udholdenhed, Fart, Kraft, Vandfølelse, Hjerte, Disciplin – bygget af dine data og prøvelser), aktive bonusser og lager. |
| **Prøvelser** | Hver 6. uge er en prøvelsesuge (ikke i Nedtrapning eller løbsugen; `intervalWeeks` i `src/config/trials.js`). Tests: 5 km på tid eller 30 min fuld fart (→ tærskelpuls), 400 + 200 m (→ CSS) og 20 min fuld indsats (→ FTP = 95 % af watt, eller fart og puls). Spillet foreslår tests ud fra ugens data, og alle ture kan markeres som test fra kortet. Prøvelser giver XP, guld og niveauer i egenskaberne og nye zoner (vist før/efter), som kun gælder for ture efter testen. |
| **Udforskeren** | Verden er delt i felter på ca. 200 × 200 m; felter med GPS fra dine dataserier lyser op gennem "tågen" på et Leaflet/OpenStreetMap-kort (uden net tegnes felterne på et tomt lærred). Nye felter giver XP (med loft pr. tur) og guld; badges for 100/500/1.000 felter og "Ny by". En **privatzone** (radius om fx hjemmet, sættes under *Indstillinger*) skjuler felter på kortet. GPS forlader aldrig enheden – kun kortbillederne hentes fra OpenStreetMap (`src/config/explorer.js`). |
| **Startdato og forhistorie** | Spillet starter ved første import eller forbindelse (`settings.createdAt`). Aktiviteter med **starttid** før startdatoen er forhistorie – også gamle filer, der importeres senere. De bruges til normalisering, klasse, zoner, skaderisiko, statistik, egenskaber og rekorder (rekorder i forhistorien er udgangspunktet), men giver ingen point, XP, guld, boss-skade, badges, kontraktfremgang eller udforsker-belønning, og vises som grå arkivkort, der som udgangspunkt er skjult på kortsiden ("Vis arkivkort"). Første import giver en **startpakke** (gemt én gang): start-XP ud fra forhistorien med loft (niveau 5), titlen «Veteran» ved over 6 måneders historik og én kiste (`START_PACK` i `src/config/economy.js`). Eksempeldata får en startdato før dataene og giver point. Ny sæson+ nulstiller startdatoen; niveau, guld, badges og uåbnede kister overføres. Nuværende spillere fik ved opdateringen flyttet startdatoen til før deres første aktivitet, så ingen mistede noget. |
| **Navigation** | Swipe til venstre/højre skifter mellem de 5 hovedfaner (Rejsen · Kort · Helt · Eventyr · Statistik) – også fra en underside, fx Butik. Swipe virker ikke i rullerækker, kortet i Udforskeren, felter eller åbne vinduer (`src/ui/swipe.js`). |
| **Rejsen** | Forsiden samler niveau og tre nøgletal (energi, skaderisiko, dage til løbet), Træneren, kister, *Denne uge* med ugens boss, ugens kontrakt, rejsekortet med områder og det aktuelle kapitel (foldet sammen) og din klasse og sæson. Alle kort findes under *Kort*. |
| **Siden sidst** | Når du åbner appen, importerer eller synkroniserer, sammenlignes et lille snapshot af det, du sidst så (IndexedDB `snapshot`), med den nye tilstand (`src/game/events.js`). Hændelserne afspilles som en sekvens: kort vendes, rekorder, boss-slag, badges, XP-baren fyldes, niveau op, guld og felter tælles op – med "Spring over". Første gang og efter eksempeldata vises et kort resumé. |
| **Spilfølelse** | CSS-animationer (kortflip, glød efter sjældenhed, ryst ved boss-slag, partikler ved niveau op), tal der tæller op, lydeffekter lavet med Web Audio (ingen lydfiler, `src/config/feel.js`) og vibration ved store øjeblikke. Lyd er slået fra som standard; begge slås til/fra under *Indstillinger*. Reduceret bevægelse respekteres. |
| **Ugens kontrakter** | Hver uge trækkes 3 kontrakter (let/mellem/svær) deterministisk ud fra ugen, vægtet efter sæson, klasse og svageste sportsgren. Kravene (antal, minutter, længste tur) skaleres efter spillerens egen træning de sidste 4 uger (gulv 0,5, loft 1,4), og der er lette kontrakter, der kan klares med 3 pas om ugen. Spilleren vælger én; kun ture efter valget tæller. Gennemført kontrakt giver guld (og evt. en kiste). Er skaderisikoen rød ved ugens start, tilbydes kun hvilekontrakter. Data i `src/config/contracts.js`. |
| **Kister og kosmetik** | Kister fra bosser, prøvelser og nogle kontrakter med tilfældigt indhold (guld, udstyr eller kosmetik) og åbningsanimation. Sandsynlighederne vises åbent i appen (`src/config/chests.js`, summer til 100 %); indholdet trækkes deterministisk ud fra kisten og gemmes ved åbning, og dubletter bliver til guld. Kosmetik (dragtfarver, hatte, kortrammer, titler og farvetemaer) påvirker aldrig point og kan også købes i butikken (`src/config/cosmetics.js`). |
| **Historie og træner** | Hver sæson er et kapitel med en indledning, der låses op, når sæsonen starter (finalen på løbsdagen). "Træneren" skriver korte beskeder på forsiden efter prioritet: rød skaderisiko ("Tag det roligt i dag – også helte hviler"), løbsdag, nye rekorder og prøvelser, sæsonskift, fravær, valg af kontrakt/boss og daglige tips. Tekster i `src/config/story.js`. |
| **Løbsdag og Ny sæson+** | På løbsdagen (og op til 14 dage efter) bliver forsiden en finale: spillets prognose (svøm fra CSS, cykel fra fart, løb via Riegels formel + træthedstillæg, skift efter distance), indtast sluttid og evt. deltider, og få karakter S/A/B/C for løbet og forberedelsen med en stor afslutningssekvens. Løbet gemmes i Hall of Fame på karakterfanen. Derefter Ny sæson+: nyt mål og dato; niveau, kosmetik og titler beholdes, og en prestige-stjerne ✦ giver bosserne +10 % HP (`src/config/finale.js`). |
| **Intro** | Første gang: 3 trin – navn og avatar, måldistance og løbsdato, importér træning (eller prøv eksempeldata) – mens Træneren forklarer, hvordan man tjener point (`src/config/intro.js`). |
| **Badges** | 21 i alt (4 hemmelige), bl.a. Bølgebryder, Morgenfugl, Bjerggeden, Jernvilje og stribe-badges. Se `src/config/badges.js`. |

## Balance-scriptet

`scripts/balance.js` simulerer forskellige spillertyper gennem et helt år med spillets **rigtige motor** (`computeGame`) og de **rigtige config-filer** og viser, om økonomi, progression og oplåsninger holder. Scriptet ændrer ikke spillets logik.

```bash
npm run balance                                                     # alle profiler × strategier (seed 1, 52 uger)
npm run balance -- --profile=motionist --policy=greedy --seed=1 --weeks=52
npm run balance -- --set economy.goldPerPoint=0.15 --set gear.GEAR_CAP=0.25   # prøv ændringer uden at rette config
npm run balance -- --compare --set gear.GEAR_CAP=0.4                # standard (A) mod ændret (B) side om side
```

- **Atleter** (`scripts/balance/athletes.js`): Nybegynder (sprint, 3–4 t/uge, springer uger over), Motionist (70.3, 6–9 t), Elite (Ironman, 12–18 t, wattmåler, alle prøvelser), Ujævn (skiftevis meget og intet, 4 ugers skadespause) og Veteran (som Motionist + 2 års forhistorie → startpakken). Seedet tilfældighed: samme seed = samme resultat. Aktiviteterne laves med dataserier (puls, fart, watt/kadence, GPS, temperatur) og periodisering mod løbsdatoen. En ny profil er ét objekt i `PROFILES`.
- **Strategier** (`scripts/balance/policies.js`): hver mandag vælges kontrakt (bedste forventede belønning ud fra de seneste uger) og boss; hver søndag åbnes kister, færdigheder læres, underklasse vælges, slidte dele serviceres, og guld bruges. *Grådig* køber straks det bedste, den har råd til; *Sparer* sparer op til det dyreste, den har adgang til.
- **`--set fil.nøgle=værdi`**: config-modulerne omskrives i hukommelsen, mens scriptet kører (filerne på disken røres ikke). `fil.EKSPORT` for konstanter (`gear.GEAR_CAP=0.25`), `fil.nøgle` for en nøgle i et eksporteret objekt (`economy.goldPerPoint=0.15`) og hele stier, også i lister (`materials.MATERIALS.0.drop.rate=0.2`). Værdier læses som JSON. Ukendte nøgler giver en fejl. Med `--compare` køres A (standard eller `--setB …`) og B (`--set …`) i hver sin proces.
- **Advarsler** (`scripts/balance/targets.js`): guld der bliver liggende, uger uden noget nyt at låse op, mere end 2 uger uden nogen belønning (niveau, delbelønning, kiste, badge, boss, kontrakt, rekord eller oplåsning – det almindelige guld pr. kort tæller ikke), lange pauser mellem niveauer, for hurtig oplåsning for Elite, Nybegynderen uden område 2 efter 12 uger, Motionisten uden alle områder, boss- og kontraktrate uden for målet, udstyrsloftet nået før uge 20, point pr. time ikke fair på tværs af niveauer og comeback efter skadespause. Loftet måles som gennemsnit over 3 uger. Grænserne står samlet i `TARGETS`; pauser på mindst 3 uger uden træning (fx en skade) tæller ikke med i reglerne om fremdrift, men enkelte oversprungne uger gør.
- **Rapport**: `balance-report/index.html` (ignoreres af git) med advarsler øverst i rødt/gult, håndtegnede SVG-grafer (niveau, guldsaldo, oplåsninger, andel låst op, bossrate, point pr. time – alle profiler på samme graf), nøgletal ved løbsdagen og en tidslinje pr. profil (områder, cykler, underklasse, første episke udstyr, niveauer, byggetrin og udseendetrin). CSV pr. kørsel i `balance-report/csv/` (semikolon, åbner i Excel) og et kort resumé i terminalen.

**Kodeændringer** kan ikke prøves med `--set`. Gem i stedet en kørsel før ændringen med `--save=balance-report/foer.json`, og sammenlign bagefter med `--compare-with=balance-report/foer.json` (A = før, B = nuværende kode).

**Sådan justeres balancen:** kør `npm run balance`, læs advarslerne, prøv en ændring med `--compare --set …`, og ret først config-filen, når B ser bedre ud end A. Kør gerne med flere seeds (`--seed=2`, `--seed=3`) for at se, om et problem er stabilt.

## Fremtid (forberedt, ikke bygget)

- **Garmin push/webhooks** – automatisk hentning, mens appen er lukket, kræver en backend.
- **Klubligaer, raid-bosser og dueller** – kræver backend. Bosserne er allerede data, så et raid er en boss med fælles HP.
- **Søvn, HRV og Body Battery som energi** – Garmin Personal API har endpoints til dem (`/sleep-service`, `/hrv-service`, `/wellness-service/wellness/bodyBattery`). `energyTimeline()` i `src/game/energy.js` er stedet at koble dem på.

## Licens

MIT. `vendor/fit-file-parser.js` er fra [fit-file-parser](https://github.com/jimmykane/fit-parser) (MIT, se `vendor/fit-file-parser.LICENSE`). `vendor/leaflet/` er [Leaflet](https://leafletjs.com) (BSD-2, se `vendor/leaflet/leaflet.LICENSE`). Kortdata © [OpenStreetMap](https://www.openstreetmap.org/copyright)-bidragydere.
