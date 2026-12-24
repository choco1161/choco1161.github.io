// 전차 한 대의 움직임, 포탑, 사격, 피격
import * as THREE from 'three';
import { clamp, lerp, rand, wrapPi, approach, segBox, sstep } from './util.js';
import { SPECS, makeTank, burn } from './models.js';
import { PLAY } from './world.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = s => new THREE.Color(s);
const a = V(), b = V(), c = V(), d = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), HAZE = C('#77736c'), DUSTC = C('#a8977c');
export const AMMO = { ap: { name: '날탄', v: 1150 }, he: { name: '다목적 고폭탄', v: 720 }, kstam: { name: 'K-STAM', v: 120 }, atgm: { name: '불새', v: 150 } };

export class Tank {
  constructor(G, id, team, name, player) { this.G = G; this.id = id; this.S = SPECS[id]; this.team = team; this.name = name; this.player = player; this.M = makeTank(id); this.pos = V(); this.vel = V(); this.aim = V(0, 0, 0); this.fwd = V(0, 0, 1); this.gdir = V(0, 0, 1); this.gpos = V(); G.scene.add(this.M.root); this.score = { k: 0, d: 0, b: 0, c: 0 }; this.dead = true; this.M.root.visible = false; }
  remove() { this.G.scene.remove(this.M.root); for (const p of this.M.parts) p.dispose(); }
  spawn(x, z, yaw) {
    if (this.wrecked) { this.remove(); this.M = makeTank(this.id); this.G.scene.add(this.M.root); this.wrecked = false; }
    Object.assign(this, { yaw, speed: 0, ty: 0, gp: 0, hp: this.S.hp, dead: false, load: 1, sel: 'ap', ammo: { ap: 22, he: 18, sp: this.S.sp?.n || 0 }, smokeN: 2, cdE: 0, cdF: 0, eT: 0, fT: 0, trackT: 0, kneel: false, apsN: 0, passive: this.id === 'cm2' ? 1 : 0, samT: 0, lock: null, prot: 4, lastHit: -99, rec: 0, sp: 0, spV: 0, thr: 0, str: 0, mk: 0, heat: 0, mgT: 0, agl: 0, fireT: null, kd: 0, block: '', wadeT: 0, supT: 0 });
    this.pos.set(x, this.G.world.ground(x, z, 9), z); this.fwd.set(Math.sin(yaw), 0, Math.cos(yaw)); this.aim.copy(this.pos).addScaledVector(this.fwd, 200); this.M.root.visible = true; this.pose(1, true);
  }
  get vmax() { return this.S.v * (this.S.f.k === 'boost' && this.fT > 0 ? 1.35 : 1); }
  get reload() { return this.S.reload * (this.S.f.k === 'rush' && this.fT > 0 ? .55 : 1); }
  get under() { return this.pos.y < -1.7; }
  step(dt) {
    const G = this.G, W = G.world, S = this.S, mk = W.maskAt(this.pos.x, this.pos.z); this.prot -= dt; this.load = Math.max(0, this.load - dt); this.cdE -= dt; this.cdF -= dt; this.trackT -= dt; this.samT -= dt; this.heat = Math.max(0, this.heat - dt * .35);
    if (this.eT > 0) this.eT -= dt; if (this.fT > 0) this.fT -= dt;
    // 기동
    const h0 = W.h(this.pos.x, this.pos.z), deck = this.pos.y > 5.5 && W.deckAt(this.pos.x, this.pos.z); let surf = deck ? 1 : lerp(.76, 1, Math.max(mk[0], mk[1] * .6)); if (mk[2] > .3) surf = .68; if (!deck && h0 < -.2) surf = h0 < -1.4 ? .3 : .5; this.surf = surf;
    const boost = S.f.k === 'boost' && this.fT > 0, broken = this.trackT > 0; let want = this.thr > 0 ? this.thr * this.vmax * surf : this.thr * S.rev * surf; if (broken) want = 0; if (this.kneel) want *= .35;
    const brake = want * this.speed < 0 || Math.abs(want) < Math.abs(this.speed); const pv = this.speed; this.speed = approach(this.speed, want, dt * (brake ? (Math.abs(this.thr) < .05 ? 7 : 13) : S.acc * (boost ? 1.8 : 1) * (1.25 - .75 * Math.abs(this.speed) / this.vmax)));
    const tr = (broken ? .12 : 1) * S.turn * (1.12 - .4 * Math.min(1, Math.abs(this.speed) / S.v)) * (surf < .6 ? .65 : 1), dy = this.str * tr * dt * (this.speed < -.5 ? -1 : 1); this.yaw = wrapPi(this.yaw + dy); this.ty = wrapPi(this.ty - dy); this.turning = this.str * tr;
    this.fwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const sg = Math.sign(this.speed) || 1; this.block = '';
    const g1 = W.ground(this.pos.x + this.fwd.x * 3 * sg, this.pos.z + this.fwd.z * 3 * sg, this.pos.y + 1), grade = (g1 - this.pos.y) / 3; if (grade > .12 && Math.abs(this.speed) > 1) { this.speed *= 1 - clamp(grade - .12, 0, .8) * dt * 2.6; if (grade > .72) { this.speed *= .8; this.block = '경사가 너무 가파릅니다'; } }
    const mv = this.speed * dt, ox = this.pos.x, oz = this.pos.z, chk = (x, z) => this.can(x, z, sg);
    let nx = ox + this.fwd.x * mv, nz = oz + this.fwd.z * mv; if (Math.abs(mv) > 1e-5) { let r = chk(nx, nz); if (r) { if (!chk(nx, oz)) nz = oz; else if (!chk(ox, nz)) nx = ox; else { nx = ox; nz = oz; this.speed *= .5; } if (Math.abs(this.speed) > .6 || Math.abs(this.thr) > .1) this.block = r; this.speed *= .96; } } this.pos.x = nx; this.pos.z = nz;
    const D = this.pos.y > 5.5 && W.deckAt(nx, nz); if (D && nz > D.z0 + 2 && nz < D.z1 - 2) { this.pos.x = clamp(nx, D.x - 3.7, D.x + 3.7); const s = D.spans[clamp((nz - D.z0) / 22 | 0, 0, 5)]; if (s.state === 'broken') { G.kill(this, this.lastBy, '교량 붕괴'); return; } }
    // 충돌
    let hit = 0; for (const o of [2, -1.9]) { a.set(this.pos.x + this.fwd.x * o, this.pos.y, this.pos.z + this.fwd.z * o); b.copy(a); hit = Math.max(hit, G.bld.push(a, 1.75, this.speed, this.fwd, this)); this.pos.x += a.x - b.x; this.pos.z += a.z - b.z; }
    if (hit) this.speed *= 1 - Math.min(1, hit) * Math.min(1, dt * (hit >= 1 ? 9 : 3)); if (hit >= 1 && Math.abs(this.thr) > .5 && Math.abs(this.speed) < 2) this.block ||= '장애물에 막혔습니다';
    for (const t of G.tanks) { if (t === this || (!t.M.root.visible) || Math.abs(t.pos.y - this.pos.y) > 3) continue; for (const o of [1.9, -1.9]) for (const u of [1.9, -1.9]) { const dx = this.pos.x + this.fwd.x * o - t.pos.x - t.fwd.x * u, dz = this.pos.z + this.fwd.z * o - t.pos.z - t.fwd.z * u, L = Math.hypot(dx, dz); if (L < 3.4 && L > .01) { const k = (3.4 - L) / L * .5; this.pos.x += dx * k; this.pos.z += dz * k; if (!t.dead) { t.pos.x -= dx * k * .7; t.pos.z -= dz * k * .7; } if (Math.abs(this.speed) > 7 && !G.audio.thr('ram' + this.name, 700)) { G.audio.crash(this.pos); if (!t.dead && t.team !== this.team) G.damage(t, Math.abs(this.speed) * 5, this, 'ram'); } this.speed *= .93; } } }
    W.near(this.pos.x + this.fwd.x * 1.6 * sg, this.pos.z + this.fwd.z * 1.6 * sg, 2.1, t => { if (Math.abs(this.speed) > 1) { W.knock(t, Math.atan2(this.fwd.x * sg, this.fwd.z * sg), .5 + Math.abs(this.speed) * .1); this.speed *= .93; G.audio.crash(this.pos); } });
    for (const n of G.bld.mines) if (n.live && (n.x - this.pos.x) ** 2 + (n.z - this.pos.z) ** 2 < 9) { const l = (n.x - this.pos.x) * this.fwd.x + (n.z - this.pos.z) * this.fwd.z, w = Math.abs((n.x - this.pos.x) * this.fwd.z - (n.z - this.pos.z) * this.fwd.x); if (Math.abs(l) < 3 && w < 1.9) { G.blast(V(n.x, h0 + .2, n.z), 2, 30, null); this.trackT = 7; G.damage(this, 260, null, 'mine'); if (this.player) G.note('지뢰 폭발. 궤도 손상, 7초간 이동 불가', 1); } }
    // 자세와 현가
    const acc = (this.speed - pv) / dt; this.spV += (-this.sp * 95 - this.spV * 9 - clamp(acc, -14, 14) * .055) * dt; this.sp += this.spV * dt; this.pose(dt); if (this.dead) return;
    const tl = (this.speed - this.turning * 1.6) * dt, trr = (this.speed + this.turning * 1.6) * dt; this.near = G.cam.position.distanceToSquared(this.pos) < 32000; if (this.near && Math.abs(tl) + Math.abs(trr) > 1e-4) this.M.setTracks(tl, trr);
    // 포탑
    this.aimGun(dt);
    // 궤도 자국과 먼지
    this.mk += Math.abs(this.speed) * dt + Math.abs(this.turning) * dt * 1.5; if (this.mk > 1.05) { this.mk = 0; const dry = this.pos.y > .4; if (this.near && dry && !deck) for (const s of [1, -1]) { const x = this.pos.x - this.fwd.x * 2.4 + this.fwd.z * s * this.M.h.w * .4, z = this.pos.z - this.fwd.z * 2.4 - this.fwd.x * s * this.M.h.w * .4; G.fx.decal(x, z, .62, 1.15, this.yaw, 1, .5 - mk[0] * .28, HAZE.clone().set('#2b2118')); if (Math.abs(this.speed) > 4 && Math.random() < .8) G.fx.puff(V(x, this.pos.y + .3, z), V(rand(-.8, .8), rand(.5, 1.4), rand(-.8, .8)), .5, rand(1.5, 2.8), rand(1, 2.2), DUSTC, clamp(Math.abs(this.speed) / 34, .1, .5) * (.5 + mk[1] * .4 + mk[0] * .25), { drag: 1.4, gy: .2 }); } else if (!dry && this.near) for (const s of [1, -1]) G.fx.puff(V(this.pos.x + this.fwd.x * 3 * sg + this.fwd.z * s * 1.5, .1, this.pos.z + this.fwd.z * 3 * sg - this.fwd.x * s * 1.5), V(this.fwd.z * s * 3, rand(1.5, 3.4), -this.fwd.x * s * 3), .3, 1.4, .8, C('#dfe6e4'), .5, { gy: -8 }); }
    if (this.near && this.thr && Math.random() < dt * 9) { a.set(0, 1.35, -this.M.F - .2); this.M.body.localToWorld(a); G.fx.puff(a.clone(), V(-this.fwd.x * 1.5, 1, -this.fwd.z * 1.5), .22, 1.2, .9, C('#55524e'), .22, { drag: 1 }); }
    if (this.hp < this.S.hp * .3 && this.near && Math.random() < dt * 9) { a.set(rand(-.6, .6), 1.6, -this.M.F + 1.3); this.M.body.localToWorld(a); G.fx.puff(a.clone(), V(.3, 2.4, .2), .5, 2.4, 2.4, C('#24211f'), .5, { gy: .3, drag: .3 }); }
    if (this.agl > 0 && (this.aglT = (this.aglT || 0) - dt) <= 0) { this.aglT = .16; this.agl--; G.shoot(this, 'agl'); }
    if (this.fireT) { this.fireT.t -= dt; if (this.fireT.t < 0) this.fireT = null; else G.damage(this, 16 * dt, this.fireT.by, 'fire'); }
  }
  can(x, z, sg) {
    const W = this.G.world; if (Math.abs(x) > PLAY || Math.abs(z) > PLAY) return '작전구역을 벗어날 수 없습니다'; const D = this.pos.y > 5.2 && W.deckAt(x + this.fwd.x * 3.7 * sg, z + this.fwd.z * 3.7 * sg); if (D) { const s = D.spans[clamp((z + this.fwd.z * 3.7 * sg - D.z0) / 22 | 0, 0, 5)]; if (s.state === 'broken') return '교량이 끊겼습니다'; }
    if (this.pos.y > 5.2 && W.deckAt(x, z)) return ''; const dep = -W.h(x + this.fwd.x * 1.2 * sg, z + this.fwd.z * 1.2 * sg); if (dep > 1.45 && !this.S.wade && dep > -W.h(this.pos.x, this.pos.z) + .02) return '수심이 깊어 건널 수 없습니다'; return '';
  }
  pose(dt, snap) {
    const W = this.G.world, y = this.pos.y + .9, f = this.fwd, P = (o, s) => W.ground(this.pos.x + f.x * o + f.z * s, this.pos.z + f.z * o - f.x * s, y), A = P(2.5, 1.3), B = P(2.5, -1.3), Cc = P(-2.5, 1.3), D = P(-2.5, -1.3), mid = P(0, 0); let gy = Math.max((A + B + Cc + D) / 4, mid - .25);
    if (snap) this.pos.y = gy; else if (gy < this.pos.y - .5) { this.kd = (this.kd || 0) + 14 * dt; this.pos.y = Math.max(gy, this.pos.y - this.kd * dt); if (this.pos.y === gy && this.kd > 5) { this.spV -= this.kd * .12; this.G.audio.crash(this.pos); } } else { this.kd = 0; this.pos.y = lerp(this.pos.y, gy, 1 - Math.exp(-16 * dt)); }
    a.set(f.x * 5, (A + B - Cc - D) / 2, f.z * 5).normalize(); b.set(f.z * 2.6, (A + Cc - B - D) / 2, -f.x * 2.6).normalize(); c.crossVectors(a, b).normalize(); b.crossVectors(c, a); m.makeBasis(b, c, a); q.setFromRotationMatrix(m); const R = this.M.root; snap ? R.quaternion.copy(q) : R.quaternion.slerp(q, 1 - Math.exp(-11 * dt)); R.position.copy(this.pos);
    this.kn = lerp(this.kn || 0, this.kneel ? 1 : 0, 1 - Math.exp(-4 * dt)); this.M.body.position.y = -.2 * this.kn + Math.sin(this.G.time * 31 + this.pos.x) * .0025 * (1 + Math.abs(this.speed) * .35); this.M.body.rotation.x = this.sp + .03 * this.kn; this.vel.set(f.x * this.speed, 0, f.z * this.speed); R.updateMatrixWorld();
  }
  aimGun(dt) {
    const M = this.M; M.gun.getWorldPosition(this.gpos); let tgt = this.aim; const k = this.sel === 'sp' ? this.S.sp?.k : this.sel, v = AMMO[k]?.v || 900;
    d.copy(tgt).sub(this.gpos); const L = Math.max(d.length(), 8); let up = 0; if (k === 'ap' || k === 'he') up = Math.asin(clamp(9.8 * L / (v * v), 0, .5)) / 2; if (k === 'kstam') up = .16; if (k === 'atgm') up = .015;
    d.normalize(); M.body.getWorldQuaternion(q).invert(); d.applyQuaternion(q); const wy = Math.atan2(d.x, d.z), wp = Math.atan2(d.y, Math.hypot(d.x, d.z)) + up; const e = wrapPi(wy - this.ty), r = this.S.trav * dt * (this.lock ? 1.5 : 1); this.ty = wrapPi(this.ty + clamp(e * Math.min(1, dt * 18), -r, r)); const pd = wp - this.gp, pr = .75 * dt; this.gp = clamp(this.gp + clamp(pd * Math.min(1, dt * 18), -pr, pr), -.16, .36);
    this.err = Math.hypot(wrapPi(wy - this.ty), wp - this.gp); this.traverse = Math.abs(e); M.tur.rotation.y = this.ty; M.gun.rotation.x = -this.gp; this.rec = lerp(this.rec, 0, 1 - Math.exp(-5.5 * dt)); M.rec.position.z = -this.rec; M.tur.updateMatrixWorld(true); M.gun.getWorldDirection(this.gdir);
  }
  muzzle(o = V()) { return this.M.gun.localToWorld(o.set(0, 0, this.M.muzzle)); }
  kick(k) { this.rec = .42; const f = Math.cos(this.ty); this.spV += -f * k * (this.kneel ? .5 : 1); }
  // 선분과 전차의 교차
  ray(o, dd) {
    if (this.pos.distanceToSquared(o) > (dd.length() + 7) ** 2 + 60) return null; let best = null; const t = (obj, mn, mx, part) => { m.copy(obj.matrixWorld).invert(); a.copy(o).applyMatrix4(m); b.copy(dd).transformDirection(m).multiplyScalar(dd.length()); const h = segBox(a, b, mn, mx); if (h && (!best || h.t < best.t)) { const n = V().setComponent(Math.max(h.ax, 0), h.sg || 1), cs = Math.abs(b.dot(n)) / (b.length() || 1); best = { t: h.t, ax: h.ax, sg: h.sg, cs, part, n: n.transformDirection(obj.matrixWorld), ly: a.y + b.y * h.t, tank: this }; } };
    const M = this.M, h = M.h, T = M.tu; if (this.tossed !== true) t(M.tur, V(-T.W, 0, -T.R), V(T.W, T.H, T.F), 'tur'); t(M.body, V(-h.w / 2, .15, -M.F), V(h.w / 2, h.top + .1, M.F), 'hull'); return best;
  }
  die() { this.dead = true; this.wrecked = true; this.speed = 0; burn(this.M); }
}
