// 재질: 눈길, 건물과 소품, 나무, 사람, 하늘, 바다, 먼 산
import * as THREE from 'three';
import { E, COM, SHX, LIT, V } from './gl.js';
const f1 = v => ({ value: v });
const HEAD = `precision highp float;precision highp sampler2DShadow;${COM}${SHX}${LIT}`;
const DEPF = `precision highp float;varying vec2 vUv;varying vec4 vM;uniform sampler2D map;void main(){
#ifdef LEAF
 if(vM.z>.01&&texture2D(map,vUv).a<.4)discard;
#endif
 gl_FragColor=vec4(1.);}`;
const mk = (vs, fs, u, d = {}, o = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...E, ...u }, defines: d, ...o }); return m; };
const withDep = (m, fs = DEPF, side = THREE.DoubleSide) => { m.dm = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: fs, uniforms: m.uniforms, defines: m.defines, side }); return m; };

// ---------- 눈 덮인 땅 ----------
// aT = (길 가운데서 옆으로, 길을 따라, 길 반너비, 종류) 종류: 0 찻길 1 슬로프 2 골목·지붕 3 산비탈 4 공원·파이프
const GV = `${COM}attribute vec4 aT;varying vec3 vP,vN;varying vec4 vT;void main(){vP=position;vN=normal;vT=aT;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const GF = `${HEAD}varying vec3 vP,vN;varying vec4 vT;uniform vec3 uSoil,uTreeC;uniform float uWood,uDirt,uFlat;
vec4 dt(vec2 p){float w=smoothstep(.36,.60,texture2D(tD,p*.061+.17).r);return mix(texture2D(tD,p),texture2D(tD,mat2(.8,.6,-.6,.8)*p*.73+.31),w);}
void main(){vec3 N=normalize(vN),P=vP,W=normalize(cameraPosition-P);float dist=length(cameraPosition-P),st=1.-N.y;float u=vT.x,s=vT.y,hw=vT.z,ty=vT.w;float near=exp(-dist*.035),mid=exp(-dist*.010);
 vec4 n1=dt(P.xz*.085),n2=texture2D(tD,P.zx*.47),n3=dt(P.xz*.017),n4=texture2D(tD,P.xz*2.3);vec3 a=vec3(.845,.875,.915)*(.93+.10*n1.r+.05*(n3.r-.5));vec2 b=(n1.ba-.5)*.34*mid+(n2.ba-.5)*.34*near+(n4.ba-.5)*.22*exp(-dist*.13);float gl=0.,spk=1.,ao=.86+.14*n1.r;
 float road=smoothstep(1.,.0,ty),pis=clamp(1.-abs(ty-1.),0.,1.),aly=clamp(1.-abs(ty-2.),0.,1.),park=smoothstep(3.,4.,ty),wild=clamp(1.-abs(ty-3.),0.,1.)*(1.-step(3.02,ty));float on=smoothstep(hw+.25,hw-.35,abs(u));
 vec3 sr=vec3(0.,0.,0.);
 if(road*on>.01){ // 바퀴에 다져진 길: 두 차로의 바큇자국, 흙탕, 드문드문 드러난 아스팔트
  float wob=(texture2D(tD,vec2(s*.006,.3)).r-.5)*1.5+(texture2D(tD,vec2(s*.031,.7)).r-.5)*.35;float lane=abs(abs(u+wob)-hw*.47),rd=abs(lane-.78);float r=smoothstep(.34,.10,rd),edge=smoothstep(.42,.30,rd)*(1.-r);float w2=texture2D(tD,vec2(s*.019,u*.13)).r;float k=r*smoothstep(.30,.75,w2*.7+n1.r*.45)*road*on;
  float sg=sign(lane-.78);b.x+=0.;float slope=smoothstep(.10,.22,rd)*smoothstep(.40,.26,rd)*sg;vec2 across=normalize(vec2(dFdx(u),dFdy(u))+1e-6);vec3 T=normalize(cross(dFdx(P),dFdy(P)));vec3 U=normalize(dFdx(P)*dFdx(u)+dFdy(P)*dFdy(u)+1e-7);N=normalize(N-U*slope*.55*mid*road);
  float tread=(.5+.5*sin(s*21.+sin(u*30.)*1.5))*k*near;a=mix(a,vec3(.60,.63,.67)*(.80+.35*n2.r),k*.72*uDirt);a*=1.-tread*.10;N=normalize(N+vec3(0.,0.,1.)*(tread-.3)*.10*near);
  float cr=smoothstep(.25,.05,abs(abs(u+wob)-.0))*road;a=mix(a,a*vec3(.93,.93,.94),cr*.5*uDirt);
  float as=smoothstep(.50,.78,k*(.10+.42*n2.r+.30*n4.g+.75*texture2D(tD,vec2(s*.0043,.9)).r))*uDirt;vec3 asp=mix(vec3(.20,.195,.19),vec3(.085,.087,.092),smoothstep(.4,.9,as))*(.7+.6*n4.g);a=mix(a,asp,as*.80);gl=max(gl,k*.35+as*.55);spk*=1.-k*.8;
  float br=smoothstep(.45,.75,n3.g*.4+n1.r*.7)*smoothstep(.75,.98,abs(u)/hw);a=mix(a,vec3(.60,.59,.575),br*.42*uDirt);
 }
 if(pis*on>.01){ // 정설차가 빗질한 골과 앞서 간 사람들의 자국
  vec3 U=normalize(dFdx(P)*dFdx(u)+dFdy(P)*dFdy(u)+1e-7);float f1=fwidth(u);float worn=smoothstep(.38,.62,n3.r*.75+n1.r*.35);float cu=sin(u*52.36)*smoothstep(.055,.02,f1)*(1.-worn*.75);N=normalize(N+U*cu*.17*pis);a*=1.-.045*(cu*.5+.5)*pis;
  float sm=abs(fract(u/5.4+.5)-.5)*5.4;a*=1.-.10*smoothstep(.16,.03,sm)*pis*mid;N=normalize(N+U*smoothstep(.22,.05,sm)*.16*pis*mid);
  float tr=0.,td=0.;for(int i=0;i<7;i++){float fi=float(i);float A=1.6+mod(fi*1.7,3.6),fq=.055+.021*mod(fi*2.3,3.),o=(mod(fi*4.7,9.)/9.-.5)*hw*1.55;float c=u-o-A*sin(s*fq+fi*2.1)-(texture2D(tD,vec2(s*.0041,fi*.13)).r-.5)*5.;float wd=.08+.11*abs(cos(s*fq+fi*2.1));float t=smoothstep(wd,wd*.35,abs(c));tr=max(tr,t);td+=t*sign(c)*(1.-smoothstep(wd*.2,0.,abs(c)));}tr*=pis*smoothstep(.10,.03,f1*.8);N=normalize(N+U*clamp(td,-1.,1.)*.30*tr);a*=1.-tr*.13;spk*=1.-tr*.5;
  float ice=smoothstep(.70,.80,n3.r*.8+n1.g*.22)*pis;gl=max(gl,ice*.35);a=mix(a,vec3(.70,.79,.87),ice*.40);
 }
 if(aly*on>.01){float foot=0.;vec2 q=vec2(u*1.45,s*1.55);vec2 id=floor(q),f=fract(q)-.5;float r=h3(vec3(id,3.));if(r>.42){f+=(vec2(h3(vec3(id,5.)),h3(vec3(id,9.)))-.5)*.4;float an=(r-.7)*1.4;f=mat2(cos(an),sin(an),-sin(an),cos(an))*f;float d=length(f*vec2(2.6,1.15));foot=smoothstep(.36,.22,d)*near;a*=1.-foot*.16;N=normalize(N+vec3(f.x,0.,f.y)*foot*1.6);}}
 if(park>.01){float g=sin(u*52.36)*smoothstep(.05,.02,fwidth(u));vec3 U=normalize(dFdx(P)*dFdx(u)+dFdy(P)*dFdy(u)+1e-7);N=normalize(N+U*g*.12*park);float ic=smoothstep(.25,.6,st);a=mix(a,vec3(.72,.82,.90),ic*.45*park);gl=max(gl,ic*.30*park);}
 float off=1.-on;
 // 길 밖: 바람이 쓸고 간 결, 드러난 흙과 마른 풀, 먼 숲
 {float wv=sin(P.x*.9+P.z*2.1+n3.r*16.+n1.r*2.)*off*near;N=normalize(N+vec3(.4,0.,.9)*wv*.07);
  float ex=smoothstep(.30,.52,st+(n1.r-.5)*.34+(n3.r-.5)*.16)*wild*off;vec3 so=uSoil*(.55+.8*n2.r);so=mix(so,vec3(.33,.26,.14)*(.6+.7*n2.g),smoothstep(.45,.62,n1.g*.5+n3.g*.6)*.6);a=mix(a,so,ex*.88);spk*=1.-ex;
  float fo=wild*uWood*smoothstep(90.,300.,dist)*smoothstep(.36,.60,n3.r*.6+texture2D(tD,P.xz*.0031).r*.6);vec3 tc=mix(uTreeC,vec3(.60,.65,.71),smoothstep(.35,.75,n1.r*.6+texture2D(tD,P.xz*.21).g*.5));a=mix(a,tc,fo*.85);}
 N=normalize(N+vec3(b.x,0.,b.y)*(1.-pis*on*.62));float sh=shad(P,normalize(vN));vec3 c=snowlit(a,N,P,W,sh,ao,spk);
 if(gl>.01){float e=mix(20.,160.,gl);vec3 H=normalize(W+uSunD);c+=uSunC*sh*gl*.55*pow(max(dot(N,H),0.),e);float fr=.04+.96*pow(1.-max(dot(N,W),0.),5.);c+=skyc(reflect(-W,N))*fr*gl*.6;}
 c=haze(c,P);gl_FragColor=vec4(c,1.);}`;
export const GU = { uSoil: { value: V(.16, .125, .09) }, uTreeC: { value: V(.075, .085, .06) }, uWood: f1(0), uDirt: f1(1), uFlat: f1(0) };
let gm; export const groundMat = () => gm ||= mk(GV, GF, GU);

// ---------- 건물·소품 ----------
const AV = `${COM}attribute vec3 col;attribute vec4 mt;varying vec3 vP,vN,vC,vO,vI;varying vec4 vM;varying vec2 vUv;varying float vS;
#ifdef USE_INSTANCING
attribute vec4 iC;
#endif
void main(){vec3 p=position,n=normal;vC=col;vM=mt;vUv=uv;vO=p;vI=n;vS=.37;mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;vS=iC.w;float tf=mod(mt.w,2.);vC=mix(col,iC.rgb*col,tf);
#endif
 vec4 w=M*vec4(p,1.);
#ifdef SWAY
 w.y+=sin(uT*2.1+w.x*.5+w.z*.4)*.03*mt.y;w.x+=sin(uT*3.3+w.z)*.02*mt.y;
#endif
 vN=normalize(mat3(M)*n);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const AF = `${HEAD}varying vec3 vP,vN,vC,vO,vI;varying vec4 vM;varying vec2 vUv;varying float vS;uniform sampler2D tA;uniform float uSnow;
void main(){vec3 N=normalize(vN),a=vC,P=vP;vec3 W=normalize(cameraPosition-P);float dist=length(cameraPosition-P),ao=1.,gs=vM.x,sp=.18;vec3 em=vec3(0.);int pt=int(vM.z+.5);float nosn=step(1.5,vM.w);vec2 q=vUv;float fw=max(fwidth(q.x),fwidth(q.y));vec3 an=abs(vI);bool wall=an.y<.6;
 if(pt==20){vec4 n1=texture2D(tD,P.xz*.23+P.y*.1),n2=texture2D(tD,vec2(P.x+P.z,P.y)*.9);N=normalize(N+vec3(n1.b-.5,(n2.b-.5)*.5,n1.a-.5)*.55);float s=shad(P,normalize(vN));vec3 c=snowlit(vec3(.85,.88,.92)*(.93+.1*n1.r),N,P,W,s,mix(.62,1.,smoothstep(-.6,.5,N.y)),.8);c=haze(c,P);gl_FragColor=vec4(c,1.);return;}
 if(pt==22){vec2 f=abs(fract(q*vec2(9.,9.))-.5);float w8=fw*9.;if(w8<.6){if(max(f.x,f.y)<.40-w8*.3)discard;}else{vec2 z=mod(floor(gl_FragCoord.xy),2.);if(z.x+z.y*2.>1.5)discard;}}
 vec4 e1=texture2D(tD,q*.23+vS),e2=texture2D(tD,vec2(q.x*.35,q.y*.045)+vS*3.);
 if(pt<=3||pt==6||pt==7||pt==23){a*=.84+.24*e1.r;float stn=smoothstep(.50,.78,e2.r)*(wall?1.:.4);a=mix(a,a*vec3(.62,.58,.53),stn*.62);a*=.80+.20*smoothstep(-.2,1.4,vO.y);}
 if(pt==1){vec2 g=q/vec2(1.8,.9),f=abs(fract(g)-.5);float k=1.-smoothstep(.02,.2,fw);a*=1.-.22*max(smoothstep(.485,.5,f.x),smoothstep(.47,.5,f.y))*k;a*=.93+.14*h3(vec3(floor(g),1.));vec2 h=(fract(g*vec2(2.,1.))-.5)*vec2(.9,.9);a*=1.-.35*smoothstep(.035,.02,length(h))*k;N=normalize(N+vec3(e1.b-.5,0.,e1.a-.5)*.25);}
 else if(pt==3){vec2 g=q/vec2(.10,.10),f=abs(fract(g)-.5);float k=1.-smoothstep(.15,.6,fw*10.);a*=1.-.30*smoothstep(.42,.5,max(f.x,f.y))*k;a*=mix(1.,.86+.28*h3(vec3(floor(g),2.)),k);gs=max(gs,.55);sp=.5;}
 else if(pt==6){float r=floor(q.y/.075);vec2 g=vec2(q.x/.22+mod(r,2.)*.5,q.y/.075),f=abs(fract(g)-.5);float k=1.-smoothstep(.2,.8,fw/.075);a*=mix(1.,.80+.4*h3(vec3(floor(g),2.)),k);a=mix(a,vec3(.36,.35,.33),max(smoothstep(.36,.46,f.y),smoothstep(.44,.49,f.x))*k*.8);}
 else if(pt==7){float k=1.-smoothstep(.1,.5,fw*8.);float w=cos(q.x*39.);a*=1.-.18*(w*.5+.5)*k;N=normalize(N+cross(vN,vec3(0.,1.,0.))*sin(q.x*39.)*.35*k);a=mix(a,vec3(.27,.12,.06),smoothstep(.62,.78,e2.r)*.5);sp=.3;gs=max(gs,.35);}
 else if(pt==21){vec2 g=vec2(q.x/.28,q.y/.32);float k=1.-smoothstep(.2,.7,fw*4.);a*=1.-.40*pow(abs(cos(g.x*3.1416)),5.)*k;a*=1.-.25*smoothstep(.8,1.,fract(g.y))*k;N=normalize(N+cross(vN,vec3(0.,1.,0.))*sin(g.x*6.283)*.5*k);}
 else if(pt==23){vec2 g=q*vec2(1.7,2.0);g.x+=mod(floor(g.y),2.)*.5;vec2 i=floor(g),f=fract(g)-.5;f+=(vec2(h3(vec3(i,1.)),h3(vec3(i,2.)))-.5)*.22;float d=max(abs(f.x),abs(f.y));float k=1.-smoothstep(.2,.7,fw*2.);a*=.72+.5*h3(vec3(i,4.));a*=1.-.55*smoothstep(.36,.47,d)*k;N=normalize(N+cross(vN,vec3(0.,1.,0.))*f.x*.7*k+vec3(0.,1.,0.)*f.y*.7*k);}
 else if(pt==4){sp=.8;gs=max(gs,.45);a*=.9+.2*e1.r;}
 else if(pt==5){vec4 t=texture2D(tA,q);a=t.rgb*(.94+.1*e1.r);em+=t.rgb*uNt*vM.y*1.6;sp=.25;gs=.4;}
 else if(pt==10){float r=h3(vec3(floor(vO.x*.7+.5),floor(vO.y/2.4),vS*97.+floor(vO.z*.6)));vec2 z=texture2D(tD,vO.xy*.3+vS).ba-.5;N=normalize(N+vec3(z.x,z.y,0.)*.03);sp=1.;gs=.97;a=vec3(.020,.026,.034);float cur=smoothstep(.35,.55,texture2D(tD,vec2(vO.x*.8+vO.z*.8,.3+vS)).r);a=mix(a,vec3(.12,.115,.10),cur*.5);float on=step(.52,r);em+=mix(vec3(1.,.62,.28),vec3(.85,.92,1.),step(.86,r))*uNt*on*(.55+.9*cur)*.85;}
 else if(pt==2||pt==12){vec2 sz=pt==2?vec2(3.2,2.9):vec2(4.2,2.8);vec2 g=q/sz,f=(fract(g)-.5)*sz;float r=h3(vec3(floor(g),vS*51.+an.x*7.));float aa=fw+.01;float hx=pt==2?.85:1.75,hy=pt==2?.68:.95;if(wall){if(pt==12){a*=1.-.35*smoothstep(aa,-aa,abs(f.y+1.12)-.16);}float w=smoothstep(aa,-aa,abs(f.x)-hx)*smoothstep(aa,-aa,abs(f.y)-hy);float bar=smoothstep(.05+aa,.01,abs(abs(f.x)-hx*.33))*(1.-smoothstep(.1,.4,fw));a=mix(a,vec3(.03,.038,.05)+bar*.25,w);sp=mix(sp,1.,w);gs=mix(gs,.9,w);em+=mix(vec3(1.,.64,.30),vec3(.8,.9,1.),step(.82,r))*uNt*(pt==2?w*step(.50,r):smoothstep(aa,-aa,abs(abs(f.x)-.78)-.55)*smoothstep(aa,-aa,abs(f.y)-.62)*step(.66,r))*(.22+.78*fract(r*9.)*fract(r*9.))*.95;float sl=smoothstep(aa,-aa,abs(f.y+hy+.07)-.06)*smoothstep(aa,-aa,abs(f.x)-hx-.1);if(nosn<.5)a=mix(a,vec3(.84,.87,.91),sl*(1.-w));}}
 else if(pt==14){vec2 g=q/vec2(1.5,3.5),f=abs(fract(g)-.5);float k=1.-smoothstep(.2,.8,fw);sp=1.;gs=.96;a*=.35;a=mix(a,vec3(.25),max(smoothstep(.46,.5,f.x),smoothstep(.45,.5,f.y))*k);em+=vec3(1.,.82,.55)*uNt*step(.70,h3(vec3(floor(g),vS*13.)))*(.10+.5*h3(vec3(floor(g).yx,vS*29.)))*smoothstep(.47,.42,f.x)*smoothstep(.40,.34,f.y);}
 else if(pt==15){sp=.9;gs=.92;a*=.85+.15*e1.r;a=mix(a,vec3(.42,.40,.37),smoothstep(.55,.0,vO.y)*.55*(.6+.6*e1.g));}
 else if(pt==17){float ar=step(.5,fract((q.x+q.y)*1.4));a=mix(vec3(.60,.42,.02),vec3(.02),ar);}
 else if(pt==18){float ar=step(.5,fract(q.x*.9));a=mix(vec3(.62,.05,.03),vec3(.78),ar);}
 else if(pt==19){a*=.7+.5*texture2D(tD,vec2(q.x*2.6,q.y*.22)+vS).r;N=normalize(N+(texture2D(tD,vec2(q.x*2.6,q.y*.22)+vS).rbg-.5)*.4);}
 em+=vC*vM.y*(pt==5?0.:1.)*(pt==11?mix(.6,6.,uNt):0.);
 // 위를 보는 면에 쌓인 눈, 벽 아래쪽에 튀어 붙은 눈
 vec4 s1=texture2D(tD,P.xz*.31+P.y*.13);float sn=smoothstep(.46,.70,N.y+(s1.r-.5)*.42)*(1.-nosn)*uSnow;float dst=(1.-nosn)*uSnow*(wall?1.:0.)*smoothstep(.62,.86,s1.r*.5+e1.r*.45+.32*smoothstep(1.2,-.2,vO.y));sn=max(sn,dst*.75);
 float s=shad(P,normalize(vN));ao*=.70+.30*smoothstep(-.9,.3,N.y);vec3 c;if(sn<.99)c=lit(a,N,P,W,s,ao,sp,gs)+em;if(sn>.01){vec3 c2=snowlit(vec3(.85,.88,.92),normalize(N+vec3(s1.b-.5,0.,s1.a-.5)*.5),P,W,s,ao,.6);c=sn<.99?mix(c,c2,sn):c2;}
 c=haze(c,P);gl_FragColor=vec4(c,1.);}`;
export const AU = { tA: f1(null), uSnow: f1(1) };
let am; export const archMat = () => am ||= withDep(mk(AV, AF, AU, {}, { side: THREE.DoubleSide }), `precision highp float;varying vec2 vUv;varying vec4 vM;void main(){if(vM.z>21.5&&vM.z<22.5&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)>.5)discard;gl_FragColor=vec4(1.);}`);
let sw; export const swayMat = () => sw ||= withDep(mk(AV, AF, AU, { SWAY: 1 }, { side: THREE.DoubleSide }), `void main(){gl_FragColor=vec4(1.);}`);

// ---------- 나무 ----------  mt = (윤기, 그늘, 잎이면 1, 흔들림)
const LV = `${COM}attribute vec3 col;attribute vec4 mt;varying vec3 vP,vN,vC;varying vec4 vM;varying vec2 vUv;varying float vK;
#ifdef USE_INSTANCING
attribute vec4 iC;
#endif
void main(){vC=col;vM=mt;vUv=uv;mat4 M=modelMatrix;vec3 p=position,n=normal;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;vC*=iC.rgb;
#endif
 vec4 w=M*vec4(p,1.);float a=mt.w*uWind;w.x+=sin(uT*1.4+w.x*.3+w.z*.2)*.05*a+sin(uT*4.9+w.z*2.+w.y)*.014*a;w.z+=cos(uT*1.2+w.z*.3)*.05*a;vN=normalize(mat3(M)*n);vP=w.xyz;vK=length(M[1].xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
const LF = `${HEAD}varying vec3 vP,vN,vC;varying vec4 vM;varying vec2 vUv;varying float vK;uniform sampler2D map;uniform float uBake,uRime;
void main(){vec3 a=vC,N=normalize(vN),W=normalize(cameraPosition-vP);float sn=0.;if(vM.z>.01){vec4 t=texture2D(map,vUv);if(t.a<.4)discard;float wh=smoothstep(.45,.75,min(t.r,min(t.g,t.b)));a=mix(t.rgb*vC,t.rgb,wh);sn=wh;if(uBake<.5&&dot(N,W)<0.&&vM.z<1.5)N=-N;N=normalize(mix(N,vec3(0.,1.,0.),.25));}
 else{vec4 r=texture2D(tD,vec2(vUv.x*2.,vUv.y*.7));a*=.6+.8*r.r;sn=smoothstep(.30,.62,N.y+(r.g-.5)*.4);a=mix(a,vec3(.85,.88,.92),sn);}
 a=mix(a,vec3(.84,.88,.94),uRime*(1.-sn)*.72);sn=max(sn,uRime*.7);
 if(uBake>.5){gl_FragColor=vec4(a*mix(.55,1.,vM.y),1.);return;}
 float s=shad(vP,vec3(0.,1.,0.)),ao=mix(.42,1.,vM.y);vec3 c=mix(lit(a,N,vP,W,s,ao,.05,.1)+a*uSunC*s*.10*vM.z,snowlit(a,N,vP,W,s,ao,0.),sn);c=haze(c,vP);gl_FragColor=vec4(c,1.);}`;
export const LU = { uBake: f1(0), uRime: f1(0) };
export const leafMat = map => withDep(mk(LV, LF, { ...LU, map: f1(map) }, { LEAF: 1 }, { side: THREE.DoubleSide }));

// ---------- 사람 ----------  mt.x: 0 겉옷 1 바지 2 가죽 3 헬멧 4 고글 5 살 6 보드 바닥 7 보드 윗면 8 쇠 9 털실
const PV = `${COM}attribute vec3 col;attribute vec4 mt;varying vec3 vP,vN,vC,vO,vL;varying vec4 vM;varying vec2 vUv;
#ifdef SKIN
uniform mat4 uB[18];attribute vec4 bi,bw;
#endif
#ifdef USE_INSTANCING
attribute vec4 iC;
#endif
void main(){vC=col;vM=mt;vUv=uv;vO=position;vL=normal;mat4 M=modelMatrix;
#ifdef SKIN
 M=modelMatrix*(uB[int(bi.x)]*bw.x+uB[int(bi.y)]*bw.y+uB[int(bi.z)]*bw.z+uB[int(bi.w)]*bw.w);
#endif
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;if(mt.x<.5)vC=iC.rgb;else if(mt.x<1.5)vC=mix(col,iC.gbr*.45,.7);
#endif
 vec4 w=M*vec4(position,1.);vN=normalize(mat3(M)*normal);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const PF = `${HEAD}varying vec3 vP,vN,vC,vO,vL;varying vec4 vM;varying vec2 vUv;uniform float uMask,uGhost,uFros;uniform sampler2D tB;
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fold(vec3 p){float w=n3(p*vec3(5.,9.,5.))*1.6;return (n3(p*vec3(9.,30.,9.)+w*2.)*.6+n3(p*vec3(22.,48.,22.)+w)*.4);}
void main(){vec3 N=normalize(vN),W=normalize(cameraPosition-vP),a=vC;float id=vM.x,sp=.12,gs=.2,sn=0.;vec3 o=vO;float fz=0.;
 if(id<1.5){float e=.012;float f0=fold(o);vec3 g=vec3(fold(o+vec3(e,0,0))-f0,fold(o+vec3(0,e,0))-f0,fold(o+vec3(0,0,e))-f0)/e;N=normalize(N-g*.030);a*=.74+.42*f0;vec2 q=vec2(o.x+o.z,o.y)*520.;a*=.95+.05*sin(q.x)*sin(q.y);sp=.22;gs=.30;fz=1.;sn=smoothstep(.62,1.02,n3(o*34.)*.45+n3(o*110.)*.42+(vM.y-.5)*.30+.20*smoothstep(.62,.18,o.y))*uFros*.72;}
 else if(id<2.5){a*=.8+.4*n3(o*60.);sp=.35;gs=.42;sn=smoothstep(.50,.95,n3(o*50.)*.5+n3(o*130.)*.35+.22*smoothstep(.5,.1,o.y))*.8*uFros;}
 else if(id<3.5){sp=.9;gs=.86;}
 else if(id<4.5){vec3 R=reflect(-W,N);float v=dot(N,W);a=vec3(.02);vec3 ir=mix(vec3(1.,.42,.10),vec3(.30,.35,1.),smoothstep(.2,.95,v));vec3 rc=R.y>0.?skyc(R):mix(vec3(.72,.76,.82),uHz,smoothstep(-.5,0.,R.y))*(uSunC.g*.25+uSky.g*.5);float sh4=shad(vP,N);vec3 c=rc*ir*1.15+uSunC*sh4*pow(max(dot(N,normalize(W+uSunD)),0.),700.)*4.;gl_FragColor=vec4(haze(c,vP),1.-uMask);return;}
 else if(id<5.5){sp=.2;gs=.3;a*=.9+.15*n3(o*40.);}
 else if(id<7.5){vec4 t=texture2D(tB,vUv);a=t.rgb;sp=.95;gs=.90;sn=id>6.5?smoothstep(.62,.84,n3(o*vec3(9.,9.,14.))*.6+n3(o*80.)*.4)*.75*uFros:0.;}
 else if(id<8.5){sp=1.;gs=.7;}else{vec2 q=vec2(atan(o.x,o.z)*18.,o.y*150.);a*=.7+.4*abs(sin(q.x+floor(q.y)*1.57));sp=.03;}
 float s=shad(vP,normalize(vN));vec3 c=mix(lit(a,N,vP,W,s,.72+.28*smoothstep(-.9,.4,N.y),sp,gs),snowlit(vec3(.86,.89,.93),N,vP,W,s,1.,.5),sn);float rim=pow(1.-max(dot(N,W),0.),3.);c+=a*uSky*rim*.5*fz;
 if(uGhost>0.){c=mix(c,uSky*1.4+vec3(.2,.5,.8),.55);if(fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.98,78.2)))*43758.5)>uGhost*(.35+rim))discard;}
 gl_FragColor=vec4(haze(c,vP),1.-uMask);}`;
export const personMat = (o = {}) => { const u = { uB: { value: Array.from({ length: 18 }, () => new THREE.Matrix4()) }, uMask: f1(o.mask ? 1 : 0), uGhost: f1(o.ghost || 0), uFros: f1(o.frost ?? 1), tB: f1(o.board || null) }; return withDep(mk(PV, PF, u, o.skin ? { SKIN: 1 } : {}, { side: THREE.DoubleSide }), `void main(){gl_FragColor=vec4(1.);}`); };

// ---------- 하늘 ----------
export const SKU = { uCc: { value: V(1, 1, 1) }, uStar: f1(0), uMoon: { value: V(0, -1, 0) } };
export function dome() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(9000, 40, 24), mk('varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', `precision highp float;${COM}varying vec3 vD;uniform vec3 uCc,uMoon;uniform float uStar;
float cl(vec2 p){float a=texture2D(tD,p).r*.52+texture2D(tD,p*2.3+.3).r*.27+texture2D(tD,p*5.9+.7).r*.14+texture2D(tD,p*14.+.1).r*.07;return a;}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 d=normalize(vD);vec3 c=skyc(d);float s=max(dot(d,uSunD),0.);c+=uSunC*(smoothstep(.99985,.99994,s)*9.+pow(s,2200.)*1.4)*step(-.02,d.y)*(1.-uCl*.55);
 if(uStar>0.){vec3 q=d*210.;vec3 i=floor(q);float r=fract(sin(dot(i,vec3(12.98,78.23,37.7)))*43758.5);float f=length(fract(q)-.5);c+=vec3(.9,.95,1.)*step(.9965,r)*smoothstep(.32,.05,f)*uStar*(.5+.5*sin(uT*3.+r*900.))*smoothstep(.0,.25,d.y);float m=dot(d,uMoon);c+=vec3(1.,.96,.86)*smoothstep(.99988,.99993,m)*3.2*(.7+.3*texture2D(tD,d.xy*9.).r)+vec3(.35,.42,.55)*pow(max(m,0.),900.)*.5;}
 if(d.y>.004){vec2 p=d.xz/(d.y+.10)*.052+uT*.00035;float n=cl(p);float th=mix(.72,.30,uCl);float k=smoothstep(th,th+.20,n)*smoothstep(.0,.14,d.y);if(k>0.){float n2=cl(p+uSunD.xz*.012/(abs(uSunD.y)+.3));float li=clamp(.62+(n-n2)*4.6,.18,1.25);vec3 cc=mix(uHz*.62+uZn*.18,uSunC*.34+uHz*.55,li)*uCc;cc+=uGl*pow(s,7.)*.8*(1.-k*.55);c=mix(c,cc,k*.92);}}
 gl_FragColor=vec4(c,1.);}`, SKU, {}, { side: THREE.BackSide, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 2; return m;
}
// ---------- 바다 ----------
export function water(y = 0) {
  const g = new THREE.PlaneGeometry(18000, 18000, 1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mk('varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', `precision highp float;precision highp sampler2DShadow;${COM}${LIT}varying vec3 vP;
void main(){vec3 P=vP,W=normalize(cameraPosition-P);float d=length(cameraPosition-P);vec2 a=(texture2D(tD,P.xz*.021+uT*.012).ba-.5)+(texture2D(tD,P.zx*.0063-uT*.004).ba-.5)*1.1+(texture2D(tD,P.xz*.09+uT*.03).ba-.5)*.7*exp(-d*.004);vec3 N=normalize(vec3(a.x,1.7+d*.0012,a.y));vec3 R=reflect(-W,N);R.y=abs(R.y)+.01;float f=.03+.97*pow(1.-max(dot(N,W),0.),5.);vec3 c=mix(mix(uZn,uHz,.25)*vec3(.10,.17,.20),skyc(R),f);float g=pow(max(dot(R,uSunD),0.),mix(900.,160.,smoothstep(200.,3000.,d)));c+=uSunC*g*1.6*(.35+1.3*texture2D(tD,P.xz*.06+uT*.05).g);
 if(uNt>.1){float st=texture2D(tD,vec2(P.x*.012+P.z*.012,.4)).g;c+=vec3(1.,.62,.28)*uNt*.10*pow(st,3.)*f*8.*(.6+a.x);}
 gl_FragColor=vec4(haze(c,P),1.);}`, {})); m.position.y = y; m.renderOrder = 1; return m;
}
// ---------- 먼 산 ----------  aF: 숲, 골짜기 그늘, 슬로프 자국
export const farMat = () => mk('attribute vec3 aF;varying vec3 vP,vN,vF;void main(){vP=position;vN=normal;vF=aF;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', `precision highp float;precision highp sampler2DShadow;${COM}${LIT}uniform vec3 uTreeC;varying vec3 vP,vN,vF;
void main(){vec3 N=normalize(vN),P=vP;vec2 r1=mat2(.8,.6,-.6,.8)*P.xz,r2=mat2(.28,.96,-.96,.28)*P.xz;vec4 a1=texture2D(tD,r1*.0043+texture2D(tD,P.xz*.0007).ba*.8),a2=texture2D(tD,r2*.019),a3=texture2D(tD,P.xz*.00093),a4=texture2D(tD,r1*.071);float ds=length(cameraPosition-P);N=normalize(N+vec3(a1.b-.5,0.,a1.a-.5)*1.5+vec3(a2.b-.5,0.,a2.a-.5)*.8);vec3 sn=vec3(.82,.86,.91);float tn=a2.r*.40+a1.r*.32+a4.g*.30*exp(-ds*.0006)+.12*(1.-exp(-ds*.0006));vec3 tr=mix(uTreeC*(.75+.5*a4.r),vec3(.46,.50,.55),smoothstep(.38,.72,tn));float f=vF.x*smoothstep(.34,.54,a1.r*.35+a3.r*.50+a2.g*.12+.02+.20*(1.-smoothstep(.55,.85,N.y)));f*=1.-smoothstep(.35,.65,vF.z);vec3 a=mix(sn,tr,clamp(f,0.,1.));float nl=dot(N,uSunD);vec3 c=a*(uSunC*(max(nl,0.)*.85+.05)+mix(uGnd,uSky,N.y*.5+.5)*(.6+.4*vF.y));
 gl_FragColor=vec4(haze(c,P),1.);}`, { uTreeC: GU.uTreeC });
export { mk, withDep, HEAD };
