// 공통 도구: 수학, 난수, 지오메트리 빌더, 입력, 소리, 입자
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const $ = id => document.getElementById(id);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h).convertSRGBToLinear();

function hash2(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .28 + noise(x * 4.3, y * 4.3) * .17;

// 여러 도형을 색과 함께 하나의 메시로 합친다
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, uvs) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z).premultiply(this.base);
    const nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const v = V3(), c = C(color);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(c.r, c.g, c.b);
      if (uvs) this.u.push(uvs[i * 2], uvs[i * 2 + 1]); else this.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    return this;
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 10) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz); }
  ball(r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 10) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)).scale(sx, sy, sz), color, x, y, z); }
  // 옆모습 윤곽(z,y)을 너비 w로 밀어낸 도형
  prof(pts, w, color, x = 0, y = 0, z = 0, bevel = .06) {
    const s = new THREE.Shape(pts.map(a => new THREE.Vector2(-a[0], a[1])));
    const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 });
    g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(Math.PI / 2);
    return this.add(g, color, x, y, z);
  }
  facade(w, h, d, tint, x, y, z, bay = 3.2, fl = 3) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv, out = [];
    for (let i = 0; i < uv.count; i++) {
      const f = Math.floor(i / 6), len = f < 2 ? d : w;
      if (f === 2 || f === 3) out.push(.01, .01); else out.push(uv.getX(i) * Math.round(len / bay) / 4, uv.getY(i) * Math.round(h / fl) / 4);
    }
    return this.add(g, tint, x, y, z, 0, 0, 0, out);
  }
  geo() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2));
    g.computeBoundingSphere(); return g;
  }
  mesh(mat, cast = true) { const m = new THREE.Mesh(this.geo(), mat || MAT.plain); m.castShadow = cast; m.receiveShadow = true; return m; }
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const MAT = {};

// ---------- 입력 ----------
const Input = {
  k: {}, hit: {}, mx: 0, my: 0, lmb: false, rmb: false, click: false, locked: false, wheel: 0, jx: 0, jy: 0, touch: false, lastMouse: 0,
  down(c) { return !!this.k[c]; }, pressed(c) { return !!this.hit[c]; },
  end() { this.hit = {}; this.mx = this.my = 0; this.click = false; this.wheel = 0; }
};
addEventListener('keydown', e => {
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && typeof Game !== 'undefined' && Game.started) e.preventDefault();
  if (!e.repeat) { Input.k[e.code] = true; Input.hit[e.code] = true; }
});
addEventListener('keyup', e => { Input.k[e.code] = false; });
addEventListener('blur', () => { Input.k = {}; Input.lmb = Input.rmb = false; });
function lockMouse() { if (Input.touch) return; try { const p = $('view').requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
document.addEventListener('pointerlockchange', () => { Input.locked = document.pointerLockElement === $('view'); });
addEventListener('mousemove', e => {
  if (Input.touch) return;
  if (Input.locked || Input.rmb || Input.lmb) { Input.mx += clamp(e.movementX, -120, 120); Input.my += clamp(e.movementY, -120, 120); Input.lastMouse = performance.now(); }
});
addEventListener('contextmenu', e => { if (e.target.id === 'view') e.preventDefault(); });
addEventListener('wheel', e => { Input.wheel += Math.sign(e.deltaY); }, { passive: true });
function bindView() {
  const v = $('view');
  v.addEventListener('mousedown', e => {
    if (Input.touch) return; if (!Input.locked) lockMouse();
    if (e.button === 0) { Input.lmb = true; Input.click = true; } if (e.button === 2) Input.rmb = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) Input.lmb = false; if (e.button === 2) Input.rmb = false; });
  // 터치: 왼쪽 아래는 이동 스틱(닿은 자리에 생김), 나머지는 시점 회전. 대화 중에는 어디를 눌러도 넘어간다
  const st = $('stick'), kn = $('knob'); let look = null, lx = 0, ly = 0, mv = null, ox = 0, oy = 0; const R = 46;
  const drop = () => { mv = null; Input.jx = Input.jy = 0; kn.style.transform = ''; st.style.left = st.style.top = st.style.bottom = ''; st.classList.remove('on'); };
  v.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return; enableTouch(); e.preventDefault(); if (typeof M !== 'undefined' && M.talking) { M.tap(); return; } if (typeof Game === 'undefined' || !Game.started) return; try { v.setPointerCapture(e.pointerId); } catch (x) { }
    if (mv === null && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .38) { mv = e.pointerId; ox = e.clientX; oy = e.clientY; st.style.left = ox - 64 + 'px'; st.style.top = oy - 64 + 'px'; st.style.bottom = 'auto'; st.classList.add('on'); } else if (look === null) { look = e.pointerId; lx = e.clientX; ly = e.clientY; }
  });
  v.addEventListener('pointermove', e => {
    if (e.pointerId === mv) { let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const d = l < .14 ? 0 : 1; Input.jx = x * d; Input.jy = y * d; kn.style.transform = `translate(${x * R}px,${y * R}px)`; }
    else if (e.pointerId === look) { const k = 760 / Math.min(innerWidth, innerHeight); Input.mx += (e.clientX - lx) * k; Input.my += (e.clientY - ly) * k; lx = e.clientX; ly = e.clientY; Input.lastMouse = performance.now(); }
  });
  const end = e => { if (e.pointerId === mv) drop(); if (e.pointerId === look) look = null; }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(k, end);
  v.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); addEventListener('blur', () => { drop(); look = null; });
  document.querySelectorAll('[data-key]').forEach(b => {
    const c = b.dataset.key, up = () => { b.classList.remove('dn'); if (c === 'fire') Input.lmb = false; else Input.k[c] = false; };
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType !== 'mouse') enableTouch(); try { b.setPointerCapture(e.pointerId); } catch (x) { } b.classList.add('dn'); if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) { } if (c === 'more') { $('pad').classList.toggle('open'); return; } if (c === 'fire') Input.lmb = Input.click = true; else Input.k[c] = Input.hit[c] = true; if (b.closest('#more')) $('pad').classList.remove('open'); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, up); b.addEventListener('contextmenu', e => e.preventDefault());
  });
}
function enableTouch() { if (!Input.touch) { Input.touch = true; document.body.classList.add('touch'); } }
if (matchMedia('(pointer:coarse)').matches) enableTouch();
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') enableTouch(); }, true);
document.addEventListener('gesturestart', e => e.preventDefault());

// ---------- 소리: 전부 합성음 ----------
const Snd = {
  ac: null, vol: .7, station: 0, next: 0, step: 0,
  stations: ['라디오 끔', '제3방송 (유선)', '강 건너 FM (불법)', '남쪽 자유방송 (불법)'],
  init() {
    if (this.ac) { this.ac.resume(); return; }
    try {
      const a = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.out = a.createGain(); this.out.gain.value = this.vol; const cp = a.createDynamicsCompressor(); this.out.connect(cp); cp.connect(a.destination);
      const b = this.nb = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (type, f, g) => { const s = a.createBufferSource(); s.buffer = b; s.loop = true; const q = a.createBiquadFilter(); q.type = type; q.frequency.value = f; const v = a.createGain(); v.gain.value = g; s.connect(q); q.connect(v); v.connect(this.out); s.start(); return { q, v }; };
      this.wind = loop('bandpass', 380, .05);
      this.eng = a.createOscillator(); this.eng.type = 'sawtooth'; this.eng2 = a.createOscillator(); this.eng2.type = 'square';
      this.engF = a.createBiquadFilter(); this.engF.frequency.value = 400; this.engG = a.createGain(); this.engG.gain.value = 0;
      this.eng.connect(this.engF); this.eng2.connect(this.engF); this.engF.connect(this.engG); this.engG.connect(this.out); this.eng.start(); this.eng2.start();
      this.sir = a.createOscillator(); this.sir.type = 'triangle'; this.sirG = a.createGain(); this.sirG.gain.value = 0; this.sir.connect(this.sirG); this.sirG.connect(this.out); this.sir.start();
      this.mus = a.createGain(); this.mus.gain.value = .16; this.mus.connect(this.out);
    } catch (e) { this.ac = null; }
  },
  noise(dur, f0, f1, g, type = 'lowpass') {
    if (!this.ac || g < .004) return; const a = this.ac, t = a.currentTime, s = a.createBufferSource(); s.buffer = this.nb; const q = a.createBiquadFilter(), v = a.createGain();
    q.type = type; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(q); q.connect(v); v.connect(this.out); s.start(t, Math.random()); s.stop(t + dur);
  },
  tone(f, dur, g = .15, type = 'sine', f1, when = 0, dest) {
    if (!this.ac) return; const a = this.ac, t = Math.max(a.currentTime, when || 0), o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + .015); v.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(v); v.connect(dest || this.out); o.start(t); o.stop(t + dur + .02);
  },
  at(x, z) { const p = Game.focus; return clamp(1 - dist(x, z, p.x, p.z) / 220, 0, 1) ** 2; },
  shot(x, z, big) { const g = this.at(x, z); this.noise(big ? .5 : .2, big ? 1400 : 3800, big ? 60 : 300, (big ? .8 : .35) * g); },
  boom(x, z) { const g = this.at(x, z); this.noise(1.5, 900, 35, 1 * g); if (g > .02) this.tone(80, .8, .5 * g, 'sine', 25); },
  thud(g = .3) { this.noise(.16, 500, 70, g); }, stepS() { this.noise(.07, 1500, 500, .035); },
  ui() { this.tone(660, .07, .06, 'triangle'); }, good() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, .45, .09, 'triangle', 0, this.ac ? this.ac.currentTime + i * .11 : 0)); },
  bad() { this.tone(180, .7, .16, 'sawtooth', 70); }, coin() { this.tone(880, .1, .07, 'triangle'); this.tone(1320, .16, .06, 'triangle', 0, this.ac ? this.ac.currentTime + .07 : 0); },
  update(dt, veh, siren) {
    if (!this.ac) return; const t = this.ac.currentTime;
    this.wind.v.gain.setTargetAtTime(.03 + Env.storm * .16 + (veh && veh.s.kind === 'plane' ? .08 : 0), t, .5); this.wind.q.frequency.setTargetAtTime(300 + Math.sin(t * .4) * 120 + Env.storm * 300, t, .4);
    let g = 0, f = 40; if (veh && veh.s.eng) { const car = veh.rpm !== undefined, r = car ? veh.rpm : clamp(Math.abs(veh.speed) / veh.s.max, 0, 1.2); f = veh.s.eng * (car ? .72 + r * 1.5 : 1 + r * 1.9) * (1 + .03 * Math.sin(t * 31)); g = .055 + r * .05 + (car ? Math.abs(veh.thr || 0) * .035 : 0); }
    this.eng.frequency.setTargetAtTime(f, t, .06); this.eng2.frequency.setTargetAtTime(f * .5, t, .06); this.engF.frequency.setTargetAtTime(180 + f * 5, t, .1); this.engG.gain.setTargetAtTime(g, t, .1);
    this.sir.frequency.setTargetAtTime(620 + 260 * Math.sin(t * 5), t, .02); this.sirG.gain.setTargetAtTime(siren * .07, t, .1);
    this.music(t);
  },
  // 방송마다 박자와 음계가 다른 즉석 생성 음악
  music(t) {
    const s = this.station; if (!s) { this.next = 0; return; } if (this.next < t) this.next = t + .05;
    while (this.next < t + .25) {
      const n = this.step++, bar = Math.floor(n / 16), b = n % 16, r = hash2(n % 64 + s * 97, s * 13), r2 = hash2(n % 32, s * 31 + (bar % 4)), D = this.mus;
      const sc = s === 1 ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 4, 7, 9], root = [130.8, 146.8, 110][s - 1], ch = [[0, 3, 4, 0], [0, 4, 3, 2], [0, 3, 1, 4]][s - 1][bar % 4], st = [.17, .135, .21][s - 1];
      const fq = i => root * 2 ** (Math.floor(i / sc.length) + sc[((i % sc.length) + sc.length) % sc.length] / 12);
      if (s === 1) { if (b % 4 === 0) this.tone(fq(ch) / 2, .22, .5, 'triangle', 0, this.next, D); if (b % 4 === 2) this.tone(fq(ch + 2), .1, .2, 'square', 0, this.next, D); if (b % 2 === 0 && r > .25) this.tone(fq(ch + 7 + Math.floor(r2 * 5)), .3, .22, 'sawtooth', 0, this.next, D); }
      if (s === 2) { if (b % 4 === 0) this.tone(120, .15, .9, 'sine', 40, this.next, D); if (b % 4 === 2) this.tone(fq(ch) / 2, .16, .5, 'sawtooth', 0, this.next, D); if (r > .45) this.tone(fq(ch + 5 + Math.floor(r2 * 6)), .16, .22, 'square', 0, this.next, D); }
      if (s === 3) { if (b === 0) [0, 2, 4].forEach(i => this.tone(fq(ch + i + 3), 2.6, .2, 'triangle', 0, this.next, D)); if (b === 0 || b === 10) this.tone(fq(ch) / 2, .7, .6, 'sine', 0, this.next, D); if (b % 2 === 0 && r > .4) this.tone(fq(ch + 6 + Math.floor(r2 * 5)), .7, .28, 'sine', 0, this.next, D); }
      this.next += st;
    }
  }
};

// ---------- 입자 ----------
const FX = {
  N: 1400, i: 0,
  init(scene) {
    const N = this.N, g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 3).fill(-9999); this.col = new Float32Array(N * 4); this.siz = new Float32Array(N);
    this.v = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N); this.gr = new Float32Array(N); this.grow = new Float32Array(N); this.a0 = new Float32Array(N);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('siz', new THREE.BufferAttribute(this.siz, 1));
    this.g = g; const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { h: { value: 800 }, hdr: HDR },
      vertexShader: 'attribute vec4 col;attribute float siz;varying vec4 c;uniform float h;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(siz*h/max(.5,-p.z),420.);}',
      fragmentShader: 'varying vec4 c;uniform float hdr;void main(){float d=length(gl_PointCoord-.5)*2.;float a=c.a*smoothstep(1.,.15,d);if(a<.01)discard;gl_FragColor=vec4(hdr>.5?pow(c.rgb,vec3(2.2))*(c.r>.95?2.2:1.):c.rgb,a);}'
    });
    this.mat = m; this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
  },
  put(x, y, z, vx, vy, vz, life, size, r, g, b, a, grav = 0, grow = 0) {
    const i = this.i = (this.i + 1) % this.N; this.pos.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = this.max[i] = life; this.siz[i] = size; this.col.set([r, g, b, a], i * 4); this.a0[i] = a; this.gr[i] = grav; this.grow[i] = grow;
  },
  smoke(x, y, z, s = 1, d = .35) { this.put(x, y, z, rnd(-.4, .4), rnd(.8, 1.8), rnd(-.4, .4), rnd(1.2, 2.4), s, d, d, d * 1.05, .4, -.2, 1.2); },
  snow(x, y, z, n = 6, s = .4) { for (let i = 0; i < n; i++) this.put(x, y, z, rnd(-3, 3), rnd(1, 4), rnd(-3, 3), rnd(.3, .8), s, .9, .94, 1, .7, 8, .4); },
  debris(x, y, z, n = 12) { for (let i = 0; i < n; i++) this.put(x, y + rnd(1), z, rnd(-6, 6), rnd(2, 8), rnd(-6, 6), rnd(.6, 1.3), rnd(.12, .4), .32, .24, .17, 1, 16); },
  spark(x, y, z, n = 6) { for (let i = 0; i < n; i++) this.put(x, y, z, rnd(-4, 4), rnd(0, 5), rnd(-4, 4), rnd(.15, .4), .12, 1, .8, .35, 1, 10); },
  fire(x, y, z, s = 1) { this.put(x, y, z, rnd(-.3, .3), rnd(1.2, 2.6), rnd(-.3, .3), rnd(.3, .7), s, 1, rnd(.35, .7), .1, .8, 0, -.7); },
  boom(x, y, z, s = 1) {
    for (let i = 0; i < 26; i++) { const a = rnd(TAU), e = rnd(3, 13) * s; this.put(x, y + .5, z, Math.cos(a) * e, rnd(1, 12) * s, Math.sin(a) * e, rnd(.35, .9), rnd(1.6, 3.6) * s, 1, rnd(.4, .8), .15, 1, 2, 2); }
    for (let i = 0; i < 18; i++) this.put(x + rnd(-2, 2), y + rnd(2), z + rnd(-2, 2), rnd(-3, 3), rnd(1, 6), rnd(-3, 3), rnd(1.5, 3.4), rnd(2, 4) * s, .13, .12, .12, .7, -.3, 2.4);
    this.debris(x, y, z, 14);
  },
  update(dt) {
    for (let i = 0; i < this.N; i++) if (this.life[i] > 0) {
      this.life[i] -= dt; const j = i * 3; if (this.life[i] <= 0) { this.pos[j + 1] = -9999; continue; }
      this.v[j + 1] -= this.gr[i] * dt; this.pos[j] += this.v[j] * dt; this.pos[j + 1] += this.v[j + 1] * dt; this.pos[j + 2] += this.v[j + 2] * dt; this.siz[i] = Math.max(.02, this.siz[i] + this.grow[i] * dt); this.col[i * 4 + 3] = this.a0[i] * Math.min(1, this.life[i] / this.max[i] * 1.6);
    }
    for (const k of ['position', 'col', 'siz']) this.g.attributes[k].needsUpdate = true;
  }
};
