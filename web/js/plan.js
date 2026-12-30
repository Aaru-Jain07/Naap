// The rules of a floor plan: what fits where, what blocks a door, and ready layouts. No drawing here.
import { uid } from './ui.js';
import { wallLen } from './measure.js';
import { place } from './wallart.js';
import { THINGS } from './things.js';
export const TYPES = ['hall', 'bedroom', 'kids', 'kitchen', 'dining', 'bath', 'toilet', 'pooja', 'study', 'balcony', 'utility', 'store', 'passage', 'shop'];
const RAD = Math.PI / 180, clampN = (v, a, b) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));
export const WALL_A = [0, -90, 180, 90];                                   // how far a thing turns when its back is on wall A, B, C, D
export const onWall = (r, i, s, off) => [[s, off], [r.l - off, s], [r.l - s, r.w - off], [off, r.w - s]][i];
export const along = (r, i, x, y) => [x, y, r.l - x, r.w - y][i], away = (r, i, x, y) => [y, r.l - x, r.w - y, x][i];
export function corners(t, g = 0) { const c = Math.cos(t.a * RAD), s = Math.sin(t.a * RAD), w = t.w / 2 + g, d = t.d / 2 + g; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [t.x + x * c + y * s, t.y - x * s + y * c]); }
export function reach(t) { const c = Math.abs(Math.cos(t.a * RAD)), s = Math.abs(Math.sin(t.a * RAD)); return [(t.w * c + t.d * s) / 2, (t.w * s + t.d * c) / 2]; }
export function hits(P, Q) { for (const R of [P, Q]) for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], nx = b[1] - a[1], ny = a[0] - b[0]; let p0 = 1e9, p1 = -1e9, q0 = 1e9, q1 = -1e9; for (const p of P) { const v = p[0] * nx + p[1] * ny; p0 = Math.min(p0, v); p1 = Math.max(p1, v); } for (const p of Q) { const v = p[0] * nx + p[1] * ny; q0 = Math.min(q0, v); q1 = Math.max(q1, v); } if (p1 <= q0 + 1e-6 || q1 <= p0 + 1e-6) return false; } return true; }
const rectOn = (r, i, s0, s1, d0, d1) => [[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map(([s, d]) => onWall(r, i, s, d));
export const doorZones = r => [0, 1, 2, 3].flatMap(i => place(r, i).filter(o => o.type === 'door').map(o => ({ id: o.id, wall: i, P: rectOn(r, i, o.x, o.x + o.w, 0, Math.min(o.w, 3)) })));
const solid = t => { const T = THINGS[t.k]; return T && T.on !== 'flat' && T.on !== 'ceil'; }, tall = t => [t.z || 0, (t.z || 0) + t.h];
const TUCK = { chair: ['table', 'desk', 'dine4', 'dine6', 'dresser'], officechair: ['desk'], stool: ['counter', 'dine4', 'dine6', 'dresser'] };
const may = (a, b) => TUCK[a.k]?.includes(b.k) || TUCK[b.k]?.includes(a.k);
export const crash = (a, b) => { if (!solid(a) || !solid(b) || may(a, b)) return false; const [a0, a1] = tall(a), [b0, b1] = tall(b); return a0 < b1 - .05 && b0 < a1 - .05 && hits(corners(a, -.04), corners(b, -.04)); };
/** What is wrong with a room, in plain facts: [{why, a, b}] */
export function problems(r) {
  const L = r.things || [], out = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (crash(L[i], L[j])) out.push({ why: 'over', a: L[i], b: L[j] });
  for (const z of doorZones(r)) for (const t of L) if (solid(t) && (t.z || 0) < 6 && hits(corners(t, -.04), z.P)) out.push({ why: 'door', a: t });
  for (let i = 0; i < 4; i++) for (const o of place(r, i).filter(o => o.type !== 'door')) for (const t of L) if (solid(t) && THINGS[t.k].k0 !== 'curtain' && t.k !== 'curtain' && t.k !== 'ac' && (t.z || 0) + t.h > o.y + 1 && (t.z || 0) < o.y + o.h && hits(corners(t, -.04), rectOn(r, i, o.x, o.x + o.w, 0, .6))) out.push({ why: 'win', a: t });
  return out;
}
export function inside(r, t) { const [ex, ey] = reach(t); t.x = clampN(t.x, ex, r.l - ex); t.y = clampN(t.y, ey, r.w - ey); if (2 * ex > r.l) t.x = r.l / 2; if (2 * ey > r.w) t.y = r.w / 2; t.z = Math.max(0, Math.min(t.z || 0, r.h - t.h)); return t; }
/** Move a thing to x,y. Close to a wall it turns its back to it and stands flush. */
export function moveTo(r, t, x, y, free) {
  const T = THINGS[t.k]; t.x = x; t.y = y; const wallish = T.on === 'wall';
  if (!free && T.on !== 'ceil' && T.on !== 'flat' && !T.loose) { let bi = 0, bd = 1e9; for (let i = 0; i < 4; i++) { const d = away(r, i, x, y) - (t.a === WALL_A[i] ? t.d / 2 : 0); if (d < bd) { bd = d; bi = i; } } if (wallish || bd < (t.d / 2 + .7)) { t.a = WALL_A[bi]; const s = clampN(along(r, bi, x, y), t.w / 2, wallLen(r, bi) - t.w / 2); [t.x, t.y] = onWall(r, bi, s, t.d / 2); } }
  t.x = Math.round(t.x * 12) / 12; t.y = Math.round(t.y * 12) / 12; return inside(r, t);
}
export const make = (k, o = {}) => { const T = THINGS[k]; return { id: uid(), k, x: 0, y: 0, a: 0, z: T.z || 0, w: T.w, d: T.d, h: T.h, c: '', m: !!T.fit, ...o }; };
const free = (r, t) => { const n = problems({ ...r, things: [...(r.things || []), t] }); return !n.some(p => p.a === t || p.b === t); };
/** First free place for a new thing: along the walls, then in the middle. */
export function spot(r, k, wall, at, o) {
  const T = THINGS[k], t = make(k, o); if (t.h > r.h) t.h = r.h; if (T.on === 'ceil') { t.x = r.l * (at ?? .5); t.y = r.w / 2; t.z = r.h - t.h; for (let n = 0; n < 8 && (r.things || []).some(b => THINGS[b.k]?.on === 'ceil' && Math.hypot(b.x - t.x, b.y - t.y) < 2); n++) { t.x = r.l * [.2, .8, .5, .5, .2, .8, .2, .8][n]; t.y = r.w * [.5, .5, .2, .8, .2, .2, .8, .8][n]; } return inside(r, t); }
  if (T.on !== 'flat' && !T.loose) for (const i of wall != null ? [wall, (wall + 1) % 4, (wall + 3) % 4, (wall + 2) % 4] : [0, 2, 1, 3]) { const L = wallLen(r, i); if (t.w > L + .01) continue; t.a = WALL_A[i]; const c = L * (i === wall && at != null ? at : .5), lo = t.w / 2, hi = L - t.w / 2; for (let q = 0; q <= L; q += .25) for (const g of q ? [1, -1] : [1]) { const s = c + q * g; if (s < lo - .01 || s > hi + .01) continue; [t.x, t.y] = onWall(r, i, s, t.d / 2); if (free(r, t)) return inside(r, t); } }
  t.a = 0; const cx = r.l / 2, cy = r.w / 2; if (T.on === 'flat') { t.x = cx; t.y = cy; return inside(r, t); }
  for (let q = 0; q < Math.max(r.l, r.w) / 2; q += .5) for (let n = 0; n < 16; n++) { t.x = cx + q * Math.cos(n * Math.PI / 8); t.y = cy + q * Math.sin(n * Math.PI / 8); const [ex, ey] = reach(t); if (t.x - ex < -.01 || t.y - ey < -.01 || t.x + ex > r.l + .01 || t.y + ey > r.w + .01) continue; if (free(r, t)) return T.loose ? t : Object.assign(t, { mid: true }); }
  t.x = cx; t.y = cy; return Object.assign(inside(r, t), { tight: true });
}
// What each kind of room usually has. [thing, wall, how far along, changes]
const USUAL = {
  hall: [['sofa3', 2, .5], ['tvunit', 0, .5], ['tv', 0, .5], ['armchair', 1, .7], ['rug'], ['ctable', 'mid'], ['shoerack', 3, .85], ['plant', 0, .04], ['painting', 2, .5], ['fan'], ['tube', 1, .5], ['ac', 1, .3]],
  bedroom: [['bed', 2, .5], ['bedside', 2, .1], ['bedside', 2, .9], ['wardrobe', 0, .7], ['dresser', 1, .3], ['fan'], ['tube', 1, .6], ['ac', 3, .6]],
  kids: [['bunk', 2, .2], ['desk', 0, .7], ['officechair', 'front'], ['bookshelf', 1, .5], ['wardrobe', 0, .2, { w: 4 }], ['rug'], ['fan'], ['tube', 1, .5]],
  kitchen: [['sinkunit', 0, 0], ['hobunit', 0, .7], ['chimney', 'over'], ['fridge', 2, .95], ['counter', 0, .45], ['wallcab', 0, .2], ['purifier', 1, .2], ['microwave', 1, .8], ['cylinder', 2, .1], ['tube', 2, .5]],
  dining: [['dine4', 'mid'], ['crockery', 0, .5], ['pendant'], ['fan'], ['painting', 2, .5]],
  bath: [['wc', 0, .2], ['basin', 0, .75], ['mirror', 'over'], ['shower', 2, .5], ['geyser', 2, .15], ['bucket', 2, .9], ['towel', 1, .5], ['exhaust', 1, .5]],
  toilet: [['wc', 0, .5], ['bucket', 1, .5]], pooja: [['mandir', 0, .5], ['pendant']], study: [['desk', 0, .5], ['officechair', 'front'], ['bookshelf', 2, .5], ['fan'], ['tube', 1, .5]],
  balcony: [['jhula', 'mid'], ['plant', 0, .1], ['plant', 0, .9], ['dryer', 'ceil']], utility: [['washer', 0, .2], ['utilsink', 0, .7], ['dryer', 'ceil']], store: [['almirah', 0, .2], ['rack', 0, .7]], passage: [['shoerack', 0, .3], ['tube', 0, .5]], shop: [['shopcounter', 'mid'], ['rack', 0, .3], ['rack', 0, .8], ['stool', 2, .5], ['fan'], ['tube', 2, .5]],
};
export function furnish(r) {
  r.things = []; for (const [k, w, at, o] of USUAL[r.type] || []) { let t;
    if (w === 'front') { const d = r.things.find(t => t.k === 'desk'); if (!d) continue; t = make(k); const v = [[0, 1], [-1, 0], [0, -1], [1, 0]][WALL_A.indexOf(d.a)] || [0, 1]; t.a = ((d.a + 180 + 540) % 360) - 180; t.x = d.x + v[0] * 1.7; t.y = d.y + v[1] * 1.7; inside(r, t); }
    else if (w === 'over') { const d = r.things.find(t => t.k === (k === 'chimney' ? 'hobunit' : 'basin')); if (!d) continue; t = make(k); const i = Math.max(0, WALL_A.indexOf(d.a)); t.a = d.a; [t.x, t.y] = onWall(r, i, along(r, i, d.x, d.y), t.d / 2); inside(r, t); }
    else if (w === 'mid') { t = make(k, o); const c = r.things.find(t => t.k === 'sofa3'); t.x = r.l / 2; t.y = r.w / 2; if (c && k === 'ctable') { const i = Math.max(0, WALL_A.indexOf(c.a)); t.a = c.a; [t.x, t.y] = onWall(r, i, along(r, i, c.x, c.y), c.d + 1.4 + t.d / 2); const rug = r.things.find(q => q.k === 'rug'); if (rug) { rug.a = c.a; [rug.x, rug.y] = [t.x, t.y]; inside(r, rug); } } const [ex, ey] = reach(t); if (2 * ex > r.l - 1 || 2 * ey > r.w - 1) { t = spot(r, k); } inside(r, t); if (!free(r, t)) t = spot(r, k); }
    else t = spot(r, k, w === 'ceil' ? undefined : w, at, o);
    if (!t.tight && !t.mid && (THINGS[k].on !== 'flat' || (t.w < r.l && t.d < r.w)) && (free(r, t) || THINGS[k].on === 'ceil' || THINGS[k].on === 'flat')) r.things.push(t); }
  const sk = r.things.find(t => t.k === 'sinkunit'), hb = r.things.find(t => t.k === 'hobunit'); if (sk && hb && sk.a === hb.a) { const i = WALL_A.indexOf(sk.a), a = along(r, i, sk.x, sk.y), b = along(r, i, hb.x, hb.y), g = Math.abs(b - a) - 3; if (g > .8) { const c = make('counter', { w: g, a: sk.a }); [c.x, c.y] = onWall(r, i, (a + b) / 2, 1); const cut = r.things.filter(t => crash(c, t)); if (cut.every(t => t.k === 'counter')) { r.things = r.things.filter(t => !cut.includes(t)); r.things.push(c); } } }
  return r;
}
export const WORK = { bath: { floor_tile: true, wall_tile: true, waterproof: true, ceiling_paint: true }, toilet: { floor_tile: true, wall_tile: true, waterproof: true, ceiling_paint: true }, kitchen: { floor_tile: true, wall_tile: true, wall_paint: true, ceiling_paint: true, wardrobe: true }, balcony: { floor_tile: true, waterproof: true }, bedroom: { wall_paint: true, ceiling_paint: true, floor_tile: true, skirting: true, wardrobe: true } };
const SIZE = { hall: [16, 11], bedroom: [12, 11], kids: [11, 10], kitchen: [10, 8], dining: [11, 10], bath: [8, 5], toilet: [5, 4], pooja: [5, 4], study: [9, 8], balcony: [10, 4], utility: [6, 4], store: [6, 5], passage: [8, 3.5], shop: [14, 10] };
const FLOOR = { bedroom: 'wood', study: 'wood', bath: 'grey', toilet: 'grey', balcony: 'red', utility: 'grey', pooja: 'marble' };
export function newRoom(type, name, o = {}) {
  const [l, w] = SIZE[type] || [12, 10], work = { ...(WORK[type] || { wall_paint: true, ceiling_paint: true, floor_tile: true, skirting: true }) }, wet = type === 'bath' || type === 'toilet';
  const r = { id: uid(), name, type, l, w, h: 10, tileH: work.wall_tile ? (type === 'kitchen' ? 5 : 7) : 0, proofH: 1, items: [], work, off: type === 'kitchen' ? ['t1', 't2', 't3'] : [], col: ['', '', '', ''], floor: FLOOR[type] || 'tile', px: 0, py: 0, things: [], openings: [{ id: uid(), wall: 3, type: 'door', w: wet || type === 'pooja' ? 2.5 : 3, h: 7 }], ...o };
  if (!o.openings && !['store', 'passage', 'pooja'].includes(type)) r.openings.push({ id: uid(), wall: wet ? 1 : 1, type: 'window', w: wet ? 1.5 : 4, h: wet ? 1.5 : 4 }); return r;
}
/** The carpenter's work is charged by its front size, so fitted things become the measured list. */
export const fitted = r => { if (!r.things) return r.items; r.items = r.things.filter(t => t.m && THINGS[t.k]?.fit).slice(0, 24).map(t => ({ id: t.id, w: t.w, h: t.h })); return r.items; };
/** Older jobs know nothing about a plan, and the measuring page changes sizes too: bring both sides in line. */
export function adopt(job) {
  const seen = []; if (job.rooms.every(r => !r.px && !r.py)) for (const r of job.rooms) delete r.px;
  for (const r of job.rooms) {
    r.type ||= guess(r.name); r.floor ||= FLOOR[r.type] || 'tile'; r.off ||= []; r.col ||= ['', '', '', '']; r.things ||= []; r.items ||= [];
    for (const i of r.items) { const t = r.things.find(t => t.id === i.id); if (t) { t.w = i.w; t.h = Math.min(i.h, r.h); t.m = true; } else { const n = spot(r, 'wardrobe', 0, .5, { id: i.id, w: i.w, h: i.h }); delete n.tight; delete n.mid; r.things.push(n); } }
    for (const t of r.things) { if (t.m && THINGS[t.k]?.fit && r.items.length && !r.items.some(i => i.id === t.id)) t.m = false; if (THINGS[t.k]?.on === 'ceil') t.z = Math.max(0, r.h - t.h); inside(r, t); } r.things = r.things.filter(t => THINGS[t.k]);
    if (r.px == null || r.py == null) { r.px = r.py = 0; freeSpot(seen, r); } seen.push(r); } return job;
}
export const guess = n => { n = String(n).toLowerCase(); for (const [k, re] of [['kitchen', /kitchen|rasoi|रसोई|स्वयंपाक|રસોડ|রান্না|சமையல்|వంట/], ['bath', /bath|wash|स्नान|बाथ|બાથ|স্নান|குளிய|స్నాన/], ['toilet', /toilet|wc|latrin|टॉय|शौच/], ['bedroom', /bed|बेड|शयन|બેડ|বেড|படுக்கை|పడక/], ['kids', /kid|child|बच्च|मुला/], ['dining', /dining|खाने/], ['pooja', /pooja|puja|mandir|पूजा/], ['study', /study|office|पढ़/], ['balcony', /balcon|gallery|बाल्क|गैलरी/], ['store', /store|स्टोर/], ['passage', /passage|lobby/], ['shop', /shop|dukan|दुकान/]]) if (re.test(n)) return k; return 'hall'; };
/** Drop a room beside the others, and stick rooms edge to edge while dragging. */
export function dock(rooms, r) { const O = rooms.filter(x => x !== r); let bx = 1.2, by = 1.2, dx = 0, dy = 0; const near = (a, b, m) => a < b + m; for (const o of O) { if (near(r.py, o.py + o.w, 1.5) && near(o.py, r.py + r.w, 1.5)) for (const v of [o.px + o.l - r.px, o.px - r.l - r.px, o.px - r.px, o.px + o.l - r.l - r.px]) if (Math.abs(v) < bx) { bx = Math.abs(v); dx = v; } if (near(r.px, o.px + o.l, 1.5) && near(o.px, r.px + r.l, 1.5)) for (const v of [o.py + o.w - r.py, o.py - r.w - r.py, o.py - r.py, o.py + o.w - r.w - r.py]) if (Math.abs(v) < by) { by = Math.abs(v); dy = v; } } r.px = Math.round((r.px + dx) * 12) / 12; r.py = Math.round((r.py + dy) * 12) / 12; return r; }
export const overlap = (a, b) => a.px < b.px + b.l - .05 && b.px < a.px + a.l - .05 && a.py < b.py + b.w - .05 && b.py < a.py + a.w - .05;
export function freeSpot(rooms, r) { if (!rooms.length) { r.px = r.py = 0; return r; } const x1 = Math.max(...rooms.map(o => o.px + o.l)), c = []; for (const o of rooms) c.push([o.px + o.l, o.py], [o.px, o.py + o.w], [o.px - r.l, o.py], [o.px, o.py - r.w]); let best = [x1, rooms[0].py], bs = 1e9; for (const [x, y] of c) { const q = { ...r, px: x, py: y }; if (rooms.some(o => overlap(o, q))) continue; const X0 = Math.min(x, ...rooms.map(o => o.px)), X1 = Math.max(x + r.l, x1), Y0 = Math.min(y, ...rooms.map(o => o.py)), Y1 = Math.max(y + r.w, ...rooms.map(o => o.py + o.w)), s = (X1 - X0) * (Y1 - Y0) + Math.abs((X1 - X0) - (Y1 - Y0)) * 2; if (s < bs) { bs = s; best = [x, y]; } } [r.px, r.py] = best; return r; }
// Ready homes: type, x, y, length, width, doors [wall, along], windows [wall, along, width]
const HOMES = {
  rk1: [['hall', 0, 0, 15, 11, [[3, 1.2]], [[0, 5, 5]], 'rk'], ['kitchen', 15, 0, 8, 6, [[3, 1.5]], [[1, 1.5, 3]]], ['bath', 15, 6, 8, 5, [[3, 1.2]], [[1, 1.8, 1.5]]]],
  bhk1: [['hall', 0, 4, 14, 11, [[3, 1.2], [2, 1], [0, 1]], [[0, 7, 5]]], ['balcony', 0, 0, 14, 4, [], []], ['kitchen', 14, 4, 9, 8, [[3, 2]], [[0, 3, 4]]], ['bedroom', 0, 15, 13, 11, [[0, 9.5]], [[3, 3, 5]]], ['bath', 14, 12, 9, 5, [[3, 1.3]], [[1, 1.8, 1.5]]], ['store', 13, 17, 6, 9, [[0, 1.5]], []]],
  bhk2: [['balcony', 0, 0, 17, 4, [], []], ['hall', 0, 4, 17, 12, [[3, 1.4], [2, 1], [0, 1.5]], [[0, 9, 5]]], ['kitchen', 17, 4, 11, 9, [[3, 3]], [[0, 4, 4]]], ['utility', 28, 4, 5, 9, [[3, 3]], [[1, 3, 3]]], ['passage', 13, 16, 5, 8, [[0, 1]], []], ['bedroom', 0, 16, 13, 12, [[1, 1]], [[2, 4, 5]]], ['bath', 18, 13, 5, 8, [[3, 1]], []], ['dining', 23, 13, 10, 8, [[0, 1]], [[1, 2, 4]]], ['bath', 13, 24, 5, 8, [[0, 1]], [[2, 1.8, 1.5]]], ['kids', 18, 21, 12, 10, [[3, 6.9]], [[1, 3, 4]]]],
  bhk3: [['balcony', 0, 0, 18, 4, [], []], ['hall', 0, 4, 18, 13, [[3, 1.4], [2, 1], [0, 1.5]], [[0, 9, 6]]], ['dining', 18, 4, 11, 10, [[3, 3]], [[0, 3.5, 4]]], ['kitchen', 29, 4, 11, 10, [[3, 3]], [[0, 4, 4]]], ['utility', 40, 4, 5, 10, [[3, 3]], [[1, 3.5, 3]]], ['pooja', 18, 14, 5, 4, [[2, 1]], []], ['passage', 13, 17, 5, 13, [[0, 1]], []], ['bedroom', 0, 17, 13, 13, [[1, 1.5]], [[2, 4, 5]]], ['bath', 18, 18, 9, 5.5, [[3, 1]], [[1, 2, 1.5]]], ['bedroom', 18, 23.5, 13, 11, [[3, 6]], [[2, 4, 5]]], ['bath', 31, 23.5, 5.5, 9, [[3, 5]], [[1, 4, 1.5]]], ['kids', 27, 14, 12, 9.5, [[0, .1]], [[1, 3, 4]]]],
};
/** A door joins two rooms, so it is cut out of the wall on both sides. Returns the new doors. */
export function mirror(rooms) {
  const made = []; for (const r of rooms) for (let i = 0; i < 4; i++) for (const o of place(r, i).filter(o => o.type === 'door')) { const [a, b] = [o.x, o.x + o.w].map(s => { const p = onWall(r, i, s, 0); return [p[0] + r.px, p[1] + r.py]; });
    for (const q of rooms) { if (q === r) continue; const j = (i + 2) % 4, A = [a[0] - q.px, a[1] - q.py], B = [b[0] - q.px, b[1] - q.py]; if (Math.abs(away(q, j, ...A)) > .6) continue; const s0 = Math.min(along(q, j, ...A), along(q, j, ...B)), s1 = s0 + o.w, L = wallLen(q, j); if (s0 < -.1 || s1 > L + .1) continue; if (place(q, j).some(e => e.x < s1 - .2 && s0 < e.x + e.w - .2)) continue; const n = { id: uid(), wall: j, x: Math.max(0, s0), type: 'door', w: o.w, h: Math.min(o.h, q.h) }; q.openings.push(n); made.push([q, n]); } } return made;
}
export const HOMEKEYS = Object.keys(HOMES);
export function ready(k, name) {
  const seen = {}, L = HOMES[k].map(([type, px, py, l, w, D, N]) => { seen[type] = (seen[type] || 0) + 1; const small = type === 'bath' || type === 'pooja'; return newRoom(type, name(type) + (seen[type] > 1 ? ' ' + seen[type] : ''), { px, py, l, w, openings: [...D.map(([wall, x]) => ({ id: uid(), wall, x, type: 'door', w: small ? 2.5 : 3, h: 7 })), ...N.map(([wall, x, ow]) => ({ id: uid(), wall, x, type: 'window', w: ow, h: ow < 2 ? 1.5 : 4 }))] }); });
  mirror(L); for (const r of L) { furnish(r); if (k === 'rk1' && r.type === 'hall') { r.things = r.things.filter(t => !['armchair', 'rug', 'ctable', 'painting', 'shoerack'].includes(t.k)); const t = spot(r, 'bed1', 1, .7); if (!t.tight) r.things.push(t); } fitted(r); } return L.sort((a, b) => (b.type === 'hall') - (a.type === 'hall'));
}
