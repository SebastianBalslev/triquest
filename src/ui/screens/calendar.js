import { openCardDetail } from '../activityDetail.js';
// Kalender-heatmap (del af statistiksiden).
import { html, h, raw, openModal } from '../dom.js';
import { calendarGrid, missedWeekdays, trainingStreaks, WEEKDAYS } from '../../game/calendar.js';
import { miniCard, cardDetail } from '../components.js';
import { fmtNumber, fmtDuration } from '../../util/format.js';
import { fmtDate, fmtShortDate } from '../../util/date.js';

const view = { metric: 'trimp' };
const CELL = 13;
const GAP = 3;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

function svgFor(grid) {
  const left = 26;
  const top = 16;
  const w = left + grid.weeks.length * (CELL + GAP);
  const hgt = top + 7 * (CELL + GAP);
  let cells = '';
  let months = '';
  let lastMonth = -1;
  grid.weeks.forEach((wk, x) => {
    const m = new Date(wk.weekStart).getMonth();
    if (m !== lastMonth && new Date(wk.weekStart).getDate() <= 7) {
      months += `<text x="${left + x * (CELL + GAP)}" y="11" class="cal-label">${MONTHS[m]}</text>`;
      lastMonth = m;
    }
    wk.days.forEach((d, y) => {
      if (d.future) return;
      const unit = grid.metric === 'hours' ? `${fmtNumber(d.value, 1)} t` : `${fmtNumber(d.value)} TRIMP`;
      cells += `<rect class="cal-cell" data-day="${d.key}" data-level="${d.level}" x="${left + x * (CELL + GAP)}" y="${top + y * (CELL + GAP)}" width="${CELL}" height="${CELL}" rx="3"${d.count ? ' tabindex="0" role="button"' : ''}><title>${fmtDate(d.t, true)}: ${d.count ? `${d.count} ${d.count === 1 ? 'aktivitet' : 'aktiviteter'}, ${unit}` : 'hviledag'}</title></rect>`;
    });
  });
  const wd = [0, 2, 4].map((i) => `<text x="0" y="${top + i * (CELL + GAP) + 10}" class="cal-label">${WEEKDAYS[i].slice(0, 3)}</text>`).join('');
  return `<svg class="cal-svg" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}" role="img" aria-label="Træningskalender for de sidste ${grid.weeks.length} uger">${months}${wd}${cells}</svg>`;
}

export function renderCalendar(game) {
  const grid = calendarGrid(game.activities, game.now, { metric: view.metric });
  const missed = missedWeekdays(game.activities, game.now);
  const topMissed = [...missed].filter((m) => m.total >= 2 && m.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, 2);
  const streaks = trainingStreaks(game.activities, game.now);
  const unit = view.metric === 'hours' ? 'timer' : 'belastning';
  return html`<section class="panel" id="kalender">
    <div class="panel-head"><h2>Kalender</h2><span class="muted small">sidste 52 uger</span></div>
    <div class="chips" role="group" aria-label="Farve efter">
      <button class="chip" data-cal-metric="trimp" aria-pressed="${view.metric === 'trimp'}">Belastning</button>
      <button class="chip" data-cal-metric="hours" aria-pressed="${view.metric === 'hours'}">Timer</button>
    </div>
    <div class="cal-scroll">${raw(svgFor(grid))}</div>
    <div class="legend cal-legend"><span>Mindre ${unit}</span>${[0, 1, 2, 3, 4].map((l) => h`<i class="cal-swatch" data-level="${l}"></i>`)}<span>Mere</span></div>
    <p class="tiny muted" style="margin:4px 0 12px">Tryk på en dag for at se dagens aktiviteter.</p>
    <div class="stat-tiles" style="grid-template-columns:1fr 1fr">
      <div class="tile"><div class="v">${streaks.longest.length} ${streaks.longest.length === 1 ? 'dag' : 'dage'}</div><div class="k">længste stribe${streaks.longest.from ? ` (${fmtShortDate(streaks.longest.from)}–${fmtShortDate(streaks.longest.to)})` : ''}</div></div>
      <div class="tile"><div class="v">${streaks.current} ${streaks.current === 1 ? 'dag' : 'dage'}</div><div class="k">nuværende stribe</div></div>
    </div>
    ${missed.length ? h`<h3 style="margin-top:14px">Ugedage, der oftest falder ud</h3>
      ${topMissed.length ? h`<p class="small">${topMissed.map((m, i) => h`${i ? ' og ' : ''}<b>${m.name}</b> (${fmtNumber(m.pct * 100)} %)`)} ${topMissed.length === 1 ? 'er din hyppigste hviledag.' : 'er dine hyppigste hviledage.'}</p>` : ''}
      ${missed.map((m) => h`<div class="share-row"><span>${m.name.slice(0, 3)}</span>
        <div class="bar"><i style="width:${m.pct * 100}%;background:var(--text-2)"></i></div><span class="num" style="text-align:right">${fmtNumber(m.pct * 100)} %</span></div>`)}
      <p class="tiny muted">Andel af dagene uden træning pr. ugedag, siden din første aktivitet.</p>` : ''}
  </section>`;
}

export function bindCalendar(root, game, rerender) {
  root.querySelectorAll('[data-cal-metric]').forEach((b) => b.addEventListener('click', () => { view.metric = b.dataset.calMetric; rerender(); }));
  const scroll = root.querySelector('.cal-scroll');
  if (scroll) scroll.scrollLeft = scroll.scrollWidth;
  const open = (key) => {
    const acts = game.activities.filter((a) => a.id && fmtKey(a.start) === key);
    if (!acts.length) return;
    const cards = acts.map((a) => game.cards.find((c) => c.id === a.id)).filter(Boolean);
    const trimp = acts.reduce((s, a) => s + (a.trimp ?? 0), 0);
    const dur = acts.reduce((s, a) => s + (a.duration ?? 0), 0);
    openModal(html`<h2>${fmtDate(acts[0].start, true)}</h2>
      <p class="muted small">${acts.length} ${acts.length === 1 ? 'aktivitet' : 'aktiviteter'} · ${fmtDuration(dur)} · ${fmtNumber(trimp)} TRIMP</p>
      <div class="mini-grid">${cards.map((c) => raw(miniCard(c)))}</div>`);
    document.querySelectorAll('#modal-root [data-card]').forEach((el) => el.addEventListener('click', () => {
      const card = game.cards.find((c) => c.id === el.dataset.card);
      if (card) openCardDetail(card, game);
    }));
  };
  root.querySelectorAll('.cal-cell[tabindex]').forEach((el) => {
    el.addEventListener('click', () => open(el.dataset.day));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(el.dataset.day); } });
  });
}

function fmtKey(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
