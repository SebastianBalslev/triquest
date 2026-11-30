// Underklasser fra niveau 15: hver klasse har to valgfrie retninger med en lille passiv effekt.
// Effekten gælder på ture, hvor du var den klasse (klassen ud fra de 4 uger før turen), og kun fremover.
// effect.kind som færdigheder: points (deler loftet GEAR_CAP) | gold | material
export const SUBCLASS_LEVEL = 15;

export const SUBCLASSES = {
  shark: [
    { id: 'havhajen', name: 'Havhajen', icon: '🌊', effect: { kind: 'points', pct: 0.06, when: { subSports: ['openwater'] } }, text: '+6 % på svøm i åbent vand' },
    { id: 'poolsprinteren', name: 'Poolsprinteren', icon: '🏊', effect: { kind: 'points', pct: 0.06, when: { subSports: ['pool'] } }, text: '+6 % på bassinsvømning' },
  ],
  rider: [
    { id: 'klatreren', name: 'Klatreren', icon: '⛰️', effect: { kind: 'points', pct: 0.06, when: { sports: ['bike'], minAscentPerKm: 8 } }, text: '+6 % på cykelture med mindst 8 højdemeter pr. km' },
    { id: 'enkeltstarteren', name: 'Enkeltstarteren', icon: '⏱️', effect: { kind: 'gold', pct: 0.15, when: { sports: ['bike'], minMinutes: 60 } }, text: '+15 % guld på cykelture over 60 min' },
  ],
  gazelle: [
    { id: 'ultraloeberen', name: 'Ultraløberen', icon: '🏔️', effect: { kind: 'points', pct: 0.06, when: { sports: ['run'], minMinutes: 75 } }, text: '+6 % på løb over 75 min' },
    { id: 'banegazellen', name: 'Banegazellen', icon: '⚡', effect: { kind: 'points', pct: 0.06, when: { sports: ['run'], zones: [4, 5] } }, text: '+6 % på hårde løb (zone 4–5)' },
  ],
  allrounder: [
    { id: 'brickspecialisten', name: 'Brickspecialisten', icon: '🔗', effect: { kind: 'points', pct: 0.08, when: { brick: true } }, text: '+8 % på brick-ture' },
    { id: 'tusindkunstneren', name: 'Tusindkunstneren', icon: '🎭', effect: { kind: 'gold', pct: 0.08, when: { sports: ['swim', 'bike', 'run'] } }, text: '+8 % guld på svøm, cykel og løb' },
  ],
};

export const subclassById = (id) => Object.values(SUBCLASSES).flat().find((s) => s.id === id);
