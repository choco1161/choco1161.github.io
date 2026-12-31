// 도시 짓기: 지도 자료를 800 m 구역별 메시로 바꾼다
import * as THREE from 'three';
import { W, CH, H, h2, clamp, cover, ll } from './data.js';
import { bldMat, landMat, roadMat, mat, U } from './mats.js';
const V2 = THREE.Vector2;
// 건물 메시를 쌓는 통. 명소 건물도 같은 재질을 쓴다
export class Bin {
  constructor() { this.p = []; this.n = []; this.w = []; this.b = []; this.i = []; this.c = 0; this.marks = []; }
  v(x, y, z, nx, ny, nz, u, v, h, l, s, k, t) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.w.push(u * 10, v * 10, Math.min(3200, h) * 10, Math.min(3000, l) * 10); this.b.push(s, k, t, 255); return this.c++; }
  wall(ax, az, bx, bz, y0, y1, u, l, h, s, k, t, v0 = 0) { const L = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / L, nz = -(bx - ax) / L, a = this.v(ax, y0, az, nx, 0, nz, u, v0, h, l, s, k, t), b = this.v(bx, y0, bz, nx, 0, nz, u + L, v0, h, l, s, k, t); this.v(bx, y1, bz, nx, 0, nz, u + L, v0 + y1 - y0, h, l, s, k, t); this.v(ax, y1, az, nx, 0, nz, u, v0 + y1 - y0, h, l, s, k, t); this.i.push(a, a + 2, b, a, a + 3, a + 2); }
  cap(P, y, s, k, t) { const n = P.length, o = this.c; for (const p of P) this.v(p[0], y, p[1], 0, 1, 0, p[0] % 100, p[1] % 100, 0, 9, s, k, t); const T = n === 4 ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(P.map(p => new V2(p[0], p[1])), []); for (const [a, b, c] of T) { const A = P[a], B = P[b], D = P[c], q = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); q > 0 ? this.i.push(o + a, o + c, o + b) : this.i.push(o + a, o + b, o + c); } }
  box(x, z, w, d, a, y0, y1, s, k = 8, t = 0) { const c = Math.cos(a), q = Math.sin(a), P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + u * c / 2 - v * q / 2, z + u * q / 2 + v * c / 2]); for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4]; this.wall(A[0], A[1], B[0], B[1], y0, y1, 0, Math.hypot(B[0] - A[0], B[1] - A[1]), y1 - y0, s, k, t); } this.cap(P, y1, s, k, t); }
  // 층마다 모양이 바뀌는 탑: f(t) => 그 높이의 외곽선
  tower(f, y0, h, n, s, k) { let R = null, S = null; for (let i = 0; i <= n; i++) { const y = y0 + h * i / n, P = f(i / n), m = P.length; let u = 0; if (!i) { S = [0]; for (let j = 0; j < m; j++) { const a = P[j], b = P[(j + 1) % m]; S.push(u += Math.hypot(b[0] - a[0], b[1] - a[1])); } } const r = []; for (let j = 0; j <= m; j++) { const a = P[(j + m - 1) % m], b = P[(j + 1) % m], q = P[j % m]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; const yy = q[2] !== undefined ? q[2] : y; r.push(this.v(q[0], yy, q[1], dz / l, 0, -dx / l, S[j], yy - y0, h + 40, 60, s, k, 0)); } if (R) for (let j = 0; j < m; j++) this.i.push(R[j], r[j + 1], R[j + 1], R[j], r[j], r[j + 1]); R = r; } this.cap(f(1), y0 + h, s, 3, 0); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('aW', new THREE.BufferAttribute(new Int16Array(this.w), 4)); g.setAttribute('aB', new THREE.BufferAttribute(new Uint8Array(this.b), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.computeBoundingSphere(); return g; }
}
// 색색의 마을: 감천, 흰여울, 영도 산복도로
const COL = [[129.0106, 35.0975, 420], [129.0440, 35.0785, 260], [129.0445, 35.0905, 300], [129.0290, 35.1150, 260]].map(([a, b, r]) => [...ll(a, b), r]);
function buildBlock(cx, cz, detail) {
  const L = W.bc[cz * W.GX + cx]; if (!L.length) return null; const B = W.B, b = new Bin(), cut = [[9, 0], [20, 0], [35, 0]];
  for (const i of L) {
    const s = B.off[i], e = B.off[i + 1], h = B.h[i] / 10, k = B.k[i], y = B.y[i], sd = Math.floor(h2(i, 7) * 255), P = []; let A = 0, u = 0, q = 0, Q = 0;
    for (let o = s; o < e; o++) { P.push([B.X[o], B.Z[o]]); const n = o + 1 < e ? o + 1 : s; A += B.X[o] * B.Z[n] - B.Z[o] * B.X[n]; q += B.X[o]; Q += B.Z[o]; } A /= 2; q /= e - s; Q /= e - s; const col = k === 0 && COL.some(c => Math.hypot(q - c[0], Q - c[1]) < c[2]) ? 255 : 0;
    for (const c of cut) if (h >= c[0]) c[1] = -1; else if (c[1] === -1) c[1] = b.i.length;
    if (k === 6) { b.cap(P, y + h, sd, 4, 0); for (let j = 0; j < P.length; j++) { const m = P[j], n = P[(j + 1) % P.length]; b.wall(m[0], m[1], n[0], n[1], y + h - .7, y + h, u, 9, h, sd, 4, 0, h - .7); } continue; }
    for (let j = 0; j < P.length; j++) { const m = P[j], n = P[(j + 1) % P.length], l = Math.hypot(n[0] - m[0], n[1] - m[1]); b.wall(m[0], m[1], n[0], n[1], y - 5, y + h, 0, l, h, sd, k, col, -5); }
    b.cap(P, y + h, sd, k, col);
    if (detail && A > 55 && h2(i, 3) > (k === 1 ? .1 : .45)) { const m = P[0], n = P[1], a = Math.atan2(n[1] - m[1], n[0] - m[0]), w = Math.min(4.2, Math.sqrt(A) * .34); b.box(q, Q, w * 1.3, w, a, y + h, y + h + (k === 1 ? 4.5 : 2.5), Math.floor(h2(i, 5) * 255), k === 1 ? 8 : h2(i, 9) > .5 ? 8 : 0, 0); }
  }
  const g = b.geo(), all = b.i.length; g.userData.cut = [all, ...cut.map(c => c[1] === -1 ? all : c[1])]; return g;
}
const landIdx = {}; function lidx(n) { if (landIdx[n]) return landIdx[n]; const a = [], m = n + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * m + i; a.push(p, p + m, p + 1, p + 1, p + m, p + m + 1); } const S = [[], [], [], []]; let o = m * m; for (let e = 0; e < 4; e++) for (let i = 0; i <= n; i++) S[e].push(o++); const at = [i => i, i => n * m + i, i => i * m, i => i * m + n]; for (let e = 0; e < 4; e++) for (let i = 0; i < n; i++) { const p = at[e](i), q = at[e](i + 1), r = S[e][i], s = S[e][i + 1]; (e === 0 || e === 3) ? a.push(p, q, r, q, s, r) : a.push(p, r, q, q, r, s); } return landIdx[n] = new THREE.BufferAttribute(new Uint16Array(a), 1); }
function buildLand(cx, cz, st) {
  const x0 = W.X0 + cx * CH, z0 = W.Z0 + cz * CH, s = 10 * st, n = CH / s, m = n + 1, p = new Float32Array((m * m + 4 * m) * 3), q = new Float32Array(p.length); let any = false, o = 0;
  const put = (i, j, d) => { const x = x0 + i * s, z = z0 + j * s, y = H(Math.min(x, W.X1), Math.min(z, W.Z1)); if (y > -8) any = true; p[o] = x; p[o + 1] = y - d; p[o + 2] = z; const e = Math.max(10, s * .7), nx = H(x - e, z) - H(x + e, z), nz = H(x, z - e) - H(x, z + e), l = Math.hypot(nx, 2 * e, nz); q[o] = nx / l; q[o + 1] = 2 * e / l; q[o + 2] = nz / l; o += 3; };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(i, j, 0); const d = 2 + st * 5; for (let i = 0; i <= n; i++) put(i, 0, d); for (let i = 0; i <= n; i++) put(i, n, d); for (let i = 0; i <= n; i++) put(0, i, d); for (let i = 0; i <= n; i++) put(n, i, d); if (!any) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  if (st === 1) { // 터널 입구의 가파른 흙벽은 비워 둔다
    const a = Array.from(lidx(n).array), out = []; const V = i => (W.CV[Math.min(W.NZ - 1, (cz * 80 + (i / m | 0))) * W.NX + Math.min(W.NX - 1, cx * 80 + i % m)] >> 4); for (let i = 0; i < a.length; i += 3) { if (i < n * n * 6) { const f = [a[i], a[i + 1], a[i + 2]].map(V), y = [a[i], a[i + 1], a[i + 2]].map(i => p[i * 3 + 1]); if (f.some(v => v & 1) && f.some(v => v & 2) && Math.max(...y) - Math.min(...y) > 4) continue; } out.push(a[i], a[i + 1], a[i + 2]); } g.setIndex(new THREE.BufferAttribute(new Uint16Array(out), 1)); } else g.setIndex(lidx(n));
  g.computeBoundingSphere(); return g; }
/* ---------- 길 ---------- */
export function prepRoads() { // 교차로까지의 거리, 구역 배정
  W.rc = Array.from({ length: W.GX * W.GZ }, () => []); const cell = (x, z) => clamp(Math.floor((z - W.Z0) / CH), 0, W.GZ - 1) * W.GX + clamp(Math.floor((x - W.X0) / CH), 0, W.GX - 1);
  for (const r of W.roads) { r.s = new Float32Array(r.n); r.jn = []; for (let j = 1; j < r.n; j++) r.s[j] = r.s[j - 1] + Math.hypot(r.p[j * 3] - r.p[j * 3 - 3], r.p[j * 3 + 2] - r.p[j * 3 - 1]); r.L = r.s[r.n - 1]; for (let j = 0; j < r.n; j++) { const a = W.nodes.get(W.key(r.p, j)); let d = 0; for (let q = 0; q < a.length; q += 3) if (W.roads[a[q]].k <= 3) d += a[q + 2]; if (d >= 3 && r.k <= 3) { let mw = 0; for (let q = 0; q < a.length; q += 3) { const R = W.roads[a[q]]; if (R.i !== r.i && R.nm !== r.nm) mw = Math.max(mw, R.w / 2); } if (mw) r.jn.push(r.s[j], mw - 4); } } const m = r.n >> 1; W.rc[cell(r.p[m * 3], r.p[m * 3 + 2])].push(r); } }
function buildRoads(cx, cz) {
  const L = W.rc[cz * W.GX + cx]; if (!L.length) return null; const p = [], nn = [], a = [], jj = [], ix = []; let c = 0;
  for (const r of [...L].sort((a, b) => b.k - a.k)) { if (r.ty) continue; const sw = r.k <= 3 ? 2.6 : 0, hw = r.w / 2, W2 = hw + sw, lat = sw ? [-W2, -hw, 0, hw, W2] : [-W2, 0, W2], st = r.k <= 4 ? 5 : 8, off = .07 + (6 - r.k) * .018; let R = -1; const m = lat.length;
    for (let j = 0; j < r.n - 1; j++) { const o = j * 3, x0 = r.p[o], z0 = r.p[o + 2], x1 = r.p[o + 3], z1 = r.p[o + 5], l = r.s[j + 1] - r.s[j], n = Math.max(1, Math.ceil(l / st)); if (l < .1) continue; const T = q => { const o = q * 3; let x = r.p[o + 3] - r.p[o], z = r.p[o + 5] - r.p[o + 2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, t = T(j), tp = j ? T(j - 1) : t, tn = j < r.n - 2 ? T(j + 1) : t;
      for (let i = j ? 1 : 0; i <= n; i++) { const f = i / n; let tx = t[0], tz = t[1]; if (!i) { tx += tp[0]; tz += tp[1]; } if (i === n) { tx += tn[0]; tz += tn[1]; } const q = Math.hypot(tx, tz) || 1; tx /= q; tz /= q; const mit = 1 / Math.max(.6, tx * t[0] + tz * t[1]), x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, s = r.s[j] + l * f; let jd = 99; for (let q = 0; q < r.jn.length; q += 2) jd = Math.min(jd, Math.abs(s - r.jn[q]) - r.jn[q + 1]);
        for (const u of lat) { const X = x - tz * u * mit, Z = z + tx * u * mit; p.push(X, H(X, Z) + off + (sw && Math.abs(u) > hw ? .05 : 0), Z); nn.push(0, 1, 0); a.push(u, s, hw, r.k); jj.push(jd, r.ow, 0, 0); } const b = c; c += m; if (R >= 0) for (let e = 0; e < m - 1; e++) ix.push(R + e, R + e + 1, b + e, b + e, R + e + 1, b + e + 1); R = b; } } }
  if (!c) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aJ', new THREE.Float32BufferAttribute(jj, 4)); g.setIndex(ix); g.computeBoundingSphere(); return g; }
/* ---------- 구역 관리 ---------- */
export class City {
  constructor(scene, q) { this.scene = scene; this.q = q; this.c = []; this.g = new THREE.Group(); scene.add(this.g); for (let z = 0; z < W.GZ; z++) for (let x = 0; x < W.GX; x++) { const c = { x, z, px: W.X0 + (x + .5) * CH, pz: W.Z0 + (z + .5) * CH, land: {}, st: 0, b: undefined, r: undefined }; const g = buildLand(x, z, 8); if (g) { c.land[8] = this.mesh(g, landMat); c.st = 8; } else c.sea = true; this.c.push(c); } }
  mesh(g, m, ref = true) { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; if (ref) o.layers.enable(1); this.g.add(o); return o; }
  // 가까운 곳부터 조금씩 짓는다. ms = 이번에 쓸 수 있는 시간
  update(x, z, alt, ms = 5) {
    const t0 = performance.now(), Q = this.q, up = Math.min(1500, alt * 1.6); let wait = 0; for (const c of this.c) c.d = Math.max(0, Math.hypot(c.px - x, c.pz - z) - CH * .6); if (!this.ord || this.tick++ > 40) { this.ord = [...this.c].sort((a, b) => a.d - b.d); this.tick = 0; }
    for (const c of this.ord) { if (c.sea) continue; const d = c.d, busy = performance.now() - t0 > ms, st = d < Q.land + up * .3 ? 1 : d < Q.land * 2.6 + up ? 2 : d < Q.land * 6 ? 4 : 8;
      if (c.st !== st) { if (!c.land[st] && !busy) { const g = buildLand(c.x, c.z, st); c.land[st] = this.mesh(g, landMat); if (st === 1) c.land[1].receiveShadow = true; } else if (!c.land[st]) wait++; if (c.land[st]) { for (const k in c.land) c.land[k].visible = +k === st; c.st = st; } }
      if (d > Q.land * 2 && c.land[1]) { c.land[1].geometry.dispose(); this.g.remove(c.land[1]); delete c.land[1]; }
      if (d < Q.road + up) { if (c.r === undefined && performance.now() - t0 < ms) { const g = buildRoads(c.x, c.z); c.r = g ? this.mesh(g, roadMat, false) : null; if (c.r) c.r.receiveShadow = true; } else if (c.r === undefined && d < 1200) wait++; if (c.r) c.r.visible = true; } else if (c.r) { c.r.visible = false; if (d > Q.road * 2 + 2000) { c.r.geometry.dispose(); this.g.remove(c.r); c.r = undefined; } }
      if (d < Q.bld) { if (c.b === undefined && performance.now() - t0 < ms) { const g = buildBlock(c.x, c.z, Q.detail); c.b = g ? this.mesh(g, bldMat) : null; if (c.b) { c.b.castShadow = c.b.receiveShadow = true; } } else if (c.b === undefined && d < 2500) wait++; if (c.b) { const k = c.b.geometry.userData.cut, u = d - up * 2; c.b.visible = true; c.b.geometry.setDrawRange(0, u < Q.full ? k[0] : u < Q.full * 2.2 ? k[1] : u < Q.full * 4.5 ? k[2] : k[3]); } } else if (c.b) { c.b.visible = false; if (d > Q.bld * 1.4) { c.b.geometry.dispose(); this.g.remove(c.b); c.b = undefined; } } }
    return wait; }
}
