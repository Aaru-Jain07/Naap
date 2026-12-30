// The back button beside the name, and one menu that reaches every part of Naap from every page.
import { $ } from './ui.js';
import { t } from './i18n.js';
import './words-tour.js';
const A = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7"/></svg>', M = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
/** back: where the arrow goes ('' for none), or a function that returns true when it handled the click itself. */
export function nav(back, step) {
  const H = $('.bar'), land = document.body.classList.contains('land'), b = document.createElement('a'), m = document.createElement('button'), L = document.createElement('div'); if (back) { b.className = 'backb'; b.id = 'hback'; b.href = back; b.innerHTML = A; b.onclick = e => { if (step?.()) e.preventDefault(); }; H.prepend(b); }
  m.className = 'menub'; m.type = 'button'; m.innerHTML = M; m.setAttribute('aria-expanded', 'false'); L.className = 'menu'; L.hidden = true; H.append(m, L); const items = () => [...(land ? [['#top', 'home'], ['#features', 'features'], ['#design', 'lNavD'], ['#how', 'how'], ['#faq', 'faq']] : [['/', 'home']]), ['/start', 'start'], ['/design?new=1', 'lDsgB'], ['/app?advice=1', 'adH'], ['/app', 'jobs'], ['/app?sample=1&step=1', 'sample'], ['/work', 'forcon'], ['/design?home=bhk1&demo=1', 'dm'], ['/work?sample=1&demo=1', 'cwDemo']];
  const draw = () => { b.setAttribute('aria-label', t('back')); b.title = t('back'); m.setAttribute('aria-label', t('nvMenu')); L.innerHTML = items().map(([u, k]) => `<a href="${u}">${t(k)}</a>`).join(''); }, open = v => { L.hidden = !v; m.setAttribute('aria-expanded', v); if (v) L.firstChild.focus({ preventScroll: true }); };
  m.onclick = () => open(L.hidden); L.onclick = () => open(false); document.addEventListener('pointerdown', e => { if (!L.hidden && !L.contains(e.target) && !m.contains(e.target)) open(false); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && !L.hidden) { open(false); m.focus(); } }); addEventListener('naap-lang', draw); draw();
}
