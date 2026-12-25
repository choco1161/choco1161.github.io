// 사람: 스캔 기반 인체 메시 + 실제 동작 자료 + 손발 위치 계산(IK)
const HB = { pelvis: 0, spine: 1, spine1: 2, spine2: 3, neck: 4, head: 5, clavL: 6, armL: 7, foreL: 8, handL: 9, finL: 10, clavR: 11, armR: 12, foreR: 13, handR: 14, finR: 15, thighL: 16, calfL: 17, footL: 18, thighR: 19, calfR: 20, footR: 21, jaw: 22, lid: 23 };
const HPAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 9, 3, 11, 12, 13, 14, 0, 16, 17, 0, 19, 20, 5, 5], HN = 24;
const unb = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const CLIP = {}, AV = {}, HMAT = {};

// ---------- 작은 사원수 연산 (가비지 없이 배열로) ----------
const qmul = (o, a, b) => { const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; };
const qinv = a => [-a[0], -a[1], -a[2], a[3]];
const qrot = (q, v) => { const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w - iw * x - iy * z + iz * y, iy * w - iw * y - iz * x + ix * z, iz * w - iw * z - ix * y + iy * x]; };
const qax = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vmul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], vlen = a => Math.hypot(a[0], a[1], a[2]), vnorm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const qfrom = (a, b) => { const d = vdot(a, b); if (d < -.9999) return [0, 1, 0, 0]; const c = vcross(a, b), q = [c[0], c[1], c[2], 1 + d], l = Math.hypot(...q); return q.map(v => v / l); };
const qmix = (o, a, b, t) => { let s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, u = 1 - t, l = 0; for (let i = 0; i < 4; i++) { o[i] = a[i] * u + b[i] * s; l += o[i] * o[i]; } l = 1 / Math.sqrt(l); for (let i = 0; i < 4; i++) o[i] *= l; return o; };

function initClips() {
  for (const k in PEOPLE.C) {
    const c = PEOPLE.C[k], r = unb(c.q, Int16Array), q = new Float32Array(r.length), p0 = unb(c.p, Int16Array); for (let i = 0; i < q.length; i++) q[i] = r[i] / 32767; const p = new Float32Array(p0.length); for (let i = 0; i < p.length; i++) p[i] = p0[i] / 10000;
    CLIP[k] = { N: c.N, dur: c.dur, sp: c.sp, q, p, off: 0, loop: c.N };
  }
  // 걸음의 시작 발을 맞춘다: 왼발이 가장 앞에 있는 순간을 0으로
  const J = PEOPLE.A.hero.j; for (const k of ['walk', 'walkf', 'slow', 'run', 'fast']) { const c = CLIP[k]; let b = -9, bi = 0; for (let f = 0; f < c.N; f++) { const g = [], pos = []; for (const i of [0, 16, 17, 18]) { const o = f * 88 + i * 4, q = [c.q[o], c.q[o + 1], c.q[o + 2], c.q[o + 3]], P = HPAR[i]; if (P < 0) { g[i] = q; pos[i] = [0, 0, 0]; } else { g[i] = qmul([], g[P], q); pos[i] = vadd(pos[P], qrot(g[P], vsub(J[i], J[P]))); } } if (pos[18][2] > b) { b = pos[18][2]; bi = f; } } c.off = bi / c.N; }
}
function sampleClip(c, ph, Q, w, first, pel) { // ph: 0~1 반복
  let f = ((ph + c.off) % 1 + 1) % 1 * c.N, i = Math.floor(f), t = f - i; i %= c.N; const j = (i + 1) % c.N, a = i * 88, b = j * 88;
  for (let k = 0; k < 22; k++) { const o = k * 4; let x = c.q[a + o], y = c.q[a + o + 1], z = c.q[a + o + 2], s = c.q[a + o + 3]; const X = c.q[b + o], Y = c.q[b + o + 1], Z = c.q[b + o + 2], S = c.q[b + o + 3], g = x * X + y * Y + z * Z + s * S < 0 ? -t : t, u = 1 - t; x = x * u + X * g; y = y * u + Y * g; z = z * u + Z * g; s = s * u + S * g; if (first) { Q[o] = x * w; Q[o + 1] = y * w; Q[o + 2] = z * w; Q[o + 3] = s * w; } else { const d = Q[o] * x + Q[o + 1] * y + Q[o + 2] * z + Q[o + 3] * s < 0 ? -w : w; Q[o] += x * d; Q[o + 1] += y * d; Q[o + 2] += z * d; Q[o + 3] += s * d; } }
  for (let k = 0; k < 3; k++) { const v = lerp(c.p[i * 3 + k], c.p[j * 3 + k], t) * w; pel[k] = first ? v : pel[k] + v; }
}

// ---------- 모자, 목도리, 배낭 ----------
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
function tube(pts, r, seg = 14, rs = 6) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), seg, r, rs); }
function squash(g, f) { const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
function gear(o, A) { // 좌표는 기준 자세의 모형 공간. [도형, 뼈, 질감(4 천, 5 털, 6 가죽·금속)]
  const out = [], put = (b, bone, kind) => out.push([b.geo(), bone, kind]), hd = A.head, cx = 0, cy = hd.cy, cz = hd.cz, rx = hd.rx, rz = hd.rz, top = hd.top, B = () => new Builder(), sc = rx / .083, hc = o.hatC || 0x4a4438;
  const cap = (grow, y0, h) => squash(new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), v => { const f = Math.pow(1 - Math.min(1, v.y), .0); v.x *= (rx + grow) * f; v.z *= (rz + grow) * f; v.y = y0 + v.y * h; });
  const brow = cy + (top - cy) * .4;
  if (o.hat === 'ush') { // 털모자: 귀덮개를 올려 묶은 모양
    const w = () => 1 + (Math.random() - .5) * .05, b = B(); b.add(cap(.014, brow + .015, top - brow + .035), hc, cx, 0, cz); put(b, 5, 4); const f = B(); f.add(squash(new THREE.CylinderGeometry(1, 1, 1, 30, 4, true), v => { const a = Math.atan2(v.x, v.z), t = v.y + .5, bu = Math.sin(t * Math.PI) * .016, fr = Math.max(0, Math.cos(a)); v.x = Math.sin(a) * (rx + .02 + bu) * w(); v.z = Math.cos(a) * (rz + .018 + bu + fr * .006) * w(); v.y = brow - .012 + t * (.075 + fr * .018); }), o.fur || 0x4b3c2e, cx, 0, cz);
    for (const s of [-1, 1]) f.add(squash(new THREE.SphereGeometry(1, 12, 9), v => { v.x = v.x * .017 * w() + s * (rx + .016); v.y = v.y * .058 * w() + brow - .035; v.z = v.z * .042 * w() - .005; }), o.fur || 0x4b3c2e, cx, 0, cz); f.add(squash(new THREE.SphereGeometry(1, 14, 9), v => { v.x *= (rx * .92) * w(); v.y = v.y * .06 * w() + brow - .025; v.z = v.z * .02 * w() - rz - .008; }), o.fur || 0x4b3c2e, cx, 0, cz); put(f, 5, 5); if (o.star) { const q = B(); q.cyl(.014, .014, .006, 0xc3a24a, cx, brow + .05, cz + rz + .04, Math.PI / 2, 0, 0, 12).cyl(.009, .009, .01, 0xb51d1d, cx, brow + .05, cz + rz + .04, Math.PI / 2, 0, 0, 5); put(q, 5, 6); }
  }
  if (o.hat === 'beanie' || o.hat === 'none') { const b = B(); b.add(cap(.011, brow - .006, top - brow + .028), hc, cx, 0, cz).add(squash(new THREE.CylinderGeometry(1, 1, 1, 30, 3, true), v => { const a = Math.atan2(v.x, v.z), t = v.y + .5, bu = Math.sin(t * Math.PI) * .006; v.x = Math.sin(a) * (rx + .012 + bu); v.z = Math.cos(a) * (rz + .012 + bu); v.y = brow - .028 + t * .045 - Math.max(0, -Math.cos(a)) * .03; }), mixHex(hc, 0x000000, .12), cx, 0, cz); if (o.hat !== 'none') put(b, 5, 4); }
  if (o.hat === 'cap') { // 인민모: 낮고 둥근 천모자와 짧은 챙
    const b = B(), hh = top - brow + .016; b.add(squash(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), v => { const k = Math.pow(Math.max(0, 1 - v.y * v.y), .5), r = Math.pow(k, .45), a = Math.atan2(v.x, v.z), y = v.y; v.x = Math.sin(a) * (rx + .012 + y * .006) * r; v.z = Math.cos(a) * (rz + .012 + y * .006) * r; v.y = brow - .006 + Math.pow(y, .8) * hh * (1 - .12 * Math.max(0, -Math.cos(a))) - Math.max(0, -Math.cos(a)) * .02 * (1 - y); }), hc, cx, 0, cz).add(visor(rx, rz, brow, .042), mixHex(hc, 0, .15), cx, 0, cz); put(b, 5, 4); }
  if (o.hat === 'peak') { // 제모
    const b = B(), y = brow - .002; b.add(squash(lathe([[1, 0], [1.02, .04], [1.4, .075], [1.42, .088], [1.2, .1], [0, .108]], 30), v => { const f = v.z > 0 ? 1 : .92, l = v.z * .017 - Math.abs(v.x) * .006; v.x *= rx + .012; v.y = y + v.y + l; v.z *= (rz + .012) * f; }), hc, cx, 0, cz); put(b, 5, 4); const c = B(); c.add(squash(new THREE.CylinderGeometry(1, 1, .034, 28, 1, true), v => { v.x *= rx + .0145; v.z *= rz + .0145; v.y += y + .02; }), 0x9a1d1b, cx, 0, cz).add(visor(rx, rz, y + .004, .055), 0x0d0d0e, cx, 0, cz).cyl(.016, .016, .006, 0xc3a24a, cx, y + .058, cz + rz + .034, Math.PI / 2 - .3, 0, 0, 14).cyl(.009, .009, .01, 0xb51d1d, cx, y + .058, cz + rz + .035, Math.PI / 2 - .3, 0, 0, 5); put(c, 5, 6); }
  if (o.hat === 'scarf') { // 머릿수건: 얼굴만 내놓고 턱 밑에서 묶는다
    const b = B(), g = new THREE.SphereGeometry(1, 34, 16, 0, TAU, .86, Math.PI - .86).rotateX(Math.PI / 2), hy = (top - A.j[4][1]) / 2 + .02, my = top + .022 - hy;
    const sx = rx * .84, sz = rz * .96; squash(g, q => { const n = (noise(q.x * 5 + 9, q.y * 6 + q.z * 5) - .4) * .014, low = smooth(-.3, -1, q.y), rim = smooth(.5, .66, q.z); q.x *= sx + .018 + n + low * .012; q.y = my + q.y * (hy - rim * .012) - rim * .006; q.z = q.z * (sz + .02 + n) + rim * .012 + low * .012; }); b.add(g, hc, cx, 0, cz); { const q = g.clone(); q.setIndex(Array.from(q.index.array).reverse()); const nn = q.attributes.normal; for (let i = 0; i < nn.array.length; i++) nn.array[i] *= -1; b.add(q, mixHex(hc, 0, .45), cx, 0, cz); const pts = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU; pts.push([Math.sin(a) * .758 * (sx + .018), my + Math.cos(a) * .758 * (hy - .012) - .006, cz + .652 * (sz + .02) + .014]); } b.add(tube(pts, .009, 40, 5), mixHex(hc, 0, .1)); }
    const cy2 = A.j[4][1] + .035; b.ball(.024, mixHex(hc, 0, .1), cx, cy2, cz + rz * .62, 1.2, .9, .9, 10).add(tube([[cx - .01, cy2, cz + rz * .62], [cx - .04, cy2 - .05, cz + rz * .72], [cx - .055, cy2 - .11, cz + rz * .7]], .014), hc).add(tube([[cx + .01, cy2, cz + rz * .62], [cx + .035, cy2 - .045, cz + rz * .74], [cx + .04, cy2 - .1, cz + rz * .74]], .013), hc); put(b, 5, 4); }
  const nk = A.j[4], ch = A.chest; if (o.scarf) { const b = B(); for (const [r, y, t] of [[.078, .012, .031], [.084, -.022, .034]]) b.add(squash(new THREE.TorusGeometry(1, .4, 9, 26).rotateX(Math.PI / 2), v => { const a = Math.atan2(v.x, v.z), q = Math.hypot(v.x, v.z), n = noise(a * 3 + y * 90, v.y * 4) * .008, k = (q - 1) / .4; v.x = Math.sin(a) * (r * 1.02 + k * t + n); v.z = Math.cos(a) * (r + k * t * .95 + n) + .012; v.y = v.y / .4 * t * .8 + y - Math.cos(a) * .018; }), o.scarf, nk[0], nk[1] + .015, nk[2]); b.add(squash(new THREE.BoxGeometry(.075, .3, .022, 3, 8, 1), v => { const t = .5 - v.y / .3; v.x += Math.sin(t * 3) * .012 + .045; v.z += ch.front(nk[1] - .06 - t * .28) + .026; v.y += nk[1] - .2; }), mixHex(o.scarf, 0, .08)); put(b, 3, 4); }
  if (o.fcol) { const b = B(), y0 = nk[1] - .015; b.add(squash(new THREE.TorusGeometry(1, .4, 9, 28).rotateX(Math.PI / 2), v => { const a = Math.atan2(v.x, v.z), q = Math.hypot(v.x, v.z), k = (q - 1) / .4, f = Math.max(0, Math.cos(a)), n = noise(a * 9, v.y * 8) * .01; v.x = Math.sin(a) * (.112 + k * .034 + n); v.z = Math.cos(a) * (.098 + k * .034 + n + f * .02) + .004; v.y = v.y / .4 * .032 + y0 + .012 - f * .06; }), o.fcol, nk[0], 0, nk[2]); put(b, 3, 5); }
  if (o.bag) { // 등짐 배낭
    const s = o.kid ? .78 : 1, y = nk[1] - .3 * s, z = ch.back(y) - .105 * s, b = B(), rnd2 = (w, h, d, n = .035) => squash(new THREE.BoxGeometry(w, h, d, 6, 7, 4), v => { const k = Math.pow(Math.pow(Math.abs(v.x / w * 2), 4) + Math.pow(Math.abs(v.y / h * 2), 4) + Math.pow(Math.abs(v.z / d * 2), 4), .25) || 1; v.x *= lerp(1, 1 / k * Math.max(Math.abs(v.x / w * 2), Math.abs(v.y / h * 2), Math.abs(v.z / d * 2)), .8); v.y *= lerp(1, 1 / k * Math.max(Math.abs(v.x / w * 2), Math.abs(v.y / h * 2), Math.abs(v.z / d * 2)), .7); v.z += (noise(v.x * 16 + 3, v.y * 14) - .5) * n * Math.sign(v.z); });
    b.add(rnd2(.33 * s, .4 * s, .2 * s), o.bag, 0, y, z).add(rnd2(.34 * s, .13 * s, .23 * s, .02), mixHex(o.bag, 0, .14), 0, y + .17 * s, z - .004).add(rnd2(.2 * s, .15 * s, .07 * s, .015), mixHex(o.bag, 0xffffff, .05), 0, y - .07 * s, z - .115 * s); if (!o.kid) b.add(squash(new THREE.CylinderGeometry(.062, .062, .4, 14, 5), v => { v.x *= 1 + noise(v.y * 20, 3) * .1; }), 0x7d745f, 0, y + .27 * s, z + .01, 0, 0, Math.PI / 2);
    for (const q of [-1, 1]) { b.add(tube([[q * .1 * s, y + .17 * s, z + .09 * s], [q * .115 * s, nk[1] + .012, nk[2] - .035], [q * .118 * s, nk[1] - .035, ch.front(nk[1] - .06) + .012], [q * .125 * s, nk[1] - .16 * s, ch.front(nk[1] - .16 * s) + .01], [q * .16 * s, y - .06 * s, ch.front(y) * .45], [q * .13 * s, y - .13 * s, z + .09 * s]], .0125, 26, 5), 0x3a352a); if (!o.kid) b.box(.022, .2, .012, 0x3a352a, q * .07, y + .06, z - .128); } put(b, 3, 4);
  }
  if (o.pin) { const b = B(), y = nk[1] - .16, x = .07; b.box(.014, .017, .004, 0xb3201d, x, y, ch.front(y, x) + .006).box(.009, .009, .005, 0xd9b45a, x, y, ch.front(y, x) + .0065); put(b, 3, 6); }
  if (o.belt) { const b = B(), y = A.j[1][1] + .015; b.add(squash(new THREE.CylinderGeometry(1, 1, .045, 26, 1, true), v => { const a = Math.atan2(v.x, v.z); v.x = Math.sin(a) * (ch.side(y) + .012); v.z = Math.cos(a) > 0 ? Math.cos(a) * (ch.front(y) + .014) : -Math.cos(a) * (ch.back(y) - .014); v.y += y; }), 0x3c2a1c).box(.05, .04, .01, 0xb39a55, 0, y, ch.front(y) + .018); if (o.holster) b.box(.06, .13, .035, 0x34241a, -ch.side(y) - .012, y - .06, 0); if (o.pouch) for (const q of [-1, 1]) b.box(.09, .12, .045, o.pouch, q * .1, y - .035, ch.front(y) + .022); put(b, 1, 6); }
  if (o.tabs) { const b = B(); for (const q of [-1, 1]) { b.box(.055, .008, .115, o.tabs, q * .125, nk[1] - .028, nk[2] + .005, 0, 0, -q * .33).box(.02, .009, .02, 0xd8c070, q * .125, nk[1] - .024, nk[2] + .005, 0, 0, -q * .33).box(.02, .034, .005, 0xa31d1b, q * .042, nk[1] - .045, ch.front(nk[1] - .05) + .004, -.3, 0, q * .25); } put(b, 3, 6); }
  return out;
}
function visor(rx, rz, y, len) { const g = new THREE.PlaneGeometry(1, 1, 14, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2.1, t = .5 - p.getY(i), k = Math.cos(a / 2.1 * Math.PI * .98); p.setXYZ(i, Math.sin(a) * (rx + .012 + t * len * .25), y - t * t * .02 - t * .008 - Math.abs(Math.sin(a)) * .008, Math.cos(a) * (rz + .012) + t * len * Math.max(0, k)); } g.computeVertexNormals(); const h = g.clone(), ix = Array.from(h.index.array).reverse(); const n = new THREE.BufferGeometry(), P = Array.from(p.array).concat(Array.from(p.array).map((v, i) => i % 3 === 1 ? v - .004 : v)); n.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); n.setIndex(Array.from(g.index.array).concat(ix.map(v => v + p.count))); n.computeVertexNormals(); return n; }

// ---------- 인체 자료 풀기 ----------
function avatarOf(k) {
  if (AV[k]) return AV[k]; const a = PEOPLE.A[k], n = a.n, P0 = unb(a.pos, Int16Array), N0 = unb(a.nor, Int8Array), U0 = unb(a.uv, Uint16Array), A = AV[k] = { k, j: a.j, n, P: new Float32Array(n * 3), N: new Float32Array(n * 3), U: new Float32Array(n * 2), part: new Uint8Array(n), si: unb(a.si, Uint8Array), sw: unb(a.sw, Uint8Array), ix: unb(a.ix, Uint16Array) };
  let mx = 0, mn = 9, zf = -9, zb = 9, top = 0; const H = a.j[5]; for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) { A.P[i * 3 + q] = P0[i * 3 + q] / 10000; A.N[i * 3 + q] = N0[i * 4 + q] / 127; } A.U[i * 2] = U0[i * 2] / 65535; A.U[i * 2 + 1] = U0[i * 2 + 1] / 65535; const p = N0[i * 4 + 3]; A.part[i] = p & 7; const x = A.P[i * 3], y = A.P[i * 3 + 1], z = A.P[i * 3 + 2]; if (y > H[1] + .02) top = Math.max(top, y); }
  // 머리와 몸통의 실제 굵기를 재서 모자와 짐을 맞춘다
  const cy = H[1] + (top - H[1]) * .52; for (let i = 0; i < n; i++) { const x = A.P[i * 3], y = A.P[i * 3 + 1], z = A.P[i * 3 + 2]; if (y > cy + (top - cy) * .3 && y < cy + (top - cy) * .72) { mx = Math.max(mx, Math.abs(x)); zf = Math.max(zf, z); zb = Math.min(zb, z); } } A.head = { cy, top, rx: mx, rz: (zf - zb) / 2, cz: (zf + zb) / 2 };
  const scan = (y, f, x0 = 0, w = .05) => { let b = null; for (let i = 0; i < n; i++) { const m = A.si[i * 4]; if (m > 6 && m !== 11 && m !== 16 && m !== 19 || A.part[i] === 0) continue; if (Math.abs(A.P[i * 3 + 1] - y) < .035) { const v = f(A.P[i * 3], A.P[i * 3 + 2]); if (v !== null && (b === null || v > b)) b = v; } } return b === null ? .1 : b; }, memo = {}; const mm = (t, f) => (y, x = 0) => { const q = t + y.toFixed(2) + x; return q in memo ? memo[q] : memo[q] = f(y, x); };
  A.chest = { front: mm('f', (y, x) => scan(y, (a, z) => Math.abs(a - x) < .06 ? z : null)), back: mm('b', y => -scan(y, (a, z) => Math.abs(a) < .09 ? -z : null)), side: mm('s', y => scan(y, (a, z) => Math.abs(a))) }; return A;
}
const HG = {};
function humanGeo2(k, o, lod) {
  const key = k + JSON.stringify([o.hat, o.hatC, o.scarf, o.bag, o.pin, o.star, o.belt, o.tabs, o.fur, o.pouch, o.holster, o.pad, o.fcol]) + lod; if (HG[key]) return HG[key]; const A = avatarOf(k), P = Array.from(A.P), N = Array.from(A.N), U = Array.from(A.U), part = Array.from(A.part), si = Array.from(A.si), sw = Array.from(A.sw), col = new Array(A.n * 3).fill(1); let ix = Array.from(A.ix); const pad = o.pad || 0;
  if (o.hat === 'scarf') { const h = A.head, z0 = h.cz + h.rz * .45; for (let i = 0; i < A.n; i++) if (A.si[i * 4] === 5 && U[i * 2] > .5 && U[i * 2 + 1] < .25 && P[i * 3 + 1] > h.cy) P[i * 3 + 2] = Math.min(P[i * 3 + 2], z0); }
  if (o.hat && o.hat !== 'none' && o.hat !== 'long') { const h = A.head, br = h.cy + (h.top - h.cy) * .4; for (let i = 0; i < A.n; i++) if (P[i * 3 + 1] > br && A.si[i * 4] === 5) { const m = Math.hypot(P[i * 3] / (h.rx * (o.hat === 'scarf' ? .76 : .93)), (P[i * 3 + 2] - h.cz) / (h.rz * .93)); if (m > 1) { P[i * 3] /= m; P[i * 3 + 2] = h.cz + (P[i * 3 + 2] - h.cz) / m; } P[i * 3 + 1] = Math.min(P[i * 3 + 1], h.top - .012); } else if (o.hat === 'scarf' && A.si[i * 4] === 5 && P[i * 3 + 2] < h.cz + h.rz * .5) { const m = Math.hypot(P[i * 3] / (h.rx * .78), (P[i * 3 + 2] - h.cz) / (h.rz * .88)); if (m > 1) { P[i * 3] /= m; P[i * 3 + 2] = h.cz + (P[i * 3 + 2] - h.cz) / m; } } } // 머리카락이 모자를 뚫지 않게 눌러 준다
  if (pad) for (let i = 0; i < A.n; i++) { const q = part[i]; if (q !== 1 && q !== 2) continue; const b = si[i * 4], w = q === 2 ? .3 : b === 8 || b === 13 ? .7 : b === 4 ? .2 : 1; for (let c = 0; c < 3; c++) P[i * 3 + c] += N[i * 3 + c] * pad * w; }
  for (const [g, bone, kind] of gear(o, A)) { const s = P.length / 3, p = g.attributes.position, nn = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(nn.getX(i), nn.getY(i), nn.getZ(i)); U.push(0, 0); part.push(kind); si.push(bone, 0, 0, 0); sw.push(255, 0, 0, 0); col.push(c.getX(i), c.getY(i), c.getZ(i)); ix.push(s + i); } }
  if (lod) { // 멀리서 쓸 간략 모형: 가까운 꼭짓점을 묶는다
    const cs = lod, map = new Map(), re = new Int32Array(P.length / 3); for (let i = 0; i < re.length; i++) { const kk = [Math.round(P[i * 3] / cs), Math.round(P[i * 3 + 1] / cs), Math.round(P[i * 3 + 2] / cs), part[i], U[i * 2] > .5 ? 1 : 0, si[i * 4]].join(); if (!map.has(kk)) map.set(kk, i); re[i] = map.get(kk); } const n = []; for (let i = 0; i < ix.length; i += 3) { const a = re[ix[i]], b = re[ix[i + 1]], c = re[ix[i + 2]]; if (a !== b && b !== c && a !== c) n.push(a, b, c); } ix = n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setAttribute('acol', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(sw, 4, true)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(V3(0, .9, 0), 1.6); return HG[key] = g;
}
const HTEX = {};
function humanTex(k) { // 그림이 도착하기 전에는 무채색으로 보인다
  if (HTEX[k]) return HTEX[k]; const half = Input.touch, mk = (u, srgb, dc) => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = dc; x.fillRect(0, 0, 4, 4); const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = half ? 2 : 6; const im = new Image(); im.onload = () => { if (half || !srgb) { const q = document.createElement('canvas'); q.width = half ? im.width / 2 : im.width; q.height = half ? im.height / 2 : im.height; q.getContext('2d').drawImage(im, 0, 0, q.width, q.height); t.image = q; } else t.image = im; t.needsUpdate = true; }; im.onerror = () => console.warn('그림을 불러오지 못함', k); im.src = u; return t; };
  return HTEX[k] = { map: mk(SKIN[k], true, '#8a7a6c'), nor: mk(SKIN[k + '_n'], false, '#8080ff') };
}
function humanMat(k, o) {
  const key = [k, o.coat, o.pants, o.quilt ? 1 : 0].join(); if (HMAT[key]) return HMAT[key]; const T = humanTex(k), m = new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.nor, normalScale: new THREE.Vector2(.9, .9), roughness: .9, metalness: 0, alphaTest: .42, skinning: true });
  const u = { cC: { value: C(o.coat || 0x4a5560) }, cP: { value: C(o.pants || 0x33363c) }, cS: { value: C(0x1c1815) }, quilt: { value: o.quilt ? 1 : 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { snowy: HSNOW }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part;attribute vec3 acol;varying float vPart;varying vec3 vAcol,vRest,vUpV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart=part;vAcol=acol;vRest=position;vUpV=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vPart;varying vec3 vAcol,vRest,vUpV;uniform vec3 cC,cP,cS;uniform float quilt,snowy;float hP;float hs(vec3 p){return fract(sin(dot(floor(p),vec3(12.98,78.23,37.71)))*43758.55);}
float hn(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);vec3 i=floor(p);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <map_fragment>', `vec4 tx=mapTexelToLinear(texture2D(map,vUv));hP=vPart;
if(hP<.5){diffuseColor.rgb*=tx.rgb;diffuseColor.a*=tx.a;}
else if(hP<3.5){float l=dot(tx.rgb,vec3(.3,.59,.11))/.305;vec3 t=hP<1.5?cC:hP<2.5?cP:cS;t*=.8+.4*hn(vRest*9.)*hn(vRest*3.+7.)*1.6;diffuseColor.rgb*=t*clamp(l,.25,1.9);}
else{float n=hP<4.5?.82+.3*hn(vRest*vec3(260.,120.,260.)):hP<5.5?.45+.95*hn(vRest*vec3(420.,150.,420.)):1.;diffuseColor.rgb*=vAcol*n;}`)
      .replace('#include <alphatest_fragment>', 'if(hP<.5&&diffuseColor.a<.42)discard;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=hP<.5?.62:hP<5.5?.94:.42;')
      .replace('#include <normal_fragment_maps>', `if(hP<3.5){
#include <normal_fragment_maps>
}
float sn0=smoothstep(.62,.97,dot(normal,vUpV))*snowy;float bh=0.;if(hP>.5&&hP<1.5&&quilt>.5)bh=sqrt(abs(sin(vRest.y*38.))+.02)*.0022;else if(hP>3.5&&hP<4.5)bh=hn(vRest*vec3(160.,60.,160.))*.0022;else if(hP>4.5&&hP<5.5)bh=hn(vRest*vec3(300.,90.,300.))*.007;
if(bh!=0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),q1=cross(sy,normal),q2=cross(normal,sx);float dt=dot(sx,q1);vec3 gr=sign(dt)*(dFdx(bh)*q1+dFdy(bh)*q2);vec3 nn=abs(dt)*normal-gr;if(dot(nn,nn)>0.)normal=normalize(nn);}
if(hP>.5&&hP<5.5){float sn=sn0*smoothstep(.35,.75,hn(vRest*38.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.86,.9),sn);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(hP<.5){float rm=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.45,.3)*rm*.0;}`);
  }; m.customProgramCacheKey = () => 'human'; return HMAT[key] = m;
}
const HSNOW = { value: .25 };

// ---------- 옷차림 → 인체 고르기 ----------
function castOf(o) {
  const q = Object.assign({}, o); if (!q.body) q.body = q.skirt ? 'aunt' : q.hat === 'scarf' || q.hat === 'long' ? 'wom' : q.badge ? 'sol' : 'work'; if (q.body === 'suit' && (!q.hat || q.hat === 'none')) q.hat = 'cap'; if (q.pad === undefined) q.pad = { hero: .02, work: .019, wom: .014, aunt: .006, boy: .016, girl: 0 }[q.body] || 0;
  if (q.badge) { q.belt = 1; q.tabs = q.tabs || 0x8d2220; if (q.hat === 'ush') { q.star = 1; q.pouch = 0x5a5638; } else q.holster = 1; q.pad = q.pad || .008; } else if (!/boy|girl|hero/.test(q.body)) q.pin = 1; if (/boy|girl/.test(q.body)) q.kid = 1; if (/hero|boy/.test(q.body)) q.quilt = 1; if (q.fcol === undefined && !q.scarf && q.hat === 'ush' && !q.badge) q.fcol = 0x3d2f25; return q;
}
const GUN = {}; function gunG(k) {
  if (GUN[k]) return GUN[k]; const b = new Builder(), st = 0x1e2022, wd = 0x6a3f22;
  if (k === 'pistol') b.box(.026, .034, .17, st, 0, .02, .05).box(.024, .1, .042, 0x2a211a, 0, -.045, -.005, .22).cyl(.006, .006, .03, st, 0, .022, .145, Math.PI / 2).box(.006, .03, .035, st, 0, -.012, .045);
  if (k === 'rifle') { b.box(.036, .055, .26, st, 0, .005, .06).cyl(.017, .017, .24, st, 0, .04, .07, Math.PI / 2).prof([[-.32, -.06], [-.32, .035], [-.06, .02], [-.05, -.02]], .036, wd, 0, 0, 0, .006).prof([[.2, -.022], [.2, .02], [.37, .016], [.37, -.018]], .042, wd, 0, 0, 0, .006).prof([[.2, .034], [.2, .056], [.36, .054], [.36, .036]], .03, wd, 0, 0, 0, .005).cyl(.0085, .0085, .3, st, 0, .008, .5, Math.PI / 2, 0, 0, 8).cyl(.011, .011, .16, st, 0, .042, .43, Math.PI / 2, 0, 0, 8).box(.008, .05, .014, st, 0, .04, .6).box(.02, .02, .03, st, 0, .058, .19).prof([[-.055, -.12], [-.02, -.13], [.012, -.02], [-.03, -.02]], .028, wd, 0, 0, 0, .004); for (let i = 0; i < 5; i++) b.box(.026, .045, .055, st, 0, -.045 - i * .032, .125 + i * i * .0055, -.12 - i * .1); }
  if (k === 'club') b.cyl(.014, .018, .5, 0x231a14, 0, 0, .18, Math.PI / 2, 0, 0, 10); return GUN[k] = b.geo();
}
class Human {
  constructor(o = {}, scale = 1) {
    o = this.o = castOf(o); const A = this.A = avatarOf(o.body), g = this.g = new THREE.Group(), B = this.B = [];
    for (let i = 0; i < HN; i++) { const b = new THREE.Bone(); b.matrixAutoUpdate = true; const p = HPAR[i], q = p < 0 ? A.j[i] : vsub(A.j[i], A.j[p]); b.position.set(...q); B.push(b); if (p >= 0) B[p].add(b); } this.off = B.map(b => b.position.toArray());
    g.add(B[0]); const inv = B.map((b, i) => new THREE.Matrix4().makeTranslation(...A.j[i].map(v => -v))), sk = this.sk = new THREE.Skeleton(B, inv), m = this.m = new THREE.SkinnedMesh(humanGeo2(o.body, o, 0), humanMat(o.body, o)); m.bind(sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; g.add(m); this.lod = 0;
    this.gun = new THREE.Mesh(new THREE.BufferGeometry(), MAT.metal); this.gun.visible = false; this.gun.castShadow = true; g.add(this.gun); if (/boy|girl/.test(o.body)) scale = Math.min(1, scale * 1.18); g.scale.setScalar(scale);
    this.ph = Math.random(); this.t = Math.random() * 20; this.punch = 0; this.Q = new Float32Array(88); this.pel = [0, 0, 0]; this.G = []; this.X = []; this.s = { idle: 1, low: 0, aim: 0, sit: 0, dance: 0, hands: 0, carry: 0, air: 0, down: 0 }; this.lean = 0; this.blink = rnd(1, 5); this.fem = /wom|aunt|girl/.test(o.body); this.skip = 0; this.lq = B.map(() => [0, 0, 0, 1]);
  }
  setLod(d) { const k = d > 34 ? 2 : d > 15 || Input.touch && d > 6 ? 1 : 0; if (k !== this.lod) { this.lod = k; this.m.geometry = humanGeo2(this.o.body, this.o, [0, .022, .05][k]); this.m.castShadow = k < 2; } this.d = d; }
  weapon(k) { if (this.wk === k) return; this.wk = k; this.gun.visible = !!k; if (k) this.gun.geometry = gunG(k); }
  fk(i) { const p = HPAR[i], q = this.lq[i]; if (p < 0) { this.G[i] = q.slice(); this.X[i] = [this.off[0][0] + this.pel[0], this.off[0][1] + this.pel[1], this.off[0][2] + this.pel[2]]; } else { this.G[i] = qmul([], this.G[p], q); this.X[i] = vadd(this.X[p], qrot(this.G[p], this.off[i])); } }
  fkAll() { for (let i = 0; i < 22; i++) this.fk(i); }
  setG(i, q) { const p = HPAR[i]; this.lq[i] = p < 0 ? q : qmul([], qinv(this.G[p]), q); this.fk(i); }
  turn(i, x, y, z, a) { this.setG(i, qmul([], qax(x, y, z, a), this.G[i])); }
  // 두 마디 팔다리를 목표점으로 보낸다
  limb(a, b, c, tgt, pole, w = 1) {
    if (w < .01) return; const S = this.X[a], l1 = vlen(this.off[b]), l2 = vlen(this.off[c]); let T = w < 1 ? vadd(vmul(this.X[c], 1 - w), vmul(tgt, w)) : tgt, d = vsub(T, S), L = clamp(vlen(d), .08, (l1 + l2) * .998); d = vnorm(d); const co = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), h = Math.sqrt(1 - co * co); let P = vsub(pole, vmul(d, vdot(pole, d))); P = vnorm(P);
    const e = vadd(S, vadd(vmul(d, co * l1), vmul(P, h * l1))), T2 = vadd(S, vmul(d, L)); const r1 = vnorm(qrot(this.G[a], this.off[b])); this.setG(a, qmul([], qfrom(r1, vnorm(vsub(e, S))), this.G[a])); this.fk(b); const r2 = vnorm(qrot(this.G[b], this.off[c])); this.setG(b, qmul([], qfrom(r2, vnorm(vsub(T2, this.X[b]))), this.G[b])); this.fk(c);
  }
  anim(dt, sp, m = {}) {
    if (this.d > 40 && (this.skip = (this.skip + 1) % 3)) { this.dtA = (this.dtA || 0) + dt; return; } dt += this.dtA || 0; this.dtA = 0;
    const s = this.s, k = 9, to = (n, v, r = k) => s[n] = damp(s[n], v ? 1 : 0, r, dt); to('low', m.low && !m.sit); to('aim', m.aim, 14); to('sit', m.sit, 20); to('dance', m.dance, 6); to('hands', m.hands); to('carry', m.carry); to('air', m.air || m.chute, 12); to('down', m.down, 6); this.punch = Math.max(0, this.punch - dt * 2.6); this.t += dt; this.sp = damp(this.sp || 0, sp, 12, dt);
    // 속도에 맞는 걸음 두 개를 섞는다
    const v = this.sp, Q = this.Q, W = this.fem ? CLIP.walkf : CLIP.walk, R = CLIP.run, F = CLIP.fast, I = this.fem ? CLIP.idlef : this.d === undefined ? CLIP.idle : CLIP.idle2, mv = smooth(.05, .7, v), it = this.t / I.dur;
    let a = W, b = W, t = 0; if (v < W.sp) t = 0; else if (v < R.sp) { b = R; t = (v - W.sp) / (R.sp - W.sp); } else { a = R; b = F; t = clamp((v - R.sp) / (F.sp - R.sp), 0, 1); } const cyc = v > .05 ? lerp(a.sp * a.dur, b.sp * b.dur, t) : 1; this.ph = (this.ph + dt * v / cyc) % 1;
    if (s.dance > .02) { sampleClip(CLIP.dance, this.t / CLIP.dance.dur, Q, 1, true, this.pel); } else if (s.sit > .5 && !m.bike) sampleClip(CLIP.sit, this.t / CLIP.sit.dur, Q, 1, true, this.pel); else { sampleClip(I, it, Q, 1 - mv, true, this.pel); if (mv > .01) { sampleClip(a, this.ph, Q, mv * (1 - t), false, this.pel); if (t > .01) sampleClip(b, this.ph, Q, mv * t, false, this.pel); } }
    const ks = this.A.j[0][1] / .8952; for (let i = 0; i < 3; i++) this.pel[i] *= ks; for (let i = 0; i < 22; i++) { const o = i * 4, l = 1 / (Math.hypot(Q[o], Q[o + 1], Q[o + 2], Q[o + 3]) || 1); this.lq[i] = [Q[o] * l, Q[o + 1] * l, Q[o + 2] * l, Q[o + 3] * l]; }
    const kd = this.A.j[0][1] / .8952, bend = (i, x, y = 0, z = 0) => { this.fkAll(); if (x) this.turn(i, 1, 0, 0, x); if (y) this.turn(i, 0, 1, 0, y); if (z) this.turn(i, 0, 0, 1, z); };
    if (s.sit > .5) { this.pel = m.bike ? [0, .03, 0] : [0, -.36, 0]; }
    this.fkAll(); const fL = this.X[18].slice(), fR = this.X[21].slice();
    if (s.low > .02) { const q = s.low; this.pel[1] -= .2 * q * kd; bend(1, .42 * q); this.fkAll(); this.turn(4, 1, 0, 0, -.12 * q); this.fkAll(); this.limb(16, 17, 18, fL, [.12, 0, 1]); this.limb(19, 20, 21, fR, [-.12, 0, 1]); this.fkAll(); }
    if (m.sit && m.bike) { const r = .16, c = this.ph * TAU; bend(1, .34); this.fkAll(); for (const [q, x, i] of [[c, .09, 16], [c + Math.PI, -.09, 19]]) this.limb(i, i + 1, i + 2, [x, .16 + Math.cos(q) * r + .08, .14 + Math.sin(q) * r], [0, .3, 1]); this.fkAll(); this.limb(7, 8, 9, [.21, 1.03, .52], [.6, -.6, -.3]); this.limb(12, 13, 14, [-.21, 1.03, .52], [-.6, -.6, -.3]); }
    else if (m.sit) { this.fkAll(); const y = this.X[3][1] - .02, z = this.X[3][2] + .4, w = Math.sin(this.t * .8) * .01 + (m.st || 0) * .1; this.limb(7, 8, 9, [.17, y - w, z], [.6, -.8, 0]); this.limb(12, 13, 14, [-.17, y + w, z], [-.6, -.8, 0]); }
    if (s.air > .02 && !m.sit) { this.fkAll(); if (m.chute) { this.limb(7, 8, 9, [.2, this.X[5][1] + .42, .1], [1, 0, .2], s.air); this.limb(12, 13, 14, [-.2, this.X[5][1] + .42, .1], [-1, 0, .2], s.air); } else { this.turn(16, 1, 0, 0, -.6 * s.air); this.fkAll(); this.turn(17, 1, 0, 0, .9 * s.air); this.fkAll(); this.turn(20, 1, 0, 0, .5 * s.air); } }
    if (s.down > .02) { const q = s.down; this.fkAll(); this.turn(16, 0, 0, 1, .28 * q); this.fkAll(); this.turn(20, 1, 0, 0, .7 * q); this.fkAll(); this.limb(7, 8, 9, vadd(this.X[7], [.42, -.12, .02]), [0, -1, -.2], q); this.limb(12, 13, 14, vadd(this.X[12], [-.22, .34, .05]), [-1, 0, 0], q); this.turn(4, 0, 1, 0, .5 * q); }
    if (s.hands > .02) { this.fkAll(); const y = this.X[5][1]; this.limb(7, 8, 9, [.27, y + .16, .1], [1, -.4, 0], s.hands); this.limb(12, 13, 14, [-.27, y + .16, .1], [-1, -.4, 0], s.hands); }
    if (s.carry > .02) { this.fkAll(); const y = this.X[2][1]; this.limb(7, 8, 9, [.17, y + .02, .36], [.8, -.7, -.2], s.carry); this.limb(12, 13, 14, [-.17, y + .02, .36], [-.8, -.7, -.2], s.carry); }
    this.fkAll(); const G = this.gun, wk = this.wk;
    if (wk && !m.sit && s.down < .3 && s.hands < .3 && s.dance < .3) {
      const pt = m.pitch || 0, C2 = this.X[3], sh = this.X[4]; if (wk === 'rifle') {
        // 조준: 개머리판을 오른 어깨에, 평소: 가슴 앞에 비스듬히
        const q = s.aim, A1 = [-.085, sh[1] + .035, C2[2] + .2], B1 = [-.13, C2[1] - .2, C2[2] + .19], P = vadd(vmul(A1, q), vmul(B1, 1 - q)), r1 = qax(1, 0, 0, pt), r2 = qmul([], qax(0, 1, 0, .95), qax(1, 0, 0, -.62)), r = qmix([], r2, r1, q); G.position.set(...P); G.quaternion.set(...r); this.limb(12, 13, 14, vadd(P, qrot(r, [-.012, -.035, -.09])), [-1, -.55, -.25]); this.limb(7, 8, 9, vadd(P, qrot(r, [.025, -.02, .235])), [.5, -1, .1]); if (q > .3) { this.turn(5, 0, 0, 1, .12 * q); }
      } else if (wk === 'pistol' && s.aim > .02) { const q = s.aim, P = [-.04, sh[1] + .06 - Math.sin(pt) * .5, C2[2] + .1 + Math.cos(pt) * .47]; this.limb(12, 13, 14, vadd(P, [-.01, -.03, -.09]), [-1, -.8, 0], q); this.limb(7, 8, 9, vadd(P, [.035, -.05, -.09]), [1, -.8, 0], q); const h = this.X[14]; G.position.set(h[0] + .012, h[1] + .03, h[2] + .09); G.quaternion.set(...qax(1, 0, 0, pt)); }
      else { const h = this.X[14], r = this.G[14]; G.position.set(...vadd(h, qrot(r, [0, -.07, .02]))); G.quaternion.set(...qmul([], r, qax(1, 0, 0, wk === 'club' ? 1.1 : 1.25))); }
      G.visible = true;
    } else G.visible = false;
    if (this.punch > 0) { const q = Math.sin(clamp(this.punch, 0, 1) * Math.PI), y = this.X[4][1]; this.turn(3, 0, 1, 0, .5 * q); this.fkAll(); this.limb(12, 13, 14, [.02, y - .02, .62], [-1, -.5, 0], q); }
    // 시선, 숨, 눈 깜빡임, 말하는 입
    if (m.look !== undefined) { this.lk = damp(this.lk || 0, clamp(m.look, -1.1, 1.1), 5, dt); } else this.lk = damp(this.lk || 0, 0, 4, dt); if (Math.abs(this.lk) > .01) { this.fkAll(); this.turn(4, 0, 1, 0, this.lk * .4); this.fkAll(); this.turn(5, 0, 1, 0, this.lk * .6); }
    this.blink -= dt; if (this.blink < 0) this.blink = rnd(2, 6); this.lq[23] = qax(1, 0, 0, this.blink < .13 ? .52 : 0); this.lq[22] = qax(1, 0, 0, m.talk ? (.04 + .1 * Math.abs(Math.sin(this.t * 9) * Math.sin(this.t * 5.3 + 1))) : 0); const gr = wk && G.visible ? 1 : v > 2.5 ? .7 : .18; this.lq[10] = qax(0, 0, 1, -gr * 1.2); this.lq[15] = qax(0, 0, 1, gr * 1.2);
    const B = this.B; B[0].position.set(this.off[0][0] + this.pel[0], this.off[0][1] + this.pel[1], this.off[0][2] + this.pel[2]); for (let i = 0; i < HN; i++) { const q = this.lq[i]; B[i].quaternion.set(q[0], q[1], q[2], q[3]); }
  }
}
initClips();
