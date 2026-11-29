// Første gang: intro i 3 trin.
import { html, h } from '../dom.js';
import { AVATARS, AVATAR_COLORS, INTRO_MENTOR } from '../../config/intro.js';
import { MENTOR } from '../../config/story.js';
import { RACE_DISTANCES } from '../../config/distances.js';

const st = { step: 1, name: '', avatar: AVATARS[0], color: AVATAR_COLORS[0], distance: 'olympic', date: null, maxHr: '' };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function mentor(lines) {
  return h`<div class="mentor intro-mentor"><span class="mentor-face" aria-hidden="true">${MENTOR.icon}</span>
    <div class="mentor-bubble"><b>${MENTOR.name}</b>${lines.map((l) => h`<p>${l}</p>`)}</div></div>`;
}

function steps() {
  return h`<div class="intro-steps" aria-label="Trin ${st.step} af 3">${[1, 2, 3].map((n) => h`<span class="${n === st.step ? 'on' : n < st.step ? 'done' : ''}">${n}</span>`)}</div>`;
}

export function renderIntro() {
  if (!st.date) { const d = new Date(); d.setMonth(d.getMonth() + 6); st.date = iso(d); }
  let body;
  if (st.step === 1) {
    body = h`${mentor([INTRO_MENTOR[0]])}
      <section class="panel"><h2>Hvem er du?</h2>
        <div class="field"><label for="in-name">Dit heltenavn</label><input id="in-name" type="text" maxlength="30" placeholder="fx Jernhesten" value="${st.name}" autocomplete="off"></div>
        <div class="field"><span class="label">Vælg avatar</span>
          <div class="avatar-pick" role="group" aria-label="Avatar">${AVATARS.map((a) => h`<button type="button" class="avatar-opt" data-avatar="${a}" aria-pressed="${st.avatar === a}">${a}</button>`)}</div></div>
        <div class="field"><span class="label">Farve på dragten</span>
          <div class="avatar-pick" role="group" aria-label="Farve">${AVATAR_COLORS.map((c) => h`<button type="button" class="color-opt" data-color="${c}" aria-pressed="${st.color === c}" style="--c:${c}" aria-label="Farve ${c}"></button>`)}</div></div>
        <div class="intro-preview" style="--c:${st.color}"><span>${st.avatar}</span><b>${st.name || 'Din helt'}</b></div>
      </section>`;
  } else if (st.step === 2) {
    body = h`${mentor(['Hvad er dit mål? Spillet bygger en rejse med sæsoner og etaper frem mod løbsdagen.'])}
      <section class="panel"><h2>Dit mål</h2>
        <div class="field"><span class="label">Måldistance</span>
          <div class="choice-grid" role="group" aria-label="Måldistance">
            ${[['sprint', '750 m · 20 km · 5 km'], ['olympic', '1,5 km · 40 km · 10 km'], ['half', '1,9 km · 90 km · 21,1 km'], ['full', '3,8 km · 180 km · 42,2 km']]
              .map(([id, d]) => h`<button type="button" class="choice" data-distance="${id}" aria-pressed="${st.distance === id}"><b>${RACE_DISTANCES[id].name}</b><small>${d}</small></button>`)}
          </div></div>
        <div class="field"><label for="in-date">Løbsdato</label><input id="in-date" type="date" min="${iso(new Date(Date.now() + 86400000))}" value="${st.date}"></div>
        <div class="field"><label for="in-hr">Maks-puls (valgfri)</label><input id="in-hr" type="number" inputmode="numeric" min="120" max="230" placeholder="fx 188" value="${st.maxHr}">
          <span class="hint">Bruges til pulszonerne. Tom = den højeste puls i dine data.</span></div>
        <p id="in-error" class="small" hidden style="color:#fca5a5"></p>
      </section>`;
  } else {
    body = h`${mentor(INTRO_MENTOR.slice(1))}
      <section class="panel"><h2>Hent din træning</h2>
        <p class="small muted">Importér FIT-filer eller en CSV fra Garmin Connect – eller forbind Garmin Connect eller Strava under Indstillinger, så hentes træningen automatisk.</p>
        <button class="btn btn-primary btn-block" type="button" id="in-import">📥 Importér eller forbind</button>
        <button class="btn btn-block" type="button" id="in-sample" style="margin-top:8px">🎲 Prøv med eksempeldata</button>
        <button class="btn btn-block" type="button" id="in-later" style="margin-top:8px">Start uden træning</button>
      </section>`;
  }
  return html`<div class="onboard intro">
    <div class="onboard-hero"><h1>⚔️ TriQuest</h1>${steps()}</div>
    ${body}
    <div class="row intro-nav">
      ${st.step > 1 ? h`<button class="btn" type="button" id="in-back">← Tilbage</button>` : h`<span></span>`}
      <span class="spacer"></span>
      ${st.step < 3 ? h`<button class="btn btn-primary" type="button" id="in-next">Næste →</button>` : ''}
    </div>
  </div>`;
}

/** actions: finish(settings, then) hvor then er 'import' | 'sample' | 'none' */
export function bindIntro(root, actions, rerender) {
  const save = () => {
    const n = root.querySelector('#in-name'); if (n) st.name = n.value.trim();
    const d = root.querySelector('#in-date'); if (d) st.date = d.value;
    const hr = root.querySelector('#in-hr'); if (hr) st.maxHr = hr.value;
  };
  root.querySelectorAll('[data-avatar]').forEach((b) => b.addEventListener('click', () => { save(); st.avatar = b.dataset.avatar; rerender(); }));
  root.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => { save(); st.color = b.dataset.color; rerender(); }));
  root.querySelectorAll('[data-distance]').forEach((b) => b.addEventListener('click', () => { save(); st.distance = b.dataset.distance; rerender(); }));
  root.querySelector('#in-name')?.addEventListener('input', (e) => { st.name = e.target.value; const p = root.querySelector('.intro-preview b'); if (p) p.textContent = st.name || 'Din helt'; });
  root.querySelector('#in-back')?.addEventListener('click', () => { save(); st.step--; rerender(); });
  root.querySelector('#in-next')?.addEventListener('click', () => {
    save();
    if (st.step === 2) {
      const [y, m, d] = (st.date || '').split('-').map(Number);
      const t = y ? new Date(y, m - 1, d, 8).getTime() : NaN;
      if (!Number.isFinite(t) || t <= Date.now()) {
        const el = root.querySelector('#in-error'); el.textContent = 'Vælg en løbsdato i fremtiden.'; el.hidden = false; return;
      }
    }
    st.step++; rerender();
  });
  const finish = (then) => {
    const [y, m, d] = st.date.split('-').map(Number);
    actions.finishIntro({
      playerName: st.name, avatar: st.avatar, avatarColor: st.color, raceDistance: st.distance,
      raceDate: new Date(y, m - 1, d, 8).getTime(), maxHr: Number(st.maxHr) || null, introDone: true,
    }, then);
  };
  root.querySelector('#in-import')?.addEventListener('click', () => finish('import'));
  root.querySelector('#in-sample')?.addEventListener('click', () => finish('sample'));
  root.querySelector('#in-later')?.addEventListener('click', () => finish('none'));
}
