// Swipe mellem de 5 hovedfaner (Rejsen · Kort · Helt · Eventyr · Statistik).
// Ren beslutningslogik (testbar) + en lille binding til touch-hændelser.
export const MAIN_TABS = [
  { tab: 'home', hash: '#rejsen' },
  { tab: 'cards', hash: '#kort' },
  { tab: 'hero', hash: '#helt' },
  { tab: 'adventure', hash: '#eventyr' },
  { tab: 'stats', hash: '#statistik' },
];

export const SWIPE = { minDx: 70, ratio: 1.6, maxMs: 700 };

/**
 * Hvilken fane fører et swipe til? Swipe mod venstre (dx < 0) = næste fane, mod højre = forrige.
 * Returnerer { hash, dir } eller null (for kort, for lodret, for langsomt eller ved kanten).
 */
export function swipeTarget(currentTab, dx, dy, ms, opts = SWIPE) {
  if (Math.abs(dx) < opts.minDx || Math.abs(dx) < Math.abs(dy) * opts.ratio || ms > opts.maxMs) return null;
  const i = MAIN_TABS.findIndex((t) => t.tab === currentTab);
  if (i === -1) return null;
  const j = dx < 0 ? i + 1 : i - 1;
  if (j < 0 || j >= MAIN_TABS.length) return null;
  return { hash: MAIN_TABS[j].hash, dir: dx < 0 ? 'left' : 'right' };
}

/** Starter berøringen i noget, der selv skal have vandrette bevægelser (kort, rullerækker, felter)? */
function blocked(el, root) {
  for (let n = el; n && n !== root; n = n.parentElement) {
    if (n.matches?.('input, select, textarea, canvas, .leaflet-container, [data-noswipe]')) return true;
    const ox = getComputedStyle(n).overflowX;
    if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true;
  }
  return false;
}

/** Bind swipe på hovedområdet. getTab() giver den aktuelle hovedfane; canSwipe() kan slå det fra (intro, sekvenser, åbne vinduer). */
export function bindSwipe(root, { getTab, canSwipe = () => true, onSwipe }) {
  let start = null;
  root.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || !canSwipe() || blocked(e.target, root)) { start = null; return; }
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY, at: performance.now() };
  }, { passive: true });
  root.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const target = swipeTarget(getTab(), t.clientX - start.x, t.clientY - start.y, performance.now() - start.at);
    start = null;
    if (target) onSwipe(target);
  }, { passive: true });
  root.addEventListener('touchcancel', () => { start = null; }, { passive: true });
}
