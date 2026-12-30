import { $, LOGO } from './ui.js';
import { apply, langBar, t } from './i18n.js';
import { r1, wall } from './measure.js';
$('#logo').insertAdjacentHTML('afterbegin', LOGO); apply();
const room = { id: 'h', l: 14, w: 12, h: 10, tileH: 0, work: { wall_paint: true }, openings: [{ id: 'a', wall: 0, type: 'window', w: 5, h: 4 }, { id: 'b', wall: 3, type: 'door', w: 3, h: 7 }, { id: 'c', wall: 1, type: 'window', w: 4, h: 4 }] };
let V, act = -1;
const names = 'ABCD', small = matchMedia('(max-width:900px)');
function beat(n) {
  if (!V) return; act = n; const st = {};
  if (n >= 3) for (let i = 0; i < 4; i++) st['p' + i] = 'ok';
  V.holesOn(n === 2 ? 1 : 0); V.measure(n === 1 ? 0 : null);
  V.set(room, st, { label: (k, i) => { if (k !== 'w' || !n) return null; const w = wall(room, i); if (n === 2) return w.open ? { html: `${r1(w.open)} ${t('sqft')}`, cls: 'fix' } : null; return { html: `${t('wallN', { x: names[i] })}<small>${r1(n === 1 ? w.gross : w.paint)} ${t('sqft')}</small>`, cls: n >= 3 ? 'ok' : '' }; } });
}
function scroll() {
  const s = $('#story'), r = s.getBoundingClientRect(), h = innerHeight, p = Math.min(4, Math.max(0, -r.top / ((r.height - h) / 4)));
  const n = Math.min(4, Math.round(p)); V.yaw = .62 - p * .16 + (p > 1.6 ? .0 : 0); V.pitch = .56 - .05 * Math.sin(p); V.wake(4);
  if (n === 1) { const k = Math.min(1, Math.floor((p - .5) * 2)); V.measure(k ? 3 : 0); }
  if (n !== act) beat(n);
}
(async () => {
  const { RoomView, canGL } = await import('./room3d.js'); if (!canGL()) { document.body.classList.add('nogl'); return; }
    const place = () => { if (!V) return; V.opt.shiftX = small.matches ? 0 : .2; V.opt.shiftY = small.matches ? -.17 : .02; V.opt.fit = small.matches ? 1.0 : 1.08; V.wake(5); };
  V = new RoomView($('#box'), { yaw: .62, pitch: .56, drag: false }); place(); small.onchange = place; window.naapV = V;
  beat(0); addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll); scroll();
})().catch(e => console.warn('3D is off', e));
langBar($('#lang'), () => beat(act));
