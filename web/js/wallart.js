// Draws a wall flat and to scale: scanned plaster, rolled paint, tiles, and path-traced doors and windows.
import { SILL, wallLen } from './measure.js';
const load = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
let art; export const ready = () => art ||= Promise.all(['wall', 'floor', 'wood', 'door', 'window', 'planks'].map(n => load(`/tex/${n}.webp`))).then(([wall, floor, wood, door, window, planks]) => ({ wall, floor, wood, door, window, planks, marble: marble() }));
/** White marble in 2 ft slabs: cloudy ground, long grey veins that break and branch, a hairline joint, every slab cut from another part of the stone. */
let stone; export function marble() {
  if (stone) return stone; const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), I = g.createImageData(n, n), N = 64, V = Float32Array.from({ length: N * N }, (_, i) => rnd(i * 1.37 + 5)), at = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), q = (p, r) => V[((r % N) + N) % N * N + ((p % N) + N) % N]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w; }, fb = (x, y) => at(x, y) * .5 + at(x * 2.1 + 7, y * 2.1) * .27 + at(x * 4.3, y * 4.3 + 3) * .15 + at(x * 9, y * 9) * .08;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * 4, Y = y / n * 4, sx = Math.floor(X), sy = Math.floor(Y), k = sy * 4 + sx, f = k % 2 ? 1 : -1, p = X * 1.1 * f + k * 5.3, q = Y * 1.1 + k * 3.1, wx = fb(p * .9, q * .9), wy = fb(p * .9 + 11, q * .9 + 4), r = p * .8 + q * .55, v1 = 1 - Math.abs(Math.sin((r + wx * 3.4) * 2.1)), v2 = 1 - Math.abs(Math.sin((p * -.5 + q * .9 + wy * 4.2) * 3.3)), cloud = fb(p * 1.7 + wx * 2, q * 1.7), vein = Math.pow(v1, 14) * .5 * at(p * 1.3, q * 1.3) + Math.pow(v2, 24) * .34 * at(p * 2 + 9, q * 2), jx = Math.min(X - sx, 1 - X + sx), jy = Math.min(Y - sy, 1 - Y + sy), joint = Math.min(jx, jy) < .0036 ? .3 : 0, l = 1 - vein - (cloud - .5) * .16 - joint - (rnd(k * 9.7) - .5) * .035, i = (y * n + x) * 4; I.data[i] = 239 * l; I.data[i + 1] = 237 * l; I.data[i + 2] = 231 * l + 3 * vein * 10; I.data[i + 3] = 255; } g.putImageData(I, 0, 0); return stone = c;
}
const rnd = s => { let x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
export const PAINTS = ['#86a99a', '#c9a24f', '#b8705a', '#d8ccb4', '#d99a6c', '#a9b67c', '#8c6f8f'];
export const SHADES = { c: ['#efe0b0', '#f3ead2', '#dfe6d8', '#ead7c9', '#d9c7a0', '#c9d3c4', '#b8705a'], f: ['#fffaf0', '#d8cfb8', '#a9aba6', '#b5694c', '#8fa68c', '#c9a878', '#5b574f'], t: ['#f1e3c6', '#d9e4d6', '#86a99a', '#e8c98c', '#c98a72', '#b9a3b4', '#6f6a60'] };
export const FLOORS = { tile: ['floor', 4, '#e6e1d6'], marble: ['marble', 8, '#ffffff'], grey: ['floor', 2, '#a9aba6'], red: ['floor', 2, '#b5694c'], wood: ['planks', 6, '#d8a874'], dark: ['planks', 6, '#8d6446'], green: ['floor', 2, '#8fa68c'], bare: ['wall', 6, '#b9b3a6'] };
/** The floor someone sees: the one chosen, else tiles when tiles were laid, else bare cement. */
export const floorOf = r => FLOORS[r.floor] ? r.floor : r.work.floor_tile ? 'tile' : 'bare';
export function place(room, i) {          // openings side by side, so they never overlap
  const ln = wallLen(room, i), list = (room.openings || []).filter(o => o.wall === i), tot = list.reduce((a, o) => a + o.w, 0), gap = Math.max(.15, (ln - tot) / (list.length + 1)); let x = gap;
  return list.map(o => { const w = Math.min(o.w, ln - .2), r = { ...o, w, x: Math.max(.05, Math.min(o.x ?? x, ln - w - .1)), y: o.type === 'door' ? 0 : Math.min(o.y ?? SILL, Math.max(.2, room.h - o.h - .3)) }; x += o.w + gap; return r; });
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
    if (full) for (let l = 0; l < ln * 1.6; l++) { const cx = rnd(l * 3 + i * 7) * W, cy = rnd(l * 5 + i * 11) * H, R = (1 + rnd(l * 7 + i) * 2.2) * k, q = g.createRadialGradient(cx, cy, 0, cx, cy, R); q.addColorStop(0, 'rgba(70,55,35,.028)'); q.addColorStop(1, 'rgba(70,55,35,0)'); g.fillStyle = q; g.fillRect(cx - R, cy - R, R * 2, R * 2); } // dry paint: soft uneven patches, no roller lines
    else for (let l = 0; l * .75 < ln; l++) { g.fillStyle = rnd(l + i * 31) > .5 ? 'rgba(0,0,0,.022)' : 'rgba(0,0,0,.008)'; g.fillRect(l * .75 * k, 0, .75 * k, H); g.fillStyle = 'rgba(0,0,0,.028)'; g.fillRect((l * .75 + .7) * k, 0, k * .035, H); }
    if (!full) { g.globalCompositeOperation = 'screen'; const q = g.createLinearGradient((x - 1.6) * k, 0, x * k, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.17)'); g.fillStyle = q; g.fillRect(0, 0, W, H); } g.restore();
  }
  if (th > 0) {
    g.save(); const n = Math.ceil(ln / 2), m = Math.ceil(th);
    for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) {
      const on = o.t >= 1 || (c + rnd(c * 7 + r) * .6 + r * .05) / (n + .6) < o.t, x = c * 2 * k, y = Y(Math.min(th, r + 1)), w = Math.min(2 * k, W - x), hh = Math.min(1, th - r) * k; g.fillStyle = 'rgba(92,86,76,.55)'; g.fillRect(x, y, w, hh); if (!on) continue;
      const v = 232 + rnd(c * 13 + r * 5 + i) * 12, q = g.createLinearGradient(x, y, x + w, y + hh); q.addColorStop(0, `rgb(${v},${v},${v - 5})`); q.addColorStop(.45, `rgb(${v - 10},${v - 9},${v - 15})`); q.addColorStop(.6, `rgb(${v + 6},${v + 6},${v + 3})`); q.addColorStop(1, `rgb(${v - 14},${v - 13},${v - 18})`); const e = Math.max(1, k * .02); g.fillStyle = q; g.fillRect(x + e, y + e, w - 2 * e, hh - 2 * e);
    } if (room.tint?.t) { g.globalCompositeOperation = 'multiply'; g.fillStyle = room.tint.t; g.fillRect(0, Y(th), W, th * k); g.globalCompositeOperation = 'source-over'; } g.fillStyle = '#c9c4b6'; g.fillRect(0, Y(th) - k * .07, W, k * .07); g.restore();
  }
  if (room.work.waterproof) { const y = Y(Math.min(room.proofH || 1, h)); g.fillStyle = 'rgba(38,52,44,.5)'; g.fillRect(0, y, W, H - y); g.fillStyle = 'rgba(240,179,35,.85)'; for (let x = 0; x < ln; x += .8) g.fillRect(x * k, y - k * .03, k * .45, Math.max(1.5, k * .06)); }
  for (const [on, y0, y1] of [[o.pf, th, h], [o.tf, 0, th]]) if (on && y1 > y0) { g.save(); g.beginPath(); g.rect(0, Y(y1), W, (y1 - y0) * k); g.clip(); g.strokeStyle = 'rgba(164,60,34,.55)'; g.lineWidth = k * .34; for (let x = -H; x < W + H; x += k * 1.15) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); } g.restore(); }
  if (!th && room.work.skirting) { g.fillStyle = A.wood ? pat(g, A.wood, 3, k) : '#6a4a30'; let x = 0; for (const d of [...place(room, i).filter(d => d.type === 'door'), { x: ln, w: 0 }]) { if (d.x > x) g.fillRect(x * k, H - k * .3, (d.x - x) * k, k * .3); x = d.x + d.w; } g.fillStyle = 'rgba(48,40,30,.42)'; g.fillRect(0, H - k * .3, W, k * .3); g.fillStyle = 'rgba(255,240,215,.3)'; g.fillRect(0, H - k * .3, W, Math.max(1, k * .025)); }
  for (const t of o.flat ? room.things || [] : []) if (t.m && room.work.wardrobe && Math.abs((((t.a % 360) + 360) % 360) - [0, 270, 180, 90][i]) < 1) { // fitted wardrobes, on the wall they stand against
    const c = [t.x, t.y, room.l - t.x, room.w - t.y][i], n = Math.max(2, Math.round(t.w / 2)), x = (c - t.w / 2) * k, y = Y(t.h), w = t.w * k; g.save(); g.shadowColor = 'rgba(30,24,14,.5)'; g.shadowBlur = k * .3; g.fillStyle = t.c || '#8a5a36'; g.fillRect(x, y, w, t.h * k); g.restore(); if (A.wood) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; g.fillStyle = pat(g, A.wood, 4, k); g.fillRect(x, y, w, t.h * k); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } g.fillStyle = 'rgba(30,20,10,.6)'; for (let d = 1; d < n; d++) g.fillRect(x + d * w / n - 1, y, 2, t.h * k); g.fillStyle = '#d9d2c2'; for (let d = 0; d < n; d++) g.fillRect(x + (d + (d % 2 ? .1 : .84)) * w / n, y + t.h * k * .48, Math.max(2, k * .08), k * .7); }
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
export function drawFlat(cv, A, kind, r, o) { // floor and ceiling pieces: o.k pixels per foot, o.p how much is finished
  const l = r.l, w = r.w, k = o.k, W = Math.max(2, Math.round(l * k)), H = Math.max(2, Math.round(w * k)), full = (c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }, tint = r.tint || {}; cv.width = W; cv.height = H; const g = cv.getContext('2d');
  if (kind === 'floor') {
    const f = floorOf(r), [n, ft, c] = FLOORS[f], lay = (n, ft, c) => { full(A[n] ? pat(g, A[n], ft, k) : '#cfc4ae'); g.globalCompositeOperation = 'multiply'; full(c); g.globalCompositeOperation = 'source-over'; };
    lay('wall', 5, '#a39c8e'); const x = o.p >= 1 || f === 'bare' ? W : Math.round(l * o.p / 2) * 2 * k; if (x > 0 && f !== 'bare') { g.save(); g.beginPath(); g.rect(0, 0, x, H); g.clip(); lay(n, ft, tint.f || c); g.restore(); } else if (tint.f) lay('wall', 5, tint.f);
    if (o.old && f !== 'bare' && !r.work.floor_tile && !tint.f) full('#7d7462', .34); // an old floor nobody worked on
    if (r.work.waterproof) { full('#26342c', .38); g.strokeStyle = 'rgba(240,179,35,.85)'; g.lineWidth = Math.max(1.5, k * .1); g.setLineDash([k * .6, k * .4]); g.strokeRect(k * .4, k * .4, W - k * .8, H - k * .8); g.setLineDash([]); }
  } else {
    full(A.wall ? pat(g, A.wall, 6, k) : '#cfc4ae'); const p = tint.c || r.work.false_ceiling ? 1 : r.work.ceiling_paint ? o.p : 0; if (p > 0) { full('#fbf9f3', .35 + .5 * p); if (tint.c) { g.globalCompositeOperation = 'multiply'; full(tint.c); g.globalCompositeOperation = 'source-over'; } }
    if (r.work.false_ceiling) { const e = Math.min(l, w) * .16 * k; g.fillStyle = 'rgba(255,240,205,.55)'; g.fillRect(e - k * .22, e - k * .22, W - 2 * e + k * .44, H - 2 * e + k * .44); g.save(); g.beginPath(); g.rect(e, e, W - 2 * e, H - 2 * e); g.clip(); full('rgba(110,96,74,.2)'); g.restore(); const nx = Math.max(2, Math.round(l / 4)), ny = Math.max(2, Math.round(w / 4)), dot = (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, k * .8); q.addColorStop(0, 'rgba(255,250,232,1)'); q.addColorStop(.28, 'rgba(255,244,214,.9)'); q.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = q; g.fillRect(x - k, y - k, 2 * k, 2 * k); }; for (let a = 0; a < nx; a++) for (const y of [e / 2, H - e / 2]) dot((a + .5) * W / nx, y); for (let a = 1; a < ny - 1; a++) for (const x of [e / 2, W - e / 2]) dot(x, (a + .5) * H / ny); }
  }
  if (o.fix) { g.strokeStyle = 'rgba(164,60,34,.5)'; g.lineWidth = k * .34; for (let x = -H; x < W + H; x += k * 1.15) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); } }
  g.globalCompositeOperation = 'multiply'; for (const [a, b, c, d] of [[0, 0, k * 1.8, 0], [W, 0, W - k * 1.8, 0], [0, 0, 0, k * 1.8], [0, H, 0, H - k * 1.8]]) { const q = g.createLinearGradient(a, b, c, d); q.addColorStop(0, 'rgba(58,46,30,.34)'); q.addColorStop(1, 'rgba(58,46,30,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); } g.globalCompositeOperation = 'source-over';
}
