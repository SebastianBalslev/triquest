import { html, h } from '../dom.js';
import { RACE_DISTANCES } from '../../config/distances.js';
import { zoneBounds } from '../../game/zones.js';
import { importers } from '../../data/importers/index.js';

const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function renderSettings(state) {
  const s = state.settings;
  const g = state.game;
  const sampleCount = state.activities.filter((a) => a.source === 'eksempel').length;
  return html`
    <h1>Indstillinger</h1>

    <section class="panel">
      <h2>📥 Importér træning</h2>
      <p class="small muted">Vælg en eller flere <b>.FIT-filer</b> (fra uret eller "Eksportér original" i Garmin Connect) eller en <b>CSV-eksport</b> fra Garmin Connect (Aktiviteter → "Eksportér CSV"). Både danske og engelske kolonnenavne virker. Dubletter fjernes automatisk.</p>
      <label class="dropzone" id="dropzone">
        <input type="file" id="file-input" multiple accept=".fit,.FIT,.csv,text/csv">
        <span style="font-size:2rem" aria-hidden="true">📂</span><br><b>Vælg filer</b> <span class="muted small">eller træk dem herind</span>
        <div class="tiny muted" style="margin-top:4px">${importers.map((i) => i.label).join(' · ')}</div>
      </label>
      <div id="import-result"></div>
      <div class="row" style="margin-top:12px">
        ${sampleCount ? h`<button class="btn" id="remove-sample">🧹 Fjern eksempeldata (${sampleCount})</button>` : h`<button class="btn" id="load-sample">🎲 Indlæs eksempeldata</button>`}
      </div>
      <p class="tiny muted" style="margin:10px 0 0">Direkte forbindelse til Garmin Connect kommer senere – det kræver godkendelse i Garmins udviklerprogram.</p>
    </section>

    <form class="panel" id="settings-form">
      <h2>🎯 Mål og puls</h2>
      <div class="field"><label for="s-distance">Måldistance</label>
        <select id="s-distance">${Object.values(RACE_DISTANCES).map((d) => h`<option value="${d.id}" ${d.id === s.raceDistance ? 'selected' : ''}>${d.name}</option>`)}</select></div>
      <div class="field"><label for="s-date">Løbsdato</label><input id="s-date" type="date" value="${s.raceDate ? iso(s.raceDate) : ''}" required></div>
      <div class="field"><label for="s-hr">Maks-puls</label><input id="s-hr" type="number" inputmode="numeric" min="120" max="230" value="${s.maxHr ?? ''}" placeholder="${g.maxHr} (fra dine data)">
        <span class="hint">${s.maxHr ? 'Du har selv indtastet maks-pulsen.' : `Lige nu bruges ${g.maxHr} – den højeste puls i dine data (eller 190).`}</span></div>
      <details style="margin-bottom:14px"><summary>Se dine pulszoner</summary>
        <table class="data"><thead><tr><th>Zone</th><th>Puls</th><th>Faktor</th></tr></thead>
        <tbody>${zoneBounds(g.maxHr).map((z) => h`<tr><td>${z.name}</td><td>${z.from}–${z.to}</td><td>×${String(z.factor).replace('.', ',')}</td></tr>`)}</tbody></table></details>
      <div class="field"><label for="s-name">Heltenavn</label><input id="s-name" type="text" maxlength="30" value="${s.playerName ?? ''}"></div>
      <button class="btn btn-primary btn-block" type="submit">Gem</button>
    </form>

    <section class="panel">
      <h2>💾 Backup</h2>
      <p class="small muted">Alle data ligger kun i denne browser. Tag en backup som JSON, så du kan flytte dem til en anden enhed.</p>
      <div class="row">
        <button class="btn" id="export">⬇️ Eksportér JSON</button>
        <label class="btn" for="restore-input">⬆️ Gendan backup</label>
        <input type="file" id="restore-input" accept=".json,application/json" class="sr-only">
      </div>
    </section>

    <section class="panel">
      <h2>⚠️ Nulstil</h2>
      <p class="small muted">Sletter alle aktiviteter og indstillinger på denne enhed. Det kan ikke fortrydes.</p>
      <button class="btn btn-danger" id="reset">Nulstil alt</button>
      <div id="reset-confirm" class="row" hidden style="margin-top:10px">
        <span class="small">Er du sikker? Alt slettes.</span>
        <button class="btn btn-danger" id="reset-yes">Ja, slet alt</button>
        <button class="btn" id="reset-no">Fortryd</button>
      </div>
    </section>

    <p class="tiny muted" style="text-align:center">TriQuest v0.1 · ${state.activities.length} aktiviteter gemt lokalt</p>`;
}

export function bindSettings(root, actions) {
  const input = root.querySelector('#file-input');
  const zone = root.querySelector('#dropzone');
  input.addEventListener('change', () => input.files.length && actions.importFiles([...input.files]));
  ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('drag'); }));
  zone.addEventListener('drop', (e) => e.dataTransfer.files.length && actions.importFiles([...e.dataTransfer.files]));
  root.querySelector('#load-sample')?.addEventListener('click', actions.loadSample);
  root.querySelector('#remove-sample')?.addEventListener('click', actions.removeSample);
  root.querySelector('#settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const [y, m, d] = root.querySelector('#s-date').value.split('-').map(Number);
    actions.save({
      raceDistance: root.querySelector('#s-distance').value,
      raceDate: new Date(y, m - 1, d, 8).getTime(),
      maxHr: Number(root.querySelector('#s-hr').value) || null,
      playerName: root.querySelector('#s-name').value.trim(),
    });
  });
  root.querySelector('#export').addEventListener('click', actions.exportJson);
  root.querySelector('#restore-input').addEventListener('change', (e) => e.target.files[0] && actions.restore(e.target.files[0]));
  const confirmBox = root.querySelector('#reset-confirm');
  root.querySelector('#reset').addEventListener('click', () => { confirmBox.hidden = false; });
  root.querySelector('#reset-no').addEventListener('click', () => { confirmBox.hidden = true; });
  root.querySelector('#reset-yes').addEventListener('click', actions.reset);
}
