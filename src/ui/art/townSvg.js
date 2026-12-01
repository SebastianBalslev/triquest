// Træningsbyen som isometrisk SVG i samme håndtegnede stil som karakteren. Ingen emoji.
// Centrum er 6 × 6 felter: fire grunde (svøm, cykel, løb, hvile), et torv i midten og veje imellem.
// Kvartererne (Havnen, Bjergkvarteret, Strandkvarteret) lægges rundt om Centrum med to grunde hver.
import { shade } from './palette.js';

const TW = 40, TH = 20; // feltets bredde og højde
const LOTS = { svoem: [0, 0], cykel: [4, 0], loeb: [0, 4], hvile: [4, 4] };
const QUARTER_POS = { centrum: [0, 0], havn: [7, 0], bjerg: [0, 7], strand: [7, 7] };
const EXTRA_LOTS = [[0, 0], [4, 0]]; // de to grunde i et kvarter

/** Deterministisk hash (pyntens placering). */
function hash(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const PAL = {
  grass: { winter: '#e8edf3', spring: '#9be7a8', summer: '#5ccf7a', autumn: '#b5b45f' },
  tree: { winter: '#f1f5f9', spring: '#5ad17a', summer: '#1f9d55', autumn: '#e8792b' },
  tree2: { winter: '#dbe3ec', spring: '#84e09a', summer: '#38b26a', autumn: '#d4a017' },
  sky: { day: ['#bfe3fb', '#e9f6ff'], evening: ['#f59e5b', '#6d4fc2'], night: ['#0c1330', '#26215e'] },
};

const r1 = (n) => Math.round(n * 10) / 10;

export function townSvg(town, { grow = new Set(), small = false, interactive = true, only = null } = {}) {
  const { season, time } = town;
  const lit = time !== 'day';
  const snow = season === 'winter';
  const ox = 0, oy = 0;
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


  // Trin 6–10: hver retning tilføjer en detalje pr. trin oven på trin 5.
  const flag = (gx, gy, color = '#ef4444', h = 18) => { const [x, y] = iso(gx, gy); return `<rect x="${r1(x - 0.6)}" y="${r1(y - h)}" width="1.2" height="${h}" fill="#475569"/><path d="M${r1(x)} ${r1(y - h)} h9 l-3 3 l3 3 h-9z" fill="${color}"/>`; };
  const crowd = (gx, gy, n = 5) => Array.from({ length: n }, (_, i) => { const [x, y] = iso(gx + i * 0.18, gy); return `<circle cx="${r1(x)}" cy="${r1(y - 4)}" r="1.8" fill="${['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7'][i % 5]}"/>`; }).join('');
  const palm = (gx, gy) => { const [x, y] = iso(gx, gy); return `<path d="M${r1(x)} ${r1(y)} q2 -10 0 -18" stroke="#92400e" stroke-width="2" fill="none"/><path d="M${r1(x)} ${r1(y - 18)} q-8 -1 -11 4 M${r1(x)} ${r1(y - 18)} q8 -1 11 4 M${r1(x)} ${r1(y - 18)} q-3 -6 -9 -6 M${r1(x)} ${r1(y - 18)} q3 -6 9 -6" stroke="#16a34a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`; };
  const dome = (gx, gy, r, h, color) => { const [x, y] = iso(gx, gy, h); return `<path d="M${r1(x - r)} ${r1(y)} a${r} ${r * 0.8} 0 0 1 ${r * 2} 0 z" fill="${color}" opacity=".85" stroke="#fff" stroke-opacity=".6"/>`; };
  const BRANCH = {
    svoem: {
      konkurrence: [(gx, gy) => box(gx + 1.9, gy + 0.6, 0.06, 0.6, 18, '#111827', { roof: '#22d3ee' }), (gx, gy) => box(gx + 0.1, gy + 1.45, 1.8, 0.2, 14, '#475569') + crowd(gx + 0.3, gy + 1.5, 7),
        (gx, gy) => dome(gx + 1, gy + 1, 22, 26, '#93c5fd'), (gx, gy) => flag(gx + 0.1, gy + 0.1, '#ef4444', 30) + flag(gx + 1.9, gy + 1.9, '#facc15', 24), (gx, gy) => flag(gx + 1, gy + 0.05, '#2563eb', 40) + crowd(gx + 0.6, gy + 1.9, 8)],
      wellness: [(gx, gy) => palm(gx + 0.15, gy + 1.8) + palm(gx + 1.85, gy + 0.2), (gx, gy) => poly([iso(gx + 1.2, gy + 1.2), iso(gx + 1.9, gy + 1.2), iso(gx + 1.9, gy + 1.9), iso(gx + 1.2, gy + 1.9)], '#5eead4'),
        (gx, gy) => dome(gx + 0.95, gy + 0.95, 20, 26, '#a5f3fc'), (gx, gy) => `<path d="M${pts([iso(gx + 1.9, gy + 0.2, 34), iso(gx + 1.6, gy + 0.8, 20), iso(gx + 1.9, gy + 1.3, 8), iso(gx + 1.6, gy + 1.6, 0)]).replace(/ /g, ' L')}" stroke="#f97316" stroke-width="3" fill="none"/>`, (gx, gy) => dome(gx + 0.95, gy + 0.95, 12, 36, '#facc15')],
    },
    cykel: {
      bane: [(gx, gy) => crowd(gx + 0.2, gy + 1.95, 8), (gx, gy) => [0.2, 1.8].map((a) => box(gx + a, gy + 0.1, 0.06, 0.06, 30, '#334155')).join(''), (gx, gy) => dome(gx + 1, gy + 1, 32, 14, '#cbd5e1'),
        (gx, gy) => box(gx + 1.8, gy + 0.8, 0.08, 0.5, 22, '#111827', { roof: '#38bdf8' }), (gx, gy) => flag(gx + 1, gy + 0.05, '#facc15', 36) + crowd(gx + 0.2, gy + 0.05, 8)],
      landevej: [(gx, gy) => box(gx + 1.85, gy + 1.85, 0.05, 0.05, 12, '#334155', { roof: '#f8fafc' }), (gx, gy) => box(gx + 0.1, gy + 1.5, 0.35, 0.35, 8, '#f97316'), (gx, gy) => `<path d="M${pts([iso(gx + 0.1, gy + 0.2), iso(gx + 0.6, gy + 0.6, 10), iso(gx + 1.1, gy + 0.4, 18)]).replace(/ /g, ' L')}" stroke="#57534e" stroke-width="4" fill="none"/>`,
        (gx, gy) => { const [x1, y1] = iso(gx + 0.6, gy + 1, 0), [x2, y2] = iso(gx + 1.4, gy + 1, 0); return `<path d="M${r1(x1)} ${r1(y1)} v-22 L${r1(x2)} ${r1(y2 - 22)} v22" stroke="#ef4444" stroke-width="3" fill="none"/>`; }, (gx, gy) => flag(gx + 0.3, gy + 0.3, '#facc15', 30) + flag(gx + 1.7, gy + 1.7, '#22c55e', 30)],
    },
    loeb: {
      atletik: [(gx, gy) => [0.1, 1.9].map((a) => box(gx + a, gy + 0.1, 0.06, 0.06, 36, '#334155')).join(''), (gx, gy) => box(gx + 0.1, gy + 1.7, 1.8, 0.25, 20, '#64748b', { roof: '#e2e8f0' }), (gx, gy) => box(gx + 1.85, gy + 0.8, 0.06, 0.5, 20, '#111827', { roof: '#22d3ee' }),
        (gx, gy) => { const [x, y] = iso(gx + 0.15, gy + 1.0, 26); return box(gx + 0.1, gy + 0.95, 0.12, 0.12, 26, '#a8a29e') + `<path d="M${r1(x)} ${r1(y - 2)} q-4 -6 0 -12 q4 6 0 12z" fill="#f97316" class="lit"/>`; }, (gx, gy) => flag(gx + 1, gy + 0.05, '#2563eb', 40) + crowd(gx + 0.4, gy + 1.95, 8)],
      trail: [(gx, gy) => tree(gx + 0.2, gy + 0.2, 0.8) + tree(gx + 1.8, gy + 1.8, 0.8), (gx, gy) => box(gx + 1.75, gy + 0.15, 0.15, 0.15, 34, '#92400e', { roof: '#78350f' }), (gx, gy) => box(gx + 0.15, gy + 1.5, 0.35, 0.3, 10, '#a16207', { roof: '#7c2d12' }) + box(gx + 0.6, gy + 1.65, 0.3, 0.25, 9, '#a16207', { roof: '#7c2d12' }),
        (gx, gy) => `<path d="M${pts([iso(gx + 0.1, gy + 1.0, 12), iso(gx + 1.0, gy + 1.0, 8), iso(gx + 1.9, gy + 1.0, 12)]).replace(/ /g, ' L')}" stroke="#78350f" stroke-width="2" fill="none"/>`, (gx, gy) => flag(gx + 1.85, gy + 0.2, '#22c55e', 46) + tree(gx + 1, gy + 0.2, 1.1)],
    },
    hvile: {
      botanisk: [(gx, gy) => Array.from({ length: 10 }, (_, i) => { const [x, y] = iso(gx + 0.2 + (i % 5) * 0.35, gy + 0.2 + Math.floor(i / 5) * 0.2); return `<circle cx="${r1(x)}" cy="${r1(y - 1)}" r="2" fill="${['#f472b6', '#facc15', '#a78bfa', '#fb7185'][i % 4]}"/>`; }).join(''),
        (gx, gy) => box(gx + 0.15, gy + 0.6, 0.6, 0.45, 12, '#bae6fd', { roof: '#e0f2fe' }), (gx, gy) => `<path d="M${pts([iso(gx + 0.7, gy + 1.2), iso(gx + 1.1, gy + 1.1, 5), iso(gx + 1.5, gy + 1.0)]).replace(/ /g, ' L')}" stroke="#dc2626" stroke-width="3" fill="none"/>`,
        (gx, gy) => dome(gx + 0.5, gy + 0.3, 14, 14, '#bbf7d0'), (gx, gy) => palm(gx + 0.2, gy + 1.8) + palm(gx + 1.8, gy + 0.2) + flag(gx + 1, gy + 0.1, '#16a34a', 30)],
      spa: [(gx, gy) => poly([iso(gx + 0.2, gy + 1.5), iso(gx + 0.6, gy + 1.5), iso(gx + 0.6, gy + 1.9), iso(gx + 0.2, gy + 1.9)], '#67e8f9'), (gx, gy) => box(gx + 0.15, gy + 0.15, 0.4, 0.35, 10, '#92400e', { roof: '#78350f' }),
        (gx, gy) => box(gx + 0.7, gy + 0.1, 0.55, 0.45, 26, '#f5e6c8', { roof: '#b45309', windows: 3 }), (gx, gy) => poly([iso(gx + 0.1, gy + 0.9), iso(gx + 0.6, gy + 0.9), iso(gx + 0.6, gy + 1.3), iso(gx + 0.1, gy + 1.3)], '#22d3ee'), (gx, gy) => flag(gx + 1.2, gy + 0.1, '#facc15', 42) + palm(gx + 0.1, gy + 0.6)],
    },
  };

  // Præstationsbygningerne (trin 0–5) i kvartererne.
  const EXTRA = {
    // Havnebadet: badebro → bøjebane → klubhus → åbent vand-klub (flag og stige) → havnebad med stævner (tribune og startskamler).
    havnebad(l, gx, gy) {
      let s = tile(gx, gy, '#3b82f6', 2, 2);
      if (l === 0) return s;
      s += poly([iso(gx + 0.1, gy + 0.8), iso(gx + 1.9, gy + 0.8), iso(gx + 1.9, gy + 1.15), iso(gx + 0.1, gy + 1.15)], '#a16207');
      if (l >= 2) s += Array.from({ length: 6 }, (_, i) => { const [x, y] = iso(gx + 0.25 + i * 0.3, gy + 1.6); return `<circle cx="${r1(x)}" cy="${r1(y - 1)}" r="1.8" fill="${i % 2 ? '#facc15' : '#ef4444'}"/>`; }).join('');
      if (l >= 3) s += box(gx + 0.2, gy + 0.15, 0.6, 0.5, 13, '#f5e6c8', { roof: '#1d4ed8', windows: 2 });
      if (l >= 4) s += flag(gx + 1.0, gy + 0.2, '#2563eb') + flag(gx + 1.85, gy + 0.2, '#22c55e') + `<path d="M${pts([iso(gx + 1.6, gy + 1.15), iso(gx + 1.6, gy + 1.15, -6)]).replace(/ /g, ' L')}" stroke="#e2e8f0" stroke-width="1.5"/>`;
      if (l >= 5) s += box(gx + 1.1, gy + 0.45, 0.8, 0.25, 10, '#cbd5e1', { roof: '#94a3b8' }) + [0.4, 0.8, 1.2].map((dx) => box(gx + dx, gy + 0.85, 0.1, 0.1, 4, '#f8fafc')).join('') + lamp(gx + 0.1, gy + 1.9);
      return s;
    },
    vaerksted(l, gx, gy) {
      let s = tile(gx, gy, '#d6d3d1', 2, 2);
      if (l === 0) return s;
      if (l === 1) return s + box(gx + 0.6, gy + 0.6, 0.6, 0.5, 9, '#78716c', { roof: '#57534e' });
      s += box(gx + 0.2, gy + 0.2, l >= 4 ? 1.5 : 1.1, 0.9, l >= 4 ? 20 : 14, '#64748b', { roof: '#334155', windows: l >= 4 ? 4 : 2 });
      if (l >= 3) s += box(gx + 0.2, gy + 1.3, 0.8, 0.12, 4, '#1f2937') + flag(gx + 1.5, gy + 1.5, '#f97316', 16);
      if (l >= 4) s += box(gx + 1.5, gy + 0.25, 0.15, 0.15, 34, '#78716c');
      if (l >= 5) { const [x, y] = iso(gx + 0.9, gy + 0.3, 30); s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="7" fill="none" stroke="#facc15" stroke-width="3.5" stroke-dasharray="3 2"/>`; }
      return s;
    },
    bjergbane(l, gx, gy) {
      let s = tile(gx, gy, PAL.grass[season], 2, 2);
      if (l === 0) return s;
      const hill = l >= 4 ? 34 : 22;
      s += box(gx + 0.6, gy + 0.2, 1.2, 1.2, hill * 0.5, '#65a30d', { roof: snow ? '#f8fafc' : '#84cc16' }) + box(gx + 0.9, gy + 0.4, 0.7, 0.7, hill, '#57534e', { roof: snow || l >= 5 ? '#f8fafc' : '#a8a29e' });
      if (l >= 2) { const [x1, y1] = iso(gx + 0.1, gy + 1.8, 4), [x2, y2] = iso(gx + 1.25, gy + 0.75, hill + 6); s += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="#334155" stroke-width="1.2"/><rect x="${r1((x1 + x2) / 2 - 3)}" y="${r1((y1 + y2) / 2)}" width="6" height="5" rx="1" fill="#ef4444"/>`; }
      if (l >= 3) s += box(gx + 0.1, gy + 1.6, 0.35, 0.3, 8, '#e2e8f0', { roof: '#ef4444' });
      if (l >= 5) s += flag(gx + 1.25, gy + 0.75, '#ef4444', 14).replace(/y="([\d.-]+)"/, (m0, v) => `y="${r1(Number(v) - hill)}"`);
      return s;
    },
    vandrerhjem(l, gx, gy) {
      let s = tile(gx, gy, PAL.grass[season], 2, 2);
      if (l === 0) return s;
      if (l === 1) { const [x, y] = iso(gx + 1, gy + 1); return s + `<path d="M${r1(x - 10)} ${r1(y)} L${r1(x)} ${r1(y - 14)} L${r1(x + 10)} ${r1(y)}z" fill="#f97316"/>`; }
      s += box(gx + 0.3, gy + 0.3, l >= 3 ? 1.3 : 0.7, 0.8, l >= 4 ? 26 : l >= 3 ? 16 : 10, '#a16207', { roof: snow ? '#f8fafc' : '#7c2d12', windows: l >= 3 ? 3 : 1 });
      if (l >= 4) s += tree(gx + 1.8, gy + 1.8) + tree(gx + 0.2, gy + 1.8, 0.8);
      if (l >= 5) s += flag(gx + 1.7, gy + 0.3, '#22c55e', 34) + lamp(gx + 1.2, gy + 1.6);
      return s;
    },
    skiftezone(l, gx, gy) {
      let s = tile(gx, gy, '#fde68a', 2, 2);
      if (l === 0) return s;
      const racks = l >= 3 ? 4 : 2;
      for (let i = 0; i < racks; i++) { const [x1, y1] = iso(gx + 0.2, gy + 0.3 + i * 0.35), [x2, y2] = iso(gx + 1.3, gy + 0.3 + i * 0.35); s += `<line x1="${r1(x1)}" y1="${r1(y1 - 5)}" x2="${r1(x2)}" y2="${r1(y2 - 5)}" stroke="#334155" stroke-width="1.5"/>`; }
      if (l >= 2) { const [x, y] = iso(gx + 1.6, gy + 0.5); s += `<path d="M${r1(x - 9)} ${r1(y)} L${r1(x)} ${r1(y - 12)} L${r1(x + 9)} ${r1(y)}z" fill="#f8fafc" stroke="#94a3b8"/>`; }
      if (l >= 3) s += poly([iso(gx + 0.2, gy + 1.6), iso(gx + 1.9, gy + 1.6), iso(gx + 1.9, gy + 1.8), iso(gx + 0.2, gy + 1.8)], '#2563eb');
      if (l >= 4) { const [x1, y1] = iso(gx + 1.6, gy + 1.4), [x2, y2] = iso(gx + 1.6, gy + 2); s += `<path d="M${r1(x1)} ${r1(y1)} v-20 L${r1(x2)} ${r1(y2 - 20)} v20" stroke="#ef4444" stroke-width="3" fill="none"/>`; }
      if (l >= 5) s += crowd(gx + 0.2, gy + 1.95, 8) + flag(gx + 0.1, gy + 0.1, '#facc15', 26);
      return s;
    },
    museum(l, gx, gy, badgeList = []) {
      let s = tile(gx, gy, '#e7e5e4', 2, 2);
      if (l === 0) return s;
      if (l === 1) return s + box(gx + 0.8, gy + 0.8, 0.4, 0.4, 8, '#bae6fd', { roof: '#e0f2fe' });
      const w = l >= 3 ? 1.5 : 1;
      s += box(gx + 0.25, gy + 0.2, w, 0.9, l >= 4 ? 22 : 16, '#f5f5f4', { roof: '#a8a29e' });
      for (let i = 0; i < (l >= 3 ? 5 : 3); i++) s += box(gx + 0.3 + i * (w / (l >= 3 ? 5 : 3)), gy + 1.1, 0.06, 0.06, l >= 4 ? 20 : 14, '#d6d3d1');
      if (l >= 4) s += dome(gx + 0.25 + w / 2, gy + 0.65, 12, 22, '#d4a017');
      if (l >= 5) s += flag(gx + 0.2, gy + 1.8, '#a855f7', 24) + flag(gx + 1.8, gy + 1.8, '#a855f7', 24);
      // Udstilling: et lille skilt pr. badge foran museet
      badgeList.slice(0, 12).forEach((b, i) => { const [x, y] = iso(gx + 0.25 + (i % 6) * 0.27, gy + 1.45 + Math.floor(i / 6) * 0.25); s += `<circle cx="${r1(x)}" cy="${r1(y - 4)}" r="2.6" fill="${b.color ?? '#facc15'}" stroke="#fff" stroke-width=".8"><title>${b.name}</title></circle>`; });
      return s;
    },
  };

  // Uendelig pynt: deterministisk placeret rundt om grunden.
  const ORN = {
    flag: (gx, gy, i) => flag(gx, gy, ['#ef4444', '#3b82f6', '#facc15', '#22c55e'][i % 4], 14),
    lamp: (gx, gy) => lamp(gx, gy),
    spectators: (gx, gy) => crowd(gx - 0.2, gy, 3),
    banner: (gx, gy, i) => { const [x, y] = iso(gx, gy); return `<rect x="${r1(x - 0.6)}" y="${r1(y - 16)}" width="1.2" height="16" fill="#475569"/><rect x="${r1(x + 0.6)}" y="${r1(y - 16)}" width="5" height="9" fill="${['#a855f7', '#f97316'][i % 2]}"/>`; },
    tree: (gx, gy) => tree(gx, gy, 0.55),
    bench: (gx, gy) => box(gx - 0.12, gy - 0.05, 0.25, 0.08, 3, '#92400e'),
    flowers: (gx, gy, i) => { const [x, y] = iso(gx, gy); return `<circle cx="${r1(x)}" cy="${r1(y - 1)}" r="2" fill="${['#f472b6', '#facc15', '#a78bfa'][i % 3]}"/><circle cx="${r1(x + 3)}" cy="${r1(y)}" r="1.6" fill="#fb7185"/>`; },
  };
  const ornamentsFor = (b, gx, gy) => {
    const n = Math.min(30, b.ornaments?.count ?? 0);
    const kinds = b.building.ornament?.kinds ?? ['flag'];
    let s = '';
    for (let i = 0; i < n; i++) {
      const h = hash(`${b.id}:${i}`);
      const side = h % 4, f = ((h >> 3) % 100) / 100;
      const [u, v] = side === 0 ? [f * 2, 0.05] : side === 1 ? [1.95, f * 2] : side === 2 ? [f * 2, 1.95] : [0.05, f * 2];
      s += ORN[kinds[i % kinds.length]](gx + u, gy + v, i);
    }
    return s ? `<g class="ornaments">${s}</g>` : '';
  };

  // Vinterpynt i Centrum (kun om vinteren), i fast rækkefølge fra src/config/town.js. Koordinater er felter i Centrum.
  const dot = (x, y, r, c) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${c}"/>`;
  const LIGHTS = ['#facc15', '#ef4444', '#22c55e', '#38bdf8'];
  const WINTER = {
    lyskaede: (qx, qy) => { const p = [iso(qx + 2, qy + 2, 16), iso(qx + 4, qy + 2, 16), iso(qx + 4, qy + 4, 16)]; return `<path d="M${pts(p).replace(/ /g, ' L')}" stroke="#475569" stroke-width=".8" fill="none"/>` + Array.from({ length: 10 }, (_, i) => { const t = i / 9, [a, b] = t < 0.5 ? [p[0], p[1]] : [p[1], p[2]], u = t < 0.5 ? t * 2 : (t - 0.5) * 2; return dot(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 1.5, 1.3, LIGHTS[i % 4]); }).join(''); },
    juletrae: (qx, qy) => { const [x, y] = iso(qx + 2.6, qy + 2.6); return `<path d="M${r1(x)} ${r1(y - 30)} l-7 11 h4 l-6 9 h5 l-6 9 h20 l-6 -9 h5 l-6 -9 h4 z" fill="#166534"/><rect x="${r1(x - 1.5)}" y="${r1(y - 1)}" width="3" height="3" fill="#78350f"/>` + [[-3, -17], [3, -12], [-4, -7], [4, -4]].map(([dx, dy], i) => dot(x + dx, y + dy, 1.4, LIGHTS[i])).join('') + dot(x, y - 31, 2, '#fde047'); },
    lanterner: (qx, qy) => [[0.3, 2.05], [1.4, 2.05], [4.6, 2.05], [5.6, 2.05]].map(([gx, gy]) => lamp(qx + gx, qy + gy)).join(''),
    snemand: (qx, qy) => { const [x, y] = iso(qx + 1.7, qy + 3.85); return dot(x, y - 3, 4, '#f8fafc') + dot(x, y - 9.5, 3, '#f8fafc') + `<path d="M${r1(x)} ${r1(y - 9.5)} h3" stroke="#f97316" stroke-width="1.2"/><rect x="${r1(x - 2.5)}" y="${r1(y - 15)}" width="5" height="3" fill="#111827"/>`; },
    skoejtebane: (qx, qy) => { const [x, y] = iso(qx + 5.0, qy + 2.5); return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="16" ry="7" fill="#bae6fd" stroke="#f8fafc" stroke-width="1.5"/><path d="M${r1(x - 6)} ${r1(y - 1)} q6 3 12 -1" stroke="#e0f2fe" stroke-width="1" fill="none"/>` + dot(x - 3, y - 4, 1.6, '#ef4444') + dot(x + 5, y - 2, 1.6, '#2563eb'); },
    julemarked: (qx, qy) => [0.2, 0.75, 1.3].map((gx, i) => box(qx + gx, qy + 2.15, 0.35, 0.25, 6, '#a16207', { roof: i % 2 ? '#f8fafc' : '#dc2626' })).join(''),
    sneskulptur: (qx, qy) => { const [x, y] = iso(qx + 3.6, qy + 0.6); return `<path d="M${r1(x - 6)} ${r1(y)} q0 -10 6 -14 q6 4 6 14 z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width=".8"/>` + dot(x, y - 16, 3, '#f1f5f9'); },
    kane: (qx, qy) => { const [x, y] = iso(qx + 3.5, qy + 5.3); return `<path d="M${r1(x - 8)} ${r1(y)} h12 q3 0 3 -3 M${r1(x - 7)} ${r1(y - 1)} v-5 h9 v5" stroke="#b91c1c" stroke-width="2" fill="#dc2626"/><path d="M${r1(x + 9)} ${r1(y - 3)} h6 M${r1(x + 10)} ${r1(y - 3)} v3 M${r1(x + 14)} ${r1(y - 3)} v3 M${r1(x + 15)} ${r1(y - 3)} l2 -4 M${r1(x + 16)} ${r1(y - 6)} l2 -2 M${r1(x + 16)} ${r1(y - 6)} l-1 -2" stroke="#92400e" stroke-width="1.4" fill="none"/>`; },
    gloegg: (qx, qy) => box(qx + 2.15, qy + 4.55, 0.35, 0.3, 7, '#7f1d1d', { roof: '#facc15' }),
    stjerne: (qx, qy) => { const [x, y] = iso(qx + 3, qy + 3, 78); return `<path class="winter-star" d="M${r1(x)} ${r1(y - 6)} l1.8 4 4.2 .4 -3.2 2.8 1 4.2 -3.8 -2.2 -3.8 2.2 1 -4.2 -3.2 -2.8 4.2 -.4z" fill="#fde047"/>`; },
    snefort: (qx, qy) => [0, 0.3, 0.6].map((d) => box(qx + 5.1 + d * 0.5, qy + 3.6, 0.14, 0.14, 4 + (d === 0.3 ? 2 : 0), '#f8fafc', { roof: '#e2e8f0' })).join(''),
    lyshjerte: (qx, qy) => { const [x, y] = iso(qx + 2.4, qy + 0.6, 10); return `<rect x="${r1(x - 0.5)}" y="${r1(y)}" width="1" height="10" fill="#475569"/><path d="M${r1(x)} ${r1(y)} c-6 -4 -6 -10 0 -7 c6 -3 6 3 0 7z" fill="none" stroke="#f43f5e" stroke-width="1.6"/>`; },
    karrusel: (qx, qy) => { const [x, y] = iso(qx + 0.7, qy + 3.6); return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="9" ry="4" fill="#fde68a"/><path d="M${r1(x - 9)} ${r1(y - 12)} L${r1(x)} ${r1(y - 18)} L${r1(x + 9)} ${r1(y - 12)} z" fill="#dc2626"/>` + [-6, 0, 6].map((d) => `<path d="M${r1(x + d)} ${r1(y - 12)} v11" stroke="#facc15" stroke-width="1"/>`).join(''); },
    fyrvaerkeri: (qx, qy) => [[1, 1, 90, '#f472b6'], [5, 5, 96, '#60a5fa']].map(([gx, gy, z, c]) => { const [x, y] = iso(qx + gx, qy + gy, z); return `<g class="firework">${Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<path d="M${r1(x + Math.cos(a) * 2)} ${r1(y + Math.sin(a) * 2)} L${r1(x + Math.cos(a) * 7)} ${r1(y + Math.sin(a) * 7)}" stroke="${c}" stroke-width="1.2"/>`; }).join('')}</g>`; }).join(''),
  };
  const winterFor = (qx, qy) => (town.winter?.visible ? (town.winter.pieces ?? []).map((p) => WINTER[p.id]?.(qx, qy) ?? '').join('') : '');

  const quarters = (town.quarters ?? [{ id: 'centrum', unlocked: true }]).filter((q) => q.unlocked && (!only || only.includes(q.id)));
  const parts = [];
  const bounds = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  const grow1 = (id) => grow.has(id);
  const sparkle = (gx, gy) => `<g class="sparkle">${[0, 1, 2, 3].map((k) => { const [x, y] = iso(gx + 0.5 + (k % 2), gy + 0.5 + Math.floor(k / 2), 20); return `<circle cx="${r1(x)}" cy="${r1(y)}" r="2" fill="#fde68a" style="--k:${k}"/>`; }).join('')}</g>`;
  // Byggeplads: stillads og kran på grundens hjørne, når bygningen er halvvejs mod næste trin.
  const crane = (gx, gy) => {
    const [x, y] = iso(gx + 1.85, gy + 1.85);
    return `<g class="construction"><rect x="${r1(x - 1)}" y="${r1(y - 34)}" width="2" height="34" fill="#f59e0b"/><path d="M${r1(x - 16)} ${r1(y - 33)} H${r1(x + 8)}" stroke="#f59e0b" stroke-width="2"/><path d="M${r1(x - 13)} ${r1(y - 33)} v10" stroke="#334155" stroke-width="1"/><rect x="${r1(x - 15)}" y="${r1(y - 23)}" width="4" height="3" fill="#94a3b8" class="crane-load"/>`
      + `<path d="M${r1(x - 22)} ${r1(y - 2)} v-12 h10 v12 M${r1(x - 22)} ${r1(y - 8)} h10" stroke="#a16207" stroke-width="1.2" fill="none"/></g>`;
  };
  const wrap = (b, inner, gx, gy) => `<g class="bld${grow1(b.id) ? ' grow' : ''}" ${interactive ? `data-building="${b.id}" role="button" tabindex="0"` : ''} aria-label="${b.building.name}: ${b.name} (trin ${b.level} af ${b.max})${b.construction ? ', byggeplads' : ''}">${inner}${b.construction ? crane(gx, gy) : ''}${grow1(b.id) ? sparkle(gx, gy) : ''}</g>`;
  for (const q of quarters) {
    const [qx, qy] = QUARTER_POS[q.id];
    for (const [cx, cy] of [[qx - 0.5, qy - 0.5], [qx + 6.5, qy - 0.5], [qx - 0.5, qy + 6.5], [qx + 6.5, qy + 6.5]]) {
      const [x, y] = iso(cx, cy);
      bounds.x0 = Math.min(bounds.x0, x); bounds.x1 = Math.max(bounds.x1, x); bounds.y0 = Math.min(bounds.y0, y); bounds.y1 = Math.max(bounds.y1, y);
    }
    const ground = [tile(qx - 0.5, qy - 0.5, PAL.grass[season], 7, 7)];
    if (q.id === 'centrum') {
      const lv = Object.fromEntries(town.buildings.map((b) => [b.id, b.level]));
      const roadC = (lv.cykel ?? 0) >= 2 ? '#525c6b' : '#c8a26b';
      for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 6; gy++) {
        const road = gx === 2 || gx === 3 || gy === 2 || gy === 3;
        const plaza = (gx === 2 || gx === 3) && (gy === 2 || gy === 3);
        if (road) ground.push(tile(qx + gx, qy + gy, plaza ? (snow ? '#eef2f6' : '#d6d3d1') : roadC));
      }
      parts.push(`<g class="quarter" data-quarter="centrum">${ground.join('')}`);
      (town.monuments ?? []).slice(0, 9).forEach((m, i) => {
        const gx = qx + 2.25 + (i % 3) * 0.75, gy = qy + 2.25 + Math.floor(i / 3) * 0.75;
        const [x, y] = iso(gx, gy);
        parts.push(`<g class="monument"><title>${m.name}</title>${box(gx - 0.12, gy - 0.12, 0.24, 0.24, 6, '#9ca3af', { roof: '#d1d5db' })}<circle cx="${r1(x)}" cy="${r1(y - 14)}" r="2.6" fill="${m.color}"/><path d="M${r1(x)} ${r1(y - 11.5)} v5 M${r1(x - 3)} ${r1(y - 9)} h6" stroke="${m.color}" stroke-width="2" stroke-linecap="round"/></g>`);
      });
      for (const b of town.buildings) {
        const [lx, ly] = LOTS[b.id];
        const gx = qx + lx, gy = qy + ly;
        let inner = DRAW[b.id](Math.min(5, b.level), gx, gy);
        const adds = b.branch ? BRANCH[b.id]?.[b.branch.id] ?? [] : [];
        for (let i = 0; i < Math.max(0, b.level - 5); i++) inner += adds[i]?.(gx, gy) ?? '';
        inner += ornamentsFor(b, gx, gy);
        parts.push(wrap(b, inner, gx, gy));
      }
      const w = winterFor(qx, qy);
      if (w) parts.push(`<g class="winter-decor" aria-label="Vinterpynt: ${town.winter.pieces.map((p) => p.name).join(', ')}">${w}</g>`);
    } else {
      // Temaet: vand i Havnen, bakker i Bjergkvarteret, sand og hav ved Stranden
      for (let gx = 0; gx < 6; gx++) ground.push(tile(qx + gx, qy + 2, '#525c6b'));
      if (q.id === 'havn') { ground.push(tile(qx - 0.5, qy + 4, '#3b82f6', 7, 2.5)); ground.push(box(qx + 1, qy + 4.6, 0.8, 0.3, 4, '#f8fafc', { roof: '#ef4444' }), box(qx + 3.6, qy + 5.1, 0.7, 0.25, 4, '#f8fafc', { roof: '#2563eb' })); }
      if (q.id === 'bjerg') ground.push(box(qx + 0.3, qy + 3.6, 2, 2, 18, '#4d7c0f', { roof: snow ? '#f8fafc' : '#65a30d' }), box(qx + 3.4, qy + 3.4, 2.2, 2.2, 30, '#57534e', { roof: snow ? '#f8fafc' : '#a8a29e' }), box(qx + 4.1, qy + 4.1, 0.9, 0.9, 46, '#78716c', { roof: '#f8fafc' }));
      if (q.id === 'strand') { ground.push(tile(qx - 0.5, qy + 3, '#fde68a', 7, 1.6)); ground.push(tile(qx - 0.5, qy + 4.6, '#38bdf8', 7, 1.9)); ground.push(palm(qx + 1, qy + 3.4), palm(qx + 4.6, qy + 3.6)); }
      parts.push(`<g class="quarter" data-quarter="${q.id}">${ground.join('')}`);
      town.extras.filter((b) => b.quarter === q.id).forEach((b, i) => {
        const [lx, ly] = EXTRA_LOTS[i];
        const gx = qx + lx, gy = qy + ly;
        parts.push(wrap(b, EXTRA[b.id](b.level, gx, gy, town.badgeList) + ornamentsFor(b, gx, gy), gx, gy));
      });
    }
    parts.push('</g>');
  }

  // Figurer i Centrum
  const walker = (from, to, body, i, dur) => {
    const [x0, y0] = iso(...from), [x1, y1] = iso(...to);
    return `<g class="walker" style="--dx:${r1(x1 - x0)}px;--dy:${r1(y1 - y0)}px;--dur:${dur}s;--delay:${-i * 1.7}s"><g transform="translate(${r1(x0)} ${r1(y0)})">${body}</g></g>`;
  };
  const runnerB = '<circle cx="0" cy="-9" r="2.2" fill="#f1c9a5"/><path d="M0 -7 v5 M0 -5 l-3 2 M0 -5 l3 1 M0 -2 l-2 4 M0 -2 l3 3" stroke="#ef4444" stroke-width="1.8" stroke-linecap="round"/>';
  const bikerB = '<circle cx="-4" cy="-2" r="3" fill="none" stroke="#111827" stroke-width="1.3"/><circle cx="4" cy="-2" r="3" fill="none" stroke="#111827" stroke-width="1.3"/><path d="M-4 -2 L0 -6 L4 -2 M0 -6 L-1 -10" stroke="#2563eb" stroke-width="1.6" fill="none"/><circle cx="-0.5" cy="-12" r="2" fill="#f1c9a5"/>';
  const swimmerB = '<ellipse cx="0" cy="-1" rx="4" ry="1.6" fill="#1d4ed8"/><circle cx="4.5" cy="-1.5" r="1.8" fill="#f1c9a5"/>';
  const lvC = Object.fromEntries(town.buildings.map((b) => [b.id, b.level]));
  const figs = [];
  const fig = town.figures ?? { swim: 0, bike: 0, run: 0 };
  if (lvC.svoem >= 1) for (let i = 0; i < fig.swim; i++) figs.push(walker([0.45, 0.5 + i * 0.22], [1.5, 0.5 + i * 0.22], swimmerB, i, 6));
  for (let i = 0; i < fig.bike; i++) figs.push(walker([-0.3, 2.4 + (i % 2) * 0.4], [6.3, 2.4 + (i % 2) * 0.4], bikerB, i, 9));
  for (let i = 0; i < fig.run; i++) figs.push(walker([0.3 + i * 0.15, 5.6], [1.7, 4.3 + i * 0.1], runnerB, i, 8));

  const [sx0, sx1] = PAL.sky[time];
  const minX = bounds.x0 - 10, maxX = bounds.x1 + 10, minY = bounds.y0 - 70, maxY = bounds.y1 + 8;
  const gid = `town-sky-${season}-${time}`;
  const stars = time === 'night' ? Array.from({ length: 18 }, (_, i) => `<circle cx="${r1(minX + ((i * 53) % (maxX - minX)))}" cy="${r1(minY + 4 + ((i * 29) % 50))}" r="${i % 3 ? 0.8 : 1.3}" fill="#f8fafc"/>`).join('') : '';
  return `<svg class="town-svg${small ? ' small' : ''} time-${time} season-${season}" viewBox="${r1(minX)} ${r1(minY)} ${r1(maxX - minX)} ${r1(maxY - minY)}" role="img" aria-label="Træningsbyen (${{ winter: 'vinter', spring: 'forår', summer: 'sommer', autumn: 'efterår' }[season]}, ${{ day: 'dag', evening: 'aften', night: 'nat' }[time]}) med ${quarters.length} ${quarters.length === 1 ? 'kvarter' : 'kvarterer'}">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sx0}"/><stop offset="1" stop-color="${sx1}"/></linearGradient></defs>
    <rect x="${r1(minX)}" y="${r1(minY)}" width="${r1(maxX - minX)}" height="${r1(maxY - minY)}" fill="url(#${gid})"/>${stars}
    ${parts.join('')}
    <g class="figures">${figs.join('')}</g>
    ${snow ? `<g class="snowfall">${Array.from({ length: 24 }, (_, i) => `<circle cx="${r1(minX + ((i * 37) % (maxX - minX)))}" cy="${r1(minY + ((i * 23) % (maxY - minY)))}" r="1.2" fill="#fff" style="--i:${i}"/>`).join('')}</g>` : ''}
  </svg>`;
}
