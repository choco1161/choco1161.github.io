// 렌더러 공통: 수학, 잡음, 물속 빛, 후처리
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, D2R = Math.PI / 180;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const HT = (() => { const r = rng(7), a = new Float32Array(65536); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
export function vn(x, y, m = 256) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const X = ((i % m) + m) % m, Y = ((j % m) + m) % m, X1 = (X + 1) % m, Y1 = (Y + 1) % m, A = HT[Y * 256 + X], B = HT[Y * 256 + X1], C = HT[Y1 * 256 + X], D = HT[Y1 * 256 + X1]; return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; }
export function fbm(x, y, o = 4) { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; }
const qScene = new THREE.Scene(), qCam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qScene.add(quad);
export function pass(R, mat, target) { quad.material = mat; const o = R.getRenderTarget(); R.setRenderTarget(target); R.render(qScene, qCam); R.setRenderTarget(o); }
const QUAD_V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const fsMat = (f, u = {}, defines) => new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: f, uniforms: u, defines: defines || {}, depthTest: false, depthWrite: false });
const DOWN_F = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;
void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb;c/=8.;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-4);c=min(c,vec3(24.));}gl_FragColor=vec4(c,1.);}`;
const UP_F = `precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;
void main(){vec3 c=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb;c+=2.*(texture2D(t,vUv+px*vec2(1.4,0.)).rgb+texture2D(t,vUv-px*vec2(1.4,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.4)).rgb+texture2D(t,vUv-px*vec2(0.,1.4)).rgb);gl_FragColor=vec4(c/12.*k+texture2D(b,vUv).rgb,1.);}`;
const FINAL_F = `precision highp float;uniform vec2 px;varying vec2 vUv;uniform sampler2D t,b,tR;uniform float uRay;uniform vec3 uTone;uniform float uBl,uEx,uT,uFade,uHeat,uFlash,uWarp,uDmg;uniform vec3 uFlashC;
// 계단 현상 줄이기(FXAA)
float lm(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(1.+l);}
vec3 fx(vec2 u){vec3 m=texture2D(t,u).rgb;float M=lm(m),a=lm(texture2D(t,u+px*vec2(-1.,-1.)).rgb),b1=lm(texture2D(t,u+px*vec2(1.,-1.)).rgb),c=lm(texture2D(t,u+px*vec2(-1.,1.)).rgb),d=lm(texture2D(t,u+px).rgb);float lo=min(M,min(min(a,b1),min(c,d))),hi=max(M,max(max(a,b1),max(c,d)));if(hi-lo<max(.03,hi*.12)||max(max(a,b1),max(c,d))-min(min(a,b1),min(c,d))<.05)return m;
 vec2 D=vec2(-((a+b1)-(c+d)),(a+c)-(b1+d));float r=max((a+b1+c+d)*.03,.008),k=1./(min(abs(D.x),abs(D.y))+r);D=clamp(D*k,-8.,8.)*px;vec3 A=.5*(texture2D(t,u+D*(1./3.-.5)).rgb+texture2D(t,u+D*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,u-D*.5).rgb+texture2D(t,u+D*.5).rgb);float l=lm(B);return l<lo||l>hi?A:B;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vUv,c=u-.5;float r2=dot(c,c);if(uHeat>0.)u+=uHeat*.004*vec2(sin(u.y*60.+uT*7.),cos(u.x*50.+uT*6.));
 vec3 a=fx(u);float ca=.0012*r2*4.+uWarp*.02*r2;a.r+=texture2D(t,u+c*ca).r-texture2D(t,u).r;a.b+=texture2D(t,u-c*ca).b-texture2D(t,u).b;a=max(a,0.);a+=texture2D(b,u).rgb*uBl+texture2D(tR,u).rgb*uRay;a=mix(vec3(dot(a,vec3(.25,.6,.15))),a,uTone);a=pow(max(a-.008,0.),vec3(1.16))*1.16;a*=uEx;a*=1.-r2*.62;a=mix(a,uFlashC,uFlash);a=aces(a);a=mix(a,vec3(.8,.12,.02),clamp(max(uHeat*.7,uDmg)*smoothstep(.1,.5,r2),0.,1.));a*=1.-uFade;
 a=mix(12.92*a,1.055*pow(max(a,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,a));float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(a+(n-.5)*.016,1.);}`;
const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

// 이어 붙는 잡음 표: R 굵은 무늬, G 잔 무늬, BA 기울기
export function detailTex() { const n = 512, H = new Float32Array(n * n), d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = .5, s = 0, f = 8; for (let o = 0; o < 6; o++) { s += a * vn(x / n * f, y / n * f + o * 0, f); a *= .55; f *= 2; } H[y * n + x] = s; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, h = H[i], gx = H[y * n + (x + 1) % n] - h, gy = H[((y + 1) % n) * n + x] - h; d[i * 4] = clamp(h * 1.25 - .13) * 255; d[i * 4 + 1] = vn(x / 2, y / 2, 256) * 255; d[i * 4 + 2] = clamp(.5 + gx * 6) * 255; d[i * 4 + 3] = clamp(.5 + gy * 6) * 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }

// 모든 재질이 함께 쓰는 물속 환경값
const v3 = (x, y, z) => ({ value: V(x, y, z) }), f1 = v => ({ value: v });
export const E = { uAir: { value: 0 }, uT: f1(0), uSunD: v3(.3, .9, .2), uSunC: v3(1, 1, 1), uFog: v3(.05, .3, .45), uFogD: v3(.01, .06, .12), uAbs: v3(.09, .035, .028), uSc: f1(.03), uAmb: v3(.3, .5, .6), uCau: f1(1), uDk: f1(.02), uLP: v3(), uLD: v3(0, 0, 1), uLC: v3(), tCau: f1(null), tD: f1(null), uOcc: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 999, 0, 0)) }, uFl: { value: new THREE.Vector4(0, 0, 0, 0) }, uFk: f1(1), uIce: f1(0), uWave: f1(1) };
export const WATER = /* glsl */`
uniform float uT,uSc,uCau,uDk,uAir;uniform vec3 uSunD,uSunC,uFog,uFogD,uAbs,uAmb,uLP,uLD,uLC;uniform sampler2D tCau,tD;uniform vec4 uOcc[6];uniform vec4 uFl;uniform float uFk;
float dep(float y){return exp(min(y,0.)*uDk);}
vec3 waterCol(vec3 d,float y){float u=d.y*.5+.5;vec3 c=mix(uFogD,uFog,smoothstep(.02,.78,u));c+=uFog*1.5*pow(max(d.y,0.),2.5);float s=max(dot(d,uSunD),0.);c+=uSunC*uFog*(.5*pow(s,5.)+1.2*pow(s,34.));return c*dep(y);}
vec3 skyA(vec3 d,float sun){float h=max(d.y,0.),lo=1.-smoothstep(.35,.72,uSunD.y);vec3 k=uSunC/2.3;vec3 ho=mix(vec3(.47,.62,.76),vec3(.95,.62,.42),lo)*(.35+.65*k),ze=mix(vec3(.10,.27,.58),vec3(.10,.17,.34),lo)*(.35+.65*k);vec3 c=mix(ho,ze,1.-exp(-h*3.2));float s=max(dot(d,uSunD),0.);c+=uSunC*(pow(s,7.)*.10+pow(s,60.)*.20+sun*pow(s,2200.)*30.);
 vec2 q=d.xz/(h+.16);float n=texture2D(tD,q*.045+uT*.0004).r*.62+texture2D(tD,q*.17+uT*.0007).r*.38;float cl=smoothstep(.52,.74,n)*smoothstep(.02,.16,h);float n2=texture2D(tD,q*.045+uT*.0004+uSunD.xz*.012).r*.62+texture2D(tD,q*.17+uT*.0007+uSunD.xz*.02).r*.38;c=mix(c,uSunC*(.20+.27*clamp((n-n2)*7.+.4,0.,1.))+vec3(.10,.125,.16)+uSunC*pow(s,12.)*.25,cl*.82);return c;}
vec3 fogIt(vec3 c,vec3 P){vec3 d=P-cameraPosition;float l=length(d);d/=max(l,1e-3);vec3 o;if(uAir>.5){d.y=.015;o=mix(c,skyA(normalize(d),0.),1.-exp(-l*.00055));}else o=c*exp(-uAbs*l)+waterCol(d,cameraPosition.y)*(1.-exp(-uSc*l));return o;}
float caus(vec3 P){vec2 q=P.xz-uSunD.xz/uSunD.y*P.y;return texture2D(tCau,q*.105).r;}
vec3 lit(vec3 a,vec3 N,vec3 P,vec3 W,float gl,float sp,float tr){
 float dk=dep(P.y),nl=dot(N,uSunD);float w=clamp((nl+.25)/1.25,0.,1.);float cf=P.y>0.?0.:uCau*exp(P.y*.022);vec3 sun=uSunC*dk*exp(P.y*uAbs*.35);
 float oc=1.;for(int i=0;i<6;i++){vec4 o=uOcc[i];if(o.w>0.){vec3 q=o.xyz-P;float al=dot(q,uSunD);if(al>o.w*.8){float dd=length(q-uSunD*al);oc*=1.-.62*(1.-smoothstep(o.w*.55,o.w*1.5+al*.12,dd))*exp(-al*.035);}}}
 float ca=mix(1.,.32+1.75*caus(P),clamp(cf,0.,1.));
 vec3 c=a*(sun*w*ca*oc+uAmb*dk*mix(.5,1.,N.y*.5+.5)*mix(.75,1.,oc));
 if(tr>0.)c+=a*sun*ca*tr*(pow(max(dot(-W,uSunD),0.),2.)+.5*max(-nl,0.));
 vec3 h=normalize(uSunD+W);c+=sun*oc*ca*sp*pow(max(dot(N,h),0.),gl);
 vec3 L=uLP-P;float ld=length(L);L/=ld;float cone=smoothstep(.70,.985,dot(-L,uLD));vec3 lc=uLC*cone*(.16+.84*smoothstep(3.,24.,ld))/(1.+ld*ld*.010)*exp(-uAbs*ld);c+=lc*(a*max(dot(N,L)*.85+.15,0.)+sp*pow(max(dot(N,normalize(L+W)),0.),gl));
 if(uFl.w>0.){vec3 f=uFl.xyz-P;float fd=length(f);f/=fd;c+=mix(vec3(1.5,1.1,.95),vec3(.55,.95,1.),uFk)*uFl.w*a*max(dot(N,f)*.7+.3,0.)/(1.+fd*fd*.05)*exp(-uAbs*fd);}
 return c;}
`;
const CAUS_F = /* glsl */`precision highp float;varying vec2 vUv;uniform float uT;
float ca(vec2 uv,float t){vec2 p=mod(uv*6.28318,6.28318)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}
void main(){float a=ca(vUv,uT*.42+23.),b=ca(vUv*2.+.37,uT*.35+9.);gl_FragColor=vec4(clamp(a*.72+b*.34,0.,2.2),a,b,1.);}`;
// 빛줄기: 수면 무늬를 해 방향으로 내려 비추며 따라간다. 전조등 빛기둥도 함께
const RAY_F = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D tDep;uniform mat3 uCam;uniform vec2 uFov;uniform vec3 uPos;uniform vec2 uNF;uniform float uJ,uShaft;${WATER}
void main(){float z=texture2D(tDep,vUv).r;float d=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));vec3 v=vec3((vUv*2.-1.)*uFov,-1.);float k=length(v);vec3 r=normalize(uCam*v);float L=min(d*k,58.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uJ);vec3 s=vec3(0.);float n=float(NS),st=L/n;
 float ph=.35+1.3*pow(max(dot(r,uSunD),0.),3.);
 for(int i=0;i<NS;i++){float t=(float(i)+j)*st;vec3 p=uPos+r*t;if(p.y>-.05)continue;vec2 q=(p.xz-uSunD.xz/uSunD.y*p.y);float c=texture2D(tCau,q*.031).g*texture2D(tCau,q*.017+.4).g*1.7;s+=uSunC*uFog*c*ph*uShaft*.55*exp(p.y*.032)*exp(-uAbs*t*.8)*st;
  }
 for(int i=0;i<NS;i++){float x=(float(i)+j)/n,t=x*x*L,sw=2.*x*L/n;vec3 p=uPos+r*t;if(p.y>-.05)continue;vec3 l=p-uLP;float ld=length(l);float co=smoothstep(.78,.99,dot(l/max(ld,.01),uLD));s+=uLC*co*(uDk>0.?.0013:.00055)/(1.+ld*ld*.006)*exp(-uAbs*(t+ld))*sw;
  if(uFl.w>0.){vec3 f=p-uFl.xyz;s+=vec3(.4,.9,1.)*uFl.w*uFk*.012/(.4+dot(f,f)*.6)*exp(-uAbs*t)*sw;}}
 gl_FragColor=vec4(s,1.);}`;
const BLUR_F = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(t,vUv+px*vec2(float(x),float(y))*1.3).rgb;gl_FragColor=vec4(c/9.,1.);}`;

export class Post {
  constructor(R, q) {
    this.R = R; this.n = 5; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.ms }); this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType; this.d = []; this.u = []; for (let i = 0; i < this.n; i++) { this.d.push(half(4, 4)); this.u.push(half(4, 4)); }
    this.dm = fsMat(DOWN_F, { t: f1(null), px: { value: new THREE.Vector2() }, th: f1(0) }); this.um = fsMat(UP_F, { t: f1(null), b: f1(null), px: { value: new THREE.Vector2() }, k: f1(.8) }); this.ra = half(4, 4); this.rb = half(4, 4); this.rs = q.ray;
    this.rm = fsMat(RAY_F, { ...E, tDep: f1(this.rt.depthTexture), uCam: { value: new THREE.Matrix3() }, uFov: { value: new THREE.Vector2() }, uPos: f1(V()), uNF: { value: new THREE.Vector2() }, uJ: f1(0), uShaft: f1(1) }, { NS: q.steps }); this.bm = fsMat(BLUR_F, { t: f1(null), px: { value: new THREE.Vector2() } });
    this.cr = half(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); this.cm = fsMat(CAUS_F, { uT: E.uT }); E.tCau.value = this.cr.texture;
    this.f = { px: { value: new THREE.Vector2() }, t: f1(this.rt.texture), b: f1(null), tR: f1(this.rb.texture), uRay: f1(1), uTone: v3(1.08, 1.08, 1.08), uBl: f1(.3), uEx: f1(1), uT: f1(0), uFade: f1(0), uHeat: f1(0), uFlash: f1(0), uWarp: f1(0), uDmg: f1(0), uFlashC: f1(V(.7, 1.1, 1.3)) }; this.fm = fsMat(FINAL_F, this.f);
  }
  size(w, h) { this.f.px.value.set(1 / w, 1 / h); this.rt.setSize(w, h); const a = Math.max(2, Math.round(w * this.rs)), b = Math.max(2, Math.round(h * this.rs)); this.ra.setSize(a, b); this.rb.setSize(a, b); this.bm.uniforms.px.value.set(1 / a, 1 / b); for (let i = 0; i < this.n; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.d[i].setSize(w, h); this.u[i].setSize(w, h); } }
  render(scene, cam) {
    const R = this.R; if (E.uCau.value > 0) pass(R, this.cm, this.cr); R.setRenderTarget(this.rt); R.clear(); R.render(scene, cam); const u = this.rm.uniforms, t = Math.tan(cam.fov * D2R / 2); u.uCam.value.setFromMatrix4(cam.matrixWorld); u.uFov.value.set(t * cam.aspect, t); u.uPos.value.copy(cam.position); u.uNF.value.set(cam.near, cam.far); u.uJ.value = (u.uJ.value + .618) % 1; pass(R, this.rm, this.ra); this.bm.uniforms.t.value = this.ra.texture; pass(R, this.bm, this.rb);
    let s = this.rt; const px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height); for (let i = 0; i < this.n; i++) { this.dm.uniforms.t.value = s.texture; px(this.dm, s); this.dm.uniforms.th.value = i ? 0 : .95; pass(R, this.dm, this.d[i]); s = this.d[i]; }
    for (let i = this.n - 2; i >= 0; i--) { this.um.uniforms.t.value = s.texture; px(this.um, s); this.um.uniforms.b.value = this.d[i].texture; pass(R, this.um, this.u[i]); s = this.u[i]; } this.f.b.value = s.texture; pass(R, this.fm, null);
  }
}

// 바다 생물·지형·배가 모두 쓰는 재질
const VERT = /* glsl */`
attribute vec3 col;attribute float tx;attribute vec2 fl;varying vec3 vP,vN,vC,vO;varying vec2 vUv;varying float vTx,vFl;
uniform float uPh,uAmp,uK,uLen,uBend,uFlp,uFr,uTm,uSw,uBv,uTl,uFp,uFa,uFw,uR0;uniform vec3 uCurr,uEn;
#ifdef FINS
attribute vec4 pv;uniform vec4 uFn;
#endif
#ifdef SCHOOL
attribute vec4 iA;uniform vec3 uC,uR,uHd;uniform float uMd,uW,uStm,uSz;uniform vec4 uPred[5];
vec3 pos(float t){float a=iA.y*6.28318,r=iA.x,h=iA.z*2.-1.;vec3 q;
 if(uMd<.5){float rr=mix(.30,1.,sqrt(r));float th=a+t*uW*(1.35-.6*rr)*(1.+.25*(iA.w-.5));float wob=sin(t*.6+h*3.+a)*.12;q=vec3(cos(th)*rr*(1.-.45*h*h),h+wob+.1*sin(th*2.+t),sin(th)*rr*(1.-.45*h*h))*uR;}
 else if(uMd<1.5){float l=iA.y*2.-1.;vec3 sd=normalize(cross(vec3(0.,1.,0.),uHd));float w=sin(l*4.+t*.8)*.7;q=uHd*(l*uR.x+sin(t*.5+iA.w*40.)*.6)+sd*((r*2.-1.)*uR.z*(1.-.5*l*l)+w*uR.z)+vec3(0.,h*uR.y*(1.-.6*l*l)+sin(l*5.-t)*.3*uR.y,0.);}
 else{float f=.35+iA.w*.5;q=vec3(cos(a)*sqrt(r),h,sin(a)*sqrt(r))*uR+vec3(sin(t*f+iA.w*50.),.5*sin(t*f*1.3+iA.x*40.),cos(t*f*.8+iA.w*31.))*(.35+uR.x*.12);}
 vec3 p=uC+q;for(int i=0;i<5;i++){vec4 b=uPred[i];if(b.w>0.){vec3 d=p-b.xyz;float l=length(d)+.01;p+=d/l*b.w*exp(-l*l/(b.w*b.w*1.1));}}
 return p;}
#endif
void main(){vec3 p=position,n=normal;vC=col;vTx=tx;vUv=uv;vFl=fl.x;float ph=uPh,tm=uTm;
#ifdef USE_INSTANCING
 ph+=instanceMatrix[3].x*1.7+instanceMatrix[3].z;tm+=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;
#endif
#ifdef USE_INSTANCING_COLOR
 vC*=instanceColor;
#endif
#ifdef SCHOOL
 // 꼬리 박자는 그 물고기가 실제로 나아가는 빠르기에 맞춘다
 if(uMd<.5){float rr=mix(.30,1.,sqrt(iA.x));ph=uStm*clamp(uW*(1.35-.6*rr)*rr*uR0*8.2/(uSz*(.8+.4*iA.w)),6.,42.);}else ph=uStm*uFr*(.8+iA.w*.5)*1.6;ph+=iA.w*60.;
#endif
 vO=p;
#ifdef FINS
 // 지느러미: 뿌리를 축으로 돌고(uFn.x), 내리칠 때 앞날이 숙고(y), 뒤로 젓는다(w). 끝은 뿌리보다 늦게 따라온다
 if(pv.w!=0.){float sg=sign(pv.x),g=pv.w,h=uFp-fl.y;h+=.35*sin(h);float c=cos(h),dz=p.z-pv.z,tw=uFn.y*c*g;p.y+=dz*tw;n.z-=tw*n.y;p.z+=uFn.w*c*g*abs(p.x-pv.x);
  float th=((uFn.z+uFn.x*sin(h+uFw*dz))*sg+uFa)*g,S=sin(th),C=cos(th);mat2 m=mat2(C,S,-S,C);p.xy=pv.xy+m*(p.xy-pv.xy);n.xy=m*n.xy;}
#endif
#if SWIM>0
 // 몸 물결: 머리는 조금 되받아 흔들리고, 목 뒤가 가장 조용하며, 꼬리로 갈수록 커진다. 꼬리 끝은 한 박자 늦게 휜다
 float s=clamp(.5-p.z/uLen,-.05,1.15);float e=uEn.x+uEn.y*s+uEn.z*s*s,de=uEn.y+2.*uEn.z*s,w=uAmp*uSw;
#if SWIM==1
 float tp=abs(p.y);
#else
 float tp=abs(p.x);
#endif
 float q=ph-s*uK-smoothstep(.88,.97,s)*tp*uTl;float of=w*uLen*e*sin(q),sl=-w*(de*sin(q)-e*uK*cos(q)),bz=p.z/uLen;
#if SWIM==1
 p.x+=of;n.z-=sl*n.x;
#else
 p.y+=of;n.z-=sl*n.y;
#endif
 p.x+=uBend*uLen*(bz*bz-.03);p.y+=uBv*uLen*(bz*bz-.03);n.z-=2.*bz*(uBend*n.x+uBv*n.y);
#endif
#if FL==1
 // 가오리: 날개가 활처럼 휘며 오르내린다
 {float h=ph*uFr-fl.y;h+=.3*sin(h);float A=fl.x*uFlp*uSw,f=A*(sin(h)+.18),ax=abs(p.x);p.y+=f;p.x-=sign(p.x)*f*f/(ax+.15)*.55;n.x-=sign(p.x)*f*1.7/(ax+.06)*n.y;n.z-=A*cos(h)*uFw*n.y;}
#elif FL==2
 float f=fl.x*uFlp;p.x+=f*(sin(tm*uFr+fl.y+p.y*.9)+.45*sin(tm*uFr*1.9+fl.y*2.3))+uCurr.x*fl.x;p.z+=f*(cos(tm*uFr*.83+fl.y*1.7)+.4*sin(tm*uFr*2.3+fl.y))+uCurr.z*fl.x;
#elif FL==3
 // 해파리: 갓을 빠르게 오므리고 천천히 편다. 촉수는 늦게 따라 흔들린다
 {float rim=fl.x,d=max(rim-1.,0.),u=fract(ph/6.28318-d*.22);float c=u<.3?smoothstep(0.,.3,u):1.-smoothstep(.3,1.,u);float r=min(length(p.xz)*2.,1.),k=exp(-d*1.6);p.xz*=1.+k*(.07-.34*c*r*r);
 if(rim<=1.){p.y+=c*(.11*(1.-rim*rim)-.05*rim*rim);n.y+=c*.2*rim;}else{p.y-=.05*c*r*r*k;p.x+=d*uFlp*sin(tm*.9+fl.y-d*2.2)+uCurr.x*d*d;p.z+=d*uFlp*cos(tm*.7+fl.y*1.6-d*1.9)+uCurr.z*d*d;}}
#elif FL==4
 // 게 다리: 디딘 동안은 바닥에 붙어 뒤로 밀리고, 든 동안 앞으로 옮긴다
 if(fl.x>0.){float u=fract(ph/6.28318+fl.y),st=step(u,.62),k=(u-.62)/.38;p.x+=fl.x*uFlp*uSw*mix(-1.+2.*smoothstep(0.,1.,k),1.-2.*u/.62,st);p.y+=fl.x*uSw*(1.-st)*.13*sin(k*3.1416);}
#elif FL==5
 // 오징어: 외투막을 오므려 물을 뿜고, 다리는 끝으로 물결친다
 {float h=tm*uFr*2.-p.z*6.+fl.y;p.x+=fl.x*uFlp*sin(h);p.y+=fl.x*uFlp*.75*cos(h*.9+1.);p.xy*=1.-.16*uSw*smoothstep(-.25,-.36,p.z)*smoothstep(-.75,-.55,p.z);}
#endif
#ifdef SCHOOL
 vec3 a=pos(uStm),b=pos(uStm+.06);vec3 fw=normalize(b-a+vec3(1e-4));vec3 rt=normalize(cross(vec3(0.,1.,0.),fw)),up=cross(fw,rt);float sc=uSz*(.8+.4*iA.w);float ro=sin(iA.w*90.+uStm*1.3)*.35;vec3 r2=rt*cos(ro)+up*sin(ro),u2=up*cos(ro)-rt*sin(ro);
 vec4 wp=vec4(a+(r2*p.x+u2*p.y+fw*p.z)*sc,1.);vN=normalize(r2*n.x+u2*n.y+fw*n.z);
#else
 vec4 wp=vec4(p,1.);
#ifdef USE_INSTANCING
 wp=instanceMatrix*wp;n=mat3(instanceMatrix)*n;
#endif
 wp=modelMatrix*wp;vN=normalize(mat3(modelMatrix)*n);
#endif
 vP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;
const FRAG = /* glsl */`precision highp float;varying vec3 vP,vN,vC,vO;varying vec2 vUv;varying float vTx,vFl;uniform sampler2D map;uniform float uGl,uSp,uTr,uSil,uBmp,uOp,uTm;uniform vec3 uTint,uMoss;${WATER}
vec4 tri(vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(tD,p.zy*s)*w.x+texture2D(tD,p.xz*s)*w.y+texture2D(tD,p.xy*s)*w.z;}
// 바위 겉: 크기와 방향이 다른 무늬 네 겹을 겹쳐, 멀리서는 되풀이가 안 보이고 가까이서는 결이 또렷하다
const mat3 RA=mat3(.80,.36,-.48,-.60,.48,-.64,0.,.80,.60),RB=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60);
vec4 rockT(vec3 p,vec3 n,out vec3 g,out float hv){float d=length(p-cameraPosition),k3=exp(-d*.035),k4=exp(-d*.12);vec3 pb=RA*p,nb=RA*n,pc=RB*p,nc=RB*n;vec4 a=tri(p,n,.043),b=tri(pb,nb,.171),c=tri(pc,nc,.63),e=k4>.03?tri(pb,nb,2.7):vec4(.5);
 float cr=1.-smoothstep(.0,.085,abs(c.r-.47)),cr2=1.-smoothstep(.0,.05,abs(b.r-.5));hv=a.r*.42+b.r*.33+mix(.5,c.r,k3)*.17+mix(.5,e.r,k4)*.16;float cv=(cr*.35*k3+cr2*.30)*smoothstep(.35,.6,a.g*.3+b.g*.7);hv-=cv*.22;g=((a.bar-.5)*.7+(b.bar-.5)*RA*1.0+(c.bar-.5)*RB*1.1*k3+(e.bar-.5)*RA*1.0*k4);return vec4(a.r,b.r,c.g,1.-cv);}
void main(){vec3 N=normalize(vN),W=normalize(cameraPosition-vP);
#ifdef DBL
 if(dot(N,W)<0.)N=-N;
#endif
 vec3 a=vC;float sil=uSil,em=0.;if(vTx<0.){em=-vTx;}
#ifdef TEX
 vec4 t=texture2D(map,vUv);float k=clamp(vTx,0.,1.);a=mix(a,t.rgb,k);sil*=mix(.35,t.a,k);
#endif
#ifdef TERR
 vec4 d1=texture2D(tD,vP.xz*.021),d2=texture2D(tD,vP.xz*.13),d3=texture2D(tD,vP.zx*.62);vec3 rg;float hv;vec4 rt=rockT(vP,N,rg,hv);float rk=smoothstep(.42,.60,vC.r+(d2.r-.5)*.5+(d1.r-.5)*.3);
 float rp=sin(vP.x*3.1+vP.z*2.1+d1.r*16.+d2.r*4.);vec3 sand=uTint*(.80+.3*d2.r+.16*(d3.g-.5)+.05*rp);sand=mix(sand,sand*vec3(.72,.74,.70),smoothstep(.5,.75,d1.r)*.6);
 vec3 rock=mix(vec3(.075,.070,.064),vec3(.36,.325,.285),smoothstep(.22,.78,hv));float ms=smoothstep(.45,.75,rt.x+N.y*.25+vC.g-.35)*smoothstep(-.1,.6,N.y);rock=mix(rock,uMoss*(.45+1.1*hv),ms*.8);rock=mix(rock,vec3(.40,.17,.21)*(.5+hv),smoothstep(.60,.74,rt.y)*.5*vC.b);rock=mix(rock,uTint*(.55+.5*hv),smoothstep(.45,.95,N.y)*smoothstep(.50,.36,hv)*.55);
 float e0=smoothstep(.30,.70,rk+(hv-.5)*.9);rk=e0;a=mix(sand*mix(1.,.72,smoothstep(.0,.3,rk)),rock*mix(.6,1.,rt.w),rk);vec2 g=((d2.ba-.5)*.7+(d3.ba-.5)*.5)*(1.-rk);g+=vec2(.28,.19)*cos(vP.x*3.1+vP.z*2.1+d1.r*16.+d2.r*4.)*(1.-rk)*.55;N=normalize(N-vec3(g.x,0.,g.y)*.9-rg*rk*1.25);
#endif
#ifdef ROCK
 vec3 rg;float hv;vec4 rt=rockT(vP,N,rg,hv);a*=mix(.26,1.12,smoothstep(.22,.78,hv))*mix(.6,1.,rt.w);float ms=smoothstep(.40,.72,rt.x+N.y*.3-.1)*smoothstep(-.1,.6,N.y);a=mix(a,uMoss*(.45+1.1*hv),ms*.8);a=mix(a,uTint*(.5+.8*hv),smoothstep(.58,.74,rt.y)*.5);N=normalize(N-rg*1.2);
#endif
#ifdef BUMP
 vec4 r2=tri(vO,normalize(vO+.01),uBmp);a*=.82+.36*r2.r;N=normalize(N-(r2.bar-.5)*.35);
#endif
 float fr=pow(1.-max(dot(N,W),0.),3.);
 vec3 c=lit(a,N,vP,W,uGl,uSp,uTr);
 if(sil>0.){vec3 r=reflect(-W,N);vec3 e=waterCol(r,vP.y)*1.5+uSunC*dep(vP.y)*.10*pow(max(dot(r,uSunD),0.),8.);vec3 L=uLP-vP;float ld=length(L);L/=ld;e+=uLC*smoothstep(.76,.98,dot(-L,uLD))*pow(max(dot(r,L),0.),14.)*.5/(1.+ld*ld*.012);c=mix(c,e*(.55+.6*a),clamp(sil*(.45+.55*fr),0.,1.));}
 c+=waterCol(reflect(-W,N),vP.y)*fr*.28;
 c+=a*em;float al=1.;
#ifdef TRANSP
 al=vFl>1.0001?uOp*.42:clamp(uOp*(.35+1.5*pow(1.-abs(dot(N,W)),1.6)),0.,1.);
#endif
#ifdef GLASS
 al=.10+.75*fr;c=waterCol(reflect(-W,N),vP.y)*1.6+uSunC*dep(vP.y)*pow(max(dot(reflect(-W,N),uSunD),0.),90.)*3.;
#endif
 vec3 o=fogIt(c,vP);
#if defined(TRANSP)||defined(GLASS)
 al*=exp(-uSc*length(cameraPosition-vP)*.7);
#endif
 gl_FragColor=vec4(o,al);}`;
export function seaMat(o = {}) {
  const D = { SWIM: o.swim || 0, FL: o.fl || 0 }; if (o.fins) D.FINS = 1; for (const k of ['TEX', 'TERR', 'ROCK', 'BUMP', 'TRANSP', 'GLASS', 'SCHOOL', 'DBL']) if (o[k]) D[k] = 1; if (o.map) D.TEX = 1; if (o.bump) D.BUMP = 1;
  const u = { ...E, map: f1(o.map || null), uPh: f1(0), uAmp: f1(o.amp || 0), uK: f1(o.k ?? 5), uLen: f1(o.len || 1), uBend: f1(0), uBv: f1(0), uSw: f1(1), uTl: f1(o.tl ?? 5), uFp: f1(0), uFa: f1(0), uFw: f1(o.fw || 0), uFn: { value: new THREE.Vector4(0, 0, 0, 0) }, uEn: f1(V(...(o.en || [.2, -.825, 1.625]))), uFlp: f1(o.flp ?? 1), uFr: f1(o.fr ?? 1), uTm: E.uT, uCurr: f1(V()), uGl: f1(o.gl ?? 24), uSp: f1(o.sp ?? .12), uTr: f1(o.tr || 0), uSil: f1(o.sil || 0), uBmp: f1(o.bump || 1), uOp: f1(o.op ?? .5), uTint: f1(V(...(o.tint || [.7, .6, .45]))), uMoss: f1(V(...(o.moss || [.16, .17, .08]))) };
  if (o.SCHOOL) Object.assign(u, { uR0: f1(o.r0 || 5), uC: f1(V()), uR: f1(V(4, 3, 4)), uHd: f1(V(0, 0, 1)), uMd: f1(o.md || 0), uW: f1(o.w ?? .7), uStm: f1(0), uSz: f1(o.sz || 1), uPred: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0)) } });
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: D, transparent: !!(o.TRANSP || o.GLASS), depthWrite: !(o.TRANSP || o.GLASS), side: o.DBL || o.TRANSP ? THREE.DoubleSide : THREE.FrontSide });
}
// 물 배경, 수면, 떠다니는 알갱이
export function domeMesh() { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { ...E }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*50.,1.);}', fragmentShader: `precision highp float;varying vec3 vD;${WATER}void main(){vec3 d=normalize(vD);if(uAir>.5){d.y=max(d.y,.004);d=normalize(d);gl_FragColor=vec4(skyA(d,1.),1.);return;}gl_FragColor=vec4(waterCol(d,cameraPosition.y),1.);}` })); m.frustumCulled = false; m.renderOrder = -100; return m; }
export function surfaceMesh() {
  const g = new THREE.PlaneGeometry(2, 2, 150, 150), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const f = q => Math.sign(q) * (42 * Math.abs(q) + 1960 * Math.abs(q) ** 5); P.setXY(i, f(P.getX(i)), f(P.getY(i))); } g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...E }, vertexShader: 'varying vec3 vP;uniform float uT,uWave;void main(){vec4 w=modelMatrix*vec4(position,1.);float k=1.-smoothstep(60.,220.,length(position.xz));w.y+=k*uWave*(.20*sin(w.x*.13+w.z*.05+uT*.85)+.13*sin(w.z*.21-w.x*.08-uT*1.1)+.05*sin((w.x+w.z)*.37+uT*1.7));vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `precision highp float;varying vec3 vP;uniform float uIce,uWave;${WATER}
void main(){vec3 d=vP-cameraPosition;float l=length(d);vec3 r=d/l;vec2 q=vP.xz;float t=uT;vec2 g=(texture2D(tD,q*.012+vec2(t*.006,t*.004)).ba-.5)*1.5+(texture2D(tD,q*.041-vec2(t*.013,-t*.009)).ba-.5)*1.1+(texture2D(tD,q.yx*.13+t*.02).ba-.5)*.6;g+=.10*vec2(cos(q.x*.32+t*1.1+q.y*.13),cos(q.y*.27-t*.9+q.x*.2));
 if(uAir>.5){vec2 g2=(texture2D(tD,q*.31+vec2(t*.05,-t*.04)).ba-.5)*.9*exp(-l*.03);float ds=exp(-l*.006);g=(g*.62+g2)*uWave*mix(.30,1.,ds);vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(-r,N),.02);vec3 R=reflect(r,N);R.y=abs(R.y);float F=.02+.98*pow(1.-nv,5.);F=min(F,mix(.62,1.,ds));
  vec3 body=(uFog*1.15+uFogD*.8)*(.55+.45*uSunC.y/2.2)*(.75+.5*nv);float cr=vP.y/max(.01,.38*uWave);body+=uFog*.55*smoothstep(.2,1.,cr)*ds;vec3 c=mix(body,skyA(R,0.),F);vec3 h=normalize(uSunD-r);c+=uSunC*(pow(max(dot(N,h),0.),420.)*5.*ds+pow(max(dot(N,h),0.),60.)*.22);
  float fm=smoothstep(.70,.86,texture2D(tD,q*.045+t*.008).r*.75+.28*smoothstep(.3,1.,cr))*smoothstep(.35,.65,texture2D(tD,q*.4).r);c=mix(c,vec3(.8)*uSunC*.42,fm*.55*ds*step(.6,uWave));
  if(uIce>0.){float n=texture2D(tD,q*.006).r+.35*(texture2D(tD,q*.03).r-.5),e=1.-uIce,cw=smoothstep(4.5,8.5,length(q-uLP.xz)+3.*texture2D(tD,q*.09).r),ck=smoothstep(.030,.045,abs(texture2D(tD,q*.021+.3).r-.5)),ic=smoothstep(e,e+.012,n)*cw*ck,ed=smoothstep(e-.03,e,n)*(1.-ic);c=mix(c,vec3(.12,.42,.50),ed*.6);float sh=texture2D(tD,q*.05).r;c=mix(c,vec3(.80,.86,.92)*(.42+.30*uSunC.y*.8)*(.72+.4*sh),ic);}
  gl_FragColor=vec4(fogIt(c,vP),1.);return;}
 g*=uWave*exp(-l*.012);
 vec3 N=normalize(vec3(g.x,-1.,g.y));float c=dot(-r,N);vec3 T=refract(r,N,1.333);vec3 col;vec3 R=reflect(r,N);vec3 tir=waterCol(vec3(R.x,-abs(R.y),R.z),cameraPosition.y*.5)*1.25+uFog*.12;
 if(dot(T,T)<.01)col=tir;else{float F=.02+.98*pow(1.-clamp(T.y,0.,1.),5.);float s=max(dot(normalize(T),normalize(vec3(uSunD.x*1.33,uSunD.y,uSunD.z*1.33))),0.);vec3 sky=mix(vec3(.62,.80,.95),vec3(.30,.55,.85),clamp(T.y,0.,1.))*uSunC*.62+uSunC*(pow(s,18.)*1.2+pow(s,300.)*14.);col=mix(sky,tir,F);}
 if(uIce>0.){float n=texture2D(tD,q*.006).r+.35*(texture2D(tD,q*.03).r-.5);float ic=smoothstep(1.-uIce,1.03-uIce,n);float th=texture2D(tD,q*.05).r;col=mix(col,mix(vec3(.10,.30,.42),vec3(.42,.72,.80),th*th)*uSunC*.75,ic);}
 gl_FragColor=vec4(fogIt(col,vP),1.);}` })); m.frustumCulled = false; return m;
}
export function snowPoints(n, box = 34) { const r = rng(3), p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = r() * box; p[i * 3 + 1] = r() * box; p[i * 3 + 2] = r() * box; k[i] = r(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...E, uH: f1(700), uB: f1(box), uDen: f1(1) }, vertexShader: `attribute float k;uniform float uH,uB;varying float vK;varying vec3 vP;uniform float uT;void main(){vec3 q=position+vec3(sin(uT*.2+k*30.)*.6,-uT*(.04+.08*k),cos(uT*.17+k*20.)*.6);q=mod(q-cameraPosition,uB)-uB*.5+cameraPosition;vP=q;vK=k;vec4 v=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.012+.03*k*k*k)*uH/-v.z,1.,14.);if(q.y>-.2)gl_PointSize=0.;}`, fragmentShader: `precision highp float;varying float vK;varying vec3 vP;uniform float uDen,uB;${WATER}void main(){float d=length(gl_PointCoord-.5)*2.;float l=length(vP-cameraPosition);vec3 c=(uAmb*.35+uSunC*.12)*dep(vP.y);vec3 L=vP-uLP;float ld=length(L);c+=uLC*smoothstep(.80,.97,dot(L/ld,uLD))*.30/(1.+ld*ld*.02);if(uFl.w>0.){vec3 f=vP-uFl.xyz;c+=vec3(.4,.9,1.)*uFl.w*(.1+.2*uFk)/(1.+dot(f,f)*.1);}gl_FragColor=vec4(c*exp(-uAbs*l)*smoothstep(1.,.2,d)*uDen*smoothstep(uB*.5,uB*.3,l)*smoothstep(.4,1.6,l)*.55,1.);}` })); m.frustumCulled = false; m.renderOrder = 20; return m; }
