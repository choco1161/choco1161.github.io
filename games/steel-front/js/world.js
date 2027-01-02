// 전장: 지형, 강, 하늘, 식생, 도로, 다리
import * as THREE from 'three';
import { clamp, lerp, sstep, fbm, rng, box, cyl, merge, loft, sym, boxUV, rand } from './util.js';
import { T } from './textures.js';

export const SIZE = 1400, HALF = 700, PLAY = 650, N = 512, CELL = SIZE / N;
export const rz = x => 25 * Math.sin(x / 170) + 12 * Math.sin(x / 61 + 1);
const R0 = rz(0);
export const POINTS = [
  { id: 'A', name: '남촌 읍내', x: -340, z: 185, own: 1 }, { id: 'B', name: '북촌 마을', x: -340, z: -185, own: -1 },
  { id: 'C', name: '하중도', x: 0, z: R0, own: 0 },
  { id: 'D', name: '강변 상가', x: 340, z: 185, own: 1 }, { id: 'E', name: '협동농장', x: 340, z: -185, own: -1 }];
export const BASES = { 1: { x: 0, z: 565 }, [-1]: { x: 0, z: -565 } };
const mk = s => [[[0, 600], [0, 340]], [[0, 340], [-190, 290], [-340, 185]], [[0, 340], [190, 290], [340, 185]], [[-340, 185], [-340, 60]], [[340, 185], [340, 60]], [[0, 340], [-25, 110]], [[-340, 185], [-470, 260]], [[340, 185], [470, 260]]]
  .map(l => l.map(p => [s < 0 && Math.abs(p[0]) === 25 ? 25 : p[0], p[1] === 60 ? rz(p[0]) + 66 * s : p[1] * s]));
export const ROADS = [...mk(1), ...mk(-1)];
const FLATS = [[0, 565, 85, 9], [0, -565, 85, 9], [0, 340, 42, 9], [0, -340, 42, 9], ...POINTS.filter(p => p.id !== 'C').map(p => [p.x, p.z, 82, 7.2])];
export const FIELDS = [[-170, 175, 95, 60], [170, 175, 95, 60], [-170, -175, 95, 60], [170, -175, 95, 60], [-150, 430, 80, 55], [150, -430, 80, 55]];

export function rawHeight(x, z) {
  const dR = Math.abs(z - rz(x)), ax = Math.abs(x), az = Math.abs(z);
  let h = 6.5 + Math.max((fbm(x / 210 + 50, z / 210 + 50, 5, 3) - .44) * 62, -2) * sstep(70, 230, dR);
  const m = Math.max(sstep(500, 1250, ax), sstep(600, 1300, az)), rg = 1 - Math.abs(fbm(x / 520 + 9, z / 520 + 4, 6, 11) * 2 - 1);
  h += rg * rg * 250 * m * sstep(40, 420, dR) + Math.max(0, ax - 560) * .12 * sstep(60, 200, dR);
  const w = 42 + 48 * Math.exp(-((x / 130) ** 2)), t = sstep(w + 24, w - 6, dR);
  h = lerp(h, -3.9, t);
  if (ax < 140) {
    const e = (x / 78) ** 2 + ((z - R0) / 36) ** 2; h = Math.max(h, lerp(-3.9, 2.4 + fbm(x / 20, z / 20, 3) * .8, sstep(1.6, .8, e)));
    const fx = z > R0 ? -25 : 25; h = Math.max(h, lerp(-3.9, -.75, sstep(21, 12, Math.abs(x - fx))));
  }
  return h;
}
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };

export const PRESETS = {
  day: { name: '맑은 오후', sun: [-.55, .52, .42], sunC: '#ffe9c8', sunI: 5.2, zen: '#2f68b0', hor: '#bfd3e2', glow: '#ffdfb4', fog: '#b3c4d1', fogD: .00052, env: 1.35, cloud: .5, exp: 1.3, bloom: .2, haze: .0011, low: .0009, ray: .16 },
  dusk: { name: '노을', sun: [-.78, .17, .36], sunC: '#ffb077', sunI: 5.4, zen: '#3b5684', hor: '#dcb295', glow: '#ff9a58', fog: '#a99a96', fogD: .00095, env: 1.2, cloud: .52, exp: 1.3, bloom: .32, haze: .0013, low: .0022, ray: .34 },
  mist: { name: '새벽 안개', sun: [.6, .3, .5], sunC: '#ffe0c0', sunI: 2.6, zen: '#b4bec4', hor: '#ccd1d1', glow: '#ffe2bd', fog: '#b9c0c1', fogD: .0042, env: 1.2, cloud: .3, exp: 1.1, bloom: .3, haze: .004, low: .012, ray: .45 },
  night: { name: '야간 (열상 추천)', sun: [.4, .55, -.45], sunC: '#a9c1ec', sunI: 1.9, zen: '#0a1428', hor: '#2b3d55', glow: '#4a6080', fog: '#1d2a3b', fogD: .0013, env: 2.2, cloud: .5, exp: 2.1, bloom: .5, haze: .0012, low: .003, ray: .08, night: 1 },
};

export class World {
  constructor(scene, renderer, q) { this.scene = scene; this.renderer = renderer; this.q = q; this.H = new Float32Array((N + 1) ** 2); this.u = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } }; this.trees = []; this.treeGrid = new Map(); this.mounds = []; this.bridges = []; }
  async build(tick) {
    this.makeHeights(); await tick(); this.makeMask(); await tick(); this.makeTerrain(); await tick(); this.makeFar(); this.makeSky(); this.makeWater(); await tick();
    this.makeBridge(-340, []); this.makeBridge(340, [2, 3]); await tick();
  }
  makeHeights() {
    const P = N + 1, H = this.H; const segs = [];
    const fl = (x, z) => { for (const f of FLATS) if (Math.hypot(x - f[0], z - f[1]) < 6) return f[3]; if (Math.abs(x) === 340 && Math.abs(z - rz(x)) < 67) return 7.2; if (Math.abs(z) === 110) return 4.6; return Math.min(rawHeight(x, z), 12); };
    for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) segs.push([r[i], r[i + 1], fl(...r[i]), fl(...r[i + 1])]);
    this.segs = segs;
    for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF; let h = rawHeight(x, z);
      for (const f of FLATS) { const d = Math.hypot(x - f[0], z - f[1]); if (d < f[2] * 1.55) h = lerp(h, f[3] + (h - f[3]) * .06, sstep(f[2] * 1.55, f[2], d)); }
      for (const f of FIELDS) { const d = Math.max(Math.abs(x - f[0]) - f[2], Math.abs(z - f[1]) - f[3]); if (d < 26) { const c = Math.floor((x + 1000) / 38), y = 7.3 + ((c * 7) % 5) * .22; h = lerp(h, y, sstep(26, 0, d)); } }
      let bd = 1e9, bh = 0; for (const s of segs) { if (Math.min(s[0][0], s[1][0]) - 24 > x || Math.max(s[0][0], s[1][0]) + 24 < x || Math.min(s[0][1], s[1][1]) - 24 > z || Math.max(s[0][1], s[1][1]) + 24 < z) continue; const [d, t] = segD(x, z, s[0], s[1]); if (d < bd) { bd = d; bh = lerp(s[2], s[3], t); } }
      if (bd < 22) h = lerp(h, bh, sstep(22, 6, bd));
      const w = 42 + 48 * Math.exp(-((x / 130) ** 2)), dR = Math.abs(z - rz(x)); if (dR < w + 22) h = Math.min(h, Math.max(rawHeight(x, z), bd < 8 && dR > w - 2 && Math.abs(x) > 300 ? 7.2 * sstep(w - 6, w + 12, dR) : -9));
      H[j * P + i] = h;
    }
  }
  h(x, z) {
    let u = (x + HALF) / CELL, v = (z + HALF) / CELL; if (u < 0 || v < 0 || u >= N || v >= N) return rawHeight(x, z);
    const i = u | 0, j = v | 0, P = N + 1, H = this.H; u -= i; v -= j; const k = j * P + i;
    return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + P] - H[k]) * v : H[k + P + 1] + (H[k + P] - H[k + P + 1]) * (1 - u) + (H[k + 1] - H[k + P + 1]) * (1 - v);
  }
  normal(x, z, o = new THREE.Vector3()) { const e = 1.6; return o.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); }
  deckAt(x, z) { for (const b of this.bridges) if (Math.abs(x - b.x) < 5.6 && z > b.z0 && z < b.z1) return b; return null; }
  ground(x, z, y = 99) {
    let g = this.h(x, z); const b = this.deckAt(x, z);
    if (b && y > 4.5) { const s = b.spans[Math.min(5, (z - b.z0) / 22 | 0)]; if (s.state !== 'broken') g = Math.max(g, b.y + (s.state === 'temp' ? .35 : 0)); }
    for (const m of this.mounds) { const dx = x - m.x, dz = z - m.z, r2 = ((dx * m.c - dz * m.s) / m.hx) ** 2 + ((dx * m.s + dz * m.c) / m.hz) ** 2; if (r2 < 1) g += m.h * (1 - r2); }
    return g;
  }
  makeMask() {
    const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), k = S / SIZE, X = v => (v + HALF) * k;
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    g.filter = 'blur(9px)'; g.fillStyle = '#00d000'; for (const f of FLATS) { g.beginPath(); g.ellipse(X(f[0]), X(f[1]), f[2] * k * .8, f[2] * k * .72, 0, 0, 6.3); g.fill(); }
    g.filter = 'blur(1px)'; g.fillStyle = '#0000ff'; for (const f of FIELDS) g.fillRect(X(f[0] - f[2]), X(f[1] - f[3]), f[2] * 2 * k, f[3] * 2 * k);
    const line = (w, s, f) => { g.filter = f; g.strokeStyle = s; g.lineWidth = w * k; for (const r of ROADS) { g.beginPath(); r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), X(p[1]))); g.stroke(); } };
    line(15, '#00a000', 'blur(3px)'); line(8.5, '#ff0000', 'blur(.7px)'); g.filter = 'none';
    this.maskD = g.getImageData(0, 0, S, S).data; this.mask = new THREE.CanvasTexture(c); this.mask.flipY = false; this.mask.anisotropy = 2;
  }
  maskAt(x, z) { const i = clamp((x + HALF) / SIZE * 1024 | 0, 0, 1023), j = clamp((z + HALF) / SIZE * 1024 | 0, 0, 1023), k = (j * 1024 + i) * 4, d = this.maskD; return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255]; }
  terrainMat() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), U = { uMask: { value: this.mask } };
    for (const k of ['grass', 'dirt', 'rock', 'asphalt']) { U['t' + k] = { value: T[k].map }; U['n' + k] = { value: T[k].normalMap }; }
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=position;vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;varying vec3 vWN;uniform sampler2D uMask,tgrass,ngrass,tdirt,ndirt,trock,nrock,tasphalt,nasphalt;vec2 dN;float rgh;`)
        .replace('#include <map_fragment>', `{
vec2 p=vWP.xz;float dist=length(vWP-cameraPosition),farK=smoothstep(40.,260.,dist);vec3 wn=normalize(vWN);
vec3 mk=(abs(p.x)<699.&&abs(p.y)<699.)?texture2D(uMask,p/1400.+.5).rgb:vec3(0.);
vec4 g1=texture2D(tgrass,p*.21),g2=texture2D(tgrass,p*.037+.31),g3=texture2D(tgrass,p*.0061+.7);
vec4 g=mix(g1,g2,.35+.45*farK);g.rgb*=.62+g3.g*1.5;vec2 n=(${this.q.lite ? 'texture2D(ngrass,p*.21).xy' : 'mix(texture2D(ngrass,p*.21).xy,texture2D(ngrass,p*.037+.31).xy,.4+.4*farK)'}*2.-1.);
vec4 d1=texture2D(tdirt,p*.17),d2=texture2D(tdirt,p*.031);vec4 d=vec4(mix(d1.rgb,d2.rgb,.3+.4*farK)*(.6+g3.g*1.3),d1.a);vec2 dn=texture2D(ndirt,p*.17).xy*2.-1.;
vec3 c=g.rgb;rgh=.96;${this.q.lite ? '' : 'float nk=1.-smoothstep(6.,34.,dist);float mic=nk>0.?texture2D(tdirt,p*1.35+.2).a:.4;d.rgb*=1.+(mic-.4)*nk*.9;c*=1.+(mic-.4)*nk*.7;'}
float forest=smoothstep(.36,.56,texture2D(tgrass,p*.0023+.13).a)*smoothstep(560.,800.,max(abs(p.x),abs(p.y)));
c=mix(c,vec3(.045,.058,.026)*(.6+g2.a*1.5)*(.6+g1.a),forest*.9);
float w=smoothstep(.25,.75,mk.g+(d1.a-.5)*.7-g1.a*.25);w=max(w,smoothstep(2.9,1.1,vWP.y+(g2.a-.5)*1.6));c=mix(c,d.rgb,w);n=mix(n,dn,w);
if(mk.b>.02){vec2 f=abs(fract(vec2(p.x/38.+1000./38.,p.y/30.))-.5);float bund=max(smoothstep(.465,.49,f.x),smoothstep(.455,.485,f.y));float row=.5+.5*sin(p.y*7.+g1.a*2.);
vec3 fc=mix(vec3(.20,.145,.085),vec3(.44,.34,.17),row*(1.-farK*.5)*.75)*(.55+g1.a*.9);fc=mix(fc,g.rgb*.9,bund);c=mix(c,fc,mk.b);n+=vec2(0.,cos(p.y*7.)*.4*(1.-farK))*mk.b*(1.-bund);}
float sl=1.-wn.y,rk=smoothstep(.13,.27,sl+(g2.a-.5)*.1);
if(rk>.01){vec3 bw=abs(wn);bw.y*=.3;bw/=bw.x+bw.y+bw.z;vec4 r=texture2D(trock,vWP.zy*.075)*bw.x+texture2D(trock,vWP.xy*.075)*bw.z+texture2D(trock,p*.075)*bw.y;c=mix(c,r.rgb*(.55+g3.g),rk*(1.-forest*.8));n=mix(n,${this.q.lite ? 'texture2D(nrock,vWP.zy*.075).xy' : '(texture2D(nrock,vWP.zy*.075).xy*bw.x+texture2D(nrock,vWP.xy*.075).xy*bw.z+texture2D(nrock,p*.075).xy*bw.y)'}*2.-1.,rk);}
float ro=smoothstep(.35,.65,mk.r+(d1.a-.5)*.28);if(ro>.01){vec4 a=texture2D(tasphalt,p*.23);a.rgb=mix(a.rgb,texture2D(tasphalt,p.yx*.071+.4).rgb,.35)*(.72+g3.g*1.1);float mud=smoothstep(.40,.60,d2.a*.7+g2.a*.25+(1.-mk.r)*.45);vec3 ac=mix(a.rgb*1.2,d.rgb*.85,mud*.6);c=mix(c,ac,ro);n=mix(n,texture2D(nasphalt,p*.16).xy*2.-1.,ro);rgh=mix(rgh,.84,ro);}
float wet=smoothstep(1.1,.15,vWP.y);float flt=max(ro,w*.8)*smoothstep(.03,.008,sl);if(flt>.05&&vWP.y>1.){float pn=texture2D(tgrass,p*.013+.57).a*.6+g2.a*.4;float da=smoothstep(.40,.30,pn+d1.a*.10)*flt,pu=smoothstep(.355,.33,pn+d1.a*.10)*flt;c*=1.-da*.42;rgh=mix(rgh,.6,da);c=mix(c,c*.45,pu);rgh=mix(rgh,.045,pu);n*=1.-pu;}
c*=1.-wet*.5;rgh=mix(rgh,.35,wet);
diffuseColor.rgb=c;dN=n*(1.-.55*farK);}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(dN.x,0.,dN.y,0.)).xyz*.95);');
    }; return m;
  }
  makeTerrain() {
    const m = this.tmat = this.terrainMat(), C = 8, Q = N / C, P = N + 1; this.chunks = [];
    const idx = []; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const ibs = [idx]; for (const st of [2, 4]) { const L = []; for (let j = 0; j < Q; j += st) for (let i = 0; i < Q; i += st) { const a = j * (Q + 1) + i, b = a + st, c = a + st * (Q + 1), d = c + st; L.push(a, c, b, b, c, d); } ibs.push(L); } const ib = (this.ibs = ibs.map(l => new THREE.BufferAttribute(new Uint16Array(l), 1)))[0];
    for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
      const g = new THREE.BufferGeometry(), n = (Q + 1) ** 2, pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
      g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setIndex(ib); const ch = { g, ci, cj, Q }; this.fill(ch, 0, 0, Q, Q); g.computeBoundingSphere();
      const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.matrixAutoUpdate = false; ch.me = me; me.receiveShadow = true; this.scene.add(me); this.chunks.push(ch);
    }
    const hf = new Uint16Array(P * P); for (let i = 0; i < P * P; i++) hf[i] = THREE.DataUtils.toHalfFloat(this.H[i]);
    this.hTex = new THREE.DataTexture(hf, P, P, THREE.RedFormat, THREE.HalfFloatType); this.hTex.magFilter = this.hTex.minFilter = THREE.LinearFilter; this.hTex.needsUpdate = true;
  }
  fill(ch, i0, j0, i1, j1) {
    const { g, ci, cj, Q } = ch, P = N + 1, H = this.H, p = g.attributes.position, n = g.attributes.normal; const at = (i, j) => H[clamp(j, 0, N) * P + clamp(i, 0, N)];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const I = ci * Q + i, J = cj * Q + j, k = j * (Q + 1) + i; p.setXYZ(k, I * CELL - HALF, at(I, J), J * CELL - HALF); const nx = at(I - 1, J) - at(I + 1, J), nz = at(I, J - 1) - at(I, J + 1), l = Math.hypot(nx, 2 * CELL, nz); n.setXYZ(k, nx / l, 2 * CELL / l, nz / l); }
    p.needsUpdate = n.needsUpdate = true;
  }
  crater(x, z, r, d) {
    if (this.deckAt(x, z) || this.h(x, z) < 1) return; const P = N + 1, i0 = Math.floor((x - r * 1.7 + HALF) / CELL), i1 = Math.ceil((x + r * 1.7 + HALF) / CELL), j0 = Math.floor((z - r * 1.7 + HALF) / CELL), j1 = Math.ceil((z + r * 1.7 + HALF) / CELL);
    if (i0 < 2 || j0 < 2 || i1 > N - 2 || j1 > N - 2) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z) / r, k = j * P + i; if (q < 1.7) { const b = rawHeight(i * CELL - HALF, j * CELL - HALF); if (this.H[k] > Math.min(b, 5) - 4) this.H[k] += q < 1 ? -d * (1 - q * q) : d * .3 * (1 - Math.abs(q - 1.3) / .4) * (q > .9 ? 1 : 0); } }
    for (const c of this.chunks) { const a = c.ci * c.Q, b = c.cj * c.Q, u0 = Math.max(i0 - 1 - a, 0), u1 = Math.min(i1 + 1 - a, c.Q), v0 = Math.max(j0 - 1 - b, 0), v1 = Math.min(j1 + 1 - b, c.Q); if (u0 <= u1 && v0 <= v1) this.fill(c, u0, v0, u1, v1); }
  }
  makeFar() {
    const n = 150, W = 9000, g = new THREE.PlaneGeometry(W, W, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x), Math.abs(z)); p.setY(i, e < 640 ? -60 : rawHeight(x, z) - (e < 780 ? 2.5 : 0)); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, this.tmat); m.matrixAutoUpdate = false; this.scene.add(m);
  }
  makeSky() {
    const U = this.skyU = { uSun: { value: new THREE.Vector3() }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, cov: { value: .5 }, night: { value: 0 }, disc: { value: 1 }, uTime: this.u.uTime };
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `
varying vec3 d;uniform vec3 uSun,zen,hor,glow,sunC;uniform float cov,night,disc,uTime;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<${this.q.fx === 1 ? 6 : 5};i++){r+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return r;}
void main(){vec3 v=normalize(d);float t=max(v.y,0.),s=max(dot(v,uSun),0.);
vec3 c=mix(hor,zen,pow(t,.42));c+=glow*(pow(s,6.)*.28+pow(s,48.)*.5)*(1.-t*.4);c=mix(c,hor*1.02,exp(-t*14.)*.6);
if(night>.5){vec2 q=v.xz/(1.+v.y)*160.;float st=h(floor(q));c+=smoothstep(.9965,1.,st)*smoothstep(.5,.1,length(fract(q)-.5))*vec3(1.2)*t;}
c+=sunC*disc*(smoothstep(.99955,.99985,s)*(night>.5?2.:28.));
if(v.y>.01){vec2 p=v.xz/(v.y+.14)*1.35+vec2(uTime*.004,0.);float a=fb(p),b=fb(p+uSun.xz*.22);float de=smoothstep(1.-cov-.04,1.-cov+.26,a);float li=clamp(1.-(b-(1.-cov))*1.7-de*a*.35,.22,1.);
vec3 cc=mix(hor*.62+zen*.12,sunC*(night>.5?.10:1.5)+glow*pow(s,5.)*.8,li*li);c=mix(c,cc,de*.9*smoothstep(.015,.2,v.y));}
gl_FragColor=vec4(c,1.);}` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(this.sky.geometry, mat)); const gd = new THREE.Mesh(new THREE.CircleGeometry(50, 24).rotateX(-Math.PI / 2), this.envG = new THREE.MeshBasicMaterial()); gd.position.y = -2; this.envScene.add(gd);
    this.sun = new THREE.DirectionalLight(0xffffff, 4); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.setScalar(this.q.shadow); s.bias = -.00022; s.normalBias = .045; s.camera.near = 10; s.camera.far = 700; this.setShadowR(85); this.scene.add(this.sun, this.sun.target);
    this.pm = new THREE.PMREMGenerator(this.renderer);
  }
  setShadowR(r) { if (this.shR === r) return; this.shR = r; const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); }
  setTime(k) {
    const p = this.preset = PRESETS[k], U = this.skyU; U.uSun.value.set(...p.sun).normalize(); for (const c of ['zen', 'hor', 'glow', 'sunC']) U[c].value.set(p[c]); U.cov.value = p.cloud; U.night.value = p.night || 0;
    this.sun.color.set(p.sunC); this.sun.intensity = p.sunI; this.scene.fog = new THREE.FogExp2(p.fog, p.fogD); this.envG.color.set(p.fog).multiplyScalar(.28);
    const zn = U.zen.value.clone(); if (!p.night) U.zen.value.lerp(U.hor.value, .5); U.disc.value = 0; this.env?.dispose(); this.env = this.pm.fromScene(this.envScene, 0, .1, 100); U.disc.value = 1; U.zen.value.copy(zn); this.scene.environment = this.env.texture; this.scene.environmentIntensity = p.env; this.renderer.toneMappingExposure = p.exp;
  }
  makeWater() {
    const n = T.water.clone(); n.repeat.set(1, 1); const m = new THREE.MeshStandardMaterial({ color: '#1c2b26', roughness: .07, metalness: .1, transparent: true, normalMap: n, envMapIntensity: 1.25 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: this.u.uTime, uH: { value: this.hTex }, uFoam: { value: T.dirt.map } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uTime;uniform sampler2D uH,uFoam;')
        .replace('#include <normal_fragment_maps>', `vec2 q=vWP.xz;vec2 w=texture2D(normalMap,q*.045+vec2(uTime*.018,uTime*.006)).xy+texture2D(normalMap,q*.017-vec2(uTime*.008,0.)).xy+texture2D(normalMap,q*.19+vec2(uTime*.05,-uTime*.03)).xy*.6-1.3;normal=normalize((viewMatrix*vec4(w.x*.3,1.,w.y*.3,0.)).xyz);`)
        .replace('#include <opaque_fragment>', `float hh=(abs(vWP.x)<699.&&abs(vWP.z)<699.)?texture2D(uH,vWP.xz/1400.*(512./513.)+.5).r:-3.;float dp=max(-hh,0.);float fo=smoothstep(.45,.0,dp+sin(uTime*1.3+vWP.x*.4)*.06)*smoothstep(.35,.7,texture2D(uFoam,vWP.xz*.12+uTime*.01).a);float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);
diffuseColor.a=clamp(smoothstep(0.,2.4,dp)*.86+fr*.5+.12,0.,.97)*smoothstep(.0,.12,dp+.03);outgoingLight+=fo*vec3(.32,.33,.31);diffuseColor.a=max(diffuseColor.a,fo*.7);
#include <opaque_fragment>`);
    };
    const me = new THREE.Mesh(new THREE.PlaneGeometry(6000, 420).rotateX(-Math.PI / 2), m); me.receiveShadow = true; me.renderOrder = 1; this.water = me; this.scene.add(me);
  }
  // ---- 식생 ----
  makeVegetation(blocked) {
    const r = rng(77), sc = this.scene, spec = [];
    const ok = (x, z) => { if (blocked(x, z)) return 0; const m = this.maskAt(x, z); if (m[0] > .02 || m[1] > .25 || m[2] > .02) return 0; const h = this.h(x, z); if (h < 2.2 || h > 90) return 0; const n = this.normal(x, z); return n.y > .8 ? 1 : 0; };
    for (let k = 0; k < 16000 && spec.length < this.q.trees; k++) { const x = (r() - .5) * 1390, z = (r() - .5) * 1390, d = fbm(x / 85, z / 85, 3, 60), e = Math.max(Math.abs(x) - 430, Math.abs(z) - 610) > 0; if (r() > sstep(.46, .6, d) + (e ? .5 : .035) || !ok(x, z)) continue; spec.push([x, z, d + r() * .3 > .72 || e && r() < .6 ? 1 : 0, .75 + r() * .6, r() * 6.28]); }
    const wind = (s) => { s.uniforms.uTime = this.u.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 ip=vec3(instanceMatrix[3]);transformed.xz+=vec2(sin(uTime*1.3+ip.x*.2+position.y),cos(uTime*1.1+ip.z*.2+position.x*1.5))*.035*max(position.y-1.5,0.)*.5;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    const bark = new THREE.MeshStandardMaterial({ ...T.rock, color: '#8a6a50' }), lm = [T.leaf, T.pine].map(t => { const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, side: 2, roughness: .85 }); m.onBeforeCompile = wind; return m; });
    const geo = [this.treeGeo(0), this.treeGeo(1)], reg = new Map();
    for (const s of spec) { const k = ((s[0] + 700) / 350 | 0) + ',' + ((s[1] + 700) / 350 | 0) + ',' + s[2]; if (!reg.has(k)) reg.set(k, []); reg.get(k).push(s); }
    for (const [k, L] of reg) { const ty = +k.split(',')[2], a = new THREE.InstancedMesh(geo[ty][0], bark, L.length), b = new THREE.InstancedMesh(geo[ty][1], lm[ty], L.length), col = new THREE.Color();
      a.castShadow = b.castShadow = true; b.receiveShadow = true;
      L.forEach((s, i) => { const t = { x: s[0], z: s[1], y: this.h(s[0], s[1]) - .15, s: s[3], rot: s[4], m: [a, b], i, f: 0, v: 0, dir: 0, R: .5 }; this.addKnock(t); this.setKnock(t); b.setColorAt(i, col.setHSL(.13 + r() * .1, .16, .55 + r() * .33)); });
      a.computeBoundingSphere(); b.computeBoundingSphere(); sc.add(a, b); }
    this.falling = []; this.makeGrass();
  }
  treeGeo(p) {
    const r = rng(p + 3), tr = [], pos = [], nor = [], uv = [], ix = [];
    const card = (x, y, z, s, cy) => { const e = new THREE.Euler(r() * 3 - 1.5, r() * 6.28, r() * 3 - 1.5), k = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = new THREE.Vector3(a * s, b * s, 0).applyEuler(e); v.x += x; v.y += y; v.z += z; pos.push(v.x, v.y, v.z); const n = new THREE.Vector3(v.x, (v.y - cy) * .9 + 1, v.z).normalize(); nor.push(n.x, n.y, n.z); uv.push(a / 2 + .5, b / 2 + .5); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    if (p) { tr.push(cyl(.11, .3, 9, 0, 4.5, 0, 'y', 7)); for (let i = 0; i < 9; i++) { const y = 3.4 + i * .75, R = (2.7 - i * .24) * (.75 + r() * .4), n = 9 - (i >> 1); for (let j = 0; j < n; j++) { const a = j / n * 6.28 + r(), q = R * (.35 + r() * .65); card(Math.cos(a) * q, y + r() * .5 - q * .1, Math.sin(a) * q, 1.05 + r() * .4, 5.5); } } }
    else { tr.push(cyl(.14, .32, 4.4, 0, 2.2, 0, 'y', 7)); for (let i = 0; i < 5; i++) { const a = i * 1.26, g = cyl(.05, .13, 3, 0, 1.5, 0, 'y', 5); g.rotateX(.6).rotateY(a).translate(0, 3.2, 0); tr.push(g); } const LB = [[0, 7.1, .1, 1.5], [1.6, 5.7, .5, 1.45], [-1.5, 6, .7, 1.35], [.3, 5.2, -1.7, 1.4], [-.7, 4.6, 1.8, 1.15], [1.2, 6.8, -1, 1.1], [-1.7, 4.9, -1, 1.1]]; for (let i = 0; i < 91; i++) { const c = LB[i % LB.length], a = r() * 6.28, u = r() * 2 - 1, q = Math.cbrt(r()) * c[3], s = Math.sqrt(1 - u * u); card(c[0] + Math.cos(a) * s * q, c[1] + u * q * .7, c[2] + Math.sin(a) * s * q, .7 + r() * .5, 5.2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return [merge(tr, .5), g];
  }
  addKnock(t) { this.trees.push(t); const k = (t.x + 700) / 14 | 0, j = (t.z + 700) / 14 | 0, id = j * 200 + k; if (!this.treeGrid.has(id)) this.treeGrid.set(id, []); this.treeGrid.get(id).push(t); }
  setKnock(t) {
    this._m ??= new THREE.Matrix4(); this._q ??= new THREE.Quaternion(); this._q2 ??= new THREE.Quaternion(); this._a ??= new THREE.Vector3(); this._p ??= new THREE.Vector3(); this._s ??= new THREE.Vector3();
    this._q.setFromAxisAngle(this._a.set(0, 1, 0), t.rot); if (t.f) this._q.premultiply(this._q2.setFromAxisAngle(this._a.set(Math.cos(t.dir), 0, -Math.sin(t.dir)), t.f));
    this._m.compose(this._p.set(t.x, t.y, t.z), this._q, this._s.setScalar(t.s)); for (const m of t.m) { m.setMatrixAt(t.i, this._m); m.instanceMatrix.needsUpdate = true; }
  }
  near(x, z, r, fn) { const a = (x - r + 700) / 14 | 0, b = (x + r + 700) / 14 | 0, c = (z - r + 700) / 14 | 0, d = (z + r + 700) / 14 | 0; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const t of this.treeGrid.get(j * 200 + i) || []) if (!t.v && !t.f && (t.x - x) ** 2 + (t.z - z) ** 2 < (r + t.R) ** 2) fn(t); }
  knock(t, dir, v = .8) { if (t.v || t.f) return; t.dir = dir; t.v = v; t.f = .01; this.falling.push(t); }
  makeGrass() {
    const n = this.q.grass, R = 74, g = new THREE.InstancedBufferGeometry(), p = [], u = [], no = [], ix = []; if (!n) return;
    for (let k = 0; k < 3; k++) { const a = k * 1.05, c = Math.cos(a) * .55, s = Math.sin(a) * .55, b = p.length / 3; p.push(-c, 0, -s, c, 0, s, c, .62, s, -c, .62, -s); u.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) no.push(0, 1, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setIndex(ix);
    const o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = Math.random(); g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new THREE.MeshStandardMaterial({ map: T.grassBlade, alphaTest: .35, side: 2, roughness: .95 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u, { uH: { value: this.hTex }, uMask: { value: this.mask }, uG: { value: T.grass.map } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 off;uniform vec3 uCam;uniform float uTime;uniform sampler2D uH,uMask,uG;varying vec3 vTint;`).replace('#include <begin_vertex>', `const float R=${R}.;vec2 w=mod(off.xy*R*2.-uCam.xz,R*2.)-R+uCam.xz;
vec2 hu=w/1400.*(512./513.)+.5;float h=textureLod(uH,hu,0.).r;vec3 mk=textureLod(uMask,w/1400.+.5,0.).rgb;float hx=textureLod(uH,hu+vec2(.002,0.),0.).r-h,hz=textureLod(uH,hu+vec2(0.,.002),0.).r-h;
float d=length(w-uCam.xz),k=smoothstep(R,R*.6,d)*step(mk.r,.12)*step(mk.g*1.5,off.z+.1)*step(mk.b,.3)*step(2.6+off.w,h)*step(length(vec2(hx,hz)),1.7);float pat=textureLod(uG,w*.02,3.).a;k*=(.45+off.w*.95)*smoothstep(.16,.45,pat+off.z*.25);
float ca=cos(off.z*6.28),sa=sin(off.z*6.28);vec3 q=position;q.xz=mat2(ca,sa,-sa,ca)*q.xz;q*=k;float wv=sin(uTime*1.7+w.x*.25+w.y*.18)*.5+sin(uTime*3.1+w.x*.9)*.2;q.xz+=vec2(.13,.07)*wv*uv.y*k;
vec3 transformed=vec3(w.x,h-.05,w.y)+q;if(k<.02)transformed=vec3(0.,-999.,0.);vTint=mix(vec3(.58,.57,.46),vec3(.92,.84,.68),fract(off.w*7.3+pat))*(.35+uv.y*.65);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vTint;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; this.grass = me; this.scene.add(me);
  }
  // ---- 다리 ----
  makeBridge(x, broken) {
    const zc = rz(x), y = 7.2, b = { x, y, z0: zc - 66, z1: zc + 66, spans: [], fix: 0, name: x < 0 ? '서측 교량' : '동측 교량' }, con = this.con ??= new THREE.MeshStandardMaterial({ ...T.concrete }), asp = this.asp ??= new THREE.MeshStandardMaterial({ ...T.asphalt, color: '#ccc' }), st = this.stl ??= new THREE.MeshStandardMaterial({ ...T.steel, metalness: .5 });
    const add = (g, m) => { const e = new THREE.Mesh(g, m); e.castShadow = e.receiveShadow = true; e.position.set(x, 0, 0); this.scene.add(e); return e; };
    const piers = []; for (let i = 1; i < 6; i++) { const z = b.z0 + i * 22; piers.push(box(9, 1.1, 2.2, 0, y - 2.35, z), cyl(.85, .95, 12, -2.8, y - 8.5, z, 'y', 14), cyl(.85, .95, 12, 2.8, y - 8.5, z, 'y', 14)); }
    for (const e of [b.z0, b.z1]) piers.push(box(12.5, 5, 3.4, 0, y - 2.65, e + (e < zc ? -1.6 : 1.6))); add(merge(piers, .2), con);
    for (let i = 0; i < 6; i++) {
      const z = b.z0 + i * 22 + 11, g = [box(12, .45, 21.9, 0, y - .32, z)]; for (const gx of [-4, -1.35, 1.35, 4]) g.push(box(.55, 1.25, 21.8, gx, y - 1.15, z));
      for (const s of [-1, 1]) { g.push(box(.42, .85, 21.9, s * 5.75, y + .3, z)); }
      const rl = []; for (const s of [-1, 1]) { rl.push(cyl(.06, .06, 21.8, s * 5.75, y + 1.15, z, 'z', 8)); for (let k = 0; k < 8; k++) rl.push(box(.1, .5, .1, s * 5.75, y + .92, z - 9.6 + k * 2.75)); }
      const s = { i, z, hp: 700, state: 'ok', me: [add(merge(g, .2), con), add(merge([box(10.9, .06, 21.9, 0, y - .06, z)], .16), asp), add(merge(rl, .5), st)] }; b.spans.push(s);
      const rb = [], sg = i < 3 ? 1 : -1; // 끊어진 상판 잔해
      for (const e of [-1, 1]) { const q = [box(11.6, .5, 8.2, 0, 0, 0)]; for (const gx of [-4, -1.35, 1.35, 4]) q.push(box(.55, 1.2, 7.6, gx, -.8, 0)); for (const gx of [-1, 1]) q.push(box(.42, .8, 8, gx * 5.7, .6, 0)); rb.push(merge(q, .2).rotateX(e * (.62 + i * .03)).rotateZ(.05 * sg).translate(0, y - 3.9, z + e * 6.6)); }
      const rebar = []; for (let k = 0; k < 16; k++) rebar.push(cyl(.025, .025, 1.6, -5.4 + k * .72, 0, .5, 'z', 4).rotateX(.3 + (k * 7 % 5) * .13).translate(0, y - .5, z - 11 - .4), cyl(.025, .025, 1.6, -5.4 + k * .72, 0, -.5, 'z', 4).rotateX(-.3 - (k * 3 % 5) * .13).translate(0, y - .5, z + 11.4));
      s.br = [add(merge(rb, .2), con), add(merge(rebar, .5), st)]; s.br.forEach(m => m.visible = false);
      if (broken.includes(i)) this.breakSpan(b, s, true);
    }
    const tp = []; for (const sx of [-1.75, 1.75]) { tp.push(box(1.55, .18, 45.5, sx, .3, 0), box(.12, .8, 45, sx - .7, -.1, 0), box(.12, .8, 45, sx + .7, -.1, 0)); for (let k = 0; k < 46; k++) tp.push(box(1.5, .07, .1, sx, .42, -22.5 + k)); } for (let k = 0; k < 12; k++) tp.push(box(2.2, .1, .1, 0, .1, -20 + k * 3.7));
    b.tmpGeo = merge(tp, .4); this.bridges.push(b);
  }
  breakSpan(b, s, init) { if (s.state === 'broken') return false; s.state = 'broken'; s.me.forEach(m => m.visible = false); s.br.forEach(m => m.visible = true); if (b.tmp) { b.tmp.visible = false; for (const q of b.spans) if (q.state === 'temp') q.state = 'broken'; } return true; }
  gap(b) { const B = b.spans.filter(s => s.state === 'broken'); return B.length ? [B[0].z - 11, B[B.length - 1].z + 11] : null; }
  repair(b) {
    const g = this.gap(b); if (!g) return; b.tmp ??= (() => { const m = new THREE.Mesh(b.tmpGeo, this.stl2 ??= new THREE.MeshStandardMaterial({ ...T.camoS })); m.castShadow = m.receiveShadow = true; this.scene.add(m); return m; })();
    b.tmp.visible = true; b.tmp.position.set(b.x, b.y, (g[0] + g[1]) / 2); b.tmp.scale.z = (g[1] - g[0] + 1.5) / 45.5; for (const s of b.spans) if (s.state === 'broken') { s.state = 'temp'; s.hp = 420; } b.tmpT = 0;
  }
  update(dt, cam, focus) {
    this.u.uTime.value += dt; this.u.uCam.value.copy(cam.position);
    for (let i = this.falling.length; i--;) { const t = this.falling[i]; t.v += Math.sin(t.f) * 3.2 * dt + dt * .3; t.f += t.v * dt; if (t.f > 1.46) { t.f = 1.46; if (t.v > .7) { t.v *= -.16; } else { t.v = 0; this.falling.splice(i, 1); } } this.setKnock(t); }
    for (const b of this.bridges) if (b.tmp && b.tmpT < 1) { b.tmpT = Math.min(1, b.tmpT + dt * .6); b.tmp.rotation.x = -(1 - b.tmpT) * .5; }
    { const zoom = Math.tan(cam.fov * .00873) / .67; for (const c of this.chunks) { const p = c.g.boundingSphere.center, d = Math.max(0, Math.hypot(p.x - cam.position.x, p.z - cam.position.z) - 124) * zoom, l = d < (this.q.lite ? 60 : 170) ? 0 : d < (this.q.lite ? 220 : 420) ? 1 : 2; if (c.l !== l) { c.l = l; c.g.setIndex(this.ibs[l]); } } }
    const s = this.sun, r = this.shR, tx = r * 2 / s.shadow.mapSize.x; const d = this.skyU.uSun.value; this._lq ??= new THREE.Quaternion(); this._v ??= new THREE.Vector3(); this._m4 ??= new THREE.Matrix4();
    this._m4.lookAt(d, this._v.set(0, 0, 0), THREE.Object3D.DEFAULT_UP); this._lq.setFromRotationMatrix(this._m4); this._v.copy(focus).applyQuaternion(this._lq.clone().invert()); this._v.x = Math.round(this._v.x / tx) * tx; this._v.y = Math.round(this._v.y / tx) * tx; this._v.applyQuaternion(this._lq);
    s.target.position.copy(this._v); s.position.copy(this._v).addScaledVector(d, 350);
  }
}
