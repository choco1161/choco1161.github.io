// 렌더러 공통: 전체 화면 패스, 텍스처 굽기, 잡음 텍스처, 후처리
import * as THREE from 'three';
import { QUAD_V, BAKE_F, SURF, DOWN_F, UP_F, FINAL_F, SKY_BAKE } from './shaders.js';
import { LAND, LAKES, CITIES, STARS } from './data.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, D2R = Math.PI / 180;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const dirLL = (la, lo, o = V()) => o.set(Math.cos(la * D2R) * Math.cos(lo * D2R), Math.sin(la * D2R), -Math.cos(la * D2R) * Math.sin(lo * D2R));
export const table = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T.at(-1)[1]; };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const qScene = new THREE.Scene(), qCam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qScene.add(quad);
export function pass(R, mat, target) { quad.material = mat; const o = R.getRenderTarget(); R.setRenderTarget(target); R.render(qScene, qCam); R.setRenderTarget(o); }
export const fsMat = (f, u = {}, defines) => new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: f, uniforms: u, defines: defines || {}, depthTest: false, depthWrite: false });

// 굽기용 잡음 표: 한 칸에 이웃한 네 값을 담는다
export const NU = { tH: { value: (() => { const n = 64, r = rng(23), v = new Uint8Array(n * n * n), d = new Uint8Array(n * n * n * 4); for (let i = 0; i < v.length; i++) v[i] = r() * 256; const at = (x, y, z) => v[((z & 63) * n + (y & 63)) * n + (x & 63)]; for (let z = 0, k = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { d[k++] = at(x, y, z); d[k++] = at(x + 1, y, z); d[k++] = at(x, y + 1, z); d[k++] = at(x + 1, y + 1, z); } const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })() }, uZ: { value: 0 } };
export function noise3D() {
  const n = 64, d = new Uint8Array(n * n * n), r = rng(11); for (let i = 0; i < d.length; i++) d[i] = r() * 256; const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// 지형 특징을 채널별로 그려 하나의 RGBA 텍스처로 묶는다
function channels(w, h, fns) {
  const out = new Uint8Array(w * h * 4); fns.forEach((fn, k) => {
    if (!fn) return; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); fn(g, w, h);
    const d = g.getImageData(0, 0, w, h).data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[((h - 1 - y) * w + x) * 4 + k] = d[(y * w + x) * 4];
  });
  const t = new THREE.DataTexture(out, w, h); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
const X = (lo, w) => (lo + 180) / 360 * w, Y = (la, h) => (90 - la) / 180 * h;
// [경도, 위도, 가로 반경°, 세로 반경°, 세기]
const blobs = L => (g, w, h) => { g.globalCompositeOperation = 'lighter'; for (const [lo, la, rx, ry, s = 1] of L) for (const k of [-w, 0, w]) { g.save(); g.translate(X(lo, w) + k, Y(la, h)); g.scale(rx / 360 * w, ry / 180 * h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1), v = Math.round(s * 255); q.addColorStop(0, `rgb(${v},${v},${v})`); q.addColorStop(.6, `rgba(${v},${v},${v},.75)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); } };
const polys = (L, cut) => (g, w, h) => {
  g.filter = `blur(${w / 900}px)`; const draw = (P, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < P.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(P[i], w), Y(P[i + 1], h)); g.fill(); };
  L.forEach(P => draw(P, '#fff')); cut.forEach(P => draw(P, '#000')); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, h);
  for (const [lo, la] of [[-180, -78], [-150, -77], [-130, -74], [-100, -73], [-75, -73], [-65, -66], [-58, -63], [-60, -70], [-62, -75], [-40, -78], [-25, -74], [0, -70], [30, -69], [55, -67], [75, -69], [90, -66], [135, -66], [160, -70], [170, -77], [180, -78]]) g.lineTo(X(lo, w), Y(la, h)); g.lineTo(w, h); g.fill();
};
const lines = L => (g, w, h) => { g.filter = `blur(${w / 420}px)`; g.lineCap = g.lineJoin = 'round'; for (const [wd, s, ...P] of L) { g.lineWidth = wd / 360 * w; const v = Math.round(s * 255); g.strokeStyle = `rgb(${v},${v},${v})`; g.beginPath(); for (let i = 0; i < P.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(P[i], w), Y(P[i + 1], h)); g.stroke(); } };
const FEAT = {
  mercury: () => channels(512, 256, [blobs([[170, 30, 24, 18, .9]]), blobs([[-60, 20, 50, 20, .6], [60, -30, 40, 20, .5]])]),
  moon: () => channels(1024, 512, [blobs([[-57, 18, 33, 38, .95], [-16, 33, 22, 20, 1], [17, 28, 17, 14, 1], [31, 8.5, 19, 14, 1], [59, 17, 10, 9, 1], [51, -8, 12, 17, .95], [8, 14, 12, 8, .75], [-5, 14, 12, 9, .7], [34, -15, 8, 8, .85], [-16, -21, 13, 10, .9], [-39, -24, 8, 7, .95], [-23, -10, 13, 9, .8], [0, 56, 32, 5, .7], [148, 27, 6, 5, .9], [-23, 7, 14, 9, .7], [-93, -19, 6, 6, .7], [129, -20, 4, 4, .9]])]),
  mars: () => channels(1024, 512, [blobs([[70, 8, 13, 17, 1], [66, -4, 12, 9, .7], [20, -5, 26, 7, .9], [-5, -5, 9, 6, .9], [-30, 45, 28, 14, .85], [-88, -27, 13, 7, .8], [-55, -30, 30, 9, .6], [130, -20, 36, 9, .85], [170, -28, 34, 8, .75], [-140, -35, 30, 9, .7], [100, 52, 40, 9, .6], [-160, 55, 40, 9, .6], [40, -20, 26, 10, .55]]), null, blobs([[-112.5, 1, 6, 6, .8], [-113, -9, 6, 6, .8], [-104.5, 11, 6, 6, .8], [147, 25, 7, 7, .7], [-110, 40, 14, 11, .3]])]),
  pluto: () => channels(1024, 512, [(g, w, h) => { g.filter = `blur(${w / 260}px)`; g.fillStyle = '#fff'; const c = X(180, w); for (const o of [0, -w]) { g.save(); g.translate(c + o, Y(18, h)); const s = w / 360; g.beginPath(); g.moveTo(-4 * s, 42 * s); g.bezierCurveTo(-26 * s, 18 * s, -28 * s, -20 * s, -10 * s, -24 * s); g.bezierCurveTo(-2 * s, -25 * s, 2 * s, -16 * s, 4 * s, -10 * s); g.bezierCurveTo(12 * s, -24 * s, 34 * s, -20 * s, 32 * s, -4 * s); g.bezierCurveTo(30 * s, 10 * s, 10 * s, 22 * s, -4 * s, 42 * s); g.fill(); g.restore(); } }, blobs([[95, -8, 60, 13, 1], [130, -12, 30, 12, .9], [-90, -8, 40, 10, .7], [-20, -6, 40, 9, .6]]), blobs([[173, -22, 6, 6, .9]])]),
  venus: () => channels(1024, 512, [blobs([[5, 66, 34, 11, .9], [100, -5, 60, 11, .85], [150, 0, 30, 10, .7], [-150, 5, 30, 12, .8], [-77, 25, 14, 12, .8], [0, -30, 20, 14, .5], [-75, -25, 12, 10, .6]]), blobs([[3, 65, 9, 4, 1], [-165, 0, 6, 5, 1], [-162, 8, 7, 6, .9], [160, -10, 9, 6, .7]])]),
  earth: () => channels(2048, 1024, [polys(LAND, LAKES), blobs([[-42, 72, 24, 13, 1], [-38, 78, 24, 8, 1], [-75, 78, 12, 5, .5], [58, 76, 6, 4, .5], [-18, 65, 3, 1.3, .6], [0, -90, 720, 20, 1], [120, -80, 80, 12, 1], [-60, -72, 10, 7, .8]]), blobs([[5, 24, 28, 11, 1], [26, 24, 14, 11, 1], [-10, 23, 12, 9, .9], [46, 24, 14, 11, 1], [56, 32, 11, 7, .8], [62, 41, 14, 8, .75], [83, 39, 11, 5, 1], [103, 42, 15, 6, .85], [70, 27, 8, 6, .7], [133, -25, 20, 10, .95], [122, -27, 9, 8, .8], [21, -24, 9, 8, .7], [15, -22, 4, 9, .8], [-112, 33, 10, 8, .75], [-105, 28, 8, 7, .65], [-110, 41, 9, 6, .55], [-70, -23, 4, 12, 1], [-68, -44, 7, 9, .7], [48, 8, 7, 8, .7], [90, 34, 16, 5, .7], [38, -1, 6, 8, .35], [100, 47, 24, 5, .45], [55, 48, 28, 5, .45], [-101, 40, 9, 12, .35], [20, 16, 34, 5, .55]]), lines([[3.4, .9, 72, 35, 80, 31, 88, 28, 96, 29], [8, .5, 80, 34, 92, 34, 98, 33], [3, .45, 70, 40, 80, 42, 92, 46, 100, 50], [2.6, .65, -73, 4, -78, -4, -76, -11, -69, -17, -67, -24, -70, -33, -71, -44, -73, -51], [4, .55, -150, 63, -138, 60, -124, 52, -116, 46, -108, 39, -106, 34], [1.6, .55, 6, 45, 10, 46.6, 15, 47], [2, .45, 42, 43, 47, 41], [3, .4, 45, 36, 52, 32], [3, .45, 37, 10, 39, 7, 36, 1], [1.2, .4, 128.7, 38, 129, 36.5], [1.4, .45, 137, 35.5, 139, 37], [2, .3, 59, 66, 59, 52], [2, .35, 170, -44, 171, -43], [3, .4, 130, 66, 140, 64]])])
};
const cities = () => channels(2048, 1024, [(g, w, h) => { g.globalCompositeOperation = 'lighter'; const r = rng(5), dot = (x, y, s, a) => { const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, 2 * s, 2 * s); }; for (let i = 0; i < CITIES.length; i += 3) { const x = X(CITIES[i], w), y = Y(CITIES[i + 1], h), s = CITIES[i + 2]; dot(x, y, s * .75, .9); dot(x, y, s * 2.2, .22); for (let k = 0; k < s * 14; k++) { const a = r() * 6.28, d = (r() * r()) * s * 9; dot(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, .6 + r() * .9, .3); } } }]);
// 위도별 색 띠
function bands(st) { const c = document.createElement('canvas'); c.width = 1024; c.height = 1; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 1024, 0); st.forEach(([la, col]) => q.addColorStop((la + 90) / 180, col)); g.fillStyle = q; g.fillRect(0, 0, 1024, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }
const PAL = {
  jupiter: () => bands([[-90, '#7f8588'], [-70, '#8e8d8a'], [-55, '#a89a8c'], [-50, '#cdbfae'], [-44, '#a48672'], [-39, '#d8cab7'], [-34, '#b89a80'], [-30, '#ebe0cf'], [-24, '#e6d3ba'], [-20, '#a9643e'], [-15, '#95542f'], [-10, '#b87a50'], [-7, '#efe3cf'], [0, '#f5ecdc'], [5, '#ecdcc2'], [7, '#9aa0a8'], [9, '#8f4a29'], [14, '#a55a34'], [18, '#c9976c'], [21, '#f0e6d6'], [26, '#d9c3a6'], [29, '#a9805f'], [33, '#ddd0be'], [40, '#ab957f'], [46, '#c9bcac'], [58, '#93908c'], [72, '#848a90'], [90, '#6f7880']]),
  saturn: () => bands([[-90, '#b9a878'], [-60, '#cdb886'], [-45, '#dcc797'], [-32, '#cdb07c'], [-20, '#e7d3a4'], [-8, '#f3e4bd'], [0, '#f8ecc9'], [9, '#efdcae'], [17, '#dfc48f'], [26, '#e9d5a6'], [35, '#cfb482'], [44, '#dac799'], [56, '#c0b083'], [70, '#a9a57f'], [90, '#8f9674']])
};
const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
export function bake(R, id, w, feat) {
  const rt = half(w, w / 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, anisotropy: 4 });
  const key = { venusRadar: 'venus', earth2: 'earth' }[id] || id; const cache = bake.c ||= {}; const F = FEAT[key] ? cache[key] ||= FEAT[key]() : null, P = PAL[id] ? PAL[id]() : id === 'earth2' ? cities() : null;
  const m = fsMat(BAKE_F(SURF[id]), { ...NU, tF: { value: F }, tP: { value: P } }); pass(R, m, rt); m.dispose(); P?.dispose(); return rt.texture;
}

// 황도 좌표계 변환
export function eq2ecl(ra, de) { const a = ra * 15 * D2R, d = de * D2R, e = 23.44 * D2R, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d); return V(x, -y * Math.sin(e) + z * Math.cos(e), -(y * Math.cos(e) + z * Math.sin(e))); }
export const GAL_N = eq2ecl(12.857, 27.13), GAL_C = eq2ecl(17.761, -29.0);
const bv = c => { const t = clamp((c + .3) / 2.1); return new THREE.Color().setRGB(lerp(.62, 1, smooth(0, .4, t)), lerp(.76, t > .5 ? .62 : .93, smooth(0, 1, t) * .8 + .2), lerp(1.25, .38, t)); };
export function makeSky(R, q) {
  const grp = new THREE.Group(), r = rng(77), pos = [], col = [], siz = [];
  const add = (v, mag, c) => { pos.push(v.x, v.y, v.z); const f = Math.pow(2.512, -(mag - 2)) * .8, s = clamp(1.25 + (2.6 - mag) * .5, 1, 4.6), k = clamp(f * 5 / (s * s), .12, 7); col.push(c.r * k, c.g * k, c.b * k); siz.push(s); };
  for (const [ra, de, m, c] of STARS) add(eq2ecl(ra, de), m, bv(c));
  for (let i = 0; i < 5200; i++) { let v = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (v.length() > 1 || v.length() < .1) { i--; continue; } v.normalize(); if (r() < .5) v.addScaledVector(GAL_N, -v.dot(GAL_N) * r()).normalize(); add(v, 2.6 + 3.6 * Math.pow(r(), .32), bv(r() * r() * 1.9 - .25)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(siz, 1));
  const pm = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 } }, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float sz;uniform float uPx;varying vec3 vC;void main(){vC=color;gl_PointSize=sz*uPx;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position*100.,1.);}', fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*exp(-d*d*3.6)*smoothstep(1.,.7,d),1.);}' });
  const pts = new THREE.Points(g, pm); pts.frustumCulled = false; pts.renderOrder = -90;
  const bk = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...NU, uGN: { value: GAL_N }, uGC: { value: GAL_C } }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY_BAKE, depthWrite: false }));
  const cubeOf = (size, stars) => { const s = new THREE.Scene(); s.add(bk); pm.uniforms.uPx.value = stars ? size / 760 : 1; if (stars) s.add(pts); const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const cc = new THREE.CubeCamera(.1, 200, rt); cc.update(R, s); s.clear(); return rt.texture; };
  const plain = cubeOf(q.sky, false), full = cubeOf(q.sky, true);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { t: { value: plain }, k: { value: .62 } }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position*100.,1.);}', fragmentShader: 'uniform samplerCube t;uniform float k;varying vec3 vP;void main(){gl_FragColor=vec4(textureCube(t,vP).rgb*k,1.);}' }));
  dome.frustumCulled = false; dome.renderOrder = -100; grp.add(dome, pts); return { grp, dome, pts, full, plain, px: p => { pm.uniforms.uPx.value = p; } };
}

// 낮은 해상도로 그린 뒤 배경에 까는 전체 화면 셰이더
export class Backdrop {
  constructor(frag, sky, tN, u = {}, defines) {
    this.u = { uCam: { value: new THREE.Matrix3() }, uFov: { value: new THREE.Vector2() }, uPos: { value: V() }, uT: { value: 0 }, tSky: { value: sky }, tN: { value: tN }, ...u }; this.mat = fsMat(frag, this.u, defines); this.rt = half(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fsMat('varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}', { t: { value: this.rt.texture } })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -80;
  }
  render(R, cam, w, h, scale) { w = Math.max(8, Math.round(w * scale)); h = Math.max(8, Math.round(h * scale)); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); this.u.uCam.value.setFromMatrix4(cam.matrixWorld); const t = Math.tan(cam.fov * D2R / 2); this.u.uFov.value.set(t * cam.aspect, t); pass(R, this.mat, this.rt); }
  dispose() { this.rt.dispose(); this.mat.dispose(); this.mesh.material.dispose(); }
}

export class Post {
  constructor(R, q) { this.R = R; this.n = 5; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.ms }); this.d = []; this.u = []; for (let i = 0; i < this.n; i++) { this.d.push(half(4, 4)); this.u.push(half(4, 4)); } this.dm = fsMat(DOWN_F, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }); this.um = fsMat(UP_F, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .8 } }); this.f = { px: { value: new THREE.Vector2() }, t: { value: this.rt.texture }, b: { value: null }, uBl: { value: .32 }, uEx: { value: 1 }, uT: { value: 0 }, uFade: { value: 0 }, uHeat: { value: 0 }, uFlash: { value: 0 }, uWarp: { value: 0 }, uDmg: { value: 0 }, uFlashC: { value: V(1.5, 1.7, 2) } }; this.fm = fsMat(FINAL_F, this.f); }
  size(w, h) { this.f.px.value.set(1 / w, 1 / h); this.rt.setSize(w, h); for (let i = 0; i < this.n; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.d[i].setSize(w, h); this.u[i].setSize(w, h); } }
  render(scene, cam) {
    const R = this.R; R.setRenderTarget(this.rt); R.clear(); R.render(scene, cam); let s = this.rt; const px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height);
    for (let i = 0; i < this.n; i++) { this.dm.uniforms.t.value = s.texture; px(this.dm, s); this.dm.uniforms.th.value = i ? 0 : .9; pass(R, this.dm, this.d[i]); s = this.d[i]; }
    for (let i = this.n - 2; i >= 0; i--) { this.um.uniforms.t.value = s.texture; px(this.um, s); this.um.uniforms.b.value = this.d[i].texture; pass(R, this.um, this.u[i]); s = this.u[i]; } this.f.b.value = s.texture; pass(R, this.fm, null);
  }
}
