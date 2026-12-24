// 외부 이미지 없이 만드는 PBR 재질용 텍스처
import * as THREE from 'three';
import { fbm, noise, clamp, lerp, sstep, rng } from './util.js';

const S = 512, M = S - 1, F = {};
function field(oct, per, seed) { const a = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) a[y * S + x] = fbm(x / S * per, y / S * per, oct, seed, per); return a; }
function cells(n, seed) { // 반복되는 보로노이: 자갈과 바위 균열
  const r = rng(seed), p = []; for (let i = 0; i < n * n; i++) p.push([(i % n + r()) / n * S, ((i / n | 0) + r()) / n * S, r()]);
  const a = new Float32Array(S * S), id = new Float32Array(S * S), c = S / n;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let d1 = 1e9, d2 = 1e9, k = 0; const cx = x / c | 0, cy = y / c | 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = p[((cy + j + n) % n) * n + (cx + i + n) % n]; let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; k = q[2]; } else if (d < d2) d2 = d; }
    a[y * S + x] = clamp((d2 - d1) / c, 0, 1); id[y * S + x] = k; }
  return [a, id];
}
export let aniso = 8; export const setAniso = v => aniso = v;
function tex(data, srgb, w = S, h = S) { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
// fn(i,x,y) -> [r,g,b,높이,거칠기]
function make(fn, bump = 2) {
  const c = new Uint8Array(S * S * 4), n = new Uint8Array(S * S * 4), r = new Uint8Array(S * S * 4), h = new Float32Array(S * S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const v = fn(i, x, y); c[i * 4] = clamp(v[0], 0, 255); c[i * 4 + 1] = clamp(v[1], 0, 255); c[i * 4 + 2] = clamp(v[2], 0, 255); c[i * 4 + 3] = clamp(v[3] * 255, 0, 255); h[i] = v[3]; r[i * 4 + 1] = clamp((v[4] ?? .9) * 255, 0, 255); r[i * 4 + 3] = 255; }
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const dx = (h[y * S + (x - 1 & M)] - h[y * S + (x + 1 & M)]) * bump, dy = (h[(y - 1 & M) * S + x] - h[(y + 1 & M) * S + x]) * bump, l = Math.hypot(dx, dy, 1); n[i * 4] = (dx / l * .5 + .5) * 255; n[i * 4 + 1] = (dy / l * .5 + .5) * 255; n[i * 4 + 2] = (1 / l * .5 + .5) * 255; n[i * 4 + 3] = 255; }
  return { map: tex(c, true), normalMap: tex(n), roughnessMap: tex(r) };
}
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const T = {};
export async function buildTextures(tick) {
  F.a = field(6, 4, 1); await tick(); F.b = field(5, 16, 9); F.c = field(3, 90, 20); await tick();
  [F.v, F.vi] = cells(14, 5); [F.g, F.gi] = cells(44, 6); await tick();
  const at = (f, x, y, k = 1) => f[(y * k & M) * S + (x * k & M)];
  T.grass = make((i, x, y) => { const s = F.c[i], b = F.b[i], a = F.a[i], bl = at(F.c, x * 3, y, 1); const c = mix(mix([66, 70, 40], [124, 116, 74], sstep(.35, .68, b)), [92, 78, 50], sstep(.56, .72, a) * .7); const k = .55 + s * .55 + bl * .35; return [c[0] * k, c[1] * k, c[2] * k, s * .6 + bl * .4, .95]; }, 3);
  T.dirt = make((i) => { const g = F.g[i], p = F.gi[i] > .62 ? sstep(0, .35, g) : 0, a = F.a[i], s = F.c[i]; const c = mix(mix([98, 78, 56], [136, 112, 84], a), [150, 142, 130], p * .7), k = .62 + s * .6; return [c[0] * k, c[1] * k, c[2] * k, s * .35 + p * .55 + a * .3, .96]; }, 3);
  await tick();
  T.rock = make((i, x, y) => { const v = F.v[i], a = F.a[i], b = F.b[i], cr = sstep(0, .12, v); const k = (.5 + b * .7) * (.55 + .45 * cr); const c = mix([122, 114, 102], [150, 140, 124], a); return [c[0] * k, c[1] * k, c[2] * k, cr * .5 + b * .8 + F.vi[i] * .4, .9]; }, 4);
  T.asphalt = make((i) => { const g = F.gi[i], a = F.a[i], s = F.c[i], cr = sstep(.494, .5, a) * sstep(.506, .5, a) * sstep(.5, .6, F.b[i]); const k = 58 + g * 16 + a * 22 + s * 24 - cr * 34; return [k * 1.02, k, k * .96, g * .4 + s * .4 - cr * .8, .82 + a * .12]; }, 2);
  await tick();
  T.plaster = make((i, x, y) => { const a = F.a[i], b = F.b[i], s = F.c[i], cr = sstep(.495, .5, b) * sstep(.505, .5, b) * sstep(.56, .64, a), str = at(F.c, x, y / 32 | 0, 1); const k = 238 - sstep(.5, .75, a) * 48 - (1 - str) * 22 + s * 16 - cr * 60; return [k, k * .985, k * .955, s * .25 - cr * .3 + a * .1, .88]; }, 2);
  T.concrete = make((i, x, y) => { const a = F.a[i], b = F.b[i], s = F.c[i], line = (y % 128 < 3 || x % 256 < 3) ? 1 : 0, hole = Math.hypot((x % 128) - 64, (y % 128) - 64) < 5 ? 1 : 0; const k = 158 + a * 60 - 30 + s * 22 - b * 26 - line * 34 - hole * 50; return [k, k * .98, k * .94, s * .3 - line * .6 - hole * .8 + a * .2, .9]; }, 2);
  await tick();
  T.brick = make((i, x, y) => { const bh = 32, bw = 64, r = y / bh | 0, xx = (x + (r & 1) * 32) & M, mx = xx % bw, my = y % bh, m = (mx < 4 || my < 4) ? 1 : 0, id = noise(xx / bw | 0, r, 3), s = F.c[i], a = F.a[i]; const c = m ? [156, 148, 136] : mix([150, 92, 74], [178, 122, 98], id), k = .66 + s * .4 + a * .15; return [c[0] * k, c[1] * k, c[2] * k, m ? .1 : .6 + s * .25, .92]; }, 3);
  T.roof = make((i, x, y) => { const r = y / 32 | 0, u = ((x + (r & 1) * 16) % 32) / 32, v = (y % 32) / 32, hh = Math.sin(u * Math.PI) * .6 + v * .5, s = F.c[i], a = F.a[i], k = (.45 + hh * .55) * (.75 + s * .4) * (.8 + a * .4); return [215 * k, 212 * k, 208 * k, hh + s * .1, .8]; }, 3);
  await tick();
  // 전차 도장: 4색 위장, 먼지와 긁힘
  const camo = (cs, th, dust) => make((i, x, y) => {
    const a = F.a[i], b = at(F.a, x + 190, y + 77, 1), s = F.c[i], e = F.b[i];
    let c = cs[0]; if (a > th[0]) c = cs[1]; if (b > th[1]) c = cs[2]; if (a < th[2] && cs[3]) c = cs[3];
    const line = (x % 256 < 2 || y % 171 < 2) ? 1 : 0, bolt = Math.hypot((x % 64) - 32, (y % 171) - 8) < 2.6 ? 1 : 0, scr = sstep(.7, .78, s) * sstep(.52, .62, e);
    c = mix(c, [146, 126, 96], sstep(.40, .72, e * .45 + a * .55) * dust); c = mix(c, [118, 116, 110], scr * .5); const k = (.93 + s * .12) * (1 - line * .45);
    return [c[0] * k, c[1] * k, c[2] * k, s * .12 - line * .7 + bolt * .7, .62 + s * .22 + e * .12 - scr * .2];
  }, 2.2);
  T.camoS = camo([[74, 84, 54], [92, 74, 54], [38, 40, 36], [118, 112, 80]], [.56, .575, .40], .34);
  T.camoS1 = camo([[70, 80, 52], [88, 70, 52], [40, 42, 38], [104, 100, 72]], [.54, .59, .39], .42);
  await tick();
  T.camoN2 = camo([[164, 146, 104], [112, 104, 66], [140, 112, 76], null], [.57, .60, 0], .3);
  T.camoN = camo([[86, 92, 58], [124, 108, 70], [58, 64, 44], null], [.56, .59, 0], .4);
  await tick();
  T.steel = make((i) => { const s = F.c[i], a = F.a[i], b = F.b[i], ru = sstep(.5, .66, b); const c = mix([72, 72, 70], [104, 74, 52], ru * .6), k = .7 + s * .5; return [c[0] * k, c[1] * k, c[2] * k, s * .4 + ru * .2, .5 + ru * .4 + a * .1]; }, 2);
  T.rubble = make((i) => { const v = sstep(0, .3, F.v[i]), g = sstep(0, .3, F.g[i]), id = F.vi[i], s = F.c[i], big = id > .45 ? v : g * .5; const c = id > .8 ? [150, 92, 72] : [152, 146, 136], k = (.3 + big * .55) * (.7 + s * .5); return [c[0] * k, c[1] * k, c[2] * k, big + id * .5 * v + s * .1, .96]; }, 5);
  await tick();
  T.water = make((i, x, y) => { const h = F.b[i] * .6 + at(F.a, x, y, 2) * .5; return [128, 128, 128, h, .1]; }, 7).normalMap;
  // 연기 입자 4종 (2x2 아틀라스): rgb=법선, a=농도
  { const n = 256, d = new Uint8Array(n * n * 4 * 4), W = n * 2, H = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const cx = (x % n) / n * 2 - 1, cy = (y % n) / n * 2 - 1, k = (x / n | 0) + (y / n | 0) * 2, r = Math.hypot(cx, cy), nn = fbm(cx * 2.4 + k * 17, cy * 2.4 + k * 9, 6, 40); H[y * W + x] = clamp((1 - r * (1.05 + (nn - .5) * 1.1)) * 1.5 * (.35 + nn * 1.25), 0, 1) * sstep(1, .8, r); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = y * W + x, g = (a, b) => H[clamp(b, 0, W - 1) * W + clamp(a, 0, W - 1)]; const dx = (g(x - 3, y) - g(x + 3, y)) * 3, dy = (g(x, y - 3) - g(x, y + 3)) * 3, l = Math.hypot(dx, dy, 1); d[i * 4] = (dx / l * .5 + .5) * 255; d[i * 4 + 1] = (dy / l * .5 + .5) * 255; d[i * 4 + 2] = (1 / l * .5 + .5) * 255; d[i * 4 + 3] = sstep(.02, .75, H[i]) * 255; }
    T.smoke = tex(d, false, W, W); T.smoke.wrapS = T.smoke.wrapT = THREE.ClampToEdgeWrapping; }
  await tick();
  T.leaf = leafTex(false); T.pine = leafTex(true); T.grassBlade = bladeTex(); T.decal = decalTex();
}
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
function leafTex(pine) {
  const r = rng(pine ? 7 : 8);
  return canvasTex(256, 256, (g) => { g.lineCap = 'round';
    if (pine) { for (let b = 0; b < 15; b++) { const a = r() * 6.28, l = 45 + r() * 65, x1 = 128 + Math.cos(a) * l, y1 = 128 + Math.sin(a) * l; g.strokeStyle = '#4a3a28'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 128); g.lineTo(x1, y1); g.stroke();
        for (let i = 0; i < 120; i++) { const t = .2 + r() * .85, px = 128 + (x1 - 128) * t, py = 128 + (y1 - 128) * t, q = a + (r() - .5) * 2.6, m = 9 + r() * 11; g.strokeStyle = `hsl(${88 + r() * 32} ${26 + r() * 16}% ${15 + r() * 18}%)`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(q) * m, py + Math.sin(q) * m); g.stroke(); } } }
    else for (let i = 0; i < 620; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `hsl(${62 + r() * 40} ${24 + r() * 20}% ${15 + r() * 24}%)`; g.beginPath(); g.ellipse(0, 0, 6.5 + r() * 3.5, 3 + r() * 1.6, 0, 0, 6.3); g.fill(); g.restore(); } });
}
function bladeTex() { const r = rng(4); return canvasTex(128, 128, (g) => { for (let i = 0; i < 46; i++) { const x = 8 + r() * 112, h = 45 + r() * 78, b = (r() - .5) * 34, w = 1.6 + r() * 2.2; const l = 26 + r() * 26; g.fillStyle = `hsl(${54 + r() * 30} ${22 + r() * 18}% ${l}%)`; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x, 128 - h * .6, x + b, 128 - h); g.quadraticCurveTo(x + w, 128 - h * .5, x + w, 128); g.fill(); } }); }
function decalTex() { // 왼쪽: 그을음, 오른쪽: 궤도 자국
  const n = 256, d = new Uint8Array(n * 2 * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n * 2; x++) { const i = (y * n * 2 + x) * 4; let a;
    if (x < n) { const u = x / n * 2 - 1, v = y / n * 2 - 1, r = Math.hypot(u, v), th = Math.atan2(v, u), k = fbm(Math.cos(th) * 4 + 9, Math.sin(th) * 4 + 9, 4, 3); a = sstep(1, .1, r * (1.5 - k * .9)) * sstep(1, .82, r); }
    else { const u = (x - n) / n, v = (y % 64) / 64; a = sstep(0, .1, u) * sstep(1, .9, u) * (v < .55 ? .85 : .35) * (.6 + fbm(u * 8, y / 20, 3, 5) * .6); }
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255; }
  const t = tex(d, false, n * 2, n); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
