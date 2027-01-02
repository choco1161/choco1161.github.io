// 부서지는 건물: 벽·창·바닥판 단위로 뜯겨 나가고, 버티는 벽이 모자라면 층이 무너진다
import * as THREE from 'three';
import { clamp, lerp, rng, rand, pick, box, cyl, merge, extrudeX, loft, segBox, boxUV, noise, sstep } from './util.js';
import { T, canvasTex } from './textures.js';
import { ROADS, POINTS, HALF } from './world.js';

const W = 4, FH = 3.2, TH = .26, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function panel(holes, uv) { const s = new THREE.Shape([[-2, -1.6], [2, -1.6], [2, 1.6], [-2, 1.6]].map(p => new THREE.Vector2(...p))); for (const [x0, y0, x1, y1] of holes) s.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(p => new THREE.Vector2(...p)))); return merge([new THREE.ExtrudeGeometry(s, { depth: TH, bevelEnabled: false }).translate(0, 0, -TH / 2)], uv); }
const frame = (x0, y0, x1, y1, mull = 1) => { const g = [], w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; g.push(box(w, .07, .12, cx, y0 + .035, 0), box(w, .07, .12, cx, y1 - .035, 0), box(.07, h, .12, x0 + .035, cy, 0), box(.07, h, .12, x1 - .035, cy, 0)); for (let i = 1; i <= mull; i++) g.push(box(.06, h, .1, x0 + w * i / (mull + 1), cy, 0)); g.push(box(w + .24, .1, .42, cx, y0 - .05, .1)); return g; };

export const SIGNS = { 1: ['남촌약국', '강변식당', '한울마트', '새벽김밥', '우리철물', '평화다방', '대성정육점', '희망부동산'], [-1]: ['문화회관', '협동농장', '인민상점', '혁신관', '식료상점', '과학농사'] };
const STY = {
  apt: { nx: 7, nz: 3, f: 9, w: 'pl', roof: 'flat', balc: 1, cols: ['#e9e4d8', '#dfe3e2'], acc: ['#8fa9b8', '#c9ad8c'], num: 1, base: 1 },
  villa: { nx: 3, nz: 3, f: 4, w: 'br', roof: 'flat', cols: ['#ffffff', '#e8cdb8', '#d8b8a0'], ac: 1 },
  shop: { nx: 3, nz: 2, f: 3, w: 'pl', roof: 'flat', shop: 1, cols: ['#d9d2c2', '#c8cfd0', '#d6c3ab'], ac: 1 },
  house: { nx: 3, nz: 2, f: 1, w: 'pl', roof: 'gable', cols: ['#f2ede0'], tile: ['#4a4e54', '#3f4348', '#5a4a44'] },
  nkapt: { nx: 7, nz: 3, f: 6, w: 'pl', roof: 'flat', balc: 1, cols: ['#bccfbf', '#dfc3b3', '#b7c6d2', '#e2d6b4'], base: 1 },
  hall: { nx: 6, nz: 4, f: 2, w: 'pl', roof: 'gable', cols: ['#e6dcc4'], tile: ['#6d5a4c'], col: 1, banner: 1 },
  nkhouse: { nx: 3, nz: 2, f: 1, w: 'pl', roof: 'gable', cols: ['#f4f1e8', '#eee6d2'], tile: ['#b5643e', '#a5573a', '#c0764c'] },
  hq: { nx: 4, nz: 3, f: 2, w: 'co', roof: 'flat', cols: ['#a9a99a'], hq: 1, tough: 2.6 },
  ware: { nx: 5, nz: 3, f: 1, w: 'br', roof: 'gable', cols: ['#d8c8b8'], tile: ['#6a7478'] },
};

export class Buildings {
  constructor(scene, world, G) { this.scene = scene; this.world = world; this.G = G; this.list = []; this.props = []; this.bodies = []; this.queue = []; this.types = {}; }
  build() {
    const M = (t, o) => { const m = new THREE.MeshStandardMaterial({ ...t, ...o }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWQ=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWQ;float h1(float x){return fract(sin(x*12.9898)*43758.5453);}').replace('#include <color_fragment>', '#include <color_fragment>\n{float s=vWQ.x*.9+vWQ.z*.9,i=floor(s*2.);float st=mix(h1(i),h1(i+1.),fract(s*2.));diffuseColor.rgb*=mix(.62,1.,smoothstep(6.8,9.4,vWQ.y))*mix(.80,1.,smoothstep(.1,.6,st+.25*fract(vWQ.y*.31)));}'); }; return m; };
    const pl = M(T.plaster), br = M(T.brick), co = M(T.concrete), rf = M(T.roof), ste = M(T.steel, { metalness: .4 }), wh = M(T.plaster, { color: '#cfcfc8', roughness: .6 });
    const win = [[-1.15, -.7, 1.15, .95]], shop = [[-1.8, -1.5, 1.8, .85]], def = (k, g, m, h, sh = true) => this.types[k] = { g, m, h, sh, n: 0, c: [] };
    const mats = { pl: [pl, .12], br: [br, .5], co: [co, .25] };
    for (const k in mats) { const [m, u] = mats[k]; def('wall_' + k, panel([], u), m, V(2, 1.6, .15)); def('win_' + k, panel(win, u), m, V(2, 1.6, .15)); }
    def('shop', panel(shop, .12), pl, V(2, 1.6, .15)); def('frame', merge(frame(...win[0]), .4), wh, V(1.2, .9, .1)); def('sframe', merge(frame(...shop[0], 2), .4), ste, V(1.8, 1.2, .1));
    const gm = new THREE.MeshStandardMaterial({ color: '#8b99a2', roughness: .05, metalness: .95, envMapIntensity: 1.1 }); // 창마다 커튼과 반사가 조금씩 다르다
    gm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vI,vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vL=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vI,vL;float cur;').replace('#include <color_fragment>', '#include <color_fragment>\n{float h=fract(sin(dot(floor(vI*2.+.5),vec3(12.99,78.23,37.72)))*43758.5);float e=h>.5?step(mix(.1,1.2,fract(h*7.)),abs(vL.x)):h>.3?step(mix(-.6,.8,fract(h*9.)),vL.y):0.;cur=e;vec3 cc=mix(vec3(.30,.28,.24),vec3(.20,.24,.27),fract(h*13.))*(.75+.25*sin(vL.x*42.));diffuseColor.rgb=mix(diffuseColor.rgb*(.45+.5*fract(h*31.)),cc,e*.8);}').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-cur*.8;'); };
    def('glass', new THREE.BoxGeometry(2.24, 1.6, .03).translate(0, .12, 0), gm, V(1.1, .8, .03), false); def('sglass', new THREE.BoxGeometry(3.5, 2.3, .03).translate(0, -.3, 0), gm, V(1.7, 1.1, .03), false);
    def('slab', merge([box(4, .24, 4, 0, 0, 0)], .25), co, V(2, .12, 2)); def('para', merge([box(4, .9, .2, 0, 0, 0), box(4.05, .1, .32, 0, .48, 0)], .12), pl, V(2, .5, .1));
    def('balc', merge([box(3.9, .14, 1.15, 0, -1.5, .7), box(3.9, .95, .1, 0, -.98, 1.24), box(.1, .95, 1.1, -1.9, -.98, .7), box(.1, .95, 1.1, 1.9, -.98, .7)], .12), pl, V(2, .6, .6));
    def('tile', merge([box(4.02, .16, 1, 0, 0, 0)], .4), rf, V(2, .1, .5)); { const g = extrudeX([[-1, 0], [1, 0], [0, 1]], -.12, .12); def('gable', boxUV(g.rotateY(Math.PI / 2), .5), pl, V(1, .5, .12)); }
    def('ac', merge([box(.85, .62, .34, 0, 0, 0), cyl(.24, .24, .03, -.12, 0, .18, 'z', 18), box(1, .05, .5, 0, -.36, 0)], .8), wh, V(.42, .3, .17)); def('col', merge([cyl(.36, .42, 6.2, 0, 0, 0, 'y', 14), box(1.1, .3, 1.1, 0, 3.1, 0), box(1.1, .3, 1.1, 0, -3.1, 0)], .15), pl, V(.4, 3.2, .4));
    this.layout(); this.finish();
  }
  roadDist(x, z) { let m = 1e9; for (const s of this.world.segs) { const [a, b] = s, dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; }
  layout() {
    const r = this.r = rng(2026), sg = this.world.segs;
    const town = (cx, cz, team, list, R, keep) => { for (const k of list) for (let tr = 0; tr < 400; tr++) {
      const st = STY[k], hx = st.nx * 2, hz = st.nz * 2, s = sg[r() * sg.length | 0], t = r(), px = lerp(s[0][0], s[1][0], t), pz = lerp(s[0][1], s[1][1], t); if (Math.hypot(px - cx, pz - cz) > R) continue;
      const a = Math.atan2(s[1][0] - s[0][0], s[1][1] - s[0][1]), sd = r() < .5 ? 1 : -1, off = hz + 7.5 + (r() < .4 ? 15 + r() * 14 : r() * 2), x = px + Math.cos(a) * sd * off, z = pz - Math.sin(a) * sd * off, rot = a - sd * Math.PI / 2;
      if (Math.hypot(x - cx, z - cz) < keep || Math.abs(this.world.h(x, z) - 7.2) > 3.2 || this.world.maskAt(x, z)[2] > .1) continue; const c = Math.cos(rot), sn = Math.sin(rot); let bad = false;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1], [.5, 1], [-.5, 1], [.5, -1], [-.5, -1]]) if (this.roadDist(x + u * hx * c + v * hz * sn, z - u * hx * sn + v * hz * c) < 5.6) bad = true;
      for (const b of this.list) if (Math.hypot(b.x - x, b.z - z) < Math.hypot(hx, hz) * .78 + Math.hypot(b.hx, b.hz) * .78) bad = true; if (bad) continue; this.add(k, x, z, rot, team); break; } };
    town(-340, 185, 1, ['apt', 'villa', 'shop', 'shop', 'villa', 'shop', 'house', 'villa', 'house', 'house', 'shop'], 92, 22);
    town(340, 185, 1, ['apt', 'shop', 'shop', 'villa', 'shop', 'villa', 'house', 'house', 'villa', 'shop'], 92, 22);
    town(-340, -185, -1, ['nkapt', 'hall', 'nkapt', 'nkhouse', 'nkhouse', 'nkhouse', 'nkhouse', 'ware', 'nkhouse', 'nkhouse'], 92, 22);
    town(340, -185, -1, ['nkapt', 'hall', 'ware', 'nkapt', 'nkhouse', 'nkhouse', 'nkhouse', 'nkhouse', 'nkhouse'], 92, 22);
    town(0, 340, 1, ['house', 'house', 'ware', 'house'], 70, 18); town(0, -340, -1, ['nkhouse', 'nkhouse', 'ware', 'nkhouse'], 70, 18);
    for (const s of [1, -1]) { this.add('hq', -34, 575 * s, s > 0 ? Math.PI : 0, s, '지휘소'); this.add('hq', 36, 590 * s, s > 0 ? Math.PI : 0, s, '통신소'); this.add('ware', 40, 535 * s, Math.PI / 2, s, '정비고'); }
    const P = (k, x, z, o) => this.addProp(k, x, z, o);
    for (const s of [1, -1]) { for (let i = 0; i < 3; i++) P('fuel', -52 + i * 9, 540 * s, { team: s }); P('tower', -16, 500 * s, { team: s }); P('tower', 18, 505 * s, { team: s }); P('radar', 62, 575 * s, { team: s }); for (const tx of [-1, 1]) { P('fuel', tx * 392, 200 * s, { team: s }); P('truck', tx * 330 - 14, 200 * s, { team: s, rot: 1.2 * tx }); P('truck', tx * 352, 146 * s, { team: s, rot: .3 }); P('tower', tx * 326, 100 * s, { team: s }); }
      for (let i = 0; i < 9; i++) { const x = (i - 4) * 5.2; if (Math.abs(x) > 6) P('block', x, 402 * s, { rot: 0 }); }
      for (const q of [-120, 120]) for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) P('teeth', q + (i - 8) * 3.6 + j * 1.8, 112 * s + j * 3.6 + rz2(q, i), {});
      for (const b of [-1, 1]) for (let i = 0; i < 5; i++) P('sand', b * 340 + (i < 2 ? -9 - i * 2 : 5 + i * 2), 118 * s, { rot: 0 }); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + .4; P(i % 2 ? 'sand' : 'block', Math.cos(a) * 22, POINTS[2].z + Math.sin(a) * 13, { rot: -a + 1.57 }); }
    // 지뢰지대
    this.mines = []; for (const s of [1, -1]) for (const q of [-215, 215]) { const cz = 105 * s; for (let i = 0; i < 16; i++) { const x = q + (r() - .5) * 70, z = cz + (r() - .5) * 22; this.mines.push({ x, z, live: true }); } for (let i = 0; i < 5; i++) for (const e of [-1, 1]) P('mark', q - 36 + i * 18, cz + e * 14, { rot: e > 0 ? 0 : Math.PI }); }
    const mg = merge([cyl(.17, .2, .09, 0, .03, 0, 'y', 14), cyl(.05, .05, .06, 0, .09, 0, 'y', 8)], 1); this.mineMesh = new THREE.InstancedMesh(mg, new THREE.MeshStandardMaterial({ color: '#4a4c38', roughness: .8 }), this.mines.length); const m4 = new THREE.Matrix4(); this.mines.forEach((m, i) => { m.i = i; this.mineMesh.setMatrixAt(i, m4.makeTranslation(m.x, this.world.h(m.x, m.z), m.z)); }); this.mineMesh.computeBoundingSphere(); this.scene.add(this.mineMesh);
  }
  add(k, x, z, rot, team, name) {
    const st = STY[k], r = this.r, hx = st.nx * 2, hz = st.nz * 2, c = Math.cos(rot), s = Math.sin(rot); let y = 1e9; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) y = Math.min(y, this.world.h(x + u * hx * c + v * hz * s, z - u * hx * s + v * hz * c)); y += .12;
    const b = { k, g: Math.round(x / 340) + '_' + Math.round(z / 185), x, y, z, rot, c, s, hx, hz, H: st.f * FH, f: st.f, team, ch: [], alive: true, tough: st.tough || 1, hq: st.hq, name: name || { apt: '아파트', nkapt: '살림집', villa: '빌라', shop: '상가', house: '가옥', nkhouse: '가옥', hall: '회관', ware: '창고' }[k], walls: Array(st.f).fill(0), left: Array(st.f).fill(0), falling: false };
    const col = new THREE.Color(st.cols[r() * st.cols.length | 0]), acc = st.acc ? new THREE.Color(pick(st.acc)) : col.clone().multiplyScalar(.82), wht = new THREE.Color('#fff'), tile = st.tile && new THREE.Color(st.tile[r() * st.tile.length | 0]);
    const put = (t, px, py, pz, ry, f, cl = wht, sc, rx = 0, wall = 0, hp = 60) => { const ch = { t, p: V(px, py, pz), ry, rx, sc: sc || V(1, 1, 1), f, cl, hp: hp * b.tough, wall, st: 0 }; const h = this.types[t].h, q = Math.abs(Math.sin(ry)) > .5, e = V((q ? h.z : h.x) * (q ? ch.sc.z : ch.sc.x), h.y * ch.sc.y, (q ? h.x : h.z) * (q ? ch.sc.x : ch.sc.z)); if (rx) { e.y = 1; e.z = Math.max(e.z, 1); } ch.min = ch.p.clone().sub(e); ch.max = ch.p.clone().add(e); if (wall) b.walls[f]++, b.left[f]++; b.ch.push(ch); const N = this.types[t].ng ??= {}; N[b.g] = (N[b.g] || 0) + 1; };
    for (let f = 0; f < st.f; f++) {
      const cy = f * FH + 1.6, sides = [[st.nx, 0, hz, 0], [st.nx, 0, -hz, Math.PI], [st.nz, hx, 0, Math.PI / 2], [st.nz, -hx, 0, -Math.PI / 2]];
      sides.forEach(([n, ox, oz, ry], si) => { for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * W, cc = Math.cos(ry), ss = Math.sin(ry), px = ox + u * cc, pz = oz - u * ss, sh = st.shop && f === 0 && si === 0, blank = si > 1 && (st.balc ? i !== 1 : r() < .45) || st.hq && r() < .55, cl = st.base && f === 0 || st.acc && si > 1 ? acc : col;
        if (sh) { put('shop', px, cy, pz, ry, f, col, null, 0, 1); put('sframe', px, cy, pz, ry, f, wht, null, 0, 0, 14); put('sglass', px, cy, pz, ry, f, wht, null, 0, 0, 4); }
        else if (blank) put('wall_' + st.w, px, cy, pz, ry, f, cl, null, 0, 1);
        else { put('win_' + st.w, px, cy, pz, ry, f, cl, null, 0, 1); put('frame', px, cy, pz, ry, f, wht, null, 0, 0, 14); put('glass', px, cy, pz, ry, f, wht, null, 0, 0, 4); if (st.balc && si === 0) put('balc', px, cy, pz, ry, f, i % 2 ? col : acc, null, 0, 0, 30); if (st.ac && r() < .4) put('ac', px + ss * .4 + cc * 1.3, cy - 1.1, pz + cc * .4 - ss * 1.3, ry, f, wht, null, 0, 0, 8); }
        if (f === st.f - 1 && st.roof === 'flat') put('para', px, st.f * FH + .55, pz, ry, f, col, null, 0, 0, 30);
      } });
      for (let i = 0; i < st.nx; i++) for (let j = 0; j < st.nz; j++) if (f < st.f - 1 || st.roof === 'flat') put('slab', (i - (st.nx - 1) / 2) * W, (f + 1) * FH, (j - (st.nz - 1) / 2) * W, 0, f, wht, null, 0, 0, 90);
    }
    const top = st.f * FH;
    if (st.roof === 'gable') { const rise = hz * .52, run = hz + .7, an = Math.atan2(rise, hz), L = run / Math.cos(an), n = 4; b.H += rise * .7; for (let i = 0; i < st.nx; i++) for (let j = 0; j < n; j++) for (const sd of [1, -1]) { const d = (j + .5) / n * run; put('tile', (i - (st.nx - 1) / 2) * W, top + rise * (1 - d / hz) + .1, sd * d, 0, st.f - 1, tile, V(1.06, 1, L / n * 1.05), sd * an, 0, 24); } for (const e of [-1, 1]) put('gable', e * hx, top, 0, Math.PI / 2, st.f - 1, col, V(hz, rise, 1), 0, 0, 40); }
    if (st.col) for (let i = 0; i < 6; i++) put('col', (i - 2.5) * 4, 3.2, hz + 1.8, 0, 0, col, null, 0, 0, 80);
    const sign = (txt, w, h, px, py, pz, bg, fg, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .14), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512 * h / w | 0, (g, a, e) => { g.fillStyle = bg; g.fillRect(0, 0, a, e); g.fillStyle = 'rgba(40,25,10,.18)'; for (let i = 0; i < 60; i++) g.fillRect(Math.random() * a, 0, 1 + Math.random() * 3, Math.random() * e); g.fillStyle = fg; g.font = `800 ${e * .66 | 0}px "Noto Sans KR","Malgun Gothic",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, a / 2, e * .54, a * .92); }), roughness: .7 })); m.castShadow = true; m.position.set(x + px * c + pz * s, y + py, z - px * s + pz * c); m.rotation.y = rot + ry; this.scene.add(m); (b.signs ??= []).push({ m, f: py / FH | 0, v: 0 }); };
    if (st.shop) for (let f = 0; f < 2; f++) sign(pick(SIGNS[1]), 8, 1, (r() - .5) * 2, FH * (f + 1) - .25, hz + .3, pick(['#23518f', '#b5322b', '#e9e4d2', '#2b7050', '#e0b02c']), f ? '#fff' : '#1d1d1b');
    if (st.banner) sign(pick(['농사일에 총동원', '알곡생산목표 점령', '모두다 모내기전투에로']), 15, 1.3, 0, 6.2, hz + 2.3, '#a8201c', '#fff3d6');
    if (st.num) sign(100 + (r() * 9 | 0) + '동', 3.6, 1.9, hx + .2, top - 2.6, 0, '#e9e4d8', '#2f4c63', Math.PI / 2);
    this.list.push(b); return b;
  }
  mat(b, ch, o) { this._e ??= new THREE.Euler(0, 0, 0, 'YXZ'); this._q ??= new THREE.Quaternion(); this._p ??= V(); this._q.setFromEuler(this._e.set(ch.rx, b.rot + ch.ry, 0, 'YXZ')); return o.compose(this.wp(b, ch.p, this._p), this._q, ch.sc); }
  wp(b, p, o = V()) { return o.set(b.x + p.x * b.c + p.z * b.s, b.y + p.y, b.z - p.x * b.s + p.z * b.c); }
  finish() {
    const m4 = this.m4 = new THREE.Matrix4(); this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const k in this.types) { const t = this.types[k]; t.ms = {}; for (const g in t.ng || {}) { const m = t.ms[g] = new THREE.InstancedMesh(t.g, t.m, t.ng[g]); m.castShadow = t.sh && k !== 'frame' && k !== 'sframe' && k !== 'ac'; m.receiveShadow = true; m.userData.i = 0; this.scene.add(m); } }
    for (const b of this.list) for (const ch of b.ch) { const m = ch.mesh = this.types[ch.t].ms[b.g]; ch.i = m.userData.i++; m.setMatrixAt(ch.i, this.mat(b, ch, m4)); m.setColorAt(ch.i, ch.cl); }
    for (const k in this.types) for (const g in this.types[k].ms) { const m = this.types[k].ms[g]; m.computeBoundingSphere(); m.boundingSphere.radius += 30; }
    // 전신주와 전선
    const poles = []; for (const s of this.world.segs) { const L = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]), n = L / 34 | 0, a = Math.atan2(s[1][0] - s[0][0], s[1][1] - s[0][1]); let prev = null; for (let i = 1; i < n; i++) { const t = i / n, x = lerp(s[0][0], s[1][0], t) + Math.cos(a) * 6.4, z = lerp(s[0][1], s[1][1], t) - Math.sin(a) * 6.4; if (this.world.h(x, z) < 4 || this.blocked(x, z, .5)) { prev = null; continue; } const p = { x, z, y: this.world.h(x, z) - .2, s: 1, rot: a, R: .25, f: 0, v: 0, pole: 1, prev }; poles.push(p); prev = p; } }
    const pg = merge([cyl(.13, .19, 9.4, 0, 4.7, 0, 'y', 10), box(2.2, .12, .12, 0, 8.7, 0), box(1.6, .1, .1, 0, 8, 0), cyl(.24, .24, .8, .42, 7.2, 0, 'y', 12), ...[-1, -.4, .4, 1].map(x => cyl(.05, .07, .22, x, 8.86, 0, 'y', 6))], .3);
    const pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ ...T.concrete }), poles.length); pm.castShadow = true; const lp = []; poles.forEach((p, i) => { p.i = i; p.m = [pm]; this.world.addKnock(p); this.world.setKnock(p); if (p.prev) { p.seg = lp.length; p.prev.nx = p; for (const w of [-1, 1]) { const A = p.prev, f = q => { const l = lerp; return [l(A.x, p.x, q) + Math.cos(p.rot) * w, l(A.y, p.y, q) + 8.95 - 4 * q * (1 - q) * .8, l(A.z, p.z, q) - Math.sin(p.rot) * w]; }; for (let k = 0; k < 8; k++) lp.push(...f(k / 8), ...f((k + 1) / 8)); } p.segN = lp.length - p.seg; } }); pm.computeBoundingSphere(); this.scene.add(pm);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); this.wires = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#181a1a' })); this.scene.add(this.wires);
    const knock = this.world.knock.bind(this.world); this.world.knock = (t, d, v) => { if (t.pole && !t.f) for (const p of [t, t.nx]) if (p?.segN) { lg.attributes.position.array.fill(0, p.seg, p.seg + p.segN); lg.attributes.position.needsUpdate = true; } knock(t, d, v); };
    this.rubM = new THREE.MeshStandardMaterial({ ...T.rubble });
  }
  addProp(k, x, z, o = {}) {
    const y = this.world.h(x, z), g = new THREE.Group(), M = this.pm ??= { con: new THREE.MeshStandardMaterial({ ...T.concrete, color: '#cfcabd' }), st: new THREE.MeshStandardMaterial({ ...T.steel, metalness: .4, color: '#dde0d8' }), gr: new THREE.MeshStandardMaterial({ ...T.camoS1 }), tan: new THREE.MeshStandardMaterial({ ...T.dirt, color: '#d8c49c' }), wh: new THREE.MeshStandardMaterial({ ...T.plaster, color: '#dcd8cc', metalness: .1, roughness: .6 }), blk: new THREE.MeshStandardMaterial({ color: '#141414', roughness: .8 }) };
    const add = (gs, m, uv = .25) => { const e = new THREE.Mesh(merge(gs, uv), m); e.castShadow = e.receiveShadow = true; g.add(e); }; let r = 1, h = 1, hp = 100, name = '';
    if (k === 'fuel') { r = 3.4; h = 6; hp = 130; name = '유류고'; add([cyl(3.3, 3.3, 5.4, 0, 2.7, 0, 'y', 28), cyl(.4, 3.3, .7, 0, 5.75, 0, 'y', 28)], M.wh, .12); const l = [cyl(3.36, 3.36, .1, 0, 1.8, 0, 'y', 28), cyl(3.36, 3.36, .1, 0, 3.6, 0, 'y', 28), cyl(.12, .12, 4, 3, .5, 0, 'x', 10)]; for (let i = 0; i < 14; i++) l.push(box(.5, .04, .04, 0, .4 + i * .4, 3.42)); l.push(box(.05, 5.6, .05, -.25, 2.9, 3.42), box(.05, 5.6, .05, .25, 2.9, 3.42)); add(l, M.st); }
    if (k === 'tower') { r = 1.5; h = 9; hp = 70; name = '감시탑'; const l = []; for (const a of [-1, 1]) for (const b of [-1, 1]) l.push(box(.14, 6.4, .14, a * 1.15, 3.2, b * 1.15)); for (let i = 0; i < 3; i++) for (const a of [-1, 1]) { l.push(box(.07, .07, 3, a * 1.15, 1.1 + i * 2, 0, (i % 2 ? 1 : -1) * .72), box(3, .07, .07, 0, 1.1 + i * 2, a * 1.15, 0, 0, (i % 2 ? 1 : -1) * .72)); } add(l, M.st); add([box(3, .16, 3, 0, 6.4, 0), box(3, 1, .1, 0, 6.95, 1.45), box(3, 1, .1, 0, 6.95, -1.45), box(.1, 1, 3, 1.45, 6.95, 0), box(.1, 1, 3, -1.45, 6.95, 0), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(.1, 1.3, .1, a * 1.4, 8, b * 1.4))), loft([[-1.9, -1.9], [1.9, -1.9], [1.9, 1.9], [-1.9, 1.9]], [[-.3, -.3], [.3, -.3], [.3, .3], [-.3, .3]], 8.6, 9.4)], M.gr); }
    if (k === 'radar') { r = 2.2; h = 7; hp = 120; name = '레이더'; add([box(2.6, 1.6, 4.6, 0, 1.4, 0), box(2.4, 1.4, 1.6, 0, 1.4, 3), cyl(.3, .4, 2, 0, 3, -.6)], M.gr); const d = new THREE.Mesh(merge([box(4.6, 1.8, .22, 0, 0, 0), ...Array.from({ length: 9 }, (_, i) => box(.06, 1.8, .32, -2.2 + i * .55, 0, .1))], .4), M.st); d.position.set(0, 4.6, -.6); d.castShadow = true; g.add(d); g.userData.spin = d; }
    if (k === 'truck') { r = 1.7; h = 2.6; hp = 45; name = '군용트럭'; add([box(2.3, .3, 6.4, 0, .95, 0), box(2.3, 1.45, 1.7, 0, 1.75, 2.2), box(2.1, .8, .9, 0, 1.35, 3.3), box(2.4, .7, 3.9, 0, 1.45, -1.1)], M.gr); add([extrudeX([[-3, 1.8], [.8, 1.8], [.8, 2.9], [-1.1, 3.15], [-3, 2.9]], -1.2, 1.2)], M.tan); add([...[2.2, -1.2, -2.4].flatMap(q => [-1, 1].map(s => cyl(.5, .5, .32, s * 1.05, .5, q, 'x', 18))), box(1.9, .55, .06, 0, 2.05, 3.06)], M.blk); }
    if (k === 'block') { r = 1.5; h = 2.1; hp = 260; add([loft([[-1.4, -.9], [1.4, -.9], [1.4, .9], [-1.4, .9]], [[-1.3, -.75], [1.3, -.75], [1.3, .75], [-1.3, .75]], -.3, 2)], M.con); }
    if (k === 'teeth') { r = .95; h = 1.35; hp = 150; add([loft([[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]], [[-.22, -.22], [.22, -.22], [.22, .22], [-.22, .22]], -.4, 1.35)], M.con); }
    if (k === 'sand') { r = 1.1; h = 1.1; hp = 90; const l = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j & 1); i++) l.push(new THREE.SphereGeometry(.4, 8, 6).scale(1, .42, .62).translate(-1 + i * .66 + (j & 1) * .33, .15 + j * .27, 0)); add(l, M.tan, .6); }
    if (k === 'mark') { r = .1; h = 1.4; hp = 5; add([cyl(.04, .04, 1.4, 0, .7, 0, 'y', 6)], M.st); const m = new THREE.Mesh(new THREE.PlaneGeometry(.75, .62), this.signM ??= new THREE.MeshStandardMaterial({ side: 2, alphaTest: .5, map: canvasTex(128, 108, (c) => { c.fillStyle = '#b8201b'; c.beginPath(); c.moveTo(0, 0); c.lineTo(128, 0); c.lineTo(64, 108); c.fill(); c.fillStyle = '#fff'; c.font = '800 34px "Malgun Gothic",sans-serif'; c.textAlign = 'center'; c.fillText('지뢰', 64, 40); }) })); m.position.y = 1.3; g.add(m); }
    g.position.set(x, y, z); g.rotation.y = o.rot ?? this.r() * 6.28; this.scene.add(g); this.props.push({ k, x, y, z, r, h, hp, name, g, team: o.team || 0, alive: true });
  }
  // ---- 질의 ----
  blocked(x, z, pad = 0) { for (const b of this.list) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hx + pad && Math.abs(dx * b.s + dz * b.c) < b.hz + pad) return true; } for (const p of this.props) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true; for (const m of this.mines || []) if (Math.hypot(x - m.x, z - m.z) < 4 + pad) return true; return false; }
  toL(b, p, o) { const dx = p.x - b.x, dz = p.z - b.z; return o.set(dx * b.c - dz * b.s, p.y - b.y, dx * b.s + dz * b.c); }
  los(a, d) { const o = this._o ??= V(), e = this._d ??= V(), mn = this._mn ??= V(), mx = this._mx ??= V(); for (const b of this.list) { if (!b.alive) continue; this.toL(b, a, o); e.set(d.x * b.c - d.z * b.s, d.y, d.x * b.s + d.z * b.c); mn.set(-b.hx, -1, -b.hz); mx.set(b.hx, b.H, b.hz); if (segBox(o, e, mn, mx)) return true; } return false; }
  hit(a, d) {
    let best = null; const o = V(), e = V(), mn = V(), mx = V();
    for (const b of this.list) { if (b.H < .5) continue; this.toL(b, a, o); e.set(d.x * b.c - d.z * b.s, d.y, d.x * b.s + d.z * b.c); if (!segBox(o, e, mn.set(-b.hx - 2.4, -1, -b.hz - 2.4), mx.set(b.hx + 2.4, b.H + 2, b.hz + 2.4))) continue; for (const c of b.ch) { if (c.st || c.t === 'glass' || c.t === 'sglass') continue; const h = segBox(o, e, c.min, c.max); if (h && (!best || h.t < best.t)) best = { t: h.t, b, c }; } }
    for (const p of this.props) { if (!p.alive || p.k === 'mark') continue; const h = segBox(a, d, mn.set(p.x - p.r, p.y, p.z - p.r), mx.set(p.x + p.r, p.y + p.h, p.z + p.r)); if (h && (!best || h.t < best.t)) best = { t: h.t, p }; }
    return best;
  }
  // ---- 파괴 ----
  blast(pos, R, dmg, by, dir) {
    const l = V(), q = V();
    for (const b of this.list) { if (!b.ch.length || b.gone) continue; this.toL(b, pos, l); if (Math.abs(l.x) > b.hx + R + 2 || Math.abs(l.z) > b.hz + R + 2 || l.y > b.H + R + 4) continue; b.by = by;
      for (const c of b.ch) { if (c.st) continue; const gl = c.t === 'glass' || c.t === 'sglass', d = q.copy(l).clamp(c.min, c.max).distanceTo(l), r = gl ? R * 2.4 : R; if (d > r) continue; c.hp -= gl ? 99 : dmg * (1 - d / r * .8); if (c.hp <= 0) { const w = this.wp(b, c.p), v = w.clone().sub(pos); const L = v.length() || 1; v.multiplyScalar(1 / L).multiplyScalar(lerp(13, 3, d / r) * (dmg > 120 ? 1.25 : .8)); v.y = Math.abs(v.y) + rand(1, 5); if (dir) v.addScaledVector(dir, rand(3, 9)); this.detach(b, c, v); } else if (!gl) { c.cl = c.cl.clone().multiplyScalar(.72); c.mesh.setColorAt(c.i, c.cl); c.mesh.instanceColor.needsUpdate = true; } }
      this.check(b); }
    for (const p of this.props) if (p.alive) { const d = Math.max(0, Math.hypot(p.x - pos.x, p.z - pos.z, (p.y + 1 - pos.y) * .5) - p.r); if (d < R) this.hurtProp(p, dmg * (1 - d / R * .7), by, pos); }
    for (const m of this.mines) if (m.live && Math.hypot(m.x - pos.x, m.z - pos.z) < R) { m.live = false; this.mineMesh.setMatrixAt(m.i, this.zero); this.mineMesh.instanceMatrix.needsUpdate = true; if (R < 12) this.G.fx.explosion(V(m.x, this.world.h(m.x, m.z) + .3, m.z), 2.4, 'dirt'); }
  }
  detach(b, c, v) {
    c.st = 1; const t = this.types[c.t], fx = this.G.fx, w = this.wp(b, c.p); if (c.wall) b.left[c.f]--;
    if (c.t === 'glass' || c.t === 'sglass') { c.st = 2; this.hide(c); fx.glass(w, v); return; }
    const big = c.t.startsWith('wall') || c.t.startsWith('win') || c.t === 'slab' || c.t === 'shop';
    if (big) { const n = b.falling ? 1 : 5; for (let i = 0; i < n; i++) fx.shard(w.clone().add(V(rand(-1.5, 1.5), rand(-1.2, 1.2), rand(-1.5, 1.5))), V(v.x * rand(.5, 1.5) + rand(-2, 2), v.y * rand(.5, 1.3), v.z * rand(.5, 1.5) + rand(-2, 2)), rand(.18, .6), c.t.includes('_br') ? 1 : 0); if (!b.falling || Math.random() < .3) fx.dust(w, rand(2, 3.6), v.clone().multiplyScalar(.25), c.t.includes('_br') ? 1 : 0); }
    if (this.bodies.length > 900 || big && !b.falling && Math.random() < .45) { c.st = 2; this.hide(c); return; }
    const q = new THREE.Quaternion(), s = V(), p = V(); this.mat(b, c, this.m4).decompose(p, q, s); this.bodies.push({ c, p, q, s, v, w: V(rand(-2.4, 2.4), rand(-1, 1), rand(-2.4, 2.4)).multiplyScalar(b.falling ? .3 : 1), t: 0, dl: 0, b });
  }
  hide(c) { c.mesh.setMatrixAt(c.i, this.zero); c.mesh.instanceMatrix.needsUpdate = true; }
  check(b) { if (b.gone) return; for (let f = 0; f < b.f; f++) if (b.walls[f] && b.left[f] / b.walls[f] < (b.f > 4 ? .66 : .5)) { this.collapse(b, f); return; }
    { let L = 0, W0 = 0, w = 0, m = 2; for (let f = 0; f < b.f; f++) { L += b.left[f]; W0 += b.walls[f]; const r = b.left[f] / b.walls[f]; if (r < m) { m = r; w = f; } } if (b.f > 2 && L / W0 < (b.f > 7 ? .85 : b.f > 4 ? .78 : .7)) { this.collapse(b, Math.min(w, 2)); return; } }
    if (b.signs) for (const s of b.signs) if (!s.v && b.left[Math.min(s.f, b.f - 1)] < b.walls[Math.min(s.f, b.f - 1)] * .72) s.v = .1; }
  collapse(b, f) {
    b.falling = true; let n = 0; for (const c of b.ch) if (!c.st && c.f >= f) { this.detach(b, c, V(rand(-.7, .7), rand(-.5, 0), rand(-.7, .7))); const L = this.bodies[this.bodies.length - 1]; if (L && L.c === c) L.dl = (c.f - f) * .05 + rand(.12); n++; }
    b.signs?.forEach(s => { if (s.f >= f) s.v ||= .1; });
    const drop = b.f - f; b.H = f * FH; b.f = f; this.G.fx.collapse(b, f * FH, drop); this.G.audio?.collapse(V(b.x, b.y, b.z), clamp(drop / 6, .3, 1));
    if (f > 0) this.queue.push({ t: .55 + f * .08, fn: () => { if (b.gone) return; for (const c of b.ch) if (!c.st && Math.random() < .6) this.detach(b, c, V(rand(-3, 3), rand(0, 2), rand(-3, 3))); b.falling = true; this.collapse(b, 0); } });
    else { b.gone = true; b.alive = false; b.H = 0; this.mound(b); this.G.onBuilding?.(b); }
  }
  mound(b) {
    const n = 26, g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, hx = b.hx * 1.28 + 1, hz = b.hz * 1.35 + 1, h = clamp(.7 + STY[b.k].f * .22, .8, 2.5);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r2 = x * x + z * z; p.setXYZ(i, x * hx, Math.max(0, 1 - r2) * h + (r2 < .95 ? (noise(x * 9 + b.x, z * 9, 3) - .45) * .8 : -.5), z * hz); }
    boxUV(g, .16); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.rubM); m.castShadow = m.receiveShadow = true; m.position.set(b.x, b.y - 1.5, b.z); m.rotation.y = b.rot; this.scene.add(m); const o = { x: b.x, z: b.z, c: b.c, s: b.s, hx, hz, h: 0 }; this.world.mounds.push(o); this.queue.push({ t: 0, run: 1.8, up: k => { m.position.y = b.y - 1.5 * (1 - k) - .1; o.h = h * k; } });
  }
  hurtProp(p, d, by, pos) {
    p.hp -= d; if (p.hp > 0 || !p.alive) return; p.alive = false; const c = V(p.x, p.y + p.h * .5, p.z), fx = this.G.fx;
    if (p.k === 'fuel') { p.g.visible = false; this.queue.push({ t: rand(.05, .3), fn: () => { fx.explosion(c, 15, 'fuel'); fx.fire(V(p.x, p.y, p.z), 3.2, 40); this.G.audio?.boom(c, 1.6); this.G.blast(c, 13, 420, by); } }); }
    else if (p.k === 'tower' || p.k === 'mark') { const a = pos ? Math.atan2(p.x - pos.x, p.z - pos.z) : rand(6.28), ax = V(Math.cos(a), 0, -Math.sin(a)), q0 = p.g.quaternion.clone(), q = new THREE.Quaternion(); if (p.k === 'tower') fx.dust(V(p.x, p.y + 1, p.z), 3, V(), 0); this.queue.push({ t: 0, run: p.k === 'tower' ? 1.6 : .4, up: k => p.g.quaternion.copy(q.setFromAxisAngle(ax, k * k * 1.5)).multiply(q0) }); }
    else if (p.k === 'truck' || p.k === 'radar') { fx.explosion(c, 5, 'fuel'); fx.fire(V(p.x, p.y + .8, p.z), 1.5, 30); this.G.audio?.boom(c, .8); p.g.traverse(m => { if (m.material) m.material = this.burnt ??= new THREE.MeshStandardMaterial({ ...T.steel, color: '#2a2623' }); }); p.g.rotation.z = rand(-.12, .12); p.g.position.y -= .25; p.wreck = true; }
    else { p.g.visible = false; for (let i = 0; i < 14; i++) fx.shard(c.clone().add(V(rand(-1, 1), rand(-.6, .6), rand(-1, 1))), V(rand(-5, 5), rand(2, 8), rand(-5, 5)), rand(.15, .5), 0); fx.dust(c, 3, V(0, 1, 0), 0); }
    this.G.onProp?.(p, by);
  }
  // 전차 충돌: 밀어내기 벡터를 더한다. 낮은 건물은 들이받아 부술 수 있다
  push(pos, rad, sp, dir, by) {
    let hit = 0;
    for (const b of this.list) { if (!b.alive || b.H < 1) continue; const dx = pos.x - b.x, dz = pos.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ex = b.hx + rad, ez = b.hz + rad; if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) continue;
      if (Math.abs(sp) > 4 && !b.hq) { const at = V(pos.x + dir.x * 2.4 * Math.sign(sp), b.y + 1.3, pos.z + dir.z * 2.4 * Math.sign(sp)); this.blast(at, 2.5, b.f === 1 ? 170 : 75, by, dir.clone().multiplyScalar(Math.sign(sp) * .4)); this.G.audio?.crash(at); if (b.f === 1 && !b.gone) { hit = Math.max(hit, .45); if (this.open(b, lx, lz, rad)) continue; } }
      const px = ex - Math.abs(lx), pz = ez - Math.abs(lz); let ox = 0, oz = 0; if (px < pz) ox = px * Math.sign(lx); else oz = pz * Math.sign(lz); pos.x += ox * b.c + oz * b.s; pos.z += -ox * b.s + oz * b.c; hit = 1; }
    for (const p of this.props) { if (!p.alive && !p.wreck) continue; const d = Math.hypot(pos.x - p.x, pos.z - p.z), R = p.r + rad; if (d >= R) continue; if (p.alive && ['mark', 'sand', 'tower', 'truck'].includes(p.k) && Math.abs(sp) > 2) { this.hurtProp(p, 999, by, pos); hit = Math.max(hit, .3); continue; } if (p.wreck && p.k === 'truck') continue; const k = (R - d) / (d || 1); pos.x += (pos.x - p.x) * k; pos.z += (pos.z - p.z) * k; hit = 1; }
    return hit;
  }
  open(b, lx, lz, rad) { for (const c of b.ch) if (!c.st && c.wall && c.f === 0 && lx > c.min.x - rad * .7 && lx < c.max.x + rad * .7 && lz > c.min.z - rad * .7 && lz < c.max.z + rad * .7) return false; return true; }
  update(dt, t) {
    for (const p of this.props) if (p.g.userData.spin && p.alive) p.g.userData.spin.rotation.y = t * 1.4;
    for (let i = this.queue.length; i--;) { const q = this.queue[i]; if ((q.t -= dt) > 0) continue; if (q.run) { q.k = Math.min(1, (q.k || 0) + dt / q.run); q.up(q.k); if (q.k < 1) continue; } this.queue.splice(i, 1); q.fn?.(); }
    const B = this.bodies, dq = this._dq ??= new THREE.Quaternion(), ax = this._ax ??= V(), dirty = new Set(); let puffs = 0;
    for (let i = B.length; i--;) { const o = B[i]; o.t += dt; if ((o.dl -= dt) > 0) continue; const ty = o.c.mesh; o.v.y -= 11.5 * dt; o.p.addScaledVector(o.v, dt); const L = o.w.length(); if (L > .01) o.q.premultiply(dq.setFromAxisAngle(ax.copy(o.w).divideScalar(L), L * dt));
      const g = this.world.ground(o.p.x, o.p.z, 5) + .15; let end = false;
      if (o.p.y < g) { o.p.y = g; const hard = -o.v.y; if (hard > 5 && puffs < 5 && Math.random() < .25) { puffs++; this.G.fx.dust(o.p.clone(), rand(1.5, 3.2), V(rand(-3, 3), .8, rand(-3, 3)), 0); } if (o.b.falling && Math.random() < .62 || o.p.y < .3) { end = true; this.hide(o.c); } else { o.v.multiplyScalar(.45); o.v.y = hard > 3 ? hard * .22 : 0; o.w.multiplyScalar(.5); if (o.v.lengthSq() < .8) { end = true; { ax.set(0, 0, 0); if (o.c.t === 'tile' || o.c.t === 'slab' || o.c.t === 'ac') ax.y = 1; else ax.z = 1; ax.applyQuaternion(o.q); if (ax.y < 0) ax.negate(); this._up ??= V(0, 1, 0); dq.setFromUnitVectors(ax, this._up); o.q.premultiply(this._iq ??= new THREE.Quaternion()).premultiply(dq); dq.setFromAxisAngle(ax.set(rand(-1, 1), 0, rand(-1, 1)).normalize(), rand(.05, .3)); o.q.premultiply(dq); } o.p.y = g - .06; this.m4.compose(o.p, o.q, o.s); ty.setMatrixAt(o.c.i, this.m4); dirty.add(ty); } } }
      if (end) { o.c.st = 2; B[i] = B[B.length - 1]; B.pop(); continue; } this.m4.compose(o.p, o.q, o.s); ty.setMatrixAt(o.c.i, this.m4); dirty.add(ty); }
    for (const t of dirty) t.instanceMatrix.needsUpdate = true;
    for (const b of this.list) if (b.signs) for (const s of b.signs) if (s.v && s.m.visible) { s.v += 11 * dt; s.m.position.y -= s.v * dt; s.m.rotation.z += dt * .7; if (s.m.position.y < b.y) s.m.visible = false; }
  }
}
const rz2 = (q, i) => Math.sin(i * .7 + q) * .7;
