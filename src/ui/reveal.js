// "Siden sidst": afspil hændelserne som en sekvens, man trykker sig igennem.
import { html, h, raw } from './dom.js';
import { miniCard, milestoneText } from './components.js';
import { heroFigure } from './art/heroFigure.js';
import { thenNowCard } from './thenNow.js';
import { townSvg } from './art/townSvg.js';
import { countUp, wait } from './fx.js';
import { rarityName } from '../game/cards.js';
import { levelFor } from '../config/game.js';
import { fmtNumber, fmtRecord, recordGain } from '../util/format.js';
import { fmtTrial } from './screens/trials.js';

let active = null;

function slide(ev, game) {
  switch (ev.type) {
    case 'card': {
      const c = ev.card;
      return html`<div class="rv-kicker">Nyt kort</div>
        <div class="flip ${c.rarity}" data-rarity="${c.rarity}"><div class="flip-inner">
          <div class="flip-back" aria-hidden="true"><span>⚔️</span><b>TriQuest</b></div>
          <div class="flip-front">${raw(miniCard(c))}</div>
        </div></div>
        <div class="rv-title rv-rarity" data-rarity="${c.rarity}">${rarityName(c.rarity)}</div>
        <div class="rv-sub">+<span data-count="${c.points}">0</span> point</div>`;
    }
    case 'startPack': {
      const p = ev.pack;
      return html`<div class="rv-big pop">🎒</div><div class="rv-kicker">Startpakke</div>
        <div class="rv-title">Velkommen, ${p.veteran ? 'veteran' : 'helt'}!</div>
        <div class="rv-sub">Vi fandt ${fmtNumber(p.activities)} tidligere træninger (${fmtNumber(p.months, 1)} måneders historik). De bruges til dine zoner, rekorder og statistik – men giver ikke point, fordi de ligger før din startdato.</div>
        <div class="rv-sum"><span>⭐ +${fmtNumber(p.xp)} start-XP</span>${p.veteran ? h`<span>🏷️ Titlen «Veteran»</span>` : ''}<span>🧰 Én kiste</span></div>`;
    }
    case 'moreCards':
      return html`<div class="rv-big">🃏</div><div class="rv-title">+${ev.count} kort mere</div><div class="rv-sub">${fmtNumber(ev.points)} point i alt</div>`;
    case 'record':
      return html`<div class="rv-big pop">🏆</div><div class="rv-kicker">Ny rekord</div><div class="rv-title">${ev.record.def.label}: ${fmtRecord(ev.record)}</div>
        ${ev.before != null ? h`<div class="rv-sub">før ${fmtRecord({ ...ev.record, value: ev.before })} · ${fmtNumber((recordGain({ ...ev.record, previous: { value: ev.before } }) ?? 0) * 100, 1)} % bedre</div>` : ''}`;
    case 'trial':
      return html`<div class="rv-big pop">${ev.trial.test.icon}</div><div class="rv-kicker">Prøvelse gennemført</div><div class="rv-title">${ev.trial.test.name}: ${fmtTrial(ev.trial)}</div>
        <div class="rv-sub">${ev.trial.gain != null ? `${ev.trial.gain >= 0 ? '▲' : '▼'} ${fmtNumber(Math.abs(ev.trial.gain) * 100, 1)} % · ` : ''}+${ev.trial.levels} niveauer</div>`;
    case 'bossHit':
    case 'bossDefeated': {
      const b = ev.boss;
      const fromPct = Math.max(0, 1 - ev.fromDamage / b.hp);
      const toPct = Math.max(0, 1 - b.damage / b.hp);
      return html`<div class="rv-kicker">${ev.type === 'bossDefeated' ? 'Boss besejret!' : 'Slag mod bossen'}</div>
        <div class="rv-boss" style="--boss:${b.boss.color}"><span class="rv-boss-icon">${ev.type === 'bossDefeated' ? '💀' : b.boss.icon}</span></div>
        <div class="rv-title">${b.boss.name}</div>
        ${b.boss.quote ? h`<div class="rv-quote">“${ev.type === 'bossDefeated' ? b.boss.quote.defeat : (toPct <= 0.5 && fromPct > 0.5 ? b.boss.quote.half : b.boss.quote.start)}”</div>` : ''}
        <div class="rv-hp"><div class="bar"><i style="width:${fromPct * 100}%" data-to="${toPct * 100}"></i></div>
          <div class="rv-sub">⚔️ ${fmtNumber(b.damage - ev.fromDamage)} skade · ${fmtNumber(Math.max(0, b.hp - b.damage))} HP tilbage</div></div>
        ${ev.type === 'bossDefeated' ? h`<div class="rv-sub">🏆 +${b.boss.reward} point</div>` : ''}`;
    }
    case 'contract':
      return html`<div class="rv-big pop">${ev.contract.contract.icon}</div><div class="rv-kicker">Kontrakt gennemført</div><div class="rv-title">${ev.contract.contract.name}</div>
        <div class="rv-sub">${ev.contract.contract.text}</div><div class="rv-sub">🪙 +${fmtNumber(ev.contract.contract.reward.gold)}${ev.contract.contract.reward.chest ? ' · 🎁 kiste' : ''}</div>`;
    case 'chest':
      return html`<div class="rv-big pop">${{ common: '📦', rare: '🧰', epic: '🎁' }[ev.chest.tier] ?? '🎁'}</div><div class="rv-kicker">Ny kiste</div><div class="rv-title">${ev.chest.label}</div><div class="rv-sub">Åbn den under Helt → Kister</div>`;
    case 'chapter':
      return html`<div class="rv-big pop">📖</div><div class="rv-kicker">Nyt kapitel</div><div class="rv-title">${ev.chapter.title}</div><div class="rv-quote">${ev.chapter.text}</div>`;
    case 'badge':
      return html`<div class="rv-kicker">Nyt badge</div><div class="badge-icon rv-badge pop" style="--b:${ev.badge.color}">${ev.badge.icon}</div><div class="rv-title">${ev.badge.name}</div><div class="rv-sub">${ev.badge.description}</div>`;
    case 'xp': {
      const lv = levelFor(ev.from);
      return html`<div class="rv-kicker">Erfaring</div><div class="rv-title">Niveau <span data-level>${lv.level}</span></div>
        <div class="bar rv-xp"><i style="width:${(lv.current / lv.needed) * 100}%"></i></div>
        <div class="rv-sub">+<span data-count="${ev.to - ev.from}">0</span> XP</div>`;
    }
    case 'levelUp':
      return html`<div class="rv-levelup pop"><span>Niveau op!</span><b>${ev.to}</b></div><div class="particles" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => h`<i style="--i:${i}"></i>`)}</div>`;
    case 'gold':
      return html`<div class="rv-big coin">🪙</div><div class="rv-kicker">Guld</div><div class="rv-title rv-gold"><span data-from="${ev.from}" data-to="${ev.to}">${fmtNumber(ev.from)}</span></div><div class="rv-sub">+${fmtNumber(ev.to - ev.from)} guld</div>`;
    case 'cells':
      return html`<div class="rv-big">🧭</div><div class="rv-kicker">Udforsket</div><div class="rv-title"><span data-from="${ev.from}" data-to="${ev.to}">${fmtNumber(ev.from)}</span> felter</div><div class="rv-sub">+${fmtNumber(ev.to - ev.from)} nye felter</div>`;
    case 'town':
      return html`<div class="rv-kicker">Træningsbyen vokser</div><div class="rv-title">${ev.upgrades.length === 1 && !ev.ornaments.length && !(ev.construction ?? []).length && !(ev.winter ?? []).length ? ev.upgrades[0].tier : ev.upgrades.length ? 'Nyt i byen' : (ev.winter ?? []).length && !(ev.construction ?? []).length ? 'Vinterpynt i byen' : 'Der bygges i byen'}</div>
        <div class="rv-town">${raw(townSvg(game.town, { grow: new Set([...ev.upgrades, ...ev.ornaments].map((u) => u.id)), interactive: false }))}</div>
        <ul class="rv-milestones">${ev.upgrades.map((u) => h`<li><span>${u.isNew ? 'Ny bygning: ' : ''}${u.name}</span><b>${u.tier} (trin ${u.to})</b></li>`)}${ev.ornaments.map((o) => h`<li><span>${o.name}</span><b>+${o.count} pynt</b></li>`)}${(ev.construction ?? []).map((c) => h`<li><span>Byggeplads: ${c.name}</span><b>${c.next} på vej</b></li>`)}${(ev.winter ?? []).map((w) => h`<li><span>Vinterpynt</span><b>${w}</b></li>`)}</ul>`;
    case 'townQuarter':
      return html`<div class="rv-kicker">Nyt kvarter</div><div class="rv-title">${ev.quarter.name}</div>
        <div class="rv-town">${raw(townSvg(game.town, { interactive: false }))}</div><div class="rv-sub">Byen udvider sig – nye bygninger kan låses op her.</div>`;
    case 'townParty':
      return html`<div class="rv-kicker">Byfest!</div><div class="rv-title">${fmtNumber(ev.n)} indbyggere</div>
        <div class="rv-party" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => h`<i style="--i:${i};--c:${['#facc15', '#f472b6', '#38bdf8', '#4ade80'][i % 4]}"></i>`)}</div>
        <div class="rv-sub">Din stabile træning har fået byen til at vokse. Byen giver dig en kiste – den ligger under Helt → Kister.</div>`;
    case 'thenNow':
      return html`<div class="rv-kicker">Dengang mod nu</div><div class="rv-title">${ev.item.race.name}</div><div class="rv-race">${raw(thenNowCard(ev.item))}</div>`;
    case 'appearance': {
      const fig = (st, cls) => heroFigure({ animate: false, outfit: st.outfit, scale: { upper: st.build, legs: st.build }, legendAura: st.aura, suit: game.style?.color && !game.style.color.startsWith('url') ? game.style.color : game.settings.avatarColor ?? '#3b4a7a', classId: game.class.id, label: st.name }).replace('class="hero-figure', `class="hero-figure ${cls}`);
      return html`<div class="rv-kicker">Forvandling!</div><div class="rv-title">${ev.to.name}</div>
        <div class="transform-pair"><div class="tf-before">${raw(fig(ev.from, 'tf-old'))}<span class="tiny muted">${ev.from.name}</span></div><span class="tf-arrow" aria-hidden="true">→</span><div class="tf-after">${raw(fig(ev.to, 'tf-new'))}<span class="tiny">${ev.to.name}</span></div></div>
        <div class="rv-sub">${ev.to.text}</div>`;
    }
    case 'milestones':
      return html`<div class="rv-big coin">🎯</div><div class="rv-kicker">Delbelønninger</div><div class="rv-title">${ev.items.length === 1 ? `${Math.round(ev.items[0].frac * 100)} % mod niveau ${ev.items[0].level + 1}` : `${ev.items.length} delmål på niveau-baren`}</div>
        <ul class="rv-milestones">${ev.items.slice(-8).map((m) => h`<li><span>${Math.round(m.frac * 100)} % mod niveau ${m.level + 1}</span><b>${milestoneText(m.reward)}</b></li>`)}</ul>
        ${ev.items.length > 8 ? h`<div class="rv-sub">… og ${ev.items.length - 8} mere</div>` : ''}${ev.items.some((m) => m.reward.kind === 'chest') ? h`<div class="rv-sub">Kisterne ligger klar under Helt → Kister.</div>` : ''}`;
    case 'rested':
      return html`<div class="rv-big">🛌</div><div class="rv-kicker">Udhvilet XP</div><div class="rv-title">+${fmtNumber(ev.xp)} XP</div><div class="rv-sub">Velkommen tilbage! Efter en pause gav dine første ture dobbelt XP.</div>`;
    case 'materials':
      return html`<div class="rv-big">🧰</div><div class="rv-kicker">Materialer</div><div class="rv-title">Nye materialer</div>
        <ul class="mat-gain">${ev.gains.map((g) => h`<li><span>${g.icon} ${g.name}</span><b class="num">+${fmtNumber(g.amount)}</b></li>`)}</ul>`;
    default:
      return '';
  }
}

/** Animér det aktuelle slide (kortflip, tællere, barer). */
async function animate(root, ev, hooks) {
  const flip = root.querySelector('.flip');
  if (flip) { await wait(250); flip.classList.add('flipped'); hooks.onEffect?.(ev.card.rarity === 'legendary' || ev.card.rarity === 'epic' ? 'rare' : 'flip', ev); }
  for (const el of root.querySelectorAll('[data-count]')) countUp(el, 0, Number(el.dataset.count));
  for (const el of root.querySelectorAll('[data-from]')) countUp(el, Number(el.dataset.from), Number(el.dataset.to), { ms: 1200 });
  const hp = root.querySelector('.rv-hp .bar > i');
  if (hp) {
    await wait(350);
    root.querySelector('.rv-boss')?.classList.add('shake');
    hooks.onEffect?.(ev.type === 'bossDefeated' ? 'defeat' : 'hit', ev);
    hp.style.width = `${hp.dataset.to}%`;
  }
  if (ev.type === 'xp') {
    const bar = root.querySelector('.rv-xp > i');
    const lvEl = root.querySelector('[data-level]');
    let cur = levelFor(ev.from);
    const target = levelFor(ev.to);
    await wait(200);
    while (cur.level < target.level) {
      bar.style.width = '100%';
      await wait(650);
      bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = '';
      cur = { level: cur.level + 1 };
      lvEl.textContent = cur.level;
    }
    bar.style.width = `${(target.current / target.needed) * 100}%`;
  }
  if (ev.type === 'levelUp') hooks.onEffect?.('levelUp', ev);
  if (ev.type === 'startPack' || ev.type === 'appearance' || ev.type === 'town' || ev.type === 'townQuarter' || ev.type === 'townParty') hooks.onEffect?.('fanfare', ev);
  if (ev.type === 'gold' || ev.type === 'milestones') hooks.onEffect?.('coin', ev);
  if (ev.type === 'record' || ev.type === 'badge' || ev.type === 'trial' || ev.type === 'contract') hooks.onEffect?.('fanfare', ev);
}

/**
 * Afspil hændelserne. hooks.onEffect(navn, ev) bruges til lyd/vibration. Returnerer et Promise, der løses, når sekvensen er set.
 */
export function playSequence(events, game, hooks = {}) {
  if (active) return active;
  active = new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'reveal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Siden sidst');
    document.body.appendChild(root);
    let i = 0;
    const done = () => { root.remove(); document.removeEventListener('keydown', onKey); active = null; resolve(); };
    const show = () => {
      if (i >= events.length) return done();
      const ev = events[i];
      root.innerHTML = html`<div class="rv-top"><span class="rv-progress">Siden sidst · ${i + 1}/${events.length}</span><button class="btn btn-sm rv-skip" type="button">Spring over</button></div>
        <div class="rv-stage" data-type="${ev.type}">${raw(slide(ev, game))}</div>
        <button class="btn btn-primary rv-next" type="button">${i === events.length - 1 ? 'Fortsæt' : 'Næste'}</button>
        <p class="rv-hint">Tryk for at fortsætte</p>`;
      root.querySelector('.rv-skip').addEventListener('click', (e) => { e.stopPropagation(); done(); });
      root.querySelector('.rv-next').focus();
      animate(root, ev, hooks);
    };
    const next = () => { i++; show(); };
    root.addEventListener('click', (e) => { if (!e.target.closest('.rv-skip')) next(); });
    const onKey = (e) => { if (e.key === 'Escape') done(); else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); } };
    document.addEventListener('keydown', onKey);
    show();
  });
  return active;
}

/** Kort resumé første gang (eller efter eksempeldata). */
export function playSummary(s, hooks = {}) {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'reveal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    const r = s.rarities;
    root.innerHTML = html`<div class="rv-stage">
      <div class="rv-kicker">Din rejse indtil nu</div>
      <div class="rv-big pop">⚔️</div>
      <div class="rv-title">${fmtNumber(s.cards)} kort samlet</div>
      <div class="rv-sum">
        <span class="rv-rarity" data-rarity="legendary">${r.legendary ?? 0} legendariske</span>
        <span class="rv-rarity" data-rarity="epic">${r.epic ?? 0} episke</span>
        <span class="rv-rarity" data-rarity="rare">${r.rare ?? 0} sjældne</span>
        <span class="rv-rarity" data-rarity="common">${r.common ?? 0} almindelige</span>
      </div>
      <div class="rv-sub">Niveau <b>${s.level}</b> · 🪙 <b>${fmtNumber(s.gold)}</b> guld · ${s.badges} badges · ${s.bosses} bosser besejret</div>
      <p class="rv-sub" style="margin-top:12px">Fremover viser vi her, hvad du har opnået siden sidst – nye kort, rekorder, bosser og niveauer.</p>
    </div><button class="btn btn-primary rv-next" type="button">Kom i gang</button>`;
    document.body.appendChild(root);
    hooks.onEffect?.('fanfare');
    root.querySelector('.rv-next').addEventListener('click', () => { root.remove(); resolve(); });
    root.querySelector('.rv-next').focus();
  });
}

export const sequenceActive = () => Boolean(active);
