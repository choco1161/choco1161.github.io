// 재질과 빛. 모든 재질이 같은 하늘색, 안개, 도시 불빛 지도를 함께 쓴다
import * as THREE from 'three';
import { W, lerp, rng } from './data.js';
const C = h => new THREE.Color(h), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const U = { uN: { value: 1 }, uT: { value: 0 }, uTop: { value: C(0) }, uHor: { value: C(0) }, uBand: { value: C(0) }, uSkyK: { value: 4 }, uSun: { value: V3(0, 1, 0) }, uSunC: { value: C(0) }, uFog: { value: 6e-5 }, uWB: { value: new THREE.Vector4() }, uGlow: { value: null }, uHt: { value: null }, uGround: { value: null }, uCV: { value: null }, uSign: { value: null }, uNoise: { value: null }, uWet: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 } };
export const COMMON = `
uniform float uN,uT,uSkyK,uFog,uRefOn; uniform vec3 uTop,uHor,uBand,uSun,uSunC; uniform vec4 uWB; uniform sampler2D uGlow,uHt,uNoise,uRef; uniform mat4 uRefM;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 skyCol(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor,uTop,1.-exp(-h*uSkyK));vec2 a=normalize(d.xz+1e-5),b=normalize(uSun.xz+1e-5);float s=dot(a,b)*.5+.5;c+=uBand*pow(s,2.4)*exp(-h*6.5);float k=max(dot(normalize(d),uSun),0.);c+=uSunC*(pow(k,24.)*.10+pow(k,200.)*.22);return c;}
vec3 cityGlow(vec3 p){return texture2D(uGlow,(p.xz-uWB.xy)/uWB.zw).rgb;}
float landY(vec2 p){return texture2D(uHt,(p-uWB.xy)/uWB.zw).r;}
vec3 applyFog(vec3 c,vec3 p){vec3 d=p-cameraPosition;float l=length(d);float f=1.-exp(-pow(l*uFog,1.15)*(p.y>400.?.6:1.));return mix(c,skyCol(vec3(d.x,max(d.y,0.)*.4+l*.012,d.z)/l),clamp(f,0.,1.));}
`;
// 표준 재질에 도시 불빛과 하늘 안개를 심는다
export function patch(m, o = {}) {
  m.fog = false; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.u || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + (o.vd || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.v || '')).replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + COMMON + (o.fd || ''))
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (o.f || ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (o.r || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.n || ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.noglow ? '' : '{float hg=vWP.y-max(landY(vWP.xz),0.);totalEmissiveRadiance+=diffuseColor.rgb*cityGlow(vWP)*uN*' + (o.gk || '1.') + '*exp(-max(hg,0.)*.075);}\n') + (o.e || ''))
      .replace('#include <opaque_fragment>', (o.o || '') + '\n#include <opaque_fragment>').replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vWP);\n#include <tonemapping_fragment>');
  }; const key = (o.key || '') + (o.noglow ? 'n' : '') + (o.gk || '') + (o.v || '').length + '|' + (o.f || '').length + '|' + (o.e || '').length; m.customProgramCacheKey = () => key; return m;
}
const cache = new Map();
export function mat(color, rough = .6, metal = 0, x = {}) { const k = [color, rough, metal, JSON.stringify(x)].join(); let m = cache.get(k); if (!m) { const { cc, ...q } = x; m = patch(cc ? new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: cc, clearcoatRoughness: .06, ...q }) : new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...q })); cache.set(k, m); } return m; }
export const glow = (color, k = 3) => { const key = 'g' + color + k; let m = cache.get(key); if (!m) { m = new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k) }); m.fog = false; cache.set(key, m); } return m; };
/* ---------- 시간대 ---------- */
const PRE = {
  dusk: { N: 1, top: '#0b1740', hor: '#4c4a66', band: '#ff7434', bk: .75, k: 4.2, sun: [-.86, .035, -.28], sc: '#ffb183', si: .30, hs: '#5a70a0', hg: '#4a3e44', hi: 1.3, fog: 5.2e-5, exp: 1.12, env: .8, stars: .35, name: '해질녘' },
  night: { N: 1.15, top: '#02040d', hor: '#151c30', band: '#2b2233', bk: .5, k: 3.4, sun: [.42, .52, .55], sc: '#9db8ff', si: .42, hs: '#27365e', hg: '#1a1a22', hi: .75, fog: 4.6e-5, exp: 1.25, env: .55, stars: 1, name: '밤' },
  dawn: { N: .42, top: '#3f6aa8', hor: '#d9b7a4', band: '#ffa45c', bk: .8, k: 3.4, sun: [.90, .16, .30], sc: '#ffc08a', si: 2.6, hs: '#8fb0dc', hg: '#6a5a50', hi: 1.25, fog: 7e-5, exp: .82, env: .8, stars: 0, name: '아침' },
  day: { N: 0, top: '#1f62b8', hor: '#a9cbe6', band: '#fff2d8', bk: .12, k: 4.2, sun: [.38, .74, .46], sc: '#fff1da', si: 3.5, hs: '#b6d4f2', hg: '#7d766a', hi: 1.35, fog: 5e-5, exp: .62, env: .8, stars: 0, name: '낮' } };
export const TIMES = ['dusk', 'night', 'dawn', 'day']; export const timeName = k => PRE[k].name;
export class Sky {
  constructor(scene, ren) {
    this.scene = scene; this.ren = ren; this.sun = new THREE.DirectionalLight(); this.hemi = new THREE.HemisphereLight(); scene.add(this.sun, this.sun.target, this.hemi); this.uS = { value: 0 }; this.uBig = { value: 1 };
    const mk = () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uS: this.uS, uBig: this.uBig }, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: COMMON + `uniform float uS,uBig;varying vec3 vD;float fb(vec2 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*texture2D(uNoise,p).r;p=p*2.03+.17;w*=.5;}return a;}
void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);if(d.y>.0&&uBig>.5){vec2 p=d.xz/(d.y+.12);float n=fb(p*.055+uT*.00025),m=fb(p*.13+n*.35);float cl=smoothstep(.50,.72,n*.62+m*.42)*smoothstep(.0,.16,d.y);float si=max(dot(normalize(d),uSun),0.);vec3 cc=mix(uHor*.72+uTop*.35,uHor*1.15+uBand*(.35+.5*pow(dot(normalize(d.xz),normalize(uSun.xz))*.5+.5,2.))+uSunC*.10,m)+uSunC*pow(si,8.)*.25;c=mix(c,cc,cl*.62);
vec3 g=d*190.;vec3 id=floor(g);float s=hh(id.xy+id.z*17.3);vec3 f=fract(g)-.5;c+=vec3(.8,.9,1.)*step(.9965,s)*smoothstep(.32,.0,length(f))*uS*(1.-cl)*(.6+.4*sin(uT*2.+s*900.))*1.3*smoothstep(.03,.3,d.y);
float mo=dot(d,uSun);if(uS>.8){vec3 md=(d-uSun*mo)*62.;c+=vec3(1.,.97,.9)*smoothstep(.99962,.99972,mo)*(1.5+.6*(texture2D(uNoise,md.xy*.25+.3).r-.5));}else c+=uSunC*smoothstep(.99955,.9998,mo)*6.;}gl_FragColor=vec4(c,1.);}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mk()); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome); this.dome.layers.enable(1);
    this.envS = new THREE.Scene(); const d2 = new THREE.Mesh(this.dome.geometry, mk()); d2.material.depthTest = false; this.envS.add(d2); this.pm = new THREE.PMREMGenerator(ren); this.big = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .12, 40, 1, true), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, uniforms: U, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: COMMON + 'varying vec3 p;void main(){float a=atan(p.z,p.x);float n=hh(vec2(floor(a*26.),floor(p.y*70.)));float b=hh(vec2(floor(a*26.),3.));gl_FragColor=vec4(vec3(1.,.72,.42)*step(.72,n)*uN*2.2+.01,step(p.y,-.05+b*.1));}' })); this.envS.add(this.big);
  }
  set(k) { const p = PRE[k]; this.k = k; U.uN.value = p.N; U.uTop.value.set(p.top); U.uHor.value.set(p.hor); U.uBand.value.set(p.band).multiplyScalar(p.bk); U.uSkyK.value = p.k; U.uSun.value.set(...p.sun).normalize(); U.uSunC.value.set(p.sc).multiplyScalar(Math.min(1.4, .5 + p.si * .3)); U.uFog.value = p.fog; this.uS.value = p.stars; this.sun.color.set(p.sc); this.sun.intensity = p.si; this.hemi.color.set(p.hs); this.hemi.groundColor.set(p.hg); this.hemi.intensity = p.hi; this.ren.toneMappingExposure = p.exp; this.scene.environmentIntensity = p.env;
    const old = this.rt; this.rt = this.pm.fromScene(this.envS, 0, .1, 10); this.scene.environment = this.rt.texture; old && old.dispose(); this.dirty = true; }
  follow(p) { const s = U.uSun.value, y = Math.max(s.y, .28), l = Math.hypot(s.x, y, s.z); this.sun.target.position.copy(p); this.sun.position.set(p.x + s.x / l * 160, p.y + y / l * 160, p.z + s.z / l * 160); }
}
/* ---------- 지도에서 만든 그림: 땅 색, 도시 불빛, 높이 ---------- */
const canv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function worldTextures(q) {
  const { NX, NZ, CV, roads, B, X0, Z0 } = W; U.uWB.value.set(X0 - 5, Z0 - 5, NX * 10, NZ * 10);
  const h = new Uint16Array(NX * NZ), tH = THREE.DataUtils.toHalfFloat; for (let i = 0; i < h.length; i++) h[i] = tH(W.H[i]); const ht = new THREE.DataTexture(h, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true; U.uHt.value = ht;
  const cls = new Uint8Array(NX * NZ); for (let i = 0; i < cls.length; i++) cls[i] = (CV[i] & 15) * 16 + 8; const ct = new THREE.DataTexture(cls, NX, NZ, THREE.RedFormat); ct.minFilter = ct.magFilter = THREE.NearestFilter; ct.unpackAlignment = 1; ct.needsUpdate = true; U.uCV.value = ct;
  const pal = [[104, 102, 98], [34, 52, 28], [70, 92, 44], [196, 170, 124], [104, 100, 52], [96, 95, 94], [140, 136, 130], [128, 104, 80], [84, 78, 70]], a = canv(NX, NZ), g = a.getContext('2d'), im = g.createImageData(NX, NZ), r = rng(5);
  for (let i = 0; i < cls.length; i++) { const c = pal[Math.min(8, CV[i] & 15)], n = .9 + r() * .2; im.data[i * 4] = c[0] * n; im.data[i * 4 + 1] = c[1] * n; im.data[i * 4 + 2] = c[2] * n; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
  const l = canv(NX, NZ), e = l.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, NX, NZ); e.globalCompositeOperation = 'lighter'; g.lineCap = e.lineCap = 'round';
  const line = (c, R) => { c.beginPath(); for (let j = 0; j < R.n; j++) c[j ? 'lineTo' : 'moveTo']((R.p[j * 3] - X0) / 10 + .5, (R.p[j * 3 + 2] - Z0) / 10 + .5); c.stroke(); };
  for (const R of roads) { if (R.ty === 2) continue; if (!R.ty) { g.strokeStyle = R.k <= 3 ? '#4b4c50' : '#5a5a5c'; g.lineWidth = Math.max(.55, R.w / 10); line(g, R); } if (R.k <= 4) { const k = [.30, .34, .30, .24, .12][R.k]; for (const [w, m] of [[5.5, .28], [2.6, .6]]) { e.strokeStyle = `rgba(255,${R.k <= 1 ? 170 : 184},${R.k <= 1 ? 86 : 112},${k * m})`; e.lineWidth = w; line(e, R); } } }
  for (let i = 0; i < B.n; i++) { const k = B.k[i]; if (k !== 2 && k !== 3) continue; const o = B.off[i], x = (B.X[o] - X0) / 10, z = (B.Z[o] - Z0) / 10, s = r(), c = s < .3 ? '255,120,90' : s < .55 ? '150,190,255' : s < .7 ? '255,110,200' : '255,226,180'; e.fillStyle = `rgba(${c},.10)`; e.beginPath(); e.arc(x, z, 2.1, 0, 7); e.fill(); }
  const mk = (c, sr) => { const t = new THREE.CanvasTexture(c); t.flipY = false; if (sr) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }; U.uGround.value = mk(a, true); U.uGlow.value = mk(l, true); W.cg = a; W.cl = l;
  const N = 256, nd = new Uint8Array(N * N * 4), base = []; for (let o = 0; o < 5; o++) { const s = 8 << o, q = new Float32Array(s * s); for (let i = 0; i < q.length; i++) q[i] = r(); base.push([s, q]); }
  const nv = (x, y) => { let v = 0, w = .5; for (const [s, q] of base) { const a = x / N * s, b = y / N * s, i = a | 0, j = b | 0, u = a - i, t = b - j, uu = u * u * (3 - 2 * u), tt = t * t * (3 - 2 * t), Q = (i, j) => q[(j % s) * s + i % s]; v += w * lerp(lerp(Q(i, j), Q(i + 1, j), uu), lerp(Q(i, j + 1), Q(i + 1, j + 1), uu), tt); w *= .5; } return v; }, hv = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) hv[y * N + x] = nv(x, y);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = hv[y * N + (x + 1) % N] - hv[i], dy = hv[((y + 1) % N) * N + x] - hv[i]; nd[i * 4] = hv[i] * 255; nd[i * 4 + 1] = 128 + dx * 900; nd[i * 4 + 2] = 128 + dy * 900; nd[i * 4 + 3] = 255; }
  const nt = new THREE.DataTexture(nd, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.generateMipmaps = true; nt.anisotropy = 8; nt.needsUpdate = true; U.uNoise.value = nt;
  U.uSign.value = signs();
}
function signs() { const S = 2048, c = canv(S, S / 2), g = c.getContext('2d'), r = rng(11), T = ['돼지국밥', '밀면', '노래연습장', '약국', '부동산', '커피', '치킨·호프', '활어회센터', '부산어묵', '미용실', 'PC방', '한의원', '영어학원', '당구장', '24시 편의점', '곰장어', '세탁소', '치과의원', '씨앗호떡', '낙지볶음', '정형외과', '횟집', '만화카페', '김밥나라', '철물점', '꽃집', '안경점', '포차거리', '스터디카페', '빵집', '태권도', '모텔 바다'];
  const P = [['#c4161c', '#fff'], ['#fff6e2', '#b3161a'], ['#0b5a3c', '#fff'], ['#123a7a', '#ffe98a'], ['#f2b705', '#241300'], ['#1c1c20', '#ff5fa0'], ['#ffffff', '#1a3f94'], ['#e8541c', '#fff'], ['#101418', '#7fe7ff'], ['#5a2d86', '#fff']];
  T.forEach((t, i) => { const x = i % 4 * S / 4, y = (i / 4 | 0) * S / 16, p = P[Math.floor(r() * P.length)], w = S / 4, h = S / 16; g.fillStyle = p[0]; g.fillRect(x, y, w, h); g.fillStyle = p[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 98; g.font = `900 ${f}px "Black Han Sans","Malgun Gothic",sans-serif`; while (g.measureText(t).width > w * .88) g.font = `900 ${f -= 4}px "Black Han Sans","Malgun Gothic",sans-serif`; g.fillText(t, x + w / 2, y + h / 2 + 5); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; }
/* ---------- 건물 ---------- */
export const bldMat = patch(new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0 }), { key: 'bld', gk: '1.5', u: {}, vd: 'attribute vec4 aW;attribute vec4 aB;varying vec4 vW;varying vec4 vB;varying float vUp;', v: 'vW=aW*.1;vB=aB;vUp=normal.y;',
  fd: `uniform sampler2D uSign;varying vec4 vW;varying vec4 vB;varying float vUp;vec3 wE;float wR,wM;
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}`,
  f: `{float sd=vB.x,kd=floor(vB.y*255.+.5),H=vW.z,L=vW.w;vec2 p=vW.xy;wE=vec3(0.);wR=.85;wM=0.;vec3 c;float r1=fract(sd*7.31),r2=fract(sd*31.7),r3=fract(sd*91.3);
if(vUp>.5||kd==8.){float n=texture2D(uNoise,vWP.xz*.06).r;c=(kd==0.||kd==2.||kd==5.)&&r1<.62?mix(vec3(.05,.20,.12),vec3(.09,.29,.17),n):mix(vec3(.20),vec3(.34,.33,.31),n);if(kd==0.&&vB.z>.5)c=mix(r2<.4?vec3(.10,.25,.38):r2<.7?vec3(.30,.13,.09):vec3(.34),c,.3);if(kd==7.)c=vec3(.07,.075,.08);if(kd==4.)c=mix(vec3(.12,.2,.32),vec3(.35),r2);if(kd==8.)c=r1<.4?vec3(.75,.62,.10):r1<.7?vec3(.08,.28,.55):vec3(.45,.43,.4);}
else{vec2 g;vec2 fr;vec3 wall;vec3 gl=vec3(.035,.05,.065);float lit=.0,side=step(L,15.);
if(kd==1.){g=vec2(3.4,2.9);fr=vec2(.86,.62);wall=mix(vec3(.62,.60,.56),vec3(.50,.52,.55),r1);float st=step(.80,fract(p.x/ (18.+r2*16.)+r3));vec3 ac=mix(vec3(.24,.32,.45),vec3(.45,.28,.18),step(.5,r2));wall=mix(wall,ac,st*.75);if(side>.5&&H>24.){fr.x=.26;wall=mix(wall,ac,.35*step(H*.72,p.y));}lit=.40;}
else if(kd==3.){g=vec2(1.6,3.8);fr=vec2(.94,.90);wall=mix(vec3(.16,.19,.22),vec3(.30,.31,.33),r1);gl=mix(vec3(.03,.07,.10),vec3(.06,.08,.09),r2);lit=.34;wM=.0;}
else if(kd==9.){g=vec2(1.5,3.6);fr=vec2(.95,.93);wall=vec3(.10,.17,.22);gl=vec3(.045,.13,.18);lit=.24;}
else if(kd==2.){g=vec2(2.6+r2*1.6,3.4);fr=vec2(.80,.58);wall=mix(mix(vec3(.46,.42,.38),vec3(.32,.17,.12),step(.6,r1)),vec3(.58),step(.8,r3));lit=.42;}
else if(kd==4.){g=vec2(6.,5.);fr=vec2(.5,.22);wall=mix(vec3(.36,.42,.48),vec3(.52,.50,.45),r1)*(.92+.08*step(.5,fract(p.x*1.4)));lit=.16;}
else if(kd==5.){g=vec2(3.,3.6);fr=vec2(.82,.55);wall=mix(vec3(.45,.26,.18),vec3(.6,.56,.48),r1);lit=.12;}
else {g=vec2(3.1+r2,3.);fr=vec2(.44,.42);wall=mix(vec3(.55,.50,.43),vec3(.40,.24,.17),step(.55,r1))*(.8+.35*r3);if(vB.z>.5)wall=mix(vec3(.66,.63,.57),hue(sd*3.7)*.42+.34,.62)*(.8+.3*r3);lit=.42;}
float dirt=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y)*.05).r;wall*=.80+.34*dirt;wall*=1.-.22*exp(-p.y*.5);
float gf=(kd==2.||kd==3.)?4.2:kd==1.?.0:0.;vec2 q=vec2(p.x/g.x,(p.y-gf)/g.y),id=floor(q),f=fract(q)-.5;vec2 w=fwidth(q);vec2 b=.5*fr;vec2 aa=max(w,.012);vec2 m2=smoothstep(b+aa,b-aa,abs(f-vec2(0.,.05)));float win=m2.x*m2.y;float far=smoothstep(.35,1.1,max(w.x,w.y));win=mix(win,fr.x*fr.y,far);
win*=step(p.y,H-.9)*step(gf,p.y)*step(kd==0.?2.:0.,L-1.5);
float h1=hh(id+floor(sd*977.)),h3=hh(id*1.7+floor(sd*613.)+9.);float fl=hh(vec2(id.y,floor(sd*431.)));if(kd==3.||kd==9.)lit*=.35+1.5*step(.55,fl);if(kd==1.){id.x=floor(q.x/2.);h1=hh(id+floor(sd*977.));}
float on=step(1.-lit,h1);vec3 lc=h3<.55?vec3(1.,.70,.38):h3<.86?vec3(1.,.88,.70):vec3(.72,.86,1.);float cur=.55+.45*smoothstep(-.5,.5,f.y)+.35*step(.12,abs(f.x))*(h3-.4);
vec3 le=lc*on*cur*(.35+.8*h3);le=mix(le,vec3(1.,.80,.56)*min(lit,.42)*.42*(.6+.8*r2)*((kd==3.||kd==9.)?.75:1.),far);if(kd==9.)wE=vec3(0.);
float mul=1.-.75*step(.93,abs(f.x)*2./fr.x)*(1.-far);if(kd==1.)mul*=1.-.8*step(abs(abs(f.x)-.02),.018)*(1.-far);
c=mix(wall,gl,win);wR=mix(.86,(kd==3.||kd==9.)?.07:.16,win);wM=mix(0.,(kd==3.||kd==9.)?.55:.0,win);wE=le*win*mul*uN*.72;if(kd==9.)wE+=vec3(.010,.034,.050)*uN*(.6+.8*p.y/300.);
if(kd==1.)c*=1.-.25*smoothstep(.36,.5,f.y+.0)*(1.-far)*step(.1,1.-win);
if(kd==1.&&H>30.){float t=smoothstep(H-2.4,H-1.8,p.y);wE+=t*mix(vec3(1.,.75,.4),vec3(.4,.7,1.),step(.6,r3))*step(.55,r2)*uN*.9;}
if((kd==2.||kd==3.&&r1<.5)&&L>4.){float sh=step(p.y,3.2);float cell=floor(p.x/5.);float sx=fract(p.x/5.);float s1=hh(vec2(cell,floor(sd*733.)));if(sh>.5){float o=step(.04,sx)*step(sx,.96)*step(.35,p.y)*step(p.y,2.9);c=mix(c*.6,vec3(.08),o);wE=mix(wE,mix(vec3(1.,.74,.46),vec3(.78,.88,1.),step(.62,s1))*(.10+1.15*pow(texture2D(uNoise,vec2(p.x*.11+s1,p.y*.10+s1)).r,1.6))*(.55+.45*smoothstep(.3,2.8,p.y))*(1.-.6*step(.965,abs(sx-.5)*2.+.47*step(abs(sx-.5),.012)))*uN*.95,o*step(.18,s1));wR=mix(.8,.1,o);}
float fy=(p.y-3.25)/.95;float rows=kd==2.?1.+floor(r3*3.):1.;for(int i=0;i<3;i++){if(float(i)>=rows)break;float yy=fy-float(i)*3.4/.95;if(yy>0.&&yy<1.){float cc=floor(p.x/5.+float(i)*.37);float xx=fract(p.x/5.+float(i)*.37);float s=hh(vec2(cc,float(i)*7.+floor(sd*733.)));if(s>.22&&xx>.03&&xx<.97){float k=floor(fract(s*57.3)*32.);vec2 uv=vec2((mod(k,4.)+(.97-xx)/.94)/4.,(floor(k/4.)+1.-yy)/16.);vec3 t=texture2D(uSign,uv).rgb;c=t*.8;wE=t*uN*1.15;wR=.4;}}}}
}diffuseColor.rgb=c;}`, r: 'roughnessFactor=wR;', e: 'totalEmissiveRadiance+=wE;' });
bldMat.onBeforeCompile = (f => s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=wM;'); })(bldMat.onBeforeCompile);
/* ---------- 땅 ---------- */
const WETREF = `vec3 wetRef(vec3 p,vec3 n,float rough){vec4 q=uRefM*vec4(p,1.);vec2 uv=q.xy/q.w+n.xz*.05;vec3 c=texture2D(uRef,uv).rgb;c=c*.4+.15*(texture2D(uRef,uv+vec2(0.,rough)).rgb+texture2D(uRef,uv-vec2(0.,rough)).rgb+texture2D(uRef,uv+vec2(rough*.4,rough*2.)).rgb+texture2D(uRef,uv-vec2(rough*.4,rough*2.)).rgb);return c;}`;
export const landMat = patch(new THREE.MeshStandardMaterial({ roughness: .95 }), { key: 'land', u: {}, fd: 'uniform sampler2D uGround,uCV;float lW,lS;' + WETREF,
  f: `{vec2 uv=(vWP.xz-uWB.xy)/uWB.zw;vec3 n1=texture2D(uNoise,vWP.xz*.021).rgb,n2=texture2D(uNoise,vWP.xz*.17).rgb;float k=floor(texture2D(uCV,uv+(n2.gb-.5)*.0011).r*255./16.);vec3 c=texture2D(uGround,uv+(n1.gb-.5)*.0004).rgb;if(k==0.)c=mix(c,vec3(.075,.10,.045),smoothstep(.93,.84,normalize(vNormal*mat3(viewMatrix)).y)*.9);float near=exp(-distance(vWP,cameraPosition)*.006);
c*=.72+.56*n1.r;c*=mix(1.,.6+.8*n2.r,near);if(k==3.){float rp=texture2D(uNoise,vWP.xz*vec2(.6,.25)).r;c=vec3(.60,.50,.36)*(.80+.22*n1.r+.18*rp*near);}if(k==0.||k==5.||k==6.){vec2 g=abs(fract(vWP.xz/3.)-.5);c*=1.-.16*near*step(.485,max(g.x,g.y));}
lW=0.;if(k==3.||vWP.y<1.2){float wl=.55+.16*sin(uT*.42+vWP.x*.011)+.1*(n1.r-.5);lW=1.-smoothstep(wl*.75,wl*1.35,vWP.y);c*=1.-.52*lW;}lS=k==3.?1.:0.;diffuseColor.rgb=c;}`, e:'totalEmissiveRadiance+=diffuseColor.rgb*lS*uN*vec3(.20,.135,.075)*smoothstep(.2,2.6,vWP.y+.6);', r: 'roughnessFactor=mix(roughnessFactor,.16,lW);',
  n: `{vec3 a=texture2D(uNoise,vWP.xz*.23).rgb,b=texture2D(uNoise,vWP.xz*.9).rgb;vec2 q=(a.gb+b.gb-1.)*exp(-distance(vWP,cameraPosition)*.02)*.5*(1.-lW);normal=normalize(normal+(viewMatrix*vec4(q.x,0.,q.y,0.)).xyz);}`,
  o: `if(lW>.01&&uRefOn>.5){vec3 v=normalize(cameraPosition-vWP);float fr=.06+.8*pow(1.-max(v.y,0.),4.);vec3 n=(texture2D(uNoise,vWP.xz*.35).gbr-.5)*.10;outgoingLight=mix(outgoingLight,wetRef(vWP,vec3(n.x,0.,n.y),.006),lW*fr);}` });
/* ---------- 길 ---------- */
export const roadMat = patch(new THREE.MeshStandardMaterial({ roughness: .82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), { key: 'road', gk: '.35', vd: 'attribute vec4 aR;attribute vec4 aJ;varying vec4 vR;varying vec4 vJ;', v: 'vR=aR;vJ=aJ;', fd: `varying vec4 vR;varying vec4 vJ;float rG,rS;
float fU;float ln(float x,float w){float a=fU;return smoothstep(w+a,w,abs(x))*min(1.,w*2./max(a,.001)+.25);}`,
  f: `{float u=vR.x,s=vR.y,hw=vR.z,k=vR.w,jd=vJ.x;vec3 n1=texture2D(uNoise,vWP.xz*.03).rgb,n2=texture2D(uNoise,vWP.xz*.45).rgb;float a=abs(u);vec3 c=vec3(.064,.066,.071)*(.70+.5*n1.r+.45*n2.r);if(k>4.5)c=vec3(.13,.128,.122)*(.75+.5*n1.r+.2*n2.r);rG=n1.r;rS=0.;
fU=fwidth(u);float mk=smoothstep(11.,12.,jd),wr=.65+.5*n2.r;vec3 wh=vec3(.62)*wr,ye=vec3(.70,.42,.04)*wr;
if(k<3.5){if(a>hw&&vJ.z<.5){rS=1.;vec2 t=vec2(u*2.2,s*2.2);float br=step(.06,fract(t.x))*step(.05,fract(t.y+.5*floor(t.x)));c=mix(vec3(.17,.16,.15),vec3(.30,.27,.24)*(.8+.4*hh(floor(vec2(t.x,t.y+.5*floor(t.x))))),br);c=mix(c,vec3(.36),step(a,hw+.22));if(abs(a-hw-1.25)<.17)c=vec3(.55,.40,.04);if(jd<9.)discard;}
else{c=mix(c,wh,ln(a-(hw-.35),.07)*mk);float ow=vJ.y;float lw=3.2;if(ow<.5){c=mix(c,ye,max(ln(u-.16,.07),ln(u+.16,.07))*mk);float x=a-.16;float l=x/lw;float q=(fract(l+.5)-.5)*lw;if(l>.5&&a<hw-1.6)c=mix(c,wh,ln(q,.065)*step(.5,fract(s/8.))*mk);}else{float x=u+hw-.35;float l=x/lw;float q=(fract(l+.5)-.5)*lw;if(l>.5&&u<hw-1.6)c=mix(c,wh,ln(q,.065)*step(.5,fract(s/8.))*mk);}
if(jd>4.5&&jd<8.7&&a<hw-.3&&vJ.z<.5)c=mix(c,wh,smoothstep(.45,.5,fract(u/.95)));if(jd>10.&&jd<10.45&&a<hw-.4&&vJ.z<.5)c=mix(c,wh,step(ow>.5?-99.:0.,u));}}
diffuseColor.rgb=c;}`, r: 'roughnessFactor=mix(mix(.62,.92,rG),.8,rS);',
  e: `{float k=vR.w;if(k<4.5){float sp=k<3.5?36.:42.;float s=vR.y;float n=floor(s/sp),q=(fract(s/sp)-.5)*sp;float sd=mod(n,2.)<.5?1.:-1.;float d1=length(vec2(q,vR.x-sd*(vR.z-1.2)));float q2=q-sign(q)*sp;float d2=length(vec2(q2,vR.x+sd*(vR.z-1.2)));float b=k<3.5&&vR.z>5.8?length(vec2(q,vR.x+sd*(vR.z-1.2))):99.;float l=1./(1.+pow(d1/6.4,3.))+1./(1.+pow(d2/6.4,3.))+1./(1.+pow(b/6.4,3.));vec3 lc=k<1.5?vec3(1.,.62,.28):k<3.5?vec3(1.,.80,.56):vec3(1.,.90,.74);totalEmissiveRadiance+=diffuseColor.rgb*lc*l*uN*(k<3.5?1.9:.9);}}` });
export { WETREF };
