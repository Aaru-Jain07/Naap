// Repaints photos away from the page, so the page stays smooth. Nothing is sent out.
import { parts, repaint } from './repaint.js';
const kept = new Map(); onmessage = e => { const { id, key, px, W, H, lab, marks, people, made, look, main } = e.data; try { if (px) kept.set(key, { px, P: parts(px, W, H, lab, marks, people, k => made.includes(k)) }); const k = kept.get(key), out = repaint(k.px, k.P, look, main); postMessage({ id, out, W: k.P.W, H: k.P.H }, [out.buffer]); } catch (x) { postMessage({ id, err: String(x?.message || x) }); } };
