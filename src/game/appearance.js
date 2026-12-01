// Figurens udseende: trin efter niveau og små kropsændringer efter egenskaberne. Ren JS.
import { APPEARANCE_STAGES, BODY_TRAITS } from '../config/appearance.js';

/** Udseendetrinnet for et niveau: { index, stage, next } */
export function stageFor(level, stages = APPEARANCE_STAGES) {
  let index = 0;
  stages.forEach((s, i) => { if (level >= s.level) index = i; });
  return { index, stage: stages[index], next: stages[index + 1] ?? null };
}

/** Kropsændringer (0 … max) ud fra egenskaberne: { shoulders, legs, lean }. */
export function bodyFor(attributes = [], traits = BODY_TRAITS) {
  const value = (id) => attributes.find((a) => a.id === id)?.value ?? 0;
  const out = { shoulders: 0, legs: 0, lean: 0 };
  for (const t of traits) {
    const f = Math.min(1, Math.max(0, (value(t.attribute) - t.from) / (t.to - t.from)));
    out[t.part] = Math.round(f * t.max * 1000) / 1000;
  }
  return out;
}

/** Bredden af overkrop og ben (skala om figurens midte) ud fra trin og kropsændringer. */
export function figureScale(stage, body) {
  return {
    upper: Math.round((stage.build + body.shoulders - body.lean * 0.6) * 1000) / 1000,
    legs: Math.round((stage.build + body.legs - body.lean * 0.4) * 1000) / 1000,
  };
}

/** Hele udseendet til spiltilstanden. */
export function appearanceFor(level, attributes) {
  const s = stageFor(level);
  const body = bodyFor(attributes);
  return { ...s, body, scale: figureScale(s.stage, body), stages: APPEARANCE_STAGES };
}
