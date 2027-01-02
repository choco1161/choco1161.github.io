// 코스: 길의 뼈대와 땅 높이. 길을 따라 s, 옆으로 u(오른쪽 +)
import { clamp, lerp, smooth, vn, fbm, rng } from './gl.js';
const hyp = Math.hypot;
export const KIND = { r: 0, a: 2, t: 2, f: 2, p: 1, k: 4, h: 4, e: 0 };
export class Course {
  constructor(def) {
    this.def = def; const segs = def.seg; let L = 0; this.sg = segs.map(q => { const o = { k: q[0], s0: L, s1: L + q[1], turn: q[2], g: q[3] * (q[0] === 'e' ? 1 : def.gk || (def.theme === 'ski' ? 1.4 : 1.12)), w: q[4] }; L += q[1]; return o; }); this.L = L; const n = this.n = L + 1, A = () => new Float32Array(n), kp = A(), gr = A(), w = A(); this.kc = new Array(n); for (const q of this.sg) for (let i = q.s0; i <= q.s1; i++) { const t = (i - q.s0) / (q.s1 - q.s0); kp[i] = q.turn * Math.PI / 180 / (q.s1 - q.s0) * Math.PI / 2 * Math.sin(t * Math.PI); gr[i] = q.g; w[i] = q.w; this.kc[i] = q.k; }
    const box = (a, r) => { const o = new Float32Array(n), S = new Float64Array(n + 1); for (let i = 0; i < n; i++) S[i + 1] = S[i] + a[i]; for (let i = 0; i < n; i++) { const p = Math.max(0, i - r), q = Math.min(n, i + r + 1); o[i] = (S[q] - S[p]) / (q - p); } return o; }; this.K = box(kp, 8); this.G = box(box(gr, 7), 5); this.W = box(box(w, 6), 4);
    this.X = new Float64Array(n); this.Z = new Float64Array(n); this.Y = new Float64Array(n); this.TH = new Float64Array(n); let y = def.y0; this.drops = []; const sd = this.seed = def.id.length * 7 + def.y0; const r = rng(sd); for (const q of this.sg) if (q.k === 'f') { const m = Math.max(2, Math.round((q.s1 - q.s0) / 38)); for (let i = 1; i <= m; i++) this.drops.push({ s: Math.round(q.s0 + (q.s1 - q.s0) * i / (m + .25)), h: 2.1 + r() * 1.1 }); } const D = {}; for (const d of this.drops) D[d.s] = d.h;
    const phase = r() * 9; for (let i = 0; i < n; i++) { if (i) { const th = this.TH[i - 1] - (this.K[i - 1] + this.K[i]) / 2; this.TH[i] = th; this.X[i] = this.X[i - 1] + Math.sin(th); this.Z[i] = this.Z[i - 1] + Math.cos(th); } const k = this.kc[i], ro = k === 'e' ? 0 : (k === 'p' ? .9 : k === 'r' ? .45 : 0), nx = i + 1 < n ? 1 : 0; this.Y[i] = y; y -= this.G[i]; if (nx) y += ro * (Math.sin((i + 1) * .052 + phase) - Math.sin(i * .052 + phase)); if (D[i]) y -= D[i]; }
    // 옆 비탈: 산 쪽으로 오르고 바다 쪽으로 내려간다
    const P = { r: [.44, .40, 1], a: [.13, .11, 0], t: [.10, .10, 0], f: [.34, .36, 1], p: [.24, .20, 0], k: [.10, .08, 0], h: [.12, .10, 0], e: [.06, .03, 0] }; const mk = j => { const a = A(); for (let i = 0; i < n; i++) a[i] = P[this.kc[i]][j]; return box(box(a, 14), 10); }; this.SU = mk(0); this.SD = mk(1); this.WL = mk(2); this.up = def.up; this.kick = []; this.floor = def.theme === 'busan' ? 4 : -1e4;
    this.cell = 32; this.hash = new Map(); for (let i = 0; i < n; i += 2) { const k = (Math.floor(this.X[i] / 32) + 500) * 1000 + Math.floor(this.Z[i] / 32) + 500; (this.hash.get(k) || this.hash.set(k, []).get(k)).push(i); }
    this.base = this.Y[n - 1] - 34; const dx = this.X[n - 1] - this.X[0], dz = this.Z[n - 1] - this.Z[0], l = hyp(dx, dz); this.D = [dx / l, dz / l]; this.len = l; this.R = [-dz / l * -def.up * 1, dx / l * -def.up * 1]; // 바다 쪽 옆 방향
  }
  arr(a, s) { s = clamp(s, 0, this.n - 1.001); const i = s | 0, t = s - i; return a[i] + (a[i + 1] - a[i]) * t; }
  k(s) { return this.kc[clamp(Math.round(s), 0, this.n - 1)]; }
  at(s, u = 0) { const th = this.arr(this.TH, s), i = clamp(s, 0, this.n - 1), e = s - i; return [this.arr(this.X, s) - Math.cos(th) * u + Math.sin(th) * e, this.arr(this.Z, s) + Math.sin(th) * u + Math.cos(th) * e, th]; }
  // 가까운 길 위 자리. hint가 있으면 그 둘레만 본다
  near(x, z, hint) { let bi = -1, bd = 1e18; const X = this.X, Z = this.Z; if (hint !== undefined) { const a = Math.max(0, (hint | 0) - 14), b = Math.min(this.n - 1, (hint | 0) + 16); for (let i = a; i <= b; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } } else { const cx = Math.floor(x / 32), cz = Math.floor(z / 32); for (let r = 0; r < 34 && (bi < 0 || (r - 1) * 32 < Math.sqrt(bd)); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const L = this.hash.get((cx + i + 500) * 1000 + cz + j + 500); if (L) for (const q of L) { const d = (X[q] - x) ** 2 + (Z[q] - z) ** 2; if (d < bd) { bd = d; bi = q; } } } if (bi < 0) return { s: 0, u: 1e4, d: 1e4 }; const a = Math.max(0, bi - 2), b = Math.min(this.n - 1, bi + 2); for (let i = a; i <= b; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
    const th = this.TH[bi], dx = x - X[bi], dz = z - Z[bi], f = dx * Math.sin(th) + dz * Math.cos(th), k = this.K[bi]; let u = -dx * Math.cos(th) + dz * Math.sin(th); const s = bi + f / Math.max(.3, 1 - k * u); return { s, u, d: Math.sqrt(bd) }; }
  hw(s) { return this.arr(this.W, s) / 2; }
  // 달리는 면의 높이
  H(s, u) {
    const hw = this.hw(s), a = Math.abs(u), k = this.k(s); let y = this.arr(this.Y, s);
    if (s < 0) y += -s * .02; if (k === 'r' || k === 'e') y += .55 * smooth(hw - .9, hw + .35, a) + (vn(s * .11, u * .30 + 40) - .5) * .13 + (vn(s * .42, u * .7) - .5) * .035;
    else if (k === 'p') y += (vn(s * .035, u * .06 + 9) - .5) * .9 + (vn(s * .16, u * .19) - .5) * .13 + .7 * smooth(hw - 4, hw + 2.5, a);
    else if (k === 'k') y += .8 * smooth(hw - 3.5, hw + 2, a) + (vn(s * .1, u * .15) - .5) * .06;
    else if (k === 'h') { const q = this.sgAt(s), e = smooth(q.s0, q.s0 + 26, s) * smooth(q.s1, q.s1 - 26, s), r = 5.4, x = clamp(a - (hw - r - .2), 0, r * .94); y += (r - Math.sqrt(r * r - x * x)) * e * .98 + clamp(a - (hw - .52), 0, 3) * .1 * e; }
    else if (k === 't') y += .22 * smooth(hw - .8, hw, a) + Math.sin(s * 5.2) * .025; else y += .30 * smooth(hw - .75, hw + .1, a) + (vn(s * .3, u * .5) - .5) * .05;
    for (const q of this.kick) { const x = s - q.s; if (x < 0 || x > q.L) continue; const e = smooth(q.w / 2 + .35, q.w / 2 - .25, Math.abs(u - q.u)); if (e > 0) y += q.h * Math.pow(x / q.L, 1.75) * e; }
    return y;
  }
  sgAt(s) { for (const q of this.sg) if (s <= q.s1) return q; return this.sg[this.sg.length - 1]; }
  // 축대와 비탈. 길 바깥 2.1 m부터
  wallH(s, up) { const m = this.arr(this.WL, s); return m * (up ? 1.7 + 2.3 * vn(s * .021, 7) : 2.0 + 1.1 * vn(s * .027, 3)); }
  outer(s, u) {
    const hw = this.hw(s) + 2.1, a = Math.abs(u) - hw, isUp = Math.sign(u) === this.up; const y0 = this.arr(this.Y, s) + .25, d = Math.max(0, a), ski = this.def.theme === 'ski'; const p = this.at(s, u), n = (fbm(p[0] * .012 + 31, p[1] * .012 + 7, 3) - .5) * Math.min(d, 60) * (ski ? .34 : .16);
    let y; if (isUp) y = y0 + this.wallH(s, true) + d * this.arr(this.SU, s) * (1 - Math.min(d, 260) * .0011); else { y = y0 - this.wallH(s, false) - d * this.arr(this.SD, s); } y += n; if (this.def.macro.coast < 200 && !isUp) y -= smooth(this.def.macro.coast * .42, this.def.macro.coast * .8, d) * 400; const f = this.floor; if (y < f + 6) y = this.def.macro.coast < 200 && y < f - 8 ? -14 : f + 6 * Math.exp((y - f - 6) / 6) - 0; return y;
  }
  // 먼 땅. a: 길 방향, b: 바다 쪽
  macro(x, z) {
    const m = this.def.macro, dx = x - this.X[0], dz = z - this.Z[0], a = dx * this.D[0] + dz * this.D[1], b = dx * this.R[0] + dz * this.R[1];
    if (m.alp) { let v = 0, am = 1, f = .00042, t = 0; for (let i = 0; i < 5; i++) { const q = 1 - Math.abs(vn(x * f + 11 + i * 3, z * f + 5) * 2 - 1); v += am * q * q; t += am; am *= .48; f *= 2.05; } v /= t; const far = smooth(500, 5200, hyp(x - this.X[this.n >> 1], z - this.Z[this.n >> 1])); return this.base - 40 + m.amp * (v * 1.55 - .16) * (.62 + .45 * far); }
    const cn = (fbm(a * .0021 + 3, b * .0021, 3) - .5) * 260, co = m.coast < 200 ? m.coast + 40 : m.coast + cn, ea = this.len + (m.coast < 200 ? 260 : 420) + cn; let y; const land = Math.min(co - b, ea - a); y = land > 0 ? 4 + Math.min(land * .02, 5) : Math.max(-22, land * .3); if (b < 0) { const rz = smooth(0, 520, -b), r = (.45 + .85 * fbm(x * .0019 + 9, z * .0019 + 2, 4)); y = Math.max(y, lerp(y, m.ridge * r, rz * smooth(-300, 500, ea - a + 500))); }
    if (a < 0) { const r = .5 + .8 * fbm(x * .002 + 4, z * .002, 4); y = Math.max(y, lerp(y, this.def.y0 * .82 * r, smooth(0, 460, -a) * smooth(co + 500, co - 100, b))); } for (const [ia, ib, ir, ih] of m.isle || []) { const d = hyp(a - ia, (b - ib) * 1.25) / ir; if (d < 1.15) { const e = smooth(1.12, .15, d), q = .6 + .75 * fbm(x * .003, z * .003, 4); y = Math.max(y, -22 + 30 * smooth(1.12, .94, d) + (ih * q) * e * e); } } return y;
  }
  // 어디서나 쓰는 땅 높이(길 바로 옆 제외)
  ground(x, z, q) {
    q ||= this.near(x, z); const M = this.macro(x, z); if (q.d > 900) return M; let g; const s = clamp(q.s, 0, this.n - 1), hw = this.hw(s) + 2.1; if (Math.abs(q.u) < hw && q.s > -1 && q.s < this.n) return this.arr(this.Y, s) - .8; const loc = this.outer(s, Math.sign(q.u || 1) * Math.max(hw, q.d)); g = loc; if (q.d > 40) { let W = 0, S = 0; for (let i = 0; i < this.n; i += 24) { const d = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2, w = 1 / (d * d); W += w; S += w * this.Y[i]; } const yb = S / W, dy = yb - this.Y[Math.round(s)]; g = Math.max(this.floor === 4 && loc > 0 ? 4 : -1e4, loc + dy * smooth(40, 130, q.d)); }
    if (this.floor === 4 && g < 0 && M > 0) M; return lerp(g, M, smooth(this.def.theme === 'ski' ? 160 : 190, this.def.theme === 'ski' ? 760 : 620, q.d));
  }
}
