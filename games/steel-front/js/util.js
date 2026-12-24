// 공용 수학, 노이즈, 지오메트리 도우미
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);

export function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// period > 0 이면 이음매 없이 반복되는 값 노이즈
export function noise(x, y, s = 0, period = 0) {
  let x0 = Math.floor(x), y0 = Math.floor(y); const fx = x - x0, fy = y - y0;
  let x1 = x0 + 1, y1 = y0 + 1;
  if (period) { x0 = (x0 % period + period) % period; x1 = (x1 % period + period) % period; y0 = (y0 % period + period) % period; y1 = (y1 % period + period) % period; }
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return lerp(lerp(hash(x0, y0, s), hash(x1, y0, s), u), lerp(hash(x0, y1, s), hash(x1, y1, s), u), v);
}
export function fbm(x, y, oct = 5, s = 0, period = 0) {
  let a = .5, r = 0, n = 0;
  for (let i = 0; i < oct; i++) { r += a * noise(x, y, s + i, period); n += a; a *= .5; x *= 2; y *= 2; period *= 2; }
  return r / n;
}

// ---- 지오메트리 ----
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// 삼각형 목록 -> 면마다 평평한 법선. 중심에서 바깥을 보도록 방향을 맞춘다(볼록 입체용)
export function solid(tris) {
  const c = V(0, 0, 0); let n = 0; for (const t of tris) for (const p of t) { c.add(p); n++; } c.divideScalar(n);
  const pos = [], ab = V(), ac = V(), m = V();
  for (let [a, b, d] of tris) {
    ab.subVectors(b, a); ac.subVectors(d, a); ab.cross(ac); if (ab.lengthSq() < 1e-10) continue;
    m.copy(a).add(b).add(d).divideScalar(3).sub(c); if (ab.dot(m) < 0) [b, d] = [d, b];
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
export function loft(bot, top, y0, y1) {
  const n = bot.length, T = [], Y = (p, y) => V(p[0], p[2] ?? y, p[1]);
  const B = bot.map(p => Y(p, y0)), U = top.map(p => Y(p, y1));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push([B[i], B[j], U[j]], [B[i], U[j], U[i]]); }
  for (let i = 1; i < n - 1; i++) T.push([B[0], B[i], B[i + 1]], [U[0], U[i], U[i + 1]]);
  return solid(T);
}
// 오른쪽 절반 점들을 좌우 대칭 다각형으로
export const sym = h => [...h, ...h.slice().reverse().map(p => [-p[0], ...p.slice(1)])];
// 옆모습 [z,y] 을 x 방향으로 밀어낸 입체
export function extrudeX(prof, x0, x1) {
  const A = prof.map(p => V(x0, p[1], p[0])), B = prof.map(p => V(x1, p[1], p[0])), T = [], n = prof.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push([A[i], A[j], B[j]], [A[i], B[j], B[i]]); }
  for (let i = 1; i < n - 1; i++) T.push([A[0], A[i], A[i + 1]], [B[0], B[i], B[i + 1]]);
  return solid(T);
}
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = V(1, 1, 1);
export function place(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  _m.compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s); return g.applyMatrix4(_m);
}
export const box = (w, h, d, x, y, z, rx, ry, rz) => place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
export function cyl(r1, r2, h, x, y, z, axis = 'y', seg = 16, open = false) {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg, 1, open);
  if (axis === 'z') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateZ(Math.PI / 2);
  return g.translate(x, y, z);
}
export function boxUV(g, s = .25) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * s; uv[i * 2 + 1] = v * s;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export function merge(list, uvScale = .25) {
  const g = mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k); if (uvScale) q.deleteAttribute('uv'); return q; }));
  return uvScale ? boxUV(g, uvScale) : g;
}
// 회전한 상자(OBB)와 선분의 교차. 지역 좌표에서 t(0~1)와 면 법선을 준다
export function segBox(o, d, min, max) {
  let t0 = 0, t1 = 1, ax = -1, sg = 0; const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z], A = [min.x, min.y, min.z], B = [max.x, max.y, max.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-9) { if (O[i] < A[i] || O[i] > B[i]) return null; continue; }
    let a = (A[i] - O[i]) / D[i], b = (B[i] - O[i]) / D[i], s = -1; if (a > b) { [a, b] = [b, a]; s = 1; }
    if (a > t0) { t0 = a; ax = i; sg = s; } if (b < t1) t1 = b; if (t0 > t1) return null;
  }
  return { t: t0, ax, sg };
}
