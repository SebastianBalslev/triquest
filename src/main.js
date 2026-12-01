import { openCardDetail } from './ui/activityDetail.js';
// TriQuest – indgang: router, rendering og handlinger.
import { state, load, subscribe, isSetUp, saveSettings, importUserFiles, loadSampleData, removeSampleData, exportBackup, restoreBackup, resetAll, startStravaLogin, handleStravaRedirect, syncSource, sourcesDue, disconnectSource, connectGarmin, SOURCES, buyGear, equipItem, unequipSlot, useItem, shopContext, markActivityTrial, unmarkActivityTrial, pendingEvents, hasSnapshot, gameSummary, markSeen, chooseWeeklyContract, openChestById, buyCosmeticById, setStyleItem, chooseWeeklyBoss, finishRace, startNewSeason, workshopContext, buyBikeById, activateBike, upgradeBikePart, serviceBikePart, serviceShoesById, linkGear, paintBike, exchangeGoldForBolts, learnSkillById, respecAll, chooseSubclassById, buyMerchantOffer, chooseTownBranchById } from './ui/store.js';
import { renderTrophies } from './ui/screens/trophies.js';
import { renderTown, bindTown, openBuilding } from './ui/screens/town.js';
import { subclassById } from './config/subclasses.js';
import { renderSkills, bindSkills } from './ui/screens/skills.js';
import { skillById } from './config/skills.js';
import { renderWorkshop, bindWorkshop } from './ui/screens/workshop.js';
import { bindSwipe } from './ui/swipe.js';
import { bikeById, componentById } from './config/bikes.js';
import { bindFinale, playFinale } from './ui/screens/finale.js';
import { renderIntro, bindIntro } from './ui/screens/intro.js';
import { renderChests, playChestOpening } from './ui/screens/chests.js';
import { cosmeticById } from './config/cosmetics.js';
import { bindContracts } from './ui/screens/contracts.js';
import { playSequence, playSummary, sequenceActive } from './ui/reveal.js';
import { makeEffects, playSound } from './ui/sfx.js';
import { countUp } from './ui/fx.js';
import { renderTrials } from './ui/screens/trials.js';
import { renderExplorer, bindExplorer } from './ui/screens/explorer.js';
import { openModal } from './ui/dom.js';
import { cardDetail } from './ui/components.js';
import { TESTS } from './config/trials.js';
import { renderCharacter, renderShop, bindHero, subnav, HERO_TABS, ADVENTURE_TABS, setNavBadges } from './ui/screens/hero.js';
import { gearById } from './config/gear.js';
import { toast, html } from './ui/dom.js';
import { renderHome } from './ui/screens/home.js';
import { renderCards, bindCards, bindCardClicks } from './ui/screens/cards.js';
import { renderBosses, bindBosses } from './ui/screens/bosses.js';
import { renderBadges } from './ui/screens/badges.js';
import { renderStats, bindStats } from './ui/screens/stats.js';
import { renderSettings, bindSettings } from './ui/screens/settings.js';

const app = document.getElementById('app');
const ROUTES = {
  '': 'home', rejsen: 'home', kort: 'cards',
  helt: 'character', karakter: 'character', vaerksted: 'workshop', faerdigheder: 'skills', trofaeer: 'trophies', byen: 'town', butik: 'shop', kister: 'chests', badges: 'badges',
  eventyr: 'bosses', bosser: 'bosses', proevelser: 'trials', udforsker: 'explorer',
  statistik: 'stats', indstillinger: 'settings',
};
const TITLES = { home: 'Rejsen', cards: 'Kortsamling', character: 'Karakter', workshop: 'Værksted', skills: 'Færdigheder', trophies: 'Trofæer', town: 'Byen', shop: 'Butik', chests: 'Kister', bosses: 'Bosser', trials: 'Prøvelser', explorer: 'Udforskeren', badges: 'Badges', stats: 'Statistik', settings: 'Indstillinger' };
/** Hvilken fane i bundmenuen hører skærmen til? */
const TAB_OF = { home: 'home', cards: 'cards', character: 'hero', workshop: 'hero', skills: 'hero', trophies: 'hero', town: 'hero', shop: 'hero', chests: 'hero', badges: 'hero', bosses: 'adventure', trials: 'adventure', explorer: 'adventure', stats: 'stats' };

const route = () => ROUTES[location.hash.replace(/^#\/?/, '').split('/')[0]] ?? 'home';
let lastRoute = null;

let lastTop = null;
function setTopbar() {
  const g = state.game;
  const el = document.getElementById('topbar-status');
  if (!g || !isSetUp()) { el.innerHTML = ''; lastTop = null; return; }
  el.innerHTML = html`<span title="Niveau">⭐ <b data-top="level">${g.points.level}</b></span><span title="Energi">⚡ <b>${Math.round(g.energy.value)}</b></span><a href="#butik" class="topbar-gold" title="Guld">🪙 <b data-top="gold">${fmtGold(g.gold.balance)}</b></a>`;
  // Tal tæller op i stedet for at springe.
  if (lastTop) {
    if (g.gold.balance !== lastTop.gold) countUp(el.querySelector('[data-top="gold"]'), lastTop.gold, g.gold.balance, { format: (n) => fmtGold(Math.round(n)) });
    if (g.points.level !== lastTop.level) countUp(el.querySelector('[data-top="level"]'), lastTop.level, g.points.level, { format: (n) => String(Math.round(n)) });
  }
  lastTop = { gold: g.gold.balance, level: g.points.level };
}

/** Fang de typiske fejl, når man indsætter proxy-adressen. */
function checkProxyUrl(url) {
  if (!url) return null;
  let u;
  try { u = new URL(url); } catch { return 'Proxy-adressen skal være en hel adresse, der starter med https://'; }
  if (u.hostname === 'dash.cloudflare.com') return 'Det er adressen på Cloudflares dashboard. Brug adressen på selve workeren – den slutter på .workers.dev, fx https://triquest-garmin.dit-navn.workers.dev. Du finder den på workerens side under "Domains & Routes" eller ved at trykke "Visit".';
  if (/(^|\.)github\.com$/.test(u.hostname) || u.hostname === 'deploy.workers.cloudflare.com') return 'Det er ikke proxyens adresse. Brug adressen på din worker hos Cloudflare – den slutter på .workers.dev.';
  if (u.protocol !== 'https:' && u.hostname !== 'localhost') return 'Proxy-adressen skal starte med https://';
  return null;
}

let finaleSkipped = false;
const fmtGold = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n.toLocaleString('da-DK'));

/**
 * Vis "Siden sidst", hvis der er nyt. Første gang (intet snapshot) eller med eksempeldata vises kun et resumé.
 * Kaldes efter import, synkronisering og ved opstart.
 */
async function showProgress({ summaryOnly = false } = {}) {
  if (!state.ready || !isSetUp() || sequenceActive()) return;
  const g = state.game;
  if ((!hasSnapshot() && !g.startPack) || summaryOnly) {
    if (g.cards.length) await playSummary(gameSummary(), effects);
    await markSeen();
    return;
  }
  const events = pendingEvents();
  if (!events.length) return;
  await playSequence(events, g, effects);
  await markSeen();
}

/** Lyd og vibration efter indstillingerne. */
const effects = makeEffects(() => state.settings);

/** Kør en spillerhandling og vis fejl som besked. */
async function playerAction(fn, okMsg) {
  try {
    await fn();
    if (okMsg) toast(okMsg);
  } catch (e) {
    toast(e.message);
  }
}

const actions = {
  async openChest(id) {
    try {
      const { chest, result } = await openChestById(id);
      await playChestOpening(chest, result, effects);
      markSeen();
    } catch (e) { toast(e.message); }
  },
  buyCosmetic: (id) => playerAction(() => buyCosmeticById(id), `✨ ${cosmeticById(id)?.name} købt – tag den på under Karakter`),
  setStyle: (kind, id) => playerAction(() => setStyleItem(kind, id)),
  async finishRace(data) {
    try {
      const race = await finishRace(data);
      await playFinale(race, effects);
      render();
    } catch (e) {
      const el = document.getElementById('race-error');
      if (el) { el.textContent = e.message; el.hidden = false; } else toast(e.message);
    }
  },
  async finishIntro(settings, then) {
    await saveSettings(settings);
    if (then === 'sample') await actions.loadSample();
    else if (then === 'import') location.hash = '#indstillinger';
    else { location.hash = '#rejsen'; toast(`Velkommen, ${settings.playerName || 'helt'}! Din rejse begynder nu.`); }
  },
  skipRace() { finaleSkipped = true; render(); },
  newSeason: (goal) => playerAction(async () => { await startNewSeason(goal); finaleSkipped = false; window.scrollTo(0, 0); }, '✦ Ny sæson+ er i gang – god fornøjelse!'),
  chooseBoss: (id) => playerAction(() => chooseWeeklyBoss(id), '⚔️ Kampen er i gang!'),
  chooseContract: (id) => playerAction(() => chooseWeeklyContract(id), '📜 Kontrakt valgt – held og lykke!'),
  buy: (id) => playerAction(() => buyGear(id), `🛍️ ${gearById(id)?.name} købt – find den i dit lager under Karakter`),
  equip: (uid) => playerAction(() => equipItem(uid), '✅ Taget på – virker fra din næste tur'),
  unequip: (slot) => playerAction(() => unequipSlot(slot), 'Taget af'),
  buyBike: (id) => playerAction(() => buyBikeById(id), `🚲 ${bikeById(id)?.name} er din!`),
  setActiveBike: (id) => playerAction(() => activateBike(id), `✅ ${bikeById(id)?.name} er nu din aktive cykel`),
  upgradeComponent: (bike, comp) => playerAction(() => upgradeBikePart(bike, comp), `🔧 ${componentById(comp)?.name} opgraderet – virker fra din næste tur`),
  serviceComponent: (bike, comp) => playerAction(() => serviceBikePart(bike, comp), `🛠️ ${componentById(comp)?.name} er som ny`),
  serviceShoes: (uid) => playerAction(() => serviceShoesById(uid), '🛠️ Nye såler – skoene er som nye'),
  linkStravaGear: (gearId, bike) => playerAction(() => linkGear(gearId, bike), bike ? `🔗 Koblet til ${bikeById(bike)?.name}` : 'Kobling fjernet'),
  chooseTownBranch: (id, branch) => playerAction(() => chooseTownBranchById(id, branch), '🏗️ Retningen er valgt – byen bygger videre'),
  chooseSubclass: (cid, id) => playerAction(() => chooseSubclassById(cid, id), `🧬 ${subclassById(id)?.name} – virker fra din næste tur`),
  buyMerchant: () => playerAction(() => buyMerchantOffer(), '🧳 Købt hos den rejsende købmand'),
  learnSkill: (id) => playerAction(() => learnSkillById(id), `✨ ${skillById(id)?.name} lært – virker fra din næste tur`),
  respec: () => playerAction(() => respecAll(), '✨ Færdighedspoint givet tilbage'),
  exchangeBolts: (n) => playerAction(() => exchangeGoldForBolts(n), `🔩 ${n} bolte vekslet`),
  setPaint: (bike, paint) => playerAction(() => paintBike(bike, paint)),
  use: (uid) => playerAction(() => useItem(uid), '⚡ Energien er fyldt op'),
  async importFiles(files) {
    const box = document.getElementById('import-result');
    if (box) box.innerHTML = '<div class="import-result">Importerer …</div>';
    const res = await importUserFiles(files);
    if (res.added) showProgress();
    const msg = `${res.parsed} aktiviteter læst · ${res.added} nye · ${res.duplicates} dubletter fjernet`;
    toast(res.added ? `✅ ${res.added} nye aktiviteter` : 'Ingen nye aktiviteter');
    const el = document.getElementById('import-result');
    if (el) el.innerHTML = html`<div class="import-result">${msg}${res.errors.length ? html`<ul>${res.errors.slice(0, 8).map((e) => html`<li>${e}</li>`)}</ul>` : ''}</div>`;
  },
  async loadSample() {
    const r = await loadSampleData();
    showProgress({ summaryOnly: true });
    toast(`🎲 ${r.added} eksempelaktiviteter indlæst`);
  },
  async removeSample() {
    await removeSampleData();
    toast('Eksempeldata fjernet');
  },
  async save(patch) {
    await saveSettings(patch);
    toast('Gemt');
  },
  async exportJson() {
    const blob = new Blob([JSON.stringify(await exportBackup())], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `triquest-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  async restore(file) {
    try {
      await restoreBackup(JSON.parse(await file.text()));
      toast('Backup gendannet');
      showProgress({ summaryOnly: true });
    } catch (e) {
      toast(`Kunne ikke gendanne: ${e.message}`);
    }
  },
  async stravaConnect(cfg) {
    if (!cfg.clientId) { toast('Indtast dit Client ID fra Strava'); return; }
    if (!cfg.clientSecret && !cfg.proxyUrl) { toast('Indtast dit Client Secret fra Strava'); return; }
    await startStravaLogin(cfg);
  },
  async sync(id, { silent = false } = {}) {
    const name = SOURCES[id].name;
    try {
      const r = await syncSource(id);
      if (!r) return;
      if (r.added) { toast(`🔄 ${r.added} ${r.added === 1 ? 'ny aktivitet' : 'nye aktiviteter'} fra ${name}`); showProgress(); }
      else if (!silent) toast(`Ingen nye aktiviteter fra ${name}`);
    } catch (e) {
      if (!silent || e.status === 401) toast(`${name}: ${e.message}`);
    }
  },
  async disconnect(id, removeActivities) {
    await disconnectSource(id, { removeActivities });
    toast(removeActivities ? `${SOURCES[id].name} afbrudt, og aktiviteterne derfra er fjernet` : `${SOURCES[id].name} afbrudt – dine aktiviteter er beholdt`);
  },
  async garminConnect(cfg) {
    if (!cfg.apiKey) { toast('Indsæt din API-nøgle fra Garmin Connect'); return; }
    const proxyProblem = checkProxyUrl(cfg.proxyUrl);
    if (proxyProblem) {
      const el = document.getElementById('garmin-error');
      if (el) { el.textContent = proxyProblem; el.hidden = false; }
      toast('Tjek proxy-adressen');
      return;
    }
    for (const id of ['garmin-error', 'garmin-proxy-help']) { const el = document.getElementById(id); if (el) el.hidden = true; }
    toast('Forbinder til Garmin …');
    try {
      await connectGarmin(cfg);
      toast('✅ Forbundet med Garmin Connect – henter aktiviteter …');
      await actions.sync('garmin');
    } catch (e) {
      const el = document.getElementById('garmin-error');
      if (e.code === 'network' && !cfg.proxyUrl) {
        const help = document.getElementById('garmin-proxy-help');
        if (help) { help.hidden = false; help.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        document.getElementById('garmin-proxy-details')?.setAttribute('open', '');
        toast('Garmin kræver en proxy – se vejledningen');
      } else {
        if (el) {
          el.textContent = e.code === 'network' ? 'Kunne ikke nå Garmin via proxyen. Tjek at adressen er rigtig, og at ALLOWED_ORIGIN i proxyen er sat til denne sides adresse.' : e.message;
          el.hidden = false;
        }
        toast(`Garmin: ${e.message}`);
      }
    }
  },
  async setFeel(patch) {
    await saveSettings(patch);
    if (patch.sound) playSound('fanfare');
  },
  testSound: () => playSound('levelUp'),
  async setPrivacyZone(zone) {
    await saveSettings({ privacyZone: zone });
    toast(zone ? `🔒 Privatzone sat (${zone.radius} m)` : 'Privatzone fjernet');
  },
  async reset() {
    await resetAll();
    location.hash = '#rejsen';
    toast('Alt er nulstillet');
  },
};

/** Tællere på menuerne under Helt og Eventyr. true = en prik (noget nyt), et tal = antal. */
function navBadgesFor(g) {
  const worn = g.workshop.bikes.filter((b) => b.owned).reduce((n, b) => n + b.components.filter((c) => c.worn).length, 0) + g.workshop.shoes.filter((x) => x.worn).length;
  return {
    vaerksted: worn,
    faerdigheder: Math.max(0, g.skills.free),
    butik: !g.merchant.bought,
    kister: g.chests.unopened.length,
    bosser: Boolean(g.bosses.currentWeek?.newRules && !g.bosses.currentWeek.chosenId),
    proevelser: Boolean(g.trials.isTrialWeek),
  };
}

function render() {
  if (!state.ready) return;
  setTopbar();
  const r = route();
  document.querySelectorAll('.tabbar a').forEach((a) => {
    if (a.dataset.tab === TAB_OF[r]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const gear = document.querySelector('.topbar-gear');
  if (r === 'settings') gear.setAttribute('aria-current', 'page'); else gear.removeAttribute('aria-current');
  const g = state.game;
  const scrollTop = r === lastRoute ? window.scrollY : 0;
  if (g) setNavBadges(navBadgesFor(g));
  // Kosmetik: farvetema og kortramme gælder hele appen.
  document.documentElement.dataset.skin = g?.style?.theme ?? '';
  document.body.dataset.frame = g?.style?.frame ?? '';

  if (!isSetUp() && r !== 'settings') {
    document.title = 'TriQuest';
    app.innerHTML = renderIntro();
    bindIntro(app, actions, render);
  } else if (r === 'home') {
    app.innerHTML = renderHome(g, { finaleSkipped });
    bindCardClicks(app, g);
    bindFinale(app, actions);
    bindContracts(app, g, actions, render);
  } else if (r === 'cards') {
    app.innerHTML = renderCards(g);
    bindCards(app, g, render);
  } else if (r === 'character') {
    app.innerHTML = renderCharacter(g);
    bindHero(app, actions, render, g);
  } else if (r === 'workshop') {
    app.innerHTML = renderWorkshop(g, workshopContext());
    bindWorkshop(app, actions, render);
  } else if (r === 'town') {
    app.innerHTML = renderTown(g);
    bindTown(app, g, actions);
  } else if (r === 'trophies') {
    app.innerHTML = renderTrophies(g);
  } else if (r === 'skills') {
    app.innerHTML = renderSkills(g, shopContext());
    bindSkills(app, actions, render);
  } else if (r === 'shop') {
    app.innerHTML = renderShop(g, shopContext());
    bindHero(app, actions, render);
  } else if (r === 'bosses') {
    app.innerHTML = subnav(ADVENTURE_TABS, 'bosser') + renderBosses(g);
    bindBosses(app, actions, render);
  } else if (r === 'chests') {
    app.innerHTML = renderChests(g);
    app.querySelectorAll('[data-open-chest]').forEach((b) => b.addEventListener('click', () => actions.openChest(b.dataset.openChest)));
  } else if (r === 'trials') {
    app.innerHTML = subnav(ADVENTURE_TABS, 'proevelser') + renderTrials(g);
  } else if (r === 'explorer') {
    app.innerHTML = subnav(ADVENTURE_TABS, 'udforsker') + renderExplorer(g);
    bindExplorer(app, g, actions);
  } else if (r === 'badges') {
    app.innerHTML = subnav(HERO_TABS, 'badges') + renderBadges(g);
  } else if (r === 'stats') {
    app.innerHTML = renderStats(g);
    bindStats(app, g, render);
  } else if (r === 'settings') {
    app.innerHTML = renderSettings(state);
    bindSettings(app, actions);
  }
  document.title = `${TITLES[r]} · TriQuest`;
  window.scrollTo(0, scrollTop);
  if (r !== lastRoute) app.focus({ preventScroll: true });
  if (swipeDir && r !== lastRoute) {
    app.classList.remove('swipe-left', 'swipe-right');
    void app.offsetWidth; // genstart animationen
    app.classList.add(`swipe-${swipeDir}`);
  }
  swipeDir = null;
  lastRoute = r;
}

// Markér/fjern prøvelse – virker både på prøvelsessiden og i kortets detaljer (modal).
document.addEventListener('click', async (e) => {
  const markBtn = e.target.closest('[data-mark-trial]');
  const unmarkBtn = e.target.closest('[data-unmark-trial]');
  if (!markBtn && !unmarkBtn) return;
  const inModal = Boolean(e.target.closest('#modal-root'));
  const id = markBtn ? markBtn.dataset.markTrial.split('|')[0] : unmarkBtn.dataset.unmarkTrial;
  if (markBtn) {
    const testId = markBtn.dataset.markTrial.split('|')[1];
    await playerAction(() => markActivityTrial(id, testId), `⚔️ Markeret som prøvelse: ${TESTS.find((t) => t.id === testId)?.name}`);
  } else {
    await playerAction(() => unmarkActivityTrial(id), 'Markering fjernet');
  }
  if (inModal) {
    const card = state.game.cards.find((c) => c.id === id);
    if (card) openCardDetail(card, state.game);
  }
});

window.addEventListener('hashchange', () => {
  // Et åbent kort lukkes, når siden skifter (fx med telefonens tilbage-knap).
  document.getElementById('modal-root').innerHTML = '';
  render();
});
subscribe(render);

// Swipe til venstre/højre skifter mellem de 5 hovedfaner.
let swipeDir = null;
bindSwipe(app, {
  getTab: () => TAB_OF[route()],
  canSwipe: () => state.ready && isSetUp() && !sequenceActive() && !document.getElementById('modal-root').children.length,
  onSwipe: ({ hash, dir }) => { swipeDir = dir; location.hash = hash; },
});

async function start() {
  await load();
  const redirect = await handleStravaRedirect();
  if (redirect) {
    render();
    if (!redirect.ok) { toast(redirect.message); return; }
    toast('✅ Forbundet med Strava – henter aktiviteter …');
    await actions.sync('strava');
    return;
  }
  for (const id of sourcesDue()) await actions.sync(id, { silent: true });
  if (state.skillsRefunded?.length) { toast(`✨ Færdighedstræet er ændret: ${state.skillsRefunded.length} ${state.skillsRefunded.length === 1 ? 'færdighed' : 'færdigheder'} er fjernet, og pointene er givet tilbage`); state.skillsRefunded = null; }
  showProgress();
}
start().catch((e) => {
  app.innerHTML = `<div class="empty"><h2>Kunne ikke åbne databasen</h2><p>${e?.message ?? e}</p><p class="small">Privat browsing kan blokere IndexedDB.</p></div>`;
});

// Når appen kommer i forgrunden: genberegn (energi og uger skifter med datoen) og hent nyt fra Strava.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !state.ready) return;
  await load();
  for (const id of sourcesDue()) await actions.sync(id, { silent: true });
  showProgress();
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

