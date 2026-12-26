// 나무: 카메라를 따라 감기는 숲과 도시 가로수. 넓은잎·바늘잎·사이프러스를 한 뼈대에서 바꾼다
import * as THREE from 'three';
import { E, COM, HF, SHX, rng, vn, clamp } from './gl.js';
import { hAt, mAt } from './world.js';
const VS = /* glsl */`${COM}${HF}uniform sampler2D tM,tN;uniform float uL;uniform vec2 uRim;uniform vec3 uCam;
#ifdef LIST
attribute vec4 iA;attribute float iT;
#else
attribute vec4 iA;
#endif
attribute vec3 p2;attribute float tr;varying vec3 vP,vN,vC;varying float vT,vA;varying vec3 vO;
void main(){float ty,s;vec3 b;float r1,cold=.4;
#ifdef LIST
 b=iA.xyz;s=iA.w;ty=iT;r1=fract(iA.x*.317+iA.z*.713);float d=distance(b.xz,uCam.xz);
#else
 vec2 c=uCam.xz;vec2 w=mod(iA.xy*uL-c,uL)-.5*uL+c;float d=distance(w,c);vec2 u=(w+8192.)/16384.;vec4 m=texture2D(tM,u);r1=iA.z;cold=m.g;float want=smoothstep(.12,.8,m.r)*.98+step(.3,m.b)*.028;b=vec3(w.x,hgt(w),w.y);vec4 nn=texture2D(tN,u);float sl=length(nn.xy*2.-1.);s=step(iA.w,want)*smoothstep(uRim.y,uRim.y*.86,d)*smoothstep(uRim.x*.80,uRim.x,d+.01)*step(2.2,b.y)*step(sl,.42)*step(nn.b,.3)*step(max(abs(w.x),abs(w.y)),8100.);s*=.75+.6*r1;
 float cn=smoothstep(.30,.62,cold+.16*smoothstep(60.,170.,b.y)+(iA.w/max(want,.01)-.5)*.32);ty=cn>.5?1.:(cold<.17&&r1>.62?2.:0.);b.y-=.4;
#endif
 float cone=step(.5,ty)*step(ty,1.5),cyp=step(1.5,ty);vec3 p=mix(position,p2,max(cone,cyp));p.xz*=mix(1.,.36,cyp);p.y*=mix(1.,1.12,cone);float a=r1*40.;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));p.xz=R*p.xz;vec3 n=normal;if(cone+cyp>.5)n=normalize(vec3(p2.x,.9,p2.z)+n*.3);n.xz=R*n.xz;
 if(s<.02){gl_Position=vec4(2.,2.,2.,1.);return;}p*=s*FS;p.x+=sin(uT*1.1+b.x*.1)*.02*uWind*p.y;vP=b+p;vN=n;vT=tr;vO=position*1.3+r1*7.;
 vec3 g=mix(vec3(.055,.100,.026),vec3(.115,.150,.038),fract(r1*7.3));g=mix(g,vec3(.022,.052,.024)*(.8+.5*fract(r1*5.)),cone);g=mix(g,vec3(.030,.055,.022),cyp);g=mix(g,vec3(.105,.120,.050),(1.-max(cone,cyp))*smoothstep(.22,.10,cold)*.8);vC=mix(g,vec3(.12,.085,.055),tr);vA=mix(.45,1.,clamp(position.y*.6,0.,1.));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const FS = /* glsl */`precision highp float;precision highp sampler2DShadow;${COM}${SHX}varying vec3 vP,vN,vC,vO;varying float vT,vA;
void main(){vec3 N=normalize(vN),W=normalize(cameraPosition-vP);float l=length(cameraPosition-vP);vec4 t1=texture2D(tD,vec2(vO.x+vO.z,vO.y+vO.z*.5)*.23),t2=texture2D(tD,vec2(vO.x-vO.z,vO.y*1.1)*.71);float k=t1.r*.55+t2.r*.45;
#ifndef DEP
 float rim=abs(dot(N,W));if(vT<.5&&l<700.&&rim<.55*(k*1.5-.32)*smoothstep(700.,200.,l))discard;
#endif
 N=normalize(N+(1.-vT)*vec3(t1.b-.5,(t2.a-.5),t1.a-.5)*1.7);vec3 a=vC*(vT>.5?1.:.45+1.15*k);
#ifdef DEP
 gl_FragColor=vec4(1.);
#else
 float s=shad(vP,vec3(0.,1.,0.)*.7);float nl=dot(N,uSunD);vec3 c=a*(uSunC*s*(max(nl,0.)*.85+.10)+mix(uGnd,uSky,N.y*.5+.5)*vA);c+=a*uSunC*s*pow(max(dot(-W,uSunD),0.),3.)*.8*(1.-vT);
 if(uLC.x>0.){vec3 L=uLP-vP;float ld=length(L);L/=ld;c+=uLC*smoothstep(.80,.97,dot(-L,uLD))/(1.+ld*ld*.0035)*a*.8;}
 gl_FragColor=vec4(haze(c,vP),1.);
#endif
}`;
export const uCam = { value: new THREE.Vector3() };
function geo(m, n, tk) { const p = [], p2 = [], tr = [], ix = [], r = rng(5); const nz = (a, b) => .82 + .36 * vn(a * 2.2 + 3, b * 2.2 + 9); for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const v = j / n, a = i % m / m * 6.283, t = v * Math.PI, q = nz(Math.cos(a) * 2 + 5, v * 4 + Math.sin(a) * 2); p.push(Math.sin(t) * Math.cos(a) * 3.7 * q, 6.4 + Math.cos(t) * 3.9 * (.9 + .1 * q), Math.sin(t) * Math.sin(a) * 3.7 * q); const jag = j % 2 ? 1.12 : .80, y = 16 - 14.4 * v, rr = v * 3.3 * (j === n ? .1 : jag) * (.9 + .2 * q); p2.push(Math.cos(a) * rr, y, Math.sin(a) * rr); tr.push(0); } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const s = p.length / 3; for (let j = 0; j < 2; j++) for (let i = 0; i <= tk; i++) { const a = i / tk * 6.283; for (const q of [p, p2]) q.push(Math.cos(a) * (.32 - .12 * j), j * 3.6, Math.sin(a) * (.32 - .12 * j)); tr.push(1); } for (let i = 0; i < tk; i++) { const a = s + i, b = a + tk + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('p2', new THREE.Float32BufferAttribute(p2, 3)); g.setAttribute('tr', new THREE.Float32BufferAttribute(tr, 1)); g.setIndex(ix); g.computeVertexNormals(); return g; }
function mats(def, L, rim) { const u = { ...E, uL: { value: L }, uRim: { value: rim }, uCam }, mk = d => new THREE.ShaderMaterial({ uniforms: u, defines: { FS: '1.', ...def, ...d }, vertexShader: VS.replaceAll('*FS;', '*FS;'), fragmentShader: FS, side: d.DEP ? THREE.DoubleSide : THREE.FrontSide }); const m = mk({}); m.dm = mk({ DEP: 1 }); return m; }
export class Flora {
  constructor(scene, q) {
    const inst = (g, n, seed) => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); const A = new Float32Array(n * 4), r = rng(seed); for (let i = 0; i < n * 4; i++) A[i] = r(); o.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); o.instanceCount = n; return o; }; const hi = geo(9, 7, 5), lo = this.lo = geo(5, 3, 3), md = this.md = geo(7, 5, 4);
    const n1 = 2300 * q | 0, n2 = 13000 * q | 0; this.near = new THREE.Mesh(inst(hi, n1, 31), mats({}, 560, new THREE.Vector2(0, 270))); this.far = new THREE.Mesh(inst(lo, n2, 32), mats({ FS: '1.3' }, 2700, new THREE.Vector2(250, 1340))); for (const m of [this.near, this.far]) { m.frustumCulled = false; scene.add(m); } this.near.userData.cast = this.near.userData.cast2 = true; this.far.userData.cast2 = true; this.A = this.near.geometry.attributes.iA.array; this.n1 = n1; this.scene = scene; this.lm = mats({ LIST: 1 }, 1, new THREE.Vector2()); this.lists = [];
  }
  list(T, x, z) { if (!T.length) return; const g = new THREE.InstancedBufferGeometry(); for (const k in this.md.attributes) g.setAttribute(k, this.md.attributes[k]); g.setIndex(this.md.index); const A = new Float32Array(T.length * 4), t = new Float32Array(T.length); let y0 = 1e9; T.forEach((q, i) => { A[i * 4] = q[0]; A[i * 4 + 1] = q[1]; A[i * 4 + 2] = q[2]; A[i * 4 + 3] = q[3]; t[i] = q[4]; }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iT', new THREE.InstancedBufferAttribute(t, 1)); g.instanceCount = T.length; const m = new THREE.Mesh(g, this.lm); let R = 0; for (const q of T) R = Math.max(R, Math.hypot(q[0] - x, q[2] - z)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, T[0][1] + 8, z), R + 16); m.userData.cast = m.userData.cast2 = true; this.scene.add(m); this.lists.push({ m, x, z, R, T }); }
  update(p) { uCam.value.copy(p); for (const l of this.lists) l.m.visible = Math.hypot(p.x - l.x, p.z - l.z) < 2600 + l.R; }
  // 드론이 나무에 닿는지
  hit(p, r) { const L = 560, A = this.A; for (let i = 0; i < this.n1; i++) { const o = i * 4; let x = (A[o] * L - p.x) % L; if (x < 0) x += L; x -= L / 2; if (x > 6 || x < -6) continue; let z = (A[o + 1] * L - p.z) % L; if (z < 0) z += L; z -= L / 2; if (z > 6 || z < -6) continue; const X = p.x + x, Z = p.z + z, want = clamp((mAt(X, Z, 0) - .12) / .68) * .98 + (mAt(X, Z, 2) > .3 ? .028 : 0); if (A[o + 3] > want) continue; const h = hAt(X, Z), s = .75 + .6 * A[o + 2]; if (h < 2.2 || p.y > h + 11 * s || p.y < h - 1) continue; if (Math.hypot(x, z) < 2.6 * s + r) return [x, z]; } for (const l of this.lists) if (l.m.visible && Math.hypot(p.x - l.x, p.z - l.z) < l.R + 8) for (const q of l.T) { const x = q[0] - p.x, z = q[2] - p.z; if (x * x + z * z < 9 * q[3] * q[3] + r && p.y < q[1] + 10 * q[3] && p.y > q[1] + 1.5) return [x, z]; } return null; }
}
