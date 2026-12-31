// 미리 구워 둔 모형(스포츠카, 나무)과 사진 질감을 읽는다
import * as THREE from 'three';
export const MD = {}, TX = {};
const D = new URL('../data/', import.meta.url).href;
const tex = (n, rep) => new Promise(ok => new THREE.TextureLoader().load(D + n, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; ok(t); }, undefined, () => ok(null)));
export async function loadModels() {
  const [b, ...t] = await Promise.all([fetch(D + 'models.bin').then(r => { if (!r.ok) throw new Error('모형을 불러오지 못했습니다. 새로 고침해 주세요.'); return r.arrayBuffer(); }), tex('leaf_oak.webp'), tex('leaf_aspen.webp'), tex('leaf_pine.webp'), tex('bark.webp', 1), tex('grass.webp', 1)]);
  [TX.oak, TX.ash, TX.pine, TX.bark, TX.grass] = t; if (TX.bark) TX.bark.repeat.set(16, 16); const L = new DataView(b).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), o = 4 + L;
  for (const e of J) { const P = new Int16Array(b, o + e.p, e.n * 4), N = new Int8Array(b, o + e.q, e.n * 4), p = new Float32Array(e.n * 3), n = new Float32Array(e.n * 3); for (let i = 0; i < e.n; i++) for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[i * 4 + k] / 32767 * e.s; n[i * 3 + k] = N[i * 4 + k] / 127; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); if (e.u !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, o + e.u, e.n * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(e.w === 4 ? new Uint32Array(b, o + e.i, e.c) : new Uint16Array(b, o + e.i, e.c), 1)); (MD[e.g] ??= {})[e.m] = g; }
}
