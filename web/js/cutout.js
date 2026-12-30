// Cuts a room photo into its real pieces: each door, wall, drawer, pillow and slipper on its own, with exact edges. Runs on the phone itself with a small "segment anything" model (MobileSAM); the photo is not sent out.
const G = 256, N = G * G, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** RGBA -> the model's input: longest side 1024, the rest padded with zeros. */
export function feed(px, W, H) {
  const k = 1024 / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k), T = new Float32Array(3 * 1024 * 1024), M = [123.675, 116.28, 103.53], S = [58.395, 57.12, 57.375];
  for (let y = 0; y < h; y++) { const fy = clamp((y + .5) / k - .5, 0, H - 1.001), y0 = fy | 0, b = fy - y0; for (let x = 0; x < w; x++) { const fx = clamp((x + .5) / k - .5, 0, W - 1.001), x0 = fx | 0, a = fx - x0, i = (y0 * W + x0) * 4, j = i + W * 4; for (let c = 0; c < 3; c++) T[c * 1048576 + y * 1024 + x] = ((px[i + c] * (1 - a) + px[i + 4 + c] * a) * (1 - b) + (px[j + c] * (1 - a) + px[j + 4 + c] * a) * b - M[c]) / S[c]; } }
  return { T, w, h };
}
/** ask(x, y) -> {s: 4 scores, m: 4 x 256 x 256 logits} for one point in 1024 space. Points go where nothing has been cut out yet, so a room takes about a hundred questions. */
export async function pieces(ask, w, h, o = {}) {
  const gw = Math.min(G, Math.ceil(w / 4)), gh = Math.min(G, Math.ceil(h / 4)), full = gw * gh, done = new Uint8Array(N), out = [], most = o.most || 130, dist = new Float32Array(N);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) if (x >= gw || y >= gh) done[y * G + x] = 1;
  const far = () => { for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * G + x; dist[i] = done[i] ? 0 : Math.min(x ? dist[i - 1] + 1 : 1, y ? dist[i - G] + 1 : 1, x && y ? dist[i - G - 1] + 1.4 : 1, y && x < gw - 1 ? dist[i - G + 1] + 1.4 : 1); } let b = 0, q = -1; for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * G + x; if (done[i]) continue; const v = Math.min(dist[i], x < gw - 1 ? dist[i + 1] + 1 : 1, y < gh - 1 ? dist[i + G] + 1 : 1, x < gw - 1 && y < gh - 1 ? dist[i + G + 1] + 1.4 : 1, y < gh - 1 && x ? dist[i + G - 1] + 1.4 : 1); dist[i] = v; if (v > b) { b = v; q = i; } } return [b, q]; };
  for (let n = 0; n < most; n++) {
    const [r, q] = far(); if (r < 2) break; const x = q % G, y = q / G | 0, a = await ask(x * 4 + 2, y * 4 + 2); let small = null;
    for (let k = 1; k < 4; k++) { if (a.s[k] < .8) continue; const m = a.m.subarray(k * N, k * N + N), B = new Uint8Array(N); let c = 0, hi = 0, lo = 0, x0 = G, y0 = G, x1 = 0, y1 = 0; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const v = m[j * G + i]; if (v > -1) lo++; if (v > 1) hi++; if (v > 0) { B[j * G + i] = 1; c++; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; } } if (c < 12 || c > full * .8 || hi / lo < .82) continue;
      const p = { B, n: c, s: a.s[k] * (hi / lo), x0, y0, x1, y1, m: null }; if (B[q] && (!small || c < small.n)) small = p;
      let twin = null; for (const z of out) { const mn = Math.min(z.n, c), mx = Math.max(z.n, c); if (mn / mx < .75) continue; let u = 0; for (let j = Math.max(y0, z.y0); j <= Math.min(y1, z.y1); j++) for (let i = Math.max(x0, z.x0); i <= Math.min(x1, z.x1); i++) u += B[j * G + i] & z.B[j * G + i]; if (u / (mn + mx - u) > .75) { twin = z; break; } } if (twin && twin.s >= p.s) continue; p.m = m.slice(); if (twin) out[out.indexOf(twin)] = p; else out.push(p); }
    if (small) for (let i = 0; i < N; i++) if (small.B[i]) done[i] = 1; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j; if (a >= 0 && a < gw && b >= 0 && b < gh) done[b * G + a] = 1; } o.tick?.(n + 1, 1 - done.reduce((t, v) => t + !v, 0) / full);
  }
  return out.sort((a, b) => b.n - a.n);
}
