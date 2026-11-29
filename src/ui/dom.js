import { escapeHtml } from '../util/format.js';

/** Tagged template, der escaper værdier. Brug raw() for betroet HTML. */
export function html(strings, ...values) {
  return strings.reduce((out, s, i) => {
    if (i >= values.length) return out + s;
    const v = values[i];
    const str = Array.isArray(v) ? v.map((x) => (x?.__raw ? x.value : escapeHtml(x))).join('') : v?.__raw ? v.value : escapeHtml(v);
    return out + s + str;
  }, '');
}
export const raw = (value) => ({ __raw: true, value: String(value ?? '') });
export const h = (strings, ...values) => raw(html(strings, ...values));

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

export function openModal(content) {
  const root = document.getElementById('modal-root');
  const prev = document.activeElement;
  root.innerHTML = `<div class="modal-backdrop" role="presentation"><div class="modal" role="dialog" aria-modal="true">
    <button class="btn modal-close" data-close aria-label="Luk">✕</button>${content}</div></div>`;
  const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  root.querySelector('.modal-backdrop').addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-backdrop') || e.target.closest('[data-close]')) close();
  });
  root.querySelector('[data-close]').focus();
  return close;
}
