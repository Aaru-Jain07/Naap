// The room. Walls are real shapes with holes for doors and windows. A wall gets its paint when both sides agree on its size.
import * as T from 'three';
import { wall as wallArea, wallLen } from './measure.js';

const TH = 0.42, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d);

function tapeTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f4bd1f'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#1b1a16';
  for (let i = 0; i <= 24; i++) g.fillRect(i * 512 / 24, 0, 3, i % 12 === 0 ? 64 : i % 6 === 0 ? 34 : 18);
  const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

const NOISE = `
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.3)*.3+ns(p*5.1)*.15;}`;

// Plaster, paint and tiles in one surface. Coordinates are in feet, so tiles and brush marks are the right size.
function surfaceMaterial(tex, o) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .9, metalness: 0, normalMap: tex.n, normalScale: new T.Vector2(.55, .55) });
  m.userData.u = {
    uSize: { value: new T.Vector2(o.w, o.h) }, uPlaster: { value: tex.d }, uBare: { value: new T.Color(css('--bare', '#cfc8bb')) },
    uPaint: { value: new T.Color(css('--paint', '#7fa08c')) }, uTile: { value: new T.Color(css('--tile', '#e9ece8')) }, uAsk: { value: new T.Color(css('--ask', '#b8452e')) },
    uP: { value: 0 }, uTP: { value: 0 }, uTileH: { value: 0 }, uFix: { value: 0 }, uTFix: { value: 0 }, uHot: { value: 0 }, uFloor: { value: o.floor ? 1 : 0 }, uTileOn: { value: 0 }, uPaintOn: { value: 1 }, uGhost: { value: 0 },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ft;varying vec2 vFt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFt=ft;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFt;uniform vec2 uSize;uniform sampler2D uPlaster;uniform vec3 uBare,uPaint,uTile,uAsk;uniform float uP,uTP,uTileH,uFix,uTFix,uHot,uFloor,uTileOn,uPaintOn,uGhost;float gRough=.92;${NOISE}`)
      .replace('#include <map_fragment>', `
      vec3 pl=texture2D(uPlaster,vFt/7.).rgb;float lum=dot(pl,vec3(.333));float v=fb(vFt*.55),fine=fb(vFt*3.);
      vec3 bare=uBare*(.78+.34*lum)*(.9+.16*v);
      vec2 q=vFt/uSize;
      bool inTile=uTileOn>.5&&(uFloor>.5||vFt.y<uTileH);
      vec3 col=bare;
      if(inTile){
        vec2 ts=uFloor>.5?vec2(2.):vec2(1.,2.);vec2 g=vFt/ts;vec2 id=floor(g),f=fract(g);
        vec2 e=min(f,1.-f)*ts;float d=min(e.x,e.y);float j=smoothstep(.012,.035,d);
        vec3 t=uTile*(.93+.1*hs(id))*(.96+.07*fb(vFt*1.7+id*3.));
        float order=(id.x+hs(id)*1.5+id.y*.35)/((uSize.x/ts.x)+2.);float on=smoothstep(order-.02,order+.05,uTP*1.12);
        vec3 lay=mix(vec3(.42,.40,.37),t,j);col=mix(bare,lay,on);gRough=mix(.92,mix(.8,.22,j),on);
        if(uTFix>0.){float st=step(.5,fract((vFt.x+vFt.y)*.6));col=mix(col,uAsk,(.18+.5*st)*uTFix);}
      }else if(uPaintOn>.5){
        float lane=floor(vFt.x/.75);float x=(vFt.x+.35*sin(vFt.y*2.1+lane)+.5*fb(vec2(lane*7.,vFt.y*.8)))/ (uSize.x+1.2);
        float edge=smoothstep(x-.004,x+.012,uP*1.06)*step(.002,uP);float wet=smoothstep(.10,0.,uP*1.06-x)*edge*(1.-step(.999,uP));
        vec3 p=uPaint*(.95+.07*fine)*(.965+.05*smoothstep(.0,.5,abs(fract(vFt.x/.75)-.5)));
        col=mix(bare,p,edge);gRough=mix(.92,mix(.62,.3,wet),edge);
        if(uFix>0.){float st=step(.5,fract((vFt.x+vFt.y)*.6));col=mix(col,uAsk,(.18+.5*st)*uFix);}
      }
      vec2 ed=min(vFt,uSize-vFt);float ao=uFloor>.5?mix(.55,1.,smoothstep(0.,2.4,min(ed.x,ed.y))):mix(.66,1.,smoothstep(0.,1.9,ed.x))*mix(.6,1.,smoothstep(0.,1.6,vFt.y));
      col*=mix(1.,ao,.85);
      col=mix(col,col*1.12+vec3(.03),uHot);
      diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;');
  };
  return m;
}

function wallGeometry(ln, h, openings) {
  const s = new T.Shape([new T.Vector2(0, 0), new T.Vector2(ln, 0), new T.Vector2(ln, h), new T.Vector2(0, h)]);
  for (const o of openings) {
    const a = o.x, b = o.x + o.w, y0 = Math.max(.01, o.y), y1 = Math.min(h - .05, o.y + o.h);
    s.holes.push(new T.Path([new T.Vector2(a, y0), new T.Vector2(a, y1), new T.Vector2(b, y1), new T.Vector2(b, y0)]));
  }
  const g = new T.ExtrudeGeometry(s, { depth: TH, bevelEnabled: false });
  const p = g.attributes.position, ft = new Float32Array(p.count * 2), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { ft[i * 2] = p.getX(i); ft[i * 2 + 1] = p.getY(i); uv[i * 2] = p.getX(i) / 7; uv[i * 2 + 1] = p.getY(i) / 7; }
  g.setAttribute('ft', new T.BufferAttribute(ft, 2)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}

// Put openings side by side so they never overlap
export function place(room, i) {
  const ln = wallLen(room, i), list = (room.openings || []).filter(o => o.wall === i), tot = list.reduce((a, o) => a + o.w, 0);
  const gap = Math.max(.15, (ln - tot) / (list.length + 1)); let x = gap;
  return list.map(o => { const w = Math.min(o.w, ln - .3), r = { ...o, w, x: Math.min(x, ln - w - .1), y: o.type === 'door' ? 0 : Math.min(3, Math.max(.4, room.h - o.h - .5)) }; x += o.w + gap; return r; });
}

export class RoomView {
  constructor(box, opt = {}) {
    this.box = box; this.opt = opt; this.yaw = opt.yaw ?? .72; this.pitch = opt.pitch ?? .62; this.zoom = opt.zoom ?? 1; this.auto = !!opt.auto; this.walls = []; this.goal = {}; this.labels = []; this.need = 3; this.t0 = performance.now();
    const R = this.R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio, opt.dpr || 1.75)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = opt.exposure || 1.28;
    box.prepend(R.domElement); R.domElement.className = 'gl'; R.domElement.setAttribute('aria-hidden', 'true');
    this.S = new T.Scene(); this.C = new T.PerspectiveCamera(30, 1, .5, 400); this.G = new T.Group(); this.S.add(this.G);
    this.lab = document.createElement('div'); this.lab.className = 'gl-labels'; box.append(this.lab);
    this.light(); this.textures(); this.events();
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(box); this.size();
    this.io = new IntersectionObserver(e => { this.seen = e[0].isIntersecting; this.wake(); }); this.io.observe(box); this.seen = true;
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  wake(n = 3) { this.need = Math.max(this.need, n); }
  textures() {
    const L = new T.TextureLoader(), f = (u, s) => { const t = L.load(u, () => this.wake(5)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (s) t.colorSpace = T.SRGBColorSpace; return t; };
    this.tex = { d: f('/tex/plaster.webp', 1), n: f('/tex/plaster_n.webp') }; this.tapeTex = tapeTexture();
  }
  light() {
    const env = new T.Scene(); env.background = new T.Color(0x9aa4a6);
    const pan = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    pan('#fff3df', 7, 9, 6, 6, 7, 5); pan('#cfe0ee', 3.2, 12, 8, -9, 4, -3); pan('#c9b79a', 1.1, 20, 20, 0, -6, 0);
    const pm = new T.PMREMGenerator(this.R); this.S.environment = pm.fromScene(env, .05).texture; this.S.environmentIntensity = .42; pm.dispose();
    const sun = this.sun = new T.DirectionalLight('#ffe9c8', 3.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.blurSamples = 16; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; this.S.add(sun, sun.target);
    this.S.add(new T.HemisphereLight('#e8f1f4', '#a68f73', .34));
  }
  size() { const w = this.box.clientWidth || 300, h = this.box.clientHeight || 300; this.R.setSize(w, h, false); this.C.aspect = w / h; this.W = w; this.H = h; this.wake(4); }
  events() {
    const el = this.R.domElement; let d = null, moved = 0; const P = new T.Vector2(), ray = new T.Raycaster();
    const hit = e => { const b = el.getBoundingClientRect(); P.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height * 2 - 1)); ray.setFromCamera(P, this.C); const h = ray.intersectObjects(this.walls.filter(w => w.show > .5).map(w => w.mesh).concat(this.floor || []))[0]; return h ? h.object.userData.key : null; };
    if (this.opt.drag === false) return;
    el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
    el.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY, yaw: this.yaw, p: this.pitch }; moved = 0; el.setPointerCapture(e.pointerId); this.auto = false; });
    el.addEventListener('pointermove', e => { if (d) { moved = Math.max(moved, Math.hypot(e.clientX - d.x, e.clientY - d.y)); this.yaw = d.yaw - (e.clientX - d.x) * .008; this.pitch = Math.min(1.25, Math.max(.22, d.p + (e.clientY - d.y) * .005)); this.wake(); } });
    el.addEventListener('pointerup', e => { if (d && moved < 6 && this.opt.pick) { const k = hit(e); if (k) this.opt.pick(k); } d = null; });
    el.addEventListener('pointercancel', () => d = null);
  }
  set(room, states = {}, o = {}) {
    const key = JSON.stringify([room.id, room.l, room.w, room.h, room.tileH, room.openings, room.work]);
    if (key !== this.key) { this.key = key; this.build(room); }
    this.room = room; this.states = states;
    const col = (s, u, uf, mat, now) => { const g = mat.userData.goal; g[u] = s === 'ok' || s === 'settled' ? 1 : 0; g[uf] = s === 'fix' ? 1 : 0; };
    this.walls.forEach((w, i) => { col(states['p' + i], 'uP', 'uFix', w.mat); col(states['t' + i], 'uTP', 'uTFix', w.mat); });
    if (this.floorMat) col(states.f, 'uTP', 'uTFix', this.floorMat);
    if (this.lid) { const s = states.c; this.lid.material.color.set(s === 'ok' || s === 'settled' ? css('--paint', '#7fa08c') : s === 'fix' ? css('--ask', '#b8452e') : css('--tape', '#f2b61a')); }
    if (this.fresh) { this.jump(); this.fresh = false; } this.label = o.label; this.drawLabels(); this.wake(6);
  }
  jump() { for (const m of this.mats) for (const k in m.userData.goal) m.userData.u[k].value = m.userData.goal[k]; this.wake(); }
  build(r) {
    const same = this.rid === r.id, old = new Map(same ? this.walls.map(w => [w.i, w.mat.userData.u]) : []), oldF = same && this.floorMat?.userData.u; this.fresh = !same; this.rid = r.id; this.tapeOn = null;
    this.G.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.G.clear(); this.walls = []; this.mats = []; this.lid = null; this.holes = [];
    const g = this.G, { l, w, h } = r; g.position.set(-l / 2, 0, -w / 2);
    const keep = (m, u) => { if (u) for (const k of ['uP', 'uTP', 'uFix', 'uTFix']) m.userData.u[k].value = u[k].value; m.userData.goal = { uP: 0, uTP: 0, uFix: 0, uTFix: 0, uHot: 0 }; this.mats.push(m); return m; };
    // floor
    const fg = new T.PlaneGeometry(l, w), p = fg.attributes.position, ft = new Float32Array(p.count * 2), uv = fg.attributes.uv;
    for (let i = 0; i < p.count; i++) { ft[i * 2] = p.getX(i) + l / 2; ft[i * 2 + 1] = p.getY(i) + w / 2; uv.setXY(i, ft[i * 2] / 7, ft[i * 2 + 1] / 7); }
    fg.setAttribute('ft', new T.BufferAttribute(ft, 2));
    this.floorMat = keep(surfaceMaterial(this.tex, { w: l, h: w, floor: true }), oldF); this.floorMat.userData.u.uTileOn.value = r.work.floor_tile ? 1 : 0; this.floorMat.userData.u.uPaintOn.value = 0; this.floorMat.userData.u.uBare.value.set(css('--floor', '#a79c8b'));
    const F = this.floor = new T.Mesh(fg, this.floorMat); F.rotation.x = -Math.PI / 2; F.position.set(l / 2, 0, w / 2); F.receiveShadow = true; F.userData.key = 'f'; g.add(F);
    const slab = new T.Mesh(new T.BoxGeometry(l + TH * 2, .55, w + TH * 2), new T.MeshStandardMaterial({ color: css('--cut', '#6d665b'), roughness: .95 })); slab.position.set(l / 2, -.29, w / 2); slab.receiveShadow = true; g.add(slab);
    if (!this.ground) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), q = x.createRadialGradient(128, 128, 20, 128, 128, 128); q.addColorStop(0, 'rgba(20,24,20,.62)'); q.addColorStop(.55, 'rgba(20,24,20,.3)'); q.addColorStop(1, 'rgba(20,24,20,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); this.ground = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); this.ground.rotation.x = -Math.PI / 2; this.S.add(this.ground); }
    this.ground.scale.set(l * 1.75, w * 1.75, 1); this.ground.position.set(l * .06, -.6, w * .08);
    // walls: 0 back, 1 right, 2 front, 3 left. Each group stands with its inside face at z=0 looking to +z
    const pose = [[0, 0, 0], [l, 0, -Math.PI / 2], [l, w, Math.PI], [0, w, Math.PI / 2]], nrm = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let i = 0; i < 4; i++) {
      const ln = wallLen(r, i), op = place(r, i), G = new T.Group(); G.position.set(pose[i][0], 0, pose[i][1]); G.rotation.y = pose[i][2];
      const m = keep(surfaceMaterial(this.tex, { w: ln, h }), old.get(i)), u = m.userData.u; u.uTileH.value = r.tileH || 0; u.uTileOn.value = r.work.wall_tile && r.tileH ? 1 : 0; u.uPaintOn.value = r.work.wall_paint ? 1 : 0;
      const cut = new T.MeshStandardMaterial({ color: css('--cut', '#6d665b'), roughness: .95 });
      const mesh = new T.Mesh(wallGeometry(ln, h, op), [m, cut]); mesh.position.z = -TH; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.key = 'p' + i; G.add(mesh);
      for (const o of op) G.add(this.opening(o));
      const sk = r.tileH ? null : new T.Mesh(new T.BoxGeometry(1, .33, .06), new T.MeshStandardMaterial({ color: css('--skirt', '#8d7a63'), roughness: .5 }));
      if (sk) { let x = 0; for (const o of [...op.filter(o => o.type === 'door'), { x: ln, w: 0 }]) { const n = o.x - x; if (n > .05) { const k = sk.clone(); k.scale.x = n; k.position.set(x + n / 2, .165, .03); k.castShadow = true; G.add(k); } x = o.x + o.w; } }
      g.add(G); this.walls.push({ i, G, mesh, mat: m, n: nrm[i], ln, show: 1, op });
    }
    if (r.work.ceiling_paint) { const e = .12, s = new T.Shape([new T.Vector2(-TH, -TH), new T.Vector2(l + TH, -TH), new T.Vector2(l + TH, w + TH), new T.Vector2(-TH, w + TH)]); s.holes.push(new T.Path([new T.Vector2(-e, -e), new T.Vector2(-e, w + e), new T.Vector2(l + e, w + e), new T.Vector2(l + e, -e)])); this.lid = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false }), new T.MeshStandardMaterial({ roughness: .6 })); this.lid.rotation.x = Math.PI / 2; this.lid.position.y = h + .14; g.add(this.lid); }
    this.props(r); this.tape();
    const big = Math.max(l, w, h); this.span = Math.hypot(l, w, h * 1.1); const s = this.sun; s.position.set(-l * .55 - 5, h + big * 1.25, w * .35 + 6); s.target.position.set(0, 0, 0); const c = s.shadow.camera, z = big * 1.05; Object.assign(c, { left: -z, right: z, top: z, bottom: -z, near: 1, far: big * 6 }); c.updateProjectionMatrix(); s.shadow.needsUpdate = true;
  }
  opening(o) {
    const g = new T.Group(), wood = new T.MeshStandardMaterial({ color: o.type === 'door' ? '#7b4f30' : '#efeae0', roughness: .45 }), fr = .16, box = (w, h, d, x, y, z, m = wood) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
    const { x, y, w, h } = o, zc = -TH / 2;
    box(fr, h, TH + .1, x + fr / 2, y + h / 2, zc); box(fr, h, TH + .1, x + w - fr / 2, y + h / 2, zc); box(w, fr, TH + .1, x + w / 2, y + h - fr / 2, zc);
    if (o.type === 'door') {
      const leaf = new T.Group(); leaf.position.set(x + fr, 0, zc); leaf.rotation.y = .0; const lw = w - fr * 2; const panel = new T.MeshStandardMaterial({ color: '#8d5c39', roughness: .38 });
      const b = (W, H, X, Y, m = panel, D = .12, Z = 0) => { const q = new T.Mesh(new T.BoxGeometry(W, H, D), m); q.position.set(X, Y, Z); q.castShadow = q.receiveShadow = true; leaf.add(q); };
      b(lw, h - fr, lw / 2, (h - fr) / 2); const inset = new T.MeshStandardMaterial({ color: '#6f4529', roughness: .5 }); b(lw * .7, h * .34, lw / 2, h * .66, inset, .06, .05); b(lw * .7, h * .3, lw / 2, h * .24, inset, .06, .05);
      const kn = new T.Mesh(new T.SphereGeometry(.09, 20, 14), new T.MeshStandardMaterial({ color: '#d2b36a', metalness: 1, roughness: .25 })); kn.position.set(lw * .88, h * .47, .13); leaf.add(kn); g.add(leaf);
    } else {
      box(w, fr, TH + .1, x + w / 2, y + fr / 2, zc); box(.07, h, .09, x + w / 2, y + h / 2, zc); box(w, .07, .09, x + w / 2, y + h * .62, zc); box(w + .3, .1, TH + .32, x + w / 2, y - .04, zc + .1);
      const gl = new T.Mesh(new T.PlaneGeometry(w - fr, h - fr), new T.MeshStandardMaterial({ color: '#cfe4ea', emissive: '#bcd8e4', emissiveIntensity: .5, roughness: .08, metalness: .1, transparent: true, opacity: .82, side: T.DoubleSide })); gl.position.set(x + w / 2, y + h / 2, zc); g.add(gl);
    }
    const mk = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: css('--ask', '#b8452e'), transparent: true, opacity: 0, depthWrite: false })); mk.position.set(x + w / 2, y + h / 2, .09); mk.userData.hole = true; g.add(mk); (this.holes ||= []).push(mk); return g;
  }
  props(r) {
    if (Math.min(r.l, r.w) < 7) return; const g = this.G, P = new T.Group(), mt = (c, ro = .6, me = 0) => new T.MeshStandardMaterial({ color: c, roughness: ro, metalness: me }), add = (geo, m, x, y, z, f) => { const b = new T.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; f && f(b); P.add(b); return b; };
    const alu = mt('#c9ccce', .32, .85), red = mt('#a8432c', .5), L = 5.6; // step ladder
    const lad = new T.Group(); for (const s of [-1, 1]) for (const f of [0, 1]) { const b = new T.Mesh(new T.BoxGeometry(.12, L, .2), alu); b.position.set(s * (.72 - .1), L / 2 * .97, f ? .85 : -.0); b.rotation.x = f ? -.17 : .13; b.castShadow = true; lad.add(b); }
    for (let k = 0; k < 6; k++) { const y = .75 + k * .83, b = new T.Mesh(new T.BoxGeometry(1.2, .07, .34), alu); b.position.set(0, y, (y - L / 2) * .13); b.castShadow = true; lad.add(b); } const top = new T.Mesh(new T.BoxGeometry(1.45, .12, .62), red); top.position.set(0, L * .975, .37); top.castShadow = true; lad.add(top);
    lad.position.set(r.l * .7, 0, r.w * .3); lad.rotation.y = -.5; P.add(lad);
    const cl = document.createElement('canvas'); cl.width = cl.height = 8; // paint buckets
    const bx = r.l * .36, bz = r.w * .42; add(new T.CylinderGeometry(.52, .44, .95, 40, 1, true), mt('#eceae4', .35), bx, .475, bz, b => b.material.side = T.DoubleSide); add(new T.CylinderGeometry(.46, .46, .02, 40), mt(css('--paint', '#7fa08c'), .16), bx, .74, bz); add(new T.CylinderGeometry(.485, .47, .34, 40, 1, true), mt(css('--paint', '#7fa08c'), .4), bx, .46, bz, b => b.scale.set(1.025, 1, 1.025)); add(new T.TorusGeometry(.52, .025, 10, 44), mt('#d9d6cd', .3), bx, .95, bz, b => b.rotation.x = Math.PI / 2);
    add(new T.BoxGeometry(1.25, .13, 1.7), mt('#3c4043', .5), bx + 1.35, .07, bz + .5, b => b.rotation.y = .35); add(new T.BoxGeometry(1.05, .03, 1.1), mt(css('--paint', '#7fa08c'), .15), bx + 1.4, .145, bz + .4, b => b.rotation.y = .35);
    const ro = new T.Group(), rl = new T.Mesh(new T.CylinderGeometry(.17, .17, .85, 28), mt(css('--paint', '#7fa08c'), .95)); rl.rotation.z = Math.PI / 2; ro.add(rl); const wire = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(.45, 0, 0), new T.Vector3(.62, 0, 0), new T.Vector3(.62, 0, .45), new T.Vector3(0, .03, .55), new T.Vector3(0, .05, 1.1)]), 50, .025, 10), alu); ro.add(wire); const hd = new T.Mesh(new T.CylinderGeometry(.075, .06, .75, 18), red); hd.rotation.x = Math.PI / 2; hd.position.set(0, .06, 1.4); ro.add(hd); ro.traverse(o => o.castShadow = true); ro.position.set(bx + 1.35, .33, bz + .55); ro.rotation.y = .35; P.add(ro);
    g.add(P);
  }
  tape() {
    const g = this.tapeG = new T.Group(); const band = new T.Mesh(new T.BoxGeometry(1, .02, .3), new T.MeshStandardMaterial({ map: this.tapeTex.clone(), roughness: .35, metalness: .15 })); band.castShadow = true; band.material.map.needsUpdate = true;
    const cs = new T.Mesh(new T.CylinderGeometry(.42, .42, .36, 40), new T.MeshStandardMaterial({ color: css('--tape', '#f2b61a'), roughness: .35 })); cs.rotation.x = Math.PI / 2; const ring = new T.Mesh(new T.TorusGeometry(.42, .06, 14, 44), new T.MeshStandardMaterial({ color: '#26241f', roughness: .6 })); cs.castShadow = true;
    g.add(band, cs, ring); g.visible = false; this.band = band; this.cs = cs; this.ring = ring; this.G.add(g); this.tapeOn = null;
  }
  measure(i) { if (i === this.tapeOn) return; this.tapeOn = i; this.tapeT = performance.now(); this.wake(90); }   // roll the tape along wall i
  holesOn(v) { this.holeGoal = v; this.wake(60); }
  drawLabels() {
    this.lab.textContent = ''; this.labels = []; if (!this.label) return;
    this.walls.forEach(w => { const t = this.label('w', w.i); if (t) this.addLabel(t, () => w.G.localToWorld(new T.Vector3(w.ln / 2, this.room.h * .87, .1)), () => w.show > .5); });
    const c = this.room.work.ceiling_paint && this.label('c'); if (c) this.addLabel(c, () => this.G.localToWorld(new T.Vector3(this.room.l * .5, this.room.h + .2, this.room.w)));
    const f = this.room.work.floor_tile && this.label('f'); if (f) this.addLabel(f, () => this.G.localToWorld(new T.Vector3(this.room.l / 2, .1, this.room.w * .72)));
  }
  addLabel(t, at, on) { const e = document.createElement(t.key ? 'button' : 'span'); e.className = 'tag ' + (t.cls || ''); e.innerHTML = t.html; if (t.key) { e.type = 'button'; e.onclick = () => this.opt.pick?.(t.key); } this.lab.append(e); this.labels.push({ e, at, on }); }
  loop(now) {
    requestAnimationFrame(this.loop); if (!this.seen || document.hidden || !this.room) return;
    const dt = Math.min(.05, (now - this.t0) / 1000); this.t0 = now; let busy = this.auto && !quiet;
    if (busy) this.yaw += dt * .07;
    for (const m of this.mats) for (const k in m.userData.goal) { const u = m.userData.u[k], g = m.userData.goal[k]; if (u.value !== g) { const sp = k === 'uP' || k === 'uTP' ? .62 : 3; u.value = quiet ? g : g > u.value ? Math.min(g, u.value + dt * sp) : Math.max(g, u.value - dt * sp * 1.8); busy = true; } }
    if (this.manual) { this.manual(now); busy = busy || this.manualBusy; }
    for (const w of this.walls) { const d = w.n[0] * Math.sin(this.yaw) + w.n[1] * Math.cos(this.yaw); const goal = d > .12 ? 0 : 1; if (Math.abs(w.show - goal) > .002) { w.show += (goal - w.show) * Math.min(1, dt * 7); busy = true; if (Math.abs(w.show - goal) < .004) w.show = goal; } w.G.children.forEach(c => { if (c.isGroup && c !== this.tapeG) c.visible = w.show > .25; }); w.G.scale.y = .035 + .965 * ease(Math.min(1, Math.max(0, w.show))); }
    if (this.holes) { const v = this.holeV || 0, g = this.holeGoal || 0; if (Math.abs(v - g) > .003) { this.holeV = v + (g - v) * Math.min(1, dt * 5); busy = true; } this.holes.forEach(m => m.material.opacity = .78 * (this.holeV || 0)); }
    if (this.tapeOn != null && this.room) { const w = this.walls[this.tapeOn], k = quiet ? 1 : ease(Math.min(1, (now - this.tapeT) / 1100)), n = Math.max(.05, w.ln * k); this.tapeG.visible = true; const i = this.tapeOn; if (this.tapeG.parent !== w.G) w.G.add(this.tapeG); this.band.scale.x = n; this.band.material.map.repeat.x = n / 2; this.band.position.set(n / 2, .05, .55); this.cs.position.set(n, .43, .55); this.ring.position.set(n, .43, .75); if (k < 1) busy = true; }
    else if (this.tapeG) this.tapeG.visible = false;
    if (busy) this.wake(); if (this.need <= 0) return; this.need--;
    const a = this.C.aspect, fov = this.C.fov * Math.PI / 180, r = this.span * .5, fit = Math.max(r / Math.sin(fov / 2), r / Math.sin(Math.atan(Math.tan(fov / 2) * a))) * (this.opt.fit || 1.02) / this.zoom;
    const cy = this.room.h * (this.opt.cy ?? .42); this.C.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * fit, cy + Math.sin(this.pitch) * fit, Math.cos(this.yaw) * Math.cos(this.pitch) * fit); this.C.lookAt(0, cy, 0);
    const sx = this.opt.shiftX || 0, sy = this.opt.shiftY || 0; if (sx || sy) this.C.setViewOffset(this.W, this.H, -sx * this.W, -sy * this.H, this.W, this.H); else this.C.clearViewOffset(); this.C.updateProjectionMatrix();
    this.R.render(this.S, this.C);
    const v = new T.Vector3(); for (const l of this.labels) { v.copy(l.at()).project(this.C); const on = !l.on || l.on(); l.e.style.opacity = on ? 1 : 0; l.e.style.pointerEvents = on && l.e.tagName === 'BUTTON' ? 'auto' : 'none'; l.e.style.transform = `translate(${((v.x + 1) / 2 * this.W).toFixed(1)}px,${((1 - v.y) / 2 * this.H).toFixed(1)}px) translate(-50%,-50%)`; }
  }
}
export const canGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
