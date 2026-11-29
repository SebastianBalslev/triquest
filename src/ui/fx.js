// Små effekter: tal der tæller op, reduceret bevægelse.
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Tæl et tal op i et element. format(n) giver teksten. */
export function countUp(el, from, to, { ms = 900, format = (n) => Math.round(n).toLocaleString('da-DK') } = {}) {
  if (!el) return Promise.resolve();
  if (reducedMotion() || from === to) { el.textContent = format(to); return Promise.resolve(); }
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (t) => {
      const f = Math.min(1, (t - t0) / ms);
      const eased = 1 - (1 - f) ** 3;
      el.textContent = format(from + (to - from) * eased);
      if (f < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
}

export const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? Math.min(ms, 50) : ms));
