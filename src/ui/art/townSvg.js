// Træningsbyen som isometrisk SVG i samme håndtegnede stil som karakteren. Ingen emoji.
// Hvert kvarter er 6 × 6 felter: fire grunde (svøm, cykel, løb, hvile), et torv i midten og veje imellem.
import { shade } from './palette.js';

const TW = 40, TH = 20; // feltets bredde og højde
const LOTS = { svoem: [0, 0], cykel: [4, 0], loeb: [0, 4], hvile: [4, 4] };
const PAL = {
  grass: { winter: '#e8edf3', spring: '#9be7a8', summer: '#5ccf7a', autumn: '#b5b45f' },
  tree: { winter: '#f1f5f9', spring: '#5ad17a', summer: '#1f9d55', autumn: '#e8792b' },
  tree2: { winter: '#dbe3ec', spring: '#84e09a', summer: '#38b26a', autumn: '#d4a017' },
  sky: { day: ['#bfe3fb', '#e9f6ff'], evening: ['#f59e5b', '#6d4fc2'], night: ['#0c1330', '#26215e'] },
};

const r1 = (n) => Math.round(n * 10) / 10;

export function townSvg(town, { districts = town.districts, grow = new Set(), small = false, interactive = true } = {}) {
  const { season, time } = town;
  const lit = time !== 'day';
  const snow = season === 'winter';
  const ox = 6 * TW / 2 + 30; // forskydning, så hele kvarteret er synligt
  const oy = 30;
  const DX = 7; // næste kvarter forskydes 7 felter
  const iso = (gx, gy, h = 0) => [ox + (gx - gy) * TW / 2, oy + (gx + gy) * TH / 2 - h];
  const pts = (list) => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');
  const poly = (list, fill, extra = '') => `<polygon points="${pts(list)}" fill="${fill}" ${extra}/>`;
  const tile = (gx, gy, fill, w = 1, d = 1) => poly([iso(gx, gy), iso(gx + w, gy), iso(gx + w, gy + d), iso(gx, gy + d)], fill, `stroke="${shade(fill, -0.08)}" stroke-width=".6"`);
  const box = (gx, gy, w, d, h, color, { roof = null, windows = 0 } = {}) => {
    const top = roof ?? (snow ? '#f8fafc' : shade(color, 0.15));
    let s = poly([iso(gx, gy + d), iso(gx + w, gy + d), iso(gx + w, gy + d, h), iso(gx, gy + d, h)], shade(color, -0.15)) // venstre side
      + poly([iso(gx + w, gy), iso(gx + w, gy + d), iso(gx + w, gy + d, h), iso(gx + w, gy, h)], shade(color, -0.3)) // højre side
      + poly([iso(gx, gy, h), iso(gx + w, gy, h), iso(gx + w, gy + d, h), iso(gx, gy + d, h)], top);
    for (let i = 0; i < windows; i++) {
      const f = (i + 0.6) / (windows + 0.2);
      const [x, y] = iso(gx + w * f, gy + d, h * 0.45);
      s += `<rect x="${r1(x - 3)}" y="${r1(y - 4)}" width="5" height="6" fill="${lit ? '#fde68a' : '#9cc9f5'}" ${lit ? 'class="lit"' : ''}/>`;
    }
    return s;
  };
  const tree = (gx, gy, k = 1) => {
    const [x, y] = iso(gx, gy);
    return `<g><rect x="${r1(x - 1.5)}" y="${r1(y - 9 * k)}" width="3" height="${r1(9 * k)}" fill="#7c4a24"/><circle cx="${r1(x)}" cy="${r1(y - 13 * k)}" r="${r1(7 * k)}" fill="${PAL.tree[season]}"/><circle cx="${r1(x + 3)}" cy="${r1(y - 15 * k)}" r="${r1(4 * k)}" fill="${PAL.tree2[season]}"/></g>`;
  };
  const ring = (cx, cy, rx, ry, w, color, h = 0) => {
    const [x, y] = iso(cx, cy);
    if (!h) return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
    return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${rx + w / 2}" ry="${ry + w / 4}" fill="${shade(color, -0.25)}"/><rect x="${r1(x - rx - w / 2)}" y="${r1(y - h)}" width="${rx * 2 + w}" height="${h}" fill="${shade(color, -0.25)}"/><ellipse cx="${r1(x)}" cy="${r1(y - h)}" rx="${rx + w / 2}" ry="${ry + w / 4}" fill="${color}"/><ellipse cx="${r1(x)}" cy="${r1(y - h)}" rx="${rx - w / 2}" ry="${ry - w / 4}" fill="${PAL.grass[season]}"/>`;
  };
  const lamp = (gx, gy) => { const [x, y] = iso(gx, gy); return `<rect x="${r1(x - 0.8)}" y="${r1(y - 16)}" width="1.6" height="16" fill="#334155"/><circle cx="${r1(x)}" cy="${r1(y - 17)}" r="2.6" fill="${lit ? '#fde68a' : '#cbd5e1'}" ${lit ? 'class="lit"' : ''}/>`; };

  // Hver bygning pr. niveau (gx, gy = grundens hjørne, 2 × 2 felter)
  const DRAW = {
    svoem(l, gx, gy) {
      if (l === 0) return tile(gx, gy, '#d9c7a2', 2, 2) + box(gx + 0.8, gy + 0.8, 0.15, 0.15, 10, '#a16207');
      let s = tile(gx, gy, snow ? '#e5e7eb' : '#e7e5e4', 2, 2);
      if (l === 1) return s + poly([iso(gx + 0.3, gy + 0.3), iso(gx + 1.7, gy + 0.3), iso(gx + 1.7, gy + 1.7), iso(gx + 0.3, gy + 1.7)], snow ? '#bae6fd' : '#38bdf8');
      const hallW = l >= 4 ? 1.9 : 1.6;
      s += box(gx + 0.05, gy + 0.05, hallW, hallW, l >= 4 ? 26 : 18, '#dbe4ee', { roof: snow ? '#f8fafc' : '#8fd3f5', windows: l >= 4 ? 5 : 3 });
      if (l >= 3) s += box(gx + 1.7, gy + 0.1, 0.22, 0.22, 34, '#94a3b8') + `<path d="M${r1(iso(gx + 1.8, gy + 0.2, 34)[0])} ${r1(iso(gx + 1.8, gy + 0.2, 34)[1])} l-12 6" stroke="#475569" stroke-width="2"/>`;
      if (l >= 4) { const [x, y] = iso(gx + 1, gy + 1, 26); s += `<rect x="${r1(x - 0.6)}" y="${r1(y - 16)}" width="1.2" height="16" fill="#475569"/><path d="M${r1(x)} ${r1(y - 16)} h10 l-3 3 l3 3 h-10z" fill="#0ea5e9"/>`; }
      if (l >= 5) s += box(gx + 0.1, gy + 1.65, 1.8, 0.3, 6, '#64748b') + box(gx + 0.1, gy + 1.8, 1.8, 0.18, 11, '#94a3b8') + `<text x="${r1(iso(gx + 1, gy + 2)[0])}" y="${r1(iso(gx + 1, gy + 2)[1] + 2)}" text-anchor="middle" font-size="7" font-weight="700" fill="#0f172a">50 M</text>`;
      return s;
    },
    cykel(l, gx, gy) {
      let s = tile(gx, gy, PAL.grass[season], 2, 2);
      if (l === 0) {
        for (let i = 0; i < 4; i++) { const [x1, y1] = iso(gx + 0.2, gy + 0.3 + i * 0.4), [x2, y2] = iso(gx + 1.8, gy + 0.3 + i * 0.4); s += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${shade(PAL.grass[season], -0.15)}" stroke-width="1.5"/>`; }
        return s;
      }
      if (l <= 3) {
        const c = l === 1 ? '#c8a26b' : '#4b5563';
        s += poly([iso(gx, gy + 0.75), iso(gx + 2, gy + 0.75), iso(gx + 2, gy + 1.25), iso(gx, gy + 1.25)], c);
        if (l >= 2) s += `<line x1="${r1(iso(gx, gy + 1)[0])}" y1="${r1(iso(gx, gy + 1)[1])}" x2="${r1(iso(gx + 2, gy + 1)[0])}" y2="${r1(iso(gx + 2, gy + 1)[1])}" stroke="#f8fafc" stroke-width="1" stroke-dasharray="4 4"/>`;
        if (l >= 3) s += poly([iso(gx + 0.75, gy), iso(gx + 1.25, gy), iso(gx + 1.25, gy + 2), iso(gx + 0.75, gy + 2)], c) + lamp(gx + 0.6, gy + 0.6) + lamp(gx + 1.4, gy + 1.4);
        return s;
      }
      if (l === 4) return s + ring(gx + 1, gy + 1, 30, 15, 6, '#64748b') + tree(gx + 1, gy + 1, 0.7);
      return s + ring(gx + 1, gy + 1, 30, 15, 7, '#d97706', 12) + box(gx + 1.85, gy + 0.4, 0.12, 0.12, 22, '#334155') + `<circle cx="${r1(iso(gx + 1.9, gy + 0.45, 24)[0])}" cy="${r1(iso(gx + 1.9, gy + 0.45, 24)[1])}" r="3" fill="${lit ? '#fef9c3' : '#e2e8f0'}" ${lit ? 'class="lit"' : ''}/>`;
    },
    loeb(l, gx, gy) {
      let s = tile(gx, gy, PAL.grass[season], 2, 2);
      if (l === 0) return s + tree(gx + 0.5, gy + 0.6, 0.6) + tree(gx + 1.4, gy + 1.2, 0.5);
      if (l <= 2) {
        s += `<path d="M${pts([iso(gx + 0.1, gy + 1.8), iso(gx + 0.9, gy + 1.1), iso(gx + 1.2, gy + 0.6), iso(gx + 1.9, gy + 0.2)]).replace(/ /g, ' L')}" stroke="#b08654" stroke-width="5" fill="none" stroke-linecap="round"/>`;
        s += tree(gx + 0.4, gy + 0.4) + tree(gx + 1.6, gy + 1.5) + tree(gx + 0.3, gy + 1.2, 0.8);
        if (l >= 2) s += lamp(gx + 1, gy + 1.4) + lamp(gx + 1.5, gy + 0.6);
        return s;
      }
      s += ring(gx + 1, gy + 1, 30, 15, 7, '#dc2626') + ring(gx + 1, gy + 1, 30, 15, 0.8, '#fde2e2');
      if (l >= 4) s += box(gx + 0.1, gy + 1.7, 1.6, 0.25, 9, '#64748b', { windows: 0 });
      if (l >= 5) s = tile(gx, gy, PAL.grass[season], 2, 2) + ring(gx + 1, gy + 1, 30, 15, 9, '#cbd5e1', 16) + ring(gx + 1, gy + 1, 22, 11, 5, '#dc2626')
        + [[0.05, 0.05], [1.95, 0.05], [0.05, 1.95], [1.95, 1.95]].map(([a, b]) => box(gx + a, gy + b, 0.08, 0.08, 30, '#334155') + `<circle cx="${r1(iso(gx + a, gy + b, 32)[0])}" cy="${r1(iso(gx + a, gy + b, 32)[1])}" r="3" fill="${lit ? '#fef9c3' : '#e2e8f0'}" ${lit ? 'class="lit"' : ''}/>`).join('');
      return s;
    },
    hvile(l, gx, gy) {
      let s = tile(gx, gy, PAL.grass[season], 2, 2);
      if (l === 0) return s;
      const flowers = (n) => Array.from({ length: n }, (_, i) => { const [x, y] = iso(gx + 0.3 + (i % 4) * 0.4, gy + 1.3 + Math.floor(i / 4) * 0.3); return `<circle cx="${r1(x)}" cy="${r1(y - 1)}" r="1.8" fill="${snow ? '#f8fafc' : ['#f472b6', '#facc15', '#f87171', '#a78bfa'][i % 4]}"/>`; }).join('');
      if (l <= 2) {
        s += box(gx + 0.2, gy + 0.2, 1.6, 0.18, 5, '#2f8f4e') + flowers(8);
        if (l >= 2) s += tree(gx + 1.5, gy + 0.9) + box(gx + 0.6, gy + 0.8, 0.5, 0.12, 3, '#92400e');
        return s;
      }
      s += tree(gx + 0.3, gy + 0.3) + tree(gx + 1.7, gy + 0.4, 0.9) + tree(gx + 0.4, gy + 1.7, 0.8) + flowers(6);
      if (l >= 4) { const [x, y] = iso(gx + 1.1, gy + 1.1); s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="18" ry="8" fill="${snow ? '#dbeafe' : '#60a5fa'}"/>`; }
      if (l >= 5) {
        s += box(gx + 1.3, gy + 1.3, 0.65, 0.65, 14, '#f5e6c8', { roof: snow ? '#f8fafc' : '#b45309', windows: 2 });
        const [x, y] = iso(gx + 1.6, gy + 1.6, 18);
        s += `<g class="steam"><circle cx="${r1(x)}" cy="${r1(y)}" r="3" fill="#fff" opacity=".7"/><circle cx="${r1(x + 4)}" cy="${r1(y - 5)}" r="4" fill="#fff" opacity=".5"/></g>`;
      }
      return s;
    },
  };

  const parts = [];
  let maxGx = 0;
  districts.forEach((d, di) => {
    const bx = di * DX;
    maxGx = bx + 6;
    const lv = Object.fromEntries(d.buildings.map((b) => [b.id, b.level]));
    const roadC = (lv.cykel ?? 0) >= 2 ? '#525c6b' : '#c8a26b';
    const ground = [];
    for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 6; gy++) {
      const road = (gx === 2 || gx === 3 || gy === 2 || gy === 3);
      const plaza = (gx === 2 || gx === 3) && (gy === 2 || gy === 3);
      if (road) ground.push(tile(bx + gx, gy, plaza ? (snow ? '#eef2f6' : '#d6d3d1') : roadC));
    }
    parts.push(`<g class="district" data-season="${d.season}">${ground.join('')}`);
    // Torvet med statuer
    (d.monuments ?? []).slice(0, 9).forEach((m, i) => {
      const gx = bx + 2.25 + (i % 3) * 0.75, gy = 2.25 + Math.floor(i / 3) * 0.75;
      const [x, y] = iso(gx, gy);
      parts.push(`<g class="monument"><title>${m.name}</title>${box(gx - 0.12, gy - 0.12, 0.24, 0.24, 6, '#9ca3af', { roof: '#d1d5db' })}<circle cx="${r1(x)}" cy="${r1(y - 14)}" r="2.6" fill="${m.color}"/><path d="M${r1(x)} ${r1(y - 11.5)} v5 M${r1(x - 3)} ${r1(y - 9)} h6" stroke="${m.color}" stroke-width="2" stroke-linecap="round"/></g>`);
    });
    for (const b of d.buildings) {
      const [gx, gy] = LOTS[b.id];
      const cls = `bld${grow.has(`${d.season}:${b.id}`) ? ' grow' : ''}`;
      parts.push(`<g class="${cls}" ${interactive ? `data-building="${b.id}" data-district="${d.season}" role="button" tabindex="0"` : ''} aria-label="${b.building?.name ?? b.id}: ${b.name} (niveau ${b.level})">${DRAW[b.id](b.level, bx + gx, gy)}${grow.has(`${d.season}:${b.id}`) ? `<g class="sparkle">${[0, 1, 2, 3].map((k) => { const [x, y] = iso(bx + gx + 0.5 + (k % 2), gy + 0.5 + Math.floor(k / 2), 20); return `<circle cx="${r1(x)}" cy="${r1(y)}" r="2" fill="#fde68a" style="--k:${k}"/>`; }).join('')}</g>` : ''}</g>`);
    }
    parts.push('</g>');
  });

  // Figurer i det nyeste kvarter
  const cur = districts.at(-1);
  const bx = (districts.length - 1) * DX;
  const lvCur = Object.fromEntries(cur.buildings.map((b) => [b.id, b.level]));
  const walker = (from, to, body, i, dur) => {
    const [x0, y0] = iso(...from), [x1, y1] = iso(...to);
    return `<g class="walker" style="--dx:${r1(x1 - x0)}px;--dy:${r1(y1 - y0)}px;--dur:${dur}s;--delay:${-i * 1.7}s"><g transform="translate(${r1(x0)} ${r1(y0)})">${body}</g></g>`;
  };
  const runnerB = '<circle cx="0" cy="-9" r="2.2" fill="#f1c9a5"/><path d="M0 -7 v5 M0 -5 l-3 2 M0 -5 l3 1 M0 -2 l-2 4 M0 -2 l3 3" stroke="#ef4444" stroke-width="1.8" stroke-linecap="round"/>';
  const bikerB = '<circle cx="-4" cy="-2" r="3" fill="none" stroke="#111827" stroke-width="1.3"/><circle cx="4" cy="-2" r="3" fill="none" stroke="#111827" stroke-width="1.3"/><path d="M-4 -2 L0 -6 L4 -2 M0 -6 L-1 -10" stroke="#2563eb" stroke-width="1.6" fill="none"/><circle cx="-0.5" cy="-12" r="2" fill="#f1c9a5"/>';
  const swimmerB = '<ellipse cx="0" cy="-1" rx="4" ry="1.6" fill="#1d4ed8"/><circle cx="4.5" cy="-1.5" r="1.8" fill="#f1c9a5"/>';
  const figs = [];
  if (lvCur.svoem >= 1) for (let i = 0; i < town.figures.swim; i++) figs.push(walker([bx + 0.45, 0.5 + i * 0.22], [bx + 1.5, 0.5 + i * 0.22], swimmerB, i, 6));
  for (let i = 0; i < town.figures.bike; i++) figs.push(walker([bx - 0.3, 2.4 + (i % 2) * 0.4], [bx + 6.3, 2.4 + (i % 2) * 0.4], bikerB, i, 9));
  for (let i = 0; i < town.figures.run; i++) figs.push(walker([bx + 0.3 + i * 0.15, 5.6], [bx + 1.7, 4.3 + i * 0.1], runnerB, i, 8));

  const [sx0, sx1] = PAL.sky[time];
  const width = ox + maxGx * TW / 2 + 30;
  const height = oy + 6 * TH + (districts.length - 1) * DX * TH / 2 + 24;
  const minX = ox - 6 * TW / 2 - 20;
  const minY = -24;
  const gid = `town-sky-${season}-${time}`;
  const stars = time === 'night' ? Array.from({ length: 14 }, (_, i) => `<circle cx="${minX + ((i * 53) % (width - minX))}" cy="${minY + 4 + ((i * 29) % 40)}" r="${i % 3 ? 0.8 : 1.3}" fill="#f8fafc"/>`).join('') : '';
  return `<svg class="town-svg${small ? ' small' : ''} time-${time} season-${season}"  viewBox="${minX} ${minY} ${width - minX} ${height - minY}" role="img" aria-label="Træningsbyen (${{ winter: 'vinter', spring: 'forår', summer: 'sommer', autumn: 'efterår' }[season]}, ${{ day: 'dag', evening: 'aften', night: 'nat' }[time]})">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sx0}"/><stop offset="1" stop-color="${sx1}"/></linearGradient></defs>
    <rect x="${minX}" y="${minY}" width="${width - minX}" height="${height - minY}" fill="url(#${gid})"/>${stars}
    ${districts.map((d, di) => tile(di * DX - 0.5, -0.5, PAL.grass[season], 7, 7)).join('')}
    ${parts.join('')}
    <g class="figures">${figs.join('')}</g>
    ${snow ? `<g class="snowfall">${Array.from({ length: 18 }, (_, i) => `<circle cx="${minX + ((i * 37) % (width - minX))}" cy="${(i * 23) % height}" r="1.2" fill="#fff" style="--i:${i}"/>`).join('')}</g>` : ''}
  </svg>`;
}
