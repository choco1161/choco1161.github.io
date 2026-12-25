// 태양계: 천체 배치, 재질, 궤도선, 소행성대, 혜성
import * as THREE from 'three';
import { V, D2R, bake, dirLL, lerp, clamp, rng, smooth } from './gfx.js';
import { BODIES, FLYBYS, SUN, SUN_R, HELIO } from './data.js';
import { PLANET_V, PLANET_F, ATM_F, RING_V, RING_F, SUN_F, CORONA_F } from './shaders.js';
import { makeThing, rockGeo } from './ship.js';

const sphere = new THREE.SphereGeometry(1, 128, 80), small = new THREE.SphereGeometry(1, 64, 40);
export function sunMeshes(tN, R, a = [2.2, .62, .1], b = [3.4, 2.1, .95], cor = [1, .62, .3], I = 1.5) {
  const g = new THREE.Group(), u = { uT: { value: 0 }, uI: { value: I }, uA: { value: V(...a) }, uB2: { value: V(...b) }, tN: { value: tN }, uCol: { value: V(...cor) } };
  const s = new THREE.Mesh(small, new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: SUN_F, uniforms: u })); s.scale.setScalar(R);
  const c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: CORONA_F, uniforms: { uT: u.uT, uI: { value: I * .8 }, uCol: u.uCol, tN: u.tN } })); c.scale.setScalar(R * 8); c.renderOrder = -10; g.add(s, c); g.userData = { u, face: q => c.quaternion.copy(q) }; return g;
}
export function planetMesh(tN, b, texA, texB, w, sunDir, extra = {}) {
  const def = {}; if (b.gas) def.GAS = 1; if (b.id === 'earth') def.EARTH = 1; if (b.id === 'venus') def.RADAR = 1; if (b.ring === 1) def.RINGSH = 1;
  const a = b.atm || { c: [0, 0, 0], s: 0, h: .01 }, u = { tA: { value: texA }, tB: { value: texB }, tR: { value: null }, tN: { value: tN }, uSun: { value: sunDir }, uRingN: { value: V(0, 1, 0) }, uC: { value: V() }, uTint: { value: b.id === 'mars' ? V(1.12, .7, .46) : V(1, 1, 1) }, uAtm: { value: V(...a.c) }, uAtmS: { value: a.s }, uBump: { value: b.bump || 0 }, uFill: { value: .03 }, uRad: { value: b.r }, uRadar: { value: 0 }, uCloud: { value: 0 }, uTexW: { value: w }, uLight: { value: ({ earth: .8, venus: .5, mercury: .62, moon: .5, mars: .62, jupiter: .56, saturn: .6, uranus: .55, neptune: .62, pluto: .6, enceladus: .4, europa: .5, triton: .5 })[b.id] || .62 }, uM: { value: new THREE.Matrix3() } };
  const m = new THREE.Mesh(b.r < 80 ? small : sphere, new THREE.ShaderMaterial({ vertexShader: PLANET_V, fragmentShader: PLANET_F, uniforms: u, defines: def })); m.scale.setScalar(b.r); let atm = null;
  if (a.s) { atm = new THREE.Mesh(small, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: ATM_F, uniforms: { uC: u.uC, uSun: u.uSun, uCol: { value: V(...a.c) }, uRad: u.uRad, uH: { value: a.h }, uS: { value: a.s * .85 }, uFill: u.uFill } })); atm.scale.setScalar(b.r * (1 + a.h * 5.5)); }
  return { m, atm, u, ...extra };
}
function ringTex(kind) { // 실제 고리 반지름 비율(1.2 ~ 2.4)
  const n = 2048, d = new Uint8Array(n * 4), r = rng(9), ns = Array.from({ length: 700 }, () => r()), nz = (x, f) => { x *= f; const i = Math.floor(x), t = x - i; return lerp(ns[i % 700], ns[(i + 1) % 700], t * t * (3 - 2 * t)); };
  for (let i = 0; i < n; i++) { const R = 1.2 + i / n * 1.2; let a = 0, c = [200, 180, 145]; if (kind === 1) { const f = nz(R, 60) * .4 + nz(R, 190) * .35 + nz(R, 520) * .25; if (R > 1.239 && R < 1.527) { a = .1 + .22 * f + .12 * smooth(1.35, 1.527, R); c = [135, 122, 104]; } else if (R >= 1.527 && R < 1.951) { a = .68 + .36 * f; c = [222 + 25 * f, 200 + 25 * f, 162 + 26 * f]; } else if (R < 2.027 && R >= 1.951) { a = .05 + .09 * f; c = [140, 130, 115]; } else if (R >= 2.027 && R < 2.269) { a = .52 + .26 * f; c = [200, 184, 156]; if (Math.abs(R - 2.214) < .0035) a = .02; if (Math.abs(R - 2.263) < .0015) a = .05; } else if (Math.abs(R - 2.326) < .003) { a = .25; } } else { for (const [q, w, s] of [[1.637, .0025, .22], [1.652, .0025, .22], [1.666, .0025, .22], [1.75, .003, .3], [1.786, .003, .3], [1.834, .002, .16], [1.863, .002, .24], [1.9, .002, .26], [2.0, .0055, .75]]) if (Math.abs(R - q) < w) a = s; c = [150, 158, 165]; } d.set([...c.map(x => clamp(x, 0, 255)), clamp(a) * 255], i * 4); }
  const t = new THREE.DataTexture(d, n, 1); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export class Solar {
  constructor(R, tN, sky, q) { this.R = R; this.tN = tN; this.q = q; this.scene = new THREE.Scene(); this.sky = sky; this.list = []; this.by = {}; this.t = 0; }
  async build(prog) {
    const S = this.scene, q = this.q; S.add(this.sky.grp); this.sun = sunMeshes(this.tN, SUN_R); S.add(this.sun); const W = q.tex, step = 1 / (BODIES.length + FLYBYS.length); let k = 0;
    const sunO = { ...SUN, pos: V(), kind: 'sun', scan: true }; this.list.push(sunO); this.by.sun = sunO;
    for (const b of [...BODIES, ...FLYBYS]) {
      await prog(k += step, `${b.n} 그리는 중`); const o = { ...b, gv: b.g, pos: V(), main: !!b.sites, spinA: b.id === 'moon' ? Math.atan2(-330, -620) : 1.2, dir: V() };
      if (b.parent) o.pos.copy(this.by[b.parent].pos).add(V(...b.off)); else o.pos.set(Math.cos(b.ang * D2R) * b.orb, b.y || 0, -Math.sin(b.ang * D2R) * b.orb); o.dir.copy(o.pos).negate().normalize();
      const g = o.g = new THREE.Group(); g.position.copy(o.pos); S.add(g);
      if (b.sites || b.kind === 'body') {
        const w = b.sites ? (b.r < 70 ? W / 2 : W) : Math.max(512, W / 2), tid = { ganymede: 'ice', ceres: 'callisto' }[b.id] || b.id; const A = bake(this.R, tid, w), B = b.id === 'earth' ? bake(this.R, 'earth2', w) : b.id === 'venus' ? bake(this.R, 'venusRadar', w) : null;
        const gas = b.gas || b.id === 'titan'; const p = planetMesh(this.tN, { ...b, gas, bump: b.bump ?? .03 }, A, B, w, o.dir); o.p = p; p.u.uC.value.copy(o.pos); o.ax = new THREE.Group(); o.ax.rotation.z = -(b.tilt || 0) * D2R; if (b.id === 'uranus') o.ax.rotation.set(0, -b.ang * D2R + .9, -97.8 * D2R, 'YXZ'); if (b.id === 'saturn') o.ax.rotation.set(0, (b.ang - 40) * D2R, -26.7 * D2R, 'YXZ'); o.ax.add(p.m); g.add(o.ax); if (p.atm) g.add(p.atm);
        if (b.ring) { const t = ringTex(b.ring), rg = new THREE.RingGeometry(1.2, 2.4, 180, 1); o.ax.updateMatrixWorld(true); const N = V(0, 1, 0).transformDirection(o.ax.matrixWorld); p.u.uRingN.value.copy(N); p.u.tR.value = t; const m = new THREE.Mesh(rg, new THREE.ShaderMaterial({ vertexShader: RING_V, fragmentShader: RING_F, transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { tR: { value: t }, tN: { value: this.tN }, uC: p.u.uC, uSun: p.u.uSun, uRingN: p.u.uRingN, uRad: p.u.uRad, uFill: p.u.uFill } })); m.rotation.x = -Math.PI / 2; m.scale.setScalar(b.r); o.ax.add(m); o.ringN = N; }
        if (b.id === 'enceladus') { const pl = this.jet(b.r); pl.rotation.x = Math.PI; pl.position.y = -b.r * .98; o.ax.add(pl); }
      } else if (b.kind === 'rock') { const m = new THREE.Mesh(rockGeo(4, 4), new THREE.MeshStandardMaterial({ color: '#8b7a6c', roughness: 1 })); m.scale.setScalar(b.r); g.add(m); }
      else if (b.kind === 'comet') { const m = new THREE.Mesh(rockGeo(8, 4), new THREE.MeshStandardMaterial({ color: '#5c5650', roughness: 1 })); m.scale.setScalar(b.r); g.add(m); this.comet(o); }
      else { o.thing = makeThing(b.kind); g.add(o.thing); if (b.id === 'jwst') { o.thing.lookAt(o.pos.clone().multiplyScalar(2)); o.thing.up.set(0, 1, 0); } }
      if (b.sites) o.siteP = b.sites.map(s => s.ring ? V(Math.cos(s.a * D2R) * s.ring, 0, Math.sin(s.a * D2R) * s.ring) : dirLL(...s.ll)); this.list.push(o); this.by[b.id] = o;
    }
    this.orbits(); this.belt(); this.helio();
  }
  jet(r) { return new THREE.Mesh(new THREE.ConeGeometry(r * .5, r * 1.6, 24, 1, true).translate(0, r * .8, 0).rotateX(0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x*(uv.y>.5?1.:.25)*(uv.y>.5?6.:1.),position.y,position.z*(uv.y>.5?6.:1.)*(uv.y>.5?1.:.25),1.);}', fragmentShader: 'varying vec2 vUv;void main(){float a=pow(1.-vUv.y,2.)*(.5+.5*sin(vUv.x*75.));gl_FragColor=vec4(vec3(.5,.7,.9)*a*.3,1.);}' })); }
  comet(o) {
    const away = o.pos.clone().normalize(), n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3), r = rng(6), side = V(0, 1, 0).cross(away).normalize(), up = away.clone().cross(side); for (let i = 0; i < n; i++) { const ion = i % 3 === 0, t = Math.pow(r(), 1.7), L = t * (ion ? 2300 : 1500), w = (ion ? 12 + t * 50 : 14 + t * 330), a = r() * 6.28, s = Math.sqrt(r()) * w, v = away.clone().multiplyScalar(L).addScaledVector(side, Math.cos(a) * s + (ion ? 0 : t * t * 620)).addScaledVector(up, Math.sin(a) * s * .5); p.set([v.x, v.y, v.z], i * 3); const k = (1 - t) * (1 - t) * .05; c.set(ion ? [.25 * k, .55 * k, 1.1 * k] : [.95 * k, .85 * k, .62 * k], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = softPoints(70); m.vertexShader = m.vertexShader.replace('gl_Position', 'vC*=smoothstep(30.,420.,-p.z);gl_Position'); o.g.add(new THREE.Points(g, m)); this.comPts = m;
  }
  orbits() {
    this.orb = new THREE.Group(); for (const b of BODIES) if (b.orb) { const p = []; for (let i = 0; i <= 360; i++) { const a = i * D2R; p.push(V(Math.cos(a) * b.orb, (b.y || 0) * Math.cos(a - b.ang * D2R), -Math.sin(a) * b.orb)); } this.orb.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color: new THREE.Color(b.color).multiplyScalar(.5), transparent: true, opacity: .2, depthWrite: false }))); } this.scene.add(this.orb);
  }
  belt() {
    const n = this.q.rocks, r = rng(31), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), mat = new THREE.MeshStandardMaterial({ color: '#9b8d7e', roughness: 1 }); this.rocks = []; const ge = [rockGeo(1), rockGeo(2), rockGeo(3)]; this.beltG = new THREE.Group();
    for (let k = 0; k < 3; k++) { const im = new THREE.InstancedMesh(ge[k], mat, n / 3 | 0); for (let i = 0; i < im.count; i++) { const a = r() * 6.283, R = 19500 + (r() + r() + r() - 1.5) * 2100, y = (r() + r() - 1) * 620, s = 3 + Math.pow(r(), 5) * 34; qt.set(r() - .5, r() - .5, r() - .5, r() - .5).normalize(); m4.compose(V(Math.cos(a) * R, y, -Math.sin(a) * R), qt, V(s, s, s)); im.setMatrixAt(i, m4); im.setColorAt(i, new THREE.Color().setHSL(.07, .12 + r() * .1, .4 + r() * .35)); this.rocks.push([Math.cos(a) * R, y, -Math.sin(a) * R, s]); } im.frustumCulled = false; this.beltG.add(im); }
    const N = 9000, p = new Float32Array(N * 3), c = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = r() * 6.283, R = 19500 + (r() + r() + r() - 1.5) * 2600; p.set([Math.cos(a) * R, (r() + r() - 1) * 760, -Math.sin(a) * R], i * 3); const k = .1 + r() * .16; c.set([k, k * .9, k * .78], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.dustPts = new THREE.Points(g, softPoints(9)); this.dustPts.frustumCulled = false; this.beltG.add(this.dustPts); this.scene.add(this.beltG);
  }
  helio() { const m = new THREE.Mesh(new THREE.SphereGeometry(HELIO, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tN: { value: this.tN }, uT: { value: 0 } }, vertexShader: 'varying vec3 vW,vP;void main(){vP=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'precision highp float;varying vec3 vW,vP;uniform highp sampler3D tN;uniform float uT;void main(){float d=length(cameraPosition-vW);float k=exp(-d/5200.);if(k<.004)discard;float n=texture(tN,vP*.9+uT*.002).r*texture(tN,vP*2.7).r;gl_FragColor=vec4(vec3(.25,.6,1.)*k*(.1+n*.7)*.5,1.);}' })); this.hel = m; this.scene.add(m); }
  toggleOrbits(v) { this.orb.visible = v; }
  update(dt, cam, focus) {
    this.t += dt; this.sun.userData.u.uT.value = this.t; this.sun.userData.face(cam.quaternion); this.hel.material.uniforms.uT.value = this.t; const cl = cam.position.length(); this.beltG.visible = Math.abs(cl - 19500) < 9000; this.hel.visible = cl > 52000;
    for (const o of this.list) {
      if (!o.g) continue; const d = o.pos.distanceTo(cam.position); o.g.visible = d < o.r * 900 || o.kind === 'comet'; if (!o.g.visible) continue;
      if (o.p) { o.spinA += (o.spin || .004) * dt * (focus === o ? .55 : 1); o.p.m.rotation.y = o.spinA; o.ax.updateMatrixWorld(true); o.p.u.uM.value.setFromMatrix4(o.p.m.matrixWorld); const e = o.p.u.uM.value.elements, s = 1 / o.r; for (let i = 0; i < 9; i++) e[i] *= s; o.p.u.uFill.value = lerp(o.p.u.uFill.value, focus === o ? .2 : .03, 1 - Math.exp(-dt * 2)); if (o.id === 'earth') o.p.u.uCloud.value = this.t * .00025; }
      else if (o.kind === 'rock' || o.kind === 'comet') o.g.children[0].rotation.y += dt * .1; else if (o.thing) o.thing.rotation.y += dt * o.thing.userData.spin;
    }
  }
  sitePos(o, i, out = V()) { const s = o.sites[i]; out.copy(o.siteP[i]); if (s.ring) return out.applyQuaternion(o.ax.quaternion).multiplyScalar(o.r).add(o.pos); return o.p.m.localToWorld(out); }
}
export function softPoints(sz) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { s: { value: sz }, h: { value: 700 }, k: { value: 1 } }, vertexShader: 'uniform float s,h;varying vec3 vC;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float z=s*h/max(-p.z,1.);gl_PointSize=clamp(z,1.2,90.);vC=color*min(1.,z/1.2);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float k;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*k*exp(-d*d*3.)*smoothstep(1.,.6,d),1.);}' }); }
