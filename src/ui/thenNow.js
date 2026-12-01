// "Dengang mod nu": banen (løbebane, bassin, landevej) med to figurer, der bevæger sig efter de rigtige tider,
// og deling som billede (canvas i Instagram-story-format). CSS-animation – respekterer prefers-reduced-motion.
import { html, h, raw } from './dom.js';
import { THEN_NOW } from '../config/thennow.js';
import { fmtNumber } from '../util/format.js';

const W = 320; // banens længde i SVG-enheder
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

/** Præstationen som tekst: tid for distancer, watt/fart for 20 min. */
export function effortText(race, e) {
  if (race.kind === 'distance') return clock(e.value);
  return e.pwr ? `${fmtNumber(e.pwr)} W` : `${fmtNumber(e.value * 3.6, 1)} km/t`;
}

/** Resultatet som sætning. */
export function resultText(t) {
  const r = t.result;
  if (r.winner === 'tie') return 'Dødt løb – præcis lige hurtige.';
  const who = r.winner === 'now' ? 'Dit nye jeg' : `Dig i uge ${t.then.week}`;
  const extra = t.race.kind === 'distance' ? `(${fmtNumber(r.seconds)} sek. hurtigere)` : `(${fmtNumber(r.seconds)} sek. foran)`;
  return `${who} vinder med ${fmtNumber(r.meters)} m ${extra}`;
}

/** En lille figur til banen. */
function mover(sport, color) {
  if (sport === 'swim') return `<g><ellipse cx="0" cy="0" rx="9" ry="3.5" fill="${color}"/><circle cx="10" cy="-1" r="3.6" fill="#f1c9a5"/><path d="M-12 0 l-5 -3 M-12 0 l-5 3" stroke="${color}" stroke-width="2"/></g>`;
  if (sport === 'bike') return `<g><circle cx="-7" cy="5" r="5" fill="none" stroke="#111827" stroke-width="2"/><circle cx="8" cy="5" r="5" fill="none" stroke="#111827" stroke-width="2"/><path d="M-7 5 L0 -3 L8 5 M0 -3 L-2 -10" stroke="${color}" stroke-width="2.5" fill="none"/><circle cx="1" cy="-13" r="3.5" fill="#f1c9a5"/></g>`;
  return `<g><circle cx="0" cy="-12" r="3.6" fill="#f1c9a5"/><path d="M0 -8 L0 2 M0 -5 L-5 0 M0 -5 L5 -1 M0 2 L-4 9 M0 2 L5 8" stroke="${color}" stroke-width="3" stroke-linecap="round"/></g>`;
}

/** Banens SVG med de to figurer. play = start animationen. */
export function raceTrack(t, { play = true } = {}) {
  const race = t.race;
  const dur = THEN_NOW.animSec;
  const bg = race.track === 'pool'
    ? `<rect x="0" y="0" width="${W + 40}" height="70" rx="6" fill="#0ea5e9"/><path d="M0 35 H${W + 40}" stroke="#fef08a" stroke-width="2" stroke-dasharray="6 4"/><rect x="${W + 14}" y="0" width="4" height="70" fill="#f8fafc"/>`
    : race.track === 'road'
      ? `<rect x="0" y="0" width="${W + 40}" height="70" fill="#4b5563"/><path d="M0 35 H${W + 40}" stroke="#f8fafc" stroke-width="2" stroke-dasharray="10 8"/><rect x="0" y="0" width="${W + 40}" height="4" fill="#16a34a"/><rect x="0" y="66" width="${W + 40}" height="4" fill="#16a34a"/>`
      : `<rect x="0" y="0" width="${W + 40}" height="70" rx="6" fill="#b45309"/><path d="M0 35 H${W + 40}" stroke="#f8fafc" stroke-width="1.5"/><rect x="${W + 14}" y="0" width="4" height="70" fill="#f8fafc"/>`;
  const runner = (who, frac, y, color) => `<g class="racer ${play ? 'go' : ''}" style="--x:${(frac * W).toFixed(1)}px;--dur:${dur}s"><g transform="translate(16 ${y}) scale(1.35)">${mover(race.sport, color)}</g></g>`;
  return `<svg class="race-track" viewBox="0 0 ${W + 40} 70" role="img" aria-label="${race.name}: ${resultText(t)}">
    ${bg}
    ${runner('then', t.result.frac.then, 20, '#94a3b8')}
    ${runner('now', t.result.frac.now, 52, '#facc15')}
  </svg>`;
}

/** Hele panelet for ét kapløb (eller en venlig besked). */
export function thenNowCard(t, { play = true } = {}) {
  if (!t.ready) return html`<div class="tn-empty"><b>${t.race.name}</b><p class="small muted">Ikke nok data endnu – kom tilbage om et par uger. Kapløbet kræver en ${t.race.name.toLowerCase()} fra dine første uger og en senere.</p></div>`;
  return html`<div class="tn-card">
    <div class="tn-legend small"><span class="tn-then">Dig i uge ${t.then.week}: <b>${effortText(t.race, t.then)}</b></span><span class="tn-now">Dig nu (uge ${t.now.week}): <b>${effortText(t.race, t.now)}</b></span></div>
    ${raw(raceTrack(t, { play }))}
    <p class="tn-result ${play ? 'go' : ''}" style="--dur:${THEN_NOW.animSec}s">${resultText(t)}</p>
  </div>`;
}

/** Panelet på karakterfanen med valg af disciplin og del-knap. */
export function thenNowPanel(game, selected) {
  const list = game.thenNow ?? [];
  if (!list.length) return '';
  const cur = list.find((t) => t.race.id === selected) ?? list.find((t) => t.ready) ?? list[0];
  return html`<section class="panel" id="then-now">
    <div class="panel-head"><h2>Dengang mod nu</h2>${list.some((t) => t.ready) ? h`<button class="btn btn-sm" data-tn-share>Del som billede</button>` : ''}</div>
    <div class="chips" role="group" aria-label="Disciplin">${list.map((t) => h`<button class="chip" data-tn="${t.race.id}" aria-pressed="${t === cur}">${t.race.name}${t.ready ? '' : ' ·  –'}</button>`)}</div>
    ${raw(thenNowCard(cur))}
    <button class="btn btn-sm" data-tn-replay ${cur.ready ? '' : 'hidden'}>Løb igen</button>
  </section>`;
}

/** Tegn delebilledet (1080 × 1920) og del det – eller download det. */
export async function shareThenNow(game) {
  const list = (game.thenNow ?? []).filter((t) => t.ready);
  if (!list.length) return false;
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1920);
  g.addColorStop(0, '#0b1020'); g.addColorStop(1, '#1e1b4b');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = '#facc15'; x.font = '700 92px system-ui, sans-serif'; x.textAlign = 'center';
  x.fillText('Dengang mod nu', 540, 220);
  x.fillStyle = '#cbd5e1'; x.font = '48px system-ui, sans-serif';
  x.fillText(game.settings.playerName || 'Min fremgang', 540, 300);
  let y = 460;
  for (const t of list) {
    x.textAlign = 'left';
    x.fillStyle = '#f8fafc'; x.font = '700 60px system-ui, sans-serif';
    x.fillText(t.race.name, 100, y);
    const bar = (frac, yy, color, label) => {
      x.fillStyle = '#1f2937'; x.fillRect(100, yy, 880, 56);
      x.fillStyle = color; x.fillRect(100, yy, 880 * frac, 56);
      x.fillStyle = '#0b1020'; x.font = '600 34px system-ui, sans-serif'; x.fillText(label, 120, yy + 40);
    };
    bar(t.result.frac.then, y + 40, '#94a3b8', `Uge ${t.then.week}: ${effortText(t.race, t.then)}`);
    bar(t.result.frac.now, y + 116, '#facc15', `Nu: ${effortText(t.race, t.now)}`);
    x.fillStyle = '#e2e8f0'; x.font = '44px system-ui, sans-serif';
    // Ombryd resultatet, så det holder sig inden for billedet
    let line = ''; let ly = y + 240;
    for (const word of resultText(t).split(' ')) {
      if (x.measureText(`${line}${word} `).width > 880 && line) { x.fillText(line.trim(), 100, ly); line = ''; ly += 56; }
      line += `${word} `;
    }
    x.fillText(line.trim(), 100, ly);
    y += 400;
  }
  x.textAlign = 'center'; x.fillStyle = '#64748b'; x.font = '40px system-ui, sans-serif';
  x.fillText('TriQuest', 540, 1840);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'dengang-mod-nu.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Dengang mod nu' }); return true; } catch { /* afbrudt */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
