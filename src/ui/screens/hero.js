// Fanen "Helt": Karakter og Butik (Badges ligger i samme undermenu).
import { html, h, raw, toast } from '../dom.js';
import { SLOTS, GEAR, GEAR_RARITY, GEAR_CAP, gearPrice } from '../../config/gear.js';
import { SMITHY } from '../../config/economy.js';
import { SPORTS } from '../../config/distances.js';
import { canBuy, priceFor, gearApplies } from '../../game/gear.js';
import { fmtNumber } from '../../util/format.js';
import { fmtDate, fmtShortDate } from '../../util/date.js';
import { activityTitle } from '../components.js';
import { trialRow } from './trials.js';

export const HERO_TABS = [['helt', 'karakter', 'Karakter'], ['butik', 'butik', 'Butik'], ['badges', 'badges', 'Badges']];
export const ADVENTURE_TABS = [['eventyr', 'bosser', 'Bosser'], ['proevelser', 'proevelser', 'Prøvelser'], ['udforsker', 'udforsker', 'Udforsker']];

export function subnav(tabs, current) {
  return html`<nav class="subnav" aria-label="Undermenu">${tabs.map(([hash, id, label]) => h`<a href="#${hash}" ${id === current ? raw('aria-current="page"') : ''}>${label}</a>`)}</nav>`;
}

const RARITY_COLOR = { common: 'var(--common)', rare: 'var(--rare)', epic: 'var(--epic)', legendary: 'var(--legendary)' };

/** Enkel figur: hoved, krop og fødder farves efter sjældenheden på det udstyr, der sidder på. */
function figure(game) {
  const eq = game.gear.equipped;
  const col = (slot, fallback = 'var(--surface-3)') => (eq[slot] ? RARITY_COLOR[eq[slot].gear.rarity] : fallback);
  return `<svg class="hero-figure" viewBox="0 0 120 170" role="img" aria-label="Din figur med ${Object.keys(eq).length} stykker udstyr">
    <ellipse cx="60" cy="162" rx="34" ry="6" fill="#000" opacity=".35"/>
    <circle cx="60" cy="34" r="20" fill="#f1c9a5" stroke="${col('head')}" stroke-width="${eq.head ? 6 : 2}"/>
    ${eq.head ? `<path d="M40 30 Q60 6 80 30 Z" fill="${col('head')}" opacity=".9"/>` : ''}
    <rect x="38" y="58" width="44" height="52" rx="14" fill="${col('body', '#3b4a7a')}"/>
    <rect x="22" y="62" width="14" height="40" rx="7" fill="${col('body', '#3b4a7a')}" opacity=".85"/>
    <rect x="84" y="62" width="14" height="40" rx="7" fill="${col('body', '#3b4a7a')}" opacity=".85"/>
    <rect x="42" y="108" width="15" height="42" rx="7" fill="#26304f"/>
    <rect x="63" y="108" width="15" height="42" rx="7" fill="#26304f"/>
    <rect x="36" y="146" width="24" height="10" rx="5" fill="${col('feet', '#555')}"/>
    <rect x="60" y="146" width="24" height="10" rx="5" fill="${col('feet', '#555')}"/>
    <text x="60" y="92" text-anchor="middle" font-size="22">${game.class.icon}</text>
  </svg>`;
}

function slotTile(game, slot) {
  const e = game.gear.equipped[slot.id];
  return h`<div class="slot-tile ${e ? 'filled' : ''}" style="--r:${e ? RARITY_COLOR[e.gear.rarity] : 'var(--border)'}" title="${slot.name}${e ? ': ' + e.gear.name : ': tom'}">
    <span class="slot-icon" aria-hidden="true">${e ? e.gear.icon : slot.icon}</span>
    <span class="slot-name">${slot.name}</span>
    <span class="slot-item">${e ? e.gear.name : 'Tom'}</span>
  </div>`;
}

/** Samlet aktiv udstyrsbonus pr. sportsgren (en tænkt typisk tur – betingelser som kulde/zone vises separat). */
function gearSummary(game) {
  const items = Object.values(game.gear.equipped).map((e) => e.gear).filter((g) => g.bonus);
  if (!items.length) return h`<p class="small muted">Ingen aktive bonusser. Køb udstyr i butikken, og tag det på.</p>`;
  const perSport = ['swim', 'bike', 'run'].map((sp) => {
    const general = items.filter((g) => gearApplies(g, { sport: sp, subSport: null, start: Date.UTC(2026, 5, 1, 10), avgHr: 140, zone: 3, duration: 0 }) && !g.bonus.when.subSports && !g.bonus.when.cold && !g.bonus.when.zones && !g.bonus.when.minMinutes && !g.bonus.when.early);
    const sum = Math.min(GEAR_CAP, general.reduce((s, g) => s + g.bonus.pct, 0));
    return { sp, sum };
  });
  const conditional = items.filter((g) => g.bonus.when.subSports || g.bonus.when.cold || g.bonus.when.zones || g.bonus.when.minMinutes || g.bonus.when.early || g.bonus.when.hasHr);
  return h`<div class="gear-sum">${perSport.map(({ sp, sum }) => h`<div class="tile"><div class="v">+${fmtNumber(sum * 100)} %</div><div class="k">${SPORTS[sp].icon} ${SPORTS[sp].short}</div></div>`)}</div>
    ${conditional.length ? h`<ul class="small cond-list">${conditional.map((g) => h`<li>${g.icon} ${g.name}: ${g.text}</li>`)}</ul>` : ''}
    <p class="tiny muted" style="margin:6px 0 0">Højst +${fmtNumber(GEAR_CAP * 100)} % fra udstyr pr. tur. Udstyr virker kun på ture efter, du har taget det på.</p>`;
}

export function renderCharacter(game) {
  const p = game.points;
  const inv = game.gear.inventory;
  const wearable = inv.filter((x) => !x.gear.consumable);
  const consumables = inv.filter((x) => x.gear.consumable);
  return html`
    ${raw(subnav(HERO_TABS, 'karakter'))}
    <section class="panel hero-card">
      <div class="paperdoll">
        <div class="slot-col">${SLOTS.slice(0, 3).map((s) => slotTile(game, s))}</div>
        <div class="figure-wrap">${raw(figure(game))}</div>
        <div class="slot-col">${SLOTS.slice(3).map((s) => slotTile(game, s))}</div>
      </div>
      <div class="hero-meta">
        <h1 style="margin:0">${game.settings.playerName || game.class.name}</h1>
        <div class="level">Niveau <b>${p.level}</b> · ${fmtNumber(p.total)} point · <span class="gold">🪙 ${fmtNumber(game.gold.balance)}</span></div>
        <div class="bar xpbar" role="meter" aria-label="Fremgang mod næste niveau" aria-valuenow="${Math.round((p.current / p.needed) * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(p.current / p.needed) * 100}%"></i></div>
        <div class="row small" style="margin-top:8px;gap:8px"><span class="pill">${game.class.icon} ${game.class.name}</span><span class="pill">${game.season.icon} ${game.season.name}</span></div>
      </div>
    </section>

    <section class="panel">
      <h2>Egenskaber</h2>
      ${game.attributes.map((a) => h`<div class="attr">
        <div class="attr-top"><span>${a.icon} <b>${a.name}</b></span><span class="num"><b>${a.value}</b>${a.bonus ? h` <span class="attr-bonus">(+${a.bonus} fra prøvelser)</span>` : ''}</span></div>
        <div class="bar" style="height:8px"><i style="width:${a.value}%"></i></div>
        <div class="tiny muted">${a.detail}</div>
      </div>`)}
    </section>

    <section class="panel">
      <h2>Aktive bonusser fra udstyr</h2>
      ${gearSummary(game)}
    </section>

    <section class="panel">
      <div class="panel-head"><h2>Lager</h2><a href="#butik">Til butikken →</a></div>
      ${wearable.length || consumables.length ? '' : h`<p class="small muted">Dit lager er tomt. Køb udstyr i butikken, eller smed det af almindelige kort.</p>`}
      <ul class="inv-list">
        ${wearable.map((x) => h`<li class="inv-item" style="--r:${RARITY_COLOR[x.gear.rarity]}">
          <span class="inv-icon" aria-hidden="true">${x.gear.icon}</span>
          <div class="inv-text"><b>${x.gear.name}</b><span class="tiny muted">${SLOTS.find((s) => s.id === x.gear.slot).name} · ${GEAR_RARITY[x.gear.rarity].name} · ${x.gear.text}</span></div>
          ${x.equipped ? h`<button class="btn btn-sm" data-unequip="${x.gear.slot}">Tag af</button>` : h`<button class="btn btn-sm btn-primary" data-equip="${x.uid}">Tag på</button>`}
        </li>`)}
        ${consumables.map((x) => h`<li class="inv-item" style="--r:${RARITY_COLOR[x.gear.rarity]}">
          <span class="inv-icon" aria-hidden="true">${x.gear.icon}</span>
          <div class="inv-text"><b>${x.gear.name}</b><span class="tiny muted">${x.gear.text}</span></div>
          <button class="btn btn-sm btn-primary" data-use="${x.uid}">Brug</button>
        </li>`)}
      </ul>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Seneste prøvelser</h2><a href="#proevelser">Alle →</a></div>
      ${game.trials.results.length ? h`<ul class="trial-list">${[...game.trials.results].reverse().slice(0, 3).map((r) => trialRow(r, game, { compact: true }))}</ul>`
        : h`<p class="small muted">Ingen prøvelser endnu. ${game.trials.nextWeek ? `Næste prøvelsesuge starter ${fmtDate(game.trials.nextWeek)}.` : ''}</p>`}
    </section>`;
}

const shopView = { slot: 'all', confirm: null, selected: new Set() };

export function renderShop(game, ctx) {
  const items = GEAR.filter((g) => shopView.slot === 'all' || g.slot === shopView.slot);
  const smelted = game.gear.smelted;
  const commons = game.activityCards.filter((c) => c.rarity === SMITHY.cardRarity && !smelted.has(c.id)).slice(-24).reverse();
  for (const id of shopView.selected) if (!commons.some((c) => c.id === id)) shopView.selected.delete(id);
  return html`
    ${raw(subnav(HERO_TABS, 'butik'))}
    <section class="panel shop-head">
      <div><div class="tiny muted">Din saldo</div><div class="gold-big">🪙 ${fmtNumber(game.gold.balance)}</div></div>
      <div class="tiny muted" style="text-align:right">Optjent ${fmtNumber(game.gold.earned)}<br>Brugt ${fmtNumber(game.gold.spent)}</div>
    </section>
    ${game.gear.coupon ? h`<div class="coupon">🎟️ Rabatkupon: <b>−${fmtNumber(game.gear.coupon.pct * 100)} %</b> på dit næste køb (bruges automatisk).</div>` : ''}
    <div class="chips" role="group" aria-label="Plads">
      <button class="chip" data-slot="all" aria-pressed="${shopView.slot === 'all'}">Alle</button>
      ${SLOTS.map((s) => h`<button class="chip" data-slot="${s.id}" aria-pressed="${shopView.slot === s.id}">${s.icon} ${s.name}</button>`)}
    </div>
    <div class="shop-grid">${items.map((g) => {
      const check = canBuy(g, ctx);
      const owned = check.reason === 'Du har den allerede';
      const price = g.consumable ? gearPrice(g) : priceFor(g, ctx.player);
      const discounted = !g.consumable && price < gearPrice(g);
      return h`<article class="shop-item ${check.locked ? 'locked' : ''}" style="--r:${RARITY_COLOR[g.rarity]}">
        <div class="shop-top"><span class="shop-icon" aria-hidden="true">${g.icon}</span><span class="rarity-label" style="color:var(--r)">${GEAR_RARITY[g.rarity].name}</span></div>
        <b>${g.name}</b>
        <span class="tiny muted">${SLOTS.find((s) => s.id === g.slot).name}${g.consumable ? ' · engangs' : ''}</span>
        <p class="small" style="margin:6px 0 10px">${g.text}</p>
        ${owned ? h`<span class="pill" style="margin-top:auto">✓ I dit lager</span>`
          : check.locked ? h`<span class="pill" style="margin-top:auto">🔒 ${check.reason}</span>`
          : h`<button class="btn btn-sm ${shopView.confirm === g.id ? 'btn-primary' : ''}" data-buy="${g.id}" ${check.ok ? '' : 'disabled'} style="margin-top:auto">
              ${shopView.confirm === g.id ? `Bekræft køb (${fmtNumber(price)})` : h`🪙 ${discounted ? h`<s class="muted">${fmtNumber(gearPrice(g))}</s> ` : ''}${fmtNumber(price)}`}
            </button>${check.ok ? '' : h`<span class="tiny muted" style="text-align:center">${check.reason}</span>`}`}
      </article>`;
    })}</div>

    <section class="panel" id="smedje">
      <h2>⚒️ Smedjen</h2>
      <p class="small muted">Byt ${SMITHY.cardsNeeded} almindelige aktivitetskort til et stykke udstyr (almindeligt eller sjældent) eller ${fmtNumber(SMITHY.couponPct * 100)} % rabat på dit næste køb. Kortene og deres point bliver i din samling, men kan kun smedes én gang.</p>
      ${commons.length < SMITHY.cardsNeeded ? h`<p class="small">Du har ${commons.length} almindelige kort, der kan smedes. Der skal bruges ${SMITHY.cardsNeeded}.</p>` : h`
        <p class="small"><b>Valgt ${shopView.selected.size}/${SMITHY.cardsNeeded}</b></p>
        <div class="smith-list">${commons.map((c) => h`<button class="smith-card ${shopView.selected.has(c.id) ? 'on' : ''}" data-smith="${c.id}" aria-pressed="${shopView.selected.has(c.id)}">
          <span aria-hidden="true">${SPORTS[c.sport].icon}</span><span class="smith-name">${activityTitle(c.activity)}</span><span class="tiny muted">${fmtShortDate(c.start)} · ${c.points} p</span></button>`)}</div>
        <div class="row" style="margin-top:10px">
          <button class="btn btn-primary" data-forge="gear" ${shopView.selected.size === SMITHY.cardsNeeded ? '' : 'disabled'}>⚒️ Smed udstyr</button>
          <button class="btn" data-forge="coupon" ${shopView.selected.size === SMITHY.cardsNeeded ? '' : 'disabled'}>🎟️ Få ${fmtNumber(SMITHY.couponPct * 100)} % rabat</button>
        </div>`}
    </section>

    <section class="panel">
      <h2>Seneste guld</h2>
      <ul class="history-list">${game.gold.ledger.slice(0, 8).map((l) => h`<li><span style="flex:1">${l.label}</span><span class="tiny muted">${fmtDate(l.at)}</span><b class="num">+${l.amount}</b></li>`)}</ul>
      <p class="tiny muted" style="margin:8px 0 0">Du får guld for ${fmtNumber(10)} % af dine point, besejrede bosser, badges, nye rekorder og prøvelser.</p>
    </section>`;
}

export function bindHero(root, actions, rerender) {
  root.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => actions.equip(b.dataset.equip)));
  root.querySelectorAll('[data-unequip]').forEach((b) => b.addEventListener('click', () => actions.unequip(b.dataset.unequip)));
  root.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => actions.use(b.dataset.use)));
  root.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => { shopView.slot = b.dataset.slot; shopView.confirm = null; rerender(); }));
  root.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.buy;
    if (shopView.confirm !== id) { shopView.confirm = id; rerender(); return; }
    shopView.confirm = null;
    await actions.buy(id);
  }));
  root.querySelectorAll('[data-smith]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.smith;
    if (shopView.selected.has(id)) shopView.selected.delete(id);
    else if (shopView.selected.size < SMITHY.cardsNeeded) shopView.selected.add(id);
    else toast(`Du kan vælge ${SMITHY.cardsNeeded} kort`);
    rerender();
  }));
  root.querySelectorAll('[data-forge]').forEach((b) => b.addEventListener('click', async () => {
    const ids = [...shopView.selected];
    shopView.selected.clear();
    await actions.smith(ids, b.dataset.forge);
  }));
}
