// Løbsdag (finale), Hall of Fame og Ny sæson+.
import { html, h, raw } from '../dom.js';
import { RACE_DISTANCES } from '../../config/distances.js';
import { fmtClock, fmtNumber } from '../../util/format.js';
import { fmtDate } from '../../util/date.js';
import { countUp, wait } from '../fx.js';

const GRADE_TEXT = { S: 'Legendarisk!', A: 'Fremragende', B: 'Godt kæmpet', C: 'Gennemført' };

function prognosisTable(p) {
  return h`<table class="data"><tbody>
    <tr><td>🏊 Svøm <span class="tiny muted">(${p.basis.swim})</span></td><td>${fmtClock(p.swim)}</td></tr>
    <tr><td>🔄 Skift</td><td>${fmtClock(p.transitions)}</td></tr>
    <tr><td>🚴 Cykel <span class="tiny muted">(${p.basis.bike})</span></td><td>${fmtClock(p.bike)}</td></tr>
    <tr><td>🏃 Løb <span class="tiny muted">(${p.basis.run})</span></td><td>${fmtClock(p.run)}</td></tr>
    <tr><td><b>Prognose i alt</b></td><td><b>${fmtClock(p.total)}</b></td></tr>
  </tbody></table>`;
}

export function renderFinale(game) {
  const f = game.finale;
  return html`<section class="panel finale">
    <div class="finale-hero"><span class="finale-flag" aria-hidden="true">🏁</span>
      <div><div class="rv-kicker">${f.raceDay ? 'Det er i dag' : 'Løbet er overstået'}</div><h1 style="margin:0">${game.race.name} – løbsdag!</h1>
      <p class="small muted" style="margin:2px 0 0">${fmtDate(game.raceDate, true)}</p></div></div>
    <p class="small">Fortæl, hvordan det gik. Spillet sammenligner din tid med prognosen og giver karakter for både løbet og forberedelsen.</p>
    <h3>Spillets prognose</h3>
    ${prognosisTable(f.prognosis)}
    <form id="race-form" style="margin-top:14px">
      <div class="field"><label for="race-total">Din sluttid</label><input id="race-total" inputmode="numeric" placeholder="fx 5:24:10" autocomplete="off" required></div>
      <details style="margin-bottom:12px"><summary>Deltider (valgfrit)</summary>
        <div class="grid2" style="margin-top:8px">
          ${[['swim', 'Svøm'], ['t1', 'Skift 1'], ['bike', 'Cykel'], ['t2', 'Skift 2'], ['run', 'Løb']].map(([k, l]) => h`<div class="field"><label for="race-${k}">${l}</label><input id="race-${k}" inputmode="numeric" placeholder="t:mm:ss" autocomplete="off"></div>`)}
        </div>
      </details>
      <p id="race-error" class="small" hidden style="color:#fca5a5"></p>
      <button class="btn btn-primary btn-block" type="submit">🏆 Afslut løbet</button>
    </form>
    <button class="btn btn-block" id="race-skip" type="button" style="margin-top:8px">Jeg stillede ikke op – start en ny sæson</button>
  </section>`;
}

export function renderNewSeason(game, { skipped = false } = {}) {
  const last = game.finale.done;
  const def = new Date(game.now); def.setMonth(def.getMonth() + 6);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return html`<section class="panel new-season">
    <h2>✦ Ny sæson+</h2>
    ${last ? h`<p class="small">Du gennemførte ${RACE_DISTANCES[last.distance]?.name ?? ''} på <b>${fmtClock(last.finish)}</b> – karakter <b class="grade grade-${last.grade}">${last.grade}</b>. Klar til næste eventyr?</p>` : skipped ? h`<p class="small">Ingen løb denne gang. Vælg et nyt mål.</p>` : ''}
    <p class="small muted">Du beholder dit niveau, din kosmetik og dine titler og får en prestige-stjerne ✦. Bosserne får +10 % HP pr. stjerne.</p>
    <form id="season-form">
      <div class="field"><label for="ns-distance">Næste mål</label><select id="ns-distance">${Object.values(RACE_DISTANCES).map((d) => h`<option value="${d.id}" ${d.id === game.settings.raceDistance ? 'selected' : ''}>${d.name}</option>`)}</select></div>
      <div class="field"><label for="ns-date">Løbsdato</label><input id="ns-date" type="date" required min="${iso(new Date(game.now + 86400000))}" value="${iso(def)}"></div>
      <button class="btn btn-primary btn-block" type="submit">Start Ny sæson+ ✦${game.prestige + 1}</button>
    </form>
  </section>`;
}

export function renderHallOfFame(game) {
  if (!game.races.length) return '';
  return html`<section class="panel">
    <h2>🏛️ Hall of Fame</h2>
    <ul class="history-list">${[...game.races].reverse().map((r) => h`<li>
      <b class="grade grade-${r.grade}">${r.grade}</b>
      <span style="flex:1"><b>${RACE_DISTANCES[r.distance]?.name ?? r.distance}</b> · ${fmtClock(r.finish)}<br><span class="tiny muted">${fmtDate(r.raceDate)} · prognose ${fmtClock(r.prognosis)} · forberedelse ${r.prepGrade}${r.prestige ? ` · ✦${r.prestige}` : ''}</span></span>
    </li>`)}</ul>
  </section>`;
}

export function bindFinale(root, actions) {
  root.querySelector('#race-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (id) => root.querySelector(`#race-${id}`)?.value ?? '';
    actions.finishRace({ total: val('total'), splits: { swim: val('swim'), t1: val('t1'), bike: val('bike'), t2: val('t2'), run: val('run') } });
  });
  root.querySelector('#race-skip')?.addEventListener('click', () => actions.skipRace());
  root.querySelector('#season-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const [y, m, d] = root.querySelector('#ns-date').value.split('-').map(Number);
    actions.newSeason({ raceDistance: root.querySelector('#ns-distance').value, raceDate: new Date(y, m - 1, d, 8).getTime() });
  });
}

/** Stor afslutningssekvens: tid mod prognose, karakter for løb og forberedelse. */
export function playFinale(race, hooks = {}) {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'reveal finale-reveal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    const diff = race.finish - race.prognosis;
    root.innerHTML = html`<div class="rv-stage">
      <div class="rv-kicker">Målstregen</div>
      <div class="rv-big pop">🏁</div>
      <div class="rv-title finale-time"><span data-time>0:00:00</span></div>
      <div class="rv-sub">Prognose ${fmtClock(race.prognosis)} · ${diff <= 0 ? `${fmtClock(-diff)} hurtigere` : `${fmtClock(diff)} langsommere`}</div>
      <div class="finale-grades" hidden>
        <div class="grade-box"><span>Løbet</span><b class="grade grade-${race.grade} pop">${race.grade}</b><em>${GRADE_TEXT[race.grade]}</em></div>
        <div class="grade-box"><span>Forberedelsen</span><b class="grade grade-${race.prepGrade} pop">${race.prepGrade}</b><em>${fmtNumber(race.prepScore)}/100</em></div>
      </div>
      <div class="particles" hidden aria-hidden="true">${Array.from({ length: 18 }, (_, i) => h`<i style="--i:${i}"></i>`)}</div>
    </div><button class="btn btn-primary rv-next" type="button" hidden>Til Hall of Fame</button>`;
    document.body.appendChild(root);
    (async () => {
      await countUp(root.querySelector('[data-time]'), 0, race.finish, { ms: 1800, format: (n) => fmtClock(n) });
      await wait(300);
      root.querySelector('.finale-grades').hidden = false;
      root.querySelector('.particles').hidden = false;
      hooks.onEffect?.('levelUp');
      hooks.onEffect?.('fanfare');
      const btn = root.querySelector('.rv-next');
      btn.hidden = false; btn.focus();
      btn.addEventListener('click', () => { root.remove(); resolve(); });
    })();
  });
}

