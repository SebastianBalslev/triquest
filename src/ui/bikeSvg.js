// Cyklen som SVG. Udseendet følger komponentniveauer (fælgdybde, aerostyr, drivlinje, computer), lak og mesterskab.
import { FRAME_COLORS, BIKE_PAINTS, BIKE_MASTERY } from '../config/bikes.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** view = én cykel fra game.workshop.bikes. opts = { name, small } */
export function bikeSvg(view, { name = '', small = false, uid = 'b' } = {}) {
  const b = view.bike;
  const lvl = Object.fromEntries(view.components.map((c) => [c.comp.id, c.level]));
  const worn = new Set(view.components.filter((c) => c.worn).map((c) => c.comp.id));
  const paint = BIKE_PAINTS.find((x) => x.id === view.paint)?.value ?? null;
  const color = paint ? paint.replace('#bike-nordlys', `#${uid}-nordlys`) : FRAME_COLORS[b.frame];
  const frame = b.frame;
  const tube = frame === 'tt' ? 8 : frame === 'gravel' ? 6 : 5;
  const R = 36;
  const rear = [55, 108], front = [187, 108], bb = [112, 108];
  const seat = frame === 'tt' ? [104, 56] : [100, 52];
  const headTop = frame === 'gravel' ? [164, 54] : [166, 56];
  const headBot = [170, 72];
  const depth = Math.min(R - 6, 3 + (lvl.hjul - 1) * 4); // fælgdybde
  const disc = frame === 'tt' && lvl.hjul >= 5;
  const tireW = frame === 'gravel' ? 7 : 4;
  const tireCol = worn.has('daek') ? '#6b7280' : '#111827';
  const wheel = ([x, y], isRear) => `
    <circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${tireCol}" stroke-width="${tireW}" ${worn.has('daek') ? 'stroke-dasharray="6 3"' : ''}/>
    ${disc && isRear ? `<circle cx="${x}" cy="${y}" r="${R - tireW / 2}" fill="#1f2937" stroke="#9ca3af" stroke-width="1"/>`
      : `<circle cx="${x}" cy="${y}" r="${R - tireW / 2 - depth / 2}" fill="none" stroke="${lvl.hjul >= 4 ? '#0f172a' : '#94a3b8'}" stroke-width="${depth}" opacity="${worn.has('hjul') ? 0.55 : 1}"/>
         ${Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; const r = R - tireW - depth; return `<line x1="${x}" y1="${y}" x2="${x + Math.cos(a) * r}" y2="${y + Math.sin(a) * r}" stroke="#cbd5e1" stroke-width=".8"/>`; }).join('')}`}
    <circle cx="${x}" cy="${y}" r="3" fill="#e5e7eb"/>`;
  const line = (p1, p2, w = tube) => `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
  // Styr: dropbøjle; aerostyr (niveau 3+) giver aerobøjle fremad; TT har altid aerobøjle.
  const aero = lvl.styr >= 3 || frame === 'tt';
  const bar = frame === 'tt'
    ? `<path d="M${headTop[0]} ${headTop[1] - 4} h10 v6" stroke="#111827" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : `<path d="M${headTop[0]} ${headTop[1] - 4} h10 q8 0 8 9 q0 7 -7 7" stroke="#111827" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const aeroBar = aero ? `<line x1="${headTop[0]}" y1="${headTop[1] - 9}" x2="${headTop[0] + 26}" y2="${headTop[1] - 11}" stroke="#111827" stroke-width="3.5" stroke-linecap="round"/><rect x="${headTop[0] + 2}" y="${headTop[1] - 13}" width="7" height="4" rx="2" fill="#374151"/>` : '';
  const computer = lvl.computer >= 2 ? `<rect x="${headTop[0] + 6}" y="${headTop[1] - 17}" width="11" height="7" rx="1.5" fill="#111827" stroke="#475569"/><rect x="${headTop[0] + 7.5}" y="${headTop[1] - 15.5}" width="8" height="4" rx="1" fill="${lvl.computer >= 4 ? '#22d3ee' : '#94a3b8'}"/>` : '';
  const saddleTop = [seat[0] - 6, seat[1] - 10];
  const saddle = `<line x1="${seat[0]}" y1="${seat[1]}" x2="${saddleTop[0] + 4}" y2="${saddleTop[1] + 2}" stroke="#374151" stroke-width="3"/>
    <path d="M${saddleTop[0] - 12} ${saddleTop[1]} q14 -6 26 0 q-12 5 -26 0z" fill="${worn.has('sadel') ? '#6b7280' : lvl.sadel >= 4 ? '#7c3aed' : '#111827'}"/>`;
  const ringR = 8 + lvl.drivlinje;
  const chainCol = worn.has('drivlinje') ? '#b45309' : lvl.drivlinje >= 4 ? '#facc15' : '#9ca3af';
  const drive = `<circle cx="${bb[0]}" cy="${bb[1]}" r="${ringR}" fill="none" stroke="${chainCol}" stroke-width="2.5"/>
    <line x1="${bb[0]}" y1="${bb[1] - ringR}" x2="${rear[0]}" y2="${rear[1] - 6}" stroke="${chainCol}" stroke-width="1.5"/>
    <line x1="${bb[0]}" y1="${bb[1] + ringR}" x2="${rear[0]}" y2="${rear[1] + 6}" stroke="${chainCol}" stroke-width="1.5"/>
    <line x1="${bb[0]}" y1="${bb[1]}" x2="${bb[0] + 8}" y2="${bb[1] + 12}" stroke="#374151" stroke-width="3" stroke-linecap="round"/>`;
  const plate = view.mastery.level >= BIKE_MASTERY.nameplateLevel && name
    ? `<text x="${(seat[0] + headTop[0]) / 2 + 2}" y="${(seat[1] + headTop[1]) / 2 + 3}" text-anchor="middle" font-size="7" font-weight="700" fill="#fff" stroke="#000" stroke-width=".4" paint-order="stroke">${esc(name.slice(0, 14))}</text>` : '';
  const trainer = frame === 'trainer'
    ? `<rect x="${rear[0] - 26}" y="${rear[1] + 18}" width="52" height="14" rx="4" fill="#334155"/><rect x="${rear[0] - 12}" y="${rear[1] - 10}" width="24" height="30" rx="5" fill="#475569"/>
       <rect x="${front[0] - 18}" y="${front[1] + 26}" width="36" height="8" rx="3" fill="#334155"/>` : '';
  const stars = '★'.repeat(Math.min(5, Math.max(0, view.mastery.level - 1)));
  return `<svg class="bike-svg${small ? ' small' : ''}" viewBox="0 0 240 158" role="img" aria-label="${esc(b.name)}, mesterskab ${view.mastery.level}">
    <defs><linearGradient id="${uid}-nordlys" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#34d399"/></linearGradient></defs>
    <ellipse cx="120" cy="148" rx="100" ry="6" fill="#000" opacity=".3"/>
    ${trainer}
    ${frame === 'trainer' ? `<circle cx="${rear[0]}" cy="${rear[1]}" r="10" fill="#1f2937"/>` : wheel(rear, true)}
    ${wheel(front, false)}
    ${drive}
    ${line(rear, bb, tube - 1)}${line(rear, seat, tube - 2)}${line(seat, bb)}${line(seat, headTop)}${line(headBot, bb, tube + 1)}${line(headTop, headBot, tube + 1)}
    <line x1="${headBot[0]}" y1="${headBot[1]}" x2="${front[0]}" y2="${front[1]}" stroke="${color}" stroke-width="${tube - 1}" stroke-linecap="round"/>
    ${saddle}${bar}${aeroBar}${computer}${plate}
    ${stars ? `<text x="232" y="16" text-anchor="end" font-size="11" fill="#facc15">${stars}</text>` : ''}
  </svg>`;
}
