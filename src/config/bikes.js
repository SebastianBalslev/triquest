// Cykelværkstedet. Alt er data: cykler, komponenter, slid, priser og mesterskab.
//
// Cykel:      { id, name, icon, frame ('road'|'gravel'|'tt'|'trainer'), price, start?, indoor?, unlock: { level, mastery: { [cykel]: niveau }, area }, bonus: { pct, when } }
//             bonus.when bruger de samme betingelser som udstyr (sports, subSports, minMinutes …) + maxAscentPerKm.
// Komponent:  { id, name, icon, wearKm (null = slides ikke), mats: [materialer til opgradering], effect }
//   effect.kind: points   – ekstra point (tæller med i udstyrsloftet GEAR_CAP), evt. kun når `when` er opfyldt
//                gold     – ekstra andel guld af cykelturens kort
//                material – flere af et materiale fra cykelturen
//                energy   – ekstra energi efter cykelture, der opfylder `when`
//                mastery  – mere cykel-mesterskab pr. km
//   effect.values: værdien for niveau 1–5. Slidt komponent giver halv effekt.
export const BIKES = [
  { id: 'landevej', name: 'Landevejscykel', icon: '🚲', frame: 'road', price: 0, start: true, bonus: { pct: 0.03, when: { sports: ['bike'], subSports: ['road', null] } }, text: '+3 % på landevejsture' },
  { id: 'gravel', name: 'Gravelcykel', icon: '🚵', frame: 'gravel', price: 900, unlock: { level: 6, mastery: { landevej: 3 }, area: 'skovene' }, bonus: { pct: 0.1, when: { sports: ['bike'], subSports: ['gravel', 'mtb', 'trail'] } }, text: '+10 % på grus, trail og MTB' },
  { id: 'smart', name: 'Smart-hometrainer', icon: '🏠', frame: 'trainer', price: 1000, indoor: true, unlock: { level: 5 }, bonus: { pct: 0.08, when: { sports: ['bike'], subSports: ['indoor'] } }, text: '+8 % indendørs. Indendørs ture tæller automatisk på hometraineren.' },
  { id: 'tt', name: 'TT-cykel', icon: '🚴', frame: 'tt', price: 1500, unlock: { level: 10, mastery: { landevej: 5 }, area: 'alperne' }, bonus: { pct: 0.1, when: { sports: ['bike'], minMinutes: 60, maxAscentPerKm: 8 } }, text: '+10 % på ture over 60 min med under 8 højdemeter pr. km' },
];

export const BIKE_COMPONENTS = [
  { id: 'stel', name: 'Stel', icon: '🔺', wearKm: null, mats: ['kulfiber', 'bolte'], effect: { kind: 'gold', values: [0, 0.05, 0.1, 0.15, 0.2] } },
  { id: 'hjul', name: 'Hjul', icon: '🛞', wearKm: 10000, mats: ['kulfiber', 'aero'], effect: { kind: 'points', values: [0, 0.01, 0.02, 0.03, 0.04], when: { minMinutes: 60 } } },
  { id: 'drivlinje', name: 'Drivlinje', icon: '⛓️', wearKm: 3000, mats: ['bolte'], effect: { kind: 'material', material: 'bolte', values: [0, 0.15, 0.3, 0.45, 0.6] } },
  { id: 'styr', name: 'Styr/aero', icon: '🔱', wearKm: null, mats: ['aero', 'bolte'], effect: { kind: 'material', material: 'aero', values: [0, 0.1, 0.2, 0.35, 0.5] } },
  { id: 'sadel', name: 'Sadel', icon: '💺', wearKm: 8000, mats: ['gummi', 'bolte'], effect: { kind: 'energy', values: [0, 1, 2, 3, 4], when: { minMinutes: 90 } } },
  { id: 'daek', name: 'Dæk', icon: '⭕', wearKm: 4000, mats: ['gummi'], effect: { kind: 'points', values: [0, 0.01, 0.015, 0.02, 0.03] } },
  { id: 'computer', name: 'Computer/wattmåler', icon: '📟', wearKm: null, mats: ['bolte', 'aero'], effect: { kind: 'mastery', values: [0, 0.1, 0.2, 0.35, 0.5] } },
];

export const MAX_COMPONENT_LEVEL = 5;

/** Pris for at opgradere TIL et niveau: guld + materialer (første materiale fuldt, de øvrige halvt). */
export const UPGRADE_COST = {
  gold: { 2: 150, 3: 350, 4: 700, 5: 1400 },
  mats: { 2: 40, 3: 90, 4: 180, 5: 320 },
};

/** Service af en slidt komponent (nulstiller slid). Prisen stiger med komponentens niveau. */
export const SERVICE_COST = { goldBase: 30, goldPerLevel: 20, mats: { bolte: 10 }, matsPerLevel: true };

/** Veksling af guld til bolte i værkstedet – med vilje en dårlig kurs (bolte fra cykel-km er den gode vej). */
export const BOLT_EXCHANGE = { goldPerBolt: 10, steps: [10, 50] };

/** Løbesko (udstyr med wearKm) serviceres med guld og gummi. */
export const SHOE_SERVICE_COST = { gold: 60, mats: { gummi: 40 } };

/** Indendørs ture uden distance regnes om til km ved denne fart. */
export const INDOOR_KMH = 28;

/** Cykel-mesterskab: XP = km på cyklen (efter startdatoen). Grænser for niveau 1, 2, 3 … */
export const BIKE_MASTERY = {
  levels: [0, 100, 250, 500, 900, 1500, 2400, 3600, 5000, 7000],
  nameplateLevel: 3, // navneplade på stellet
};

/** Lak, der låses op af cyklens eget mesterskab. */
export const BIKE_PAINTS = [
  { id: 'standard', name: 'Fabrikslak', value: null, level: 1 },
  { id: 'lava', name: 'Lavarød', value: '#d63a2f', level: 2 },
  { id: 'mint', name: 'Mint', value: '#34d399', level: 4 },
  { id: 'nat', name: 'Midnat', value: '#2a2f45', level: 5 },
  { id: 'guld', name: 'Guld', value: '#d4a017', level: 7 },
  { id: 'nordlys', name: 'Nordlys', value: 'url(#bike-nordlys)', level: 9 },
];

export const FRAME_COLORS = { road: '#3b82f6', gravel: '#a16207', tt: '#e11d48', trainer: '#64748b' };

export const bikeById = (id) => BIKES.find((b) => b.id === id);
export const componentById = (id) => BIKE_COMPONENTS.find((c) => c.id === id);
