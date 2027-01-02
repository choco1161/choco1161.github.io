// 걸음: 디딘 발은 땅의 한 점에 박혀 있고 몸이 그 위로 지나간다. 관절 각도는 발 위치에서 거꾸로 구한다
import { E, clamp, lerp, damp } from './gl.js';
import { hAt } from './world.js';
const sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2, fr = x => x - Math.floor(x), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, wrap = a => ((a + PI) % TAU + TAU) % TAU - PI;
const mix3 = (a, g) => g < 1 ? lerp(a[0], a[1], g) : lerp(a[1], a[2], g - 1);
// 발 딛는 때(한 걸음 주기 가운데). 순서: 왼앞, 오른앞, 왼뒤, 오른뒤
const W = f => [f, f + .5, 0, .5], TR = [.5, 1, 0, .5], ROT = [.74, 1.48, 0, .25], TRA = [.48, 1.74, 0, .25];
const avg = (a, b) => a.map((x, i) => (x + b[i]) / 2);
// o 걷기·속보·질주 순서, d 땅에 닿아 있는 비율, m 한 발이 딛고 지나가는 최대 거리(다리 길이 배), fl/bl 앞발·뒷발 들기, ff/bf 발목 접기,
// g 어깨·엉덩이 미끄러짐, sp 등 굽힘, sw 좌우 흔들림, nod 고개 끄덕임, bo 튐, top 가장 빠른 걸음(1 속보, 2 질주), sh 어깨뼈 오르내림
const base = { o: [W(.22), TR, TRA], d: [.65, .44, .26], m: [.86, .90, 1.10], fl: [.13, .22, .36], bl: [.09, .15, .26], ff: [1.0, 1.35, 1.7], bf: [.42, .60, .85], g: [.20, .22, .28], gb: [.06, .08, .18], sp: 0, sw: .012, nod: .035, bo: [0, .022, .045], top: 2, sh: .008, tr: [.45, 2.6], st: 1 };
const mk = o => ({ ...base, ...o });
const cat = mk({ o: [W(.23), TR, ROT], fl: [.085, .16, .30], bl: [.065, .12, .24], ff: [.75, 1.1, 1.5], m: [.92, .95, 1.25], g: [.30, .30, .42], gb: [.12, .14, .30], sp: .07, sh: .030, nod: .025, sw: .016 });
export const GAIT = {
  hoof: base, cat, small: mk({ o: [W(.22), TR, ROT], ff: [.9, 1.1, 1.3], fl: [.12, .22, .36], sp: .03, m: [.86, .9, 1.2] }), cheetah: { ...cat, sp: .13, m: [.92, .95, 1.45] }, dog: { ...cat, sh: .012, sp: .06 },
  heavy: mk({ fl: [.09, .15, .24], bl: [.065, .11, .18], ff: [.6, .8, 1.0], bf: [.28, .4, .55], sw: .02, d: [.67, .47, .34], m: [.8, .82, .95], bo: [0, .018, .035] }),
  // 기린: 속보 없이 걷기에서 바로 질주로, 같은 쪽 앞뒤 발이 가깝게 이어진다
  giraffe: mk({ o: [W(.15), avg(W(.15), ROT), ROT], d: [.66, .5, .36], fl: [.10, .18, .25], bl: [.07, .12, .2], ff: [.7, .8, .95], nod: .05, m: [.84, .9, 1.05], sw: .012, bo: [0, .015, .04], skip: 1 }),
  // 코끼리: 빨라져도 걷는 발 순서 그대로, 네 발이 한꺼번에 뜨지 않는다
  elephant: mk({ o: [W(.22), W(.25), W(.25)], d: [.70, .57, .52], fl: [.045, .065, .08], bl: [.035, .05, .06], ff: [.35, .4, .45], bf: [.18, .2, .2], sw: .024, nod: .022, m: [.56, .60, .64], st: .86, toe: .28, bo: [0, 0, 0], g: [.24, .28, .3] }),
  // 하마: 천천히 걸을 때도 대각선 두 발이 함께 나간다
  hippo: mk({ o: [[.47, .97, 0, .5], TR, TR], d: [.62, .46, .42], fl: [.10, .16, .2], bl: [.07, .11, .14], ff: [.6, .8, .9], bf: [.25, .35, .4], sw: .018, m: [.8, .85, .95], bo: [0, .02, .03] }),
  croc: mk({ o: [W(.40), TR, TR], d: [.70, .55, .5], fl: [.22, .25, .25], bl: [.2, .22, .22], ff: [.1, .1, .1], bf: [.1, .1, .1], m: [.95, 1.0, 1.05], toe: .1, g: [.1, .1, .1], sw: 0, nod: 0, bo: [0, 0, 0], und: .075, sh: 0, st: 1.25 }),
  ostrich: mk({ d: [.60, .38, .30], bl: [.16, .26, .34], bf: [.8, 1.1, 1.35], m: [.8, .9, 1.05], nod: .05, sw: .02, bo: [0, .025, .035], gb: [.1, .1, .12] }),
  bird: mk({ d: [.62, .45, .4], bl: [.22, .26, .3], bf: [1.0, 1.1, 1.2], m: [.75, .9, 1], nod: .10, sw: .03, gb: [.05, .05, .05] }),
  man: mk({ d: [.61, .36, .32], bl: [.09, .20, .28], bf: [.35, .55, .6], m: [.80, .85, .95], sw: .012, nod: 0, bo: [0, .03, .04], gb: [.06, .06, .06], heel: .28, toe: .75 })
};
// 쉬는 자세에서 뼈 길이와 각도를 재 둔다
export function limbs(j, bi, kind) {
  const H = j.ht, leg = (J, T) => { const [A, B, C] = J, v = (p, q) => [q[1] - p[1], q[0] - p[0]], a = v(A, B), b = v(B, C), c = v(C, T), x = v(A, C); return { A, B, C, T, l1: Math.hypot(...a), l2: Math.hypot(...b), p1: Math.atan2(a[1], a[0]), p2: Math.atan2(b[1], b[0]), c, s: x[0] * a[1] - x[1] * a[0] > 0 || Math.abs(x[0] * a[1] - x[1] * a[0]) < 1e-5 ? 1 : -1 }; };
  const F = bi ? null : leg(j.uF, j.T?.[0] || [0, j.uF[2][1] + H * .035]), B = leg(j.uB, j.T?.[1] || [0, j.uB[2][1] + H * .080]); if (j.fB) zig(B, j.fB); for (const L of [F, B]) if (L) { const r = Math.hypot(L.C[0] - L.A[0], L.C[1] - L.A[1]); L.rc = L.zg ? L.Dr : kind === 'croc' ? r : (L.l1 + L.l2) * .992; L.rx = L.zg ? L.Dm * .992 : (L.l1 + L.l2) * .999; }
  return { F, B, G: GAIT[kind], bi, h: bi ? B.A[0] : (F.A[0] + B.A[0]) / 2, H };
}
// 뒷다리: 무릎과 뒤꿈치는 힘줄로 이어져 함께 접히고 함께 펴진다. 접힌 정도 하나로 세 뼈의 각도가 정해진다
const Zs = [1, -1, .92], Z0 = -.42, Zn = 72, Zd = .025;
function zig(L, fB) { const c = [fB[0] - L.C[0], fB[1] - L.C[1]]; L.zg = 1; L.l3 = Math.hypot(...c); L.p3 = Math.atan2(c[0], c[1]); L.c = [L.T[1] - fB[1], L.T[0] - fB[0]]; L.F = fB; L.D = []; let m = 0; for (let i = 0; i < Zn; i++) { const f = Z0 + i * Zd, y = sin(L.p1 + f * Zs[0]) * L.l1 + sin(L.p2 + f * Zs[1]) * L.l2 + sin(L.p3 + f * Zs[2]) * L.l3, z = cos(L.p1 + f * Zs[0]) * L.l1 + cos(L.p2 + f * Zs[1]) * L.l2 + cos(L.p3 + f * Zs[2]) * L.l3; L.D.push([Math.hypot(y, z), Math.atan2(y, z)]); if (L.D[i][0] > L.D[m][0]) m = i; } L.m = m; L.Dm = L.D[m][0]; L.Dr = Math.hypot(fB[0] - L.A[0], fB[1] - L.A[1]); }
function zik(L, y, z, o) { const d = Math.hypot(y, z), D = L.D; let i = L.m; while (i < Zn - 2 && D[i + 1][0] > d) i++; const t = clamp((D[i][0] - d) / Math.max(1e-6, D[i][0] - D[i + 1][0])), f = Z0 + (i + t) * Zd, r = wrap(Math.atan2(y, z) - lerp(D[i][1], D[i][1] + wrap(D[i + 1][1] - D[i][1]), t)); o[0] = f * Zs[0] + r; o[1] = f * Zs[1] + r; o[2] = f * Zs[2] + r; }
const N = 512, tex = E.tG.value, D = tex.image.data;
// 속도에 맞는 걸음걸이와 보폭. 동물의 크기가 달라도 v²/(g·다리길이)가 같으면 비슷하게 움직인다
export function pace(a, S, dt) {
  const R = S.R, G = R.G, h = R.h * S.sc * a.s, tv = Math.abs(a.yv || 0) * a.L * .55, v = Math.max(a.sp, tv), F = v * v / (9.8 * h), t = a.gt || 0; a.gt = t < 1 ? (F > G.tr[0] * 1.15 ? 1 : 0) : t < 2 ? (F > G.tr[1] * 1.1 ? 2 : F < G.tr[0] * .8 ? 0 : 1) : F < G.tr[1] * .75 ? 1 : 2; if (G.skip && a.gt === 1) a.gt = t === 2 && F > .4 ? 2 : F > .75 ? 2 : 0; a.gt = Math.min(a.gt, R.bi ? 1 : G.top);
  const e = a.gt - a.run; a.run += clamp(e, -dt * 2.6, dt * 2.6); a.mv = v > .06; const st = h * G.st * Math.max(.32, 2.4 * Math.pow(F, .34)) * (.96 + a.a * .08); a.st = a.st ? damp(a.st, st, 7, dt) : st; a.amp = damp(a.amp, clamp(v / (.35 * Math.sqrt(9.8 * h) * .5)), 6, dt); a.vv = v; if (a.mv) a.ph = fr(a.ph + dt * Math.min(v / a.st, 4.2)); a.du = Math.min(mix3(G.d, a.run), mix3(G.m, a.run) * h / a.st); a.pd = (a.pd || 0) + dt;
}
const ik = (L, y, z, o) => { let d = Math.hypot(y, z); const M = L.l1 + L.l2, m = M * .9995; if (d > M * .975) d = M * (1 - .025 * Math.exp(-(d / M - .975) / .025)); const n = Math.abs(L.l1 - L.l2) + .01 * m; const pv = Math.atan2(y, z); d = clamp(d, Math.max(n, m * .28), m); const al = Math.acos(clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1)), up = pv + L.s * al, by = sin(up) * L.l1, bz = cos(up) * L.l1, lo = Math.atan2(sin(pv) * d - by, cos(pv) * d - bz); o[0] = wrap(up - L.p1); o[1] = wrap(lo - L.p2); };
const O = [0, 0, 0], Q = [0, 1, 2, 3].map(() => ({ z: 0, x: 0, y: 0, r: 0, st: 1, cy: 0, cz: 0, g: 0 }));
export function pose(a, S, row) {
  if (row >= N) row = 0; const R = S.R, G = R.G, k = S.sc * a.s, dt = Math.min(a.pd || 0, .2), run = a.run, u0 = row * 36, gl = mix3(G.g, run), gb = mix3(G.gb, run), lie = a.lie, H = R.H, h = R.h, sy = sin(a.yaw), cy = cos(a.yaw), tp = Math.tan(a.pt || 0), du = a.du || .6, st = (a.st || h) / k, of = i => mix3([G.o[0][i], G.o[1][i], G.o[2][i]], run) * (1) , mir = a.a > .5; a.pd = 0; const Ts = a.mv ? du * a.st / Math.max(a.vv, .05) : .4, hw = G === GAIT.croc ? 0 : 1;
  if (!a.ft) a.ft = [0, 1, 2, 3].map(() => ({ x: 0, z: 0, sw: 0, u: 0, lx: 0, lz: 0, ini: 0 }));
  const lim = Math.max(.45, mix3(G.m, run) * .72) * h, i0 = R.bi ? 2 : 0; let busy = 0; for (let i = i0; i < 4; i++) if (a.ft[i].sw) busy++;
  for (let i = i0; i < 4; i++) { const f = a.ft[i], q = Q[i], L = i < 2 ? R.F : R.B, j = mir ? i ^ 1 : i, t = fr(a.ph - of(j)), hz = L.A[1]; // 발 하나씩
    const toW = (x, z) => { f.x = a.p.x + (sy * z + cy * x) * k; f.z = a.p.z + (cy * z - sy * x) * k; }; const loc = () => { const dx = (f.x - a.p.x) / k, dz = (f.z - a.p.z) / k; q.z = dx * sy + dz * cy; q.x = dx * cy - dz * sy; };
    if (!f.ini || lie > .3) { toW(0, a.mv ? st * du * (.5 - Math.min(t / du, 1)) : 0); f.ini = 1; f.sw = 0; } loc(); if (!f.sw && (Math.abs(q.z) > lim * 1.7 || Math.abs(q.x) > h * .5)) { const z = a.mv ? st * du * (.5 - Math.min(t / du, 1)) : 0; toW(0, z); f.sw = 0; loc(); }
    const far = Math.abs(q.z) > lim || Math.abs(q.x) > h * .24, tz = a.mv ? st * du * .5 * (a.sp / Math.max(a.vv, .05)) : 0, tx = a.mv ? clamp((a.yv || 0) * Ts * .5 * hz, -h * .2, h * .2) : 0;
    if (!f.sw) { if (a.mv ? t >= du || far : !busy && Math.hypot(q.z, q.x) > h * .07) { f.sw = 1; f.u = 0; f.lx = q.x; f.lz = q.z; f.fr = a.mv && t < du ? 1 : 0; busy++; } }
    if (f.sw) { if (a.mv && !f.fr) { const u = t >= du ? (t - du) / (1 - du) : 1; f.u = Math.min(Math.max(f.u, u), f.u + dt / Math.max(.06, (1 - du) * a.st / Math.max(a.vv, .05) * .6)); } else f.u += dt / (.34 * Math.sqrt(Math.max(.5, h * k))); if (f.u >= 1) { toW(tx, tz); f.sw = 0; loc(); } }
    q.st = 1; q.y = 0; const sa = clamp(q.z / h, -.6, .6), pS = 0, tq = a.mv ? clamp(t / du) : .5, tof = a.mv ? sm((tq - .68) / .32) * a.amp : 0, toe = G.toe || (i < 2 ? .55 : .60), hs = (G.heel || 0) * a.amp; q.r = pS - tof * toe + hs * (1 - sm(tq / .22)) * (a.mv ? 1 : 0); q.lift = 0;
    if (f.sw) { const u = f.u, s = sm(u), v = -clamp((1 - du) / du * Math.abs(tz * 2), 0, st * .16) * (a.mv ? 1 : 0); q.z = lerp(f.lz, tz, s) + v * (u * u * u - 2 * u * u + u) + v * (u * u * u - u * u); q.x = lerp(f.lx, tx, s); const am = a.mv ? .35 + .65 * a.amp : .4, b = sin(PI * Math.pow(u, .72)), l = mix3(i < 2 ? G.fl : G.bl, run) * h * am; q.y = l * b; q.lift = b; q.st = 0; const r0 = -toe * a.amp * (a.mv ? 1 : 0), r1 = hs; q.r = lerp(r0, r1, sm(u * 1.15)) - mix3(i < 2 ? G.ff : G.bf, run) * am * sin(PI * Math.pow(Math.min(1, u * 1.04), .62)); }
    // 울퉁불퉁한 땅에 발 높이 맞추기
    if (a.d < 70 && hw) { const wx = a.p.x + (sy * (q.z + hz) + cy * q.x) * k, wz = a.p.z + (cy * (q.z + hz) - sy * q.x) * k, g = hAt(wx, wz); const e = (g - a.p.y) / k - (q.z + hz) * tp; q.y += a.b.wet && g < a.p.y - .15 ? 0 : clamp(e, -.10 * h, .10 * h); }
    const c = cos(q.r), s = sin(q.r), Z = L.c[0] * c - L.c[1] * s, Y = L.c[1] * c + L.c[0] * s; q.cz = L.T[1] + q.z - Z; q.cy = L.T[0] + q.y - Y; q.g = q.z * (i < 2 ? gl : gb); }
  // 몸 높이: 디딘 다리가 닿을 만큼만 내려간다. 다리가 곧게 서는 순간 몸이 가장 높다
  const am = a.amp, w1 = 1 - clamp(run), w2 = clamp(run) * (1 - clamp(run - 1)), w3 = clamp(run - 1), ph = a.ph * TAU, b = mix3(G.bo, run) * h * am, oF = of(0) + (fr(of(1) - of(0) + .5) - .5) / 2, oB = (of(2) + of(3)) / 2, spr = (o, o1) => -w2 * cos(2 * ph - 2 * TAU * (o1 + du / 2)) - w3 * cos(ph - TAU * (o + du / 2)); const spf = G.sp * w3 * am * R.H * cos(ph - TAU * .93); // 등: 뒷발이 앞으로 모일 때 굽는다
  // 디딘 다리마다 '이 다리가 곧게 버티려면 어깨·엉덩이가 얼마나 높아야 하는가'를 구해, 몸은 그 평균 높이로 가고 나머지는 어깨·엉덩이가 저마다 오르내려 맞춘다
  let nf = 0, wf = 0, nb = 0, wb = 0; for (let i = i0; i < 4; i++) { const q = Q[i], L = i < 2 ? R.F : R.B; q.w = 0; if (!q.st) continue; const tq = a.mv ? clamp(fr(a.ph - of(mir ? i ^ 1 : i)) / du) : .5, dz = q.cz - (L.A[1] + q.g + (i > 1 ? spf : 0)), rc = Math.min(L.rx, L.rc * (1 - .03 * Math.min(run, 1)) * (L.zg ? 1 + .30 * (dz / h) ** 2 : 1)); q.n = q.cy + Math.sqrt(Math.max(.2 * rc * rc, rc * rc - dz * dz)) - L.A[0]; q.w = .04 + sm(tq / .3) * sm((1 - tq) / .3); if (i < 2) { nf += q.n * q.w; wf += q.w; } else { nb += q.n * q.w; wb += q.w; } }
  const y0 = -.02 * h, bf = b * spr(oF, of(0)) * .5, bb = b * spr(oB, of(2)) * .5; let yf = lerp(y0, wf ? nf / wf : 0, wf / (wf + .12)) + bf, yb = lerp(y0, wb ? nb / wb : 0, wb / (wb + .12)) + bb; if (R.bi) yf = yb; const lo = -.13 * h; yf = clamp(yf, lo, .05 * h); yb = clamp(yb, lo, .05 * h); const rt = 18 + 6 * run; a.yf = dt ? damp(a.yf || 0, yf, rt, dt) : a.yf || 0; a.yb = dt ? damp(a.yb || 0, yb, rt, dt) : a.yb || 0;
  for (let i = 0; i < 4; i++) { const q = Q[i], L = i < 2 ? R.F : R.B, o = u0 + i * 4; if (i < i0) { D[o] = D[o + 1] = D[o + 2] = D[o + 3] = D[u0 + 16 + i] = D[u0 + 28 + i] = 0; continue; } const f = a.ft[i], g = q.g, yy = i < 2 ? a.yf : a.yb; const dn = q.st ? clamp(q.n - yy, -.10 * h, .045 * h) : 0; f.dy = dt ? damp(f.dy || 0, dn, q.st ? 22 : 9, dt) : f.dy || 0; const ay = L.A[0] + yy + f.dy, az = L.A[1] + g + (i > 1 ? spf : 0); let a1, a2, a3, a4 = 0; if (L.zg) { zik(L, q.cy - ay, q.cz - az, O); a1 = O[0]; a2 = O[1] - O[0]; a3 = O[2] - O[1]; a4 = q.r - O[2]; } else { ik(L, q.cy - ay, q.cz - az, O); a1 = O[0]; a2 = O[1] - O[0]; a3 = q.r - O[1]; } let rl = q.x / L.A[0]; if (lie > .001) { const l = sm(lie), f = i < 2; a1 = lerp(a1, f ? 1.36 : 1.25, l); a2 = lerp(a2, f ? S.fold : -.35, l); a3 = lerp(a3, f ? 0 : .75, l); a4 *= 1 - l; rl *= 1 - l; } const mx = (18 + 18 * run) * (1 + .5 / Math.max(.5, h * k)) * dt; if (f.j && dt > 0 && dt < .1) { a1 = f.j[0] + clamp(a1 - f.j[0], -mx, mx); a2 = f.j[1] + clamp(a2 - f.j[1], -mx * 1.6, mx * 1.6); a3 = f.j[2] + clamp(a3 - f.j[2], -mx * 1.6, mx * 1.6); rl = f.j[3] + clamp(rl - f.j[3], -mx * .3, mx * .3); a4 = f.j[4] + clamp(a4 - f.j[4], -mx * 1.6, mx * 1.6); } f.j = [a1, a2, a3, rl, a4]; D[o] = a1; D[o + 1] = a2; D[o + 2] = a3; D[o + 3] = rl; D[u0 + 16 + i] = g * (1 - lie); D[u0 + 28 + i] = f.dy * (1 - lie); if (i > 1) D[u0 + 30 + i] = a4; }
  const sg = mir ? -1 : 1, up = 1 - lie; D[u0 + 20] = a.yf * up; D[u0 + 21] = a.yb * up; D[u0 + 22] = spf * up; D[u0 + 23] = Math.max(0, spf) * 1.1 * up;
  D[u0 + 24] = sg * G.sw * H * am * (w1 + w2 * .3) * sin(ph - TAU * (du / 2 - .25)) * up; D[u0 + 25] = G.nod * am * (w1 * cos(2 * ph - TAU * 2 * (of(0) + du * .1)) + w2 * .3 * cos(2 * ph) + w3 * 1.5 * cos(ph - TAU * (oF + .1))) * up; D[u0 + 26] = sg * G.sh * H * am * w1 * cos(ph - TAU * (of(0) + du / 2)) * up; D[u0 + 27] = (G.und || 0) * am * up;
}
export const flush = () => { tex.needsUpdate = true; };
