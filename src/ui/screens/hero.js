// Fanen "Helt": Karakter og Butik (Badges ligger i samme undermenu).
import { html, h, raw, toast, openModal } from '../dom.js';
import { SLOTS, GEAR, GEAR_RARITY, GEAR_CAP, gearPrice } from '../../config/gear.js';
import { SPORTS } from '../../config/distances.js';
import { canBuy, priceFor, gearApplies } from '../../game/gear.js';
import { fmtNumber } from '../../util/format.js';
import { fmtDate, fmtShortDate } from '../../util/date.js';
import { activityTitle } from '../components.js';
import { xpBar } from '../components.js';
import { trialRow } from './trials.js';
import { COSMETICS, COSMETIC_KINDS, cosmeticPrice } from '../../config/cosmetics.js';
import { cosmeticLock } from '../../game/chests.js';
import { MATERIALS } from '../../config/materials.js';
import { SETS } from '../../config/gear.js';
import { SUBCLASSES } from '../../config/subclasses.js';
import { CLASSES } from '../../config/classes.js';
import { MERCHANT } from '../../config/merchant.js';
import { offerInfo } from '../../game/unlocks.js';
import { heroFigure } from '../art/heroFigure.js';
import { gearIcon, slotIcon, bikeIcon } from '../art/gearIcons.js';
import { uiIcon, coin } from '../art/uiIcons.js';
import { thenNowPanel, shareThenNow } from '../thenNow.js';

export const HERO_TABS = [['helt', 'karakter', 'Karakter'], ['vaerksted', 'vaerksted', 'Værksted'], ['faerdigheder', 'faerdigheder', 'Færdigheder'], ['butik', 'butik', 'Butik'], ['kister', 'kister', 'Kister'], ['badges', 'badges', 'Badges'], ['trofaeer', 'trofaeer', 'Trofæer'], ['byen', 'byen', 'Byen']];
export const ADVENTURE_TABS = [['eventyr', 'bosser', 'Bosser'], ['proevelser', 'proevelser', 'Prøvelser'], ['udforsker', 'udforsker', 'Udforsker']];

// Tællere på menuen (fx ledige færdighedspoint og uåbnede kister). Sættes af main.js ud fra spiltilstanden.
let navBadges = {};
export function setNavBadges(map) { navBadges = map ?? {}; }

/** Menuen i en fane: et gitter med tegnede ikoner, korte navne og tællere – alt kan ses uden at rulle. */
export function subnav(tabs, current) {
  return html`<nav class="hub-nav cols-${Math.min(4, tabs.length)}" aria-label="Undermenu">${tabs.map(([hash, id, label]) => {
    const b = navBadges[id];
    return h`<a href="#${hash}" class="hub-item" ${id === current ? raw('aria-current="page"') : ''}>
      <span class="hub-icon">${raw(uiIcon(`m-${id}`, 26))}${b ? h`<span class="hub-badge ${b === true ? 'dot' : ''}" aria-label="${b === true ? 'nyt' : `${b} nye`}">${b === true ? '' : b > 99 ? '99+' : b}</span>` : ''}</span>
      <span class="hub-label">${label}</span></a>`;
  })}</nav>`;
}

/** Fælles undermenu inde på en side (segmenteret knaprække). Valget huskes pr. gruppe. */
const segState = {};
export function segValue(group, options, fallback = options[0][0]) {
  if (segState[group] == null) { try { segState[group] = localStorage.getItem(`triquest-seg-${group}`) ?? fallback; } catch { segState[group] = fallback; } }
  return options.some(([id]) => id === segState[group]) ? segState[group] : fallback;
}
export function segmented(group, options, label) {
  const cur = segValue(group, options);
  return html`<div class="segmented" role="tablist" aria-label="${label}">${options.map(([id, text, badge]) => h`<button type="button" role="tab" data-seg="${group}|${id}" aria-selected="${cur === id}">${text}${badge ? h` <span class="seg-badge">${badge}</span>` : ''}</button>`)}</div>`;
}
/** Bind alle segmenterede undermenuer på siden. */
export function bindSegments(root, rerender) {
  root.querySelectorAll('[data-seg]').forEach((b) => b.addEventListener('click', () => {
    const [group, id] = b.dataset.seg.split('|');
    segState[group] = id;
    try { localStorage.setItem(`triquest-seg-${group}`, id); } catch { /* ingen lagring */ }
    rerender();
  }));
}

const RARITY_COLOR = { common: 'var(--common)', rare: 'var(--rare)', epic: 'var(--epic)', legendary: 'var(--legendary)' };

/** Tidslinje over figurens udseendetrin; kommende trin vises som silhuetter. */
function appearanceTimeline(game) {
  const ap = game.appearance;
  if (!ap) return '';
  return html`<div class="stage-line" aria-label="Figurens udseendetrin">${ap.stages.map((st, i) => {
    const reached = i <= ap.index;
    return h`<div class="stage-step ${reached ? 'reached' : 'future'} ${i === ap.index ? 'current' : ''}" title="${st.name} (niveau ${st.level}): ${st.text}">
      ${raw(heroFigure({ animate: false, outfit: st.outfit, scale: { upper: st.build, legs: st.build }, legendAura: st.aura, suit: game.style.color && !game.style.color.startsWith('url') ? game.style.color : game.settings.avatarColor ?? '#3b4a7a', classId: game.class.id, silhouette: !reached, label: reached ? st.name : `Kommende trin: ${st.name}` }))}
      <span class="tiny">${reached ? st.name.replace(/en$/, '') : '???'}</span><span class="tiny muted">niv. ${st.level}</span></div>`;
  })}</div>
  ${ap.next ? h`<p class="tiny muted" style="text-align:center;margin:4px 0 0">Næste udseende: <b>${ap.next.name}</b> på niveau ${ap.next.level}.</p>` : h`<p class="tiny muted" style="text-align:center;margin:4px 0 0">Du har nået det sidste udseende: ${ap.stage.name}.</p>`}`;
}

/** Figuren: håndtegnet SVG, hvor hvert stykke udstyr ses på kroppen. */
function figure(game) {
  const eq = game.gear.equipped;
  const auras = game.sets?.active ?? [];
  const n = Object.keys(eq).length;
  return heroFigure({
    equipped: eq, suit: game.style.color && !game.style.color.startsWith('url') ? game.style.color : game.settings.avatarColor ?? '#3b4a7a',
    classId: game.class.id, hat: game.style.ids?.hat ?? null, auras,
    outfit: game.appearance?.stage.outfit, scale: game.appearance?.scale, legendAura: game.appearance?.stage.aura ?? null,
    label: `Din figur med ${n} ${n === 1 ? 'stykke' : 'stykker'} udstyr${auras.length ? ' og aura fra ' + auras.map((x) => x.name).join(', ') : ''}`,
  });
}

function slotTile(game, slot) {
  const e = game.gear.equipped[slot.id];
  const n = game.gear.inventory.filter((x) => x.gear.slot === slot.id && !x.gear.consumable).length;
  return h`<button type="button" class="slot-tile ${e ? 'filled' : ''}" data-slot-pick="${slot.id}" style="--r:${e ? RARITY_COLOR[e.gear.rarity] : 'var(--border)'}" aria-label="${slot.name}: ${e ? e.gear.name : 'tom'}. ${n} i lageret – tryk for at vælge" aria-haspopup="dialog">
    <span class="slot-icon">${raw(e ? gearIcon(e.gear, { size: 34 }) : slotIcon(slot.id, { size: 34 }))}</span>
    <span class="slot-name">${slot.name}</span>
    <span class="slot-item">${e ? e.gear.name : 'Tom'}</span>
  </button>`;
}

/** Pop op for en plads: det udstyr, du har til pladsen, med "Tag på"/"Tag af". */
export function slotModal(game, slotId) {
  const slot = SLOTS.find((s) => s.id === slotId);
  const items = game.gear.inventory.filter((x) => x.gear.slot === slotId && !x.gear.consumable)
    .sort((a, b) => Number(b.equipped) - Number(a.equipped) || gearPrice(b.gear) - gearPrice(a.gear));
  const wear = new Map((game.workshop?.shoes ?? []).map((w) => [w.uid, w]));
  return html`<h2 style="margin-top:0" class="modal-title">${raw(slotIcon(slotId, { size: 28 }))} ${slot.name}</h2>
    ${items.length ? h`<ul class="inv-list">${items.map((x) => {
      const w = wear.get(x.uid);
      const set = x.gear.set ? SETS.find((st) => st.id === x.gear.set) : null;
      return h`<li class="inv-item ${x.equipped ? 'is-on' : ''}" style="--r:${RARITY_COLOR[x.gear.rarity]}">
        <span class="inv-icon">${raw(gearIcon(x.gear, { size: 36 }))}</span>
        <div class="inv-text"><b>${x.gear.name}</b><span class="tiny muted">${GEAR_RARITY[x.gear.rarity].name} · ${x.gear.text}${set ? ` · ${set.name}` : ''}${w ? ` · slid ${fmtNumber(Math.round(w.km))}/${fmtNumber(x.gear.wearKm)} km${w.worn ? ' (slidt)' : ''}` : ''}</span></div>
        ${x.equipped ? h`<button class="btn btn-sm" data-modal-unequip="${slotId}">Tag af</button>` : h`<button class="btn btn-sm btn-primary" data-modal-equip="${x.uid}">Tag på</button>`}
      </li>`;
    })}</ul>
    <p class="tiny muted" style="margin:8px 0 0">Udstyr virker på ture efter, du har taget det på.</p>`
      : h`<p class="small muted">Du har intet udstyr til ${slot.name.toLowerCase()} endnu.</p>`}
    <a class="btn btn-sm" style="margin-top:12px" href="#butik" data-shop-slot="${slotId}">Se ${slot.name.toLowerCase()}-udstyr i butikken</a>`;
}

/** Den aktive cykel – fører til værkstedet. */
function bikeTile(game) {
  const b = game.workshop.bikes.find((x) => x.active);
  const worn = b.components.some((c) => c.worn);
  return h`<a href="#vaerksted" class="slot-tile filled bike-tile" style="--r:var(--rare)" title="Cykel: ${b.bike.name}">
    <span class="slot-icon">${raw(bikeIcon({ size: 34 }))}</span><span class="slot-name">Cykel${worn ? ' · slidt' : ''}</span><span class="slot-item">${b.bike.name}</span></a>`;
}

/** Samlet aktiv udstyrsbonus pr. sportsgren (en tænkt typisk tur – betingelser som vinter/zone vises separat). */
function gearSummary(game) {
  const items = Object.values(game.gear.equipped).map((e) => e.gear).filter((g) => g.bonus);
  if (!items.length) return h`<p class="small muted">Ingen aktive bonusser. Køb udstyr i butikken, og tag det på.</p>`;
  const perSport = ['swim', 'bike', 'run'].map((sp) => {
    const general = items.filter((g) => gearApplies(g, { sport: sp, subSport: null, start: Date.UTC(2026, 5, 1, 10), avgHr: 140, zone: 3, duration: 0 }) && !g.bonus.when.subSports && !g.bonus.when.winter && !g.bonus.when.zones && !g.bonus.when.minMinutes && !g.bonus.when.early);
    const sum = Math.min(GEAR_CAP, general.reduce((s, g) => s + g.bonus.pct, 0));
    return { sp, sum };
  });
  const conditional = items.filter((g) => g.bonus.when.subSports || g.bonus.when.winter || g.bonus.when.minMeters || g.bonus.when.zones || g.bonus.when.minMinutes || g.bonus.when.early || g.bonus.when.hasHr);
  return h`<div class="gear-sum">${perSport.map(({ sp, sum }) => h`<div class="tile"><div class="v">+${fmtNumber(sum * 100)} %</div><div class="k">${SPORTS[sp].short}</div></div>`)}</div>
    ${conditional.length ? h`<ul class="small cond-list">${conditional.map((g) => h`<li class="cond-item">${raw(gearIcon(g, { size: 22 }))} <span><b>${g.name}</b>: ${g.text}</span></li>`)}</ul>` : ''}
    <p class="tiny muted" style="margin:6px 0 0">Højst +${fmtNumber(GEAR_CAP * 100)} % fra udstyr pr. tur. Udstyr virker kun på ture efter, du har taget det på.</p>`;
}

const HERO_SECTIONS = [['udstyr', 'Udstyr'], ['lager', 'Lager'], ['egenskaber', 'Egenskaber'], ['garderobe', 'Garderobe']];

export function renderCharacter(game) {
  const p = game.points;
  const tab = segValue('karakter', HERO_SECTIONS);
  const sections = { udstyr: equipSection, lager: inventorySection, egenskaber: attributesSection, garderobe: wardrobeSection };
  return html`
    ${raw(subnav(HERO_TABS, 'karakter'))}
    <section class="panel hero-card">
      <div class="paperdoll">
        <div class="slot-col">${SLOTS.slice(0, 3).map((s) => slotTile(game, s))}</div>
        <div class="figure-wrap">${raw(figure(game))}</div>
        <div class="slot-col">${SLOTS.slice(3).map((s) => slotTile(game, s))}${bikeTile(game)}</div>
      </div>
      <p class="tiny muted hero-hint">Tryk på en plads for at tage udstyr på eller af.</p>
      ${raw(appearanceTimeline(game))}
      <div class="hero-meta">
        <h1 style="margin:0">${game.settings.playerName || game.class.name}${game.prestige ? h` <span class="prestige" title="Prestige ${game.prestige}">${raw(uiIcon('prestige', 18))}${game.prestige > 1 ? ` ×${game.prestige}` : ''}</span>` : ''}</h1>
        ${game.style.title ? h`<div class="hero-title">« ${game.style.title} »</div>` : ''}
        <div class="level ico-h">Niveau <b>${p.level}</b> · ${fmtNumber(p.total)} point · <span class="gold ico-h">${raw(coin(16))} ${fmtNumber(game.gold.balance)}</span></div>
        ${raw(xpBar(game))}
        <div class="tiny muted" style="margin-top:3px">${fmtNumber(p.needed - p.current)} point til niveau ${p.level + 1}</div>
        <div class="row small" style="margin-top:8px;gap:8px"><span class="pill ico-h">${raw(uiIcon(game.class.id, 16))} ${game.class.name}</span><span class="pill ico-h">${raw(uiIcon('season', 16))} ${game.season.name}</span>${game.sets.active.map((st) => h`<span class="pill" style="border-color:${st.aura};color:${st.aura}">${st.name}</span>`)}</div>
      </div>
    </section>
    ${raw(segmented('karakter', HERO_SECTIONS.map(([id, l]) => [id, l, id === 'lager' ? game.gear.inventory.filter((x) => x.gear.consumable).length || '' : '']), 'Karakter'))}
    <div role="tabpanel">${raw(sections[tab](game))}</div>`;
}

/** Udstyr: aktive bonusser og sæt. */
function equipSection(game) {
  return html`<section class="panel">
      <h2>Aktive bonusser fra udstyr</h2>
      ${gearSummary(game)}
    </section>
    ${raw(setsPanel(game))}`;
}

/** Lager: udstyr grupperet efter plads, engangsudstyr og materialer. */
function inventorySection(game) {
  const inv = game.gear.inventory;
  const consumables = inv.filter((x) => x.gear.consumable);
  const item = (x) => h`<li class="inv-item ${x.equipped ? 'is-on' : ''}" style="--r:${RARITY_COLOR[x.gear.rarity]}">
      <span class="inv-icon">${raw(gearIcon(x.gear, { size: 36 }))}</span>
      <div class="inv-text"><b>${x.gear.name}</b><span class="tiny muted">${GEAR_RARITY[x.gear.rarity].name} · ${x.gear.text}</span></div>
      ${x.gear.consumable ? h`<button class="btn btn-sm btn-primary" data-use="${x.uid}">Brug</button>`
        : x.equipped ? h`<button class="btn btn-sm" data-unequip="${x.gear.slot}">Tag af</button>` : h`<button class="btn btn-sm btn-primary" data-equip="${x.uid}">Tag på</button>`}
    </li>`;
  return html`<section class="panel">
      <div class="panel-head"><h2>Udstyr</h2><a href="#butik">Til butikken →</a></div>
      ${inv.length ? '' : h`<p class="small muted">Dit lager er tomt. Køb udstyr i butikken.</p>`}
      ${SLOTS.map((sl) => {
        const list = inv.filter((x) => x.gear.slot === sl.id && !x.gear.consumable);
        return list.length ? h`<h3 class="inv-group ico-h">${raw(slotIcon(sl.id, { size: 20 }))} ${sl.name} <span class="tiny muted">(${list.length})</span></h3><ul class="inv-list">${list.map(item)}</ul>` : '';
      })}
      ${consumables.length ? h`<h3 class="inv-group">Engangsudstyr <span class="tiny muted">(${consumables.length})</span></h3><ul class="inv-list">${consumables.map(item)}</ul>` : ''}
    </section>
    ${raw(materialsPanel(game))}`;
}

const tnView = { race: null };

/** Egenskaber: dengang mod nu, egenskaber, underklasse og seneste prøvelser. */
function attributesSection(game) {
  return html`${raw(thenNowPanel(game, tnView.race))}
    <section class="panel">
      <h2>Egenskaber</h2>
      ${game.attributes.map((a) => h`<div class="attr">
        <div class="attr-top"><span class="ico-h">${raw(uiIcon(a.id, 20))} <b>${a.name}</b></span><span class="num"><b>${a.value}</b>${a.bonus ? h` <span class="attr-bonus">(+${a.bonus} fra prøvelser)</span>` : ''}</span></div>
        <div class="bar" style="height:8px"><i style="width:${a.value}%"></i></div>
        <div class="tiny muted">${a.detail}</div>
      </div>`)}
    </section>
    ${raw(subclassPanel(game))}
    <section class="panel">
      <div class="panel-head"><h2 class="ico-h">${raw(uiIcon('trial', 20))} Seneste prøvelser</h2><a href="#proevelser">Alle →</a></div>
      ${game.trials.results.length ? h`<ul class="trial-list">${[...game.trials.results].reverse().slice(0, 3).map((r) => trialRow(r, game, { compact: true }))}</ul>`
        : h`<p class="small muted">Ingen prøvelser endnu. ${game.trials.nextWeek ? `Næste prøvelsesuge starter ${fmtDate(game.trials.nextWeek)}.` : ''}</p>`}
    </section>`;
}

/** Garderobe: kosmetik, der er taget på. */
function wardrobeSection(game) {
  return html`<section class="panel">
      <div class="panel-head"><h2 class="ico-h">${raw(uiIcon('wardrobe', 20))} Garderobe</h2><a href="#butik">Køb kosmetik →</a></div>
      <p class="tiny muted" style="margin-top:-4px">Kosmetik påvirker ikke point – det er bare for sjov. En hat vises, når hovedpladsen er tom.</p>
      ${COSMETIC_KINDS.map((k) => {
        const owned = COSMETICS.filter((c) => c.kind === k.id && game.cosmetics.has(c.id));
        const cur = game.style.ids[k.id] ?? null;
        return h`<div class="wardrobe-row"><span class="small"><b>${k.name}</b></span>
          <div class="chips" style="margin:4px 0 0">
            <button class="chip" data-style="${k.id}|" aria-pressed="${!cur}">Standard</button>
            ${owned.map((c) => h`<button class="chip" data-style="${k.id}|${c.id}" aria-pressed="${cur === c.id}">${k.id === 'color' && c.value.startsWith('#') ? h`<span class="swatch" style="background:${c.value}"></span>` : ''}${c.name}</button>`)}
            ${owned.length ? '' : h`<span class="tiny muted" style="align-self:center">Ingen endnu</span>`}
          </div></div>`;
      })}
    </section>`;
}

/** Underklasser: fra niveau 15 vælger hver klasse en retning. */
function subclassPanel(game) {
  const sc = game.subclass;
  const locked = game.points.level < sc.level;
  return html`<section class="panel">
    <h2 class="ico-h">${raw(uiIcon('dna', 20))} Underklasse</h2>
    <p class="tiny muted" style="margin-top:-4px">${locked ? `Låses op på niveau ${sc.level} (du er niveau ${game.points.level}).` : 'Vælg en retning for hver klasse. Effekten gælder på ture, hvor du er klassen, og kun fremover. Du kan skifte når som helst.'}</p>
    ${Object.entries(SUBCLASSES).map(([cid, list]) => {
      const cur = sc.all[cid];
      const isCur = cid === game.class.id;
      return h`<div class="wardrobe-row"><span class="small ico-h"><b>${raw(uiIcon(cid, 18))} ${CLASSES[cid].name}</b>${isCur ? h` <span class="pill tiny">Din klasse nu</span>` : ''}</span>
        <div class="chips" style="margin:4px 0 0">${list.map((x) => h`<button class="chip" data-subclass="${cid}|${x.id}" aria-pressed="${cur?.id === x.id}" ${locked ? 'disabled' : ''} title="${x.text}">${x.name}</button>`)}</div>
        <div class="tiny muted">${list.map((x) => `${x.name}: ${x.text}`).join(' · ')}</div></div>`;
    })}
  </section>`;
}

/** Udstyrssæt: hvor mange dele man har på, og hvad sættet giver. */
function setsPanel(game) {
  const owned = new Set(game.gear.inventory.map((x) => x.gearId));
  return html`<section class="panel">
    <h2 class="ico-h">${raw(uiIcon('sparkle', 20))} Udstyrssæt</h2>
    <p class="tiny muted" style="margin-top:-4px">3 dele af samme sæt på én gang giver en ekstra effekt og en aura om din figur.</p>
    <ul class="history-list">${SETS.map((st) => {
      const n = game.sets.counts[st.id] ?? 0;
      const parts = GEAR.filter((g) => g.set === st.id);
      return h`<li style="display:block"><div class="row" style="justify-content:space-between"><b>${st.name}</b><span class="pill" style="${n >= st.pieces ? `border-color:${st.aura};color:${st.aura}` : ''}">${n}/${st.pieces} på${n >= st.pieces ? ' ✓' : ''}</span></div>
        <div class="tiny muted">${st.text}</div>
        <div class="tiny">${parts.map((g) => h`<span class="set-part ${owned.has(g.id) ? 'owned' : ''}">${raw(gearIcon(g, { size: 18 }))} ${g.name}</span> `)}</div></li>`;
    })}</ul>
  </section>`;
}

/** Den rejsende købmand: én sjælden vare pr. uge. */
function merchantPanel(game, ctx) {
  const m = game.merchant;
  const info = offerInfo(m.offer);
  return html`<section class="panel merchant" style="--r:${RARITY_COLOR[info.rarity]}">
    <div class="panel-head"><h2>${MERCHANT.icon} ${MERCHANT.name}</h2><span class="tiny muted">Ny vare hver mandag</span></div>
    <div class="row" style="gap:12px;align-items:center">
      <span class="shop-icon" style="font-size:2.2rem" aria-hidden="true">${info.icon}</span>
      <div style="flex:1;min-width:0"><b>${info.name}</b><div class="tiny muted">${info.text}${m.offer.mats ? ': ' + Object.entries(m.offer.mats).map(([k, v]) => `${v} ${MATERIALS.find((x) => x.id === k).name.toLowerCase()}`).join(', ') : ''}</div></div>
      ${m.bought ? h`<span class="pill">✓ Købt</span>` : h`<button class="btn btn-sm ${shopView.confirm === 'merchant' ? 'btn-primary' : ''}" data-merchant ${ctx.gold >= m.offer.price ? '' : 'disabled'}>${shopView.confirm === 'merchant' ? `Bekræft (${fmtNumber(m.offer.price)})` : `🪙 ${fmtNumber(m.offer.price)}`}</button>`}
    </div>
  </section>`;
}

/** Materialer: beholdning og hvordan de findes. */
export function materialsPanel(game, { compact = false } = {}) {
  const m = game.materials;
  if (!m) return '';
  return html`<section class="panel">
    <div class="panel-head"><h2 class="ico-h">${raw(uiIcon('bag', 20))} Materialer</h2>${compact ? '' : h`<a href="#vaerksted">Til værkstedet →</a>`}</div>
    <div class="mat-grid">${MATERIALS.map((x) => h`<div class="mat-tile" title="${x.text}"><span class="mat-icon">${raw(uiIcon(x.id, 26))}</span><b class="num">${fmtNumber(m.balance[x.id] ?? 0)}</b><span class="tiny muted">${x.name}</span></div>`)}</div>
    ${compact ? '' : h`<details class="tiny muted" style="margin-top:8px"><summary>Hvordan finder jeg materialer?</summary><ul>${MATERIALS.map((x) => h`<li><b>${x.name}</b>: ${x.text}</li>`)}</ul><p>Kun træning efter spillets startdato giver materialer. De bruges sammen med guld til at opgradere og servicere din cykel og dine sko.</p></details>`}
  </section>`;
}

const shopView = { slot: 'all', confirm: null, kind: 'all' };
const SHOP_SECTIONS = [['gear', 'Udstyr'], ['cosmetic', 'Kosmetik']];

export function renderShop(game, ctx) {
  const items = GEAR.filter((g) => !g.merchant && (shopView.slot === 'all' || g.slot === shopView.slot));
  return html`
    ${raw(subnav(HERO_TABS, 'butik'))}
    <section class="panel shop-head">
      <div><div class="tiny muted">Din saldo</div><div class="gold-big">🪙 ${fmtNumber(game.gold.balance)}</div></div>
      <div class="tiny muted" style="text-align:right">Optjent ${fmtNumber(game.gold.earned)}<br>Brugt ${fmtNumber(game.gold.spent)}</div>
    </section>
    ${game.gear.coupon ? h`<div class="coupon">🎟️ Rabatkupon: <b>−${fmtNumber(game.gear.coupon.pct * 100)} %</b> på dit næste køb (bruges automatisk).</div>` : ''}
    ${raw(segmented('butik', SHOP_SECTIONS, 'Butik'))}
    ${raw(merchantPanel(game, ctx))}
    ${segValue('butik', SHOP_SECTIONS) === 'cosmetic' ? raw(cosmeticShop(game, ctx)) : raw(gearShop(game, ctx, items))}`;
}

function gearShop(game, ctx, items) {
  return html`
    <div class="chips" role="group" aria-label="Plads">
      <button class="chip" data-slot="all" aria-pressed="${shopView.slot === 'all'}">Alle</button>
      ${SLOTS.map((s) => h`<button class="chip chip-ico" data-slot="${s.id}" aria-pressed="${shopView.slot === s.id}">${raw(slotIcon(s.id, { size: 18 }))} ${s.name}</button>`)}
    </div>
    <div class="shop-grid">${items.map((g) => {
      const check = canBuy(g, ctx);
      const owned = check.reason === 'Du har den allerede';
      const price = g.consumable ? gearPrice(g) : priceFor(g, ctx.player);
      const discounted = !g.consumable && price < gearPrice(g);
      return h`<article class="shop-item ${check.locked ? 'locked' : ''}" style="--r:${RARITY_COLOR[g.rarity]}">
        <div class="shop-top"><span class="shop-icon">${raw(gearIcon(g, { size: 40 }))}</span><span class="rarity-label" style="color:var(--r)">${GEAR_RARITY[g.rarity].name}</span></div>
        <b>${g.name}</b>
        <span class="tiny muted">${SLOTS.find((s) => s.id === g.slot).name}${g.consumable ? ' · engangs' : ''}${g.set ? ` · ${SETS.find((x) => x.id === g.set).name}` : ''}</span>
        <p class="small" style="margin:6px 0 10px">${g.text}</p>
        ${owned ? h`<span class="pill" style="margin-top:auto">✓ I dit lager</span>`
          : check.locked ? h`<span class="pill" style="margin-top:auto">🔒 ${check.reason}</span>`
          : h`<button class="btn btn-sm ${shopView.confirm === g.id ? 'btn-primary' : ''}" data-buy="${g.id}" ${check.ok ? '' : 'disabled'} style="margin-top:auto">
              ${shopView.confirm === g.id ? `Bekræft køb (${fmtNumber(price)})` : h`🪙 ${discounted ? h`<s class="muted">${fmtNumber(gearPrice(g))}</s> ` : ''}${fmtNumber(price)}`}
            </button>${check.ok ? '' : h`<span class="tiny muted" style="text-align:center">${check.reason}</span>`}`}
      </article>`;
    })}</div>
    ${raw(goldLedger(game))}`;
}

function cosmeticShop(game, ctx) {
  const list = COSMETICS.filter((c) => !c.starter && !c.merchant && (shopView.kind === 'all' || c.kind === shopView.kind));
  return html`
    <div class="chips" role="group" aria-label="Type">
      <button class="chip" data-kind="all" aria-pressed="${shopView.kind === 'all'}">Alle</button>
      ${COSMETIC_KINDS.map((k) => h`<button class="chip" data-kind="${k.id}" aria-pressed="${shopView.kind === k.id}">${k.name}</button>`)}
    </div>
    <p class="tiny muted" style="margin-top:-4px">Kosmetik påvirker ikke point. Den kan også findes i kister.</p>
    <div class="shop-grid">${list.map((c) => {
      const owned = game.cosmetics.has(c.id);
      const lock = cosmeticLock(c, ctx.badges);
      const price = cosmeticPrice(c);
      const kind = COSMETIC_KINDS.find((k) => k.id === c.kind);
      const worn = game.style.ids[c.kind] === c.id;
      return h`<article class="shop-item ${lock && !owned ? 'locked' : ''}" style="--r:${RARITY_COLOR[c.rarity]}">
        <div class="shop-top"><span class="shop-icon cos-preview cos-${c.kind}" style="${c.kind === 'color' && !c.value.startsWith('url') ? `--c:${c.value}` : ''}" aria-hidden="true">${c.kind === 'hat' ? c.value : kind.icon}</span><span class="rarity-label" style="color:var(--r)">${GEAR_RARITY[c.rarity].name}</span></div>
        <b>${c.name}</b><span class="tiny muted">${kind.name}</span>
        ${owned ? h`<button class="btn btn-sm ${worn ? '' : 'btn-primary'}" style="margin-top:auto" data-style="${c.kind}|${worn ? '' : c.id}">${worn ? '✓ Taget på' : 'Tag på'}</button>`
          : lock ? h`<span class="pill" style="margin-top:auto">🔒 ${lock}</span>`
          : h`<button class="btn btn-sm ${shopView.confirm === c.id ? 'btn-primary' : ''}" data-buy-cos="${c.id}" ${ctx.gold >= price ? '' : 'disabled'} style="margin-top:auto">${shopView.confirm === c.id ? `Bekræft køb (${fmtNumber(price)})` : `🪙 ${fmtNumber(price)}`}</button>`}
      </article>`;
    })}</div>
    ${raw(goldLedger(game))}`;
}

function goldLedger(game) {
  return html`
    <section class="panel">
      <h2>Seneste guld</h2>
      <ul class="history-list">${game.gold.ledger.slice(0, 8).map((l) => h`<li><span style="flex:1">${l.label}</span><span class="tiny muted">${fmtDate(l.at)}</span><b class="num">+${l.amount}</b></li>`)}</ul>
      <p class="tiny muted" style="margin:8px 0 0">Du får guld for ${fmtNumber(10)} % af dine point, besejrede bosser, badges, nye rekorder, prøvelser, kontrakter og kister.</p>
    </section>`;
}

/** Åbn pop op'en for en plads og bind knapperne i den. */
function openSlotModal(game, slotId, actions) {
  const close = openModal(slotModal(game, slotId));
  const m = document.getElementById('modal-root');
  m.querySelectorAll('[data-modal-equip]').forEach((b) => b.addEventListener('click', async () => { close(); await actions.equip(b.dataset.modalEquip); }));
  m.querySelectorAll('[data-modal-unequip]').forEach((b) => b.addEventListener('click', async () => { close(); await actions.unequip(b.dataset.modalUnequip); }));
  m.querySelector('[data-shop-slot]')?.addEventListener('click', () => { shopView.slot = slotId; segState.butik = 'gear'; close(); });
}

export function bindHero(root, actions, rerender, game = null) {
  bindSegments(root, rerender);
  root.querySelectorAll('[data-tn]').forEach((b) => b.addEventListener('click', () => { tnView.race = b.dataset.tn; rerender(); }));
  root.querySelector('[data-tn-replay]')?.addEventListener('click', () => {
    const card = root.querySelector('#then-now .tn-card');
    card?.querySelectorAll('.go').forEach((el) => { el.classList.remove('go'); void el.getBoundingClientRect(); el.classList.add('go'); });
  });
  if (game) root.querySelector('[data-tn-share]')?.addEventListener('click', async () => { const ok = await shareThenNow(game); if (!ok) toast('Ikke nok data at dele endnu'); });
  if (game) root.querySelectorAll('[data-slot-pick]').forEach((b) => b.addEventListener('click', () => openSlotModal(game, b.dataset.slotPick, actions)));
  root.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => actions.equip(b.dataset.equip)));
  root.querySelectorAll('[data-unequip]').forEach((b) => b.addEventListener('click', () => actions.unequip(b.dataset.unequip)));
  root.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => actions.use(b.dataset.use)));
  root.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => { shopView.slot = b.dataset.slot; shopView.confirm = null; rerender(); }));
  root.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => { shopView.kind = b.dataset.kind; shopView.confirm = null; rerender(); }));
  root.querySelectorAll('[data-style]').forEach((b) => b.addEventListener('click', () => { const [kind, id] = b.dataset.style.split('|'); actions.setStyle(kind, id || null); }));
  root.querySelectorAll('[data-buy-cos]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.buyCos;
    if (shopView.confirm !== id) { shopView.confirm = id; rerender(); return; }
    shopView.confirm = null;
    await actions.buyCosmetic(id);
  }));
  root.querySelectorAll('[data-subclass]').forEach((b) => b.addEventListener('click', () => { const [cid, id] = b.dataset.subclass.split('|'); actions.chooseSubclass(cid, id); }));
  root.querySelector('[data-merchant]')?.addEventListener('click', async () => {
    if (shopView.confirm !== 'merchant') { shopView.confirm = 'merchant'; rerender(); return; }
    shopView.confirm = null;
    await actions.buyMerchant();
  });
  root.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.buy;
    if (shopView.confirm !== id) { shopView.confirm = id; rerender(); return; }
    shopView.confirm = null;
    await actions.buy(id);
  }));
}
