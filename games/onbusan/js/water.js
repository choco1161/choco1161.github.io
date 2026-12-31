// 바다: 거울처럼 한 번 더 그린 장면을 잔물결로 흐트러뜨려 비춘다
import * as THREE from 'three';
import { U, COMMON, WETREF } from './mats.js';
// 자바스크립트와 셰이더가 같은 물결을 쓴다 (배가 물결을 탄다)
const WV = [[.021, .013, .75, .34], [-.034, .041, 1.05, .20], [.09, -.05, 1.5, .10]];
export const wave = (x, z, t, k = 1) => { let y = 0; for (const [a, b, w, h] of WV) y += Math.sin(x * a + z * b + t * w) * h; return y * k; };
export class Water {
  constructor(scene, q) {
    this.q = q; const g = new THREE.BufferGeometry(), p = [], ix = [], A = 96, R = [0]; for (let r = 3; r < 60000; r *= 1.10) R.push(r); for (const r of R) for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); } for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uDeep: { value: new THREE.Color('#0a2f3e') } }, vertexShader: `uniform float uT;varying vec3 vWP;varying float vA;uniform sampler2D uHt;uniform vec4 uWB;void main(){vec4 w=modelMatrix*vec4(position,1.);float r=length(position.xz);float dp=clamp(-texture2D(uHt,(w.xz-uWB.xy)/uWB.zw).r/7.,0.,1.);float k=dp*(1.-smoothstep(260.,700.,r));${WV.map(([a, b, s, h]) => `w.y+=sin(w.x*${a.toFixed(3)}+w.z*${b.toFixed(3)}+uT*${s.toFixed(2)})*${h.toFixed(2)}*k;`).join('')}vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: COMMON + WETREF + `uniform vec3 uDeep;varying vec3 vWP;
vec2 nn(vec2 p){return texture2D(uNoise,p).gb-.5;}
void main(){vec2 p=vWP.xz;vec2 uv=(p-uWB.xy)/uWB.zw;bool inb=uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.;float dep=inb?-landY(p):11.;if(dep<-.6)discard;vec3 V=cameraPosition-vWP;float D=length(V);V/=D;
vec2 n=nn(p*.018+uT*vec2(.006,.004))*1.1+nn(p*.055-uT*vec2(.010,-.007))*.9+nn(p*.21+uT*vec2(.022,.03))*.7*exp(-D*.006)+nn(p*.75-uT*vec2(.05,.02))*.45*exp(-D*.03);n*=.42*mix(.35,1.,smoothstep(0.,3.,dep));vec3 N=normalize(vec3(-n.x,1.,-n.y));
float ndv=max(dot(N,V),0.02);float F=.02+.98*pow(1.-ndv,5.);F=min(F*1.25+.03,.95);vec3 Rr=reflect(-V,N);Rr.y=abs(Rr.y)+.02;vec3 sky=skyCol(normalize(Rr));vec3 rf=sky;
if(uRefOn>.5){vec4 q=uRefM*vec4(vWP.x,0.,vWP.z,1.);vec2 ru=q.xy/q.w;float sc=.55*mix(1.,.25,smoothstep(100.,3000.,D));vec2 o=n*sc*vec2(.32,1.);vec3 c=texture2D(uRef,clamp(ru+o*.5,.002,.998)).rgb*.4;c+=texture2D(uRef,clamp(ru+o,.002,.998)).rgb*.2;c+=texture2D(uRef,clamp(ru+o*vec2(.4,1.7),.002,.998)).rgb*.2;c+=texture2D(uRef,clamp(ru-o*.6,.002,.998)).rgb*.2;rf=c;}
vec3 dayl=uHor*.55+uTop*.25+uSunC*.18*max(uSun.y,0.);vec3 body=mix(vec3(.10,.38,.40),uDeep,smoothstep(.0,7.,dep))*dayl*1.15;body+=cityGlow(vWP)*uN*.05;vec3 c=mix(body,rf,F);
vec3 HV=normalize(V+uSun);float sp=pow(max(dot(N,HV),0.),420.)*step(.0,uSun.y);c+=uSunC*sp*mix(7.,1.6,min(uN,1.)*step(.1,uSun.y))*smoothstep(0.02,.2,uSun.y)+uSunC*pow(max(dot(N,HV),0.),60.)*mix(.10,.022,min(uN,1.)*step(.1,uSun.y));
float f1=texture2D(uNoise,p*.045+uT*.004).r,f2=texture2D(uNoise,p*.16-uT*vec2(.01,.006)).r,f3=texture2D(uNoise,p*.55+uT*.01).r;float fo=0.;
if(dep<3.2&&inb){float ph=dep*2.6+f1*3.2+uT*.85;float cr=pow(.5+.5*sin(ph),7.);fo=cr*smoothstep(3.2,.7,dep)*smoothstep(.36,.62,f2*.6+f3*.55);float ed=smoothstep(.55,.0,dep-.1+.25*(f1-.5));fo=max(fo,ed*smoothstep(.40,.60,f2*.45+f3*.6));fo=max(fo,.55*smoothstep(1.7,.2,dep)*smoothstep(.55,.62,abs(f2-.5)+f3*.75));}
fo+=.30*smoothstep(.73,.82,f1*.5+f2*.6)*exp(-D*.002)*smoothstep(4.,8.,dep);vec3 fc=(uHor*.75+uTop*.35+uSunC*.30*max(uSun.y+.15,0.)+cityGlow(vWP)*uN*.45+vec3(.03));c=mix(c,fc,clamp(fo,0.,.92));
c=applyFog(c,vWP);float al=smoothstep(-.02,.16,dep);gl_FragColor=vec4(c,1.);if(al<.99){gl_FragColor.a=al;}}`, transparent: true })); this.m.frustumCulled = false; this.m.renderOrder = 2; scene.add(this.m);
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(1); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); U.uRef.value = this.rt.texture; this.pl = new THREE.Plane(); this.v4 = new THREE.Vector4(); this.qv = new THREE.Vector4();
  }
  size(w, h) { const s = this.q.ref; U.uRefOn.value = s ? 1 : 0; if (s) this.rt.setSize(Math.max(8, w * s | 0), Math.max(8, h * s | 0)); }
  follow(c) { const s = 3; this.m.position.set(Math.round(c.x / s) * s, 0, Math.round(c.z / s) * s); }
  reflect(ren, scene, cam) {
    if (!this.q.ref || cam.position.y < .05) return; const c = this.cam; c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = cam.far; const e = cam.matrixWorld.elements, d = new THREE.Vector3(-e[8], -e[9], -e[10]), u = new THREE.Vector3(e[4], e[5], e[6]); c.position.set(cam.position.x, -cam.position.y, cam.position.z); c.up.set(u.x, -u.y, u.z); c.lookAt(c.position.x + d.x, c.position.y - d.y, c.position.z + d.z); c.updateMatrixWorld(); c.updateProjectionMatrix();
    U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // 물 아래 부분은 비스듬한 앞 자르기 면으로 버린다
    this.pl.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -.12, 0)).applyMatrix4(c.matrixWorldInverse); const v = this.v4.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), P = c.projectionMatrix.elements, q = this.qv; q.x = (Math.sign(v.x) + P[8]) / P[0]; q.y = (Math.sign(v.y) + P[9]) / P[5]; q.z = -1; q.w = (1 + P[10]) / P[14]; v.multiplyScalar(2 / v.dot(q)); P[2] = v.x; P[6] = v.y; P[10] = v.z + 1; P[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const on = U.uRefOn.value, sh = ren.shadowMap.autoUpdate, tm = ren.toneMapping; U.uRefOn.value = 0; U.uRef.value = null; ren.shadowMap.autoUpdate = false; ren.toneMapping = THREE.NoToneMapping; ren.setRenderTarget(this.rt); ren.clear(); ren.render(scene, c); ren.setRenderTarget(null); ren.shadowMap.autoUpdate = sh; ren.toneMapping = tm; U.uRefOn.value = on; U.uRef.value = this.rt.texture;
  }
}
