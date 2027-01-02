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
void main(){vec3 c=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb;c+=2.*(texture2D(t,vUv+px*vec2(1.4,0.)).rgb+texture2D(t,vUv-px*vec2(1.4,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.4)).rgb+texture2D(t,vUv-px*vec2(0.,1.4)).rgb);gl_FragColor=vec4(c/12.*k+texture2D(b,vUv).rgb,1.);}`;
const FINAL_F = `precision highp float;uniform vec2 px;varying vec2 vUv;uniform sampler2D t,b,tR;uniform float uRay;uniform vec3 uTone;uniform float uBl,uEx,uT,uFade,uHeat,uFlash,uWarp,uDmg;uniform vec3 uFlashC;
// 계단 현상 줄이기(FXAA)
float lm(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(1.+l);}
vec3 fx(vec2 u){vec3 m=texture2D(t,u).rgb;float M=lm(m),a=lm(texture2D(t,u+px*vec2(-1.,-1.)).rgb),b1=lm(texture2D(t,u+px*vec2(1.,-1.)).rgb),c=lm(texture2D(t,u+px*vec2(-1.,1.)).rgb),d=lm(texture2D(t,u+px).rgb);float lo=min(M,min(min(a,b1),min(c,d))),hi=max(M,max(max(a,b1),max(c,d)));if(hi-lo<max(.03,hi*.12)||max(max(a,b1),max(c,d))-min(min(a,b1),min(c,d))<.05)return m;
 vec2 D=vec2(-((a+b1)-(c+d)),(a+c)-(b1+d));float r=max((a+b1+c+d)*.03,.008),k=1./(min(abs(D.x),abs(D.y))+r);D=clamp(D*k,-8.,8.)*px;vec3 A=.5*(texture2D(t,u+D*(1./3.-.5)).rgb+texture2D(t,u+D*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,u-D*.5).rgb+texture2D(t,u+D*.5).rgb);float l=lm(B);return l<lo||l>hi?A:B;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vUv,c=u-.5;float r2=dot(c,c);if(uHeat>0.)u+=uHeat*.004*vec2(sin(u.y*60.+uT*7.),cos(u.x*50.+uT*6.));
 vec3 a=fx(u);float ca=.0012*r2*4.+uWarp*.02*r2;a.r+=texture2D(t,u+c*ca).r-texture2D(t,u).r;a.b+=texture2D(t,u-c*ca).b-texture2D(t,u).b;a=max(a,0.);a+=texture2D(b,u).rgb*uBl+texture2D(tR,u).rgb*uRay;a=mix(vec3(dot(a,vec3(.25,.6,.15))),a,uTone);a=pow(max(a,0.),vec3(1.09))*1.05;a*=uEx;a*=1.-r2*.42;a=mix(a,uFlashC,uFlash);a=aces(a);a=mix(a,vec3(.8,.12,.02),clamp(max(uHeat*.7,uDmg)*smoothstep(.1,.5,r2),0.,1.));a*=1.-uFade;
 a=mix(12.92*a,1.055*pow(max(a,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,a));float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(a+(n-.5)*.016,1.);}`;
const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

// 이어 붙는 잡음 표: R 굵은 무늬, G 잔 무늬, BA 기울기
export function detailTex() { const n = 512, H = new Float32Array(n * n), d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = .5, s = 0, f = 8; for (let o = 0; o < 6; o++) { s += a * vn(x / n * f, y / n * f + o * 0, f); a *= .55; f *= 2; } H[y * n + x] = s; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, h = H[i], gx = H[y * n + (x + 1) % n] - h, gy = H[((y + 1) % n) * n + x] - h; d[i * 4] = clamp(h * 1.25 - .13) * 255; d[i * 4 + 1] = vn(x / 2, y / 2, 256) * 255; d[i * 4 + 2] = clamp(.5 + gx * 6) * 255; d[i * 4 + 3] = clamp(.5 + gy * 6) * 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }

// 모든 재질이 함께 쓰는 환경값
const v3 = (x, y, z) => ({ value: V(x, y, z) }), f1 = v => ({ value: v });
const SHAFT_F = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec3 uS;uniform float uAs;void main(){vec3 c=vec3(0.);if(uS.z>0.){vec2 d=(uS.xy-vUv)/14.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);vec2 p=vUv+d*j;float w=1.;for(int i=0;i<12;i++){c+=texture2D(t,p).rgb*w;p+=d;w*=.9;}vec2 q=(uS.xy-vUv)*vec2(uAs,1.);c*=uS.z*exp(-dot(q,q)*1.6)/8.;}gl_FragColor=vec4(c,1.);}`;
export const E = { tG: { value: (() => { const t = new THREE.DataTexture(new Float32Array(512 * 36), 9, 512, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; })() }, uT: f1(0), uSunD: v3(.4, .6, .3), uSunC: v3(3, 2.8, 2.4), uSky: v3(.4, .5, .7), uGnd: v3(.2, .16, .1), uHz: v3(.8, .85, .9), uZn: v3(.15, .3, .7), uGl: v3(1, .8, .5), uFog: f1(.0011), uNt: f1(0), uCl: f1(.45), tD: f1(null), tH: f1(null), tN: f1(null), tM: f1(null), tS: f1(null), uSM: { value: new THREE.Matrix4() }, tS2: f1(null), uSM2: { value: new THREE.Matrix4() }, uLP: v3(), uLD: v3(0, 0, 1), uLC: v3(), uFl: { value: new THREE.Vector4(0, 0, 0, 0) }, uFoc: { value: new THREE.Vector4() }, uFlat: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uWind: f1(1) };
export const COM = /* glsl */`
uniform float uT,uFog,uNt,uCl,uWind;uniform vec3 uSunD,uSunC,uSky,uGnd,uHz,uZn,uGl,uLP,uLD,uLC;uniform vec4 uFl;uniform sampler2D tD;
vec3 skyc(vec3 d){float h=max(d.y,0.),s=max(dot(d,uSunD),0.);vec3 c=mix(uHz,uZn,1.-exp(-h*3.4));c+=uGl*(pow(s,4.)*.20*exp(-h*3.)+pow(s,18.)*.22+pow(s,160.)*.5);return c;}
vec3 haze(vec3 c,vec3 P){vec3 v=P-cameraPosition;float l=length(v);v/=l;float f=1.-exp(-l*uFog*(.55+.9*exp(-max(P.y,0.)*.03)));v.y=max(v.y,0.)*.6+.02;return mix(c,skyc(normalize(v))*.96,f);}
`;
export const SHX = /* glsl */`
uniform highp sampler2DShadow tS,tS2;uniform mat4 uSM,uSM2;
float shad(vec3 P,vec3 N){vec3 q=(uSM*vec4(P+N*(.035+.10*(1.-clamp(dot(N,uSunD),0.,1.))),1.)).xyz;vec2 e=abs(q.xy-.5);float m=max(e.x,e.y);float s=1.;
 if(m<.49){s=0.;float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28318;for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)*.125)*2.3/2048.,th=float(i)*2.39996+a;s+=texture(tS,vec3(q.xy+vec2(cos(th),sin(th))*r,q.z-.00010));}s*=.125;}
 if(m>.42){vec3 p=(uSM2*vec4(P+N*.25,1.)).xyz;vec2 f=abs(p.xy-.5);float s2=1.;if(max(f.x,f.y)<.49){vec2 t=vec2(.7/1024.);s2=.25*(texture(tS2,vec3(p.xy+t,p.z-.0006))+texture(tS2,vec3(p.xy-t,p.z-.0006))+texture(tS2,vec3(p.xy+vec2(t.x,-t.y),p.z-.0006))+texture(tS2,vec3(p.xy+vec2(-t.x,t.y),p.z-.0006)));}s=mix(s,s2,smoothstep(.42,.49,m));}
 return s;}
`;
export const HF = /* glsl */`uniform highp sampler2D tH;
float hgt(vec2 p){p=(p+1024.)*.5;p=clamp(p,vec2(0.),vec2(1022.99));ivec2 i=ivec2(p);vec2 f=p-vec2(i);float a=texelFetch(tH,i,0).r,b=texelFetch(tH,i+ivec2(1,0),0).r,c=texelFetch(tH,i+ivec2(0,1),0).r,d=texelFetch(tH,i+ivec2(1,1),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
`;
// 관절 움직임: 뼈 대신 꼭짓점마다 적어 둔 무게로 다리·목·꼬리를 돌린다
const RIG = /* glsl */`
attribute vec4 rL,rN,iC;uniform highp sampler2D tG;uniform vec3 uBz;uniform vec2 uF[3],uB[3],uNk,uHd,uTl,uTs;uniform vec3 uEr,uFt;uniform vec4 uG,uG2;attribute vec4 iP,iQ;
void yz(inout vec3 p,inout vec3 n,vec2 c,float a){float s=sin(a),k=cos(a);vec2 d=vec2(p.z-c.y,p.y-c.x);p.z=c.y+d.x*k-d.y*s;p.y=c.x+d.y*k+d.x*s;d=vec2(n.z,n.y);n.z=d.x*k-d.y*s;n.y=d.y*k+d.x*s;}
void rig(inout vec3 p,inout vec3 n){
 float run=iP.z,lie=iP.w,ph=iP.x*6.28318;int R=int(iC.y+.5);vec4 gz=texelFetch(tG,ivec2(4,R),0),gb=texelFetch(tG,ivec2(5,R),0),gm=texelFetch(tG,ivec2(6,R),0);float bz=p.z,lw=0.,az=0.,sh=0.;
 if(rL.y>0.){int i=int(rL.x+.5);bool fr=i<2;vec4 A=texelFetch(tG,ivec2(i,R),0);vec2 a=fr?uF[0]:uB[0],b=fr?uF[1]:uB[1],c=fr?uF[2]:uB[2];lw=min(1.,rL.y*1.15);az=a.y;sh=(fr?(i==0?gz.x:gz.y):(i==2?gz.z:gz.w))*rL.y;
  vec4 dy=texelFetch(tG,ivec2(7,R),0),ho=texelFetch(tG,ivec2(8,R),0);if(!fr&&uFt.z>0.)yz(p,n,uFt.xy,(i==2?ho.x:ho.y)*smoothstep(uFt.z,-uFt.z,p.y-uFt.x)*rL.w);
  yz(p,n,c,A.z*rL.w);yz(p,n,b,A.y*rL.z);yz(p,n,a,A.x*rL.y);p.y+=(i==0?dy.x:i==1?dy.y:i==2?dy.z:dy.w)*rL.y;p.x+=A.w*max(a.x-p.y,0.)*rL.y;}
 if(rN.z>0.){float t=rN.z;yz(p,n,uTl,t*(.03*sin(uT*.8+iP.x*7.)-.05*iP.y*cos(ph*2.)));float yw=t*(uTs.x*sin(ph+3.6-t*1.5)*iP.y+uTs.y*sin(uT*.55+iP.x*40.-t*1.7)*(1.-iP.y*.7)*(1.-lie*.6)-iC.b)+iQ.w*t;float s=sin(yw),k=cos(yw);vec2 d=vec2(p.x,p.z-uTl.y);p.x=d.x*k-d.y*s;p.z=uTl.y+d.y*k+d.x*s;d=n.xz;n.x=d.x*k-d.y*s;n.z=d.y*k+d.x*s;}
 if(rN.w>.5){float s=rN.w-1.;float an=iQ.z*s*1.5+sin(uT*.9+iP.x*7.+s*2.5)*.13*s;yz(p,n,vec2(uEr.y,uEr.z),an);p.x+=sin(uT*.7+iP.x*5.+s*3.)*.07*s*uG2.w;}
 else if(rN.w<-.5)yz(p,n,uHd,-iQ.z*.55);
 else if(rN.w>0.){float f=rN.w*2.5,sg=sign(p.x),an=(.16*sin(uT*1.7+iP.x*11.)+max(-iQ.w,0.)*1.15)*f,s=sin(an),k=cos(an);vec2 d=vec2(abs(p.x)-uEr.x,p.z-uHd.y+uEr.z*0.);p.x=sg*(uEr.x+d.x*k-d.y*s);p.z=uHd.y+d.y*k+d.x*s;float nx=n.x*sg;n.x=sg*(nx*k-n.z*s);n.z=n.z*k+nx*s;}
 if(rN.y>0.)yz(p,n,uHd,-iQ.x*.42*rN.y-gm.y*rN.y*.8);
 if(rN.x>0.){float w=rN.x;yz(p,n,uNk,(iQ.x+gm.y)*w);float y=iQ.y*w,s=sin(y),k=cos(y);vec2 d=vec2(p.x,p.z-uNk.y);p.x=d.x*k+d.y*s;p.z=uNk.y+d.y*k-d.x*s;d=n.xz;n.x=d.x*k+d.y*s;n.z=d.y*k-d.x*s;}
 float zz=mix(bz,az,lw),zt=(zz-uBz.x)/(uBz.y-uBz.x),rr=clamp(1.-zt*1.4,0.,1.);p.y+=mix(gb.y,gb.x,clamp(zt,-.35,1.7));p.z+=sh+gb.z*rr*rr*(3.-2.*rr);float ac=clamp(1.-(zt-.45)*(zt-.45)*4.,0.,1.);p.y+=gb.w*ac*(1.-lw);
 float th=clamp(p.y/uBz.z,0.,1.2);p.x+=gm.x*th+gm.w*sin(ph+bz*2.6)*clamp(abs(bz-.2)*.9,.15,1.6);p.y+=gm.z*clamp(p.x/(uG2.w*.3),-1.,1.)*exp(-pow((zt-.95)*4.5,2.))*smoothstep(.45,.9,th);
 {float hy=smoothstep(.28,.72,p.y/uBz.z),q=clamp(zt,0.,1.),bd=(1.-lw)*(1.-max(rN.x,rN.z));vec4 gr=texelFetch(tG,ivec2(8,R),0);p.y+=p.x*gr.z*hy*(1.-.55*q);p.z+=p.x*gr.w*hy*(1.-1.7*q);float br=sin(uT*(1.15+2.2*run)+iP.x*0.+iC.a*40.);p.x*=1.+.014*br*bd;p.y-=.004*uBz.z*br*bd*step(n.y,0.);}
 p.y-=lie*uG2.x;if(dot(n,n)<1e-6)n=vec3(0.,1.,0.);}
`;
const MAT_V = /* glsl */`${COM}
attribute vec3 col;attribute vec4 mt;varying vec3 vP,vN,vC,vO;varying vec4 vM;varying vec2 vUv;varying vec3 vI;
#ifdef RIG
${RIG}
varying vec4 vR;
#endif
#ifdef TERR
${HF}
#endif
void main(){vec3 p=position,n=normal;vC=col;vM=mt;vUv=uv;vO=p;vI=vec3(0.);
#ifdef RIG
 vR=vec4(rL.y>.35?1.:-rN.z,rN.x,rN.y,rN.w);rig(p,n);vC*=iC.r;vI.x=iC.a;
#endif
#ifdef TERR
 vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);w.y=hgt(w.xz)+min(p.y,0.);vP=w.xyz;vN=vec3(0.,1.,0.);
#else
 mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;vI.y=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);
#endif
 vec4 w=M*vec4(p,1.);vN=normalize(mat3(M)*n);
#ifdef LEAF
 float sw=mt.w*uWind;w.x+=sin(uT*1.3+w.x*.35+w.z*.2)*.05*sw+sin(uT*4.7+w.z*2.1+w.x)*.018*sw;w.y+=sin(uT*3.1+w.x*1.7)*.015*sw;w.z+=cos(uT*1.1+w.z*.3)*.05*sw;
#endif
 vP=w.xyz;
#endif
 gl_Position=projectionMatrix*viewMatrix*w;}`;
const PATS = /* glsl */`
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bmp(vec3 P,vec3 N,float h){vec3 sx=dFdx(P),sy=dFdy(P),r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g+N*1e-9);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 vor(vec3 x){vec3 i=floor(x),f=fract(x);float a=9.,b=9.,id=0.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){vec3 g=vec3(float(l),float(j),float(k));vec3 o=h33(i+g),e=g+o*.86-f;float d=dot(e,e);if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
`;
const MAT_F = /* glsl */`precision highp float;precision highp sampler2DShadow;${COM}${SHX}
varying vec3 vP,vN,vC,vO,vI;varying vec4 vM;varying vec2 vUv;uniform float uSp,uGs,uBu,uTr,uFur,uSc,uOp;uniform sampler2D map;
#ifdef RIG
varying vec4 vR;uniform vec4 uLn;uniform float uLn2;
#endif
#ifdef TERR
uniform sampler2D tN,tM;
// 같은 무늬가 바둑판처럼 되풀이되지 않게 돌린 무늬와 섞는다
vec4 dt(vec2 p){float w=smoothstep(.36,.60,texture2D(tD,p*.061+.17).r);return mix(texture2D(tD,p),texture2D(tD,mat2(.8,.6,-.6,.8)*p*.73+.31),w);}
#endif
${PATS}
void main(){vec3 N=normalize(vN),a=vC,P=vP;vec3 W=normalize(cameraPosition-P);float dist=length(cameraPosition-P);float ao=1.,gs=vM.x,sp=uSp,tr=uTr*vM.z;vec3 em=vec3(0.);
#ifdef LEAF
 vec4 tx=texture2D(map,vUv);float al=tx.a;if(vM.z>.01){if(al<.42)discard;a*=tx.rgb*1.05;if(dot(N,W)<0.)N=mix(N,-N,.35);}else tr=0.;ao=.62+.38*vM.y;
#endif
#ifdef TERR
 vec2 u=(P.xz+1024.)/2048.;vec4 m=texture2D(tM,u);float sf=mix(.0003,.0016,smoothstep(80.,500.,dist));vec4 nn=.25*(texture2D(tN,u+vec2(sf,sf*.3))+texture2D(tN,u-vec2(sf,sf*.3))+texture2D(tN,u+vec2(-sf*.3,sf))+texture2D(tN,u-vec2(-sf*.3,sf)));N=normalize(vec3(nn.x*2.-1.,.62,nn.y*2.-1.));float st=1.-N.y;
 vec4 d1=dt(P.xz*.31),d2=dt(P.zx*.047+.3),d3=texture2D(tD,P.zx*1.9);float fd=exp(-dist*.02),ff=exp(-dist*.011);d1.r=mix(texture2D(tD,P.xz*.0113).r*.7+d2.r*.3,d1.r,ff);d1.ba=mix(vec2(.5),d1.ba,ff);
 float g=m.r,wt=m.g,rd=m.b;float k=d2.r*.6+d1.r*.4;
 vec3 soil=mix(vec3(.150,.100,.062),vec3(.275,.200,.128),k),dry=mix(vec3(.135,.118,.050),vec3(.205,.180,.078),d1.r),grn=mix(vec3(.060,.082,.028),vec3(.115,.140,.050),d1.r),rock=mix(vec3(.20,.18,.165),vec3(.40,.37,.34),d1.r);
 float gv=smoothstep(.18,.62,g+(k-.5)*.55);a=mix(soil,mix(dry,grn,wt),gv*.92);float cl=smoothstep(.14,.32,st);if(cl>0.){vec3 q=P*.021;vec2 w=abs(N.xz);w/=w.x+w.y+.001;vec4 c1=texture2D(tD,vec2(q.z,q.y*1.3))*w.x+texture2D(tD,vec2(q.x,q.y*1.3))*w.y,c2=texture2D(tD,vec2(P.z,P.y)*.13)*w.x+texture2D(tD,vec2(P.x,P.y)*.13)*w.y;float ly=.5+.5*sin(P.y*.55+c1.r*9.);rock=mix(vec3(.15,.133,.118),vec3(.315,.275,.235),clamp(c1.r*.75+c2.r*.4+ly*.12-.08,0.,1.));N=normalize(N+vec3(c1.b-.5,(c2.a-.5)*.6,c2.b-.5)*.55*cl);}a=mix(a,rock,smoothstep(.16,.34,st+(d1.r-.5)*.2));
 a=mix(a,mix(vec3(.085,.100,.045),vec3(.145,.150,.070),d1.r),smoothstep(24.,60.,P.y)*(.45+.5*smoothstep(.35,.65,d2.r))*(1.-smoothstep(.42,.6,st)));
 float ro=smoothstep(.25,.7,rd+(d1.g-.5)*.25);a=mix(a,mix(vec3(.230,.158,.100),vec3(.370,.268,.176),k),ro*.9);
 float mud=smoothstep(1.5,.15,P.y+(k-.5)*1.2);a=mix(a,vec3(.115,.085,.055)*(.7+.6*d1.r),mud*.85);sp=.02+mud*.35;gs=mud*.6;
 vec4 d4=texture2D(tD,P.xz*7.3);float f4=exp(-dist*.12);a*=(.80+.40*d3.r*fd+.2*(1.-fd))*(1.-.35*f4+.7*f4*d4.r);vec2 b=(d1.ba-.5)*(1.1-gv*.3)+(d3.ba-.5)*fd+(d4.ba-.5)*f4;N=normalize(N+vec3(b.x,0.,b.y)*.85);ao=mix(.55,1.,m.a);
#endif
#ifdef ROCK
 vec3 q=P*.23;vec4 r1=texture2D(tD,q.xz+q.y*.4),r2=texture2D(tD,vec2(q.x+q.z,q.y)*1.1);float up=smoothstep(.2,.8,N.y);a*=mix(vec3(.62,.58,.55),vec3(1.1,1.03,.96),r1.r*.6+r2.r*.5);float sk=smoothstep(.55,.75,texture2D(tD,vec2(P.x+P.z,P.y*.16)*.13).r);a*=1.-.45*sk*(1.-up);a=mix(a,vec3(.42,.30,.10),smoothstep(.66,.74,r2.g*.4+r1.r*.7)*.4*up);N=normalize(N+vec3(r1.b-.5,r2.b-.5,r1.a-.5)*1.1);ao=.55+.45*smoothstep(-.6,.5,N.y);
#endif
#ifdef PATC
 {float H=0.;vec3 o=vO/uSc;float px=length(fwidth(o));float leg=max(vR.x,0.),hd=vR.z,tl=max(-vR.x,0.),nw=vR.y;float ff=1./(1.+dist*.12);float fn=mix(.5,n3(o*vec3(150.,150.,34.))*.5+n3(o*vec3(260.,260.,90.))*.5,ff);
 PATCODE
 if(vM.x>.3)a=vC;
 a*=1.-uFur*.6+uFur*1.2*fn;vec3 bb=vec3(n3(o*vec3(110.,110.,30.)),n3(o*vec3(110.,110.,30.)+7.),n3(o*vec3(110.,110.,30.)+13.))-.5;N=normalize(N+bb*uBu*exp(-dist*.05)*smoothstep(.04,.12,uFur));if(H!=0.)N=bmp(P,N,H);ao*=.55+.45*smoothstep(-.9,.35,N.y);}
#endif
#ifdef BARK
 vec4 r1=texture2D(tD,vec2(atan(vO.x,vO.z)*1.1,vO.y*.35));a*=.6+.8*r1.r;N=normalize(N+vec3(r1.b-.5,0.,r1.a-.5)*1.2);
#endif
 float s=shad(P,N);float nl=dot(N,uSunD);float dif=max(nl,0.);
#ifdef PATC
 dif=max((nl+.18)/1.18,0.);
#endif
 vec3 amb=mix(uGnd,uSky,N.y*.5+.5)*ao;vec3 c=a*(uSunC*dif*s+amb);vec3 Hv=normalize(W+uSunD);float e=mix(6.,uGs,gs);c+=uSunC*s*sp*(.1+gs)*pow(max(dot(N,Hv),0.),e)*step(0.,nl);
 float fr=pow(1.-max(dot(N,W),0.),4.);c+=skyc(reflect(-W,N))*fr*(sp*.35*gs+uFur*.10*s);
 if(tr>0.)c+=a*uSunC*tr*s*(.25+1.2*pow(max(dot(-W,uSunD),0.),3.))*max(-nl*.6+.5,0.);
 if(uLC.x>0.){vec3 L=uLP-P;float ld=length(L);L/=ld;float co=smoothstep(.80,.97,dot(-L,uLD));c+=uLC*co/(1.+ld*ld*.0035)*(a*max(dot(N,L)*.8+.2,0.)+sp*gs*pow(max(dot(N,normalize(L+W)),0.),e));
#ifdef PATC
  if(vM.y>.5)em+=vec3(.9,1.5,.7)*co*uNt*pow(max(dot(W,L),0.),12.)*2.5;
#endif
 }
 if(uFl.w>0.){vec3 L=uFl.xyz-P;float ld=length(L);L/=ld;c+=vec3(1.,.48,.16)*uFl.w*a*max(dot(N,L)*.7+.3,0.)/(.5+ld*ld*.05);}
#ifndef LEAF
#ifndef PATC
 c+=a*vM.y*6.;
#endif
#endif
 c+=em;c=haze(c,P);gl_FragColor=vec4(c,uOp);}`;
const DEP_F = `precision highp float;varying vec2 vUv;varying vec4 vM;uniform sampler2D map;void main(){
#ifdef LEAF
 if(vM.z>.01&&texture2D(map,vUv).a<.42)discard;
#endif
 gl_FragColor=vec4(1.);}`;
// o: 플래그(RIG TERR ROCK LEAF BARK), pat: 무늬 GLSL, 나머지는 값
export function mat(o = {}) {
  const d = {}; for (const k of ['RIG', 'TERR', 'ROCK', 'LEAF', 'BARK']) if (o[k]) d[k] = 1; if (o.pat !== undefined) d.PATC = 1;
  const u = { ...E, map: f1(o.map || null), uSp: f1(o.sp ?? .25), uGs: f1(o.gs ?? 60), uBu: f1(o.bu ?? .5), uTr: f1(o.tr ?? 0), uFur: f1(o.fur ?? 0), uSc: f1(o.sc ?? 1), uOp: f1(o.op ?? 1), ...(o.rig || {}) };
  const m = new THREE.ShaderMaterial({ defines: d, uniforms: u, vertexShader: MAT_V, fragmentShader: MAT_F.replace('PATCODE', o.pat || ''), side: o.dbl || o.LEAF ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.op });
  m.dm = new THREE.ShaderMaterial({ defines: d, uniforms: u, vertexShader: MAT_V, fragmentShader: DEP_F, side: THREE.DoubleSide }); return m;
}
// 그림자: 가까운 곳은 촘촘하게 매번, 먼 곳은 가끔 그린다
export class Shadow {
  constructor(R, big = 2048) { this.R = R; const mk = n => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(n, n); t.depthTexture.type = THREE.UnsignedIntType; t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; }; this.a = mk(big); this.b = mk(1024); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900); E.tS.value = this.a.depthTexture; E.tS2.value = this.b.depthTexture; this.n = 0; this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); }
  one(rt, M, scene, ctr, h, cast) { const c = this.c, n = rt.width; c.left = c.bottom = -h; c.right = c.top = h; c.position.copy(E.uSunD.value).multiplyScalar(400).add(ctr); c.up.set(0, 1, 0); c.lookAt(ctr); c.updateMatrixWorld(); const v = V().copy(ctr).applyMatrix4(c.matrixWorldInverse), px = 2 * h / n, dx = v.x - Math.round(ctr.x / px) * 0; c.updateProjectionMatrix(); // 화소 단위로 붙여 떨림을 막는다
    const o = V(0, 0, 0).applyMatrix4(c.matrixWorldInverse), sx = (Math.round(o.x / px) * px - o.x), sy = (Math.round(o.y / px) * px - o.y); c.left -= sx; c.right -= sx; c.top -= sy; c.bottom -= sy; c.updateProjectionMatrix(); M.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const vis = []; scene.traverse(m => { if (!m.isMesh && !m.isPoints) return; vis.push([m, m.visible, m.material]); if (m.material.dm && cast(m)) m.material = m.material.dm; else m.visible = false; }); const old = this.R.getRenderTarget(); this.R.setRenderTarget(rt); this.R.clear(); this.R.render(scene, c); this.R.setRenderTarget(old); for (const [m, b, t] of vis) { m.visible = b; m.material = t; } }
  update(scene, ctr, fw, force) { const p = V().copy(fw).setY(0).normalize().multiplyScalar(34).add(ctr); this.one(this.a, E.uSM, scene, p, 52, m => m.visible && m.userData.cast); if (force || this.n++ % 12 === 0) { this.one(this.b, E.uSM2, scene, V().copy(fw).setY(0).normalize().multiplyScalar(150).add(ctr), 260, m => m.visible && m.userData.cast2); } }
}
export class Post {
  constructor(R, q) {
    this.R = R; this.n = 5; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.ms }); this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType; this.d = []; this.u = []; for (let i = 0; i < this.n; i++) { this.d.push(half(4, 4)); this.u.push(half(4, 4)); }
    this.dm = fsMat(DOWN_F, { t: f1(null), px: { value: new THREE.Vector2() }, th: f1(0) }); this.um = fsMat(UP_F, { t: f1(null), b: f1(null), px: { value: new THREE.Vector2() }, k: f1(.8) }); this.ra = half(4, 4); this.rs = .25;
    this.rm = fsMat(SHAFT_F, { t: f1(null), uS: { value: new THREE.Vector3() }, uAs: f1(1) });
    this.f = { px: { value: new THREE.Vector2() }, t: f1(this.rt.texture), b: f1(null), tR: f1(this.ra.texture), uRay: f1(.5), uTone: v3(1.06, 1.06, 1.06), uBl: f1(.16), uEx: f1(1), uT: f1(0), uFade: f1(0), uHeat: f1(0), uFlash: f1(0), uWarp: f1(0), uDmg: f1(0), uFlashC: f1(V(1.4, 1.2, .9)) }; this.fm = fsMat(FINAL_F, this.f);
  }
  size(w, h) { this.f.px.value.set(1 / w, 1 / h); this.rt.setSize(w, h); this.ra.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); this.rm.uniforms.uAs.value = w / h; for (let i = 0; i < this.n; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.d[i].setSize(w, h); this.u[i].setSize(w, h); } }
  render(scene, cam) {
    const R = this.R; R.setRenderTarget(this.rt); R.clear(); R.render(scene, cam);
    let s = this.rt; const px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height); for (let i = 0; i < this.n; i++) { this.dm.uniforms.t.value = s.texture; px(this.dm, s); this.dm.uniforms.th.value = i ? 0 : .95; pass(R, this.dm, this.d[i]); s = this.d[i]; }
    for (let i = this.n - 2; i >= 0; i--) { this.um.uniforms.t.value = s.texture; px(this.um, s); this.um.uniforms.b.value = this.d[i].texture; pass(R, this.um, this.u[i]); s = this.u[i]; } this.f.b.value = s.texture; const q = V().copy(E.uSunD.value).multiplyScalar(500).add(cam.position).project(cam), fz = V().copy(E.uSunD.value).transformDirection(cam.matrixWorldInverse).z; this.rm.uniforms.uS.value.set(q.x * .5 + .5, q.y * .5 + .5, fz < 0 ? clamp(1.4 - Math.max(Math.abs(q.x), Math.abs(q.y)) * .6) : 0); this.rm.uniforms.t.value = this.d[1].texture; pass(R, this.rm, this.ra); pass(R, this.fm, null);
  }
}

