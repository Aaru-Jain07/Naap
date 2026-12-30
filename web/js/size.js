// "How big is this room?" from one to four photos, inside this browser. Nothing is sent out.
import { focal, land } from './size-core.js';
export { focal };
let w, seq = 0; const wait = new Map();
const ask = (m, T) => { if (!w) { w = new Worker(new URL('./size-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const { id, r, err } = e.data, f = wait.get(id); wait.delete(id); err ? f?.[1](Error(err)) : f?.[0](r); }; w.onerror = e => { for (const f of wait.values()) f[1](Error(e.message || 'worker')); wait.clear(); w = null; }; } const id = ++seq; return new Promise((a, z) => { wait.set(id, [a, z]); w.postMessage({ ...m, id }, T || []); }); };
/** Looks at one photo p {bmp, f35}. Fills p.key and p.shot {ok, why, W, H, f, walls}. */
export async function readShot(p, f35 = p.f35) { // p.D: furniture already recognised in it
  if (p.shot) return p.shot; const b = p.bmp, k = 518 / Math.max(b.width, b.height), W = Math.max(14, Math.round(b.width * k / 14) * 14), H = Math.max(14, Math.round(b.height * k / 14) * 14), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, W, H); const px = g.getImageData(0, 0, W, H).data; p.key = ++seq; return p.shot = await ask({ op: 'look', key: p.key, px, W, H, f35, boxes: (p.D || []).map(({ n, x, y, w, h }) => ({ n, x, y, w, h })) }, [px.buffer]);
}
const q = v => Math.round(v * 4) / 4;
/** ps: up to four photos, clockwise by corner, gaps allowed. know: sizes already measured. -> {ok, why, l, w, h, sure, n, walls: [4 colours], find(i, u, v) -> [x, y]} */
export async function solveRoom(ps, eye = 5, know = {}) {
  const L = ps.map(p => p?.shot ? p : null); if (!L.some(Boolean)) return null; const r = await ask({ op: 'solve', keys: L.map(p => p?.shot.ok ? p.key : null), eye, know, free: L.some(p => p && !p.f35) }); if (!r.ok) return { ok: false, why: L.find(p => p && !p.shot.ok)?.shot.why || 'corner' };
  const o = { ...r, l: know.l || q(r.l), w: know.w || q(r.w), h: know.h || q(r.h) }, C = [[], [], [], []]; L.forEach((p, i) => { if (p?.shot.ok) p.shot.walls.forEach((c, k) => c && C[(i + r.turn + k) % 4].push(c)); }); o.walls = C.map(c => c[0] || ''); o.lens = !L.some(p => p && !p.f35);
  o.find = (i, u, v) => { const c = r.cams.find(c => c.i === i), s = L[i]?.shot; return c && s ? land(c, u, v, s.W, s.H, s.f, o.l, o.w, r.turn) : null; }; return o;
}
