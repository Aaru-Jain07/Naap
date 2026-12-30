// Draws a wall flat and to scale: scanned plaster, rolled paint, tiles, and path-traced doors and windows.
import { SILL, wallLen } from './measure.js';
const load = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
let art; export const ready = () => art ||= Promise.all(['wall', 'floor', 'wood', 'door', 'window'].map(n => load(`/tex/${n}.webp`))).then(([wall, floor, wood, door, window]) => ({ wall, floor, wood, door, window }));
const rnd = s => { let x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
export const PAINTS = ['#86a99a', '#c9a24f', '#b8705a', '#d8ccb4', '#6d8a96', '#a9b67c', '#8c6f8f'];
export function place(room, i) {          // openings side by side, so they never overlap
  const ln = wallLen(room, i), list = (room.openings || []).filter(o => o.wall === i), tot = list.reduce((a, o) => a + o.w, 0), gap = Math.max(.15, (ln - tot) / (list.length + 1)); let x = gap;
  return list.map(o => { const w = Math.min(o.w, ln - .2), r = { ...o, w, x: Math.max(.05, Math.min(o.x ?? x, ln - w - .1)), y: o.type === 'door' ? 0 : Math.min(SILL, Math.max(.2, room.h - o.h - .3)) }; x += o.w + gap; return r; });
}
function pat(g, img, ft, k, ox = 0) { const p = g.createPattern(img, 'repeat'), s = ft * k / img.width; p.setTransform(new DOMMatrix([s, 0, 0, s, ox * k, 0])); return p; }
export function drawWall(cv, A, room, i, o) {   // o: k pixels per foot, p/t progress 0..1, pf/tf disputed, colour, holes, light
  const ln = wallLen(room, i), h = room.h, k = o.k, W = Math.round(ln * k), H = Math.round(h * k), th = room.off?.includes('t' + i) ? 0 : Math.min(room.work.wall_tile ? room.tileH || 0 : 0, h); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'), Y = v => H - v * k;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = A.wall ? pat(g, A.wall, 6, k, i * 1.7) : '#d5cab4'; g.fillRect(0, 0, W, H);
  const rag = (x, y) => x * k + Math.sin(y * 2.3 + i) * k * .10 + Math.sin(y * 7.1 + i * 3) * k * .05 + (rnd(Math.floor(y * 3) + i * 9) - .5) * k * .22;
  if ((room.work.wall_paint && !room.off?.includes('p' + i) || o.force) && o.p > 0) {
    const top = 0, bot = Y(th), full = o.p >= 1, x = o.p * (ln + .5); g.save(); g.beginPath(); g.moveTo(0, top); if (full) { g.rect(0, top, W, bot - top); } else { for (let y = h; y >= th - .1; y -= .12) g.lineTo(rag(x, y), Y(y)); g.lineTo(0, bot); g.closePath(); } g.clip();
    g.fillStyle = '#fbfaf6'; g.globalAlpha = .72; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = o.colour; g.fillRect(0, 0, W, H);
    for (let l = 0; l * .75 < ln; l++) { g.fillStyle = rnd(l + i * 31) > .5 ? 'rgba(0,0,0,.022)' : 'rgba(0,0,0,.008)'; g.fillRect(l * .75 * k, 0, .75 * k, H); g.fillStyle = 'rgba(0,0,0,.028)'; g.fillRect((l * .75 + .7) * k, 0, k * .035, H); }
    if (!full) { g.globalCompositeOperation = 'screen'; const q = g.createLinearGradient((x - 1.6) * k, 0, x * k, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.17)'); g.fillStyle = q; g.fillRect(0, 0, W, H); } g.restore();
  }
  if (th > 0) {
    g.save(); const n = Math.ceil(ln / 2), m = Math.ceil(th);
    for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) {
      const on = o.t >= 1 || (c + rnd(c * 7 + r) * .6 + r * .05) / (n + .6) < o.t, x = c * 2 * k, y = Y(Math.min(th, r + 1)), w = Math.min(2 * k, W - x), hh = Math.min(1, th - r) * k; g.fillStyle = 'rgba(92,86,76,.55)'; g.fillRect(x, y, w, hh); if (!on) continue;
      const v = 232 + rnd(c * 13 + r * 5 + i) * 12, q = g.createLinearGradient(x, y, x + w, y + hh); q.addColorStop(0, `rgb(${v},${v},${v - 5})`); q.addColorStop(.45, `rgb(${v - 10},${v - 9},${v - 15})`); q.addColorStop(.6, `rgb(${v + 6},${v + 6},${v + 3})`); q.addColorStop(1, `rgb(${v - 14},${v - 13},${v - 18})`); const e = Math.max(1, k * .02); g.fillStyle = q; g.fillRect(x + e, y + e, w - 2 * e, hh - 2 * e);
    } g.fillStyle = '#c9c4b6'; g.fillRect(0, Y(th) - k * .07, W, k * .07); g.restore();
  }
  for (const [on, y0, y1] of [[o.pf, th, h], [o.tf, 0, th]]) if (on && y1 > y0) { g.save(); g.beginPath(); g.rect(0, Y(y1), W, (y1 - y0) * k); g.clip(); g.strokeStyle = 'rgba(164,60,34,.55)'; g.lineWidth = k * .34; for (let x = -H; x < W + H; x += k * 1.15) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); } g.restore(); }
  if (!th) { g.fillStyle = A.wood ? pat(g, A.wood, 3, k) : '#6a4a30'; let x = 0; for (const d of [...place(room, i).filter(d => d.type === 'door'), { x: ln, w: 0 }]) { if (d.x > x) g.fillRect(x * k, H - k * .3, (d.x - x) * k, k * .3); x = d.x + d.w; } g.fillStyle = 'rgba(48,40,30,.42)'; g.fillRect(0, H - k * .3, W, k * .3); g.fillStyle = 'rgba(255,240,215,.3)'; g.fillRect(0, H - k * .3, W, Math.max(1, k * .025)); }
  for (const p of place(room, i)) {
    const x = p.x * k, w = p.w * k, hh = p.h * k, y = Y(p.y + p.h), img = p.type === 'door' ? A.door : A.window;
    g.save(); g.shadowColor = 'rgba(30,24,14,.5)'; g.shadowBlur = k * .3; g.shadowOffsetX = k * .08; g.shadowOffsetY = k * .1; g.fillStyle = '#5b4028'; g.fillRect(x, y, w, hh); g.restore(); if (img) g.drawImage(img, x, y, w, hh);
    if (p.type !== 'door') { g.fillStyle = '#8f8a80'; g.fillRect(x - k * .12, y + hh, w + k * .24, k * .13); g.fillStyle = 'rgba(20,16,10,.28)'; g.fillRect(x - k * .12, y + hh + k * .13, w + k * .24, k * .07); }
    if (o.holes > 0) { g.fillStyle = `rgba(164,60,34,${.62 * o.holes})`; g.fillRect(x, y, w, hh); }
  }
  g.globalCompositeOperation = 'multiply';           // corners and ceiling line hold a little shadow
  const sh = (x0, y0, x1, y1, a) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(58,46,30,${a})`); q.addColorStop(1, 'rgba(58,46,30,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  sh(0, 0, k * 1.6, 0, .30); sh(W, 0, W - k * 1.6, 0, .30); sh(0, 0, 0, k * 1.3, .22); sh(0, H, 0, H - k * 1.5, .20);
  if (o.light) { const q = g.createLinearGradient(o.light < 0 ? W : 0, 0, o.light < 0 ? 0 : W, H * .4); q.addColorStop(0, 'rgba(255,250,238,1)'); q.addColorStop(1, 'rgba(196,184,164,1)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  g.globalCompositeOperation = 'source-over';
}
export function drawFlat(cv, A, kind, l, w, o) { // floor and ceiling pieces
  const k = o.k, W = Math.max(2, Math.round(l * k)), H = Math.max(2, Math.round(w * k)); cv.width = W; cv.height = H; const g = cv.getContext('2d'), floor = kind === 'floor';
  g.fillStyle = floor && A.floor && (o.tiled ? o.p > 0 : true) ? pat(g, A.floor, 4, k) : A.wall ? pat(g, A.wall, 6, k) : '#cfc4ae'; if (floor && o.tiled && o.p < 1) { g.fillStyle = A.wall ? pat(g, A.wall, 5, k) : '#a59a86'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(70,64,54,.45)'; g.fillRect(0, 0, W, H); if (o.p > 0) { g.fillStyle = pat(g, A.floor, 4, k); g.fillRect(0, 0, Math.round(l * o.p / 2) * 2 * k, H); } } else g.fillRect(0, 0, W, H);
  if (!floor) { g.fillStyle = `rgba(250,248,242,${.35 + .5 * (o.p || 0)})`; g.fillRect(0, 0, W, H); }
  if (o.fix) { g.strokeStyle = 'rgba(164,60,34,.5)'; g.lineWidth = k * .34; for (let x = -H; x < W + H; x += k * 1.15) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); } }
  g.globalCompositeOperation = 'multiply'; for (const [a, b, c, d] of [[0, 0, k * 1.8, 0], [W, 0, W - k * 1.8, 0], [0, 0, 0, k * 1.8], [0, H, 0, H - k * 1.8]]) { const q = g.createLinearGradient(a, b, c, d); q.addColorStop(0, 'rgba(58,46,30,.34)'); q.addColorStop(1, 'rgba(58,46,30,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); } g.globalCompositeOperation = 'source-over';
}
