// 렌더러 공통: 수학, 잡음, 햇빛과 그림자, 후처리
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
void main(){vec3 c=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb;c+=2.*(texture2D(t,vUv+px*vec2(1.4,0.)).rgb+texture2D(t,vUv-px*vec2(1.4,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.4)).rgb+texture2D(t,vUv-px*vec2(0.,1.4)).rgb);gl_FragColor=vec4(mix(texture2D(b,vUv).rgb,c/12.,k),1.);}`;
const FINAL_F = `precision highp float;uniform vec2 px;varying vec2 vUv;uniform sampler2D t,b,tR,tN;uniform float uRay;uniform vec3 uTone;uniform float uBl,uEx,uT,uFade,uFlash,uSpd,uIce;
float lm(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(1.+l);}
vec3 fx(vec2 u){vec3 m=texture2D(t,u).rgb;float M=lm(m),a=lm(texture2D(t,u+px*vec2(-1.,-1.)).rgb),b1=lm(texture2D(t,u+px*vec2(1.,-1.)).rgb),c=lm(texture2D(t,u+px*vec2(-1.,1.)).rgb),d=lm(texture2D(t,u+px).rgb);float lo=min(M,min(min(a,b1),min(c,d))),hi=max(M,max(max(a,b1),max(c,d)));if(hi-lo<max(.03,hi*.12)||max(max(a,b1),max(c,d))-min(min(a,b1),min(c,d))<.04)return m;
 vec2 D=vec2(-((a+b1)-(c+d)),(a+c)-(b1+d));float r=max((a+b1+c+d)*.03,.008),k=1./(min(abs(D.x),abs(D.y))+r);D=clamp(D*k,-8.,8.)*px;vec3 A=.5*(texture2D(t,u+D*(1./3.-.5)).rgb+texture2D(t,u+D*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,u-D*.5).rgb+texture2D(t,u+D*.5).rgb);float l=lm(B);return l<lo||l>hi?A:B;}
// 흰 눈의 결이 날아가지 않도록 밝은 쪽을 천천히 눕히는 곡선
vec3 film(vec3 x){x=max(x,0.);return clamp((x*(1.9*x+.035))/(x*(1.75*x+.62)+.10),0.,1.);}
void main(){vec2 u=vUv,c=u-.5;float r2=dot(c,c);
 vec3 a=fx(u);float ca=.0010*r2*4.+uSpd*.006*r2;a.r+=texture2D(t,u+c*ca).r-texture2D(t,u).r;a.b+=texture2D(t,u-c*ca).b-texture2D(t,u).b;a=max(a,0.);a=mix(a,texture2D(b,u).rgb,uBl)+texture2D(tR,u).rgb*uRay;
 a*=uEx;a=mix(vec3(dot(a,vec3(.25,.6,.15))),a,uTone);a*=1.-r2*(.34+uSpd*.34);a=film(a);
 // 넘어질 때 화면 가장자리에 붙는 눈
 if(uIce>0.){vec2 w=(u-.5)*vec2(1.6,1.);float n=texture2D(tN,w*.9).r*.6+texture2D(tN,w*2.7+.3).g*.4,m=smoothstep(.40,.95,sqrt(r2)*1.5-.55+n*.75-(1.-uIce)*.75);a=mix(a,vec3(.80,.86,.93)*(.75+.35*n),m*.88);}
 a=mix(a,vec3(.93,.96,1.),uFlash);a*=1.-uFade;
 a=mix(12.92*a,1.055*pow(max(a,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,a));float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(a+(n-.5)*.014,1.);}`;
// 틈새 어둠: 깊이에서 되짚은 자리로 눈과 벽이 맞닿는 곳을 어둡게 한다
const AO_F = `precision highp float;varying vec2 vUv;uniform highp sampler2D tZ;uniform mat4 uIP;uniform vec2 px;uniform float uPr;
vec3 vp(vec2 u){float z=texture2D(tZ,u).r;vec4 p=uIP*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 P=vp(vUv);float d=-P.z;if(d>140.){gl_FragColor=vec4(1.);return;}vec3 r=vp(vUv+vec2(px.x,0.)),l=vp(vUv-vec2(px.x,0.)),t=vp(vUv+vec2(0.,px.y)),b=vp(vUv-vec2(0.,px.y));vec3 dx=abs(r.z-P.z)<abs(P.z-l.z)?r-P:P-l,dy=abs(t.z-P.z)<abs(P.z-b.z)?t-P:P-b;vec3 N=normalize(cross(dx,dy));
 float R=.75+d*.018,s=R*uPr/d,a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*6.283,o=0.;s=min(s,.16);for(int i=0;i<10;i++){float q=(float(i)+.6)/10.,th=float(i)*2.4+a;vec3 v=vp(vUv+vec2(cos(th)*px.x/px.y,sin(th))*q*s)-P;float vv=dot(v,v);o+=max(dot(v,N)-.02-d*.0012,0.)/(vv+.04)*R*max(0.,1.-vv/(R*R*1.6));}
 gl_FragColor=vec4(vec3(mix(clamp(1.-o*.21,0.,1.),1.,smoothstep(70.,140.,d))),1.);}`;
// 움직임 번짐: 지난 장면의 카메라로 되짚어, 가까운 것일수록 길게 흐른다. 알파 0인 보더는 또렷하게 남긴다
const MB_F = `precision highp float;varying vec2 vUv;uniform sampler2D t,tA;uniform highp sampler2D tZ;uniform mat4 uIV,uPV;uniform vec2 px,apx;uniform float uK,uAo;
void main(){vec4 c=texture2D(t,vUv);if(uAo>0.){float a=.25*(texture2D(tA,vUv+apx*vec2(1.2,.4)).r+texture2D(tA,vUv+apx*vec2(-.4,1.2)).r+texture2D(tA,vUv+apx*vec2(-1.2,-.4)).r+texture2D(tA,vUv+apx*vec2(.4,-1.2)).r);c.rgb*=mix(vec3(1.),mix(vec3(.30,.36,.48),vec3(1.),a),uAo);}
 if(uK<=0.||c.a<.5){gl_FragColor=vec4(c.rgb,1.);return;}
 float z=texture2D(tZ,vUv).r;vec4 p=uIV*vec4(vec3(vUv,z)*2.-1.,1.);p=uPV*vec4(p.xyz/p.w,1.);vec2 v=(vUv-(p.xy/p.w*.5+.5))*uK;float l=length(v);v*=min(1.,.045/max(l,1e-5));if(p.w<=0.||l<px.y*.8){gl_FragColor=vec4(c.rgb,1.);return;}
 float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 s=c.rgb;float w=1.;for(int i=0;i<9;i++){vec4 q=texture2D(t,vUv+v*((float(i)+j)/9.-.5)*1.6);s+=min(q.rgb,vec3(14.))*q.a;w+=q.a;}gl_FragColor=vec4(s/w,1.);}`;
const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

// 이어 붙는 잡음 표: R 굵은 무늬, G 잔 무늬, BA 기울기
export function detailTex() { const n = 512, H = new Float32Array(n * n), d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = .5, s = 0, f = 8; for (let o = 0; o < 6; o++) { s += a * vn(x / n * f, y / n * f + o * 0, f); a *= .55; f *= 2; } H[y * n + x] = s; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, h = H[i], gx = H[y * n + (x + 1) % n] - h, gy = H[((y + 1) % n) * n + x] - h; d[i * 4] = clamp(h * 1.25 - .13) * 255; d[i * 4 + 1] = vn(x / 2, y / 2, 256) * 255; d[i * 4 + 2] = clamp(.5 + gx * 6) * 255; d[i * 4 + 3] = clamp(.5 + gy * 6) * 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }

const v3 = (x, y, z) => ({ value: V(x, y, z) }), f1 = v => ({ value: v }), v2 = (x, y) => ({ value: new THREE.Vector2(x, y) });
const SHAFT_F = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec3 uS;uniform float uAs;void main(){vec3 c=vec3(0.);if(uS.z>0.){vec2 d=(uS.xy-vUv)/14.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);vec2 p=vUv+d*j;float w=1.;for(int i=0;i<12;i++){c+=texture2D(t,p).rgb*w;p+=d;w*=.9;}vec2 q=(uS.xy-vUv)*vec2(uAs,1.);c*=uS.z*exp(-dot(q,q)*1.6)/8.;}gl_FragColor=vec4(c,1.);}`;
// 모든 재질이 함께 쓰는 환경값
export const NL = 6;
export const E = { uT: f1(0), uSunD: v3(.4, .6, .3), uSunC: v3(3, 2.8, 2.4), uSky: v3(.4, .5, .7), uGnd: v3(.2, .2, .22), uHz: v3(.8, .85, .9), uZn: v3(.15, .3, .7), uGl: v3(1, .8, .5), uFog: f1(.0011), uNt: f1(0), uCl: f1(.45), uGrn: f1(0), tD: f1(null), tS: f1(null), uSM: { value: new THREE.Matrix4() }, tS2: f1(null), uSM2: { value: new THREE.Matrix4() }, uSo: v2(.2, 1.5), uLt: { value: Array.from({ length: NL }, () => new THREE.Vector4()) }, uLc: { value: Array.from({ length: NL }, () => V()) }, uNL: { value: 0 }, uWind: f1(1) };
export const COM = /* glsl */`
uniform float uT,uFog,uNt,uCl,uWind,uGrn;uniform vec3 uSunD,uSunC,uSky,uGnd,uHz,uZn,uGl;uniform sampler2D tD;
vec3 skyc(vec3 d){float h=max(d.y,0.),s=max(dot(d,uSunD),0.);vec3 c=mix(uHz,uZn,1.-exp(-h*3.2));c+=uGl*(pow(s,4.)*.18*exp(-h*3.)+pow(s,18.)*.20+pow(s,160.)*.45);return c;}
vec3 haze(vec3 c,vec3 P){vec3 v=P-cameraPosition;float l=length(v);v/=l;float f=1.-exp(-l*uFog*(.5+.9*exp(-max((P.y+cameraPosition.y)*.5,0.)*.004)));v.y=max(v.y,0.)*.6+.02;return mix(c,skyc(normalize(v))*.96,f);}
`;
export const SHX = /* glsl */`
uniform highp sampler2DShadow tS,tS2;uniform mat4 uSM,uSM2;uniform vec2 uSo;
float shad(vec3 P,vec3 N){if(uSunC.r+uSunC.g<.02)return 0.;vec3 q=(uSM*vec4(P+N*uSo.x*(1.4+2.*(1.-clamp(dot(N,uSunD),0.,1.))),1.)).xyz;vec2 e=abs(q.xy-.5);float m=max(e.x,e.y);float s=1.;
 if(m<.49){s=0.;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28318;for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)*.125)*2.1/2048.,th=float(i)*2.39996+a;s+=texture(tS,vec3(q.xy+vec2(cos(th),sin(th))*r,q.z-.0001));}s*=.125;}
 if(m>.42){vec3 p=(uSM2*vec4(P+N*uSo.y*1.7,1.)).xyz;vec2 f=abs(p.xy-.5);float s2=1.;if(max(f.x,f.y)<.49){vec2 t=vec2(.8/2048.);s2=.25*(texture(tS2,vec3(p.xy+t,p.z-.0004))+texture(tS2,vec3(p.xy-t,p.z-.0004))+texture(tS2,vec3(p.xy+vec2(t.x,-t.y),p.z-.0004))+texture(tS2,vec3(p.xy+vec2(-t.x,t.y),p.z-.0004)));s2=mix(s2,1.,smoothstep(.44,.49,max(f.x,f.y)));}s=mix(s,s2,smoothstep(.42,.49,m));}
 return s;}
`;
export const LIT = /* glsl */`
uniform vec4 uLt[${NL}];uniform vec3 uLc[${NL}];uniform int uNL;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
// 켜진 등: 가로등, 야간 조명
vec3 lamps(vec3 a,vec3 N,vec3 P,vec3 W,float sn){vec3 c=vec3(0.);for(int i=0;i<${NL};i++){if(i>=uNL)break;vec3 L=uLt[i].xyz-P;float d2=dot(L,L);L*=inversesqrt(d2);float f=uLt[i].w/(d2+6.)*smoothstep(-.25,.75,L.y);c+=uLc[i]*f*(a*max(dot(N,L)*.82+.18,0.)+.25*pow(max(dot(N,normalize(L+W)),0.),30.)*(1.-sn));}return c;}
// 눈: 푸른 속빛, 부드러운 명암, 보는 각도에 따라 반짝이는 결정
vec3 snowlit(vec3 a,vec3 N,vec3 P,vec3 W,float s,float ao,float spk){float nl=dot(N,uSunD);float dif=max(nl,0.)*.82+max((nl+.32)/1.32,0.)*.18;vec3 amb=mix(uGnd,uSky,N.y*.5+.5)*ao;vec3 c=a*(uSunC*dif*s+amb);c+=a*uSunC*vec3(.020,.042,.075)*(1.-s*.75);c+=lamps(a,N,P,W,1.);
 float dist=length(cameraPosition-P);if(spk>0.&&dist<42.){vec3 H=normalize(W+uSunD);float sc=dist<9.?90.:dist<20.?46.:24.;vec3 q=P*sc;vec3 id=floor(q);float r=h3(id);if(r>.965){vec3 rn=normalize(vec3(h3(id+3.),h3(id+7.),h3(id+11.))-.5+N*.9);float g=pow(max(dot(rn,H),0.),220.);float f=smoothstep(.5,.15,length(fract(q)-.5));c+=(uSunC*s*2.6+uSky*.4)*g*f*spk*smoothstep(42.,26.,dist);}}
 float fr=pow(1.-max(dot(N,W),0.),5.);c+=skyc(reflect(-W,N))*fr*.10*s;return c;}
vec3 lit(vec3 a,vec3 N,vec3 P,vec3 W,float s,float ao,float sp,float gs){float nl=dot(N,uSunD);vec3 c=a*(uSunC*max(nl,0.)*s+mix(uGnd,uSky,N.y*.5+.5)*ao)+lamps(a,N,P,W,0.);float e=mix(8.,420.,gs*gs);c+=uSunC*s*sp*(.06+gs*1.4)*pow(max(dot(N,normalize(W+uSunD)),0.),e)*step(0.,nl);float fr=.04+.96*pow(1.-max(dot(N,W),0.),5.);vec3 R=reflect(-W,N);vec3 rc=R.y>0.?skyc(R):mix(uGnd,uHz,.5)*.8;c+=rc*fr*sp*mix(.25,1.,gs)*(.45+.55*ao);return c;}
`;
export class Shadow {
  constructor(R, big = 2048) { this.R = R; const mk = n => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(n, n); t.depthTexture.type = THREE.UnsignedIntType; t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; }; this.a = mk(big); this.b = mk(2048); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2400); this.h = 44; E.tS.value = this.a.depthTexture; E.tS2.value = this.b.depthTexture; this.n = 0; this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); }
  one(rt, M, scene, ctr, h, cast, nr = 0) { const c = this.c, n = rt.width; c.left = c.bottom = -h; c.right = c.top = h; c.position.copy(E.uSunD.value).multiplyScalar(900).add(ctr); c.up.set(0, 1, 0); c.lookAt(ctr); c.updateMatrixWorld(); const v = V().copy(ctr).applyMatrix4(c.matrixWorldInverse), px = 2 * h / n, dx = v.x - Math.round(ctr.x / px) * 0; c.updateProjectionMatrix(); // 화소 단위로 붙여 떨림을 막는다
    const o = V(0, 0, 0).applyMatrix4(c.matrixWorldInverse), sx = (Math.round(o.x / px) * px - o.x), sy = (Math.round(o.y / px) * px - o.y); c.left -= sx; c.right -= sx; c.top -= sy; c.bottom -= sy; c.updateProjectionMatrix(); M.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const vis = []; scene.traverse(m => { if (!m.isMesh && !m.isPoints) return; vis.push([m, m.visible, m.material]); if (m.material.dm && cast(m)) m.material = m.material.dm; else m.visible = false; if (m.visible && nr && m.userData.ns !== undefined) { m.userData.oc = m.count; m.count = m.userData.ns; if (!m.count) m.visible = false; } }); const old = this.R.getRenderTarget(); this.R.setRenderTarget(rt); this.R.clear(); this.R.render(scene, c); this.R.setRenderTarget(old); for (const [m, b, t] of vis) { m.visible = b; m.material = t; if (nr && m.userData.oc !== undefined) { m.count = m.userData.oc; m.userData.oc = undefined; } } }
  update(scene, ctr, fw, force) { const f = V().copy(fw).setY(0).normalize(); E.uSo.value.set(this.h * 2 / this.a.width * 1.4, 440 / 2048 * 1.4); this.one(this.a, E.uSM, scene, V().copy(f).multiplyScalar(this.h * .74).add(ctr), this.h, m => m.visible && m.userData.cast, 1); if (force || this.n++ % 9 === 0) this.one(this.b, E.uSM2, scene, V().copy(f).multiplyScalar(165).add(ctr), 220, m => m.visible && m.userData.cast2); }
}
export class Post {
  constructor(R, q) {
    this.R = R; this.n = 5; this.q = q; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.ms }); this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType; this.d = []; this.u = []; for (let i = 0; i < this.n; i++) { this.d.push(half(4, 4)); this.u.push(half(4, 4)); } this.mb = half(4, 4); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.dm = fsMat(DOWN_F, { t: f1(null), px: v2(0, 0), th: f1(0) }); this.um = fsMat(UP_F, { t: f1(null), b: f1(null), px: v2(0, 0), k: f1(.8) }); this.ra = half(4, 4);
    this.rm = fsMat(SHAFT_F, { t: f1(null), uS: v3(0, 0, 0), uAs: f1(1) });
    this.am = fsMat(AO_F, { tZ: f1(this.rt.depthTexture), uIP: { value: new THREE.Matrix4() }, px: v2(0, 0), uPr: f1(1) });
    this.mm = fsMat(MB_F, { t: f1(this.rt.texture), tA: f1(this.ao.texture), tZ: f1(this.rt.depthTexture), uIV: { value: new THREE.Matrix4() }, uPV: { value: new THREE.Matrix4() }, px: v2(0, 0), apx: v2(0, 0), uK: f1(0), uAo: f1(1) }); this.pv = new THREE.Matrix4(); this.cut = true;
    this.f = { px: v2(0, 0), t: f1(this.mb.texture), b: f1(null), tR: f1(this.ra.texture), uRay: f1(.4), uTone: v3(1.2, 1.2, 1.2), uBl: f1(.07), uEx: f1(1), uT: f1(0), uFade: f1(0), uFlash: f1(0), uSpd: f1(0), uIce: f1(0), tN: E.tD }; this.fm = fsMat(FINAL_F, this.f);
  }
  size(w, h) { this.f.px.value.set(1 / w, 1 / h); this.mm.uniforms.px.value.set(1 / w, 1 / h); this.rt.setSize(w, h); this.mb.setSize(w, h); this.ra.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); this.ao.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); this.am.uniforms.px.value.set(2 / w, 2 / h); this.mm.uniforms.apx.value.set(2 / w, 2 / h); this.rm.uniforms.uAs.value = w / h; for (let i = 0; i < this.n; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.d[i].setSize(w, h); this.u[i].setSize(w, h); } this.cut = true; }
  // blur: 번짐 세기(장면 시간 대비 셔터가 열린 비율)
  render(scene, cam, blur = 0) {
    const R = this.R; R.setRenderTarget(this.rt); R.setClearColor(0, 1); R.clear(); R.render(scene, cam); const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), mu = this.mm.uniforms;
    if (this.q.ao) { this.am.uniforms.uIP.value.copy(cam.projectionMatrixInverse); this.am.uniforms.uPr.value = cam.projectionMatrix.elements[5] * .5; pass(R, this.am, this.ao); } mu.uAo.value = this.q.ao ? .85 : 0;
    mu.uIV.value.copy(vp).invert(); mu.uPV.value.copy(this.pv); mu.uK.value = this.cut ? 0 : blur; this.pv.copy(vp); this.cut = false; pass(R, this.mm, this.mb);
    let s = this.mb; const px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height); for (let i = 0; i < this.n; i++) { this.dm.uniforms.t.value = s.texture; px(this.dm, s); this.dm.uniforms.th.value = 0; pass(R, this.dm, this.d[i]); s = this.d[i]; }
    for (let i = this.n - 2; i >= 0; i--) { this.um.uniforms.t.value = s.texture; px(this.um, s); this.um.uniforms.k.value = .55; this.um.uniforms.b.value = this.d[i].texture; pass(R, this.um, this.u[i]); s = this.u[i]; } this.f.b.value = s.texture; const q = V().copy(E.uSunD.value).multiplyScalar(500).add(cam.position).project(cam), fz = V().copy(E.uSunD.value).transformDirection(cam.matrixWorldInverse).z; this.rm.uniforms.uS.value.set(q.x * .5 + .5, q.y * .5 + .5, fz < 0 ? clamp(1.4 - Math.max(Math.abs(q.x), Math.abs(q.y)) * .6) : 0); this.rm.uniforms.t.value = this.d[1].texture; if (this.f.uRay.value > 0) pass(R, this.rm, this.ra); pass(R, this.fm, null);
  }
}
