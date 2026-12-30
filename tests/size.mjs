// A made-up box room seen from its corners: the maths must give its size back, from one photo or four, even when a bed hides the floor.
import { land, lens, shot, solve } from '../web/js/size-core.js';
const pic = (L, Wd, H, eye, tilt, turn, W = 294, Ht = 392, f35 = 26) => { const f = lens(W, Ht, f35), d = new Float32Array(W * Ht), c = Math.cos(tilt), s = Math.sin(tilt), a = Math.atan2(Wd - 1, L - 1) + turn, ca = Math.cos(a), sa = Math.sin(a); for (let y = 0, i = 0; y < Ht; y++) for (let x = 0; x < W; x++, i++) { const u = (x + .5 - W / 2) / f, v = -(y + .5 - Ht / 2) / f, py = v * c + -1 * s * -1 * -1, pz = v * s * -1 + -c, X = u * ca - pz * sa, Z = u * sa + pz * ca; let t = 1e9; if (py < 0) t = -eye / py; if (py > 0) t = (H - eye) / py; if (Z < 0) t = Math.min(t, -(L - 1) / Z); if (X > 0) t = Math.min(t, (Wd - 1) / X); if (Z > 0) t = Math.min(t, 1 / Z); if (X < 0) t = Math.min(t, -1 / X); d[i] = t * .53; } return [d, W, Ht, f]; };
let bad = 0; const off = (r, l, w, h, e) => !r.ok || Math.abs(r.l / l - 1) > e || Math.abs(r.w / w - 1) > e || Math.abs(r.h / h - 1) > e;
for (const [l, w, h] of [[14, 11, 10], [10, 8, 9.5], [18, 13, 10.5]]) {
  const S = [0, 1, 2, 3].map(i => shot(...(i % 2 ? pic(l, w, h, 5, .12, 0) : pic(w, l, h, 5, .12, 0)))), one = solve([S[1]]), four = solve(S); if (off(one, l, w, h, .07)) { bad++; console.log('one', l, w, h, one); } if (off(four, l, w, h, .05) || four.sure < 2) { bad++; console.log('four', l, w, h, four); }
  const typed = solve([S[1]], 5, { l: l * 1.1 }); if (Math.abs(typed.l / (l * 1.1) - 1) > .03) { bad++; console.log('a typed side is kept', typed); }
  const c = four.cams.find(c => c.i === 1), p = land(c, .5, .52, 294, 392, lens(294, 392, 26), four.l, four.w, four.turn); if (!(p[0] >= 0 && p[0] <= four.l && p[1] >= 0 && p[1] <= four.w)) { bad++; console.log('land', p); }
}
if (solve([shot(new Float32Array(294 * 392).fill(3), 294, 392, 300)]).ok) { bad++; console.log('a bare wall gave a size'); }
if (bad) process.exit(1); console.log('room size from photos: maths right');

// a thing marked in a photo must land on the wall and spot where it stands
{ const { locate, gather } = await import('../web/js/spotting.js'); const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o = { l: 14, w: 11, h: 9, cams: [{ i: 0, q: 1, ff: 1, R: I, v: [0, 0, 0, 5, 1, 5] }, { i: 1, q: 3, ff: 1, R: I, v: [0, 0, 0, 5, 1, 6] }], shot: () => ({ W: 800, H: 600, f: 400 }) };
  // corner 1 looks along the length, its right hand is down the plan. A picture on wall B from 3 to 5 ft, 5 to 7 ft high, is 13 ft ahead.
  const u = y => .5 + (y - 5) / 13 * 400 / 800, v = z => .5 - (z - 5) / 13 * 400 / 600, a = locate(o, 0, 'painting', [u(3), v(7), u(5), v(5)]); if (a.wall !== 1 || Math.abs(a.s - 4) > .05 || Math.abs(a.w - 2) > .05 || Math.abs(a.z - 5) > .05) throw Error('picture on the wrong spot ' + JSON.stringify(a));
  const b = locate(o, 1, 'painting', [.45, v(7), .55, v(5)]); if (b.wall !== 3) throw Error('the opposite corner must see the opposite wall'); const g = gather(o, [{ i: 0, k: 'ac', box: [u(3), v(8.4), u(6), v(7.4)] }]); if (g.length !== 1 || Math.abs(g[0].s - 4.5) > .1) throw Error('ac'); console.log('things marked in photos land where they stand'); }
