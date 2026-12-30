// Runs the depth model away from the page, so the page stays smooth. Depth Anything V2 Small, indoor, metric (Apache 2.0), packed to 27 MB.
import * as O from '../vendor/eye/ort.wasm.min.mjs';
import { lens, roomSize } from './size-core.js';
let ses; O.env.wasm.numThreads = 1; O.env.wasm.wasmPaths = new URL('../vendor/eye/', import.meta.url).href;
onmessage = async e => { const { id, px, W, H, f35, eye } = e.data; try {
  ses ||= await O.InferenceSession.create(new URL('../vendor/eye/depth-room.onnx', import.meta.url).href, { executionProviders: ['wasm'] });
  const n = W * H, T = new Float32Array(n * 3), M = [.485, .456, .406], S = [.229, .224, .225]; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) T[i + c * n] = (px[i * 4 + c] / 255 - M[c]) / S[c];
  const o = await ses.run({ [ses.inputNames[0]]: new O.Tensor('float32', T, [1, 3, H, W]) }), d = o[ses.outputNames[0]]; const h = d.dims.at(-2), w = d.dims.at(-1); postMessage({ id, r: roomSize(d.data, w, h, lens(w, h, f35), eye) });
} catch (x) { postMessage({ id, err: String(x?.message || x) }); } };
