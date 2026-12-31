// 부산 지도 자료: 지형, 도로, 건물. data/busan.bin 하나에 모두 들어 있다.
// 건물·도로·해안선 © OpenStreetMap contributors (Overture Maps), 고도: Terrain Tiles(SRTM 등)
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const angd = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const LO = 129.07, LA = 35.12, KX = 111320 * Math.cos(35.12 * Math.PI / 180), KZ = 110950;
export const ll = (lon, lat) => [(lon - LO) * KX, -(lat - LA) * KZ];
const GW = [ll(129.12663, 35.14389), ll(129.13006, 35.14743)]; // 광안대교 주탑은 marks.js에서 따로 세운다
export const W = {};       // 지형과 격자
export const CH = 800;     // 한 구역의 크기(m)
export async function load(prog) {
  const r = await fetch(new URL('../data/busan.bin', import.meta.url)); if (!r.ok) throw new Error('지도 자료를 받지 못했습니다.');
  const total = 3.2e6; let got = 0; const rd = r.body.getReader(), cs = [];
  for (;;) { const { done, value } = await rd.read(); if (done) break; cs.push(value); got += value.length; prog(Math.min(1, got / total)); }
  let blob = new Blob(cs); const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  // 서버가 이미 압축을 풀어 준 경우도 받아들인다
  const buf = head[0] === 0x1f && head[1] === 0x8b ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await blob.arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), M = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n; const P = {};
  for (const [k, l] of M.parts) { P[k] = new Uint8Array(buf, o, l); o += l; }
  const u16 = a => { const n = a.length / 2, r = new Int32Array(n); for (let i = 0; i < n; i++) { const v = a[i] | a[n + i] << 8; r[i] = (v >>> 1) ^ -(v & 1); } return r; };
  // 차분으로 저장한 값은 16비트로 넘칠 수 있어 되감는다
  const cum = a => { const r = u16(a); let s = 0; for (let i = 0; i < r.length; i++) { s = s + r[i] & 65535; r[i] = s; } return r; }, sg = a => { for (let i = 0; i < a.length; i++) if (a[i] > 32767) a[i] -= 65536; return a; };
  const { NX, NZ, X0, Z0, C } = M, d = u16(P.H), H = new Float32Array(NX * NZ), q = new Int32Array(NX * NZ);
  for (let j = 0, i = 0; j < NZ; j++) for (let x = 0; x < NX; x++, i++) q[i] = d[i] + (x ? q[i - 1] : 0) + (j ? q[i - NX] : 0) - (x && j ? q[i - NX - 1] : 0);
  for (let i = 0; i < q.length; i++) H[i] = q[i] / 10;
  Object.assign(W, { NX, NZ, X0, Z0, C, X1: X0 + (NX - 1) * C, Z1: Z0 + (NZ - 1) * C, H, CV: P.CV, meta: M, GX: Math.ceil((NX - 1) * C / CH), GZ: Math.ceil((NZ - 1) * C / CH) });
  // 도로
  const rn = u16(P.r_n), ty = u16(P.r_ty), rk = u16(P.r_k), rw = u16(P.r_w), ow = u16(P.r_ow), nm = u16(P.r_nm), x = cum(P.r_x), z = cum(P.r_z), y = sg(cum(P.r_y)), roads = []; const deg = new Map();
  for (let i = 0, o = 0; i < rn.length; i++) { const p = new Float32Array(rn[i] * 3); for (let j = 0; j < rn[i]; j++, o++) { p[j * 3] = x[o] / 2 + X0; p[j * 3 + 1] = y[o] / 20; p[j * 3 + 2] = z[o] / 2 + Z0; }
    roads.push({ i, ty: ty[i], k: rk[i], w: rw[i] / 10, ow: ow[i], nm: M.names[nm[i]], p, n: rn[i] }); }
  const key = (p, j) => Math.round(p[j * 3] * 2) * 65536 + Math.round(p[j * 3 + 2] * 2);
  for (const r of roads) for (let j = 0; j < r.n; j++) { const k = key(r.p, j), a = deg.get(k), e = j && j < r.n - 1 ? 2 : 1; if (a) { a.push(r.i, j, e); } else deg.set(k, [r.i, j, e]); }
  Object.assign(W, { roads, nodes: deg, key });
  // 건물
  const bt = cum(P.b_t), bh = u16(P.b_h), bx = cum(P.b_x), bz = cum(P.b_z), nb = bt.length, un = (v, e) => v + 65536 * Math.round((e - v) / 65536), off = new Uint32Array(nb + 1); for (let i = 0; i < nb; i++) off[i + 1] = off[i] + P.b_n[i];
  const X = new Float32Array(bx.length), Z = new Float32Array(bx.length); for (let b = 0; b < nb; b++) { const ex = (bt[b] % 65 + .5) * 1600, ez = ((bt[b] / 65 | 0) + .5) * 1600; for (let i = off[b]; i < off[b + 1]; i++) { X[i] = un(bx[i], ex) / 4 + X0; Z[i] = un(bz[i], ez) / 4 + Z0; } }
  // 바다 위 교각처럼 지도에 건물로 올라온 구조물은 뺀다
  W.B = { n: nb, k: P.b_k, h: bh, off, X, Z }; W.bc = Array.from({ length: W.GX * W.GZ }, () => []);
  for (let i = 0; i < nb; i++) { if (H[Math.round((Z[off[i]] - Z0) / C) * NX + Math.round((X[off[i]] - X0) / C)] < -1.5 || GW.some(g => Math.hypot(X[off[i]] - g[0], Z[off[i]] - g[1]) < 60)) { bh[i] = 0; continue; } const t = bt[i], cx = t % 65 >> 1, cz = (t / 65 | 0) >> 1; W.bc[cz * W.GX + cx].push(i); } for (const l of W.bc) l.sort((a, b) => bh[b] - bh[a]);
  return W;
}
const at = (i, j) => W.H[clamp(j, 0, W.NZ - 1) * W.NX + clamp(i, 0, W.NX - 1)];
// 지형 높이. 화면의 삼각형과 똑같이 나눠 계산한다
export function H(x, z) { const a = (x - W.X0) / W.C, b = (z - W.Z0) / W.C, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, p = at(i, j), q = at(i + 1, j), r = at(i, j + 1), s = at(i + 1, j + 1); return u + v < 1 ? p + (q - p) * u + (r - p) * v : s + (r - s) * (1 - u) + (q - s) * (1 - v); }
export const cover = (x, z) => W.CV[clamp(Math.round((z - W.Z0) / W.C), 0, W.NZ - 1) * W.NX + clamp(Math.round((x - W.X0) / W.C), 0, W.NX - 1)];
// 도로 조각을 100 m 칸에 나눠 담아 가까운 길을 빨리 찾는다
export function hashRoads() {
  const S = W.seg = new Map(), add = (k, v) => { const a = S.get(k); a ? a.push(v) : S.set(k, [v]); };
  for (const r of W.roads) for (let j = 0; j < r.n - 1; j++) { const p = r.p, a = p[j * 3], b = p[j * 3 + 2], c = p[j * 3 + 3], d = p[j * 3 + 5], m = r.w / 2 + 2, i0 = Math.floor((Math.min(a, c) - m) / 100), i1 = Math.floor((Math.max(a, c) + m) / 100), k0 = Math.floor((Math.min(b, d) - m) / 100), k1 = Math.floor((Math.max(b, d) + m) / 100);
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) add(i * 4096 + k, r.i * 1024 + j); }
}
const hit = { d: 0, t: 0, y: 0, r: null, j: 0 };
function toSeg(r, j, x, z) { const p = r.p, o = j * 3, ax = p[o], az = p[o + 2], dx = p[o + 3] - ax, dz = p[o + 5] - az, l = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1); hit.t = t; hit.d = Math.hypot(x - ax - dx * t, z - az - dz * t); hit.y = p[o + 1] + (p[o + 4] - p[o + 1]) * t; return hit.d; }
// 다리·터널 바닥까지 살펴 지금 높이에서 딛고 설 바닥을 찾는다
export const sup = { y: 0, deck: 0, road: null, j: 0, tunnel: false };
// 그 자리가 (램프와 다리를 포함해) 어느 길 위인지
export function onRoad(x, y, z, m) { const L = W.seg.get(Math.floor(x / 100) * 4096 + Math.floor(z / 100)); if (L) for (const v of L) { const r = W.roads[Math.floor(v / 1024)]; if (r.ty === 2) continue; if (toSeg(r, v % 1024, x, z) < r.w / 2 + m && (!r.ty || hit.y > y - 5 && hit.y < y + 11)) return true; } return false; }
export function ground(x, z, y) {
  const g = H(x, z); sup.y = g; sup.deck = 0; sup.road = null; sup.tunnel = false; let best = -1e9, ty = -1e9, tun = null, brg = null, tj = 0, bj = 0, bd = 1e9; const L = W.seg.get(Math.floor(x / 100) * 4096 + Math.floor(z / 100)); if (!L) return g;
  for (const v of L) { const r = W.roads[Math.floor(v / 1024)], j = v % 1024, d = toSeg(r, j, x, z); if (d > r.w / 2 + 1.2) continue;
    if (!r.ty) { if (d - r.w / 2 < bd) { bd = d - r.w / 2; if (!sup.deck) { sup.road = r; sup.j = j; } } continue; }
    if (hit.y > y + (r.ty === 2 && y < g - 5 ? 9 : 1.8)) continue; if (r.ty === 2) { if (y - hit.y < 3.2 && g > hit.y - 2 && Math.abs(y - .5 - hit.y) < Math.abs(y - .5 - ty)) { ty = hit.y; tun = r; tj = j; } } else if (hit.y > g - .3 && hit.y > best) { best = hit.y; brg = r; bj = j; } }
  if (tun && (!brg || Math.abs(y - .5 - ty) < Math.abs(y - .5 - best))) { sup.y = ty; sup.deck = 2; sup.road = tun; sup.j = tj; sup.tunnel = g > ty + 3; } else if (brg) { sup.y = best; sup.deck = 1; sup.road = brg; sup.j = bj; } return sup.y;
}
// 가장 가까운 길
export function nearRoad(x, z, R = 400, ok = r => r.k <= 4 && r.ty !== 2) { let b = null, bd = 1e9; const n = Math.ceil(R / 100), cx = Math.floor(x / 100), cz = Math.floor(z / 100);
  for (let q = 0; q <= n; q++) { for (let k = cz - q; k <= cz + q; k++) for (let i = cx - q; i <= cx + q; i++) { if (Math.max(Math.abs(i - cx), Math.abs(k - cz)) !== q) continue; const L = W.seg.get(i * 4096 + k); if (L) for (const v of L) { const r = W.roads[Math.floor(v / 1024)]; if (!ok(r)) continue; const j = v % 1024, d = toSeg(r, j, x, z); if (d < bd) { bd = d; b = { r, j, t: hit.t, d, y: hit.y }; } } } if (b && bd < q * 100) break; }
  if (b) { const p = b.r.p, o = b.j * 3; b.x = lerp(p[o], p[o + 3], b.t); b.z = lerp(p[o + 2], p[o + 5], b.t); b.a = Math.atan2(p[o + 3] - p[o], p[o + 5] - p[o + 2]); if (!b.r.ty) b.y = H(b.x, b.z); } return b; }
// 건물 부딪힘: 100 m 칸별 목록
export function hashBld() { const S = W.bh = new Map(), B = W.B; B.box = new Float32Array(B.n * 4); B.y = new Float32Array(B.n);
  for (let i = 0; i < B.n; i++) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9, y = 1e9; for (let o = B.off[i]; o < B.off[i + 1]; o++) { const x = B.X[o], z = B.Z[o]; a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); y = Math.min(y, H(x, z)); } B.box.set([a, b, c, d], i * 4); B.y[i] = y; if (!B.h[i]) continue;
    for (let k = Math.floor((b - 3) / 100); k <= Math.floor((d + 3) / 100); k++) for (let q = Math.floor((a - 3) / 100); q <= Math.floor((c + 3) / 100); q++) { const e = q * 4096 + k, l = S.get(e); l ? l.push(i) : S.set(e, [i]); } } }
export const solids = [];  // 명소 구조물: {x,z,r,y0,y1}
// 원(반지름 r)이 건물과 겹치면 밀어낼 방향을 돌려준다
export function collide(x, z, y, r) { const B = W.B; let nx = 0, nz = 0, dep = 0; const L = W.bh.get(Math.floor(x / 100) * 4096 + Math.floor(z / 100));
  if (L) for (const i of L) { const o = i * 4; if (x < B.box[o] - r || x > B.box[o + 2] + r || z < B.box[o + 1] - r || z > B.box[o + 3] + r || y > B.y[i] + B.h[i] / 10 + r * .3 || y < B.y[i] - 6 || B.k[i] === 6) continue;
    let ins = false, bd = 1e9, bx = 0, bz = 0; const s = B.off[i], e = B.off[i + 1]; for (let a = s, b = e - 1; a < e; b = a++) { const x1 = B.X[a], z1 = B.Z[a], x2 = B.X[b], z2 = B.Z[b]; if (z1 > z !== z2 > z && x < (x2 - x1) * (z - z1) / (z2 - z1) + x1) ins = !ins; const dx = x2 - x1, dz = z2 - z1, t = clamp(((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = x1 + dx * t, pz = z1 + dz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; bx = px; bz = pz; } }
    if (!ins && bd > r) continue; const l = bd || 1, s2 = ins ? -1 : 1, q = ins ? r + bd : r - bd; if (q > dep) { dep = q; nx = (x - bx) / l * s2; nz = (z - bz) / l * s2; } }
  for (const s of solids) { if (y < s.y0 || y > s.y1) continue; const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1, q = r + s.r - d; if (q > dep) { dep = q; nx = dx / d; nz = dz / d; } }
  return dep > 0 ? { nx, nz, dep } : null; }
export const roofAt = (x, z) => { const L = W.bh.get(Math.floor(x / 100) * 4096 + Math.floor(z / 100)), B = W.B; let y = -1e9; if (L) for (const i of L) { const o = i * 4; if (x < B.box[o] || x > B.box[o + 2] || z < B.box[o + 1] || z > B.box[o + 3]) continue; let ins = false; for (let a = B.off[i], e = B.off[i + 1], b = e - 1; a < e; b = a++) if (B.Z[a] > z !== B.Z[b] > z && x < (B.X[b] - B.X[a]) * (z - B.Z[a]) / (B.Z[b] - B.Z[a]) + B.X[a]) ins = !ins; if (ins) y = Math.max(y, B.y[i] + B.h[i] / 10); } return y; };
// 가까운 물(깊이 dep 이상) 찾기
export function nearWater(x, z, R = 160, dep = -1.6) { for (let r = 0; r <= R; r += 8) { const n = r ? Math.ceil(r / 3) + 6 : 1; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (H(px, pz) < dep && H(px + 9, pz) < dep * .6 && H(px - 9, pz) < dep * .6 && H(px, pz + 9) < dep * .6 && H(px, pz - 9) < dep * .6) return [px, pz, r]; } } return null; }
