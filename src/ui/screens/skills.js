// Fanen "Færdigheder" under Helt: færdighedstræet og mesterskab pr. sportsgren.
import { html, h, raw } from '../dom.js';
import { subnav, HERO_TABS, segmented, segValue, bindSegments } from './hero.js';
import { uiIcon } from '../art/uiIcons.js';
import { SKILLS, SKILL_BRANCHES } from '../../config/skills.js';
import { SPORTS } from '../../config/distances.js';
import { skillLockReason, skillCost } from '../../game/skills.js';
import { EXCLUSIVE_TIERS, SKILL_COST } from '../../config/skills.js';
import { fmtNumber } from '../../util/format.js';
import { GEAR } from '../../config/gear.js';

/** Milepæle: hvad låser hvert mesterskabsniveau op (udstyr og færdigheder med krav). */
export function milestones(sport) {
  const out = [];
  for (const g of GEAR) if (g.unlock?.mastery?.[sport]) out.push({ level: g.unlock.mastery[sport], icon: '', label: `Udstyr: ${g.name}` });
  for (const s of SKILLS) if (s.unlock?.mastery?.[sport]) out.push({ level: s.unlock.mastery[sport], icon: s.icon, label: `Færdighed: ${s.name}` });
  return out.sort((a, b) => a.level - b.level);
}

const view = { confirm: null };

export function masteryPanel(game) {
  return html`<section class="panel">
    <h2>Mesterskab</h2>
    <p class="tiny muted" style="margin-top:-4px">Hver sportsgren har sin egen XP: pointene fra dens kort efter startdatoen. Milepæle låser færdigheder, udstyr og cykler op.</p>
    ${['swim', 'bike', 'run'].map((sp) => {
      const m = game.mastery[sp];
      return h`<div class="attr"><div class="attr-top"><span><b>${SPORTS[sp].short}</b></span><span class="num">Niveau <b>${m.level}</b></span></div>
        <div class="bar" style="height:8px"><i style="width:${m.max ? 100 : (m.current / m.needed) * 100}%"></i></div>
        <div class="tiny muted">${m.max ? 'Maks-niveau' : `${fmtNumber(m.current)}/${fmtNumber(m.needed)} XP til niveau ${m.level + 1}`}</div>
        <details class="tiny"><summary class="muted">Milepæle</summary><ul class="milestones">${milestones(sp).map((x) => h`<li class="${m.level >= x.level ? 'done' : ''}"><b>Niv. ${x.level}</b><span>${x.icon} ${x.label}</span>${m.level >= x.level ? ' ✓' : ''}</li>`)}</ul></details></div>`;
    })}
  </section>`;
}

/** Undermenu: én gren ad gangen + mesterskab. Tallet er lærte færdigheder i grenen. */
const SECTIONS = (s) => [...SKILL_BRANCHES.map((b) => [b.id, b.name, SKILLS.filter((x) => x.branch === b.id && s.learned.has(x.id)).length || '']), ['mesterskab', 'Mesterskab', '']];

export function renderSkills(game, ctx) {
  const s = game.skills;
  const lockCtx = { level: s.points, mastery: game.mastery, skills: s.learned };
  const sec = segValue('evner', SECTIONS(s));
  return html`
    ${raw(subnav(HERO_TABS, 'faerdigheder'))}
    <section class="panel skill-head">
      <div><div class="tiny muted">Færdighedspoint</div><div class="gold-big ico-h">${raw(uiIcon('sparkle', 26))} ${s.free} <span class="small muted">ledige af ${s.points}</span></div></div>
      ${s.learned.size ? h`<button class="btn btn-sm ${view.confirm === 'respec' ? 'btn-primary' : ''}" data-respec ${ctx.gold >= s.respecPrice ? '' : 'disabled'}>${view.confirm === 'respec' ? `Bekræft (🪙 ${fmtNumber(s.respecPrice)})` : `Omfordel · 🪙 ${fmtNumber(s.respecPrice)}`}</button>` : ''}
    </section>
    ${raw(segmented('evner', SECTIONS(s), 'Færdigheder'))}
    <p class="tiny muted">Du får ét færdighedspoint pr. niveau. Trin 1 koster 1 point, trin 2 koster 2 og trin 3 koster 3. Trin 2 og 3 kræver en færdighed fra forrige trin i samme gren, og i trin 3 kan du kun have én af de to. Færdigheder virker på ture <b>efter</b>, du har lært dem, og pointbonusser deler loftet med udstyret. Omfordeling giver alle point tilbage og bliver dyrere hver gang.</p>
    ${SKILL_BRANCHES.filter((b) => b.id === sec).map((b) => h`<section class="panel">
      <h2>${b.name}</h2>
      <div class="skill-tiers">${[1, 2, 3].map((tier) => h`<div class="skill-tier"><div class="tiny muted">Trin ${tier} · ${SKILL_COST[tier]} ${SKILL_COST[tier] === 1 ? 'point' : 'point'}${EXCLUSIVE_TIERS.includes(tier) ? ' · vælg én af de to' : ''}</div><div class="skill-row">${SKILLS.filter((x) => x.branch === b.id && x.tier === tier).map((sk) => {
        const learned = s.learned.has(sk.id);
        const lock = learned ? null : skillLockReason(sk, lockCtx);
        const noPoints = lock === 'Ingen ledige færdighedspoint' || /^Koster \d/.test(lock ?? '');
        return h`<article class="skill ${learned ? 'learned' : lock && !noPoints ? 'locked' : ''}">
          <div class="skill-top"><span class="skill-icon" aria-hidden="true">${sk.icon}</span><b>${sk.name}</b></div>
          <p class="tiny" style="margin:4px 0 8px">${sk.text}</p>
          ${learned ? h`<span class="pill">✓ Lært</span>`
            : lock ? h`<span class="pill tiny">${noPoints ? `Koster ${skillCost(sk)} point` : `🔒 ${lock}`}</span>`
            : h`<button class="btn btn-sm btn-primary" data-learn="${sk.id}">Lær · ${skillCost(sk)} point</button>`}
        </article>`;
      })}</div></div>`)}</div>
    </section>`)}
    ${sec === 'mesterskab' ? raw(masteryPanel(game)) : ''}`;
}

export function bindSkills(root, actions, rerender) {
  bindSegments(root, rerender);
  root.querySelectorAll('[data-learn]').forEach((b) => b.addEventListener('click', () => actions.learnSkill(b.dataset.learn)));
  root.querySelector('[data-respec]')?.addEventListener('click', () => {
    if (view.confirm !== 'respec') { view.confirm = 'respec'; rerender(); return; }
    view.confirm = null;
    actions.respec();
  });
}
