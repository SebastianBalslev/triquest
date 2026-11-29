import { html, h } from '../dom.js';
import { RACE_DISTANCES } from '../../config/distances.js';
import { zoneBounds } from '../../game/zones.js';
import { importers } from '../../data/importers/index.js';
import { fmtDate, fmtTime } from '../../util/date.js';
import { EXPLORER } from '../../config/explorer.js';

function garminPanel(state) {
  const c = state.garmin;
  if (c?.apiKey && c?.connectedAt) {
    const n = state.activities.filter((a) => a.source === 'garmin').length;
    return h`<section class="panel garmin">
      <div class="panel-head"><h2><span class="garmin-mark" aria-hidden="true">◭</span> Garmin Connect</h2><span class="pill" style="background:var(--good);color:#052e16">Forbundet</span></div>
      <p class="small">TriQuest henter selv nye aktiviteter fra Garmin Connect, når du åbner appen (højst hvert 15. minut).</p>
      <p class="small muted">${n} aktiviteter fra Garmin · ${c.lastSyncAt ? `senest hentet ${fmtDate(c.lastSyncAt)} kl. ${fmtTime(c.lastSyncAt)}` : 'ikke hentet endnu'}${c.proxyUrl ? ' · via proxy' : ''}</p>
      <div class="row">
        <button class="btn btn-garmin" id="garmin-sync" ${state.syncing.garmin ? 'disabled' : ''}>${state.syncing.garmin ? '⏳ Henter …' : '🔄 Hent nu'}</button>
        <button class="btn" id="garmin-disconnect">Afbryd forbindelse</button>
      </div>
      <div id="garmin-disconnect-confirm" hidden style="margin-top:10px">
        <p class="small">Vil du beholde de aktiviteter, der allerede er hentet fra Garmin?</p>
        <div class="row">
          <button class="btn" id="garmin-keep">Afbryd og behold</button>
          <button class="btn btn-danger" id="garmin-remove">Afbryd og fjern ${n}</button>
        </div>
      </div>
      <p class="tiny muted" style="margin:10px 0 0">Tip: Du kan også slette nøglen i Garmin Connect, hvis du vil afbryde adgangen helt.</p>
    </section>`;
  }
  return h`<section class="panel garmin">
    <div class="panel-head"><h2><span class="garmin-mark" aria-hidden="true">◭</span> Garmin Connect</h2><span class="pill">Ikke forbundet</span></div>
    <p class="small">Hent dine træninger direkte fra Garmin Connect med en personlig API-nøgle. Så hentes nye aktiviteter automatisk, hver gang du åbner appen.</p>
    <details class="strava-steps">
      <summary>Sådan gør du (ca. 1 min.)</summary>
      <ol class="small">
        <li>Log ind på Garmin Connect i en browser, og åbn <a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noopener">siden med personlige API-nøgler</a>.</li>
        <li>Tryk <b>Create Key</b>, acceptér vilkårene, og vælg hvor længe nøglen skal gælde.</li>
        <li>Kopiér nøglen med det samme – den vises kun én gang – og indsæt den herunder.</li>
      </ol>
      <p class="tiny muted">Nøglen gemmes kun i denne browser på din enhed og kommer ikke med i backup. Den giver kun læseadgang til dine egne data. Brug det ikke på en delt computer.</p>
    </details>
    <form id="garmin-form">
      <div class="field"><label for="garmin-key">Personlig API-nøgle</label><input id="garmin-key" type="password" autocomplete="off" spellcheck="false" value="${c?.apiKey ?? ''}" placeholder="Indsæt nøglen fra Garmin Connect"></div>
      <details id="garmin-proxy-details" style="margin-bottom:14px" ${c?.proxyUrl ? 'open' : ''}><summary>Avanceret: proxy</summary>
        <div class="field" style="margin-top:8px"><label for="garmin-proxy">Proxy-URL (valgfri)</label><input id="garmin-proxy" type="url" autocomplete="off" value="${c?.proxyUrl ?? ''}" placeholder="https://triquest-garmin.dit-navn.workers.dev">
        <span class="hint">Nødvendig, fordi Garmin blokerer kald direkte fra browseren. Se vejledningen, der vises, hvis forbindelsen fejler, eller <a href="https://github.com/SebastianBalslev/triquest/tree/main/proxy" target="_blank" rel="noopener">proxy-mappen på GitHub</a>.</span></div>
      </details>
      <p id="garmin-error" class="small" hidden style="color:#fca5a5"></p>
      <div id="garmin-proxy-help" class="proxy-help" hidden>
        <h3>Garmin blokerer kald direkte fra browseren</h3>
        <p class="small">Det er en sikkerhedsregel hos Garmin (CORS), som en hjemmeside ikke selv kan komme uden om. Løsningen er en lille gratis proxy hos Cloudflare, som videresender kaldene. Det tager ca. 3 minutter én gang:</p>
        <ol class="small">
          <li>Tryk på knappen herunder, og log ind på Cloudflare (eller opret en gratis konto).</li>
          <li>Forbind GitHub, når du bliver spurgt, og tryk <b>Deploy</b>.</li>
          <li>Kopiér adressen på den færdige worker (fx <code>https://triquest-garmin.dit-navn.workers.dev</code>), indsæt den i <b>Proxy-URL</b> ovenfor, og tryk "Forbind med Garmin Connect".</li>
        </ol>
        <a class="btn btn-cloudflare btn-block" href="https://deploy.workers.cloudflare.com/?url=https://github.com/SebastianBalslev/triquest/tree/main/proxy" target="_blank" rel="noopener">☁️ Deploy proxy til Cloudflare</a>
        <p class="tiny muted" style="margin:8px 0 0">Virker knappen ikke, så følg den manuelle vejledning i <a href="https://github.com/SebastianBalslev/triquest/tree/main/proxy#manuelt-hvis-knappen-ikke-virker" target="_blank" rel="noopener">proxy-mappen på GitHub</a>. Proxyen gemmer intet, og kun TriQuest må bruge den.</p>
      </div>
      <button class="btn btn-garmin btn-block" type="submit">Forbind med Garmin Connect</button>
    </form>
  </section>`;
}

function stravaPanel(state) {
  const c = state.strava;
  if (c?.tokens) {
    const n = state.activities.filter((a) => a.source === 'strava').length;
    const who = c.athlete ? `${c.athlete.firstname ?? ''} ${c.athlete.lastname ?? ''}`.trim() : 'din konto';
    return h`<section class="panel strava">
      <div class="panel-head"><h2><span class="strava-mark" aria-hidden="true">▲</span> Strava</h2><span class="pill" style="background:var(--good);color:#052e16">Forbundet</span></div>
      <p class="small">Forbundet som <b>${who}</b>. TriQuest henter selv nye aktiviteter, når du åbner appen (højst hvert 15. minut).</p>
      <p class="small muted">${n} aktiviteter fra Strava · ${c.lastSyncAt ? `senest hentet ${fmtDate(c.lastSyncAt)} kl. ${fmtTime(c.lastSyncAt)}` : 'ikke hentet endnu'}</p>
      <div class="row">
        <button class="btn btn-strava" id="strava-sync" ${state.syncing.strava ? 'disabled' : ''}>${state.syncing.strava ? '⏳ Henter …' : '🔄 Hent nu'}</button>
        <button class="btn" id="strava-disconnect">Afbryd forbindelse</button>
      </div>
      <div id="strava-disconnect-confirm" hidden style="margin-top:10px">
        <p class="small">Vil du beholde de aktiviteter, der allerede er hentet fra Strava?</p>
        <div class="row">
          <button class="btn" id="strava-keep">Afbryd og behold</button>
          <button class="btn btn-danger" id="strava-remove">Afbryd og fjern ${n}</button>
        </div>
      </div>
    </section>`;
  }
  const host = location.hostname || 'localhost';
  return h`<section class="panel strava">
    <div class="panel-head"><h2><span class="strava-mark" aria-hidden="true">▲</span> Strava</h2><span class="pill">Ikke forbundet</span></div>
    <p class="small">Forbind din Strava-konto, så henter TriQuest selv dine træninger, hver gang du åbner appen. Garmin-uret kan synkronisere automatisk til Strava.</p>
    <details class="strava-steps">
      <summary>Sådan gør du (første gang, ca. 3 min.)</summary>
      <ol class="small">
        <li>Gå til <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener">strava.com/settings/api</a> og opret en API-app. Navn: fx "TriQuest", kategori: "Training", hjemmeside: denne sides adresse.</li>
        <li>Skriv <code>${host}</code> i feltet <b>Authorization Callback Domain</b>.</li>
        <li>Kopiér <b>Client ID</b> og <b>Client Secret</b> herind, og tryk "Forbind med Strava".</li>
      </ol>
      <p class="tiny muted">Hvorfor din egen app? Strava kræver en hemmelig nøgle, og en app uden server kan ikke skjule den for andre. Med din egen app gemmes nøglen kun i denne browser på din enhed og kommer ikke med i backup. Brug det ikke på en delt computer.</p>
    </details>
    <form id="strava-form">
      <div class="field"><label for="strava-id">Client ID</label><input id="strava-id" inputmode="numeric" autocomplete="off" value="${c?.clientId ?? ''}" placeholder="fx 123456"></div>
      <div class="field"><label for="strava-secret">Client Secret</label><input id="strava-secret" type="password" autocomplete="off" value="${c?.clientSecret ?? ''}" placeholder="40 tegn fra Strava"></div>
      <details style="margin-bottom:14px"><summary>Avanceret: token-proxy</summary>
        <div class="field" style="margin-top:8px"><label for="strava-proxy">Proxy-URL (valgfri)</label><input id="strava-proxy" type="url" autocomplete="off" value="${c?.proxyUrl ?? ''}" placeholder="https://din-proxy.example.workers.dev/token">
        <span class="hint">Hvis du har en server, der holder Client Secret, sendes login-koden dertil i stedet. Så kan Client Secret stå tomt.</span></div>
      </details>
      <button class="btn btn-strava btn-block" type="submit">Forbind med Strava</button>
    </form>
  </section>`;
}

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
    </section>

    ${garminPanel(state)}

    ${stravaPanel(state)}

    <form class="panel" id="settings-form">
      <h2>🎯 Mål og puls</h2>
      <div class="field"><label for="s-distance">Måldistance</label>
        <select id="s-distance">${Object.values(RACE_DISTANCES).map((d) => h`<option value="${d.id}" ${d.id === s.raceDistance ? 'selected' : ''}>${d.name}</option>`)}</select></div>
      <div class="field"><label for="s-date">Løbsdato</label><input id="s-date" type="date" value="${s.raceDate ? iso(s.raceDate) : ''}" required></div>
      <div class="field"><label for="s-hr">Maks-puls</label><input id="s-hr" type="number" inputmode="numeric" min="120" max="230" value="${s.maxHr ?? ''}" placeholder="${g.maxHr} (fra dine data)">
        <span class="hint">${s.maxHr ? 'Du har selv indtastet maks-pulsen.' : `Lige nu bruges ${g.maxHr} – den højeste puls i dine data (eller 190).`}</span></div>
      <div class="field"><label for="s-rest">Hvilepuls</label><input id="s-rest" type="number" inputmode="numeric" min="30" max="100" value="${s.restHr ?? ''}" placeholder="50">
        <span class="hint">Bruges til træningsbelastning (TRIMP) og skaderisiko. Mål den om morgenen, før du står op.</span></div>
      <details style="margin-bottom:14px"><summary>Se dine pulszoner</summary>
        <table class="data"><thead><tr><th>Zone</th><th>Puls</th><th>Faktor</th></tr></thead>
        <tbody>${zoneBounds(g.maxHr).map((z) => h`<tr><td>${z.name}</td><td>${z.from}–${z.to}</td><td>×${String(z.factor).replace('.', ',')}</td></tr>`)}</tbody></table></details>
      <div class="field"><label for="s-name">Heltenavn</label><input id="s-name" type="text" maxlength="30" value="${s.playerName ?? ''}"></div>
      <button class="btn btn-primary btn-block" type="submit">Gem</button>
    </form>

    <section class="panel">
      <h2>🎮 Spilfølelse</h2>
      <label class="switch-row"><span><b>Lyd</b><br><span class="tiny muted">Små lydeffekter ved nye kort, slag og niveau op.</span></span>
        <input type="checkbox" id="feel-sound" class="switch" ${s.sound ? 'checked' : ''}></label>
      <label class="switch-row"><span><b>Vibration</b><br><span class="tiny muted">Ved store øjeblikke (sjældne kort, besejrede bosser, niveau op).</span></span>
        <input type="checkbox" id="feel-vibrate" class="switch" ${s.vibrate !== false ? 'checked' : ''}></label>
      <button class="btn btn-sm" id="feel-test" type="button">🔊 Afprøv lyd</button>
    </section>

    <section class="panel">
      <h2>🔒 Privatzone</h2>
      <p class="small muted">Skjul felterne omkring fx dit hjem på Udforskerens kort. Felterne tæller stadig med. Din GPS og position forlader aldrig din enhed.</p>
      ${s.privacyZone ? h`<p class="small">Aktiv: radius <b>${s.privacyZone.radius} m</b>.</p>` : h`<p class="small">Ingen privatzone.</p>`}
      <div class="grid2">
        <div class="field"><label for="pz-lat">Breddegrad</label><input id="pz-lat" inputmode="decimal" autocomplete="off" value="${s.privacyZone ? String(s.privacyZone.lat).replace('.', ',') : ''}" placeholder="fx 56,15"></div>
        <div class="field"><label for="pz-lon">Længdegrad</label><input id="pz-lon" inputmode="decimal" autocomplete="off" value="${s.privacyZone ? String(s.privacyZone.lon).replace('.', ',') : ''}" placeholder="fx 10,20"></div>
      </div>
      <div class="field"><label for="pz-radius">Radius</label>
        <select id="pz-radius">${EXPLORER.privacyRadii.map((r) => h`<option value="${r}" ${(s.privacyZone?.radius ?? 500) === r ? 'selected' : ''}>${r.toLocaleString('da-DK')} m</option>`)}</select></div>
      <p id="pz-error" class="small" hidden style="color:#fca5a5"></p>
      <div class="row">
        <button class="btn" id="pz-here" type="button">📍 Brug min position</button>
        <button class="btn btn-primary" id="pz-save" type="button">Gem privatzone</button>
        ${s.privacyZone ? h`<button class="btn" id="pz-remove" type="button">Fjern</button>` : ''}
      </div>
    </section>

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
  root.querySelector('#garmin-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    actions.garminConnect({ apiKey: root.querySelector('#garmin-key').value.trim(), proxyUrl: root.querySelector('#garmin-proxy').value.trim() });
  });
  root.querySelector('#garmin-sync')?.addEventListener('click', () => actions.sync('garmin'));
  const gdisc = root.querySelector('#garmin-disconnect-confirm');
  root.querySelector('#garmin-disconnect')?.addEventListener('click', () => { gdisc.hidden = false; });
  root.querySelector('#garmin-keep')?.addEventListener('click', () => actions.disconnect('garmin', false));
  root.querySelector('#garmin-remove')?.addEventListener('click', () => actions.disconnect('garmin', true));
  root.querySelector('#strava-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    actions.stravaConnect({
      clientId: root.querySelector('#strava-id').value.trim(),
      clientSecret: root.querySelector('#strava-secret').value.trim(),
      proxyUrl: root.querySelector('#strava-proxy').value.trim(),
    });
  });
  root.querySelector('#strava-sync')?.addEventListener('click', () => actions.sync('strava'));
  const disc = root.querySelector('#strava-disconnect-confirm');
  root.querySelector('#strava-disconnect')?.addEventListener('click', () => { disc.hidden = false; });
  root.querySelector('#strava-keep')?.addEventListener('click', () => actions.disconnect('strava', false));
  root.querySelector('#strava-remove')?.addEventListener('click', () => actions.disconnect('strava', true));
  root.querySelector('#load-sample')?.addEventListener('click', actions.loadSample);
  root.querySelector('#remove-sample')?.addEventListener('click', actions.removeSample);
  root.querySelector('#settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const [y, m, d] = root.querySelector('#s-date').value.split('-').map(Number);
    actions.save({
      raceDistance: root.querySelector('#s-distance').value,
      raceDate: new Date(y, m - 1, d, 8).getTime(),
      maxHr: Number(root.querySelector('#s-hr').value) || null,
      restHr: Number(root.querySelector('#s-rest').value) || null,
      playerName: root.querySelector('#s-name').value.trim(),
    });
  });
  root.querySelector('#export').addEventListener('click', actions.exportJson);
  root.querySelector('#pz-remove')?.addEventListener('click', () => actions.setPrivacyZone(null));
  root.querySelector('#feel-sound')?.addEventListener('change', (e) => actions.setFeel({ sound: e.target.checked }));
  root.querySelector('#feel-vibrate')?.addEventListener('change', (e) => actions.setFeel({ vibrate: e.target.checked }));
  root.querySelector('#feel-test')?.addEventListener('click', () => actions.testSound());
  const pzErr = root.querySelector('#pz-error');
  const showErr = (msg) => { pzErr.textContent = msg; pzErr.hidden = !msg; };
  root.querySelector('#pz-here')?.addEventListener('click', () => {
    if (!navigator.geolocation) { showErr('Din browser kan ikke give din position. Skriv koordinaterne i stedet.'); return; }
    navigator.geolocation.getCurrentPosition((pos) => {
      root.querySelector('#pz-lat').value = String(Math.round(pos.coords.latitude * 1e5) / 1e5).replace('.', ',');
      root.querySelector('#pz-lon').value = String(Math.round(pos.coords.longitude * 1e5) / 1e5).replace('.', ',');
      showErr('');
    }, () => showErr('Kunne ikke finde din position. Giv adgang til placering, eller skriv koordinaterne.'), { enableHighAccuracy: false, timeout: 10000 });
  });
  root.querySelector('#pz-save')?.addEventListener('click', () => {
    const num = (id) => Number(String(root.querySelector(id).value).trim().replace(',', '.'));
    const lat = num('#pz-lat'); const lon = num('#pz-lon');
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) { showErr('Angiv en gyldig bredde- og længdegrad, fx 56,15 og 10,20.'); return; }
    showErr('');
    actions.setPrivacyZone({ lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, radius: Number(root.querySelector('#pz-radius').value) });
  });
  root.querySelector('#restore-input').addEventListener('change', (e) => e.target.files[0] && actions.restore(e.target.files[0]));
  const confirmBox = root.querySelector('#reset-confirm');
  root.querySelector('#reset').addEventListener('click', () => { confirmBox.hidden = false; });
  root.querySelector('#reset-no').addEventListener('click', () => { confirmBox.hidden = true; });
  root.querySelector('#reset-yes').addEventListener('click', actions.reset);
}
