// Repaints photos away from the page, so the page stays smooth. Nothing is sent out. First choice: exact cut-outs of every piece; if this phone cannot run that, the simpler way by colour.
import * as O from '../vendor/eye/ort.wasm.min.mjs';
import { feed, pieces } from './cutout.js';
import { recolour, sort } from './recolour.js';
import { parts, repaint } from './repaint.js';
O.env.wasm.numThreads = 1; O.env.wasm.wasmPaths = new URL('../vendor/eye/', import.meta.url).href;
const kept = new Map(), open = n => O.InferenceSession.create(new URL(`../vendor/eye/${n}.onnx`, import.meta.url).href, { executionProviders: ['wasm'] }), F = (d, s) => new O.Tensor('float32', d, s); let see, know;
async function cut(px, W, H, tell) {
  see ||= open('cut-see'); know ||= open('cut-ask'); const A = await see, B = await know; tell(5); const { T, w, h } = feed(px, W, H), e = (await A.run({ x: F(T, [1, 3, 1024, 1024]) })).image_embeddings; tell(20);
  const mask_input = F(new Float32Array(65536), [1, 1, 256, 256]), has_mask_input = F(new Float32Array(1), [1]), point_labels = F(Float32Array.of(1, -1), [1, 2]);
  return pieces(async (x, y) => { const r = await B.run({ image_embeddings: e, point_coords: F(Float32Array.of(x, y, 0, 0), [1, 2, 2]), point_labels, mask_input, has_mask_input }); return { s: r.iou_predictions.data, m: r.low_res_masks.data }; }, w, h, { tick: (n, d) => n % 4 || tell(Math.round(20 + 78 * Math.max(n / 130, d > .9 ? (d - .9) * 9 : 0))) });
}
let line = Promise.resolve(); const work = async m => {
  const { id, key, px, W, H, lab, marks, people, made, look, main, over, at } = m; try {
    if (px) { const is = k => made.includes(k); let Q = null; try { Q = sort(px, W, H, lab, marks, people, is, await cut(px, W, H, p => postMessage({ id, p }))); } catch (x) { console.warn('cut-out', x?.message || x); } kept.set(key, { px, W, H, Q, P: Q ? null : parts(px, W, H, lab, marks, people, is) }); }
    const k = kept.get(key); if (at) { const Q = k.Q, x = Math.min(k.W - 1, at[0] * k.W | 0), y = Math.min(k.H - 1, at[1] * k.H | 0); let s = -1; for (let r = 0; Q && s < 0 && r < 9; r++) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const X = x + a, Y = y + b; if (s < 0 && X >= 0 && Y >= 0 && X < k.W && Y < k.H) s = Q.id[Y * k.W + X]; } const p = Q?.P[s]; return postMessage({ id, s, k: p?.k || '', all: p ? Q.P.map((q, i) => i === s || p.k && q.k === p.k && (p.k === 'wall' ? q.w === p.w : p.k !== 'lam' || q.m === p.m) ? i : -1).filter(i => i >= 0) : [] }); }
    const out = k.Q ? recolour(k.px, k.Q, look, main, over) : repaint(k.px, k.P, look, main); postMessage({ id, out, W: k.W, H: k.H, cut: !!k.Q }, [out.buffer]);
  } catch (x) { postMessage({ id, err: String(x?.message || x) }); }
};
onmessage = e => { line = line.then(() => work(e.data)); };
