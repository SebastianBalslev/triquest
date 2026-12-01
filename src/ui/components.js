// Genbrugelige UI-stykker: aktivitetskort, energibar, klasse og sæson.
import { html, h, raw } from './dom.js';
import { SPORTS } from '../config/distances.js';
import { fmtDuration, fmtDistance, fmtNumber, fmtRecord, recordGain } from '../util/format.js';
import { fmtDate, fmtTime } from '../util/date.js';
import { rarityName } from '../game/cards.js';
import { ZONES } from '../config/game.js';
import { SEASONS } from '../config/seasons.js';
import { ACWR_STATUS } from '../config/load.js';
import { materialById } from '../config/materials.js';
import { trialMarkSection } from './screens/trials.js';

const sportName = (a) => {
  if (a.sport === 'swim') return a.subSport === 'openwater' ? 'Åbent vand' : 'Bassin';
  if (a.sport === 'bike') return { indoor: 'Indendørs cykling', mtb: 'Mountainbike' }[a.subSport] ?? 'Cykling';
  if (a.sport === 'run') return { trail: 'Trailløb', treadmill: 'Løbebånd' }[a.subSport] ?? 'Løb';
  return 'Anden træning';
};

export function activityTitle(a) {
  return a.name || sportName(a);
}

function statCells(a, card) {
  const cells = [
    ['Tid', fmtDuration(a.duration)],
    ['Distance', a.distance ? fmtDistance(a.distance, a.sport) : '–'],
    ['Puls', a.avgHr ? `${a.avgHr}${a.maxHr ? '/' + a.maxHr : ''}` : '–'],
  ];
  if (a.sport === 'swim' && a.waterTemp != null && a.subSport === 'openwater') cells.push(['Vand', `${fmtNumber(a.waterTemp, 1)} °C`]);
  else if (a.ascent) cells.push(['Højdemeter', `${fmtNumber(a.ascent)} m`]);
  cells.push(['Zone', card.zone ? `Z${card.zone}` : 'uden puls']);
  if (cells.length < 6 && a.sport !== 'swim' && a.distance && a.duration) {
    cells.push(a.sport === 'bike'
      ? ['Fart', `${fmtNumber((a.distance / 1000) / (a.duration / 3600), 1)} km/t`]
      : ['Tempo', paceStr(a.duration / (a.distance / 1000)) + '/km']);
  } else if (cells.length < 6 && a.sport === 'swim' && a.distance) {
    cells.push(['Tempo', paceStr(a.duration / (a.distance / 100)) + '/100m']);
  }
  if (cells.length < 6) cells.push(['Sæson', SEASONS.find((x) => x.id === card.season)?.name ?? '–']);
  if (cells.length < 6) cells.push(['Kilde', a.source]);
  return cells.slice(0, 6);
}

const paceStr = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

export function activityCard(card) {
  if (card.type === 'combo') return comboCard(card);
  const a = card.activity;
  const sport = SPORTS[a.sport];
  return html`<button class="tq-card s-${a.sport} ${card.archived ? 'archived' : ''}" data-rarity="${card.rarity}" data-card="${card.id}" aria-label="${card.archived ? 'Arkivkort' : `${rarityName(card.rarity)} kort`}: ${activityTitle(a)}, ${card.points} point">
    <div class="tq-card-inner">
      <div class="tq-card-top">
        <div class="sport-badge" aria-hidden="true">${sport.icon}</div>
        <div class="tq-card-title"><b>${activityTitle(a)}</b><span>${fmtDate(a.start, true)} · ${fmtTime(a.start)}</span></div>
        <div class="tq-points">${card.archived ? h`<b class="arch-pts">🗄️</b><span>arkiv</span>` : h`<b>${card.points}</b><span>point</span>`}</div>
      </div>
      <dl class="tq-stats">${statCells(a, card).map(([k, v]) => h`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      <div class="tq-foot">
        <span class="rarity-label">${card.archived ? 'Arkivkort' : rarityName(card.rarity)}</span>
        ${card.newRecords?.length ? h`<span class="bonus record">🏆 Ny rekord!</span>` : ''}
        ${card.isBrick ? h`<span class="bonus">🔗 Brick</span>` : ''}
        ${card.newCells ? h`<span class="bonus explore">🧭 ${card.newCells} nye felter</span>` : ''}
        ${card.bonuses.map((b) => h`<span class="bonus">+${Math.round(b.pct * 100)} % ${b.label}</span>`)}
        ${card.energyFactor < 1 ? h`<span class="bonus neg">${card.energyLabel} ×${fmtNumber(card.energyFactor, 2)}</span>` : ''}
      </div>
    </div>
  </button>`;
}

/** Kompakt samlekort til kortsamlingen. Hele kortet vises ved tryk. */
const fmtClockShort = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

export function miniCard(card) {
  const isCombo = card.type === 'combo';
  const a = isCombo ? card.brick.bike : card.activity;
  const sport = isCombo ? 'combo' : a.sport;
  const icon = isCombo ? '🔗' : SPORTS[a.sport].icon;
  const title = isCombo ? 'Combo: Brick' : activityTitle(a);
  let main;
  let sub;
  let extra = '';
  if (isCombo) {
    main = `${fmtDistance(card.brick.bike.distance, 'bike')} + ${fmtDistance(card.brick.run.distance, 'run')}`;
    sub = `${card.brick.gapMin} min skift`;
  } else {
    main = a.distance ? fmtDistance(a.distance, a.sport) : fmtDuration(a.duration);
    sub = [a.distance ? fmtDuration(a.duration) : null, card.zone ? `Z${card.zone}` : null].filter(Boolean).join(' · ');
    const sp = a.distance && a.duration ? a.distance / a.duration : null;
    const pace = !sp || a.sport === 'other' ? null : a.sport === 'bike' ? `${fmtNumber(sp * 3.6, 1)} km/t` : a.sport === 'swim' ? `${fmtClockShort(100 / sp)}/100m` : `${fmtClockShort(1000 / sp)}/km`;
    extra = [pace, a.avgHr ? `♥ ${a.avgHr}` : null, a.ascent ? `↑ ${fmtNumber(a.ascent)} m` : null].filter(Boolean).join(' · ');
  }
  const extras = isCombo ? 0 : card.bonuses.length + (card.isBrick ? 1 : 0);
  return html`<button class="tq-card tq-mini s-${sport} ${card.archived ? 'archived' : ''}" data-rarity="${card.rarity}" data-card="${card.id}" aria-label="${card.archived ? 'Arkivkort' : `${rarityName(card.rarity)} kort`}: ${title}${card.archived ? '' : `, ${card.points} point`}">
    <div class="tq-card-inner">
      <div class="mini-top">
        <div class="sport-badge" aria-hidden="true">${icon}</div>
        <div class="mini-points">${card.archived ? h`<b class="arch-pts">🗄️</b><span>arkiv</span>` : h`<b>${card.points}</b><span>point</span>`}</div>
      </div>
      ${!isCombo && card.newRecords?.length ? h`<span class="mini-record" title="Ny rekord">🏆 Ny rekord!</span>` : ''}
      <b class="mini-title">${title}</b>
      <span class="mini-date">${fmtDate(a.start)}</span>
      <div class="mini-main">${main}</div>
      <div class="mini-sub">${sub || ' '}</div>
      ${extra ? h`<div class="mini-sub mini-extra">${extra}</div>` : ''}
      <div class="mini-foot">
        <span class="rarity-label">${card.archived ? 'Arkiv' : rarityName(card.rarity)}</span>
        ${extras && !card.archived ? h`<span class="mini-bonus" title="${extras} bonusser">+${extras}</span>` : ''}
        ${!isCombo && card.energyFactor < 1 ? h`<span class="mini-bonus neg" title="${card.energyLabel}">${card.energyLabel === 'Træt' ? '🥱' : '🪫'}</span>` : ''}
      </div>
    </div>
  </button>`;
}

function comboCard(card) {
  const { bike, run, gapMin } = card.brick;
  return html`<button class="tq-card s-combo ${card.archived ? 'archived' : ''}" data-rarity="${card.rarity}" data-card="${card.id}" aria-label="${card.archived ? 'Arkiveret combo-kort' : `Combo-kort: brick, ${card.points} point`}">
    <div class="tq-card-inner">
      <div class="tq-card-top">
        <div class="sport-badge" aria-hidden="true">🔗</div>
        <div class="tq-card-title"><b>Combo: Brick</b><span>${fmtDate(bike.start, true)} · ${gapMin} min skift</span></div>
        <div class="tq-points"><b>${card.points}</b><span>point</span></div>
      </div>
      <div class="combo-split">
        <div>🚴 ${fmtDistance(bike.distance, 'bike')}<br><span class="muted small">${fmtDuration(bike.duration)}</span></div>
        <div class="plus" aria-hidden="true">→</div>
        <div>🏃 ${fmtDistance(run.distance, 'run')}<br><span class="muted small">${fmtDuration(run.duration)}</span></div>
      </div>
      <div class="tq-foot"><span class="rarity-label">${rarityName(card.rarity)}</span><span class="bonus">Combo-bonus</span></div>
    </div>
  </button>`;
}

/** Detaljevisning med pointberegningen forklaret. */
export function cardDetail(card, game) {
  if (card.type === 'combo') {
    return html`<h2>🔗 Combo: Brick</h2>
      <p class="muted">Cykeltur efterfulgt af løb ${card.brick.gapMin} min senere. Combo-kortet giver 30 % af de to korts point (mindst 40).</p>
      <div class="card-grid">${raw(activityCard(game.cards.find((c) => c.id === card.brick.bike.id)))}${raw(activityCard(game.cards.find((c) => c.id === card.brick.run.id)))}</div>`;
  }
  const a = card.activity;
  const zone = ZONES.find((z) => z.zone === card.zone);
  return html`<h2>${SPORTS[a.sport].icon} ${activityTitle(a)}</h2>
    <p class="muted small">${fmtDate(a.start, true)} kl. ${fmtTime(a.start)} · kilde: ${a.source}${a.rawType ? ' · ' + a.rawType : ''}</p>
    ${raw(activityCard(card))}
    ${card.archived ? h`<div class="archive-note">🗄️ <b>Arkivkort.</b> Turen ligger før din startdato${game.prehistory?.gameStart ? ` (${fmtDate(game.prehistory.gameStart)})` : ''} og giver derfor ingen point, guld, boss-skade, badges eller udforskning. Den bruges stadig til dine zoner, din klasse, skaderisiko, statistik, egenskaber og rekorder. Den ville have givet ${card.wouldPoints} point.</div>` : ''}
    <div id="act-detail"></div>
    ${card.newRecords?.length ? h`<div class="record-box"><b>🏆 Ny rekord!</b>
      <ul>${card.newRecords.map((r) => h`<li>${r.def.label}: <b>${fmtRecord(r)}</b>${r.previous ? h` <span class="muted">(før ${fmtRecord({ ...r, value: r.previous.value })}, ${fmtNumber(recordGain(r) * 100, 1)} % bedre)</span>` : ''}${r.precise ? '' : h` <span class="muted">≈ groft skøn</span>`}</li>`)}</ul></div>` : ''}
    ${raw(trialMarkSection(card, game))}
    <h3 style="margin-top:16px">Sådan blev pointene regnet ud</h3>
    <table class="breakdown">
      <tr><td>Varighed</td><td>${fmtNumber(a.duration / 60, 0)} min</td></tr>
      <tr><td>${card.method === 'puls' ? `Pulszone (${zone?.name}, gns. ${a.avgHr} af maks ${game.maxHr})` : `Ingen puls – faktor for ${SPORTS[a.sport].name.toLowerCase()}`}</td><td>× ${fmtNumber(card.raw / (a.duration / 60 || 1), 1)}</td></tr>
      <tr><td>Råpoint</td><td>${fmtNumber(card.raw, 0)}</td></tr>
      <tr><td>Normaliseret efter dit 4-ugers gennemsnit</td><td>${card.base}</td></tr>
      ${card.bonuses.map((b) => h`<tr><td>Bonus: ${b.label}</td><td>+${Math.round(b.pct * 100)} %</td></tr>`)}
      ${card.energyFactor < 1 ? h`<tr><td>Energi: ${card.energyLabel}</td><td>× ${fmtNumber(card.energyFactor, 2)}</td></tr>` : ''}
      ${card.explorePoints ? h`<tr><td>Udforskning: ${card.newCells} nye felter</td><td>+${card.explorePoints}</td></tr>` : ''}
      <tr class="total"><td>I alt</td><td>${card.archived ? `0 point (arkiv – ville give ${card.wouldPoints})` : `${card.points} point`}</td></tr>
      ${card.restedXp ? h`<tr><td>Udhvilet XP (efter en pause – kun XP, ikke guld)</td><td>+${card.restedXp} XP</td></tr>` : ''}
    </table>
    <p class="small muted">En træning på dit eget gennemsnit giver 100 point. Over gennemsnittet aftager udbyttet, så stabil træning og sund fremgang belønnes mere end rå mængde.</p>`;
}

export function energyWidget(game, { compact = false } = {}) {
  const e = Math.round(game.energy.value);
  const lvl = game.energy.level;
  const icon = lvl.factor === 1 ? '⚡' : lvl.factor > 0.7 ? '🥱' : '🪫';
  const last14 = game.energy.days.slice(-14);
  const typeName = { rest: 'Hvile', easy: 'Let', moderate: 'Moderat', hard: 'Hård' };
  return html`<div class="energy">
    <div class="energy-top"><b>${icon} Energi</b><span class="num"><b>${e}</b>/100 · ${lvl.label}${lvl.factor < 1 ? ` (point ×${fmtNumber(lvl.factor, 2)})` : ''}</span></div>
    <div class="bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${e}" aria-label="Energi"><i style="width:${e}%;--full:${e ? (10000 / e) : 100}%"></i></div>
    ${compact ? '' : h`
      <div class="energy-cells" aria-label="De sidste 14 dage">${last14.map((d) => h`<i data-type="${d.type}" title="${d.key}: ${typeName[d.type]} (energi ${Math.round(d.end)})"></i>`)}</div>
      <div class="legend"><span><i style="background:var(--good)"></i>Let</span><span><i style="background:var(--warn)"></i>Moderat</span><span><i style="background:var(--bad)"></i>Hård</span><span><i style="background:var(--surface-3);outline:1px dashed var(--text-3)"></i>Hvile</span></div>
      <p class="small muted" style="margin:4px 0 0">${game.energy.hardStreak >= 2 ? `⚠️ ${game.energy.hardStreak} hårde dage i træk – en hviledag fylder baren op igen.` : 'Hviledage fylder energien op. 3+ hårde dage i træk tømmer den, og så giver træningen færre point.'}</p>`}
  </div>`;
}

export function emptyState(icon, title, text, action = '') {
  return html`<div class="empty"><span class="big" aria-hidden="true">${icon}</span><h2>${title}</h2><p>${text}</p>${raw(action)}</div>`;
}

/** Venlig besked til funktioner, der kræver dataserier. */
export function needsStreams(text = 'Denne statistik bygger på data sekund for sekund fra FIT-filer.') {
  return html`<div class="needs-streams"><b>📈 Kræver FIT-import</b><p class="small muted">${text} Importér FIT-filer, eller forbind Garmin Connect eller Strava.</p></div>`;
}

/** Note om aktiviteter uden dataserier (fx fra CSV), der skal importeres igen som FIT. */
export function streamNotice(activities) {
  const missing = activities.filter((a) => !a.summary && a.source !== 'eksempel');
  if (!missing.length) return '';
  const fromApi = missing.filter((a) => (a.garminId != null || a.stravaId != null) && a.streamStatus !== 'none').length;
  const rest = missing.length - fromApi;
  return html`<div class="stream-notice small">
    ${rest ? h`<p>ℹ️ <b>${rest} ${rest === 1 ? 'aktivitet' : 'aktiviteter'}</b> har ingen dataserie (fx fra CSV). Importér dem igen som FIT-filer for at få rekorder, pulsdrift, kalender med belastning og udforskning med. Dubletter flettes automatisk.</p>` : ''}
    ${fromApi ? h`<p>⏳ Henter dataserier for ${fromApi} ${fromApi === 1 ? 'aktivitet' : 'aktiviteter'} fra Garmin/Strava lidt ad gangen.</p>` : ''}
  </div>`;
}

/** Skaderisiko (akut/kronisk-ratio) som lille indikator. */
export function loadIndicator(load, { compact = false, title = true } = {}) {
  const c = load.current;
  const st = ACWR_STATUS[c.status];
  return html`<div class="load-ind" style="--st:${st.color}">
    <div class="load-top">
      ${title ? h`<b>🩺 Skaderisiko</b>` : ''}
      <span class="load-pill"><span aria-hidden="true">${st.icon}</span> ${c.ratio != null ? fmtNumber(c.ratio, 2) : '–'} · ${st.label}</span>
    </div>
    <p class="small" style="margin:6px 0 0">${c.text} ${compact ? '' : st.hint}</p>
    ${compact ? h`<p class="tiny muted" style="margin:4px 0 0">${st.hint}</p>` : ''}
  </div>`;
}

const MILESTONE_TEXT = (r) => (r.kind === 'gold' ? `${r.amount} guld` : r.kind === 'materials' ? Object.entries(r.mats).map(([k, v]) => `${v} ${(materialById(k)?.name ?? k).toLowerCase()}`).join(', ') : r.tier === 'rare' ? 'en jernkiste' : 'en lille kiste');
export const milestoneText = MILESTONE_TEXT;

/** XP-baren med markeringer for delbelønningerne (25/50/75 %). */
export function xpBar(game) {
  const p = game.points;
  const pct = (p.current / p.needed) * 100;
  const marks = game.milestones?.current ?? [];
  return html`<div class="xpbar-wrap">
    <div class="bar xpbar" role="meter" aria-label="Fremgang mod næste niveau" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
    ${marks.map((m) => h`<span class="xp-mark ${m.reached ? 'reached' : ''}" style="left:${m.frac * 100}%" title="${Math.round(m.frac * 100)} %: ${MILESTONE_TEXT(m.reward)}${m.reached ? ' (fået)' : ''}"><i></i></span>`)}
  </div>
  ${marks.length ? h`<div class="xp-marks-legend tiny muted">${marks.map((m) => h`<span class="${m.reached ? 'got' : ''}">${Math.round(m.frac * 100)} %: ${MILESTONE_TEXT(m.reward)}${m.reached ? ' ✓' : ''}</span>`)}</div>` : ''}`;
}
