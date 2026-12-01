// Færdighedstræet. Ét færdighedspoint pr. niveau. Fire grene med seks færdigheder i tre trin.
// En færdighed koster 1, 2 eller 3 point efter trinnet (SKILL_COST).
// En færdighed i trin 2 eller 3 kræver mindst én færdighed fra forrige trin i samme gren.
// Trin 3 er et valg: man kan kun have én af grenens to færdigheder i trin 3 ad gangen (EXCLUSIVE_TIERS).
// Færdigheder virker kun på ture EFTER, de er lært (ingen point bagud).
//
// effect.kind: points   { pct, when }        – ekstra point, 2–5 % (deler loftet GEAR_CAP med udstyr og cykel)
//              gold     { pct, when }        – ekstra guld af turens kort
//              material { material, pct }    – flere af et materiale (fra ture; kildevand fra hviledage)
//              energyRest { amount }         – ekstra energi på hviledage
//              energyAfter { amount, when }  – ekstra energi efter ture, der opfylder `when`
// when: samme betingelser som udstyr (sports, subSports, zones, winter, minMinutes, minMeters, early …) +
//       negativeSplit (anden halvdel hurtigst, fra dataserien), minCadence { bike, run }, minAscentPerKm
// unlock: { mastery: { [sport]: niveau } } – kræver mesterskab i sportsgrenen (se src/config/mastery.js)
export const SKILL_BRANCHES = [
  { id: 'swim', name: 'Svøm', icon: '🏊' },
  { id: 'bike', name: 'Cykel', icon: '🚴' },
  { id: 'run', name: 'Løb', icon: '🏃' },
  { id: 'rest', name: 'Restitution', icon: '💤' },
];

export const SKILLS = [
  // Svøm
  { id: 'vandfornemmelse', branch: 'swim', tier: 1, name: 'Vandfornemmelse', icon: '💧', effect: { kind: 'points', pct: 0.02, when: { sports: ['swim'] } }, text: '+2 % point på svøm' },
  { id: 'saelskind', branch: 'swim', tier: 1, name: 'Sælskind', icon: '🦭', effect: { kind: 'material', material: 'neopren', pct: 0.25 }, text: '+25 % neopren' },
  { id: 'lang-vejrtraekning', branch: 'swim', tier: 2, name: 'Lang vejrtrækning', icon: '🫧', effect: { kind: 'gold', pct: 0.3, when: { sports: ['swim'], minMeters: 2000 } }, text: '+30 % guld på svømmeture over 2 km' },
  { id: 'staerk-afslutning', branch: 'swim', tier: 2, name: 'Stærk afslutning', icon: '🏁', effect: { kind: 'points', pct: 0.03, when: { sports: ['swim'], negativeSplit: true } }, text: '+3 % når anden halvdel af svømningen er hurtigst' },
  { id: 'havets-herre', branch: 'swim', tier: 3, name: 'Havets herre', icon: '🌊', effect: { kind: 'points', pct: 0.05, when: { subSports: ['openwater'] } }, text: '+5 % på svøm i åbent vand', unlock: { mastery: { swim: 4 } } },
  { id: 'distancesvoemmer', branch: 'swim', tier: 3, name: 'Distancesvømmer', icon: '🐋', effect: { kind: 'points', pct: 0.04, when: { sports: ['swim'], minMinutes: 45 } }, text: '+4 % på svøm over 45 min', unlock: { mastery: { swim: 4 } } },
  // Cykel
  { id: 'kadenskonge', branch: 'bike', tier: 1, name: 'Kadenskonge', icon: '🔄', effect: { kind: 'points', pct: 0.02, when: { sports: ['bike'], minCadence: { bike: 90 } } }, text: '+2 % på cykelture med gns. kadence over 90' },
  { id: 'boltesamler', branch: 'bike', tier: 1, name: 'Boltesamler', icon: '🔩', effect: { kind: 'material', material: 'bolte', pct: 0.2 }, text: '+20 % bolte' },
  { id: 'draftmester', branch: 'bike', tier: 2, name: 'Draftmester', icon: '🌬️', effect: { kind: 'points', pct: 0.03, when: { sports: ['bike'], minMinutes: 120 } }, text: '+3 % på cykelture over 2 timer' },
  { id: 'aerodynamik', branch: 'bike', tier: 2, name: 'Aerodynamik', icon: '🌀', effect: { kind: 'material', material: 'aero', pct: 0.25 }, text: '+25 % aero-fragmenter' },
  { id: 'bjergrytter', branch: 'bike', tier: 3, name: 'Bjergrytter', icon: '⛰️', effect: { kind: 'points', pct: 0.05, when: { sports: ['bike'], minAscentPerKm: 10 } }, text: '+5 % på cykelture med mindst 10 højdemeter pr. km', unlock: { mastery: { bike: 4 } } },
  { id: 'tidskoerer', branch: 'bike', tier: 3, name: 'Tidskører', icon: '⏱️', effect: { kind: 'gold', pct: 0.15, when: { sports: ['bike'], minMinutes: 60 } }, text: '+15 % guld på cykelture over 60 min', unlock: { mastery: { bike: 4 } } },
  // Løb
  { id: 'morgenrytme', branch: 'run', tier: 1, name: 'Morgenrytme', icon: '🌅', effect: { kind: 'points', pct: 0.02, when: { early: true } }, text: '+2 % på ture, der starter før kl. 7' },
  { id: 'gummisaaler', branch: 'run', tier: 1, name: 'Gummisåler', icon: '🟤', effect: { kind: 'material', material: 'gummi', pct: 0.2 }, text: '+20 % gummi' },
  { id: 'negativ-split', branch: 'run', tier: 2, name: 'Negativ split', icon: '📈', effect: { kind: 'points', pct: 0.04, when: { sports: ['run'], negativeSplit: true } }, text: '+4 % når anden halvdel af løbeturen er hurtigst' },
  { id: 'let-paa-foedderne', branch: 'run', tier: 2, name: 'Let på fødderne', icon: '🦶', effect: { kind: 'points', pct: 0.03, when: { sports: ['run'], minCadence: { run: 170 } } }, text: '+3 % på løb med gns. kadence over 170' },
  { id: 'trailkatten', branch: 'run', tier: 3, name: 'Trailkatten', icon: '🐆', effect: { kind: 'points', pct: 0.05, when: { subSports: ['trail'] } }, text: '+5 % på trailløb', unlock: { mastery: { run: 4 } } },
  { id: 'langturen', branch: 'run', tier: 3, name: 'Langturen', icon: '🛤️', effect: { kind: 'points', pct: 0.04, when: { sports: ['run'], minMinutes: 90 } }, text: '+4 % på løb over 90 min', unlock: { mastery: { run: 4 } } },
  // Restitution
  { id: 'andet-pust', branch: 'rest', tier: 1, name: 'Andet pust', icon: '😮‍💨', effect: { kind: 'energyRest', amount: 5 }, text: '+5 energi på hviledage' },
  { id: 'kildevaeld', branch: 'rest', tier: 1, name: 'Kildevæld', icon: '💧', effect: { kind: 'material', material: 'kildevand', pct: 0.5 }, text: '+50 % kildevand' },
  { id: 'rolige-ben', branch: 'rest', tier: 2, name: 'Rolige ben', icon: '🍃', effect: { kind: 'energyAfter', amount: 3, when: { zones: [1, 2] } }, text: '+3 energi efter rolige ture (zone 1–2)' },
  { id: 'hvilens-loen', branch: 'rest', tier: 2, name: 'Hvilens løn', icon: '🪙', effect: { kind: 'gold', pct: 0.1, when: { zones: [1, 2] } }, text: '+10 % guld på rolige ture (zone 1–2)' },
  { id: 'jernhelbred', branch: 'rest', tier: 3, name: 'Jernhelbred', icon: '🛡️', effect: { kind: 'energyRest', amount: 8 }, text: '+8 energi på hviledage', unlock: { mastery: { swim: 3, bike: 3, run: 3 } } },
  { id: 'zen', branch: 'rest', tier: 3, name: 'Zen', icon: '🧘', effect: { kind: 'points', pct: 0.04, when: { zones: [1, 2], minMinutes: 45 } }, text: '+4 % på rolige ture over 45 min', unlock: { mastery: { swim: 3, bike: 3, run: 3 } } },
];

/** Pris i færdighedspoint pr. trin. */
export const SKILL_COST = { 1: 1, 2: 2, 3: 3 };
/** Trin, hvor man kun kan have én af grenens færdigheder ad gangen. */
export const EXCLUSIVE_TIERS = [3];

/** Omfordeling koster guld – stigende for hver gang. */
export const RESPEC = { base: 150, mult: 2 };

export const skillById = (id) => SKILLS.find((s) => s.id === id);
