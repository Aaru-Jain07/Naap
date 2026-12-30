// One guide for every screen. A step is {at: css selector, k: text key, go: what to do first}. Steps whose target is not on the screen are skipped.
import { $, mem } from './ui.js';
import { speak, t } from './i18n.js';
import './words-tour.js';
const seen = () => mem.get('tours', {}) || {};
export const fresh = id => !seen()[id] && !navigator.webdriver;
let cur; export function tour(id, steps, last) {
  cur?.(); const el = document.createElement('div'); el.className = 'tour'; document.body.append(el); let i = -1, voice = false;
  const end = done => { el.remove(); removeEventListener('resize', place); removeEventListener('keydown', key); try { speechSynthesis.cancel(); } catch { /* none */ } cur = null; mem.set('tours', { ...seen(), [id]: 1 }); if (done) last?.go?.(); }; cur = end;
  const key = e => { if (e.key === 'Escape') end(); if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); }; addEventListener('keydown', key);
  const vis = s => { const e = $(s.at); return e && e.getClientRects().length ? e : null; };
  function move(d) { let n = i + d; for (; n >= 0 && n < steps.length; n += d) { steps[n].go?.(); if (vis(steps[n])) break; } if (n >= steps.length) return end(true); if (n < 0) return; i = n; const e = vis(steps[i]); e.scrollIntoView({ block: e.offsetHeight > innerHeight * .5 ? 'start' : 'center', behavior: 'instant' }); still(e); draw(); if (voice) speak(t(steps[i].k)); }
  /** Bringing a thing into view must never slide a page that does not scroll. */
  const still = e => { for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) if (/hidden|clip/.test(getComputedStyle(q).overflowY) && q.scrollTop) q.scrollTop = 0; };
  function draw() {
    const more = i < steps.length - 1; el.innerHTML = `<div class="hole"></div><div class="tip" role="dialog" aria-live="polite"><div class="pips">${steps.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><small class="ofn">${i + 1} / ${steps.length}</small>${steps[i].h ? `<h3>${t(steps[i].h)}</h3>` : ''}<p>${t(steps[i].k)}</p><div class="acts"><button class="btn small line" data-s>${t('skip')}</button><button class="btn small line" data-v aria-pressed="${voice}">${t('readout')}</button><button class="btn small tape" data-n>${more ? t('next') : last?.k ? t(last.k) : t('done')}</button></div></div>`; place(); $('[data-n]', el).focus({ preventScroll: true }); }
  function place() {
    const e = i >= 0 && vis(steps[i]); if (!e) return; const b = e.getBoundingClientRect(), p = 7, H = $('.hole', el), T = $('.tip', el); if (!H) return; const y0 = Math.max(6, b.top - p), y1 = Math.min(innerHeight - 6, b.bottom + p, y0 + innerHeight * .62), x0 = Math.max(4, b.left - p), x1 = Math.min(innerWidth - 4, b.right + p);
    H.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${Math.max(30, y1 - y0)}px`; const w = T.offsetWidth, h = T.offsetHeight; let x, y;
    if (innerHeight - y1 > h + 22) { y = y1 + 14; x = x0; } else if (y0 > h + 22) { y = y0 - h - 14; x = x0; } else if (x0 > w + 28) { x = x0 - w - 16; y = (y0 + y1 - h) / 2; } else if (innerWidth - x1 > w + 28) { x = x1 + 16; y = (y0 + y1 - h) / 2; } else { x = (innerWidth - w) / 2; y = innerHeight - h - 14; }
    T.style.left = Math.max(12, Math.min(innerWidth - w - 12, x)) + 'px'; T.style.top = Math.max(12, Math.min(innerHeight - h - 12, y)) + 'px'; }
  addEventListener('resize', place); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('s' in b.dataset) end(); else if ('v' in b.dataset) { voice = !voice; b.setAttribute('aria-pressed', voice); if (voice) speak(t(steps[i].k)); else speechSynthesis.cancel(); } else move(1); };
  move(1); setTimeout(place, 350);
}
