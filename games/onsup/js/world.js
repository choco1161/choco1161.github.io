// 온숲: 백악기 말 북아메리카 서부의 여러 지층을 본떠 한데 모아 줄인 상상의 땅
import * as THREE from 'three';
import { V, clamp, lerp, smooth, rng, vn, fbm, E, COM, HF, SHX, mat, detailTex, fsMat } from './gl.js';
export const N = 1024, SZ = 2048, sin = Math.sin, cos = Math.cos, PI = Math.PI;
const H = new Float32Array(N * N), M = new Uint8Array(N * N * 4), NM = new Uint8Array(N * N * 4);
export const hAt = (x, z) => { x = clamp((x + 1024) * .5, 0, 1022.99); z = clamp((z + 1024) * .5, 0, 1022.99); const i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * N + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; };
export const nAt = (o, x, z, e = 1.5) => o.set(hAt(x - e, z) - hAt(x + e, z), 2 * e, hAt(x, z - e) - hAt(x, z + e)).normalize();
export const mAt = (x, z, c = 0) => { const i = clamp((x + 1024) * .5 | 0, 0, 1023), j = clamp((z + 1024) * .5 | 0, 0, 1023); return M[(j * N + i) * 4 + c] / 255; };
// 몸을 숨길 만큼 고사리가 우거진 정도
export const cover = (x, z) => smooth(.66, .80, mAt(x, z, 0));
export const riverZ = x => -180 + 90 * sin(x * .0051 + .6) + 30 * sin(x * .0163);
export const P = { camp: [-560, 470], hole: [-180, 330], lake: [610, 430], kop: [[130, 215, 30], [265, 90, 22], [-380, 70, 24], [40, -440, 28], [470, -330, 20]], ford: [-250, riverZ(-250)], cross: 330, wood: [-560, -560], den: [250, -575], nest: [470, 130], glade: [-440, -555], volc: [700, -700] };
export const ROADS = [
  [[-560, 470], [-500, 450], [-380, 400], [-250, 385], [-110, 300], [0, 240], [50, 120], [-60, 20], [-190, -90], [-250, riverZ(-250)], [-290, -290], [-400, -420], [-560, -560], [-690, -640]],
  [[-110, 300], [60, 340], [250, 400], [400, 370], [450, 430]], [[50, 120], [190, 40], [330, 20], [480, 50], [620, 160], [600, 290], [450, 430]], [[330, 20], [330, -55]],
  [[-500, 450], [-620, 300], [-600, 110], [-470, 0], [-330, -30], [-190, -90]], [[-290, -290], [-80, -340], [120, -390], [250, -470], [420, -440], [600, -330]]];
const spl = (p, step = 2) => { const o = [], g = i => p[clamp(i, 0, p.length - 1)]; for (let i = 0; i < p.length - 1; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step); for (let k = 0; k < n; k++) { const t = k / n, q = t * t, r = q * t, f = h => .5 * (2 * b[h] + (c[h] - a[h]) * t + (2 * a[h] - 5 * b[h] + 4 * c[h] - d[h]) * q + (3 * b[h] - a[h] - 3 * c[h] + d[h]) * r); o.push([f(0), f(1)]); } } return o; };
export const RP = ROADS.map(r => spl(r));
function height(x, z) {
  const r = Math.hypot(x, z), big = fbm(x * .0033 + 71, z * .0033 + 23, 4), md = fbm(x * .013 + 47, z * .013 + 33, 3);
  let h = 3.2 + big * 15 + md * 2.6 + 7 * smooth(200, 700, -z) * vn(x * .006 + 9, z * .006 + 4);
  for (const [a, b, s] of P.kop) { const d = Math.hypot(x - a, z - b); if (d < s * 3.2) h += 6.5 * smooth(s * 3, s * .4, d) + 5 * smooth(s * 1.2, s * .3, d + 8 * (md - .5)); }
  const c = Math.hypot(x - P.camp[0], z - P.camp[1]); h = lerp(h, 13, smooth(95, 45, c)); const dn = Math.hypot(x - P.den[0], z - P.den[1]) + 14 * (md - .5); h = lerp(h, 15 - 5.5 * smooth(62, 18, dn), smooth(120, 62, dn)); const ns = Math.hypot(x - P.nest[0], z - P.nest[1]); h = lerp(h, 9, smooth(80, 40, ns) * .8);
  const lk = Math.hypot((x - P.lake[0]) * .85, z - P.lake[1]) + 60 * (big - .5) + 20 * (md - .5); h = lerp(h, -.7 + .5 * md, smooth(180, 128, lk)) * 1; if (lk > 128) h = lerp(h, 1.2, smooth(260, 170, lk) * .7);
  const wh = Math.hypot(x - P.hole[0], z - P.hole[1]) + 9 * (md - .5); h = lerp(h, -1.4, smooth(38, 14, wh)); h = lerp(h, .9, smooth(90, 34, wh) * smooth(14, 34, wh) * .6);
  const rd = Math.abs(z - riverZ(x)) / 1.05 + 12 * (md - .5), ford = Math.max(smooth(34, 12, Math.abs(x - P.ford[0])), smooth(60, 20, Math.abs(x - P.cross)) * .55); const bank = lerp(20, 34, ford); h = lerp(h, 1.7 + 1.6 * big, smooth(120, 30, rd) * .8); h = lerp(h, lerp(-2.6, -.45, ford), smooth(bank, 9, rd)); if (r < 860) h = Math.max(h, -3);
  const e = smooth(870, 1024, r); if (e > 0) { const rg = 1 - Math.abs(fbm(x * .009 + 80, z * .009 + 80, 5) * 2 - 1); h += e * (55 + 95 * rg) + 30 * smooth(960, 1300, r); }
  { const d = Math.hypot(x - P.volc[0], z - P.volc[1]); if (d < 360) { const c = 1 - d / 360, g = fbm(Math.atan2(z - P.volc[1], x - P.volc[0]) * 4 + 30, d * .012 + 9, 4); let v = 4 + 250 * Math.pow(c, 1.55) * (.86 + .28 * g); if (d < 40) v = Math.min(v, 172 + d * .9 + 10 * g); h = Math.max(h, v); } }
  return h;
}
export function* build() {
  const step = 32; for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) H[j * N + i] = height(i * 2 - 1024, j * 2 - 1024); if (j % 48 === 0) yield j / N * .55; }
  const road = new Float32Array(N * N); for (const L of RP) for (const [x, z] of L) { const ci = (x + 1024) / 2, cj = (z + 1024) / 2; for (let j = Math.floor(cj - 4); j <= cj + 4; j++) for (let i = Math.floor(ci - 4); i <= ci + 4; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const d = Math.hypot(i - ci, j - cj) * 2, w = smooth(4.6, 1.6, d), k = j * N + i; if (w > road[k]) road[k] = w; } }
  for (const L of RP) for (const [x, z] of L) { const h = hAt(x, z); if (h > 1.2) { const i = Math.round((x + 1024) / 2), j = Math.round((z + 1024) / 2); let s = 0, n = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { s += H[clamp(j + b, 0, 1023) * N + clamp(i + a, 0, 1023)]; n++; } H[j * N + i] = lerp(H[j * N + i], s / n, .35); } }
  yield .6;
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * 2 - 1024, z = j * 2 - 1024, h = H[k], hx = H[k - (i ? 1 : 0)] - H[k + (i < N - 1 ? 1 : 0)], hz = H[k - (j ? N : 0)] - H[k + (j < N - 1 ? N : 0)], l = Math.hypot(hx, 4 / .62 * .62, hz), sl = Math.hypot(hx, hz) / 4;
    NM[k * 4] = (hx / 4 * .62 * .5 + .5) * 255; NM[k * 4 + 1] = 255; NM[k * 4 + 2] = 255; NM[k * 4 + 3] = 255; NM[k * 4 + 1] = (clamp(hz / 4 * .62 * .5 + .5)) * 255;
    const n = fbm(x * .02 + 30, z * .02 + 20, 3), q = fbm(x * .0125 + 53, z * .0125 + 11, 3), wet = .35 + smooth(9, 1, h) * .4 + smooth(-250, -600, z) * .3; let g = .34 + .30 * smooth(.28, .55, n); g = Math.max(g, .98 * smooth(.47, .56, q)); { const dv = Math.hypot(x - P.volc[0], z - P.volc[1]); g *= smooth(170, 330, dv); const dn = Math.hypot(x - P.den[0], z - P.den[1]), ns = Math.hypot(x - P.nest[0], z - P.nest[1]); g *= smooth(26, 48, dn + 14 * (n - .5)); if (ns < 62) g = Math.min(g, .22 + .5 * smooth(40, 62, ns)); } g *= 1 - road[k] * .97; g *= smooth(.35, 1.3, h) * smooth(.75, .35, sl); const c = Math.hypot(x - P.camp[0], z - P.camp[1]); g *= smooth(16, 44, c + 14 * (n - .5)); const wh = Math.hypot(x - P.hole[0], z - P.hole[1]); g *= smooth(26, 80, wh); const lk = Math.hypot((x - P.lake[0]) * .85, z - P.lake[1]); g *= .35 + .65 * smooth(170, 250, lk);
    M[k * 4] = clamp(g) * 255; M[k * 4 + 1] = clamp(wet + (n - .5) * .6) * 255; M[k * 4 + 2] = road[k] * 255; let ao = 0; if (i > 3 && j > 3 && i < N - 4 && j < N - 4) ao = (H[k - 3] + H[k + 3] + H[k - 3 * N] + H[k + 3 * N]) * .25 - h; M[k * 4 + 3] = clamp(1 - ao * .22) * 255;
  } if (j % 96 === 0) yield .62 + j / N * .2; }
  const tx = (d, f, t, fl) => { const q = new THREE.DataTexture(d, N, N, f, t); q.minFilter = q.magFilter = fl; if (fl === THREE.LinearFilter) { q.generateMipmaps = true; q.minFilter = THREE.LinearMipmapLinearFilter; q.anisotropy = 4; } q.needsUpdate = true; return q; };
  E.tH.value = tx(H, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter); E.tN.value = tx(NM, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter); E.tM.value = tx(M, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter); yield .85;
}
// ---------- 하늘 ----------
const DOME_F = /* glsl */`precision highp float;varying vec3 vD;${COM}
float hs(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){vec3 d=normalize(vD);vec3 c=skyc(normalize(vec3(d.x,max(d.y,.002),d.z)));float s=max(dot(d,uSunD),0.);float dk=1.-uNt;
 if(uNt>.05){vec3 q=d*170.;vec3 i=floor(q);float r=hs(i);if(r>.982){vec3 f=fract(q)-.5-(vec3(hs(i+7.),hs(i+13.),hs(i+29.))-.5)*.6;float b=smoothstep(.16,.0,length(f));c+=vec3(.8,.9,1.)*b*pow((r-.982)*55.,2.)*2.2*uNt*smoothstep(.0,.25,d.y)*(.8+.2*sin(uT*3.+r*900.));}
  vec3 mw=normalize(vec3(.55,.35,-.75));float b=exp(-pow(dot(d,mw)*4.2,2.));float n=texture2D(tD,d.xz*.6+d.y*.4).r*.6+texture2D(tD,d.zy*1.7).r*.4;c+=vec3(.10,.11,.16)*b*smoothstep(.3,.8,n)*uNt*smoothstep(0.,.3,d.y)*1.3;}
 float disc=smoothstep(.99988,.99995,s);c+=uSunC*mix(14.,2.2,uNt)*disc*step(0.,d.y+.01);
 vec2 q=d.xz/(max(d.y,0.)+.11);vec2 w=vec2(uT*.0007,uT*.0003);float n=texture2D(tD,q*.031+w).r*.6+texture2D(tD,q*.11+w*2.).r*.28+texture2D(tD,q*.35+w*3.).r*.12;float th=.74-uCl*.3;float cl=smoothstep(th,th+.2,n)*smoothstep(.015,.14,d.y);vec2 so=uSunD.xz*.016;float n2=texture2D(tD,q*.031+w+so).r*.6+texture2D(tD,q*.11+w*2.+so*2.).r*.28+.06;
 vec3 lit=uSunC*(.16+.24*clamp((n-n2)*6.+.45,0.,1.))+uSky*.55+uSunC*pow(s,10.)*.35*(1.-cl*.6);c=mix(c,lit,cl*.86);
 gl_FragColor=vec4(c,1.);}`;
export function dome() { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { ...E }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.);}', fragmentShader: DOME_F })); m.frustumCulled = false; m.renderOrder = -100; return m; }
export const TOD = { // 해 방향, 햇빛, 하늘빛, 땅빛, 지평선, 천정, 해 번짐, 안개, 밤, 구름, 노출
  dawn: { d: [.86, .16, -.42], s: [3.1, 1.75, .85], k: [.26, .30, .44], g: [.13, .10, .08], h: [.86, .60, .44], z: [.17, .26, .50], gl: [1.5, .75, .32], f: .0027, n: 0, c: .5, x: 0.55 },
  morn: { d: [.62, .56, -.40], s: [3.2, 2.7, 1.95], k: [.29, .37, .54], g: [.20, .155, .095], h: [.68, .77, .80], z: [.11, .27, .62], gl: [.9, .75, .5], f: .0015, n: 0, c: .55, x: 0.42 },
  noon: { d: [.28, .90, .24], s: [3.4, 3.05, 2.45], k: [.28, .36, .52], g: [.20, .15, .085], h: [.64, .75, .80], z: [.10, .27, .64], gl: [.6, .55, .45], f: .0012, n: 0, c: .62, x: 0.355 },
  gold: { d: [-.80, .30, .36], s: [3.3, 2.15, 1.15], k: [.29, .33, .46], g: [.19, .14, .085], h: [.93, .74, .52], z: [.15, .27, .55], gl: [1.5, .85, .38], f: .0021, n: 0, c: .55, x: 0.54 },
  dusk: { d: [-.88, .085, .30], s: [2.9, 1.10, .38], k: [.24, .22, .34], g: [.11, .075, .06], h: [1.02, .50, .24], z: [.16, .19, .42], gl: [1.9, .62, .18], f: .0023, n: .12, c: .6, x: 0.66 },
  night: { d: [.45, .62, .5], s: [.17, .21, .30], k: [.022, .030, .055], g: [.010, .012, .018], h: [.030, .042, .075], z: [.006, .010, .026], gl: [.03, .04, .06], f: .0018, n: 1, c: .35, x: 1.1 } };
export function setSky(k) { const t = TOD[k], s = (u, a) => u.value.set(...a); s(E.uSunD, t.d); E.uSunD.value.normalize(); s(E.uSunC, t.s); s(E.uSky, t.k); s(E.uGnd, t.g); s(E.uHz, t.h); s(E.uZn, t.z); s(E.uGl, t.gl); E.uFog.value = t.f; E.uNt.value = t.n; E.uCl.value = t.c; return t.x; }
// ---------- 땅 ----------
export class Terrain {
  constructor(scene) {
    this.L = []; const mt = mat({ TERR: 1, sp: .02, gs: 40 }), CS = 64; for (const n of [32, 16, 8, 4]) { const p = [], ix = [], id = (i, j) => (j + 1) * (n + 3) + i + 1; for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) { const sk = i < 0 || j < 0 || i > n || j > n; p.push(clamp(i, 0, n) / n * CS, sk ? -CS / n * .9 - 1 : 0, clamp(j, 0, n) / n * CS); } for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { const a = id(i, j), b = id(i, j + 1); ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(), c = p.length; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); for (const [k, s] of [['normal', 3], ['col', 3], ['mt', 4], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(c / 3 * s), s)); g.setIndex(ix); const m = new THREE.InstancedMesh(g, mt, 1024); m.frustumCulled = false; m.instanceMatrix.setUsage(35048); m.userData.cast2 = n <= 8; m.count = 0; scene.add(m); this.L.push(m); }
    this.C = []; for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const x = i * 64 - 1024, z = j * 64 - 1024; let lo = 1e9, hi = -1e9; for (let b = 0; b <= 8; b++) for (let a = 0; a <= 8; a++) { const h = hAt(x + a * 8, z + b * 8); lo = Math.min(lo, h); hi = Math.max(hi, h); } this.C.push({ x, z, c: V(x + 32, (lo + hi) / 2, z + 32), r: Math.hypot(45.3, (hi - lo) / 2 + 2) }); } this.s = { center: null, radius: 0 };
  }
  update(p, fr, k = 1) { const n = [0, 0, 0, 0]; for (const c of this.C) { this.s.center = c.c; this.s.radius = c.r; const d = Math.hypot(c.c.x - p.x, c.c.z - p.z); if (d > 120 && !fr.intersectsSphere(this.s)) continue; const l = d < 95 * k ? 0 : d < 230 * k ? 1 : d < 560 * k ? 2 : 3, m = this.L[l], o = n[l]++ * 16, a = m.instanceMatrix.array; a[o] = a[o + 5] = a[o + 10] = a[o + 15] = 1; a[o + 12] = c.x; a[o + 13] = 0; a[o + 14] = c.z; } this.L.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; }); }
}
// ---------- 풀: 카메라를 따라 감기는 띠 ----------
const GCOL = /* glsl */`vec3 gcol(vec2 P,float wt,out float k){float d1=texture2D(tD,P*.31).r,d2=texture2D(tD,P.yx*.047+.3).r;k=d2;return mix(mix(vec3(.080,.098,.030),vec3(.135,.150,.048),d1),mix(vec3(.034,.066,.020),vec3(.070,.112,.034),d1),wt);}`;
function grassMat(far, L, rim) { return new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: far ? { FAR: 1 } : {}, uniforms: { ...E, uL: { value: L }, uRim: { value: rim }, map: { value: far ? grassTex() : frondTex() } }, vertexShader: /* glsl */`${COM}${HF}uniform sampler2D tM,tN;uniform float uL;uniform vec2 uRim;uniform vec4 uFlat[3],uFoc;attribute vec4 iA;attribute float ty;varying vec3 vP,vC,vN;varying float vT;varying vec2 vUv;${GCOL}
void main(){vec2 c=cameraPosition.xz;
#ifndef FAR
 if(uFoc.w>0.)c=uFoc.xy;
#endif
 vec2 w=mod(iA.xy*uL-c,uL)-.5*uL+c;float d=distance(w,c);vec4 m=texture2D(tM,(w+1024.)/2048.);float h=hgt(w);float dn=smoothstep(.10,.62,m.r+(iA.w-.5)*.45);float fa=smoothstep(uRim.y,uRim.y*.72,d)*smoothstep(uRim.x*.75,uRim.x,d+.01);if(uRim.x<=0.)fa=smoothstep(uRim.y,uRim.y*.72,d);
#ifdef FAR
 if(uFoc.w>0.)fa=smoothstep(uRim.y,uRim.y*.72,d)*smoothstep(uFoc.z*.4,uFoc.z*.6,d)*smoothstep(15.,21.,distance(w,uFoc.xy));
#endif
 float tall=mix(.34,.62,texture2D(tD,w*.011).r)*(.7+.6*iA.z)*mix(1.,2.25,smoothstep(.62,.80,m.r));float s=dn*fa*step(.4,h);
 vec3 p=position;float a=iA.z*6.283;p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;vT=ty;float T=tall*mix(.5,1.,dn);p.y*=T;p.xz*=mix(.45,1.05,T);
 float wv=sin(uT*1.5+w.x*.13+w.y*.09)*.5+sin(uT*3.7+w.x*.7+iA.w*6.)*.22;vec2 bd=vec2(.7,.45)*(wv*.16+.08)*uWind*ty*ty*T;
 for(int i=0;i<3;i++){vec4 f=uFlat[i];if(f.w>0.){vec2 q=w-f.xz;float l=length(q);float k=smoothstep(f.w*1.35,f.w*.7,l);p.y*=1.-.82*k;bd+=q/max(l,.1)*k*ty*.35;}}
 p.xz+=bd;p*=s;vec3 W=vec3(w.x,h-.04,w.y)+p;vP=W;float k;vec3 g=gcol(w,m.g,k);vec4 nn=texture2D(tN,(w+1024.)/2048.);vN=normalize(vec3(nn.x*2.-1.,.62,nn.y*2.-1.)+vec3(sin(a),0.,cos(a))*.35);vC=g*mix(.72,1.45,ty)*(.82+.36*iA.w);vUv=vec2(uv.x,uv.y);gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);if(s<.02)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader: /* glsl */`precision highp float;precision highp sampler2DShadow;${COM}${SHX}varying vec3 vP,vC,vN;varying float vT;varying vec2 vUv;uniform sampler2D map;
void main(){vec3 a=vC;
vec4 t=texture2D(map,vUv);
#ifdef FAR
 if(t.a<.30)discard;t.rgb/=max(t.a,.5);a*=mix(.42,1.12,smoothstep(0.,.75,vUv.y));
#else
 if(t.a<.38)discard;
#endif
 a*=(.55+.75*t.r)*mix(vec3(1.),vec3(1.1,1.,.8),t.r-t.g);
 vec3 N=normalize(vN),W=normalize(cameraPosition-vP);float s=shad(vP,N);float nl=dot(N,uSunD),bk=pow(max(dot(-W,uSunD),0.),4.);vec3 c=a*(uSunC*s*(max(nl,0.)*.85+.12)+mix(uGnd,uSky,.75)*mix(.55,1.,vT));c+=a*uSunC*s*vT*bk*1.5;
 if(uLC.x>0.){vec3 L=uLP-vP;float ld=length(L);L/=ld;c+=uLC*smoothstep(.80,.97,dot(-L,uLD))/(1.+ld*ld*.0035)*a*.6*mix(.4,1.,vT);}
 if(uFl.w>0.){vec3 L=uFl.xyz-vP;float ld=length(L);c+=vec3(1.,.48,.16)*uFl.w*a*.7/(.5+ld*ld*.05);}
 gl_FragColor=vec4(haze(c,vP),1.);}` }); }
// 깃꼴로 갈라진 고사리 잎 한 줄기
export function frondTex(o = {}) { const W0 = 128, H0 = 256, c = document.createElement('canvas'); c.width = W0; c.height = H0; const g = c.getContext('2d'), r = rng(9); g.translate(W0 / 2, 0); const n = o.n || 25; for (let i = 0; i < n; i++) { const t = i / (n - 1), y = H0 - 8 - t * (H0 - 18), l = (o.fan ? .95 : 1) * W0 * .47 * Math.pow(sin(clamp(.12 + t * .88) * PI * .93 + .10), .75) * (1 - t * .25); for (const s of [1, -1]) { const v = 125 + r() * 95 | 0; g.fillStyle = `rgb(${v * .95 | 0},${v},${v * .8 | 0})`; g.beginPath(); g.moveTo(0, y + 5); g.quadraticCurveTo(s * l * .5, y - 1, s * l, y - 13 - t * 6); g.quadraticCurveTo(s * l * .5, y - 9, 0, y - 5); g.fill(); g.strokeStyle = 'rgba(40,50,20,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(s * l * .9, y - 11); g.stroke(); } } g.strokeStyle = '#b39a62'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, H0); g.lineTo(0, 12); g.stroke(); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
function grassTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), r = rng(5); for (let i = 0; i < 17; i++) { const e = i < 16 ? (i * .618) % 1 * 2 - 1 : .05, x = 256 + e * 30, h = 128 + r() * 90 - Math.abs(e) * 62, l = e * (150 + r() * 78), v0 = 48 + i * 4; for (let k = 0; k < 23; k++) { const t = k / 22, u = 1 - t, px = x + 2 * u * t * l * .30 + t * t * l, py = 256 - (2 * u * t * h * 1.25 + t * t * h * .82), dx = l * (.6 * (1 - 2 * t) + 2 * t), dy = -h * (2.5 * (1 - 2 * t) + 1.64 * t), q = Math.atan2(dy, dx), w = 21 * Math.pow(sin((t * .88 + .09) * PI), .8), v = v0 + t * 118 | 0; g.fillStyle = g.strokeStyle = `rgb(${v},${v},${v})`; for (const s of [1, -1]) { const a = q + s * 1.02, A = a + PI / 2, X = px + cos(a) * w, Y = py + sin(a) * w; g.beginPath(); g.moveTo(px + cos(A) * 2.4, py + sin(A) * 2.4); g.lineTo(X, Y); g.lineTo(px - cos(A) * 2.4, py - sin(A) * 2.4); g.fill(); } g.lineWidth = 2.6 * (1.3 - t); g.beginPath(); g.moveTo(px - cos(q) * 6, py - sin(q) * 6); g.lineTo(px + cos(q) * 6, py + sin(q) * 6); g.stroke(); } } const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
export function grass(n, far) {
  const g = new THREE.InstancedBufferGeometry(), p = [], ty = [], uv = [], ix = [], r = rng(far ? 21 : 11); if (far) { for (let k = 0; k < 2; k++) { const a = k * 1.7, x = cos(a) * 1.15, z = sin(a) * 1.15, o = p.length / 3; p.push(-x, 0, -z, x, 0, z, -x, 1.02, -z, x, 1.02, z); ty.push(0, 0, 1, 1); uv.push(0, 0, 1, 0, 0, 1, 1, 1); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  else for (let b = 0; b < 6; b++) { const a = b / 6 * 6.283 + r() * .8, l = .62 + r() * .35, h = .80 + r() * .35, w = .15 + r() * .04, o = p.length / 3, sx = -sin(a), sz = cos(a); for (let k = 0; k <= 4; k++) { const t = k / 4, u = Math.pow(t, 1.25) * l, y = h * (2.05 * t - 1.22 * t * t), q = w * (k ? 1 : .8); for (const s of [-1, 1]) { p.push(cos(a) * u + sx * q * s, y - Math.abs(s) * .02, sin(a) * u + sz * q * s); ty.push(t * .9 + .05); uv.push(s * .5 + .5, t); } if (k) { const e = o + k * 2; ix.push(e - 2, e - 1, e, e - 1, e + 1, e); } } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ty', new THREE.Float32BufferAttribute(ty, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const A = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) A[i] = r(); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, far ? grassMat(true, 190, new THREE.Vector2(16, 95)) : grassMat(false, 44, new THREE.Vector2(0, 22))); m.frustumCulled = false; return m;
}
// ---------- 물 ----------
export function water() { const g = new THREE.PlaneGeometry(1800, 1800, 1, 1); g.rotateX(-PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...E }, vertexShader: 'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: /* glsl */`precision highp float;precision highp sampler2DShadow;${COM}${SHX}${HF}varying vec3 vP;
void main(){float dp=-hgt(vP.xz);if(dp<0.)discard;vec3 r=vP-cameraPosition;float l=length(r);r/=l;vec2 q=vP.xz;float riv=smoothstep(260.,120.,abs(q.y+180.));vec2 fl=vec2(uT*.10*riv,0.);vec2 g=(texture2D(tD,q*.021+fl*.021+uT*.004).ba-.5)*.7+(texture2D(tD,q*.09+fl*.09-uT*.011).ba-.5)*.5+(texture2D(tD,q.yx*.31+uT*.02).ba-.5)*.25*exp(-l*.03);g*=.42*exp(-l*.004)+.05;vec3 N=normalize(vec3(-g.x,1.,-g.y));vec3 R=reflect(r,N);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(-r,N),0.),5.);
 float s=shad(vP,vec3(0.,1.,0.));vec3 mud=mix(vec3(.20,.145,.075),vec3(.085,.085,.05),smoothstep(0.,1.6,dp));vec3 body=mud*(uSunC*max(uSunD.y,0.)*.75*s+uSky*.8);vec3 sk=skyc(R);float n=texture2D(tD,R.xz/(R.y+.11)*.031).r*.7+.15;sk=mix(sk,uSunC*.28+uSky*.55,smoothstep(.55,.75,n)*.5);vec3 c=mix(body,sk,F);vec3 h=normalize(uSunD-r);c+=uSunC*s*pow(max(dot(N,h),0.),500.)*7.;
 if(uLC.x>0.){vec3 L=uLP-vP;float ld=length(L);L/=ld;c+=uLC*smoothstep(.80,.97,dot(-L,uLD))/(1.+ld*ld*.0035)*mud*.7;}
 float al=smoothstep(0.,.10,dp)*mix(clamp(dp*1.5+.35,0.,1.),1.,F);c=haze(c,vP);gl_FragColor=vec4(c,al);}` })); m.frustumCulled = false; m.renderOrder = 5; return m; }

// ---------- 화산 연기: 분화구에서 피어올라 바람에 눕는다 ----------
export function plume() { const n = 46, g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 4), r = rng(3); for (let i = 0; i < n * 4; i++) A[i] = r(); for (let i = 0; i < n; i++) A[i * 4] = i / n; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...E, uO: { value: V(P.volc[0], 178, P.volc[1]) } }, vertexShader: /* glsl */`uniform float uT;uniform vec3 uO;attribute vec4 iA;varying vec2 vQ;varying vec4 vA;varying vec3 vP;void main(){float t=fract(iA.x+uT*.0045);vec3 c=uO+vec3(-t*t*330.-t*40.,t*300.*(1.-t*.35),t*t*120.)+(iA.yzw-.5)*vec3(60.,40.,60.)*t;float s=mix(16.,115.,pow(t,.7))*(.8+.4*iA.y),a=iA.z*6.28+uT*.02*(iA.w-.5);vec4 v=viewMatrix*vec4(c,1.);vec2 q=position.xy;vQ=q;v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*s;vA=vec4(t,iA.yzw);vP=c+vec3(0.,q.y*s,0.);gl_Position=projectionMatrix*v;}`,
    fragmentShader: /* glsl */`precision highp float;${COM}varying vec2 vQ;varying vec4 vA;varying vec3 vP;void main(){float l=length(vQ);if(l>1.)discard;float n=texture2D(tD,vQ*.22+vA.yz).r*.65+texture2D(tD,vQ*.6+vA.zw).r*.35;float a=smoothstep(1.,.25,l+(.5-n)*.9)*smoothstep(0.,.04,vA.x)*smoothstep(1.,.45,vA.x)*.62;vec3 N=normalize(vec3(vQ.x,vQ.y+.35,.6));vec3 c=mix(vec3(.17,.155,.145),vec3(.36,.34,.33),vA.x+n*.3)*(uSunC*(.22+.35*max(dot(N,uSunD),0.))+uSky*1.1);c+=vec3(1.5,.30,.05)*smoothstep(.12,0.,vA.x)*(.12+uNt*.55);c=haze(c,cameraPosition+(vP-cameraPosition)*.55);gl_FragColor=vec4(c,a);}` })); m.frustumCulled = false; m.renderOrder = 4; return m; }
