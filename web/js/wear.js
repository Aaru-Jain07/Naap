// Puts the pictures from skin.js on the 3D things.
import * as T from 'three';
import { SKIN } from './skin.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, BED = /^bed[q1]?$/;
const back = v => clamp(v < .01 ? .02 - v : v > .99 ? 1.98 - v : v, .005, .995); // past the edge the pattern runs back, as on a hem
const cloth = new Map(); export function skinOf(id) { const s = SKIN.get(id); if (!s?.c) return null; let m = cloth.get(id); if (!m) { const t = new T.CanvasTexture(s.c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m = new T.MeshBasicMaterial({ map: t, toneMapped: false }); cloth.set(id, m); } return m; }
/** The picture put on a thing that stands with its back towards -z. */
export function wear(G, t) {
  const m = skinOf(t.sk); if (!m) return; let g; if (BED.test(t.k)) { // over the mattress, rounded at the edge and hanging down a little
    const w = t.w - .04, s0 = -t.d / 2 + 1.2, len = t.d / 2 - .05 - s0, drop = .62, R = .12, U = 60, V = 60, P = [], C = [], I = [], bend = a => a <= 0 ? [a, 0] : a < R * 1.57 ? [R * Math.sin(a / R), -R * (1 - Math.cos(a / R))] : [R + .01, -(a - R * 1.57) - R]; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = (i / U * 2 - 1) * (w / 2 + drop), b = j / V * (len + drop), [ox, y1] = bend(Math.abs(a) - w / 2 + R), [oz, y2] = bend(b - len + R), x = Math.abs(a) > w / 2 - R ? Math.sign(a) * (w / 2 - R + ox) : a, z = b > len - R ? s0 + len - R + oz : s0 + b, flat = Math.min(y1, y2) > -.02; P.push(x, 1.86 + Math.min(y1, y2) + (flat ? .02 * Math.sin(a * 2.1 + b) * Math.sin(b * 1.7) : 0), z); C.push(back(.5 + a / t.w), back(1 - b / (t.d - 1.2))); if (i < U && j < V) { const k = j * (U + 1) + i; I.push(k, k + U + 1, k + 1, k + 1, k + U + 1, k + U + 2); } }
    g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(C, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new T.Mesh(g, m); o.castShadow = true; o.userData.id = t.id; G.add(o); return; }
  const h = t.h, o = new T.Mesh(new T.PlaneGeometry(t.w - .02, h - .02), m); o.position.set(0, t.h / 2, t.d / 2 + .055); o.userData.id = t.id; G.add(o);
}
