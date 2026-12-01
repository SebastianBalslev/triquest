// Figuren vokser: udseendetrin efter niveau og små kropsændringer efter egenskaberne.
// Trinene kombineres med udstyr og kosmetik: standardtøjet bruges kun, hvor der ikke er udstyr på.
// build: hvor kraftig figuren er (1 = normal). outfit: standardtøjet uden udstyr. aura: legendens gyldne aura.
export const APPEARANCE_STAGES = [
  { level: 1, id: 'nybegynder', name: 'Nybegynderen', build: 0.93, outfit: 'jogging', text: 'Spinkel og spændt i lånt joggingtøj. Alle starter et sted.' },
  { level: 10, id: 'motionist', name: 'Motionisten', build: 0.97, outfit: 'tee', text: 'T-shirt og shorts – træningen er blevet en vane.' },
  { level: 20, id: 'atlet', name: 'Atleten', build: 1, outfit: 'tritop', text: 'Tri-top og rank holdning. Kroppen kender rytmen.' },
  { level: 35, id: 'mester', name: 'Mesteren', build: 1.03, outfit: 'trisuit', text: 'Trisuit og pandebånd – klar til enhver distance.' },
  { level: 50, id: 'legende', name: 'Legenden', build: 1.05, outfit: 'legend', aura: '#facc15', text: 'Guldkanter og en gylden aura. Historierne handler om dig.' },
];

/**
 * Små, positive kropsændringer ud fra egenskaberne (0–99). Værdien under `from` giver ingen ændring, `to` giver fuld.
 * part: shoulders (bredere skuldre) | legs (kraftigere ben) | lean (slankere talje). max = højeste ændring (andel af bredden).
 */
export const BODY_TRAITS = [
  { attribute: 'water', part: 'shoulders', from: 30, to: 90, max: 0.07 },
  { attribute: 'power', part: 'legs', from: 30, to: 90, max: 0.08 },
  { attribute: 'endurance', part: 'lean', from: 30, to: 90, max: 0.05 },
];
