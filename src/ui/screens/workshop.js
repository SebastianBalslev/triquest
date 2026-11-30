// Fanen "Værksted" under Helt: cykler, komponenter, slid, service, mesterskab, lak, Strava-kobling og løbesko.
import { html, h, raw } from '../dom.js';
import { subnav, HERO_TABS, segmented, segValue, bindSegments } from './hero.js';
import { bikeSvg } from '../bikeSvg.js';
import { BIKE_PAINTS, MAX_COMPONENT_LEVEL, SHOE_SERVICE_COST, BOLT_EXCHANGE } from '../../config/bikes.js';
import { MATERIALS } from '../../config/materials.js';
import { upgradeCost, serviceCost, bikeLockReason, exchangeCost } from '../../game/workshop.js';
import { canAfford } from '../../game/materials.js';
import { fmtNumber } from '../../util/format.js';
import { gearIcon } from '../art/gearIcons.js';
import { uiIcon, coin } from '../art/uiIcons.js';

const view = { bike: null, confirm: null };

const matName = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));
export function costLabel(cost, have) {
  const parts = [];
  if (cost.gold) parts.push(h`<span class="${have && have.gold < cost.gold ? 'short' : ''}">${raw(coin(16))} ${fmtNumber(cost.gold)}</span>`);
  for (const [k, v] of Object.entries(cost.mats ?? {})) parts.push(h`<span class="${have && (have.materials[k] ?? 0) < v ? 'short' : ''}" title="${matName[k]?.name}">${raw(uiIcon(k, 16))} ${fmtNumber(v)}</span>`);
  return h`<span class="mat-cost">${parts}</span>`;
}

const pct = (v) => `${fmtNumber(Math.round(v * 1000) / 10)} %`;
/** Effekttekst for en komponent på et niveau. */
export function effectText(comp, v) {
  const e = comp.effect;
  const when = e.when?.minMinutes ? ` på ture over ${e.when.minMinutes} min` : '';
  if (e.kind === 'points') return v ? `+${pct(v)} point på cykelture${when}` : 'Ingen bonus endnu';
  if (e.kind === 'gold') return v ? `+${pct(v)} guld på cykelture` : 'Ingen bonus endnu';
  if (e.kind === 'material') return v ? `+${pct(v)} ${matName[e.material].name.toLowerCase()}` : 'Ingen bonus endnu';
  if (e.kind === 'energy') return v ? `+${fmtNumber(v)} energi efter cykelture${when}` : 'Ingen bonus endnu';
  if (e.kind === 'mastery') return v ? `+${pct(v)} cykel-mesterskab pr. km` : 'Ingen bonus endnu';
  return '';
}

function wearBar(wear, worn) {
  return h`<div class="bar wear ${worn ? 'worn' : wear > 0.75 ? 'warn' : ''}" role="meter" aria-label="Slid" aria-valuenow="${Math.round(wear * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.round(wear * 100)}%"></i></div>`;
}

export function renderWorkshop(game, ctx) {
  const w = game.workshop;
  const owned = w.bikes.filter((b) => b.owned);
  const cur = w.bikes.find((b) => b.bike.id === (view.bike ?? w.active)) ?? w.bikes.find((b) => b.active);
  if (!cur.owned && view.bike) view.bike = null;
  const have = { gold: ctx.gold, materials: game.materials.balance };
  const name = game.settings.playerName || '';
  const m = cur.mastery;
  const worn = cur.components.filter((c) => c.worn).length;
  const wornShoes = game.workshop.shoes.filter((x) => x.worn).length;
  const SECTIONS = [['cykel', 'Min cykel', worn || ''], ['cykler', 'Cykler og lak', ''], ['sko', 'Løbesko', wornShoes || '']];
  const sec = segValue('vaerksted', SECTIONS);
  const show = (id) => sec === id;
  return html`
    ${raw(subnav(HERO_TABS, 'vaerksted'))}
    ${raw(segmented('vaerksted', SECTIONS, 'Værksted'))}
    ${show('cykel') ? raw(html`<section class="panel bike-hero">
      <div class="chips" role="group" aria-label="Cykel">${owned.map((b) => h`<button class="chip" data-ws-bike="${b.bike.id}" aria-pressed="${b.bike.id === cur.bike.id}">${b.bike.icon} ${b.bike.name}${b.active ? ' ✓' : ''}</button>`)}</div>
      ${raw(bikeSvg(cur, { name, uid: 'hero' }))}
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
        <div><b>${cur.bike.icon} ${cur.bike.name}</b><div class="tiny muted">${cur.bike.text}</div></div>
        ${cur.active ? h`<span class="pill">✓ Aktiv</span>` : h`<button class="btn btn-sm btn-primary" data-ws-activate="${cur.bike.id}">Kør på den</button>`}
      </div>
      <div class="tiny muted" style="margin-top:8px">Mesterskab <b>${m.level}</b> · ${fmtNumber(Math.round(cur.km))} km på cyklen${m.max ? ' · maks' : h` · ${fmtNumber(m.current)}/${fmtNumber(m.needed)} XP til næste`}</div>
      <div class="bar xpbar" style="height:8px"><i style="width:${m.max ? 100 : (m.current / m.needed) * 100}%"></i></div>
      <p class="tiny muted" style="margin:6px 0 0">${cur.bike.indoor ? 'Indendørs ture tæller automatisk her. ' : ''}Kun ture efter spillets startdato tæller. Mesterskab ${3} giver navneplade på stellet, og nye lakker låses op undervejs.</p>
    </section>

    <section class="panel">
      <h2>Komponenter</h2>
      <ul class="comp-list">${cur.components.map((c) => {
        const next = c.level < MAX_COMPONENT_LEVEL ? upgradeCost(c.comp, c.level + 1) : null;
        const ok = next && canAfford(next, have).ok;
        const svc = c.comp.wearKm ? serviceCost(c.level) : null;
        const id = `${cur.bike.id}|${c.comp.id}`;
        return h`<li class="comp-item">
          <div class="comp-top"><span class="comp-icon" aria-hidden="true">${c.comp.icon}</span>
            <div style="flex:1;min-width:0"><b>${c.comp.name}</b> <span class="lvl-pips" aria-label="Niveau ${c.level} af ${MAX_COMPONENT_LEVEL}">${Array.from({ length: MAX_COMPONENT_LEVEL }, (_, i) => h`<i class="${i < c.level ? 'on' : ''}"></i>`)}</span>
              <div class="tiny muted">${effectText(c.comp, c.value)}${c.worn ? ' – slidt, halv effekt' : ''}</div></div></div>
          ${c.comp.wearKm ? h`<div class="tiny muted wear-row"><span>Slid ${fmtNumber(Math.round(c.km))}/${fmtNumber(c.comp.wearKm)} km</span>${wearBar(c.wear, c.worn)}</div>` : ''}
          <div class="comp-actions">
            ${next ? h`<button class="btn btn-sm ${view.confirm === 'u' + id ? 'btn-primary' : ''}" data-ws-upgrade="${id}" ${ok ? '' : 'disabled'}>${view.confirm === 'u' + id ? 'Bekræft' : `Opgradér til ${c.level + 1}`}</button> ${costLabel(next, have)}` : h`<span class="pill">Maks-niveau</span>`}
            ${svc && c.km > 0 ? h`<span style="flex-basis:100%"></span><button class="btn btn-sm ${c.worn ? 'btn-primary' : ''}" data-ws-service="${id}" ${canAfford(svc, have).ok ? '' : 'disabled'}>🛠️ Service</button> ${costLabel(svc, have)}` : ''}
          </div>
        </li>`;
      })}</ul>
      <p class="tiny muted" style="margin:8px 0 0">Komponenter giver mest guld, materialer, energi og mesterskab. Rene pointbonusser deler loftet med dit udstyr. Opgraderinger og service virker fra din næste tur.</p>
    </section>
    <section class="panel">
      <h2>Veksl guld til bolte</h2>
      <p class="tiny muted" style="margin-top:-4px">Mangler du bolte, kan du købe dem for ${BOLT_EXCHANGE.goldPerBolt} guld stykket. Det er en dårlig kurs – bolte fra cykel-km er billigere. Du har ${fmtNumber(game.materials.balance.bolte ?? 0)} bolte.</p>
      <div class="comp-actions">${BOLT_EXCHANGE.steps.map((n) => h`<button class="btn btn-sm" data-ws-exchange="${n}" ${ctx.gold >= exchangeCost(n) ? '' : 'disabled'}>+${n} bolte</button> ${costLabel({ gold: exchangeCost(n) }, have)}`)}</div>
    </section>`) : ''}
    ${show('cykler') ? raw(html`

    <section class="panel">
      <h2>Lak til ${cur.bike.name}</h2>
      <div class="chips">${BIKE_PAINTS.map((p) => {
        const locked = m.level < p.level;
        return h`<button class="chip" data-ws-paint="${cur.bike.id}|${p.id}" aria-pressed="${cur.paint === p.id}" ${locked ? 'disabled' : ''} title="${locked ? `Kræver mesterskab ${p.level}` : p.name}">${p.value && !p.value.startsWith('url') ? h`<span class="swatch" style="background:${p.value}"></span>` : ''}${p.name}${locked ? ` 🔒${p.level}` : ''}</button>`;
      })}</div>
    </section>

    <section class="panel">
      <h2>Cykler</h2>
      <div class="shop-grid">${w.bikes.map((b) => {
        const lock = b.owned ? null : bikeLockReason(b.bike, { level: ctx.level, bikes: w.bikes, areas: ctx.areas, areaNames: ctx.areaNames });
        return h`<article class="shop-item ${lock ? 'locked' : ''}">
          ${raw(bikeSvg(b, { small: true, uid: `s-${b.bike.id}` }))}
          <b>${b.bike.name}</b><p class="tiny muted" style="margin:4px 0 8px">${b.bike.text}</p>
          ${b.owned ? h`<span class="pill" style="margin-top:auto">✓ Din · mesterskab ${b.mastery.level}</span>`
            : lock ? h`<span class="pill" style="margin-top:auto">🔒 ${lock}</span>`
            : h`<button class="btn btn-sm ${view.confirm === 'b' + b.bike.id ? 'btn-primary' : ''}" style="margin-top:auto" data-ws-buy="${b.bike.id}" ${ctx.gold >= b.bike.price ? '' : 'disabled'}>${view.confirm === 'b' + b.bike.id ? `Bekræft (${fmtNumber(b.bike.price)})` : `🪙 ${fmtNumber(b.bike.price)}`}</button>`}
        </article>`;
      })}</div>
    </section>

    ${w.strava.length ? h`<section class="panel">
      <h2>Dine cykler fra Strava</h2>
      <p class="tiny muted" style="margin-top:-4px">Kobl en rigtig cykel fra Strava til en cykel i værkstedet, så km tælles pr. fysisk cykel. Koblingen gælder alle ture med den cykel.</p>
      <ul class="history-list">${w.strava.map((s) => h`<li><span style="flex:1">Strava-udstyr <b>${s.gearId}</b><br><span class="tiny muted">${fmtNumber(Math.round(s.km))} km efter startdatoen</span></span>
        <select data-ws-link="${s.gearId}" aria-label="Kobl ${s.gearId}"><option value="">Ingen kobling</option>${owned.map((b) => h`<option value="${b.bike.id}" ${s.bike === b.bike.id ? raw('selected') : ''}>${b.bike.name}</option>`)}</select></li>`)}</ul>
    </section>` : ''}`) : ''}

    ${show('sko') ? raw(html`<section class="panel">
      <h2>Løbesko</h2>
      ${game.workshop.shoes.length ? h`<ul class="comp-list">${game.workshop.shoes.map((s) => h`<li class="comp-item">
        <div class="comp-top"><span class="comp-icon">${raw(gearIcon(s.gear, { size: 32 }))}</span><div style="flex:1"><b>${s.gear.name}</b>${s.equipped ? h` <span class="pill">På</span>` : ''}<div class="tiny muted">${s.worn ? 'Slidt – halv bonus, indtil de får nye såler' : s.gear.text}</div></div></div>
        <div class="tiny muted wear-row"><span>Slid ${fmtNumber(Math.round(s.km))}/${fmtNumber(s.gear.wearKm)} km</span>${wearBar(s.wear, s.worn)}</div>
        ${s.km > 0 ? h`<div class="comp-actions"><button class="btn btn-sm ${s.worn ? 'btn-primary' : ''}" data-ws-shoe="${s.uid}" ${canAfford(SHOE_SERVICE_COST, have).ok ? '' : 'disabled'}>🛠️ Nye såler</button> ${costLabel(SHOE_SERVICE_COST, have)}</div>` : ''}
      </li>`)}</ul>` : h`<p class="small muted">Løbesko fra butikken slides efter ca. 700 km. Du har ingen endnu.</p>`}
    </section>`) : ''}`;
}

export function bindWorkshop(root, actions, rerender) {
  bindSegments(root, rerender);
  const confirmThen = (key, fn) => { if (view.confirm !== key) { view.confirm = key; rerender(); return; } view.confirm = null; fn(); };
  root.querySelectorAll('[data-ws-bike]').forEach((b) => b.addEventListener('click', () => { view.bike = b.dataset.wsBike; view.confirm = null; rerender(); }));
  root.querySelectorAll('[data-ws-activate]').forEach((b) => b.addEventListener('click', () => actions.setActiveBike(b.dataset.wsActivate)));
  root.querySelectorAll('[data-ws-upgrade]').forEach((b) => b.addEventListener('click', () => confirmThen('u' + b.dataset.wsUpgrade, () => { const [bike, comp] = b.dataset.wsUpgrade.split('|'); actions.upgradeComponent(bike, comp); })));
  root.querySelectorAll('[data-ws-service]').forEach((b) => b.addEventListener('click', () => { const [bike, comp] = b.dataset.wsService.split('|'); actions.serviceComponent(bike, comp); }));
  root.querySelectorAll('[data-ws-shoe]').forEach((b) => b.addEventListener('click', () => actions.serviceShoes(b.dataset.wsShoe)));
  root.querySelectorAll('[data-ws-paint]').forEach((b) => b.addEventListener('click', () => { const [bike, paint] = b.dataset.wsPaint.split('|'); actions.setPaint(bike, paint); }));
  root.querySelectorAll('[data-ws-buy]').forEach((b) => b.addEventListener('click', () => confirmThen('b' + b.dataset.wsBuy, () => { view.bike = b.dataset.wsBuy; actions.buyBike(b.dataset.wsBuy); })));
  root.querySelectorAll('[data-ws-exchange]').forEach((b) => b.addEventListener('click', () => actions.exchangeBolts(Number(b.dataset.wsExchange))));
  root.querySelectorAll('[data-ws-link]').forEach((s) => s.addEventListener('change', () => actions.linkStravaGear(s.dataset.wsLink, s.value || null)));
}
