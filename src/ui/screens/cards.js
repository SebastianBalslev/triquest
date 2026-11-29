import { openCardDetail } from '../activityDetail.js';
import { html, h, raw, openModal } from '../dom.js';
import { miniCard, cardDetail, emptyState } from '../components.js';
import { RARITY } from '../../config/game.js';

const FILTERS = [['all', 'Alle'], ['swim', '🏊 Svøm'], ['bike', '🚴 Cykel'], ['run', '🏃 Løb'], ['other', '💪 Andet'], ['combo', '🔗 Combo']];
const view = { sport: 'all', rarity: 'all', limit: 40 };

export function renderCards(game) {
  if (!game.cards.length) {
    return emptyState('🃏', 'Ingen kort endnu', 'Hver træning bliver til et samlekort. Importér dine træninger for at komme i gang.', '<a class="btn btn-primary" href="#indstillinger">Importér træning</a>');
  }
  const list = [...game.cards].reverse().filter((c) => (view.sport === 'all' || c.sport === view.sport) && (view.rarity === 'all' || c.rarity === view.rarity));
  const counts = Object.fromEntries(RARITY.map((r) => [r.id, game.cards.filter((c) => c.rarity === r.id).length]));
  return html`
    <h1>Kortsamling</h1>
    <p class="muted small">${game.cards.length} kort · ${RARITY.slice().reverse().map((r) => `${counts[r.id]} ${r.name.toLowerCase()}`).join(' · ')}</p>
    <div class="chips" role="group" aria-label="Filtrér på sportsgren">${FILTERS.map(([id, label]) => h`<button class="chip" data-sport="${id}" aria-pressed="${view.sport === id}">${label}</button>`)}</div>
    <div class="chips" role="group" aria-label="Filtrér på sjældenhed">
      <button class="chip" data-rarity="all" aria-pressed="${view.rarity === 'all'}">Alle grader</button>
      ${RARITY.slice().reverse().map((r) => h`<button class="chip" data-rarity="${r.id}" aria-pressed="${view.rarity === r.id}">${r.name}</button>`)}
    </div>
    ${list.length ? h`<div class="mini-grid">${list.slice(0, view.limit).map((c) => raw(miniCard(c)))}</div>` : raw(emptyState('🔍', 'Ingen kort her', 'Prøv et andet filter.'))}
    ${list.length > view.limit ? h`<button class="btn btn-block" id="more" style="margin-top:14px">Vis flere (${list.length - view.limit} tilbage)</button>` : ''}`;
}

export function bindCards(root, game, rerender) {
  root.querySelectorAll('[data-sport]').forEach((b) => b.addEventListener('click', () => { view.sport = b.dataset.sport; view.limit = 40; rerender(); }));
  root.querySelectorAll('.chip[data-rarity]').forEach((b) => b.addEventListener('click', () => { view.rarity = b.dataset.rarity; view.limit = 40; rerender(); }));
  root.querySelector('#more')?.addEventListener('click', () => { view.limit += 40; rerender(); });
  bindCardClicks(root, game);
}

export function bindCardClicks(root, game) {
  root.querySelectorAll('[data-card]').forEach((el) => el.addEventListener('click', () => {
    const card = game.cards.find((c) => c.id === el.dataset.card);
    if (card) openCardDetail(card, game);
  }));
}
