// Rapport: HTML med håndtegnede SVG-grafer (ingen afhængigheder), CSV pr. kørsel og et kort resumé i terminalen.
import { writeFileSync } from 'node:fs';
import { unlockShare } from './targets.js';

const COLORS = { nybegynder: '#16a34a', motionist: '#2563eb', elite: '#dc2626', ujaevn: '#d97706', veteran: '#7c3aed' };
const color = (id, i = 0) => COLORS[id] ?? ['#0891b2', '#db2777', '#65a30d', '#9333ea'][i % 4];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (n, d = 0) => (n == null || Number.isNaN(n) ? '–' : Number(n).toLocaleString('da-DK', { maximumFractionDigits: d, minimumFractionDigits: d }));
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '–');
const median = (a) => { const v = a.filter((x) => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };

/** Afledte serier pr. uge. */
export function series(run) {
  let unlocks = 0;
  return run.weeks.map((m, i) => {
    unlocks += m.unlocks;
    const last4 = run.weeks.slice(Math.max(0, i - 3), i + 1);
    const h = last4.reduce((s, x) => s + x.hours, 0);
    return {
      week: m.week, level: m.level, gold: m.gold.balance, unlocks, unlockShare: unlockShare(m),
      bossRate: m.bosses.total ? m.bosses.defeated / m.bosses.total : null,
      pph: h > 0 ? last4.reduce((s, x) => s + x.points, 0) / h : null,
    };
  });
}

/** Linjegraf som SVG. lines = [{ name, color, dash, points: [[x, y]] }] */
export function lineChart({ title, lines, xMax, yFormat = (v) => nf(v), yMin = 0, yMaxFixed = null, height = 220 }) {
  const W = 640, H = height, L = 52, R = 12, T = 14, B = 28;
  const ys = lines.flatMap((l) => l.points.map((p) => p[1])).filter((v) => v != null);
  const yMax = yMaxFixed ?? Math.max(1, ...ys) * 1.05;
  const x = (v) => L + ((v - 1) / Math.max(1, xMax - 1)) * (W - L - R);
  const y = (v) => H - B - ((v - yMin) / (yMax - yMin || 1)) * (H - T - B);
  const ticks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
  const xt = [1, 13, 26, 39, xMax].filter((v, i, a) => v <= xMax && a.indexOf(v) === i);
  const path = (pts) => pts.filter((p) => p[1] != null).map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(' ');
  return `<figure class="chart"><figcaption>${esc(title)}</figcaption>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
    ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end" class="ax">${esc(yFormat(t))}</text>`).join('')}
    ${xt.map((t, i) => `<text x="${x(t)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === xt.length - 1 ? 'end' : 'middle'}" class="ax">uge ${t}</text>`).join('')}
    <line x1="${L}" x2="${L}" y1="${T}" y2="${H - B}" class="axis"/><line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="axis"/>
    ${lines.map((l) => `<path d="${path(l.points)}" fill="none" stroke="${l.color}" stroke-width="2.2" ${l.dash ? 'stroke-dasharray="6 4"' : ''} stroke-linejoin="round" stroke-linecap="round"><title>${esc(l.name)}</title></path>`).join('')}
  </svg>
  <div class="legend">${lines.map((l) => `<span><svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" stroke="${l.color}" stroke-width="2.5" ${l.dash ? 'stroke-dasharray="5 3"' : ''}/></svg>${esc(l.name)}</span>`).join('')}</div></figure>`;
}

/** Tidslinje over vigtige oplåsninger for én kørsel. */
export function timeline(run) {
  const important = /^(Område|Cykel|Underklasse|Første episke|Start|By:|Ny bygning|Byretning|Bykvarter|Byfest|Vinterpynt|Udseende)/;
  const items = [];
  for (const m of run.weeks) {
    for (const e of m.events) if (important.test(e)) items.push({ week: m.week, text: e });
    if (m.level % 5 === 0 && m.events.includes(`Niveau ${m.level}`)) items.push({ week: m.week, text: `Niveau ${m.level}` });
  }
  const W = 640, H = 34, xMax = run.weeks.length;
  const x = (w) => 10 + ((w - 1) / Math.max(1, xMax - 1)) * (W - 20);
  const c = color(run.profile);
  return `<div class="timeline">
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><line x1="10" x2="${W - 10}" y1="17" y2="17" class="axis"/>
      ${[1, 13, 26, 39, xMax].map((w) => `<line x1="${x(w)}" x2="${x(w)}" y1="12" y2="22" class="axis"/>`).join('')}
      ${items.map((i) => `<circle cx="${x(i.week)}" cy="17" r="5" fill="${c}"><title>Uge ${i.week}: ${esc(i.text)}</title></circle>`).join('')}
      ${run.injury ? `<rect x="${x(run.injury.week + 1)}" y="8" width="${x(run.injury.week + run.injury.weeks) - x(run.injury.week + 1)}" height="18" fill="#ef4444" opacity=".2"><title>Skadespause</title></rect>` : ''}
    </svg>
    <ol class="tl-list">${items.map((i) => `<li><b>Uge ${i.week}</b> ${esc(i.text)}</li>`).join('')}</ol></div>`;
}

/** Nøgletal for en kørsel (slutningen af året). */
export function summaryRow(run) {
  const m = run.weeks.at(-1);
  const en = run.weeks.reduce((a, x) => { for (const [k, v] of Object.entries(x.energy)) a[k] = (a[k] ?? 0) + v; return a; }, {});
  const days = Object.values(en).reduce((s, v) => s + v, 0) || 1;
  return {
    level: m.level, xp: m.xp, earned: m.gold.earned, spent: m.gold.spent, balance: m.gold.balance,
    areas: m.areas.length, bikes: m.bikes.length, comp: m.componentAvg, skills: m.skills.learned,
    bossRate: m.bosses.total ? m.bosses.defeated / m.bosses.total : null, contractRate: m.contracts.chosen ? m.contracts.completed / m.contracts.chosen : null,
    chests: m.chests.opened, badges: m.badges, pph: median(run.weeks.map((x) => x.pph)), cap: run.weeks.reduce((s, x) => s + x.capShare, 0) / run.weeks.length,
    fresh: (en.Frisk ?? 0) / days, tired: (en['Træt'] ?? 0) / days, over: (en['Overtrænet'] ?? 0) / days,
    hours: run.weeks.reduce((s, x) => s + x.hours, 0) / run.weeks.length, unlock: unlockShare(m),
  };
}

const COLS = [
  ['level', 'Niveau', (v) => nf(v)], ['earned', 'Guld tjent', (v) => nf(v)], ['spent', 'Guld brugt', (v) => nf(v)], ['balance', 'Saldo', (v) => nf(v)],
  ['areas', 'Områder', (v) => `${v}/5`], ['bikes', 'Cykler', (v) => `${v}/4`], ['comp', 'Komp.-niv.', (v) => nf(v, 1)], ['skills', 'Færdigh.', (v) => nf(v)],
  ['bossRate', 'Bossrate', (v) => (v == null ? '–' : `${Math.round(v * 100)} %`)], ['contractRate', 'Kontrakter', (v) => (v == null ? '–' : `${Math.round(v * 100)} %`)],
  ['chests', 'Kister', (v) => nf(v)], ['badges', 'Badges', (v) => nf(v)], ['hours', 'Timer/uge', (v) => nf(v, 1)], ['pph', 'Point/time', (v) => nf(v)],
  ['cap', 'Ved loft', (v) => `${Math.round(v * 100)} %`], ['unlock', 'Låst op', (v) => `${Math.round(v * 100)} %`],
  ['fresh', 'Frisk/Træt/Overtr.', (v, r) => `${Math.round(r.fresh * 100)}/${Math.round(r.tired * 100)}/${Math.round(r.over * 100)} %`],
];

function summaryTable(runs) {
  return `<div class="table-wrap"><table><thead><tr><th>Profil</th><th>Strategi</th>${COLS.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
    ${runs.map((run) => { const r = summaryRow(run); return `<tr><td><i class="dot" style="background:${color(run.profile)}"></i>${esc(run.profileName)}</td><td>${esc(run.policyName)}</td>${COLS.map(([k, , f]) => `<td>${f(r[k], r)}</td>`).join('')}</tr>`; }).join('')}
  </tbody></table></div>`;
}

function warningsBlock(warnings) {
  if (!warnings.length) return '<p class="ok">Ingen advarsler – alle mål holder.</p>';
  return `<ul class="warnings">${warnings.map((w) => `<li class="${w.level}"><b>${esc(w.run)}</b> – ${esc(w.text)} <span class="rule">${esc(w.rule)}</span></li>`).join('')}</ul>`;
}

function charts(setups) {
  const compare = setups.length > 1;
  const lines = (key, filter = () => true) => setups.flatMap((s, si) => s.runs.filter(filter).map((run) => ({
    name: `${run.profileName} · ${run.policyName}${compare ? ` · ${s.id}` : ''}`,
    color: color(run.profile), dash: compare ? si === 1 : run.policy !== 'greedy',
    points: series(run).map((p) => [p.week, p[key]]),
  })));
  const filt = compare ? (r) => r.policy === setups[0].runs[0].policy : () => true;
  const xMax = Math.max(...setups.flatMap((s) => s.runs.map((r) => r.weeks.length)));
  return `<div class="charts">
    ${lineChart({ title: 'Niveau', lines: lines('level', filt), xMax })}
    ${lineChart({ title: 'Guldsaldo', lines: lines('gold', filt), xMax })}
    ${lineChart({ title: 'Oplåsninger i alt (udstyr, områder, cykler, færdigheder, badges, niveauer)', lines: lines('unlocks', filt), xMax })}
    ${lineChart({ title: 'Andel låst op (butik, områder, cykler, færdigheder)', lines: lines('unlockShare', filt), xMax, yMaxFixed: 1, yFormat: (v) => `${Math.round(v * 100)} %` })}
    ${lineChart({ title: 'Boss-sejrsrate (løbende)', lines: lines('bossRate', filt), xMax, yMaxFixed: 1, yFormat: (v) => `${Math.round(v * 100)} %` })}
    ${lineChart({ title: 'Point pr. time (4 ugers glidende)', lines: lines('pph', filt), xMax })}
  </div>
  <p class="note">${compare ? `Fuld linje = opsætning A, stiplet = opsætning B (strategien «${esc(setups[0].runs[0].policyName)}»).` : 'Fuld linje = Grådig, stiplet = Sparer.'}</p>`;
}

function compareBlock(a, b) {
  const keys = [['level', 'Niveau', 0], ['earned', 'Guld tjent', 0], ['balance', 'Saldo', 0], ['areas', 'Områder', 0], ['bossRate', 'Bossrate', 2], ['pph', 'Point/time', 0], ['cap', 'Ved loft', 2], ['unlock', 'Låst op', 2]];
  const rows = a.runs.map((ra) => {
    const rb = b.runs.find((x) => x.profile === ra.profile && x.policy === ra.policy);
    if (!rb) return '';
    const sa = summaryRow(ra), sb = summaryRow(rb);
    return `<tr><td><i class="dot" style="background:${color(ra.profile)}"></i>${esc(ra.profileName)} · ${esc(ra.policyName)}</td>${keys.map(([k, , d]) => {
      const va = sa[k] ?? 0, vb = sb[k] ?? 0, diff = vb - va;
      const f = (v) => (d === 2 ? `${Math.round(v * 100)} %` : nf(v));
      return `<td>${f(va)} → <b>${f(vb)}</b> <span class="${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">${diff > 0 ? '+' : ''}${d === 2 ? `${Math.round(diff * 100)} pp` : nf(diff)}</span></td>`;
    }).join('')}</tr>`;
  }).join('');
  return `<section><h2>Forskel: A → B</h2><p class="note">A: ${esc(a.name)} · B: ${esc(b.name)} · Advarsler: ${a.warnings.length} → ${b.warnings.length}</p>
    <div class="table-wrap"><table><thead><tr><th>Kørsel</th>${keys.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

/** Hele HTML-rapporten. */
export function writeReport(setups, { seed, weeks }) {
  const main = setups.at(-1);
  return `<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TriQuest balance</title>
<style>
:root{--bg:#f8fafc;--fg:#0f172a;--muted:#64748b;--card:#fff;--line:#e2e8f0;--red:#b91c1c;--redbg:#fee2e2;--yel:#92400e;--yelbg:#fef3c7}
@media (prefers-color-scheme:dark){:root{--bg:#0b1020;--fg:#e2e8f0;--muted:#94a3b8;--card:#141b31;--line:#26304f;--red:#fca5a5;--redbg:#3b1219;--yel:#fcd34d;--yelbg:#3a2a0b}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:1100px;margin:0 auto;padding:16px}
h1{margin:.2em 0}h2{margin:1.4em 0 .5em}
section,.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:12px 0}
.note,.meta{color:var(--muted);font-size:.85rem}
.warnings{list-style:none;padding:0;margin:0}.warnings li{padding:8px 10px;border-radius:10px;margin:6px 0}
.warnings .red{background:var(--redbg);color:var(--red)}.warnings .yellow{background:var(--yelbg);color:var(--yel)}
.rule{opacity:.6;font-size:.75rem;margin-left:6px}.ok{color:#16a34a;font-weight:600}
.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:12px}
.chart{margin:0;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px}
.chart figcaption{font-weight:700;margin-bottom:4px}.chart svg{width:100%;height:auto;display:block}
.grid{stroke:var(--line)}.axis{stroke:var(--muted)}.ax{fill:var(--muted);font-size:11px}
.legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.78rem;color:var(--muted);margin-top:4px}.legend span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.legend svg{flex:none}
section>h2:first-child{margin-top:0}
.table-wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.82rem}th,td{padding:5px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}th:first-child,td:first-child,th:nth-child(2),td:nth-child(2){text-align:left}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
.up{color:#16a34a}.down{color:#dc2626}
.timeline svg{width:100%;height:auto}.tl-list{columns:2 260px;font-size:.82rem;margin:6px 0 0;padding-left:18px}
details summary{cursor:pointer;font-weight:700}
</style></head><body><main>
<h1>TriQuest – balance</h1>
<p class="meta">${weeks} uger · seed ${seed} · ${main.runs.length} kørsler pr. opsætning · ${setups.map((s) => `${s.id}: ${esc(s.name)} (guld pr. point ${s.config?.goldPerPoint}, loft ${Math.round((s.config?.GEAR_CAP ?? 0) * 100)} %)`).join(' · ')}</p>
${setups.map((s) => `<section><h2>Advarsler${setups.length > 1 ? ` – opsætning ${s.id}` : ''} (${s.warnings.filter((w) => w.level === 'red').length} røde, ${s.warnings.filter((w) => w.level === 'yellow').length} gule)</h2>${warningsBlock(s.warnings)}</section>`).join('')}
${setups.length > 1 ? compareBlock(setups[0], setups[1]) : ''}
<h2>Grafer</h2>${charts(setups)}
${setups.map((s) => `<section><h2>Nøgletal ved løbsdagen${setups.length > 1 ? ` – ${s.id}` : ''}</h2>${summaryTable(s.runs)}</section>`).join('')}
<h2>Tidslinjer</h2>
${main.runs.map((run) => `<details class="card" ${run.policy === 'greedy' ? 'open' : ''}><summary><i class="dot" style="background:${color(run.profile)}"></i>${esc(run.profileName)} · ${esc(run.policyName)}</summary>${timeline(run)}</details>`).join('')}
<p class="note">Lavet af scripts/balance.js med spillets rigtige motor og config. Grænserne for advarslerne står i scripts/balance/targets.js.</p>
</main></body></html>`;
}

/** CSV med én række pr. uge. */
export function writeCsv(file, run) {
  const head = ['uge', 'niveau', 'xp', 'mesterskab_svoem', 'mesterskab_cykel', 'mesterskab_loeb', 'guld_saldo', 'guld_tjent', 'guld_brugt',
    ...['card', 'boss', 'badge', 'record', 'contract', 'trial', 'explore', 'chest', 'carry'].map((k) => `tjent_${k}`),
    ...['udstyr', 'kosmetik', 'cykler', 'opgraderinger', 'service', 'omfordeling', 'købmand'].map((k) => `brugt_${k}`),
    'udstyr_ejet', 'butik_laast_op', 'udstyrsbonus_gns', 'andel_ved_loft', 'cykler', 'cykelmesterskab', 'komponent_gns',
    'materialer_tjent', 'materialer_brugt', 'materialer_lager', 'faerdigheder', 'faerdighedspoint_ledige', 'omraader',
    'bosser_besejret', 'bosser_i_alt', 'kontrakter_klaret', 'kontrakter_valgt', 'kister_aabnet', 'badges',
    'dage_frisk', 'dage_traet', 'dage_overtraenet', 'timer', 'point', 'point_pr_time', 'oplaasninger'];
  const rows = run.weeks.map((m) => [m.week, m.level, m.xp, m.mastery.swim, m.mastery.bike, m.mastery.run, m.gold.balance, m.gold.earned, m.gold.spent,
    ...['card', 'boss', 'badge', 'record', 'contract', 'trial', 'explore', 'chest', 'carry'].map((k) => m.gold.earnedBy[k] ?? 0),
    ...['udstyr', 'kosmetik', 'cykler', 'opgraderinger', 'service', 'omfordeling', 'købmand'].map((k) => m.gold.spentBy[k] ?? 0),
    m.gearOwned, m.shopUnlocked.toFixed(3), m.bonusAvg.toFixed(3), m.capShare.toFixed(3), m.bikes.join('|'), m.bikeMastery, m.componentAvg.toFixed(2),
    m.materials.earned, m.materials.spent, m.materials.balance, m.skills.learned, m.skills.free, m.areas.join('|'),
    m.bosses.defeated, m.bosses.total, m.contracts.completed, m.contracts.chosen, m.chests.opened, m.badges,
    m.energy.Frisk ?? 0, m.energy['Træt'] ?? 0, m.energy['Overtrænet'] ?? 0, m.hours.toFixed(2), m.points, m.pph == null ? '' : m.pph.toFixed(1), m.events.join(' / ')]);
  const csv = [head, ...rows].map((r) => r.map((v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(';')).join('\n');
  writeFileSync(file, `﻿${csv}\n`);
}

/** Kort resumé til terminalen. */
export function terminalSummary(setups) {
  const lines = [];
  for (const s of setups) {
    lines.push(`\n== ${setups.length > 1 ? `Opsætning ${s.id}: ` : ''}${s.name} ==`);
    lines.push('Profil       Strategi  Niv  Guld tjent  Saldo  Omr  Boss  Kontr  Pkt/t  Låst op');
    for (const run of s.runs) {
      const r = summaryRow(run);
      lines.push(`${run.profileName.padEnd(12)} ${run.policyName.padEnd(9)} ${String(r.level).padStart(3)}  ${nf(r.earned).padStart(10)}  ${nf(r.balance).padStart(5)}  ${`${r.areas}/5`.padStart(3)}  ${pct(r.bossRate ?? 0, 1).padStart(4)}  ${pct(r.contractRate ?? 0, 1).padStart(5)}  ${nf(r.pph).padStart(5)}  ${`${Math.round(r.unlock * 100)} %`.padStart(7)}`);
    }
    const red = s.warnings.filter((w) => w.level === 'red'), yel = s.warnings.filter((w) => w.level === 'yellow');
    lines.push(`\nAdvarsler: ${red.length} røde, ${yel.length} gule`);
    for (const w of [...red, ...yel].slice(0, 14)) lines.push(`  ${w.level === 'red' ? '[RØD]' : '[GUL]'} ${w.run}: ${w.text}`);
    if (red.length + yel.length > 14) lines.push(`  … og ${red.length + yel.length - 14} mere i rapporten`);
  }
  if (setups.length > 1) {
    const [a, b] = setups;
    const ids = [...new Set([...a.warnings, ...b.warnings].map((w) => w.rule))];
    lines.push('\n== Advarsler pr. regel (A → B) ==');
    for (const id of ids) lines.push(`  ${id.padEnd(16)} ${a.warnings.filter((w) => w.rule === id).length} → ${b.warnings.filter((w) => w.rule === id).length}`);
  }
  return lines.join('\n');
}
