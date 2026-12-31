// 모형 만들기 도구: 재질별로 조각을 모아 한 번에 합친다
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, glow, cloth } from './mats.js';
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export class Kit {
  constructor() { this.m = new Map(); }
  add(g, m, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); M4.compose(v3(...p), Q.setFromEuler(E.set(...r)), v3(...s)); g.applyMatrix4(M4); if (s[0] * s[1] * s[2] < 0) { const a = g.attributes; for (const k in a) { const q = a[k].array; for (let i = 0; i < q.length; i += 9) for (let j = 0; j < 3; j++) { const t = q[i + 3 + j]; q[i + 3 + j] = q[i + 6 + j]; q[i + 6 + j] = t; } } } const l = this.m.get(m); l ? l.push(g) : this.m.set(m, [g]); return this; }
  box(m, w, h, d, p, r, b = 0) { return this.add(b ? rbox(w, h, d, b) : new THREE.BoxGeometry(w, h, d), m, p, r); }
  cyl(m, r0, r1, h, p, r, n = 20) { return this.add(new THREE.CylinderGeometry(r1, r0, h, n), m, p, r); }
  sph(m, r, p, s, n = 24) { return this.add(new THREE.SphereGeometry(r, n, n * .7 | 0), m, p, [0, 0, 0], s); }
  tube(m, pts, r, n = 24, k = 10) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => v3(...p))), n, r, k), m); }
  rod(m, a, b, r0, r1 = r0, n = 12) { const A = v3(...a), B = v3(...b), d = B.clone().sub(A), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize())); const c = A.add(B).multiplyScalar(.5); return this.add(g, m, [c.x, c.y, c.z]); }
  limb(m, a, b, r0, r1) { this.rod(m, a, b, r0, r1, 14); this.sph(m, r0, a, [1, 1, 1], 14); return this.sph(m, r1, b, [1, 1, 1], 14); }
  loft(m, st, n = 28, p, r, s) { return this.add(loft(st, n), m, p, r, s); }
  build(shadow = true) { const g = new THREE.Group(); for (const [m, l] of this.m) { const o = new THREE.Mesh(mergeGeometries(l, false), m); o.castShadow = shadow && !m.isMeshBasicMaterial && !m.transparent; o.receiveShadow = shadow; o.layers.enable(1); g.add(o); } return g; }
}
export function rbox(w, h, d, r) { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * r), bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3 }); g.translate(0, 0, -d / 2 + r); return g; }
// 단면을 앞뒤로 이어 매끈한 몸체를 만든다. 단면 = [z, 반폭, 아래 y, 위 y, 각짐(2=타원), 위쪽 오므림]
export function loft(st, n = 28) { const p = [], ix = []; for (const [z, w, y0, y1, e = 2.6, tp = 1] of st) { const c = (y0 + y1) / 2, h = (y1 - y0) / 2; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), x = Math.sign(C) * Math.pow(Math.abs(C), 2 / e), y = Math.sign(S) * Math.pow(Math.abs(S), 2 / e); p.push(x * w * (1 + (tp - 1) * Math.max(0, y)), c + y * h, z); } }
  for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; ix.push(a, b, c, b, d, c); } for (const [j, f] of [[0, 1], [st.length - 1, 0]]) { const c = p.length / 3, q = st[j]; p.push(0, (q[2] + q[3]) / 2, q[0]); for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; f ? ix.push(c, b, a) : ix.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
export function textTex(lines, w, h, bg, fg, font = 900) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = lines.length; lines.forEach((t, i) => { let f = h / n * .8; const F = () => g.font = `${font} ${f}px "Black Han Sans","IBM Plex Sans KR","Malgun Gothic",sans-serif`; F(); while (g.measureText(t).width > w * .92) { f *= .94; F(); } g.fillText(t, w / 2, h * (i + .54) / n); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function sign(lines, w, h, bg, fg, k = 1.5) { const m = new THREE.MeshBasicMaterial({ map: textTex(lines, 1024, Math.round(1024 * h / w), bg, fg), transparent: !bg, side: THREE.DoubleSide }); m.color.setScalar(k); m.fog = false; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.layers.enable(1); return o; }
export { mat, glow, cloth };
