// Lyd og vibration. Toner er [frekvens (Hz), start (sek.), varighed (sek.)].
export const SOUNDS = {
  flip: { type: 'noise', dur: 0.09, gain: 0.25 },
  rare: { type: 'triangle', gain: 0.18, notes: [[523, 0, 0.12], [659, 0.08, 0.12], [784, 0.16, 0.12], [1047, 0.24, 0.3]] },
  hit: { type: 'thump', from: 140, to: 45, dur: 0.25, gain: 0.5 },
  defeat: { type: 'square', gain: 0.1, notes: [[392, 0, 0.15], [330, 0.15, 0.15], [262, 0.3, 0.4]] },
  levelUp: { type: 'square', gain: 0.09, notes: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.5]] },
  coin: { type: 'sine', gain: 0.2, notes: [[988, 0, 0.08], [1319, 0.07, 0.25]] },
  fanfare: { type: 'triangle', gain: 0.16, notes: [[523, 0, 0.1], [784, 0.1, 0.25]] },
};

/** Vibrationsmønstre (ms) – kun ved store øjeblikke. */
export const VIBRATIONS = {
  rare: [30],
  defeat: [80, 40, 120],
  levelUp: [60, 40, 60, 40, 160],
  fanfare: [30, 20, 60],
};
