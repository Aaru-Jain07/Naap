// How light behaves on real things: it shines through leaves, cloth and lampshades, catches the edges of soft surfaces, and dances where water throws it back.
import * as T from 'three';
/** through: how much sun comes out of the far side. rim: how much the edge catches the room's light. Keeps whatever the material already does. */
export function soft(m, through = 0, rim = .05) {
  if (m.userData.soft) return m; m.userData.soft = 1; const old = m.onBeforeCompile, key = `soft${through}_${rim}`; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => { old?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{vec3 sl=directionalLights[0].direction,sc=directionalLights[0].color;float back=max(dot(-normal,sl),0.),see=pow(max(dot(geometryViewDir,-sl),0.),5.);float lit=clamp(dot(directLight.color,vec3(.333))/max(dot(sc,vec3(.333)),.001),0.,1.);vec3 warm=pow(max(diffuseColor.rgb,vec3(.001)),vec3(.8));reflectedLight.directDiffuse+=sc*warm*${through.toFixed(3)}*(back*.32+see*.7)*(.12+.88*lit);}
#endif
#if NUM_POINT_LIGHTS > 0
{vec3 pv=pointLights[0].position+vViewPosition;float pd=length(pv);reflectedLight.directDiffuse+=pointLights[0].color*diffuseColor.rgb*${(through * .3).toFixed(3)}*max(dot(-normal,pv/pd),0.)/max(pd*pd,1.);}
#endif
{float fr=pow(1.-saturate(dot(normal,geometryViewDir)),4.);reflectedLight.indirectDiffuse+=(reflectedLight.indirectDiffuse*2.2+ambientLightColor)*fr*${rim.toFixed(3)}*6.;}`); }; return m;
}
/** A true normal map out of a height picture: every bump gets a slope, so light rolls over it. */
export function normalOf(img, strength = 1.5, max = 512) {
  const w = Math.min(max, img.width), h = Math.round(img.height * w / img.width), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); const I = g.getImageData(0, 0, w, h), d = I.data, L = new Float32Array(w * h); for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; const at = (x, y) => L[((y + h) % h) * w + (x + w) % w];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = (at(x - 1, y) - at(x + 1, y) + .5 * (at(x - 1, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) - at(x + 1, y + 1))) * strength, Y = (at(x, y + 1) - at(x, y - 1) + .5 * (at(x - 1, y + 1) - at(x - 1, y - 1) + at(x + 1, y + 1) - at(x + 1, y - 1))) * strength, n = Math.hypot(X, Y, 1), i = (y * w + x) * 4; d[i] = (X / n * .5 + .5) * 255; d[i + 1] = (Y / n * .5 + .5) * 255; d[i + 2] = (1 / n * .5 + .5) * 255; d[i + 3] = 255; } g.putImageData(I, 0, 0); return c;
}
const CA = `float ca(vec2 p,float t){float s=0.;vec2 q=p;for(int i=0;i<3;i++){float a=float(i)*2.1+.5;q+=vec2(sin(q.y*1.7+t*(.7+.2*float(i))+a),cos(q.x*1.5-t*(.6+.15*float(i))+a))*.55;s+=pow(1.-abs(sin(q.x+q.y*.4+a)),7.)+pow(1.-abs(sin(q.y-q.x*.3+a*1.7)),7.);}return s*.33;}`;
/** Light thrown back by water: bright moving lines on the nearest wall and on the ceiling. */
export const ripple = { value: 0 };
export function caustic(w, h, color, k) { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: ripple, c: { value: new T.Color(color) }, k: { value: k } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: CA + 'varying vec2 u;uniform float t,k;uniform vec3 c;void main(){vec2 q=u-.5;float f=smoothstep(.5,.05,length(q));float s=ca(u*vec2(' + (w * 1.7).toFixed(2) + ',' + (h * 1.7).toFixed(2) + '),t);gl_FragColor=vec4(c*s*f*k,1.);}', toneMapped: false }), q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.renderOrder = 5; q.raycast = () => 0; q.userData.dust = 1; return q; }
