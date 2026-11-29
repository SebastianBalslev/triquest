// Prøvelser (under Eventyr).
import { html, h, raw } from '../dom.js';
import { TRIALS, TESTS } from '../../config/trials.js';
import { hrZoneTable, powerZoneTable, swimZoneTable, testResult } from '../../game/trials.js';
import { fmtNumber, fmtClock } from '../../util/format.js';
import { fmtDate, isoWeek, DAY, WEEK } from '../../util/date.js';
import { activityTitle } from '../components.js';

/** Resultatet med enhed. */
export function fmtTrial(r) {
  if (!r) return '–';
  if (r.metric === 'time') return fmtClock(r.value);
  if (r.metric === 'meters') return `${fmtNumber(r.value)} m`;
  if (r.metric === 'css') return `${fmtClock(r.derived.cssPace)} /100 m`;
  if (r.metric === 'ftp') return `${fmtNumber(r.value)} W`;
  return `${fmtNumber(r.value, 1)} km/t`;
}

/** Hvad testen gav af nøgletal (tærskelpuls, CSS, FTP). */
function derivedText(r) {
  const d = r.derived;
  const parts = [];
  if (d.ftp) parts.push(`FTP ${d.ftp} W`);
  if (d.cssPace) parts.push(`CSS ${fmtClock(d.cssPace)}/100 m (400 m ${fmtClock(d.t400)}, 200 m ${fmtClock(d.t200)})`);
  if (d.lthr) parts.push(`tærskelpuls ${d.lthr}`);
  return parts.join(' · ');
}

function zoneCompare(r, game) {
  const prevOf = (key) => {
    const earlier = game.trials.results.filter((x) => x.start < r.start && x.test.sport === r.test.sport && x.derived[key]);
    return earlier.at(-1)?.derived[key] ?? null;
  };
  const tables = [];
  if (r.derived.lthr) {
    const before = hrZoneTable({ maxHr: game.maxHr, lthr: prevOf('lthr') });
    const after = hrZoneTable({ maxHr: game.maxHr, lthr: r.derived.lthr });
    tables.push(h`<table class="data zone-cmp"><thead><tr><th>Pulszone</th><th>Før</th><th>Efter</th></tr></thead><tbody>${after.map((z, i) => h`<tr><td>Z${z.zone}</td><td>${before[i].from}–${before[i].to ?? ''}</td><td><b>${z.from}–${z.to ?? ''}</b></td></tr>`)}</tbody></table>`);
  }
  if (r.derived.ftp) {
    const prev = prevOf('ftp');
    const after = powerZoneTable(r.derived.ftp);
    const before = prev ? powerZoneTable(prev) : null;
    tables.push(h`<table class="data zone-cmp"><thead><tr><th>Wattzone</th><th>Før</th><th>Efter</th></tr></thead><tbody>${after.map((z, i) => h`<tr><td>Z${z.zone} ${z.name}</td><td>${before ? `${before[i].fromW}–${before[i].toW ?? ''}` : '–'}</td><td><b>${z.fromW}–${z.toW ?? ''}</b></td></tr>`)}</tbody></table>`);
  }
  if (r.derived.cssPace) {
    const prev = prevOf('cssPace');
    const after = swimZoneTable(r.derived.cssPace);
    const before = prev ? swimZoneTable(prev) : null;
    tables.push(h`<table class="data zone-cmp"><thead><tr><th>Svømmezone</th><th>Før</th><th>Efter</th></tr></thead><tbody>${after.map((z, i) => h`<tr><td>Z${z.zone} ${z.name}</td><td>${before ? `${fmtClock(before[i].fromPace)}–${fmtClock(before[i].toPace)}` : '–'}</td><td><b>${fmtClock(z.fromPace)}–${fmtClock(z.toPace)}</b></td></tr>`)}</tbody></table>`);
  }
  if (!tables.length) return '';
  return h`<details class="zone-details"><summary>Zoner før/efter</summary>${tables}<p class="tiny muted">De nye zoner gælder for ture efter testen. Tidligere kort ændres ikke.</p></details>`;
}

export function trialRow(r, game, { compact = false } = {}) {
  const a = game.activities.find((x) => x.id === r.activityId);
  return h`<li class="trial-row">
    <span class="trial-icon" aria-hidden="true">${r.test.icon}</span>
    <div class="trial-main">
      <div class="trial-top"><b>${r.test.name}</b><span class="trial-val">${fmtTrial(r)}</span></div>
      <div class="tiny muted">${fmtDate(r.start)}${a ? ` · ${activityTitle(a)}` : ''}${r.inTrialWeek ? ' · prøvelsesuge' : ''}</div>
      <div class="small">${r.gain != null ? h`<span class="${r.gain >= 0 ? 'gain-up' : 'gain-down'}">${r.gain >= 0 ? '▲' : '▼'} ${fmtNumber(Math.abs(r.gain) * 100, 1)} %</span> · ` : h`<span class="muted">Første måling · </span>`}+${r.levels} ${game.attributes.find((x) => x.id === r.test.attribute)?.name ?? ''}</div>
      ${compact ? '' : h`<div class="tiny muted">${derivedText(r)}</div>${zoneCompare(r, game)}`}
    </div>
  </li>`;
}

export function renderTrials(game) {
  const t = game.trials;
  const now = game.now;
  const results = [...t.results].reverse();
  const daysTo = t.nextWeek != null ? Math.max(0, Math.ceil((t.nextWeek - now) / DAY)) : null;
  const daysLeft = t.isTrialWeek ? Math.max(0, Math.ceil((t.nextWeek + WEEK - now) / DAY)) : null;
  return html`
    <section class="panel trial-status ${t.isTrialWeek ? 'active' : ''}">
      ${t.isTrialWeek
        ? h`<h1>⚔️ Det er prøvelsesuge!</h1><p>Vis hvad du kan: gennemfør en eller flere tests i denne uge. ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dage'} tilbage.</p>`
        : h`<h1>Prøvelser</h1><p>${t.nextWeek != null ? h`Næste prøvelsesuge er <b>uge ${isoWeek(t.nextWeek).week}</b> (fra ${fmtDate(t.nextWeek, true)}) – om ${daysTo} ${daysTo === 1 ? 'dag' : 'dage'}.` : 'Vælg en løbsdato for at få prøvelsesuger.'}</p>`}
      <p class="small muted" style="margin:0">Hver ${TRIALS.intervalWeeks}. uge måler du formen. Hver prøvelse giver ${TRIALS.points} XP, guld og niveauer i din figurs egenskaber og opdaterer dine zoner. Du kan også markere en hvilken som helst tur som test fra kortet.</p>
    </section>

    ${t.suggestions.length ? h`<section class="panel">
      <h2>🔎 Forslag fra ugens træning</h2>
      <ul class="trial-list">${t.suggestions.map((s) => {
        const a = game.activities.find((x) => x.id === s.activityId);
        const test = TESTS.find((x) => x.id === s.testId);
        return h`<li class="trial-row"><span class="trial-icon" aria-hidden="true">${test.icon}</span><div class="trial-main">
          <div class="trial-top"><b>${test.name}</b><span class="trial-val">${fmtTrial(s.result)}</span></div>
          <div class="tiny muted">${fmtDate(s.start, true)} · ${activityTitle(a)}</div>
          <button class="btn btn-sm btn-primary" style="margin-top:6px" data-mark-trial="${s.activityId}|${s.testId}">Markér som prøvelse</button></div></li>`;
      })}</ul>
    </section>` : ''}

    <section class="panel">
      <h2>Testene</h2>
      <ul class="trial-list">${TESTS.map((test) => {
        const last = [...t.results].reverse().find((r) => r.testId === test.id);
        return h`<li class="trial-row"><span class="trial-icon" aria-hidden="true">${test.icon}</span><div class="trial-main">
          <div class="trial-top"><b>${test.name}</b><span class="trial-val">${last ? fmtTrial(last) : '–'}</span></div>
          <div class="small muted">${test.text}</div></div></li>`;
      })}</ul>
    </section>

    <section class="panel">
      <h2>Historik</h2>
      ${results.length ? h`<ul class="trial-list">${results.map((r) => trialRow(r, game))}</ul>`
        : h`<p class="small muted">Ingen prøvelser endnu. Gennemfør en test i prøvelsesugen, eller åbn et kort og vælg "Markér som prøvelse".</p>`}
    </section>`;
}

/** Sektion i kortets detaljer: markér/fjern som prøvelse. */
export function trialMarkSection(card, game) {
  if (card.type !== 'activity') return '';
  const a = card.activity;
  const mark = (game.player.trials ?? []).find((m) => m.activityId === a.id);
  const options = TESTS.filter((test) => testResult(test, a));
  if (!mark && !options.length) return '';
  const res = mark ? game.trials.results.find((r) => r.activityId === a.id) : null;
  return html`<div class="trial-mark">
    <b>⚔️ Prøvelse</b>
    ${mark ? h`<p class="small" style="margin:4px 0 8px">Markeret som <b>${TESTS.find((x) => x.id === mark.testId)?.name}</b>${res ? h`: ${fmtTrial(res)}` : ''}.</p>
      <button class="btn btn-sm" data-unmark-trial="${a.id}">Fjern markering</button>`
      : h`<p class="small muted" style="margin:4px 0 8px">Var turen en test? Så giver den XP og nye zoner fremover.</p>
      <div class="row">${options.map((test) => h`<button class="btn btn-sm" data-mark-trial="${a.id}|${test.id}">${test.icon} ${test.name}: ${fmtTrial(testResult(test, a))}</button>`)}</div>`}
  </div>`;
}
