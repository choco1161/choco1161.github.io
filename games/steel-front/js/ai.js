// 길찾기와 봇
import * as THREE from 'three';
import { clamp, rand, wrapPi, pick } from './util.js';
import { POINTS, PLAY } from './world.js';
const n = 200, CS = 7, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ix = v => clamp((v + 700) / CS | 0, 0, n - 1), cx = i => i * CS - 700 + CS / 2;
export class Nav {
  constructor(G) { this.G = G; this.c = new Float32Array(n * n); this.g = new Float32Array(n * n); this.from = new Int32Array(n * n); this.st = new Int32Array(n * n); this.run = 0; this.refresh(-700, -700, 700, 700); }
  refresh(x0, z0, x1, z1) {
    const { world: W, bld: B } = this.G; for (let j = ix(z0); j <= ix(z1); j++) for (let i = ix(x0); i <= ix(x1); i++) { const x = cx(i), z = cx(j), k = j * n + i; if (Math.abs(x) > PLAY - 8 || Math.abs(z) > PLAY - 8) { this.c[k] = 0; continue; }
      const D = W.deckAt(x, z); if (D) { this.c[k] = D.spans[clamp((z - D.z0) / 22 | 0, 0, 5)].state === 'broken' ? 0 : .7; continue; }
      const h = W.h(x, z); if (h < -1.2) { this.c[k] = 0; continue; } const m = W.maskAt(x, z); let c = 1 + (1 - m[0]) * .75 + m[2] * .5; if (h < 0) c += 1; const s = Math.max(Math.abs(W.h(x + 4, z) - W.h(x - 4, z)), Math.abs(W.h(x, z + 4) - W.h(x, z - 4))) / 8; if (s > .6) c = 0; else c += s * 4;
      if (c) for (const b of B.list) { if (!b.alive) { continue; } const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hx + 3 && Math.abs(dx * b.s + dz * b.c) < b.hz + 3) { c = 0; break; } }
      if (c) for (const p of B.props) if (p.alive && p.k !== 'mark' && Math.abs(x - p.x) < p.r + 3 && Math.abs(z - p.z) < p.r + 3) { c = p.k === 'sand' || p.k === 'truck' ? c + 3 : 0; if (!c) break; }
      if (c) for (const q of B.mines) if (q.live && Math.abs(x - q.x) < 6 && Math.abs(z - q.z) < 6) { c += 40; break; } this.c[k] = c; }
  }
  free(k) { if (this.c[k]) return k; const x = k % n, y = k / n | 0; for (let r = 1; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < n && b < n && this.c[b * n + a]) return b * n + a; } return k; }
  path(ax, az, bx, bz) {
    const s = this.free(ix(az) * n + ix(ax)), e = this.free(ix(bz) * n + ix(bx)), run = ++this.run, H = [], F = [], g = this.g, st = this.st, ex = e % n, ey = e / n | 0, hh = k => Math.hypot(k % n - ex, (k / n | 0) - ey);
    const push = (k, f) => { let i = H.length; H.push(k); F.push(f); while (i) { const p = i - 1 >> 1; if (F[p] <= f) break; H[i] = H[p]; F[i] = F[p]; i = p; } H[i] = k; F[i] = f; }, pop = () => { const r = H[0], k = H.pop(), f = F.pop(), L = H.length; if (L) { let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && F[c + 1] < F[c]) c++; if (F[c] >= f) break; H[i] = H[c]; F[i] = F[c]; i = c; } H[i] = k; F[i] = f; } return r; };
    g[s] = 0; st[s] = run; this.from[s] = -1; push(s, hh(s)); let it = 0, ok = false; while (H.length && it++ < 30000) { const k = pop(); if (k === e) { ok = true; break; } if (st[k] === -run) continue; const gk = g[k]; st[k] = -run; const x = k % n, y = k / n | 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { if (!i && !j) continue; const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= n || b >= n) continue; const q = b * n + a, c = this.c[q]; if (!c || st[q] === -run) continue; if (i && j && (!this.c[y * n + a] || !this.c[b * n + x])) continue; const v = gk + c * (i && j ? 1.414 : 1); if (st[q] !== run || v < g[q]) { st[q] = run; g[q] = v; this.from[q] = k; push(q, v + hh(q)); } } }
    if (!ok) return null; const P = []; for (let k = e; k >= 0; k = this.from[k]) P.push([cx(k % n), cx(k / n | 0)]); P.reverse(); return P.length ? P : null;
  }
}
export class Bot {
  constructor(t, G) { this.t = t; this.G = G; this.reset(); }
  reset() { this.path = null; this.i = 0; this.think = rand(.4); this.goal = null; this.tgt = null; this.seen = 0; this.err = V(); this.rev = 0; this.mark = V(1e5); this.stuck = 0; this.hold = 0; this.react = 0; this.bt = null; this.side = Math.random() < .5 ? 1 : -1; }
  pickGoal() { const t = this.t, G = this.G, L = G.points.map(p => { const d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z), al = G.tanks.filter(o => o !== t && !o.dead && o.team === t.team && o.bot?.goal === p).length; return [p, d * .6 + (p.own === t.team ? 330 : 0) + al * 170 + rand(150) - (p.id === 'C' ? 60 : 0)]; }).sort((a, b) => a[1] - b[1]); this.goal = L[0][0]; this.route(); }
  route() { const t = this.t, a = rand(6.28), r = rand(4, 17); this.path = this.G.nav.path(t.pos.x, t.pos.z, this.goal.x + Math.cos(a) * r, this.goal.z + Math.sin(a) * r); this.i = 1; this.hold = 0; }
  sees(o) { const t = this.t, G = this.G, d = t.pos.distanceTo(o.pos); if (d > 420 || o.under) return false; const A = V(t.pos.x, t.pos.y + 2.2, t.pos.z), B = V(o.pos.x, o.pos.y + 1.6, o.pos.z); return !G.fx.screened(A, B) && G.clear(A, B); }
  update(dt) {
    const t = this.t, G = this.G, D = G.diff; t.thr = t.str = 0; if (t.dead) return; if ((this.think -= dt) < 0) { this.think = rand(.35, .55);
      let best = null, bs = 1e9; for (const o of G.tanks) if (o.team !== t.team && !o.dead && o.prot < 0) { const d = t.pos.distanceTo(o.pos), s = d + (o === this.tgt ? -40 : 0) + (o.player ? D.focus : 0); if (s < bs && this.sees(o)) { bs = s; best = o; } } if (best !== this.tgt) { this.tgt = best; this.seen = 0; this.react = rand(D.react * .7, D.react * 1.4); }
      if (!this.goal || this.goal.own === t.team && this.hold > 9 || !this.path) this.pickGoal();
      if (!best) { this.bt = this.bt?.alive ? this.bt : null; if (!this.bt && Math.random() < .3) for (const b of G.bld.list) if (b.alive && b.team !== t.team && Math.hypot(b.x - t.pos.x, b.z - t.pos.z) < 130 && Math.random() < .3) { this.bt = b; break; } }
      if (t.hp < t.S.hp * .42 && t.smokeN && G.time - t.lastHit < 2) G.useSmoke(t); if (t.cdE < 0 && best && Math.random() < .25) G.useE(t, best); if (t.cdF < 0 && Math.random() < .12 && (t.S.f.k === 'boost' ? !best : best) && t.S.f.k !== 'kneel') G.useF(t);
      if (Math.hypot(t.pos.x - this.mark.x, t.pos.z - this.mark.z) > 2.5) { this.mark.copy(t.pos); this.stuck = 0; } }
    // 이동
    const inG = this.goal && Math.hypot(this.goal.x - t.pos.x, this.goal.z - t.pos.z) < 20; if (inG) this.hold += dt; const fight = this.tgt && t.pos.distanceTo(this.tgt.pos) < 330; let halt = inG || fight && t.load < .8 && t.ammo.ap > 0 && this.seen < 4.5; if (t.pos.y > 5.5 && G.world.deckAt(t.pos.x, t.pos.z)) halt = false;
    if (this.rev > 0) { this.rev -= dt; t.thr = -1; t.str = this.side * .8; if (this.rev <= 0) this.route(); }
    else if (this.path && !halt) { let p = this.path[Math.min(this.i, this.path.length - 1)]; while (this.i < this.path.length - 1 && Math.hypot(p[0] - t.pos.x, p[1] - t.pos.z) < 7.5) p = this.path[++this.i]; const q = this.path[Math.min(this.i + 1, this.path.length - 1)], e = wrapPi(Math.atan2((p[0] + q[0]) / 2 - t.pos.x, (p[1] + q[1]) / 2 - t.pos.z) - t.yaw); t.str = clamp(e * 2.4, -1, 1); t.thr = Math.abs(e) > 1.1 ? .12 : clamp(1.15 - Math.abs(e) * .85, .3, 1); this.stuck += dt; if (this.stuck > 2.6) { this.stuck = 0; this.rev = rand(1.1, 2); this.side = -this.side; } if (t.block === '교량이 끊겼습니다') this.route(); }
    else if (fight || inG) { this.stuck = 0; if (this.tgt) { const e = wrapPi(Math.atan2(this.tgt.pos.x - t.pos.x, this.tgt.pos.z - t.pos.z) - t.yaw); if (Math.abs(e) > .3) t.str = clamp(e, -.7, .7); } }
    // 조준과 사격
    if (this.tgt && !this.tgt.dead) { const o = this.tgt, d = t.pos.distanceTo(o.pos); this.seen += dt; const e = (D.err * Math.exp(-this.seen / D.settle) + .5) * clamp(d / 130, .5, 2.4); if (!this.et || (this.et -= dt) < 0) { this.et = .7; this.err.set(rand(-1, 1), rand(-.45, .5), rand(-1, 1)); } const sp = t.S.sp && t.ammo.sp > 0 && d > 90 && this.useSp; t.sel = sp ? 'sp' : t.ammo.ap ? 'ap' : 'he'; const v = sp ? 150 : 1000; t.aim.set(o.pos.x + o.vel.x * d / v, o.pos.y + 1.25, o.pos.z + o.vel.z * d / v).addScaledVector(this.err, e); if (t.load <= 0 && this.seen > this.react && t.err < .012 + 1.2 / d) { G.fire(t); this.react = this.seen + rand(.1, D.react); this.useSp = Math.random() < .3; } }
    else if (this.bt) { t.sel = t.ammo.he > 4 ? 'he' : 'ap'; t.aim.set(this.bt.x, this.bt.y + Math.min(this.bt.H * .3, 6) + 1, this.bt.z); if (t.load <= 0 && t.err < .02 && t.ammo.he > 4 && G.clear(V(t.pos.x, t.pos.y + 2.2, t.pos.z), t.aim, true)) { G.fire(t); if (Math.random() < .4) this.bt = null; } else if (Math.random() < dt * .12) this.bt = null; }
    else { const p = this.path?.[Math.min(this.i + 5, this.path.length - 1)]; if (p) t.aim.lerp(V(p[0], t.pos.y + 2, p[1]), Math.min(1, dt * 2)); }
  }
}
