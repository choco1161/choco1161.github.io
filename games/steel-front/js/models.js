// 전차 제원과 절차적 3D 모델. 앞=+Z, 위=+Y, 1단위=1m
import * as THREE from 'three';
import { T } from './textures.js';
import { loft, sym, extrudeX, box, cyl, merge, place } from './util.js';

// 실제 공개 제원(real)을 바탕으로 게임 수치를 맞췄다. 북한 전차의 수치는 추정치가 많다.
export const SPECS = {
  k2: { name: 'K2 흑표', team: 1, tag: '균형형 최강', real: '120mm 55구경장 활강포 · 자동장전 · 1,500마력 · 약 55톤', hp: 1200, arm: { f: 700, s: 260, r: 140 }, pen: [820, 640], dmg: [340, 300], reload: 4.6, v: 19.4, rev: 9, acc: 6.2, turn: .82, trav: .95, cal: '120mm',
    sp: { k: 'kstam', name: 'K-STAM 지능탄', n: 4, tip: '포물선으로 날아가 상부를 때립니다' }, e: { k: 'track', name: '자동추적', cd: 22, tip: '조준한 적을 8초간 자동 추적하고 이동 거리를 계산해 겨눕니다' }, f: { k: 'kneel', name: '유기압 자세제어', cd: 1.2, tip: '차체를 낮춰 피탄 면적을 줄이고 명중률을 높입니다' }, perk: '잠수도하: 강을 직접 건널 수 있습니다(물속 사격 불가)', wade: true },
  k1a2: { name: 'K1A2', team: 1, tag: '정면 방호', real: '120mm 44구경장 활강포 · 1,200마력 · 전장관리·피아식별 체계', hp: 1300, arm: { f: 680, s: 240, r: 130 }, pen: [760, 620], dmg: [325, 295], reload: 5.3, v: 17.6, rev: 8, acc: 5, turn: .72, trav: .85, cal: '120mm',
    sp: null, e: { k: 'scan', name: '전장관리체계', cd: 28, tip: '12초간 모든 적의 위치를 공유받습니다' }, f: { k: 'rush', name: '숙련 급속장전', cd: 32, tip: '10초간 장전 시간이 45% 줄어듭니다' }, perk: '예비 장갑: 체력이 가장 높습니다' },
  k1e1: { name: 'K1E1', team: 1, tag: '고속 기동', real: '105mm 강선포 · 1,200마력 · 약 51톤 · 디지털 전장관리', hp: 980, arm: { f: 540, s: 200, r: 110 }, pen: [600, 520], dmg: [255, 245], reload: 3.7, v: 20.5, rev: 10, acc: 7.2, turn: .95, trav: 1.05, cal: '105mm',
    sp: null, e: { k: 'scan', name: '전장관리체계', cd: 24, tip: '12초간 모든 적의 위치를 공유받습니다' }, f: { k: 'boost', name: '비상출력', cd: 20, tip: '6초간 최고 속도와 가속이 크게 오릅니다' }, perk: '선점 임무: 점령 속도가 1.5배입니다', cap: 1.5 },
  cm2: { name: '천마-2', team: -1, tag: '능동방호', real: '125mm 활강포(추정) · 불새 대전차미사일 · 능동방호체계 공개', hp: 1180, arm: { f: 690, s: 250, r: 140 }, pen: [780, 630], dmg: [350, 310], reload: 5.6, v: 18.4, rev: 8, acc: 5.4, turn: .78, trav: .85, cal: '125mm',
    sp: { k: 'atgm', name: '불새 유도탄', n: 4, tip: '조준점을 따라가는 유도 미사일입니다' }, e: { k: 'aps', name: '능동방호체계', cd: 26, tip: '10초간 날아오는 미사일·드론·포탄 2발을 요격합니다' }, f: { k: 'agl', name: '자동유탄발사기', cd: 18, tip: '30mm 유탄 14발을 연속 사격합니다' }, perk: '상시 방호: 드론 1기를 자동 요격합니다' },
  sg: { name: '선군호', team: -1, tag: '중화력', real: '125mm 활강포(추정) · 불새 미사일 · 휴대용 대공미사일 거치', hp: 1120, arm: { f: 620, s: 210, r: 120 }, pen: [760, 620], dmg: [350, 315], reload: 6, v: 17, rev: 6.5, acc: 4.8, turn: .72, trav: .75, cal: '125mm',
    sp: { k: 'atgm', name: '불새 유도탄', n: 5, tip: '조준점을 따라가는 유도 미사일입니다' }, e: { k: 'era', name: '반응장갑', cd: 24, tip: '12초간 받는 피해가 60% 줄어듭니다' }, f: { k: 'sam', name: '화승총 대공사격', cd: 16, tip: '주변의 적 드론을 모두 격추하고 45초간 막습니다' }, perk: '중장갑탄: 건물에 주는 피해가 25% 큽니다', bld: 1.25 },
  cm216: { name: '천마-216', team: -1, tag: '경량 돌격', real: '115mm 활강포(이설 있음) · 약 39톤 · 증가장갑', hp: 960, arm: { f: 520, s: 180, r: 100 }, pen: [640, 560], dmg: [300, 275], reload: 5, v: 19.6, rev: 7, acc: 6.6, turn: .92, trav: .85, cal: '115mm',
    sp: null, e: { k: 'era', name: '증가장갑', cd: 24, tip: '12초간 받는 피해가 60% 줄어듭니다' }, f: { k: 'boost', name: '비상출력', cd: 20, tip: '6초간 최고 속도와 가속이 크게 오릅니다' }, perk: '선점 임무: 점령 속도가 1.5배입니다', cap: 1.5 },
};
export const uTh = { value: 0 };
export function hot(m, heat, mud = 0) {
  m.onBeforeCompile = s => { s.uniforms.uTh = uTh; s.uniforms.tM = { value: T.dirt.map };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;uniform float uTh;uniform sampler2D tM;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${mud ? `{vec4 d=texture2D(tM,vO.zy*.35+vO.x*.2);float k=smoothstep(${mud.toFixed(2)},${(mud - 1.05).toFixed(2)},vO.y+(d.a-.5)*1.1);diffuseColor.rgb=mix(diffuseColor.rgb,d.rgb*.8,k*.85);roughnessFactor=mix(roughnessFactor,.97,k);}` : ''}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(${heat.toFixed(1)})*(.55+.45*normal.z),uTh);`); }; m.customProgramCacheKey = () => 'hot' + heat + mud; return m;
}
let MAT;
const mats = () => MAT ??= (() => { const st = (o, h, mud) => hot(new THREE.MeshStandardMaterial(o), h, mud), p = t => ({ ...t, metalness: .12, envMapIntensity: .9 });
  const mk = t => [st(p(t), 2.2, 1.65), st(p(t), 2.2)];
  return { S: mk(T.camoS), S1: mk(T.camoS1), N2: mk(T.camoN2), N: mk(T.camoN), steel: st({ ...T.steel, metalness: .65 }, 3.2), track: st({ ...T.steel, metalness: .55, color: '#8a8076' }, 3), rub: st({ color: '#151515', roughness: .92 }, 2.4, 1.2), dark: st({ color: '#0d0e0e', roughness: .8 }, 2), glass: st({ color: '#1a2430', roughness: .04, metalness: .8, envMapIntensity: 2 }, .6), gold: st({ color: '#6a3a22', roughness: .05, metalness: .9, envMapIntensity: 2 }, .6), lamp: st({ color: '#e8e4d4', roughness: .2, emissive: '#fff2cf', emissiveIntensity: .25 }, 1), era: null }; })();

class MB { constructor() { this.p = {}; } a(m, ...g) { (this.p[m] ??= []).push(...g); return this; }
  out(group, map) { for (const k in this.p) { const m = new THREE.Mesh(merge(this.p[k], .25), map[k] || MAT[k]); m.castShadow = m.receiveShadow = true; group.add(m); } return group; } }
const both = f => [f(1), f(-1)].flat();
const mirX = a => a.map(p => [-p[0], ...p.slice(1)]);

const HULL = {
  k2: { L: 7.3, w: 3.5, tw: .62, n: 6, wr: .37, top: 1.42, nose: .92, gl: 2.05, era: 1, yR: 1.44, zR: .15 },
  k1a2: { L: 7.35, w: 3.55, tw: .63, n: 6, wr: .37, top: 1.4, nose: .95, gl: 2.2, yR: 1.42, zR: .25 },
  k1e1: { L: 7.35, w: 3.55, tw: .63, n: 6, wr: .37, top: 1.4, nose: .95, gl: 2.2, yR: 1.42, zR: .25 },
  cm2: { L: 7.5, w: 3.45, tw: .58, n: 7, wr: .36, top: 1.38, nose: .9, gl: 1.95, era: 1, yR: 1.4, zR: .2 },
  sg: { L: 6.9, w: 3.4, tw: .58, n: 6, wr: .39, top: 1.32, nose: .82, gl: 1.75, bar: 1, yR: 1.34, zR: .2 },
  cm216: { L: 6.7, w: 3.3, tw: .58, n: 6, wr: .41, top: 1.3, nose: .85, gl: 1.7, bar: 1, yR: 1.32, zR: .25 } };

function hull(id, h) {
  const b = new MB(), F = h.L / 2, bw = h.w / 2 - h.tw - .04, tx = h.w / 2 - h.tw / 2 - .02;
  b.a('hull', extrudeX([[F - .45, .46], [F, h.nose], [F - h.gl, h.top], [-F + .1, h.top + .08], [-F, .95], [-F + .5, .46]], -bw, bw));
  for (const s of [1, -1]) { const x0 = s * bw, x1 = s * h.w / 2;
    b.a('hull', extrudeX([[F - .28, h.nose + .06], [F - h.gl, h.top - .01], [-F + .12, h.top + .07], [-F + .06, h.top - .28], [F - h.gl - .2, h.top - .28], [F - .5, h.nose - .02]], Math.min(x0, x1), Math.max(x0, x1)));
    b.a('rub', box(h.tw - .04, .46, .035, s * tx, h.nose - .22, F - .3, .22), box(h.tw - .04, .5, .035, s * tx, h.top - .55, -F + .02, -.12));
    const n = 6, a = -F + .55, e = F - .75, l = (e - a) / n, sx = s * (h.w / 2 + .02); // 측면 장갑판
    for (let i = 0; i < n; i++) { const thick = i >= n - 3 ? .1 : .045, hh = i >= n - 3 ? .74 : .66; b.a('hull', box(thick, hh, l - .025, sx + s * thick / 2, h.top - .1 - hh / 2 - (i === n - 1 ? .06 : 0), a + (i + .5) * l)); b.a('steel', box(.05, .06, .16, sx + s * (thick + .015), h.top - .2, a + (i + .3) * l), box(.05, .06, .16, sx + s * (thick + .015), h.top - .2, a + (i + .7) * l));
      if (h.era && i >= n - 4) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) b.a('hull', box(.09, .3, l / 2 - .05, sx + s * .15, h.top - .28 - j * .33, a + (i + .27 + k * .47) * l)); }
    b.a('rub', box(.03, .2, e - a, sx, h.top - .84, (a + e) / 2));
    b.a('steel', box(.26, .2, .18, s * (bw + .02), h.nose + .26, F - .62, -.35)); b.a('lamp', cyl(.075, .075, .03, s * (bw - .05), h.nose + .27, F - .52, 'z', 14)); b.a('steel', cyl(.02, .02, .42, s * (bw + .2), h.nose + .5, F - .62, 'y', 6));
    for (let i = 0; i < 3; i++) b.a('hull', box(.44, .22, .95, s * (h.w / 2 - .32), h.top + .16, -F + 1.1 + i * 1.12)); // 공구함
    b.a('steel', new THREE.TorusGeometry(.12, .032, 6, 12).translate(s * bw * .62, .74, F - .1), new THREE.TorusGeometry(.12, .032, 6, 12).translate(s * bw * .62, .78, -F - .02)); b.a('lamp', box(.14, .08, .03, s * (h.w / 2 - .25), h.top - .02, -F + .05));
  }
  const t = h.top, gy = z => t + (F - h.gl - z) * -(h.nose - t) / h.gl * -1; // 전면 경사
  const sl = Math.atan2(t - h.nose, h.gl); b.a('hull', cyl(.34, .36, .07, id === 'k2' || id === 'cm2' ? -.0 : 0, t + .03, F - h.gl - .25, 'y', 18)); for (let i = -1; i < 2; i++) b.a('glass', box(.2, .1, .06, i * .27, t + .09, F - h.gl + .1 - Math.abs(i) * .08, 0, i * -.4));
  if (h.era || id === 'sg') for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) b.a('hull', box(bw / 3.25, .09, .55, (i - 2.5) * bw / 3.1, h.nose + (t - h.nose) * (.27 + j * .38) + .07, F - h.gl * (.27 + j * .38), sl));
  b.a('steel', box(bw * 1.7, .06, .09, 0, h.nose + (t - h.nose) * .62 + .12, F - h.gl * .62, sl + .5)); // 물막이판
  if (h.bar) b.a('hull', box(bw * 1.9, .5, .05, 0, .62, F - .22, -.7));
  const ez = -F + 1.35; b.a('hull', box(bw * 1.9, .07, 2.1, 0, t + .1, ez)); for (let k = 0; k < 2; k++) for (let i = 0; i < 13; i++) b.a('dark', box(bw * .82, .035, .07, (k ? 1 : -1) * bw * .47, t + .145, ez - .82 + i * .135, .5));
  for (const s of [1, -1]) b.a('dark', box(bw * .7, .3, .05, s * bw * .45, 1.08, -F + .02, .13)); for (let i = 0; i < 6; i++) b.a('steel', box(bw * 1.7, .025, .06, 0, .96 + i * .05, -F - .01 - i * .005));
  b.a('steel', cyl(.022, .022, 2.7, bw * .92, t + .17, ez, 'z', 6), cyl(.022, .022, 2.7, -bw * .92, t + .17, ez, 'z', 6)); if (h.bar) { b.a('steel', cyl(.27, .27, 1.05, -.6, t + .02, -F - .28, 'x', 16), cyl(.27, .27, 1.05, .6, t + .02, -F - .28, 'x', 16)); }
  return { b, F, bw, tx };
}
const tubes = (b, x, y, z, s, n, rows = 2) => { for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const g = cyl(.052, .052, .3, 0, 0, 0, 'z', 10), d = cyl(.044, .044, .02, 0, 0, .15, 'z', 10); for (const [q, m] of [[g, 'turret'], [d, 'dark']]) { q.rotateX(-.35).rotateY(s * (.35 + i * .22)); b.a(m, q.translate(x + s * i * .02, y + j * .13, z - i * .14)); } } };
const mg50 = (b, x, y, z, ry = 0) => { const L = [box(.12, .14, .62, 0, 0, 0), cyl(.022, .022, 1.05, 0, .01, .78, 'z', 8), cyl(.034, .034, .3, 0, .01, .45, 'z', 8), box(.2, .18, .26, .18, -.03, .05), box(.05, .3, .05, 0, -.2, -.02)]; b.a('steel', ...L.map(g => place(g, x, y, z, 0, ry, 0))); };
const hatch = (b, x, y, z, r = .32) => { b.a('turret', cyl(r, r + .04, .09, x, y + .04, z, 'y', 20), cyl(r * .82, r * .86, .06, x, y + .1, z, 'y', 20)); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.a('glass', box(.15, .07, .05, x + Math.sin(a) * (r + .06), y + .08, z + Math.cos(a) * (r + .06), 0, a)); } };
const rail = (b, w, z0, z1, y, h) => { const L = []; for (const yy of [y, y + h / 2, y + h]) { L.push(cyl(.018, .018, w * 2, 0, yy, z0, 'x', 5)); for (const s of [1, -1]) L.push(cyl(.018, .018, z1 - z0, s * w, yy, (z0 + z1) / 2, 'z', 5)); } for (let i = 0; i < 7; i++) L.push(cyl(.016, .016, h, -w + i * w / 3, y + h / 2, z0, 'y', 5)); b.a('steel', ...L); b.a('rub', box(w * 1.5, h * .6, .34, 0, y + h * .35, z0 + .22), box(.5, h * .7, .34, w * .4, y + h * .4, z0 + .24)); };

function turret(id, b) { // 좌표 원점: 포탑 링 중심
  if (id === 'k2') {
    b.a('turret', loft(sym([[.62, 1.55], [1.42, .95], [1.55, -.7], [1.36, -2.55]]), sym([[.55, .95], [1.18, .7], [1.32, -.7], [1.2, -2.5]]), .06, .9));
    for (const s of [1, -1]) { b.a('turret', loft([[s * .36, 2.12, .3], [s * .95, 1.95, .3], [s * 1.62, .85, .3], [s * 1.5, .3, .2], [s * .36, .9, .2]], [[s * .38, 1.25, .86], [s * .8, 1.1, .86], [s * 1.3, .55, .86], [s * 1.3, .3, .86], [s * .38, .8, .88]], .2, .86)); b.a('turret', loft([[s * .36, 2.12], [s * .95, 1.95], [s * 1.62, .85], [s * 1.5, .3], [s * .36, .9]], [[s * .36, 2.13], [s * .96, 1.96], [s * 1.63, .85], [s * 1.5, .3], [s * .36, .9]], .12, .31)); b.a('turret', box(.12, .56, 1.7, s * 1.52, .44, -1.15, 0, s * .1), box(.05, .6, .02, s * 1.3, .6, .4)); tubes(b, s * 1.42, .62, -.35, s, 3); b.a('turret', box(.3, .3, .34, s * .8, 1.0, -1.7)); b.a('dark', box(.2, .2, .02, s * .8, 1.02, -1.52)); }
    b.a('turret', box(.62, .42, .72, .62, 1.08, .28), box(.5, .16, .5, 0, .96, -1.7), box(1.9, .05, .9, 0, .92, -1.95)); b.a('gold', box(.46, .27, .03, .62, 1.1, .65)); b.a('turret', cyl(.24, .28, .22, -.55, 1.0, .05, 'y', 18), cyl(.2, .22, .42, -.55, 1.28, .05, 'y', 18)); b.a('gold', box(.24, .22, .03, -.55, 1.32, .26)); // 조준경
    hatch(b, .56, .9, -.62); hatch(b, -.56, .9, -.62); mg50(b, -.56, 1.32, -.25); rail(b, 1.3, -3.05, -2.5, .2, .5); b.a('steel', cyl(.012, .02, 2.2, 1.05, 1.9, -2.3, 'y', 5), cyl(.012, .02, 2.2, -1.05, 1.9, -2.3, 'y', 5), cyl(.05, .05, .5, 0, 1.2, -2.3, 'y', 8), box(.3, .08, .14, 0, 1.47, -2.3)); return { gy: .48, gz: 1.2, len: 5.5, cal: .085, ev: .52, H: 1, W: 1.55, F: 2, R: 2.7, cam: [.0, 1.72, -.72], atgm: null };
  }
  if (id === 'k1a2' || id === 'k1e1') {
    b.a('turret', loft(sym([[.45, 2.05], [1.55, 1.25], [1.68, -.8], [1.3, -2.2]]), sym([[.42, 1.5], [1.12, .9], [1.28, -.8], [1.05, -2.1]]), .05, .82));
    for (const s of [1, -1]) { b.a('turret', box(.3, .4, 1.3, s * 1.42, .42, -1.45, 0, s * .22)); b.a('steel', box(.04, .04, 1.4, s * 1.6, .66, -1.45, 0, s * .22)); tubes(b, s * 1.36, .6, .1, s, 3); }
    b.a('turret', box(.56, .34, .6, .6, .97, .55), cyl(.3, .32, .14, .5, .88, -.45, 'y', 18)); b.a('glass', box(.42, .22, .03, .6, .99, .86)); b.a('turret', cyl(.17, .2, .4, .3, 1.05, .15, 'y', 16)); b.a('gold', box(.18, .18, .03, .3, 1.12, .33));
    hatch(b, .5, .92, -.5, .34); hatch(b, -.55, .82, -.5); mg50(b, .5, 1.36, -.12); mg50(b, -.55, 1.22, -.1); rail(b, 1.15, -2.72, -2.15, .2, .48); if (id === 'k1a2') b.a('turret', box(.42, .3, .42, -.55, .95, -1.6), box(.16, .1, .5, 0, .9, .9)); b.a('steel', cyl(.012, .02, 2.3, .95, 1.9, -1.95, 'y', 5), cyl(.012, .02, 2.3, -.95, 1.9, -1.95, 'y', 5), cyl(.03, .03, .5, -.2, 1.05, -1.9, 'y', 8)); return { gy: .42, gz: 1.45, len: id === 'k1a2' ? 4.7 : 4.9, cal: id === 'k1a2' ? .085 : .072, ev: .5, H: .9, W: 1.6, F: 2, R: 2.3, cam: [.1, 1.68, -.62] };
  }
  if (id === 'cm2') {
    b.a('turret', loft(sym([[.5, 1.95], [1.45, 1.25], [1.58, -.8], [1.35, -2.5]]), sym([[.42, 1.2], [1.1, .85], [1.25, -.8], [1.15, -2.45]]), .05, .84));
    for (const s of [1, -1]) { for (let i = 0; i < 4; i++) b.a('turret', cyl(.085, .085, .38, 0, 0, 0, 'z', 12).rotateX(-.12).rotateY(s * (.25 + i * .3)).translate(s * (1.32 + i * .06), .2, .95 - i * .24)); for (let i = 0; i < 4; i++) b.a('dark', cyl(.07, .07, .02, 0, 0, .2, 'z', 12).rotateX(-.12).rotateY(s * (.25 + i * .3)).translate(s * (1.32 + i * .06), .2, .95 - i * .24)); b.a('turret', box(.08, .3, .3, s * 1.2, .72, .55, 0, s * .6), box(.32, .42, 1.3, s * 1.42, .42, -1.6, 0, s * .1)); tubes(b, s * 1.28, .72, -.4, s, 4, 1); }
    b.a('turret', box(.5, .34, .55, .5, 1.0, .35), box(.36, .5, .36, -.25, 1.08, .1), box(.56, .44, 1.45, -1.62, .78, -.35)); b.a('gold', box(.36, .2, .03, .5, 1.02, .64), box(.24, .24, .03, -.25, 1.18, .3)); b.a('dark', cyl(.12, .12, .03, -1.76, .78, .39, 'z', 14), cyl(.12, .12, .03, -1.48, .78, .39, 'z', 14));
    hatch(b, .52, .84, -.55); hatch(b, -.52, .84, -.7); b.a('turret', cyl(.2, .24, .3, .52, 1.12, -.1, 'y', 14)); b.a('steel', box(.2, .22, .5, .52, 1.38, -.1), cyl(.045, .045, .6, .52, 1.4, .4, 'z', 10), cyl(.17, .17, .16, .74, 1.36, -.1, 'x', 14)); rail(b, 1.22, -2.98, -2.45, .2, .46); b.a('steel', cyl(.012, .02, 2.2, 1, 1.85, -2.2, 'y', 5), cyl(.06, .06, .5, -.9, 1.1, -2.2, 'y', 8)); return { gy: .44, gz: 1.3, len: 5.3, cal: .09, ev: .5, H: .95, W: 1.55, F: 1.9, R: 2.6, cam: [.12, 1.72, -.62], atgm: [-1.62, .78, .6] };
  }
  const sg = id === 'sg', R = sg ? 1.42 : 1.32, pts = (r, k) => Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283; return [Math.cos(a) * r, Math.sin(a) * r * (Math.sin(a) > 0 ? 1.1 : 1.2) * k]; });
  b.a('turret', loft(pts(R, 1), pts(R * .93, 1), .03, .38), loft(pts(R * .93, 1), pts(R * .62, .95), .38, sg ? .82 : .78), loft(pts(R * .62, .95), pts(R * .3, .9), sg ? .82 : .78, sg ? .9 : .86));
  for (const s of [1, -1]) { for (let i = 0; i < (sg ? 5 : 3); i++) { const a = .32 + i * .3, r = R + .16; b.a('turret', box(.42, sg ? .5 : .42, .2, s * Math.sin(a) * r, .36, Math.cos(a) * r * 1.1, -.28, s * a)); if (sg) b.a('turret', box(.38, .1, .36, s * Math.sin(a) * r * .84, .68, Math.cos(a) * r * .92, .3, s * a)); } tubes(b, s * (R + .1), .42, -.25, s, 4, sg ? 2 : 1); b.a('turret', box(.32, .4, .95, s * (R - .06), .34, -1.05, 0, s * .5)); }
  b.a('turret', box(1.5, .4, .4, 0, .36, -R * 1.2 - .2), box(.4, .3, .4, .5, .88, .35)); b.a('glass', box(.28, .18, .03, .5, .92, .56)); b.a('steel', cyl(.2, .2, .18, -.45, .62, 1.42, 'z', 16)); b.a('gold', cyl(.17, .17, .03, -.45, .62, 1.52, 'z', 16));
  hatch(b, .5, .84, -.35); hatch(b, -.5, .84, -.35); mg50(b, -.5, 1.22, .05); b.a('steel', cyl(.012, .02, 2.2, .8, 1.7, -1.1, 'y', 5));
  if (sg) { b.a('turret', cyl(.1, .1, 1.3, 1.02, 1.12, .1, 'z', 12), cyl(.1, .1, 1.3, 1.26, 1.12, .1, 'z', 12), box(.5, .08, .5, 1.12, .98, 0)); b.a('steel', cyl(.045, .045, 1.5, 0, 1.18, -.75, 'z', 10), cyl(.045, .045, 1.5, .14, 1.18, -.75, 'z', 10), box(.1, .3, .1, .07, 1, -.8)); } else rail(b, .95, -1.95, -1.65, .16, .4);
  return { gy: .4, gz: 1.15, len: sg ? 5.2 : 4.8, cal: sg ? .09 : .082, ev: .48, H: .92, W: 1.45, F: 1.6, R: 1.7, cam: [.05, 1.6, -.5], atgm: sg ? [1.14, 1.12, .8] : null };
}
function trackPath(h, F) { // 옆에서 본 궤도 고리 [z,y]
  const r = .33, yb = .05, top = h.top - .46, zf = F - .55, zr = -F + .5, P = []; const arc = (cz, cy, a0, a1) => { for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; P.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  const yc = top - r + .04; P.push([-zf + 1.0 - .2, yb]); P.push([zf - .75, yb]); arc(zf, yc + .02, -.9, Math.PI / 2); for (let i = 1; i < 6; i++) { const t = i / 6; P.push([zf + (zr - zf) * t, top + .02 - Math.sin(t * Math.PI * 3) ** 2 * .035]); } arc(zr, yc, Math.PI / 2, Math.PI + .9); P.push([-zf + .75, yb]);
  let L = 0; const S = P.map((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), o = { p, q, l, s: L, a: Math.atan2(q[1] - p[1], q[0] - p[0]) }; L += l; return o; }); return { S, L, zf, zr, yc };
}
const cache = {};
export function makeTank(id) {
  mats(); const h = HULL[id], c = cache[id] ??= (() => {
    const { b, F, bw, tx } = hull(id, h), tb = new MB(), tu = turret(id, tb), gb = new MB(), rb = new MB(), r = tu.cal;
    gb.a('turret', loft(sym([[.34, .55], [.34, -.2]]), sym([[.3, .5], [.3, -.2]]), -.24, .26), cyl(r * 2, r * 2.3, .5, 0, 0, .7, 'z', 18)); gb.a('dark', cyl(.028, .028, .5, .26, .06, .5, 'z', 8));
    rb.a('turret', cyl(r * 1.28, r * 1.42, tu.len * .4, 0, 0, .9 + tu.len * .2, 'z', 18), cyl(r * 1.75, r * 1.75, .55, 0, .012, .9 + tu.len * tu.ev, 'z', 20), cyl(r * 1.16, r * 1.24, tu.len * .42, 0, 0, .9 + tu.len * .78, 'z', 18)); rb.a('steel', cyl(r * 1.3, r * 1.3, .1, 0, 0, .9 + tu.len * .985, 'z', 18), box(.07, .09, .12, 0, r * 1.45, .9 + tu.len * .96), ...[.14, .33, .62, .74, .86].map(k => cyl(r * 1.45, r * 1.45, .035, 0, 0, .9 + tu.len * k, 'z', 18))); rb.a('dark', cyl(r * .72, r * .72, .012, 0, 0, .9 + tu.len + .002, 'z', 16));
    const wr = h.wr, W = [cyl(wr, wr, .2, -.14, 0, 0, 'x', 26), cyl(wr, wr, .2, .14, 0, 0, 'x', 26)], WP = [cyl(wr * .8, wr * .8, .23, -.14, 0, 0, 'x', 22), cyl(wr * .8, wr * .8, .23, .14, 0, 0, 'x', 22), cyl(.12, .16, .5, 0, 0, 0, 'x', 14)]; for (let i = 0; i < 8; i++) { const a = i * .785; WP.push(cyl(.022, .022, .52, 0, Math.cos(a) * wr * .5, Math.sin(a) * wr * .5, 'x', 6)); }
    const lk = [box(h.tw - .06, .045, .135, 0, 0, 0), box(h.tw * .36, .04, .1, -h.tw * .22, -.035, 0), box(h.tw * .36, .04, .1, h.tw * .22, -.035, 0), box(.05, .09, .06, 0, .055, 0), cyl(.022, .022, h.tw, 0, 0, .075, 'x', 6)];
    return { b, F, bw, tx, tb, tu, gb, rb, wR: merge(W, .5), wP: merge(WP, .5), link: merge(lk, .5), path: trackPath(h, F) };
  })();
  const M = MAT, key = { k2: 'S', k1a2: 'S', k1e1: 'S1', cm2: 'N2', sg: 'N', cm216: 'N' }[id], map = { hull: M[key][0], turret: M[key][1] }, root = new THREE.Group(), body = new THREE.Group(), tur = new THREE.Group(), gun = new THREE.Group(), rec = new THREE.Group(), tu = c.tu;
  const once = (k, mb, g) => { c['_' + k] ??= mb.out(new THREE.Group(), map).children; for (const m of c['_' + k]) { const e = new THREE.Mesh(m.geometry, m.material); e.castShadow = e.receiveShadow = true; g.add(e); } };
  root.add(body); once('h', c.b, body); tur.position.set(0, h.yR, h.zR); body.add(tur); once('t', c.tb, tur); gun.position.set(0, tu.gy, tu.gz); tur.add(gun); once('g', c.gb, gun); once('r', c.rb, rec); gun.add(rec);
  const inst = (g, m, n) => { const e = new THREE.InstancedMesh(g, m, n); e.castShadow = e.receiveShadow = true; e.frustumCulled = false; root.add(e); return e; };
  const nw = (h.n + 2) * 2, wheelsR = inst(c.wR, M.rub, nw), wheelsP = inst(c.wP, map.hull, nw), nl = Math.round(c.path.L / .152), links = inst(c.link, M.track, nl * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0), s2 = new THREE.Vector3(1, .86, .86), pit = c.path.L / nl, P = c.path;
  const roll = [0, 0];
  const setTracks = (dl, dr) => { roll[0] += dl; roll[1] += dr; for (let s = 0; s < 2; s++) { const sx = s ? -1 : 1, sh = ((-roll[s] % pit) + pit) % pit; q.setFromAxisAngle(X, roll[s] / h.wr); for (let i = 0; i < h.n + 2; i++) { const road = i < h.n, z = road ? (P.zf - .95) - i * (P.zf * 2 - 1.95) / (h.n - 1) : i === h.n ? P.zf : P.zr; m4.compose(p.set(sx * c.tx, road ? h.wr + .1 : P.yc, z), q, road ? s1 : s2); wheelsR.setMatrixAt(s * (h.n + 2) + i, m4); wheelsP.setMatrixAt(s * (h.n + 2) + i, m4); }
      let k = 0; const S = P.S; const qq = setTracks.q ??= new THREE.Quaternion(); for (let i = 0; i < nl; i++) { const d = i * pit + sh; while (k < S.length - 1 && d > S[k].s + S[k].l) k++; const o = S[k], t = Math.min(1, (d - o.s) / o.l); qq.setFromAxisAngle(X, -o.a); m4.compose(p.set(sx * c.tx, o.p[1] + (o.q[1] - o.p[1]) * t, o.p[0] + (o.q[0] - o.p[0]) * t), qq, s1); links.setMatrixAt(s * nl + i, m4); } } wheelsR.instanceMatrix.needsUpdate = wheelsP.instanceMatrix.needsUpdate = links.instanceMatrix.needsUpdate = true; };
  setTracks(0, 0);
  links.userData.link = 1;
  return { links, root, body, tur, gun, rec, tu, h, F: c.F, muzzle: .9 + tu.len, setTracks, parts: [wheelsR, wheelsP, links] };
}
let bm; export function burn(model) { bm ??= hot(new THREE.MeshStandardMaterial({ ...T.steel, color: '#3a332d', metalness: .2, roughness: 1 }), 3.4); model.root.traverse(o => { if (o.isMesh) o.material = bm; }); }
