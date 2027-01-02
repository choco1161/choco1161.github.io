// 가상의 고을 '은송군': 지형, 건물, 충돌, 낮과 밤
const W = 1400, CELL = 12.5, GN = 225, BASE = 4, ICE = .7;
const riverZ = x => -620 + 40 * Math.sin(x / 180) + 14 * Math.sin(x / 70);
const coastX = z => 760 + 40 * Math.sin(z / 160);
const onRiver = (x, z) => x < coastX(z) - 10 && Math.abs(z - riverZ(x)) < 46;
const thinIce = (x, z) => noise(x / 17 + 40, z / 13) > .66 && Math.abs(z - riverZ(x)) < 34;
const FRONT = { x: 0, z: 6000, r: 260 };

const SITES = [
  { id: 'town', name: '은송읍', x: 0, z: 0, r: 215 }, { id: 'market', name: '은송 장마당', x: 60, z: 62, r: 46 },
  { id: 'village', name: '버들골', x: -330, z: -330, r: 80 }, { id: 'broker', name: '강변 외딴집', x: -120, z: -510, r: 34 },
  { id: 'farm', name: '협동농장', x: -400, z: 170, r: 110 }, { id: 'army', name: '인민군 기갑부대', x: -540, z: 500, r: 100, mil: 1 },
  { id: 'air', name: '은송 비행장', x: 170, z: 570, r: 150, mil: 1 }, { id: 'port', name: '은송항', x: 690, z: 120, r: 75 },
  { id: 'navy', name: '해군기지', x: 690, z: 430, r: 70, mil: 1 }, { id: 'camp', name: '노동단련대', x: -780, z: -120, r: 70, mil: 1 },
  { id: 'station', name: '은송역', x: 60, z: -255, r: 60 }, { id: 'dmz', name: '비무장지대', x: -60, z: 930, r: 60 }
];
const SITE = Object.fromEntries(SITES.map(s => [s.id, s]));
const ROADS = [
  [[-195, -120], [195, -120]], [[-195, 0], [195, 0]], [[-195, 120], [195, 120]], [[-120, -195], [-120, 195]], [[0, -195], [0, 195]], [[120, -195], [120, 195]],
  [[-120, -195], [-160, -275], [-300, -318], [-336, -400], [-270, -480], [-130, -520]],
  [[195, 0], [330, 20], [470, 60], [610, 110], [675, 150], [668, 270], [660, 400]],
  [[0, 195], [20, 300], [40, 420], [30, 505]], [[30, 505], [-40, 590], [-60, 720], [-60, 876]],
  [[-195, 0], [-300, 30], [-400, 80], [-520, 200], [-560, 330], [-540, 410]], [[-540, 410], [-420, 450], [-250, 560], [-40, 590]],
  [[-300, 30], [-440, -20], [-600, -50], [-720, -110]], [[0, -195], [20, -230]], [[330, 20], [350, 200], [260, 400], [30, 505]], [[-300, -318], [-420, -180], [-440, -20]]
];
const RAIL = [[-900, -290], [-500, -262], [-100, -280], [200, -280], [420, -330], [560, -450], [610, -560], [625, -700]];

// ---------- 지형 ----------
const segD = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };
const polyD = (x, z, L) => { let m = 1e9; for (let i = 1; i < L.length; i++) m = Math.min(m, segD(x, z, L[i - 1], L[i])); return m; };
const roadD = (x, z) => { let m = 1e9; for (const r of ROADS) m = Math.min(m, polyD(x, z, r)); return m; };
function rawH(x, z) {
  let d = Math.min(roadD(x, z), polyD(x, z, RAIL)); for (const s of SITES) d = Math.min(d, dist(x, z, s.x, s.z) - s.r + 20);
  const rx = Math.max(0, -110 - x, x - 420); d = Math.min(d, Math.hypot(rx, z - 570) - 28); // 활주로
  let f = smooth(30, 190, d); const dr = z - riverZ(x);
  f *= smooth(40, 200, Math.abs(dr)) * smooth(20, 240, coastX(z) - x);
  if (z > 800) f *= lerp(1, .22, smooth(800, 880, z)); if (dr < 0) f *= .35;
  const rg = 1 - Math.abs(noise(x / 210, z / 210) * 2 - 1), far = smooth(300, 1200, Math.hypot(x + 60, z));
  let h = BASE + f * (10 + (rg * rg * 95 + fbm(x / 70, z / 70) * 34) * (.45 + far * 1.1));
  if (x < -1250) h += (-1250 - x) * .9;
  if (x < coastX(z) + 40) h = lerp(-4, h, smooth(30, 54, Math.abs(dr)));
  return lerp(-16, h, smooth(-60, 34, coastX(z) - x));
}
const HM = new Float32Array(GN * GN), FN = 61, FC = 10, FH = new Float32Array(FN * FN);
for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) HM[j * GN + i] = rawH(i * CELL - W, j * CELL - W);
const CRATERS = (() => { const r = seeded(9), a = []; for (let i = 0; i < 46; i++) a.push([r() * 480 - 240, r() * 480 - 240, 4 + r() * 8]); return a; })();
for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
  const x = i * FC - 300, z = j * FC - 300; let h = BASE + fbm(x / 60, z / 60) * 7; for (const c of CRATERS) { const d = dist(x, z, c[0], c[1]); if (d < c[2] * 1.7) h -= (1 - d / (c[2] * 1.7)) * 3.4; }
  if (Math.abs(z - 40 - Math.sin(x / 30) * 8) < 7) h -= 2.4; FH[j * FN + i] = h;
}
function triH(A, n, c, gx, gz) {
  const i = clamp(Math.floor(gx / c), 0, n - 2), j = clamp(Math.floor(gz / c), 0, n - 2), u = clamp(gx / c - i, 0, 1), v = clamp(gz / c - j, 0, 1);
  const a = A[j * n + i], b = A[j * n + i + 1], d = A[(j + 1) * n + i], e = A[(j + 1) * n + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (d - a) * v : e + (d - e) * (1 - u) + (b - e) * (1 - v);
}
const DECKS = []; // 부두 상판
function groundH(x, z) { return z > 3000 ? triH(FH, FN, FC, x - FRONT.x + 300, z - FRONT.z + 300) : triH(HM, GN, CELL, x + W, z + W); }
function surfH(x, z) {
  let h = groundH(x, z); if (z > 3000) return h; if (h < ICE && onRiver(x, z)) h = ICE;
  for (const d of DECKS) if (Math.abs(x - d.x) < d.hw && Math.abs(z - d.z) < d.hd) h = Math.max(h, d.y); return h;
}
const inSea = (x, z) => z < 3000 && !onRiver(x, z) && surfH(x, z) < -.7;
function normalAt(x, z) { const e = 1.2; return V3(surfH(x - e, z) - surfH(x + e, z), 2 * e, surfH(x, z - e) - surfH(x, z + e)).normalize(); }

// ---------- 충돌 ----------
const COLS = new Map(), CC = 20, ck = (i, j) => i * 4096 + j;
function addCol(x, z, hw, hd, ry, h, o = {}) {
  const c = Object.assign({ x, z, hw, hd, c: Math.cos(ry), s: Math.sin(ry), y0: surfH(x, z) - 1, y1: surfH(x, z) + h, on: true }, o), r = Math.hypot(hw, hd);
  for (let i = Math.floor((x - r) / CC); i <= Math.floor((x + r) / CC); i++) for (let j = Math.floor((z - r) / CC); j <= Math.floor((z + r) / CC); j++) { const k = ck(i, j); if (!COLS.has(k)) COLS.set(k, []); COLS.get(k).push(c); }
  return c;
}
// 원과 상자의 겹침 → 밀어낼 벡터
function hitCols(x, z, r, y, fn) {
  const seen = new Set();
  for (let i = Math.floor((x - r) / CC); i <= Math.floor((x + r) / CC); i++) for (let j = Math.floor((z - r) / CC); j <= Math.floor((z + r) / CC); j++) {
    const L = COLS.get(ck(i, j)); if (!L) continue;
    for (const c of L) {
      if (!c.on || y > c.y1 || y < c.y0 - 4 || seen.has(c)) continue; seen.add(c); const dx = x - c.x, dz = z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
      const qx = clamp(lx, -c.hw, c.hw), qz = clamp(lz, -c.hd, c.hd); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), pen;
      if (d >= r) continue;
      if (d < 1e-4) { const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz); if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; pen = px + r; } else { ex = 0; ez = Math.sign(lz) || 1; pen = pz + r; } } else { ex /= d; ez /= d; pen = r - d; }
      fn(c, ex * c.c + ez * c.s, -ex * c.s + ez * c.c, pen);
    }
  }
}
function ptIn(x, y, z) { const L = COLS.get(ck(Math.floor(x / CC), Math.floor(z / CC))); if (L) for (const c of L) { if (!c.on || c.thin || y > c.y1 || y < c.y0) continue; const dx = x - c.x, dz = z - c.z; if (Math.abs(dx * c.c - dz * c.s) < c.hw && Math.abs(dx * c.s + dz * c.c) < c.hd) return c; } return null; }
function los(ax, ay, az, bx, by, bz) { const d = Math.hypot(bx - ax, by - ay, bz - az), n = Math.ceil(d / 2.5); for (let i = 1; i < n; i++) { const t = i / n, x = lerp(ax, bx, t), y = lerp(ay, by, t), z = lerp(az, bz, t); if (y < groundH(x, z) || ptIn(x, y, z)) return false; } return true; }
function freeSpot(x, z, r = 1.2) { let ok = true; hitCols(x, z, r, surfH(x, z) + 1, () => { ok = false; }); return ok; }

// 부서지는 인스턴스 소품
class Props {
  constructor(geo, mat, n, scene, cast = true, range = 0) { this.m = new THREE.InstancedMesh(geo, mat, n); this.m.castShadow = cast; this.m.receiveShadow = true; this.m.frustumCulled = false; this.n = 0; this.range = range; this.A = []; scene.add(this.m); if (range) Props.all.push(this); }
  put(x, y, z, ry, s = 1, col, sy = s) { const i = this.n++, M4 = new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(s, sy, s)), q = { x, z, M4, on: true }; this.m.setMatrixAt(i, M4); this.A.push(q); if (col) { col.kill = () => { q.on = false; if (this.range) { this.view(Game.focus, true); return; } this.m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.m.instanceMatrix.needsUpdate = true; }; } return i; }
  done() { this.m.count = this.n; this.m.instanceMatrix.needsUpdate = true; }
  view(f, force) { if (!force && this.fx !== undefined && dist(f.x, f.z, this.fx, this.fz) < 18) return; this.fx = f.x; this.fz = f.z; const R = this.range * (Q.hi ? 1 : .55); let n = 0; for (const q of this.A) if (q.on && Math.abs(q.x - f.x) < R && Math.abs(q.z - f.z) < R) this.m.setMatrixAt(n++, q.M4); this.m.count = n; this.m.instanceMatrix.needsUpdate = true; }
}
Props.all = [];
function smash(c) { if (!c.on) return; c.on = false; if (c.kill) c.kill(); FX.debris(c.x, surfH(c.x, c.z), c.z, 10); FX.snow(c.x, surfH(c.x, c.z) + .5, c.z, 6); const g = Snd.at(c.x, c.z); Snd.noise(.3, 1200, 120, .4 * g); }

const World = { lamps: [], smokes: [], lights: [], boats: [], mines: [], huts: [], stalls: [], apts: [], fires: [], flicker: [], power: 1 };

function sign(text, w, h, bg = '#b3161b', fg = '#fff', sub) { // 구호판
  const t = canvasTex(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = H * .62; g.font = `${s}px "Black Han Sans",sans-serif`; const m = g.measureText(text).width; if (m > W * .9) s *= W * .9 / m; g.font = `${s}px "Black Han Sans",sans-serif`; g.fillText(text, W / 2, H * .53); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .25), [0, 0, 0, 0, 1, 1].map(i => i ? new THREE.MeshStandardMaterial({ map: t, roughness: .8 }) : new THREE.MeshStandardMaterial({ color: C(0x6b1114) }))); m.castShadow = true; return m;
}
function ribbon(L, w, mat, lift, scene, vlen = 12) {
  const p = [], u = [], ix = []; const pts = [];
  for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], n = Math.max(1, Math.ceil(dist(...a, ...b) / 8)); for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
  let len = 0; pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = dist(...a, ...b) || 1, nx = (b[1] - a[1]) / d, nz = -(b[0] - a[0]) / d; if (i) len += dist(...q, ...pts[i - 1]); for (const s of [1, -1]) { const x = q[0] + nx * s * w / 2, z = q[1] + nz * s * w / 2; p.push(x, Math.max(surfH(x, z), BASE - .1) + lift, z); u.push(s > 0 ? 0 : 1, len / vlen); } if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o - 1, o + 1, o); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { g.setIndex(ix.reverse()); g.computeVertexNormals(); } const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
function gridMesh(A, n, c, ox, oz, col, scene, uvs) {
  const B = 28; for (let bj = 0; bj < n - 1; bj += B) for (let bi = 0; bi < n - 1; bi += B) { // 구역별로 나눠 시야 밖은 그리지 않는다
    const w = Math.min(B, n - 1 - bi), h = Math.min(B, n - 1 - bj), p = [], cl = [], u = [], nn = [], ix = [], at = (i, j) => A[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const I = bi + i, J = bj + j, x = I * c + ox, z = J * c + oz, y = at(I, J); p.push(x, y, z); u.push(x / uvs, z / uvs); const N = V3(at(I - 1, J) - at(I + 1, J), 2 * c, at(I, J - 1) - at(I, J + 1)).normalize(); nn.push(N.x, N.y, N.z); const k = C(col(x, y, z, N.y)); cl.push(k.r, k.g, k.b); if (i < w && j < h) { const a = j * (w + 1) + i; ix.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2); } }
    const g = new THREE.BufferGeometry(); g.setIndex(ix); [['position', p, 3], ['normal', nn, 3], ['color', cl, 3], ['uv', u, 2]].forEach(([k, a, s]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s))); const m = new THREE.Mesh(g, MAT.terrain); m.receiveShadow = true; scene.add(m);
  }
}
// 큰 덩어리를 구역별로 쪼개 보이는 곳만 그린다
function chunk(b, mat, scene, S = 90) {
  const M = new Map(), P = b.p; for (let i = 0; i < P.length; i += 9) { const k = Math.floor((P[i] + P[i + 3] + P[i + 6]) / 3 / S) * 9999 + Math.floor((P[i + 2] + P[i + 5] + P[i + 8]) / 3 / S); if (!M.has(k)) M.set(k, []); M.get(k).push(i / 9); }
  for (const T of M.values()) { const n = T.length, mk = (a, s) => { const r = new Float32Array(n * 3 * s); T.forEach((t, j) => { for (let q = 0; q < 3 * s; q++) r[j * 3 * s + q] = a[t * 3 * s + q]; }); return new THREE.BufferAttribute(r, s); }, g = new THREE.BufferGeometry(); g.setAttribute('position', mk(b.p, 3)); g.setAttribute('normal', mk(b.n, 3)); g.setAttribute('color', mk(b.c, 3)); g.setAttribute('uv', mk(b.u, 2)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); }
}
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

function buildWorld(scene) {
  const R = seeded(77), rr = (a, b) => a + R() * (b - a);
  gridMesh(HM, GN, CELL, -W, -W, (x, y, z, ny) => {
    let c = mixHex(0xe6edf4, 0xcfd9e2, fbm(x / 40, z / 40)); c = mixHex(c, 0x7b746c, smooth(.9, .66, ny)); if (y < 2.6) c = mixHex(c, x > 600 ? 0xa89c84 : 0x8d8b85, smooth(3.4, 1, y));
    const f = dist(x, z, SITE.farm.x, SITE.farm.z); if (f < 110) c = mixHex(c, 0x8b7359, .6); const s = smooth(150, 60, dist(x, z, 0, 0)); return mixHex(c, 0xb9b7b0, s * .4);
  }, scene, 9);
  gridMesh(FH, FN, FC, FRONT.x - 300, FRONT.z - 300, (x, y, z, ny) => mixHex(mixHex(0x6d6154, 0xc6ccd0, fbm(x / 25, z / 25)), 0x41382f, smooth(7, 3, y)), scene, 9);

  // 바다와 얼어붙은 강
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200), MAT.sea); sea.rotation.x = -Math.PI / 2; sea.position.set(coastX(0) + 2480, 0, 0); sea.receiveShadow = true; scene.add(sea);
  { const p = [], c = [], ix = [], n = 270, m = 12; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const x = -W + i * 8, z = riverZ(x) + (j / m * 2 - 1) * 52; p.push(x, ICE - .02, z); const k = C(mixHex(thinIce(x, z) ? 0x3f6274 : 0xb9d2df, 0xe8f0f5, noise(x / 23, z / 9) * .5)); c.push(k.r, k.g, k.b); if (i < n && j < m && x < coastX(z) - 10) { const a = i * (m + 1) + j; ix.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); const me = new THREE.Mesh(g, MAT.ice); me.receiveShadow = true; scene.add(me); }

  ROADS.forEach((r, i) => ribbon(r, i < 6 ? 11 : 9, MAT.road, .05 + i * .003, scene)); ribbon(RAIL, 4.4, MAT.rail, .1, scene, 2.6);
  { const L = [[-95, 570], [410, 570]]; ribbon(L, 30, MAT.pave, .06, scene, 20); const b = new Builder(); for (let x = -80; x < 400; x += 24) b.box(12, .02, .8, 0xffffff, x, BASE + .12, 570); scene.add(b.mesh(MAT.plain, false)); }
  const plane = (w, d, x, z, mat) => { const g = new THREE.PlaneGeometry(w, d); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 8, u.getY(i) * d / 8); const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, BASE + .025, z); m.receiveShadow = true; scene.add(m); };
  plane(104, 104, 60, -60, MAT.pave); plane(104, 104, 60, 60, MAT.pave); plane(70, 40, 60, -245, MAT.pave); plane(90, 60, 680, 120, MAT.pave); plane(80, 80, 690, 420, MAT.pave); plane(110, 90, -540, 500, MAT.pave); plane(120, 50, 170, 625, MAT.pave);

  // ---------- 도시 ----------
  const T = new Builder(), F = new Builder();
  const pastel = [0xd8b9a8, 0xb9c9c0, 0xd9d0b4, 0xc2b8c9, 0xb4c3cf, 0xd6c3bb], trunk = 0x5b4a3c;
  function apt(x, z, w, d, fl, ry = 0) {
    const h = fl * 3, y = BASE; F.at(x, y, z, ry).facade(w, h, d, pick(pastel), 0, h / 2, 0); T.at(x, y, z, ry).box(w + .6, .5, d + .6, 0x8d8a86, 0, h + .2, 0).box(w - .4, .25, d - .4, 0xeef3f7, 0, h + .5, 0).box(w + .3, 1, d + .3, 0x78736c, 0, .5, 0);
    for (let i = -1; i <= 1; i++) { T.box(2.2, 2.6, .3, 0x4a3d33, i * w / 3.2, 1.6, d / 2 + .1).box(3, .2, 1.4, 0x96918a, i * w / 3.2, 3.1, d / 2 + .7); T.cyl(.5, .5, 2.2, 0x7a5b4d, i * w / 3.2, h + 1.4, 0); }
    for (let f = 1; f < fl; f++) for (let i = 0; i < Math.floor(w / 6.4); i++) if (R() < .75) { const bx = -w / 2 + 3.2 + i * 6.4 + 1.6; T.box(2.8, 1, 1.1, mixHex(0xc9c0b2, 0x9a8f83, R()), bx, f * 3 + .5, d / 2 + .5); if (R() < .3) T.box(.9, .9, .06, pick([0xb5534b, 0x4d6f8f, 0xd7d2c4]), bx, f * 3 + 1.6, d / 2 + 1); }
    addCol(x, z, w / 2 + .2, d / 2 + .4, ry, h); World.apts.push([x, z, w, d, h, ry]);
  }
  apt(-60, -88, 58, 13, 9); apt(-60, -32, 58, 13, 7, Math.PI); apt(-60, 32, 58, 13, 8); apt(-60, 88, 50, 13, 6, Math.PI); apt(-160, -60, 13, 0 + 13, 11); apt(-160, -20, 26, 13, 5); apt(-160, 58, 40, 13, 7); apt(158, 60, 44, 13, 8); apt(158, -62, 44, 13, 10); apt(160, 160, 40, 13, 6); apt(-60, 158, 60, 13, 5); apt(60, 160, 60, 13, 7); apt(-60, -158, 58, 13, 6); apt(60, -160, 54, 13, 8); apt(-160, -160, 40, 13, 5); apt(160, -160, 40, 13, 7); apt(-160, 160, 40, 13, 5);
  // 중앙 광장: 가상의 '봉화탑'
  T.at(60, BASE, -62); for (let i = 0; i < 4; i++) T.box(26 - i * 5, .7, 26 - i * 5, 0xbdb8ae, 0, .35 + i * .7, 0); T.add(new THREE.CylinderGeometry(1.6, 3, 34, 4).rotateY(Math.PI / 4), 0xcfc9bd, 0, 19.5, 0).cyl(3, 1.8, 2.2, 0xb79352, 0, 37.4, 0); T.add(new THREE.SphereGeometry(2.4, 10, 8).scale(1, 1.7, 1), 0xc62320, 0, 41, 0).box(3.4, 9, .4, 0xb3161b, 0, 9, 2.7);
  addCol(60, -62, 13, 13, 0, 40); World.lights.push([60, 45, -62, 0xff4030, 14]);
  const signs = [['자력갱생만이 살길이다', 26, 3.2, -60, 21.6, -39.2, Math.PI], ['우리는 행복해요', 20, 3, -60, 26, 39.2, 0], ['고난을 웃으며 이겨내자', 24, 3, 60, 23, -152.8, 0], ['천리마속도로 앞으로!', 22, 3, 60, 6.6, 109, 0], ['신고정신을 높이자', 16, 2.6, 26, 6, -108, 0], ['내 땅을 푸르게', 14, 2.4, -120, 6, -205, 0], ['모든 힘을 농촌으로!', 16, 2.6, -330, 6.4, 92, .3]];
  for (const [t, w, h, x, y, z, ry] of signs) { const m = sign(t, w, h); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); if (y < 8) { T.at(x, BASE, z, ry).box(.3, 3, .3, 0x6d655c, -w / 2.4, 1.2, 0).box(.3, 3, .3, 0x6d655c, w / 2.4, 1.2, 0); addCol(x, z, w / 2, .3, ry, 5, { thin: 1 }); } }

  // 장마당
  const stalls = [0, 1, 2, 3, 4, 5].map(stallGeo), rot = seeded(4);
  for (let r = 0; r < 4; r++) for (const b of [0, 1]) for (let i = 0; i < 13; i++) { if (i > 4 && i < 8 || b && (r === 3 || i % 2 && r !== 1)) continue; const x = 26 + i * 5.5, z = 28 + r * 17 + b * 5; if ((b || i % 2) && !freeSpot(x, z, 2) || dist(x, z, 88, 52) < 4 || dist(x, z, 34, 98) < 4) continue; const ry = (rot() - .5) * .16 + (b ? Math.PI : 0), m = new THREE.Mesh(stalls[(i * 5 + r * 2 + b) % 6], MAT.plain); m.position.set(x, BASE, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); addCol(x, z, 1.9, 1, ry, 2.4, { soft: 5, thin: 1, kill: () => { m.visible = false; } }); World.stalls.push([x, z, ry]); }
  { const m = sign('은송 장마당', 12, 2.2, '#1d4f73'); m.position.set(60, 8, 12); scene.add(m); T.at(60, BASE, 12).box(.4, 6, .4, 0x70604e, -6, 3, 0).box(.4, 6, .4, 0x70604e, 6, 3, 0); }

  // 은송역
  F.at(60, BASE, -248).facade(38, 7.5, 11, 0xd9cdb0, 0, 3.75, 0); T.at(60, BASE, -248).box(40, .6, 13, 0x77413a, 0, 7.8, 0).box(9, 3.4, 12, 0xd9cdb0, 0, 9.4, 0).cyl(1.5, 1.5, .3, 0xf3efe2, 0, 9.6, 6.1, Math.PI / 2).box(.12, 1.1, .1, 0x222222, 0, 10, 6.3).box(10, .4, 12.6, 0x77413a, 0, 11.3, 0); addCol(60, -248, 19, 5.6, 0, 11);
  { const m = sign('은 송 역', 10, 1.8, '#f1ead8', '#8c1b1b'); m.position.set(60, BASE + 6.4, -242); scene.add(m); }
  T.at(60, BASE, -268).box(90, 1, 7, 0x9a958c, 0, .3, 0); DECKS.push({ x: 60, z: -268, hw: 45, hd: 3.5, y: BASE + .8 });
  const TR = new Builder(); TR.at(0, 0, 0); for (let k = 0; k < 6; k++) { const x = -k * 17; if (!k) TR.box(15, 3.1, 2.9, 0x8d2b26, x, 2.6, 0).box(15.05, .5, 2.95, 0xd8c98f, x, 2.3, 0).box(.2, 1, 2.2, 0x1c262d, x + 7.5, 3.3, 0); else TR.box(16, 2.7, 2.8, 0x3f5a44, x, 2.5, 0).box(16.05, .3, 2.85, 0xc9b679, x, 1.9, 0); if (k) for (let i = 0; i < 6; i++) TR.box(1.2, .9, 2.9, 0x1f2a30, x - 6 + i * 2.4, 3, 0); TR.box(15.6, .4, 2.6, 0xe9eff4, x, 4.1, 0); for (const w of [-5.5, -3.5, 3.5, 5.5]) TR.cyl(.5, .5, 2.5, 0x2a2a2a, x + w, .7, 0, Math.PI / 2); }
  World.train = TR.mesh(MAT.metal); World.train.position.set(110, BASE + .15, -280); scene.add(World.train); World.trainCol = addCol(66, -280, 52, 1.7, 0, 4);

  // ---------- 단층 살림집(하모니카 집) ----------
  function hut(x, z, ry, w = 11, wall = pick([0xe7e2d5, 0xd9d2c0, 0xdfd8cc])) {
    const y = groundH(x, z) - .1; World.huts.push([x, z, ry, w, y]); T.at(x, y, z, ry).box(w, 3, 6, wall, 0, 1.5, 0).box(w + .05, .8, 6.05, 0x7d8a92, 0, .4, 0); const s = [[-3.9, 0], [3.9, 0], [0, 2.1]]; T.prof(s, w + 1, 0x5f5955, 0, 3, 0, 0).prof([[-2.7, .86], [2.7, .86], [0, 2.32]], w + .5, 0xe4ebf1, 0, 3.03, 0, 0);
    T.box(1.1, 2.1, .15, 0x4d6b57, -w / 4, 1.15, 3.02).box(1.5, 1, .12, 0x27323a, w / 5, 1.8, 3.02).box(1.7, .1, .16, 0xcac2b0, w / 5, 1.25, 3.05).cyl(.28, .34, 3, 0x6b5a4e, w / 2 - .8, 4.4, -1.2); addCol(x, z, w / 2 + .2, 3.2, ry, 5);
    const c = Math.cos(ry), sn = Math.sin(ry), lx = w / 2 - .8, lz = -1.2; World.smokes.push([x + lx * c + lz * sn, y + 6.2, z - lx * sn + lz * c]);
  }
  [[-362, -352, .2], [-338, -366, -.1], [-306, -362, .1], [-366, -322, 1.4], [-372, -296, 1.7], [-310, -292, 3.1], [-286, -346, -1.4], [-340, -282, 3]].forEach(a => hut(...a)); World.home = { x: -338, z: -359.5 };
  hut(-120, -536, .1); [[-448, 118, .1], [-428, 236, 3], [-370, 240, 3.2], [-470, 200, 1.6]].forEach(a => hut(...a, 14)); [[650, 60, 0], [630, 170, 1.5], [632, 196, 1.6]].forEach(a => hut(...a, 13));
  for (let i = 0; i < 16; i++) hut(-196 + (i % 8) * 17 + (i > 7 ? 0 : 0), i < 8 ? 218 : 238, i < 8 ? 0 : Math.PI, 13);
  // 볏단, 온실, 우물
  T.at(0, 0, 0); for (let i = 0; i < 22; i++) { const x = SITE.farm.x + rr(-80, 80), z = SITE.farm.z + rr(-40, 45); if (roadD(x, z) > 10) { T.cyl(.2, 1.3, 2.3, 0xb79a5d, x, groundH(x, z) + 1, z, 0, 0, 0, 7).cyl(.1, .7, .6, 0xeef3f7, x, groundH(x, z) + 2.1, z); } }
  T.at(-326, BASE, -326).cyl(1.1, 1.1, 1, 0x8a867f, 0, .5, 0).cyl(.9, .9, .1, 0x1c2830, 0, 1.01, 0).box(.12, 2.4, .12, trunk, -1, 1.2, 0).box(.12, 2.4, .12, trunk, 1, 1.2, 0).box(2.6, .12, .8, trunk, 0, 2.4, 0); addCol(-326, -326, 1, 1, 0, 1);

  // ---------- 군부대, 비행장, 항구, 단련대 ----------
  const olive = 0x5d6650, conc = 0x9b968c;
  const block = (x, z, w, h, d, col, ry = 0) => { T.at(x, BASE, z, ry).box(w, h, d, col, 0, h / 2, 0).box(w + .5, .4, d + .5, 0xe6ecf1, 0, h + .2, 0); for (let i = 0; i < Math.floor(w / 4); i++) T.box(1.6, 1.2, d + .1, 0x27323a, -w / 2 + 2.4 + i * 4, h * .6, 0); addCol(x, z, w / 2, d / 2, ry, h); };
  const hangar = (x, z, w, d, ry) => { const g = new THREE.CylinderGeometry(w / 2, w / 2, d, 18, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(0); T.at(x, BASE, z, ry).add(g, olive, 0, 0, 0).box(w * .98, .1, d, 0x6f6c66, 0, .05, 0); const b = new THREE.CircleGeometry(w / 2, 18, 0, Math.PI); T.add(b, 0x4b5342, 0, 0, -d / 2 + .1); for (const s of [-1, 1]) { const c = Math.cos(ry), n = Math.sin(ry), lx = s * w / 2; addCol(x + lx * c, z - lx * n, .6, d / 2, ry, 6); } addCol(x - Math.sin(ry) * d / 2, z - Math.cos(ry) * d / 2, w / 2, .5, ry, w / 2); };
  block(-590, 540, 30, 7, 12, olive); block(-500, 545, 26, 6, 12, 0x6c6a5a); block(-592, 470, 12, 5, 20, conc); hangar(-540, 552, 18, 22, Math.PI);
  hangar(120, 650, 26, 26, Math.PI); hangar(160, 650, 26, 26, Math.PI); block(230, 645, 24, 6, 12, conc); T.at(262, BASE, 625).box(6, 13, 6, conc, 0, 6.5, 0).box(9, 3.4, 9, 0x2d3d48, 0, 14.6, 0).box(9.6, .5, 9.6, olive, 0, 16.5, 0); addCol(262, 625, 3, 3, 0, 16);
  const pier = (x, z, w, d) => { T.at(x, 0, z).box(w, .5, d, 0x7d6b58, 0, 1.7, 0); for (let i = 0; i < w / 8; i++) for (const s of [-1, 1]) T.cyl(.3, .3, 9, 0x4d4238, -w / 2 + 2 + i * 8, -2.6, s * (d / 2 - .4)); DECKS.push({ x, z, hw: w / 2, hd: d / 2, y: 1.95 }); };
  pier(810, 95, 130, 7); pier(810, 145, 130, 7); pier(810, 405, 130, 8); pier(810, 455, 130, 8);
  block(660, 90, 24, 6, 12, 0x8a9aa0); block(654, 460, 26, 7, 12, 0x707a80); block(665, 380, 20, 6, 10, 0x707a80); for (let i = 0; i < 10; i++) { const x = 690 + (i % 5) * 4, z = 170 + Math.floor(i / 5) * 4; T.at(x, BASE, z).box(2.4, 1.6, 2.4, pick([0x6d5a44, 0x7f6a4e, 0x4f6470]), 0, .8, 0, 0, rr(0, .4)); addCol(x, z, 1.3, 1.3, 0, 1.6); }
  // 단련대
  block(-800, -150, 40, 4, 9, 0x8f8a80); block(-800, -90, 40, 4, 9, 0x8f8a80); block(-745, -165, 16, 5, 10, 0x77726a);

  // 감시탑
  const tower = (x, z) => { const y = surfH(x, z); T.at(x, y, z); for (const a of [-1, 1]) for (const b of [-1, 1]) T.box(.25, 7.5, .25, trunk, a * 1.3, 3.7, b * 1.3); T.box(3.6, .25, 3.6, 0x6c5844, 0, 7.3, 0).box(3.4, 1, .12, 0x6c5844, 0, 7.9, 1.6).box(3.4, 1, .12, 0x6c5844, 0, 7.9, -1.6).box(.12, 1, 3.4, 0x6c5844, 1.6, 7.9, 0).box(.12, 1, 3.4, 0x6c5844, -1.6, 7.9, 0).cyl(.2, 2.9, 1.3, 0x59616a, 0, 10.6, 0, 0, Math.PI / 4, 0, 4); for (const a of [-1, 1]) for (const b of [-1, 1]) T.box(.12, 2.3, .12, trunk, a * 1.5, 9, b * 1.5); addCol(x, z, 1.5, 1.5, 0, 10); };
  World.search = []; const towers = []; for (let x = -1000; x <= 480; x += 185) towers.push([x, riverZ(x) + 76, 0]); for (let x = -700; x <= 640; x += 220) towers.push([x + 50, 872, Math.PI]); towers.push([-815, -60, 1], [-735, -60, 2], [-470, 425, 0], [-610, 425, 0]);
  for (const [x, z, a] of towers) if (roadD(x, z) > 7) { tower(x, z); World.search.push({ x, z, y: surfH(x, z) + 8.8, a: a, ph: rr(0, 6), r: a === 0 && z < 0 ? 48 : a === Math.PI ? 42 : 26 }); }

  // 철조망: 강, 비무장지대, 기지
  const fg = new Builder(); for (const x of [-3, 3]) fg.box(.16, 2.4, .16, 0x6f6a63, x, 1.2, 0); for (let i = 0; i < 6; i++) fg.box(6, .035, .035, 0xa7adb2, 0, .35 + i * .4, 0); for (let i = 0; i < 9; i++) fg.add(new THREE.TorusGeometry(.32, .012, 3, 9).rotateY(Math.PI / 2 + (i % 2 ? .35 : -.35)), 0x8f959a, -2.8 + i * .7, 2.62, 0);
  const fence = new Props(fg.geo(), MAT.plain, 1400, scene, true, 260); const fenceLine = (L, gaps = []) => { for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = dist(...a, ...b), n = Math.max(1, Math.round(d / 6)), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); if (gaps.some(g => dist(x, z, g[0], g[1]) < g[2]) || surfH(x, z) < 1) continue; const c = addCol(x, z, d / n / 2, .15, ry, 2.4, { soft: 7, thin: 1, fence: 1 }); fence.put(x, surfH(x, z), z, ry, 1, c); } } };
  const rl = []; for (let x = -1200; x <= 700; x += 30) rl.push([x, riverZ(x) + 62]); fenceLine(rl, [[625, riverZ(625) + 62, 8]]);
  fenceLine([[-900, 884], [720, 884]]); fenceLine([[-900, 1004], [720, 1004]]);
  const ring = (x, z, w, d, g) => fenceLine([[x - w, z - d], [x + w, z - d], [x + w, z + d], [x - w, z + d], [x - w, z - d]], [g]); ring(-540, 495, 78, 76, [-540, 419, 9]); ring(-780, -120, 56, 58, [-724, -112, 8]); ring(690, 425, 50, 62, [660, 363, 10]);
  fenceLine([[-110, 540], [-110, 675], [300, 675]], [[-110, 580, 10], [-53, 675, 10]]); fenceLine([[60, 540], [420, 540]]);
  fence.done();

  // 지뢰
  for (let i = 0; i < 230; i++) World.mines.push({ x: rr(-600, 600), z: rr(894, 996), on: true, seen: 0 }); const mg = new Builder().cyl(.32, .36, .12, 0x4d5340, 0, .05, 0).cyl(.1, .1, .1, 0xc0392b, 0, .14, 0); World.mineP = new Props(mg.geo(), MAT.plain, 230, scene, false); for (const m of World.mines) World.mineP.put(m.x, surfH(m.x, m.z) - 5, m.z, 0, 1, m); World.mineP.done();
  World.showMine = (m, i) => { World.mineP.m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(m.x, surfH(m.x, m.z), m.z)); World.mineP.m.instanceMatrix.needsUpdate = true; };

  // 초소와 차단봉
  World.checks = [[-160, -275, .6], [-300, 30, 1.45], [330, 20, 1.4], [30, 300, .1], [-60, 800, 0], [-724, -112, 1.4], [-540, 419, 0], [660, 363, .1]]; for (const [x, z, ry] of World.checks) { const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; const b = at(-7.4, 0); T.at(b[0], BASE, b[1], ry).box(2.2, 2.6, 2.2, 0xd6d1c4, 0, 1.3, 0).box(2.6, .25, 2.6, 0x9a2521, 0, 2.7, 0).box(1.2, .9, 2.25, 0x27323a, 0, 1.7, 0); addCol(b[0], b[1], 1.1, 1.1, ry, 2.6); const g = new Builder().box(.25, 1.1, .25, 0x555555, -5, .55, 0); for (let i = 0; i < 9; i++) g.box(1.1, .14, .1, i % 2 ? 0xf5f5f5 : 0xc0251f, -4.4 + i * 1.1, 1.05, 0); const m = g.mesh(); m.position.set(x, BASE, z); m.rotation.y = ry; scene.add(m); addCol(x, z, 5, .2, ry, 1.2, { soft: 4, thin: 1, kill: () => { m.visible = false; } }); }

  // 나무와 가로등: 산이 헐벗어 숲이 듬성듬성하다
  const tg = new Builder(); { const q = () => new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0).rotateX(-Math.PI / 2); for (let i = 0; i < 44; i++) { const t = i / 43, y = .9 + t * 5.5, L = lerp(2.3, .55, Math.pow(t, .85)); tg.add(squash(new THREE.PlaneGeometry(1, 1, 2, 1).translate(.5, 0, 0).rotateX(-Math.PI / 2), v => { v.y -= v.x * v.x * .34; v.x *= L; v.y *= L; v.z *= L * .85; }).rotateX((i % 2 ? 1 : -1) * .62).rotateY(i * 2.399), mixHex(0xa9b4a4, 0xffffff, t * .6), 0, y, 0, 0, 0, 0); } tg.add(q().scale(1.3, 1, .7).rotateZ(Math.PI / 2), 0xffffff, 0, 6, 0).add(q().scale(1.3, 1, .7).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0xffffff, 0, 6, 0); const c = new THREE.CylinderGeometry(.05, .19, 6.4, 6), u = c.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .035, .5); tg.add(c, 0xb09a86, 0, 3.1, 0); }
  const trees = new Props(tg.geo(), MAT.leaf, 1700, scene, true, 460); for (let i = 0; i < 9000 && trees.n < 1650; i++) { const x = rr(-1250, 740), z = rr(-1100, 1300), h = groundH(x, z); if (h < 3 || fbm(x / 120, z / 120) < .52 || roadD(x, z) < 11 || polyD(x, z, RAIL) < 8 || (z > 545 && z < 595 && x > -120 && x < 430) || SITES.some(s => s.id !== 'dmz' && dist(x, z, s.x, s.z) < s.r + 8)) continue; const s = rr(.8, 1.7), c = addCol(x, z, .35 * s, .35 * s, 0, 6 * s, { soft: 9, thin: 1 }); trees.put(x, h - .15, z, rr(0, 6), s, c); } trees.done();
  const bg = new Builder(); { const seg = (p, d, L, r, n) => { const e = p.clone().addScaledVector(d, L), m = p.clone().add(e).multiplyScalar(.5), g = new THREE.CylinderGeometry(r * .62, r, L, n > 2 ? 6 : n > 0 ? 4 : 3, 1, true); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d))); bg.add(g, mixHex(0x5a4c40, 0x7a6b5c, R()), m.x, m.y, m.z); if (!n) return; const k = n > 2 ? 4 : 3; for (let i = 0; i < k; i++) { const a = i / k * TAU + R() * 2, s = rr(.35, .75), v = d.clone().multiplyScalar(Math.cos(s)).add(V3(Math.cos(a) * Math.sin(s), .12, Math.sin(a) * Math.sin(s))).normalize(); seg(p.clone().addScaledVector(d, L * rr(.72, 1)), v, L * rr(.55, .75), r * .55, n - 1); } }; seg(V3(0, 0, 0), V3(0, 1, 0), 2.3, .17, 3); bg.cyl(.165, .185, 1.25, 0xf4f2ea, 0, .62, 0, 0, 0, 0, 8); }
  const bare = new Props(bg.geo(), MAT.plain, 520, scene, true, 230); for (let i = 0; i < 3000 && bare.n < 400; i++) { const x = rr(-650, 680), z = rr(-560, 760), h = groundH(x, z); if (h < 3 || h > 30 || roadD(x, z) < 8 || roadD(x, z) > 60 || (z > 540 && x > -120 && x < 430) || polyD(x, z, RAIL) < 8 || SITES.some(s => s.mil && dist(x, z, s.x, s.z) < s.r) || !freeSpot(x, z, 2)) continue; const c = addCol(x, z, .25, .25, 0, 4, { soft: 7, thin: 1 }); bare.put(x, h - .1, z, rr(0, 6), rr(.8, 1.4), c); } for (const r of ROADS.slice(6)) for (let i = 1; i < r.length; i++) { const L = dist(...r[i - 1], ...r[i]); for (let d = 6; d < L && bare.n < 515; d += 17) { const t = d / L, nx = (r[i][1] - r[i - 1][1]) / L, nz = -(r[i][0] - r[i - 1][0]) / L, x = lerp(r[i - 1][0], r[i][0], t) - nx * 6.8, z = lerp(r[i - 1][1], r[i][1], t) - nz * 6.8; if (R() < .55 || roadD(x, z) < 5.8 || !freeSpot(x, z, 1) || surfH(x, z) < 2) continue; const c = addCol(x, z, .25, .25, 0, 4, { soft: 7, thin: 1 }); bare.put(x, surfH(x, z) - .1, z, R() * 6, rr(.8, 1.15), c); } } bare.done();
  const lg = new Builder().cyl(.08, .13, 6, 0x8b8f92, 0, 3, 0, 0, 0, 0, 6).box(1.6, .1, .1, 0x8b8f92, .7, 6, 0).box(.6, .14, .26, 0xf5e6bd, 1.4, 5.92, 0); const lamps = new Props(lg.geo(), MAT.plain, 160, scene);
  for (const r of ROADS.slice(0, 6)) for (let t = .04; t < 1; t += .1) { const h = r[0][1] === r[1][1], x = lerp(r[0][0], r[1][0], t) + (h ? 0 : -7.2), z = lerp(r[0][1], r[1][1], t) + (h ? -7.2 : 0); if (!freeSpot(x, z, .6) || roadD(x, z) < 6.5) continue; const ry = h ? -Math.PI / 2 : 0, c = addCol(x, z, .15, .15, 0, 6, { soft: 6, thin: 1 }), lx = x + (h ? 0 : 1.4), lz = z + (h ? 1.4 : 0); lamps.put(x, BASE, z, ry, 1, c); const L = { x: lx, y: BASE + 5.8, z: lz, c }; World.lamps.push(L); } lamps.done();
  World.fires = [[34, 98], [88, 52], [-318, -318], [-118, -505], [48, -232], [672, 134], [-772, -120]].map(([x, z]) => { T.at(x, BASE, z).cyl(.5, .42, .9, 0x4a3a32, 0, .45, 0); addCol(x, z, .4, .4, 0, 1); return { x, z }; });

  // 강 건너 도시, 남쪽 마을
  const CB = new Builder(); for (let i = 0; i < 46; i++) { const x = -330 + (i % 16) * 46 + rr(-8, 8), z = -790 - Math.floor(i / 16) * 70 + rr(-12, 12), w = rr(16, 28), h = rr(24, 95), g = new THREE.BoxGeometry(w, h, w).toNonIndexed(), u = []; for (let k = 0; k < 36; k++) u.push(g.attributes.uv.getX(k) * w / 40, g.attributes.uv.getY(k) * h / 40); CB.at(0, 0, 0).add(g, 0xffffff, x, groundH(x, z) + h / 2 - 1, z, 0, 0, 0, u); addCol(x, z, w / 2, w / 2, 0, h); }
  for (let i = 0; i < 14; i++) { const x = -330 + i * 52, z = 1180 + (i % 3) * 40, w = 22, h = rr(18, 55), g = new THREE.BoxGeometry(w, h, 14).toNonIndexed(), u = []; for (let k = 0; k < 36; k++) u.push(g.attributes.uv.getX(k) * .6, g.attributes.uv.getY(k) * h / 40); CB.add(g, 0xffffff, x, groundH(x, z) + h / 2 - 1, z, 0, 0, 0, u); addCol(x, z, 11, 7, 0, h); }
  const cm = CB.mesh(MAT.city); scene.add(cm);
  // 국경 철교
  T.at(625, 0, riverZ(625)); T.box(7, .6, 130, 0x6b6f72, 0, BASE - .25, 0); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) T.box(.3, 5, .3, 0x5d6468, s * 3.4, BASE + 2.5, -56 + i * 14).box(.24, 14.4, .24, 0x5d6468, s * 3.4, BASE + 2.5, -49 + i * 13.5, 1.25 * (i % 2 ? 1 : -1)).box(.3, .3, 122, 0x5d6468, s * 3.4, BASE + 5, 0); DECKS.push({ x: 625, z: riverZ(625), hw: 3.5, hd: 65, y: BASE });

  // 러시아 전선: 폐허와 참호
  T.at(0, 0, 0); World.covers = []; for (let i = 0; i < 9; i++) { const x = FRONT.x + [-70, -30, 20, 75, -50, 45, -10, 90, -95][i], z = FRONT.z + [130, 85, 120, 80, -20, -35, -90, -110, -80][i], y = groundH(x, z); T.at(x, y, z, rr(0, 3)).box(9, 3.4, .5, 0x8c5f4a, 0, 1.4, -3.5).box(.5, 2.6, 7, 0x7c5644, -4.5, 1, 0).box(5, 2, .5, 0x8c5f4a, -2, .8, 3.5).box(7, .3, 6, 0x57524d, .6, 3.2, -.8, .14); World.covers.push({ x, z, r: 6.5 }); }
  for (let i = 0; i < 60; i++) { const x = FRONT.x + rr(-230, 230), z = FRONT.z + rr(-230, 230); T.at(x, groundH(x, z), z).cyl(.08, .22, rr(2, 5), 0x3a322c, 0, 1.4, 0, rr(-.2, .2), 0, rr(-.2, .2), 6); }

  dress(scene, T, seeded(21)); chunk(T, MAT.plain, scene); chunk(F, MAT.facade, scene);
  // 발광 점: 가로등, 불빛
  const glow = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.3, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }); MAT.glow = glow;
  const lp = [], lc = []; for (const l of World.lamps) { lp.push(l.x, l.y, l.z); lc.push(1, .72, .4); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); World.lampPts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glow, color: 0xffc27a, size: 5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(World.lampPts);
  // 탐조등
  for (const s of World.search) { const h = 1, g = new THREE.ConeGeometry(1, h, 18, 1, true).translate(0, -h / 2, 0).rotateX(-Math.PI / 2); s.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.d = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(s.m, s.d); }
}

// ---------- 하늘과 시간 ----------
const Env = {
  t: 7.5, storm: .15, stormT: .15, night: 0, sepia: 0,
  init(scene) {
    this.sc = scene; scene.fog = new THREE.Fog(0xb8c8d6, 120, 1500);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(Q.hi ? 2048 : 1024, Q.hi ? 2048 : 1024); const c = s.camera, sr = Q.hi ? 58 : 40; c.left = c.bottom = -sr; c.right = c.top = sr; c.near = 10; c.far = 420; s.bias = -.0004; s.normalBias = .02; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd4ea, 0x8a8480, .7); scene.add(this.hemi);
    this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: V3(0, 1, 0) }, sc: { value: new THREE.Color() }, n: { value: 0 }, hdr: HDR };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,sc;uniform float n,hdr;float h2(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float f2(vec2 p){return n2(p)*.5+n2(p*2.1)*.27+n2(p*4.3)*.15+n2(p*8.9)*.08;}float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 v=normalize(d);float e=clamp(v.y,0.,1.);vec3 c=mix(hor,top,pow(e,.5));float s=max(dot(v,normalize(sun)),0.);c+=sc*(pow(s,900.)*3.+pow(s,24.)*.35+pow(s,5.)*.16);
      vec3 q=floor(v*210.);float st=step(.9975,h(q))*n*smoothstep(.02,.3,v.y);c+=st*vec3(.8,.9,1.)*(.4+.6*h(q+3.));float m=max(dot(v,normalize(vec3(-sun.x,-sun.y+.25,-sun.z))),0.);float cl=smoothstep(.35,.95,f2(v.xz/(abs(v.y)+.12)*1.1+vec2(7.)))*smoothstep(.0,.22,v.y);vec3 cc=mix(mix(top,hor,.55)*1.02,hor*1.12+sc*.25,.5+.5*s);c=mix(c,cc,cl*.62*(1.-n*.7));c+=n*(smoothstep(.9992,.9995,m)*vec3(.9,.93,1.)+pow(m,60.)*.12);if(hdr>.5)c=pow(max(c,0.),vec3(2.2))*1.35;gl_FragColor=vec4(c,1.);}`
    })); this.dome.renderOrder = -1; this.dome.frustumCulled = false; scene.add(this.dome);
    const N = 2600, p = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) p[i] = Math.random() * 60; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.su = { cam: { value: V3() }, t: { value: 0 }, a: { value: .5 }, w: { value: 1 } };
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.su, vertexShader: 'uniform vec3 cam;uniform float t,w;varying float f;void main(){vec3 p=position;p.y-=t*(3.+fract(position.x*7.)*2.);p.x+=t*w*5.+sin(t+position.z)*.6;p.z+=t*w*2.;p=mod(p-cam,60.)-30.+cam;vec4 v=modelViewMatrix*vec4(p,1.);f=smoothstep(30.,8.,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp(70./max(1.,-v.z),1.,9.);}', fragmentShader: 'uniform float a;varying float f;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.1,d)*a*f);}' })); this.snow.frustumCulled = false; scene.add(this.snow);
    this.lps = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffb066, 0, 26, 1.6); scene.add(l); return l; }); this.head = new THREE.SpotLight(0xfff0cf, 0, 85, .5, .55, 1.2); scene.add(this.head, this.head.target);
  },
  clock() { const h = Math.floor(this.t), m = Math.floor((this.t % 1) * 60 / 10) * 10; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); },
  update(dt, f, cam) {
    if (!this.freeze) this.t = (this.t + dt / 50) % 24; this.storm = damp(this.storm, this.stormT, .4, dt);
    const a = (this.t - 6.3) / 11.4 * Math.PI, el = Math.sin(a), day = smooth(-.12, .3, el), dusk = smooth(-.22, .04, el) * (1 - smooth(.06, .5, el)); this.night = 1 - day;
    const col = (n, d, k) => new THREE.Color(n).lerp(new THREE.Color(d), day).lerp(new THREE.Color(k), dusk * .8); const st = this.storm, grey = new THREE.Color(0x9aa6b0).multiplyScalar(.12 + day * .8);
    const top = col(0x0a1530, 0x3f7fc0, 0x4a4f86).lerp(grey, st * .8), hor = col(0x22365a, 0xc4d8e8, 0xf09a62).lerp(grey, st * .85); if (this.sepia) { const s = new THREE.Color(0x8d8778).multiplyScalar(.3 + day * .7); top.lerp(s, .75); hor.lerp(s, .75); }
    this.u.top.value.copy(top); this.u.hor.value.copy(hor); this.sc.fog.color.copy(hor).convertSRGBToLinear().multiplyScalar(HDR.value ? 1.35 : 1); this.sc.fog.near = lerp(140, 4, st); this.sc.fog.far = lerp(1700, 95, Math.pow(st, .55)); if (f.y > 60) { this.sc.fog.far = Math.max(this.sc.fog.far, 1500); }
    const dir = V3(Math.cos(a), Math.max(el, -.1) + .12, .45).normalize(); this.u.sun.value.copy(dir); this.u.sc.value.set(dusk > .3 ? 0xff9955 : 0xfff1d0).multiplyScalar(day * (1 - st)); this.u.n.value = this.night * (1 - st);
    const L = day > .12 ? dir : V3(-.4, .75, .35).normalize(); this.sun.position.set(f.x + L.x * 200, f.y + L.y * 200, f.z + L.z * 200); this.sun.target.position.set(f.x, f.y, f.z);
    this.sun.color.set(day > .12 ? (dusk > .25 ? 0xffb27a : 0xfff0dc) : 0x86a6e0); this.sun.intensity = (day > .12 ? 2.5 * day : .7) * (1 - st * .75); this.hemi.intensity = lerp(.5, .16, day); HSNOW.value = .18 + st * .8; LAMP.value = smooth(.4, .7, this.night); this.hemi.color.copy(top).lerp(new THREE.Color(0xffffff), .35);
    this.dome.position.set(cam.x, 0, cam.z); this.su.cam.value.copy(cam); this.su.t.value += dt; this.su.a.value = .25 + st * .75; this.su.w.value = .15 + st * 1.6;
    const on = smooth(.45, .8, this.night) * World.power; MAT.facade.emissiveIntensity = on * 1.1; MAT.city.emissiveIntensity = .12 + smooth(.3, .8, this.night) * 1.2; World.lampPts.material.opacity = on; World.lampPts.visible = on > .02;
    const near = [...World.fires.map(q => ({ x: q.x, y: BASE + 1.4, z: q.z, i: 1.7 + Math.random() * .5, c: 0xff8a3c })), ...(on > .05 ? World.lamps.filter(l => l.c.on).map(l => ({ x: l.x, y: l.y - .3, z: l.z, i: 1.5 * on, c: 0xffc888 })) : [])].map(l => (l.d = dist(l.x, l.z, f.x, f.z), l)).sort((a, b) => a.d - b.d); this.lps.forEach((l, i) => { const q = near[i]; if (q && q.d < 70) { l.position.set(q.x, q.y, q.z); l.intensity = q.i; l.color.set(q.c); } else l.intensity = 0; });
    MAT.seaN.offset.x += dt * .012; MAT.seaN.offset.y += dt * .008;
    for (const q of World.fires) if (dist(q.x, q.z, f.x, f.z) < 70 && Math.random() < dt * 22) FX.fire(q.x + rnd(-.2, .2), BASE + 1, q.z + rnd(-.2, .2), .7);
    for (const q of World.smokes) if (dist(q[0], q[2], f.x, f.z) < 160 && Math.random() < dt * 1.6) FX.put(q[0], q[1], q[2], rnd(.2, .9), rnd(.7, 1.3), .2, 4.5, .7, .72, .74, .78, .35, -.02, .8);
    const night = this.night > .55; for (const s of World.search) { const d = dist(s.x, s.z, f.x, f.z); s.m.visible = s.d.visible = night && d < 420; if (!s.m.visible) continue; const tt = this.su.t.value * .32 + s.ph, dir = s.a === 0 ? -1 : 1; s.tx = s.x + Math.sin(tt) * s.r * 1.25; s.tz = s.z + dir * (s.r * .55 + Math.cos(tt * 1.7) * s.r * .4); const ty = surfH(s.tx, s.tz), L = Math.hypot(s.tx - s.x, ty - s.y, s.tz - s.z); s.rad = 5.2; s.m.position.set(s.x, s.y, s.z); s.m.lookAt(s.tx, ty, s.tz); s.m.scale.set(s.rad, s.rad, L); s.d.position.set(s.tx, ty + .12, s.tz); s.d.scale.setScalar(s.rad); }
  }
};
