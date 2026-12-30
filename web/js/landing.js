import { $, LOGO, area, money } from './ui.js';
import { apply, langBar, t } from './i18n.js';
import { check, r1, wall } from './measure.js';
$('#logo').insertAdjacentHTML('afterbegin', LOGO); apply();
const room = { id: 'h', l: 14, w: 12, h: 10, tileH: 0, work: { wall_paint: true }, openings: [{ id: 'a', wall: 0, type: 'window', w: 5, h: 4 }, { id: 'b', wall: 3, type: 'door', w: 3, h: 7 }, { id: 'c', wall: 1, type: 'window', w: 4, h: 4 }] };
// the bill slider
function slide() { const q = +$('#rng').value, c = check({ rooms: [room], rule: { deduct: 'yes' }, bill: { lines: [{ id: 'a', kind: 'wall_paint', qty: q, rate: 24, amount: q * 24 }] } }), l = c.lines[0]; $('#rv').textContent = q; $('#vv').textContent = t(c.verdict); $('#vv').style.color = c.verdict === 'pay' ? 'var(--ok)' : 'var(--ask)'; $('#vm').textContent = l.state === 'ask' ? t('extraft', { n: area(l.over), m: money(l.amount - l.fair) }) : ''; $('#vw').textContent = l.state === 'pay' ? t(l.under ? 'under' : 'match') : l.why ? t(l.why.why === 'foot' ? 'w_foot' : l.why.why, { a: area(l.why.area) }) : t('nowhy'); }
$('#rng').oninput = slide; slide();
let H, act = -1, G; const names = 'ABCD', box = $('#box');
const V = [{ x: .55, y: .5, z: 1 }, { x: .62, y: .46, z: 1.16, tape: 1 }, { x: .475, y: .5, z: 1, hot: 1 }, { x: .5, y: .45, z: 1.04, pa: 1, pd: 1, pb: 1 }, { x: .55, y: .5, z: 1, pa: 1, pd: 1, pb: 1 }];
function tag(html, p, cls) { const e = document.createElement('span'); e.className = 'tag ' + (cls || ''); e.innerHTML = html; box.append(e); H.tags.push({ e, p }); }
function beat(n) {
  if (!H) return; act = n; Object.assign(H.goal, { hot: 0, tape: 0, pa: 0, pd: 0, pb: 0 }, V[n]); H.tags.forEach(x => x.e.remove()); H.tags = []; const mid = (P, u, v) => { const l = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k); return l(l(P[0], P[1], u), l(P[3], P[2], u), v); }, w = i => wall(room, i);
  if (n === 1) tag(`${t('wallN', { x: 'A' })}<small>14 × 10 = ${r1(w(0).gross)} ${t('sqft')}</small>`, mid(G.A, .5, .9), 'sel');
  if (n === 2) { tag(`21 ${t('sqft')}`, [G.door[2][0] - .05, G.door[2][1] - .035], 'fix'); tag(`20 ${t('sqft')}`, [(G.win[2][0] + G.win[3][0]) / 2, G.win[2][1] - .035], 'fix'); }
  if (n >= 3) { tag(`${t('wallN', { x: 'A' })}<small>${r1(w(0).paint)} ${t('sqft')} ✓</small>`, mid(G.A, .47, .9), 'ok'); tag(`${t('wallN', { x: 'D' })}<small>${r1(w(3).paint)} ${t('sqft')} ✓</small>`, [G.door[2][0] - .05, G.door[2][1] - .075], 'ok'); } H.wake();
}
function scroll() { const b = [...document.querySelectorAll('.beat')], y = innerHeight * (innerWidth < 901 ? .72 : .5); let n = 0; b.forEach((e, i) => { if (e.getBoundingClientRect().top < y) n = i; }); if (n !== act) beat(n); }
(async () => { G = await (await fetch('/img/hall.json')).json(); const { hall } = await import('./hall.js'); H = await hall(box, G); window.naapH = H; addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll); scroll(); })().catch(e => { box.style.backgroundImage = 'url(/img/paint.webp)'; console.warn('picture mode', e.message); });
langBar($('#lang'), () => { beat(Math.max(0, act)); slide(); });
