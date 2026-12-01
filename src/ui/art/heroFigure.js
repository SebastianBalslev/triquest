// Spillerens figur som håndtegnet SVG. Hver udstyrsplads tegnes som sit eget lag, så det tydeligt ses,
// hvad der er taget på (lagene får en glød i sjældenhedens farve, og nyt udstyr "popper" ind).
import { RARITY_HEX, SKIN, HAIR, shade } from './palette.js';
import { GEAR_ART } from './gearIcons.js';

const SHORTS = '#1e293b';

// ---- Krop ----
const legs = (c = SKIN.base) => `
  <path d="M79 200 H98 L96 262 H82 Z" fill="${c}"/><path d="M102 200 H121 L118 262 H104 Z" fill="${c}"/>
  <path d="M84 232 q6 3 11 0 M105 232 q6 3 11 0" stroke="${SKIN.shade}" stroke-width="1.4" fill="none" opacity=".7"/>`;
const shorts = (c = SHORTS) => `<path d="M72 176 H128 L126 212 H104 L100 198 L96 212 H74 Z" fill="${c}"/><path d="M100 182 V198" stroke="${shade(c, -0.3)}" stroke-width="1.5"/>`;
const torso = (c) => `<path d="M66 106 Q66 92 82 90 H118 Q134 92 134 106 L128 180 H72 Z" fill="${c}"/>
  <path d="M70 120 L74 178 M130 120 L126 178" stroke="${shade(c, -0.25)}" stroke-width="5" opacity=".55"/>
  <path d="M86 90 Q100 106 114 90 Z" fill="${SKIN.base}"/>`;
const ARM_L = 'M71 100 L56 146 L59 184';
const ARM_R = 'M129 100 L144 146 L141 184';
const arms = (c = SKIN.base) => `<path d="${ARM_L}" stroke="${c}" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${ARM_R}" stroke="${c}" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const hands = `<circle cx="59" cy="188" r="8.5" fill="${SKIN.base}"/><circle cx="141" cy="188" r="8.5" fill="${SKIN.base}"/>`;
const sleeves = (c, long = false) => long
  ? `<path d="${ARM_L}" stroke="${c}" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${ARM_R}" stroke="${c}" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M54 178 l10 2 M146 178 l-10 2" stroke="${shade(c, -0.35)}" stroke-width="4"/>`
  : `<path d="M71 100 L62 128" stroke="${c}" stroke-width="17" stroke-linecap="round"/><path d="M129 100 L138 128" stroke="${c}" stroke-width="17" stroke-linecap="round"/>`;
const HEAD_SVG = `
  <rect x="92" y="76" width="16" height="18" rx="4" fill="${SKIN.shade}"/>
  <ellipse cx="76.5" cy="60" rx="4.5" ry="7" fill="${SKIN.shade}"/><ellipse cx="123.5" cy="60" rx="4.5" ry="7" fill="${SKIN.shade}"/>
  <ellipse cx="100" cy="58" rx="24" ry="27" fill="${SKIN.base}"/>
  <path d="M76 56 Q75 28 100 28 Q125 28 124 56 Q120 40 104 40 Q88 38 76 56 Z" fill="${HAIR}"/>
  <path d="M86 52 q5 -3 10 0 M104 52 q5 -3 10 0" stroke="${HAIR}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <ellipse cx="91" cy="60" rx="2.8" ry="3.4" fill="#1f2937"/><ellipse cx="109" cy="60" rx="2.8" ry="3.4" fill="#1f2937"/>
  <circle cx="92" cy="59" r="1" fill="#fff"/><circle cx="110" cy="59" r="1" fill="#fff"/>
  <path d="M99 62 q-2 6 2 7" stroke="${SKIN.line}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <circle cx="86" cy="69" r="4" fill="#f87171" opacity=".22"/><circle cx="114" cy="69" r="4" fill="#f87171" opacity=".22"/>
  <path d="M92 73 Q100 79 108 73" stroke="#9a3412" stroke-width="2" fill="none" stroke-linecap="round"/>`;

// ---- Klassens mærke på brystet ----
const EMBLEMS = {
  shark: '<path d="M-7 5 Q-1 -9 7 -8 Q2 -2 4 5 Z" fill="#fff"/>',
  rider: '<circle r="6.5" fill="none" stroke="#fff" stroke-width="2"/><path d="M0 -6.5 V6.5 M-6.5 0 H6.5 M-4.6 -4.6 L4.6 4.6 M-4.6 4.6 L4.6 -4.6" stroke="#fff" stroke-width="1"/>',
  gazelle: '<path d="M-2 7 V-1 L-6 -7 M-2 -1 L-6 -3 M2 7 V-1 L6 -7 M2 -1 L6 -3" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  allrounder: '<path d="M0 -7 V6 M-7 -3 H7 M-7 -3 L-9 2 H-5 Z M7 -3 L5 2 H9 Z M-4 6 H4" stroke="#fff" stroke-width="1.5" fill="#fff" stroke-linejoin="round"/>',
};
const emblem = (classId, c) => `<g transform="translate(100 134)"><circle r="11" fill="${shade(c, -0.35)}" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>${EMBLEMS[classId] ?? EMBLEMS.allrounder}</g>`;

// ---- Udstyr pr. type ----
const BODY = {
  trisuit: (c) => ({ torso: torso(c) + `<path d="M68 128 H132" stroke="${shade(c, 0.45)}" stroke-width="5"/><path d="M70 140 H130" stroke="${shade(c, -0.3)}" stroke-width="2"/>`, shorts: shorts(shade(c, -0.15)), sleeves: '' }),
  vest: (c) => ({ over: `<path d="M68 104 Q68 94 84 92 L96 100 V178 H74 Z" fill="${c}" opacity=".95"/><path d="M132 104 Q132 94 116 92 L104 100 V178 H126 Z" fill="${c}" opacity=".95"/>
      <path d="M96 100 V178 M104 100 V178" stroke="${shade(c, -0.35)}" stroke-width="1.5"/><path d="M84 92 L96 100 L104 100 L116 92" stroke="${shade(c, -0.35)}" stroke-width="3" fill="none"/>
      <path d="M100 104 V176" stroke="#e5e7eb" stroke-width="1.4" stroke-dasharray="3 2"/>` }),
  longsleeve: (c) => ({ torso: torso(c) + `<path d="M70 150 H130" stroke="${shade(c, 0.35)}" stroke-width="3"/>`, sleeves: sleeves(c, true) }),
  jacket: (c) => ({ torso: `<path d="M80 94 Q100 80 120 94 L116 100 H84 Z" fill="${shade(c, -0.3)}"/>` + torso(c) + `<path d="M100 98 V180" stroke="#e5e7eb" stroke-width="1.8"/>
      <rect x="77" y="150" width="14" height="10" rx="2" fill="${shade(c, -0.2)}"/><rect x="109" y="150" width="14" height="10" rx="2" fill="${shade(c, -0.2)}"/>`, sleeves: sleeves(c, true) }),
};

const HEAD = {
  cap: (c) => `<path d="M75 50 Q74 24 100 24 Q126 24 125 50 Z" fill="${c}"/><path d="M100 24 V50" stroke="${shade(c, -0.3)}" stroke-width="1.5"/>
    <path d="M74 49 Q100 43 136 49 Q137 56 126 56 H76 Q70 55 74 49 Z" fill="${shade(c, -0.25)}"/><circle cx="100" cy="24" r="2.5" fill="${shade(c, -0.3)}"/>`,
  lamp: (c) => `<path d="M76 44 Q100 36 124 44 V50 Q100 42 76 50 Z" fill="${c}"/><rect x="92" y="36" width="16" height="12" rx="4" fill="#64748b"/><circle cx="100" cy="42" r="4.5" fill="#fef08a"/>
    <path d="M96 38 L84 6 H116 L104 38 Z" fill="#fef9c3" opacity=".35"/>`,
  beanie: (c) => `<path d="M75 52 Q74 22 100 22 Q126 22 125 52 Z" fill="${c}"/><rect x="73" y="45" width="54" height="10" rx="4" fill="${shade(c, -0.25)}"/>
    ${[78, 84, 90, 96, 102, 108, 114, 120].map((x) => `<path d="M${x} 46 v8" stroke="${shade(c, -0.45)}" stroke-width="1.2"/>`).join('')}<circle cx="100" cy="19" r="7" fill="#f8fafc"/>`,
  aero: (c) => `<path d="M73 54 Q72 22 104 23 Q138 27 152 54 L126 55 Q100 47 73 54 Z" fill="${c}"/><path d="M84 32 Q104 24 128 34" stroke="#fff" stroke-width="2.5" fill="none" opacity=".55"/>
    <path d="M78 52 H124 Q122 68 100 68 Q80 68 78 52 Z" fill="#0f172a" opacity=".78"/><path d="M84 55 H98" stroke="#7dd3fc" stroke-width="2" opacity=".8"/>`,
  wreath: (c) => Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1.05 + i * 0.075); const x = 100 + Math.cos(a) * 27, y = 54 + Math.sin(a) * 25; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="7" ry="3.4" transform="rotate(${(a * 57.3 + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? c : shade(c, -0.22)}"/>`; }).join(''),
  swimcap: (c) => `<path d="M75 54 Q74 24 100 24 Q126 24 125 54 Q100 46 75 54 Z" fill="${c}"/><path d="M80 38 Q100 28 120 38" stroke="#fff" stroke-width="3" fill="none"/>`,
  climb: (c) => `<path d="M74 50 Q73 22 100 22 Q127 22 126 50 Z" fill="${c}"/><path d="M88 28 l3 9 M100 24 v10 M112 28 l-3 9" stroke="${shade(c, -0.4)}" stroke-width="3" stroke-linecap="round"/>
    <rect x="72" y="47" width="56" height="6" rx="3" fill="${shade(c, -0.3)}"/><path d="M78 53 Q82 80 96 84 M122 53 Q118 80 104 84" stroke="#1f2937" stroke-width="2" fill="none"/>`,
  glacier: (c) => `<path d="M74 58 H126" stroke="${c}" stroke-width="3"/><circle cx="90" cy="60" r="8" fill="#0f172a" stroke="${c}" stroke-width="2.5"/><circle cx="110" cy="60" r="8" fill="#0f172a" stroke="${c}" stroke-width="2.5"/>
    <rect x="77" y="54" width="5" height="12" rx="1" fill="#64748b"/><rect x="118" y="54" width="5" height="12" rx="1" fill="#64748b"/><path d="M86 57 h5 M106 57 h5" stroke="#7dd3fc" stroke-width="1.8"/>`,
  lei: (c) => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.1 + i * 0.1); const x = 100 + Math.cos(a) * 26, y = 52 + Math.sin(a) * 24; const col = [c, '#facc15', '#fb923c', '#f472b6'][i % 4]; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="${col}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" fill="#fff7ed"/>`; }).join(''),
};

const SHOE_L = 'M81 258 H97 L98 270 Q98 280 88 280 H70 Q65 280 67 274 Q71 267 81 265 Z';
const SHOE_R = 'M119 258 H103 L102 270 Q102 280 112 280 H130 Q135 280 133 274 Q129 267 119 265 Z';
const shoes = (c, { sole = '#f8fafc', stripe = '#fff', lugs = false, straps = false, thick = false } = {}) => `
  <path d="${SHOE_L}" fill="${c}"/><path d="${SHOE_R}" fill="${c}"/>
  <path d="M66 ${thick ? 276 : 278} H99 V${thick ? 284 : 282} H68 Q65 ${thick ? 284 : 282} 66 ${thick ? 276 : 278}Z" fill="${sole}"/><path d="M134 ${thick ? 276 : 278} H101 V${thick ? 284 : 282} H132 Q135 ${thick ? 284 : 282} 134 ${thick ? 276 : 278}Z" fill="${sole}"/>
  ${lugs ? [70, 76, 82, 88, 94, 106, 112, 118, 124, 130].map((x) => `<rect x="${x - 1.5}" y="281" width="3" height="3" fill="#111827"/>`).join('') : ''}
  ${straps ? `<path d="M80 266 l14 -4 M82 272 l15 -3 M120 266 l-14 -4 M118 272 l-15 -3" stroke="#111827" stroke-width="2.4"/>` : `<path d="M76 272 Q86 266 96 270 M124 272 Q114 266 104 270" stroke="${stripe}" stroke-width="2.4" fill="none"/>`}`;
const FEET = {
  shoe: (c) => shoes(c),
  trail: (c) => shoes(c, { sole: '#374151', stripe: '#fde68a', lugs: true }),
  cleat: (c) => shoes(c, { sole: '#111827', straps: true }),
  carbon: (c) => shoes(c, { stripe: '#111827', thick: true }),
  socks: (c) => `<path d="M80 236 H97 V262 H81 Z M103 236 H120 L119 262 H103 Z" fill="${c}"/><path d="M80 240 H97 M103 240 H120" stroke="${shade(c, 0.4)}" stroke-width="2"/>` + shoes('#475569'),
};

const SWIM = {
  goggles: (c) => `<path d="M75 46 Q100 40 125 46" stroke="#1f2937" stroke-width="3" fill="none"/><ellipse cx="91" cy="45" rx="7.5" ry="5.5" fill="${c}" stroke="#0f172a" stroke-width="2"/><ellipse cx="109" cy="45" rx="7.5" ry="5.5" fill="${c}" stroke="#0f172a" stroke-width="2"/><path d="M88 43 l4 -1 M106 43 l4 -1" stroke="#fff" stroke-width="1.5"/>`,
  buoy: (c) => `<path d="M44 176 c8 0 10 6 13 8 c3 -2 5 -8 13 -8 c7 0 8 7 8 14 s-1 14 -8 14 c-8 0 -10 -6 -13 -8 c-3 2 -5 8 -13 8 c-7 0 -8 -7 -8 -14 s1 -14 8 -14 z" fill="${c}" transform="rotate(-15 57 190)"/>`,
  fins: (c) => `<path d="M138 188 L156 200 L166 236 Q152 246 142 236 L136 200 Z" fill="${c}"/><path d="M137 190 L150 196" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>`,
  hood: (c) => `<path d="M72 60 Q70 22 100 22 Q130 22 128 60 V88 Q100 98 72 88 Z" fill="${c}"/><ellipse cx="100" cy="62" rx="18" ry="21" fill="${SKIN.base}"/>
    <ellipse cx="92" cy="60" rx="2.6" ry="3.2" fill="#1f2937"/><ellipse cx="108" cy="60" rx="2.6" ry="3.2" fill="#1f2937"/><path d="M93 72 Q100 77 107 72" stroke="#9a3412" stroke-width="2" fill="none" stroke-linecap="round"/>`,
};
const wetsuit = (c) => ({ legs: legs(c) + `<path d="M80 258 H97 M103 258 H120" stroke="#38bdf8" stroke-width="2"/>`, torso: torso(c).replace(`fill="${SKIN.base}"`, `fill="${shade(c, 0.15)}"`) + `<path d="M68 112 H132" stroke="#38bdf8" stroke-width="2"/>`, shorts: shorts(c), arms: arms(c) });

const ACC = {
  watch: (c) => `<rect x="51" y="173" width="16" height="9" rx="3" fill="#1f2937"/><circle cx="59" cy="177.5" r="6" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/><circle cx="59" cy="177.5" r="4" fill="${c}"/>`,
  strap: (c) => `<path d="M68 124 Q100 130 132 124" stroke="#1f2937" stroke-width="4" fill="none"/><rect x="91" y="121" width="18" height="10" rx="5" fill="${c}"/>`,
  gelbelt: (c) => `<rect x="70" y="172" width="60" height="7" rx="3" fill="#1f2937"/>${[78, 90, 110, 122].map((x, i) => `<rect x="${x - 3}" y="165" width="7" height="15" rx="2" fill="${i % 2 ? shade(c, 0.25) : c}"/>`).join('')}`,
  shades: (c) => `<path d="M76 54 H124 L121 64 Q118 70 110 68 L104 63 H96 L90 68 Q82 70 79 64 Z" fill="${c}"/><path d="M82 57 h10" stroke="#fff" stroke-width="1.6" opacity=".7"/>`,
  bottle: (c) => `<g transform="translate(50 168) rotate(-10)"><rect x="3" y="0" width="8" height="5" rx="1.5" fill="#1f2937"/><path d="M1 6 H13 L14 10 V30 Q14 33 11 33 H3 Q0 33 0 30 V10 Z" fill="${c}"/><rect x="0" y="15" width="14" height="7" fill="${shade(c, 0.35)}"/></g>`,
};

// ---- Kosmetiske hatte (vises, når hovedpladsen er tom) ----
const HATS = {
  'hat-kasket': () => HEAD.cap('#2563eb'),
  'hat-nisse': () => `<path d="M74 50 Q78 20 104 16 Q124 14 140 34 Q128 30 122 34 Q126 42 126 50 Z" fill="#dc2626"/><rect x="72" y="45" width="56" height="10" rx="5" fill="#f8fafc"/><circle cx="141" cy="36" r="6" fill="#f8fafc"/>`,
  'hat-viking': () => `<path d="M75 52 Q74 24 100 24 Q126 24 125 52 Z" fill="#94a3b8"/><path d="M100 24 V52 M75 44 H125" stroke="#64748b" stroke-width="3"/><path d="M76 40 Q60 34 58 16 Q68 28 80 32 Z M124 40 Q140 34 142 16 Q132 28 120 32 Z" fill="#f5f5dc"/>`,
  'hat-hoej': () => `<rect x="80" y="4" width="40" height="40" rx="3" fill="#111827"/><rect x="80" y="34" width="40" height="6" fill="#dc2626"/><rect x="68" y="42" width="64" height="8" rx="4" fill="#111827"/>`,
  'hat-krone': () => `<path d="M76 46 L78 22 L89 34 L100 16 L111 34 L122 22 L124 46 Z" fill="#facc15" stroke="#b45309" stroke-width="1.5"/><circle cx="100" cy="36" r="3.5" fill="#ef4444"/><circle cx="86" cy="40" r="2.5" fill="#3b82f6"/><circle cx="114" cy="40" r="2.5" fill="#22c55e"/>`,
};

// Huskes mellem visninger, så nyt udstyr kan "poppe" ind.
let lastEquipped = null;

/**
 * Tegn figuren. opts = { equipped: { slot: { uid, gear } }, suit, classId, hat (kosmetik-id), auras: [{aura,name}], animate }
 */
// Standardtøj pr. udseendetrin (bruges kun, hvor der ikke er udstyr på).
const GOLD = '#facc15';
const OUTFITS = {
  jogging: (c) => ({
    torso: torso('#9ca3af') + `<path d="M84 90 Q100 80 116 90 L112 96 H88 Z" fill="#6b7280"/><rect x="84" y="150" width="32" height="14" rx="5" fill="#6b7280" opacity=".55"/><path d="M96 98 v20 M104 98 v20" stroke="#e5e7eb" stroke-width="1.6"/>`,
    sleeves: sleeves('#9ca3af', true),
    shorts: `<path d="M72 176 H128 L124 258 H104 L100 200 L96 258 H76 Z" fill="#6b7280"/><path d="M78 250 h18 M104 250 h18" stroke="#4b5563" stroke-width="3"/>`,
    shoes: '#94a3b8',
  }),
  tee: (c) => ({ torso: torso(c) + `<path d="M86 92 Q100 100 114 92" stroke="${shade(c, -0.3)}" stroke-width="2.5" fill="none"/>`, sleeves: sleeves(c, false), shorts: shorts('#334155'), shoes: '#3b82f6' }),
  tritop: (c) => ({ torso: torso(c), sleeves: '', shorts: shorts(), shoes: '#0ea5e9' }),
  trisuit: (c) => ({ ...BODY.trisuit(c), sleeves: '', headband: true, shoes: '#f43f5e' }),
  legend: (c) => {
    const t = BODY.trisuit(c);
    return { torso: t.torso + `<path d="M68 106 L72 178 M132 106 L128 178" stroke="${GOLD}" stroke-width="2.5"/><path d="M86 90 Q100 106 114 90" stroke="${GOLD}" stroke-width="2.5" fill="none"/>`,
      shorts: t.shorts + `<path d="M74 210 H96 M104 210 H126" stroke="${GOLD}" stroke-width="2.5"/>`, sleeves: '', headband: true, gold: true, shoes: GOLD };
  },
};
const headband = (gold) => `<path d="M76 44 Q100 36 124 44 V50 Q100 42 76 50 Z" fill="${gold ? GOLD : '#ef4444'}"/><path d="M122 46 l9 6 l-3 2 z" fill="${gold ? GOLD : '#ef4444'}"/>`;
const scaleX = (k) => (Math.abs(k - 1) < 1e-3 ? '' : `transform="translate(100 0) scale(${k} 1) translate(-100 0)"`);

export function heroFigure({ equipped = {}, suit = '#3b4a7a', classId = 'allrounder', hat = null, auras = [], animate = true, label = 'Din figur', outfit = 'tritop', scale = { upper: 1, legs: 1 }, legendAura = null, silhouette = false } = {}) {
  const now = Object.fromEntries(Object.entries(equipped).map(([k, v]) => [k, v.uid]));
  const fresh = new Set(animate && lastEquipped ? Object.keys(now).filter((k) => now[k] !== lastEquipped[k]) : []);
  if (animate) lastEquipped = now;
  const art = (slot) => { const g = equipped[slot]?.gear; return g ? { gear: g, ...(GEAR_ART[g.id] ?? { type: null, color: RARITY_HEX[g.rarity] }) } : null; };
  const part = (slot, inner) => {
    if (!inner) return '';
    const g = equipped[slot]?.gear;
    return `<g class="part part-${slot}${fresh.has(slot) ? ' just' : ''}" style="--rc:${RARITY_HEX[g?.rarity] ?? '#fff'}">${inner}</g>`;
  };
  const head = art('head'), body = art('body'), feet = art('feet'), swim = art('swim'), acc = art('acc');

  // Grundlag + våddragt
  const ws = swim?.type === 'wetsuit' ? wetsuit(swim.color) : null;
  const bodyArt = body ? BODY[body.type]?.(body.color) ?? BODY.trisuit(body.color) : null;
  const base = OUTFITS[outfit]?.(suit) ?? OUTFITS.tritop(suit); // udseendetrinnets standardtøj
  const suitTorso = bodyArt?.torso ?? ws?.torso ?? base.torso;
  const suitShorts = bodyArt?.shorts ?? ws?.shorts ?? base.shorts;
  const baseSleeves = !bodyArt && !ws ? base.sleeves : '';
  const feetInner = feet ? (FEET[feet.type] ?? FEET.shoe)(feet.color) : shoes(base.shoes ?? '#64748b', { stripe: '#e2e8f0' });
  const allAuras = legendAura ? [{ aura: legendAura, name: 'Legende' }, ...auras] : auras;
  const swimInner = swim && swim.type !== 'wetsuit' ? SWIM[swim.type]?.(swim.color) ?? '' : '';
  const handSwim = swim && (swim.type === 'buoy' || swim.type === 'fins');
  const headInner = head ? (HEAD[head.type] ?? HEAD.cap)(head.color) : '';
  const hatInner = !head && hat && HATS[hat] && swim?.type !== 'hood' ? HATS[hat]() : '';
  const accInner = acc ? ACC[acc.type]?.(acc.color) ?? '' : '';
  const accBehind = acc && acc.type === 'shades';

  return `<svg class="hero-figure${allAuras.length ? ' has-aura' : ''}${silhouette ? ' silhouette' : ''}" viewBox="38 4 124 290" role="img" aria-label="${label}">
    <defs>
      <radialGradient id="hf-floor" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="nordlys" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#34d399"/></linearGradient>
    </defs>
    ${allAuras.map((a, i) => `<ellipse class="aura" cx="100" cy="160" rx="${78 + i * 8}" ry="${128 + i * 8}" fill="none" stroke="${a.aura}" stroke-width="3.5" style="--d:${i * 0.4}s"/>`).join('')}
    <ellipse cx="100" cy="286" rx="64" ry="10" fill="url(#hf-floor)"/>
    <g class="fig-legs" ${scaleX(scale.legs)}>
      ${ws ? part('swim', ws.legs) : legs()}
      ${body ? part('body', suitShorts) : suitShorts}
      ${feet ? part('feet', feetInner) : feetInner}
    </g>
    <g class="fig-upper" ${scaleX(scale.upper)}>
      ${ws ? ws.arms : arms()}
      ${body ? part('body', suitTorso) : ws ? part('swim', suitTorso) : suitTorso}
      ${bodyArt?.over ? part('body', bodyArt.over) : ''}
      ${emblem(classId, base.gold && !body ? '#a16207' : body?.color ?? suit)}
      ${bodyArt?.sleeves ? part('body', bodyArt.sleeves) : baseSleeves}
      ${acc && acc.type === 'strap' ? part('acc', accInner) : ''}
      ${acc && acc.type === 'gelbelt' ? part('acc', accInner) : ''}
      ${hands}
      ${acc && (acc.type === 'watch' || acc.type === 'bottle') ? part('acc', accInner) : ''}
      ${handSwim ? part('swim', swimInner) : ''}
    </g>
    ${HEAD_SVG}
    ${base.headband && !head && !hatInner && swim?.type !== 'hood' ? headband(base.gold) : ''}
    ${swim?.type === 'hood' ? part('swim', swimInner) : ''}
    ${accBehind ? part('acc', accInner) : ''}
    ${part('head', headInner)}
    ${hatInner}
    ${swim?.type === 'goggles' ? part('swim', swimInner) : ''}
  </svg>`;
}
