// "How big is this room?" from one photo, inside this browser. Nothing is sent out.
export { focal, middle, rescale } from './size-core.js';
let w, seq = 0; const wait = new Map();
/** b: ImageBitmap. f35: focal length from the photo, or 0. eye: height of the phone in feet. -> {ok, why, l, w, h} in feet, rounded to 3 inches */
export function sizeOfRoom(b, f35 = 0, eye = 5) {
  if (!w) { w = new Worker(new URL('./size-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { const { id, r, err } = e.data, f = wait.get(id); wait.delete(id); err ? f?.[1](Error(err)) : f?.[0](r); }; w.onerror = e => { for (const f of wait.values()) f[1](Error(e.message || 'worker')); wait.clear(); w = null; }; }
  const k = 392 / Math.max(b.width, b.height), W = Math.max(14, Math.round(b.width * k / 14) * 14), H = Math.max(14, Math.round(b.height * k / 14) * 14), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, W, H); const px = g.getImageData(0, 0, W, H).data, id = ++seq;
  return new Promise((a, z) => { wait.set(id, [a, z]); w.postMessage({ id, px, W, H, f35, eye }, [px.buffer]); }).then(r => { const q = v => Math.round(v * 4) / 4; return r.ok ? { ok: true, ceil: r.ceil, l: q(Math.max(r.a, r.b)), w: q(Math.min(r.a, r.b)), h: q(r.h) } : { ok: false, why: r.why, raw: r }; });
}
