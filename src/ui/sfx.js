// Lydeffekter med Web Audio API (ingen lydfiler) og vibration.
import { SOUNDS, VIBRATIONS } from '../config/feel.js';
import { reducedMotion } from './fx.js';

let ctx = null;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Spil en lyd fra SOUNDS. Kræver, at brugeren har trykket på noget (browserregel). */
export function playSound(name) {
  const s = SOUNDS[name];
  const ac = s && audio();
  if (!ac) return;
  const t0 = ac.currentTime + 0.01;
  const out = ac.createGain();
  out.gain.value = s.gain;
  out.connect(ac.destination);
  if (s.type === 'noise') {
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * s.dur), ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 2400;
    src.buffer = buf; src.connect(filter); filter.connect(out); src.start(t0);
    return;
  }
  if (s.type === 'thump') {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(s.from, t0);
    o.frequency.exponentialRampToValueAtTime(s.to, t0 + s.dur);
    out.gain.setValueAtTime(s.gain, t0);
    out.gain.exponentialRampToValueAtTime(0.001, t0 + s.dur);
    o.connect(out); o.start(t0); o.stop(t0 + s.dur + 0.05);
    return;
  }
  for (const [freq, at, dur] of s.notes) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = s.type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(1, t0 + at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    o.connect(g); g.connect(out); o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
  }
}

export function vibrate(name) {
  const pattern = VIBRATIONS[name];
  if (pattern && typeof navigator.vibrate === 'function' && !reducedMotion()) navigator.vibrate(pattern);
}

/** Lav en effekt-funktion ud fra indstillingerne (lyd fra som standard, vibration til). */
export function makeEffects(getSettings) {
  return {
    onEffect(name) {
      const s = getSettings();
      try {
        if (s.sound) playSound(name);
        if (s.vibrate !== false) vibrate(name);
      } catch { /* lyd/vibration er ikke vigtig nok til at fejle */ }
    },
  };
}
