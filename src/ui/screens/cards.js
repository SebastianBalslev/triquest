import { openCardDetail } from '../activityDetail.js';
import { html, h, raw } from '../dom.js';
import { miniCard, emptyState, activityTitle } from '../components.js';
import { RARITY } from '../../config/game.js';
import { SPORTS } from '../../config/distances.js';
import { rarityName } from '../../game/cards.js';
import { fmtDuration, fmtDistance, fmtNumber, fmtClock } from '../../util/format.js';
import { fmtShortDate } from '../../util/date.js';

const FILTERS = [['all', 'Alle'], ['swim', '🏊 Svøm'], ['bike', '🚴 Cykel'], ['run', '🏃 Løb'], ['other', '💪 Andet'], ['combo', '🔗 Combo']];
const RARITY_RANK = { common: 1, rare: 2, epic: 3, legendary: 4 };
let saved = {};
try { saved = JSON.parse(localStorage.getItem('triquest-kortvisning') ?? '{}'); } catch { /* ingen lagring */ }
// Arkivkort (forhistorie) er skjult, indtil man selv trykker dem frem.
const view = { sport: 'all', rarity: 'all', limit: 40, mode: saved.mode ?? 'cards', sort: 'start', dir: -1, showArchive: saved.showArchive ?? false };
const saveView = () => { try { localStorage.setItem('triquest-kortvisning', JSON.stringify({ mode: view.mode, showArchive: view.showArchive })); } catch { /* ingen lagring */ } };

/** Tempo/fart pr. sportsgren som tekst og som tal til sortering (højere = hurtigere). */
export function paceOf(a) {
  if (!a?.distance || !a.duration) return { text: '–', value: null };
  const speed = a.distance / a.duration;
  if (a.sport === 'bike') return { text: `${fmtNumber(speed * 3.6, 1)} km/t`, value: speed };
  if (a.sport === 'swim') return { text: `${fmtClock(100 / speed)}/100m`, value: speed };
  if (a.sport === 'run') return { text: `${fmtClock(1000 / speed)}/km`, value: speed };
  return { text: '–', value: null };
}

/** Kolonner i listevisningen: [nøgle, overskrift, værdi til sortering, visning]. */
const COLUMNS = [
  ['start', 'Dato', (c) => c.start, (c) => fmtShortDate(c.start)],
  ['name', 'Aktivitet', (c) => (c.type === 'combo' ? 'Combo' : activityTitle(c.activity)).toLowerCase(), (c) => (c.type === 'combo' ? '🔗 Combo: Brick' : `${SPORTS[c.sport].icon} ${activityTitle(c.activity)}`)],
  ['duration', 'Tid', (c) => c.activity?.duration ?? (c.brick ? c.brick.bike.duration + c.brick.run.duration : 0), (c) => fmtDuration(c.activity?.duration ?? (c.brick.bike.duration + c.brick.run.duration))],
  ['distance', 'Distance', (c) => c.activity?.distance ?? 0, (c) => (c.activity?.distance ? fmtDistance(c.activity.distance, c.sport) : '–')],
  ['pace', 'Tempo', (c) => paceOf(c.activity).value ?? -1, (c) => paceOf(c.activity).text],
  ['hr', 'Puls', (c) => c.activity?.avgHr ?? 0, (c) => c.activity?.avgHr ?? '–'],
  ['ascent', '↑ m', (c) => c.activity?.ascent ?? 0, (c) => (c.activity?.ascent ? fmtNumber(c.activity.ascent) : '–')],
  ['trimp', 'TRIMP', (c) => c.activity?.trimp ?? 0, (c) => (c.activity?.trimp != null ? fmtNumber(c.activity.trimp) : '–')],
  ['points', 'Point', (c) => c.points, (c) => (c.archived ? '–' : c.points)],
  ['rarity', 'Grad', (c) => (c.archived ? 0 : RARITY_RANK[c.rarity]), (c) => (c.archived ? 'Arkiv' : rarityName(c.rarity))],
];

function listTable(list) {
  const col = COLUMNS.find((x) => x[0] === view.sort) ?? COLUMNS[0];
  const sorted = [...list].sort((a, b) => {
    const va = col[2](a); const vb = col[2](b);
    return (va > vb ? 1 : va < vb ? -1 : 0) * view.dir;
  });
  return h`<div class="table-scroll card-table-wrap"><table class="data card-table">
    <thead><tr>${COLUMNS.map(([key, label]) => h`<th><button class="sort-btn" data-sort="${key}" aria-sort="${view.sort === key ? (view.dir > 0 ? 'ascending' : 'descending') : 'none'}">${label}${view.sort === key ? (view.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`)}</tr></thead>
    <tbody>${sorted.slice(0, view.limit).map((c) => h`<tr data-card="${c.id}" tabindex="0" class="r-${c.archived ? 'archive' : c.rarity}">${COLUMNS.map(([, , , show]) => h`<td>${show(c)}</td>`)}</tr>`)}</tbody>
  </table></div>`;
}

export function renderCards(game) {
  if (!game.cards.length) {
    return emptyState('🃏', 'Ingen kort endnu', 'Hver træning bliver til et samlekort. Importér dine træninger for at komme i gang.', '<a class="btn btn-primary" href="#indstillinger">Importér træning</a>');
  }
  const rarityOk = (c) => (view.rarity === 'all' ? view.showArchive || !c.archived : view.rarity === 'archive' ? c.archived : !c.archived && c.rarity === view.rarity);
  const list = [...game.cards].reverse().filter((c) => (view.sport === 'all' || c.sport === view.sport) && rarityOk(c));
  const live = game.cards.filter((c) => !c.archived);
  const archivedCount = game.cards.length - live.length;
  const counts = Object.fromEntries(RARITY.map((r) => [r.id, live.filter((c) => c.rarity === r.id).length]));
  const totals = list.reduce((s, c) => ({ sec: s.sec + (c.activity?.duration ?? 0), dist: s.dist + (c.activity?.distance ?? 0), pts: s.pts + c.points }), { sec: 0, dist: 0, pts: 0 });
  return html`
    <div class="row" style="justify-content:space-between;align-items:baseline">
      <h1 style="margin:0">Kortsamling</h1>
      <div class="view-toggle" role="group" aria-label="Visning">
        <button class="chip" data-mode="cards" aria-pressed="${view.mode === 'cards'}">🃏 Kort</button>
        <button class="chip" data-mode="list" aria-pressed="${view.mode === 'list'}">☰ Liste</button>
      </div>
    </div>
    <p class="muted small" style="margin-top:6px">${live.length} kort · ${RARITY.slice().reverse().map((r) => `${counts[r.id]} ${r.name.toLowerCase()}`).join(' · ')}${archivedCount ? ` · ${archivedCount} arkivkort` : ''}</p>
    ${archivedCount ? h`<div class="archive-toggle"><span class="small muted">${view.showArchive || view.rarity === 'archive' ? `${archivedCount} arkivkort vises` : `${archivedCount} arkivkort er skjult`}</span>
      <button class="btn btn-sm" id="toggle-archive" aria-pressed="${view.showArchive}">${view.showArchive ? 'Skjul arkivkort' : 'Vis arkivkort'}</button></div>` : ''}
    ${archivedCount && (view.showArchive || view.rarity === 'archive') ? h`<details class="archive-note"><summary>🗄️ ${archivedCount} arkivkort fra før din startdato${game.prehistory?.gameStart ? ` (${fmtShortDate(game.prehistory.gameStart)})` : ''}</summary>
      <p class="small" style="margin:6px 0 0">Ture fra før du startede spillet er din forhistorie. De bruges til dine zoner, din klasse, skaderisiko, statistik, egenskaber og rekorder – men giver ingen point, guld, boss-skade, badges eller udforskning. Sådan kan gamle filer ikke give et kæmpe forspring. Til gengæld gav din forhistorie en startpakke${game.startPack ? h` (+${fmtNumber(game.startPack.xp)} XP${game.startPack.veteran ? ', titlen «Veteran»' : ''} og en kiste)` : ''}.</p></details>` : ''}
    <div class="chips" role="group" aria-label="Filtrér på sportsgren">${FILTERS.map(([id, label]) => h`<button class="chip" data-sport="${id}" aria-pressed="${view.sport === id}">${label}</button>`)}</div>
    <div class="chips" role="group" aria-label="Filtrér på sjældenhed">
      <button class="chip" data-rarity="all" aria-pressed="${view.rarity === 'all'}">Alle grader</button>
      ${RARITY.slice().reverse().map((r) => h`<button class="chip" data-rarity="${r.id}" aria-pressed="${view.rarity === r.id}">${r.name}</button>`)}
      ${archivedCount && view.showArchive ? h`<button class="chip" data-rarity="archive" aria-pressed="${view.rarity === 'archive'}">🗄️ Arkiv</button>` : ''}
    </div>
    ${list.length ? h`<p class="small muted" style="margin:-4px 0 10px">${list.length} vist · ${fmtDuration(totals.sec)} · ${fmtNumber(totals.dist / 1000)} km · ${fmtNumber(totals.pts)} point</p>` : ''}
    ${!list.length ? raw(emptyState('🔍', 'Ingen kort her', 'Prøv et andet filter.'))
      : view.mode === 'list' ? listTable(list)
      : h`<div class="mini-grid">${list.slice(0, view.limit).map((c) => raw(miniCard(c)))}</div>`}
    ${list.length > view.limit ? h`<button class="btn btn-block" id="more" style="margin-top:14px">Vis flere (${list.length - view.limit} tilbage)</button>` : ''}`;
}

export function bindCards(root, game, rerender) {
  root.querySelectorAll('[data-sport]').forEach((b) => b.addEventListener('click', () => { view.sport = b.dataset.sport; view.limit = 40; rerender(); }));
  root.querySelectorAll('.chip[data-rarity]').forEach((b) => b.addEventListener('click', () => { view.rarity = b.dataset.rarity; view.limit = 40; rerender(); }));
  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    view.mode = b.dataset.mode;
    saveView();
    rerender();
  }));
  root.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.sort;
    if (view.sort === key) view.dir = -view.dir;
    else { view.sort = key; view.dir = key === 'name' ? 1 : -1; }
    rerender();
  }));
  root.querySelector('#toggle-archive')?.addEventListener('click', () => {
    view.showArchive = !view.showArchive;
    if (!view.showArchive && view.rarity === 'archive') view.rarity = 'all';
    view.limit = 40;
    saveView();
    rerender();
  });
  root.querySelector('#more')?.addEventListener('click', () => { view.limit += 40; rerender(); });
  bindCardClicks(root, game);
}

export function bindCardClicks(root, game) {
  root.querySelectorAll('[data-card]').forEach((el) => {
    const open = () => { const card = game.cards.find((c) => c.id === el.dataset.card); if (card) openCardDetail(card, game); };
    el.addEventListener('click', open);
    if (el.tagName === 'TR') el.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
  });
}
