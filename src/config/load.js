// Træningsbelastning (TRIMP) og skaderisiko (akut/kronisk-ratio).
export const LOAD = {
  // Banisters TRIMP: minutter × HRr × a × e^(b × HRr), hvor HRr = (puls − hvilepuls) / (maks − hvilepuls).
  // a/b er Banisters standardværdier for mænd (kvinder: 0,86 / 1,67).
  trimp: { a: 0.64, b: 1.92 },
  defaultRestHr: 50,
  // Uden puls: TRIMP pr. minut efter sportsgren (svarer cirka til rolig zone 2-træning).
  sportPerMin: { swim: 1.1, bike: 0.9, run: 1.2, other: 0.6 },
  acwr: {
    acuteDays: 7,
    chronicDays: 28,
    greenMin: 0.8, // grøn: 0,8–1,3
    greenMax: 1.3,
    yellowMax: 1.5, // gul: 1,3–1,5 (eller under 0,8) · rød: over 1,5
    minHistoryDays: 21, // færre dages historik → "for lidt data"
    minChronicWeekly: 60, // meget lav kronisk belastning giver ustabile tal
  },
};

export const ACWR_STATUS = {
  green: { label: 'Grøn', icon: '🟢', color: 'var(--good)', hint: 'God balance mellem belastning og form.' },
  yellowHigh: { label: 'Gul', icon: '🟡', color: 'var(--warn)', hint: 'Belastningen stiger hurtigt. Øg roligere de næste dage.' },
  yellowLow: { label: 'Gul', icon: '🟡', color: 'var(--warn)', hint: 'Lav belastning i forhold til normalt. Fint i en hvileuge eller nedtrapning.' },
  red: { label: 'Rød', icon: '🔴', color: 'var(--bad)', hint: 'Høj skaderisiko. Hold igen, og prioritér hvile og let træning.' },
  unknown: { label: 'For lidt data', icon: '⚪', color: 'var(--text-3)', hint: 'Skaderisikoen beregnes, når der er mindst 3 ugers træning.' },
};
