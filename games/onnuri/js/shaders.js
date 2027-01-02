// GLSL 모음. HASH는 굽기(bake)용 정밀 잡음, TEX는 실행 중에 쓰는 빠른 3D 텍스처 잡음
export const HASH = /* glsl */`
uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(ivec3 p){return vec3(pcg3(uvec3(p)))*(1./4294967295.);}
// 미리 만든 표에서 격자값을 읽는다. uZ는 항상 0이고, 반복문을 풀지 않게 해 컴파일을 빠르게 한다
uniform highp sampler3D tH;uniform int uZ;
float vn(vec3 p){vec3 f=floor(p);ivec3 i=ivec3(f);f=p-f;f=f*f*f*(f*(f*6.-15.)+10.);vec4 a=mix(texelFetch(tH,i&63,0),texelFetch(tH,(i+ivec3(0,0,1))&63,0),f.z);vec2 b=mix(a.xy,a.zw,f.y);return mix(b.x,b.y,f.x);}
float fbm(vec3 p,int o){float a=.5,s=0.,n=0.;for(int i=0;i<o+uZ;i++){s+=a*vn(p);n+=a;a*=.5;p=p*2.03+17.3;}return s/n;}
float ridge(vec3 p,int o){float a=.5,s=0.,n=0.;for(int i=0;i<o+uZ;i++){float v=1.-abs(2.*vn(p)-1.);s+=a*v*v;n+=a;a*=.5;p=p*2.07+9.1;}return s/n;}
// 크레이터: x = 높이, y = 밝은 줄무늬
vec2 crater(vec3 p,float f,float dens){vec3 q=p*f;ivec3 c=ivec3(floor(q));vec3 u=fract(q);float h=0.,ry=0.;
 for(int i=0;i<27+uZ;i++){ivec3 o=ivec3(i%3-1,(i/3)%3-1,i/9-1);vec3 r=h3(c+o),r2=h3(c+o+ivec3(77,13,5));
  float R=mix(.12,.5,r2.y*r2.y);vec3 dv=vec3(o)+r-u;float d=length(dv)/R;
  if(r2.x<dens&&d<2.6){float g=(d-1.)*5.5;h+=R*(-.75*(1.-smoothstep(.25,1.,d))+.5*exp(-g*g)+(R>.3?.16*exp(-d*d*28.):0.));
   if(r2.z>.86)ry+=(1.-smoothstep(.8,2.6,d))*smoothstep(.45,.8,vn(normalize(dv)*9.));}}
 return vec2(h,ry);}
float sm(float a,float b,float x){return smoothstep(a,b,x);}`;
const WARP = `vec4 wf(vec3 p,float a,float f,float o){vec3 q=normalize(p+a*(vec3(fbm(p*f+o,5),fbm(p*f+o+7.3,5),fbm(p*f+o+13.7,5))-.5));return texture2D(tF,vec2(atan(-q.z,q.x)/6.2831853+.5,asin(clamp(q.y,-1.,1.))/3.1415927+.5));}`;

export const TEX = /* glsl */`
uniform highp sampler3D tN;
float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture(tN,(i+f+.5)/64.).r;}
float fbm3(vec3 p){return n3(p)*.533+n3(p*2.03+7.1)*.267+n3(p*4.1+3.7)*.133+n3(p*8.3+1.9)*.067;}
float fbm5(vec3 p){return n3(p)*.5+n3(p*2.03+7.1)*.25+n3(p*4.1+3.7)*.125+n3(p*8.3+1.9)*.075+n3(p*16.7+4.4)*.05;}`;

export const QUAD_V = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`;

// ---------- 굽기: 정거원통 텍스처 ----------
export const BAKE_F = body => /* glsl */`precision highp float;precision highp int;varying vec2 vUv;uniform sampler2D tF;uniform sampler2D tP;${HASH}
#define PI 3.14159265
${WARP}
${body}
void main(){float la=(vUv.y-.5)*PI,lo=(vUv.x-.5)*2.*PI;vec3 p=vec3(cos(la)*cos(lo),sin(la),-cos(la)*sin(lo));gl_FragColor=surf(p,la*180./PI,lo*180./PI);}`;

const rocky = `float cr(vec3 p,out float ry){vec2 a=crater(p,2.3,.55),b=crater(p+3.,5.1,.6),c=crater(p+7.,11.,.65),d=crater(p+11.,24.,.7),e=crater(p+19.,52.,.75);ry=a.y+b.y*.8+c.y*.5;return a.x*.5+b.x*.3+c.x*.16+d.x*.08+e.x*.04;}`;
export const SURF = {
  mercury: rocky + `vec4 surf(vec3 p,float la,float lo){float ry,h=cr(p,ry);vec4 F=wf(p,.3,4.,2.);float n=fbm(p*3.,6),m=fbm(p*22.,5);
   vec3 c=mix(vec3(.13,.115,.105),vec3(.32,.285,.25),sm(.3,.72,n*.7+m*.3));c=mix(c,vec3(.42,.34,.25),F.r*.6);c=mix(c,vec3(.11,.12,.15),F.g*.5);c+=vec3(.36,.37,.4)*min(ry,1.)*.75;c*=.8+.45*m;c*=1.+h*.7;h+=(n-.5)*.35+(m-.5)*.07-F.r*.06;return vec4(c,h);}`,
  moon: rocky + `vec4 surf(vec3 p,float la,float lo){float ry,h=cr(p*1.1,ry);vec4 F=wf(p,.34,3.4,3.);float n=fbm(p*3.+4.,6),m=fbm(p*24.,5);
   float mare=sm(.3,.62,F.r+(n-.5)*.5);vec3 c=mix(vec3(.36,.35,.335),vec3(.52,.51,.49),n);c=mix(c,vec3(.115,.115,.125)*(1.+.5*(n-.5)),mare*.9);
   float d=length(p-vec3(.7134,-.6858,.1439));float a=atan(p.y+.6858,p.z-.1439);float rays=(1.-sm(.05,1.1,d))*sm(.42,.8,vn(vec3(a*7.,a*3.+9.,d*1.5)))+(1.-sm(.03,.12,d))*.7;c+=.3*rays;c+=.16*min(ry,1.)*(1.-mare*.7);c*=.82+.4*m;
   h=h*(1.-mare*.8)+(n-.5)*.35*(1.-mare)+(m-.5)*.06+F.g*.25;float td=d/.05;h+=-.18*(1.-sm(.5,1.,td))+.12*exp(-(td-1.)*(td-1.)*9.);return vec4(c,h);}`,
  mars: rocky + `vec4 surf(vec3 p,float la,float lo){float ry,h0=cr(p,ry);vec4 F=wf(p,.2,4.5,5.);vec3 w=p+.12*(vec3(fbm(p*5.,4),fbm(p*5.+9.,4),fbm(p*5.+21.,4))-.5);float n=fbm(w*2.6,7),m=fbm(p*18.,6);
   vec3 c=mix(vec3(.34,.115,.04),vec3(.62,.27,.11),sm(.3,.7,n));float dk=sm(.32,.66,F.r+(fbm(w*7.,5)-.5)*.9);c=mix(c,vec3(.1,.055,.04),dk*.78);c*=.72+.56*m;
   float south=sm(5.,-30.,la);float h=h0*mix(.18,.75,south)+(n-.5)*.5+(m-.5)*.13;
   // 화산
   vec3 ol=vec3(-.6558,.3198,.6838);float d=acos(clamp(dot(p,ol),-1.,1.))*57.3;h+=.9*(1.-sm(0.,5.6,d))+.12*sm(5.8,5.2,d)-.2*sm(.95,.7,d);c=mix(c,vec3(.55,.27,.13),sm(6.,3.,d)*.6);h+=F.b*.55;
   // 마리네리스 협곡
   float x=(lo+62.)/21.;float yy=la+10.5+2.2*x+1.6*(fbm(vec3(lo*.16,la*.1,3.),4)-.5)*4.;float wd=(1.6+1.6*exp(-x*x*3.))*sm(1.25,.8,abs(x))*(.75+.6*vn(vec3(lo*.7,1.,2.)));float v=sm(wd,wd*.35,abs(yy))*step(abs(x),1.25);h-=v*.95;c=mix(c,vec3(.17,.06,.035),v*.75);
   float cap=max(sm(80.,83.5,la+(m-.5)*9.),sm(-81.,-85.,la-(m-.5)*9.));c=mix(c,vec3(.86,.85,.84)*(.82+.25*m),cap);h+=cap*.12;return vec4(c,h);}`,
  venus: `vec4 surf(vec3 p,float la,float lo){float y=abs(la)/90.;float x=lo/57.3+y*y*1.6;vec3 q=vec3(cos(la/57.3)*cos(x),p.y*2.6,cos(la/57.3)*sin(x));vec3 w=q+.5*(vec3(fbm(q*2.,5),fbm(q*2.+5.,5),fbm(q*2.+11.,5))-.5);float n=fbm(w*2.6,7),m=fbm(w*vec3(8.,16.,8.),5);
   vec3 c=mix(vec3(.62,.43,.2),vec3(.92,.8,.56),sm(.3,.68,n*.65+m*.35));c=mix(c,vec3(.95,.88,.7),sm(.62,.95,y)*.6);return vec4(c*.92,.5);}`,
  venusRadar: `vec4 surf(vec3 p,float la,float lo){vec4 F=wf(p,.25,4.,8.);float n=fbm(p*3.,7),r=ridge(p*6.,6),m=fbm(p*34.,5);float hi=sm(.42,.75,F.r+(n-.5)*.9);float br=.25+.5*n*m*2.+.5*hi*r+F.g*.9*(.5+r);vec2 k=crater(p,9.,.12);br+=k.x*.8;vec3 c=mix(vec3(.11,.025,.004),vec3(.95,.42,.08),clamp(br*br*1.15,0.,1.));c=mix(c,vec3(1.,.85,.5),sm(.8,1.2,br)*.7);return vec4(c,n*.5+hi*.4+F.g*.6);}`,
  earth: `vec4 surf(vec3 p,float la,float lo){vec4 F=wf(p,.05,14.,2.);F.ba=wf(p,.55,3.2,31.).ba;float n=fbm(p*9.,7),m=fbm(p*30.,6),k=fbm(p*70.,4);float land=sm(.44,.56,F.r+(n-.5)*.3+(m-.5)*.22+(k-.5)*.1);
   float al=abs(la);float dry=F.b+(fbm(p*6.,4)-.5)*.5;float mt=F.a;float cold=al+mt*26.+(n-.5)*16.;
   vec3 green=mix(vec3(.022,.052,.014),vec3(.075,.105,.03),sm(.3,.7,m));vec3 steppe=mix(vec3(.2,.165,.075),vec3(.12,.12,.05),m);vec3 sand=mix(vec3(.46,.31,.15),vec3(.58,.43,.25),n);
   vec3 c=mix(green,steppe,sm(.18,.42,dry)*.9);c=mix(c,sand,sm(.42,.7,dry));c=mix(c,vec3(.05,.065,.032),sm(48.,58.,al)*.8);c=mix(c,vec3(.17,.15,.11),sm(62.,70.,al)*.7);c=mix(c,vec3(.16,.12,.08),mt*.6*r2(p));
   float ice=max(sm(66.,74.,cold),F.g);c=mix(c,vec3(.78,.82,.86)*(.88+.2*m),clamp(ice,0.,1.));c*=.75+.5*k;
   float sh=sm(.3,.5,F.r+(n-.5)*.3);vec3 sea=mix(vec3(.004,.013,.042),vec3(.008,.05,.085),sh);sea=mix(sea,vec3(.01,.1,.12),sh*sm(35.,10.,al)*.45);float seaice=sm(76.,81.,la+(n-.5)*14.);if(la<-60.)seaice=max(seaice,sm(-66.,-70.,la+(n-.5)*8.));sea=mix(sea,vec3(.7,.77,.82)*(.8+.3*m),seaice);
   return vec4(mix(sea,c,land),land*(.25+.5*mt*ridge(p*22.,5)+.12*m));}`.replace('vec4 surf', 'float r2(vec3 p){return sm(.3,.6,ridge(p*22.,4));}\nvec4 surf'),
  // r = 구름, g = 도시 불빛, b = 물
  earth2: `
vec4 surf(vec3 p,float la,float lo){vec4 F=wf(p,.05,14.,2.);float n=fbm(p*9.,7),m=fbm(p*30.,6),k=fbm(p*70.,4);float land=sm(.44,.56,F.r+(n-.5)*.3+(m-.5)*.22+(k-.5)*.1);
   vec3 q=p;for(int i=0;i<6+uZ;i++){vec3 r=h3(ivec3(i+3,5,9));float lt=(i<3?1.:-1.)*(38.+r.y*22.)/57.3,ln=r.x*6.283;vec3 c=vec3(cos(lt)*cos(ln),sin(lt),-cos(lt)*sin(ln));float d=length(p-c);float a=2.6*exp(-d*d*26.)*sign(lt);vec3 e=q-c*dot(q,c);q=c*dot(q,c)+e*cos(a)+cross(c,e)*sin(a);}
   vec3 w=q+.22*(vec3(fbm(q*4.,5),fbm(q*4.+7.,5),fbm(q*4.+13.,5))-.5);float cl=fbm(w*vec3(3.4,6.4,3.4),7);float al=abs(la);float belt=.1*exp(-pow((la-6.)/8.,2.))-.09*exp(-pow((al-24.)/9.,2.))+.09*exp(-pow((al-55.)/14.,2.));
   float cloud=sm(.5,.74,cl+belt+(fbm(w*24.,5)-.5)*.2);vec4 P=texture2D(tP,vUv);float li=land*(P.r*1.7*sm(.3,.75,fbm(p*110.,3)+.18*P.r)+.0);return vec4(cloud,li,1.-land,1.);}`,
  jupiter: `vec4 surf(vec3 p,float la,float lo){vec2 g=vec2(lo/1.,(la+22.));float e=length(g/vec2(10.5,6.2));float lw=la;
   vec3 q=p;float sh=0.;for(int i=0;i<3+uZ;i++){float f=pow(2.,float(i));sh+=(vn(vec3(p.x*5.*f,la*.32*f,p.z*5.*f)+float(i)*7.)-.5)/f;}
   float edge=1.-sm(55.,80.,abs(la));lw+=sh*3.4*(.35+edge)+(1.-sm(1.,2.4,e))*sign(g.y)*2.4*sm(.2,1.1,e);
   vec3 st=vec3(p.x*3.+sh*1.6,la*.55,p.z*3.);float fil=fbm(vec3(st.x*3.,la*.9+sh*5.,st.z*3.),6),fine=fbm(vec3(p.x*14.+sh*6.,la*1.6+sh*7.,p.z*14.),5);
   vec3 c=texture2D(tP,vec2(clamp(.5+lw/180.,0.,1.),.5)).rgb;c*=c;c*=.62+.5*fil+.36*fine;
   float turb=exp(-pow((la+15.)/5.,2.))*sm(0.,-14.,abs(lo+26.)-40.);c=mix(c,vec3(.72,.66,.56)*(.5+fine),turb*sm(.52,.68,fbm(vec3(p.x*20.+sh*14.,la*1.2,p.z*20.),4))*.65);
   vec2 cell=vec2(lo/12.,la);for(int i=0;i<10+uZ;i++){vec3 r=h3(ivec3(i,31,4));vec2 o=vec2((r.x-.5)*360.,-33.+r.z*1.5);vec2 d=(vec2(lo,la)-o)/vec2(2.6,1.7);float s=dot(d,d);c=mix(c,vec3(.78,.74,.68),exp(-s*1.6)*.85);c*=1.-.25*exp(-pow(sqrt(s)-1.3,2.)*14.);}
   float ang=atan(g.y/6.2,g.x/10.5);float sw=fbm(vec3(cos(ang+e*5.)*2.4,sin(ang+e*5.)*2.4,e*5.),5);vec3 red=mix(vec3(.5,.13,.045),vec3(.68,.3,.15),sw);c=mix(c,vec3(.8,.72,.6)*(.7+.4*sw),sm(1.5,1.05,e)*.85);c=mix(c,red,sm(1.06,.86,e));
   c=mix(c,vec3(.2,.2,.23)*(.6+.8*fine),sm(60.,84.,abs(la))*.7);return vec4(c,.5);}`,
  saturn: `vec4 surf(vec3 p,float la,float lo){float sh=(vn(vec3(p.x*4.,la*.2,p.z*4.))-.5);float lw=la+sh*1.3;float f=fbm(vec3(p.x*2.5,la*1.1+sh*2.,p.z*2.5),6),g=fbm(vec3(p.x*9.,la*2.,p.z*9.),4);vec3 c=texture2D(tP,vec2(clamp(.5+lw/180.,0.,1.),.5)).rgb;c*=c;c*=.78+.3*f+.14*g;
   if(la>60.){float a=lo/57.3;float k=mod(a+PI/6.,PI/3.)-PI/6.;float hx=(90.-la)*cos(k);c=mix(c,vec3(.36,.33,.2)*(.7+.5*g),sm(12.6,11.6,hx)*.75);c*=1.-.35*exp(-pow((hx-12.)*1.6,2.));c=mix(c,vec3(.12,.1,.07),sm(2.6,1.4,90.-la)*.85);c*=1.+.12*sin(hx*3.);}
   return vec4(c,.5);}`,
  uranus: `vec4 surf(vec3 p,float la,float lo){float f=fbm(vec3(p.x*2.,la*.3,p.z*2.),5);vec3 c=mix(vec3(.27,.6,.66),vec3(.46,.78,.8),sm(20.,70.,la)*.85);c*=.93+.06*sin(la*.23)+.09*(f-.5);float s=sm(.72,.86,fbm(vec3(p.x*8.,la*.5,p.z*8.),4)+.12*exp(-pow((la-30.)/7.,2.)));c=mix(c,vec3(.9,.97,.98),s*.5);return vec4(c,.5);}`,
  neptune: `vec4 surf(vec3 p,float la,float lo){float sh=vn(vec3(p.x*3.,la*.15,p.z*3.))-.5;float f=fbm(vec3(p.x*2.4+sh,la*.35+sh,p.z*2.4),6);vec3 c=mix(vec3(.12,.3,.72),vec3(.22,.48,.88),f);c*=.88+.14*sin(la*.2+sh);vec2 g=vec2(lo/14.,(la+20.+sh*3.)/6.4);float e=length(g);c=mix(c,vec3(.05,.12,.36),sm(1.15,.7,e)*.85);
   float ci=fbm(vec3(p.x*7.+sh*3.,la*1.3,p.z*7.),6);float b=exp(-pow((la+28.5)/2.,2.))*sm(28.,4.,abs(lo-4.))+.6*exp(-pow((la-28.)/4.,2.))+.55*exp(-pow((la+42.)/4.,2.));c=mix(c,vec3(.92,.96,1.),clamp(b*sm(.45,.72,ci),0.,1.)*.85);return vec4(c,.5);}`,
  pluto: rocky + `vec4 surf(vec3 p,float la,float lo){float ry,h0=cr(p,ry);vec4 F=texture2D(tF,vUv);float n=fbm(p*4.,6),m=fbm(p*20.,5);float heart=sm(.42,.55,F.r+(m-.5)*.22+(n-.5)*.2);vec3 c=mix(vec3(.4,.27,.17),vec3(.62,.49,.36),n);float dk=sm(.35,.62,F.g+(n-.5)*.8);c=mix(c,vec3(.085,.035,.022),dk*.88);c=mix(c,vec3(.62,.52,.36),sm(48.,72.,la+(n-.5)*30.)*.7);c*=.75+.5*m;
   vec3 q=p*26.;ivec3 ci=ivec3(floor(q));float d1=9.,d2=9.;for(int i=0;i<27+uZ;i++){ivec3 o=ivec3(i%3-1,(i/3)%3-1,i/9-1);vec3 r=vec3(o)+h3(ci+o)-fract(q);float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}float cell=sm(0.,.13,sqrt(d2)-sqrt(d1));
   c=mix(c,vec3(.83,.76,.64)*(.86+.14*cell),heart);float h=h0*.6*(1.-heart)+(n-.5)*.4*(1.-heart)+(m-.5)*.12*(1.-heart)-heart*.12+cell*heart*.02;h+=F.b*.35;return vec4(c,h);}`,
  io: `vec4 surf(vec3 p,float la,float lo){float n=fbm(p*3.,6),m=fbm(p*14.,5);vec3 c=mix(vec3(.72,.6,.2),vec3(.85,.8,.55),n);c=mix(c,vec3(.55,.28,.08),sm(.5,.7,m)*.6);c=mix(c,vec3(.45,.2,.1),sm(48.,75.,abs(la))*.7);float k=0.;for(int i=0;i<27+uZ;i++){vec3 q=p*3.2;ivec3 o=ivec3(floor(q))+ivec3(i%3-1,(i/3)%3-1,i/9-1);vec3 r=h3(o);float d=length(vec3(o)+r-q);if(r.y>.45){k=max(k,sm(.13,.08,d));c=mix(c,vec3(.8,.3,.08),.6*exp(-pow((d-.26)*14.,2.)));}}c=mix(c,vec3(.04,.02,.015),k);return vec4(c,n*.4-k*.1);}`,
  europa: `vec4 surf(vec3 p,float la,float lo){float n=fbm(p*3.,6),m=fbm(p*20.,4);vec3 c=mix(vec3(.62,.58,.52),vec3(.82,.82,.8),n);float l=0.;for(int i=0;i<16+uZ;i++){vec3 a=normalize(h3(ivec3(i,2,7))-.5);float o=(h3(ivec3(i,9,1)).x-.5)*1.3;float d=abs(dot(p,a)-o+.09*(vn(p*3.+float(i))-.5)*2.);l+=sm(.016,.003,d)*(.5+.5*vn(p*5.+float(i)*3.));}c=mix(c,vec3(.38,.19,.1),clamp(l,0.,1.)*.75);c=mix(c,vec3(.5,.33,.22),sm(.55,.72,fbm(p*5.+3.,5))*.5);c*=.85+.3*m;return vec4(c,n*.2+l*.05+m*.08);}`,
  ice: rocky + `vec4 surf(vec3 p,float la,float lo){float ry,h=cr(p,ry);float n=fbm(p*3.+2.,6),m=fbm(p*18.,5);vec3 c=mix(vec3(.16,.135,.11),vec3(.36,.33,.29),sm(.38,.62,n));c+=vec3(.5,.52,.54)*min(ry,1.)*.8;c*=.75+.5*m;return vec4(c,h+(n-.5)*.3);}`,
  callisto: rocky + `vec4 surf(vec3 p,float la,float lo){float ry,h=cr(p*1.5,ry);float m=fbm(p*30.,5);vec3 c=mix(vec3(.09,.075,.06),vec3(.17,.15,.12),m);vec2 k=crater(p,14.,.8);c+=vec3(.5,.5,.48)*sm(.05,.3,k.x)*.5+min(ry,1.)*.25;float d=length(p-normalize(vec3(.6,.3,.7)));c+=.3*exp(-d*d*60.);c*=1.+.2*sin(d*60.)*exp(-d*3.);return vec4(c,h);}`,
  titan: `vec4 surf(vec3 p,float la,float lo){float n=fbm(p*vec3(2.,4.,2.),5);return vec4(mix(vec3(.62,.36,.09),vec3(.74,.47,.15),n)*(1.-.15*sm(40.,80.,la)),.5);}`,
  enceladus: `vec4 surf(vec3 p,float la,float lo){float n=fbm(p*4.,6);vec2 k=crater(p,8.,.5);vec3 c=vec3(.82,.86,.9)*(.85+.25*n);float s=0.;if(la<-52.){float x=p.x+.05*(fbm(p*9.,4)-.5);for(int i=0;i<4+uZ;i++)s+=sm(.02,.004,abs(x-(float(i)-1.5)*.13));}c=mix(c,vec3(.25,.55,.72),clamp(s,0.,1.)*.8);float l=ridge(p*7.,5);c*=.85+.2*l;return vec4(c,k.x*.4*sm(-30.,20.,la)+l*.2-s*.1);}`,
  triton: `vec4 surf(vec3 p,float la,float lo){float n=fbm(p*5.,6),m=fbm(p*34.,5);vec3 c=mix(vec3(.45,.43,.4),vec3(.55,.5,.46),n);float cap=sm(5.,-16.,la+(n-.5)*30.);c=mix(c,vec3(.8,.67,.6),cap);c*=.7+.6*m;float s=sm(.66,.74,vn(vec3(p.x*18.,p.y*18.,p.z*5.)))*cap;c=mix(c,vec3(.12,.1,.1),s*.6);return vec4(c,m*.35);}`,
  charon: rocky + `vec4 surf(vec3 p,float la,float lo){float ry,h=cr(p,ry);float n=fbm(p*5.,6);vec3 c=mix(vec3(.24,.23,.22),vec3(.4,.39,.38),n);c=mix(c,vec3(.23,.1,.06),sm(58.,78.,la+(n-.5)*18.)*.85);float ch=sm(5.,1.,abs(la-4.+18.*(fbm(vec3(lo*.03,1.,1.),4)-.5)));h-=ch*.5;return vec4(c*(1.-ch*.3)+ry*.1,h);}`,
  exo: `vec4 surf(vec3 p,float la,float lo){float n=fbm(p*2.6,7),m=fbm(p*17.,6);float land=sm(.5,.53,n);vec3 c=mix(vec3(.02,.05,.09),mix(vec3(.24,.12,.07),vec3(.36,.24,.17),m),land);c=mix(c,vec3(.7,.74,.78),sm(.62,.7,fbm(p*vec3(4.,8.,4.)+4.,6)));return vec4(c,land*.3+m*.2);}`
};

// ---------- 행성 표면 ----------
export const PLANET_V = /* glsl */`varying vec2 vUv;varying vec3 vP,vW,vN;void main(){vUv=uv;vP=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normalize(position));gl_Position=projectionMatrix*viewMatrix*w;}`;
export const PLANET_F = /* glsl */`precision highp float;varying vec2 vUv;varying vec3 vP,vW,vN;
uniform sampler2D tA,tB,tR;uniform vec3 uSun,uRingN,uC,uTint,uAtm;uniform float uBump,uFill,uRad,uRadar,uCloud,uTexW,uRR,uLight,uAtmS;uniform mat3 uM;${TEX}
void main(){vec3 V=normalize(cameraPosition-vW);vec4 A=texture2D(tA,vUv);vec3 alb=A.rgb;vec3 N=normalize(vN);float cD=length(cameraPosition-vW)/uRad;
 #ifdef RADAR
 vec4 R2=texture2D(tB,vUv);alb=mix(alb,R2.rgb*1.3,uRadar);
 #endif
 #ifndef GAS
 float e=1./uTexW;vec3 E=normalize(cross(vec3(0.,1.,0.),vP)+vec3(1e-5,0.,0.));vec3 No=cross(vP,E);float cl=max(sqrt(1.-vP.y*vP.y),.12);
 #ifdef RADAR
 float gx=texture2D(tB,vUv+vec2(e,0.)).a-texture2D(tB,vUv-vec2(e,0.)).a,gy=texture2D(tB,vUv+vec2(0.,e*2.)).a-texture2D(tB,vUv-vec2(0.,e*2.)).a;float bk=uBump*uRadar;
 #else
 float gx=texture2D(tA,vUv+vec2(e,0.)).a-texture2D(tA,vUv-vec2(e,0.)).a,gy=texture2D(tA,vUv+vec2(0.,e*2.)).a-texture2D(tA,vUv-vec2(0.,e*2.)).a;float bk=uBump;
 #endif
 float dd=sm1(cD);if(dd>0.){vec3 q=vP*260.;float a=n3(q),b=n3(q*3.1);alb*=1.+dd*((a-.5)*.35+(b-.5)*.3);gx+=dd*.02*(n3(q+E*.6)-a);gy+=dd*.02*(n3(q+No*.6)-a);}
 float s=1./(12.566*e);N=normalize(uM*normalize(vP-bk*s*(gx/cl*E+gy*No)));
 #endif
 float nl=dot(N,uSun),g0=dot(vN,uSun),nv=max(dot(vN,V),0.);float d=max(nl,0.)*smoothstep(-.06,.1,g0);
 #ifdef GAS
 d=max(g0,0.);d*=mix(.62,1.,pow(nv,.45));
 #endif
 vec3 col;
 #ifdef EARTH
 vec4 B=texture2D(tB,vUv),Bc=texture2D(tB,vUv+vec2(uCloud,0.));float c2=Bc.r;float sh=texture2D(tB,vUv+vec2(uCloud+.0015,.0006)).r;
 col=alb*(d*(1.-.55*sh)*2.1+uFill*.3);vec3 H=normalize(V+uSun);float sp=pow(max(dot(vN,H),0.),90.)*.9+pow(max(dot(vN,H),0.),14.)*.07;col+=B.b*sp*vec3(1.,.9,.75)*smoothstep(0.,.2,g0)*(1.-c2)*1.6;
 float tw=smoothstep(-.06,.3,g0);vec3 cc=mix(vec3(1.,.5,.28),vec3(1.),tw)*(max(g0,0.)*1.5+.02*smoothstep(-.25,0.,g0))*(.82+.35*c2)+uFill*.1;col=mix(col,cc,c2*.93);
 col+=vec3(1.,.66,.3)*B.g*2.6*(1.-smoothstep(-.18,.04,g0))*(1.-c2*.75);
 #else
 col=alb*(d*2.1*uTint+uFill*(.12+.3*nv));
 #endif
 #ifdef RINGSH
 {vec3 o=(vW-uC)/uRad;float k=-dot(o,uRingN)/dot(uSun,uRingN);if(k>0.){float r=length(o+uSun*k);float u=(r-1.2)/1.2;if(u>0.&&u<1.)col*=1.-.82*texture2D(tR,vec2(u,.5)).a*smoothstep(0.,.1,g0);}}
 #endif
 float fr=pow(1.-nv,3.);col=mix(col,uAtm*smoothstep(-.12,.45,g0)*1.35,clamp(fr*uAtmS*.75,0.,.9));
 gl_FragColor=vec4(col*uLight,1.);}`.replace('void main(){vec3 V', 'float sm1(float c){return 1.-smoothstep(.5,2.6,c);}\nvoid main(){vec3 V');

export const ATM_F = /* glsl */`precision highp float;varying vec3 vW;uniform vec3 uC,uSun,uCol;uniform float uRad,uH,uS,uFill;
void main(){vec3 ro=(cameraPosition-uC)/uRad,rd=normalize(vW-cameraPosition);float t=-dot(ro,rd);float b2=dot(ro,ro)-t*t,b=sqrt(max(b2,0.));float d;vec3 p;
 if(b>=1.){d=exp(-(b-1.)/uH);p=normalize(ro+rd*t);}else{float q=sqrt(1.-b2);d=1./(1.+9.*q);d*=d*1.;p=normalize(ro+rd*(t-q));}
 float s=dot(p,uSun);float l=smoothstep(-.28,.35,s);vec3 c=mix(vec3(1.,.42,.16),uCol,smoothstep(-.12,.3,s));float fw=pow(max(dot(rd,uSun),0.),6.);
 gl_FragColor=vec4(c*d*uS*(l*(1.+2.5*fw)+uFill*.15),1.);}`;

export const RING_V = `varying vec3 vW,vL;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const RING_F = /* glsl */`precision highp float;varying vec3 vW,vL;uniform sampler2D tR;uniform vec3 uC,uSun,uRingN;uniform float uRad,uFill;${TEX}
void main(){float r=length(vL.xy);float u=(r-1.2)/1.2;vec4 c=texture2D(tR,vec2(u,.5));vec3 o=(vW-uC)/uRad;float t=-dot(o,uSun);vec3 q=o+uSun*t;float sh=t>0.?smoothstep(.985,1.015,length(q)):1.;
 vec3 V=normalize(cameraPosition-vW);float cd=length(cameraPosition-vW)/uRad;float near=1.-smoothstep(.1,1.1,cd);float g=n3(vec3(vL.xy*420.,1.));float g2=n3(vec3(vL.xy*95.,5.));c.a*=1.+near*((g-.5)*1.3+(g2-.5)*.6);
 float lit=dot(V,uRingN)*dot(uSun,uRingN)>0.?1.:.42;float fw=1.+1.4*pow(max(dot(-V,uSun),0.),8.);c.rgb*=lit*fw*(sh*1.5+.03+uFill*.1);gl_FragColor=vec4(c.rgb,clamp(c.a,0.,1.));}`;

// ---------- 태양 ----------
export const SUN_F = /* glsl */`precision highp float;varying vec3 vP,vW,vN;uniform float uT,uI;uniform vec3 uA,uB2;${TEX}
void main(){vec3 V=normalize(cameraPosition-vW);float mu=max(dot(normalize(vN),V),0.);vec3 p=vP;vec3 w=vec3(n3(p*6.+uT*.05),n3(p*6.+9.+uT*.05),n3(p*6.+17.))-.5;float a=fbm5(p*9.+w*2.5+uT*.03),g=fbm3(p*75.+w*4.+uT*.25);float f=1.-abs(2.*fbm3(p*13.+w*3.-uT*.02)-1.);
 float la=abs(p.y);float spot=smoothstep(.735,.8,n3(p*7.+3.))*smoothstep(.62,.45,la)*smoothstep(.04,.14,la);float x=a*.65+g*.5;vec3 c=mix(uA,uB2,smoothstep(.36,.78,x));c*=.55+pow(f,7.)*1.3+g*.6;c*=1.-.9*spot;c*=.35+.65*pow(mu,.55);c+=uA*pow(1.-mu,4.)*1.1;gl_FragColor=vec4(c*uI,1.);}`;
export const CORONA_F = /* glsl */`precision highp float;varying vec2 vUv;uniform float uT,uI;uniform vec3 uCol;${TEX}
void main(){vec2 p=(vUv-.5)*2.*4.;float r=length(p);vec2 d=p/max(r,1e-4);float s=fbm3(vec3(d*3.2,uT*.03+r*.12));float s2=n3(vec3(d*11.,uT*.05));float k=max(r-.97,0.);float c=exp(-k*4.2)*1.1+.34*exp(-k*1.15)*(.35+1.3*s*s*2.)*(.75+.5*s2)+.03*exp(-k*.6);
 float lp=fbm3(vec3(d*7.,uT*.06+r*3.));c+=smoothstep(.62,.8,lp)*exp(-k*13.)*1.4;c*=smoothstep(4.,2.4,r)*smoothstep(.9,.99,r);gl_FragColor=vec4(uCol*c*uI,1.);}`;

// ---------- 하늘 (은하수) ----------
export const SKY_BAKE = /* glsl */`precision highp float;precision highp int;varying vec3 vP;uniform vec3 uGN,uGC;${HASH}
void main(){vec3 p=normalize(vP);float b=dot(p,uGN);vec3 e2=cross(uGN,uGC);float l=atan(dot(p,e2),dot(p,uGC));float cl=cos(l);
 vec3 w=p+.1*(vec3(fbm(p*5.,5),fbm(p*5.+7.,5),fbm(p*5.+15.,5))-.5);float bb=dot(normalize(w),uGN);float n=fbm(w*9.,7),m=fbm(p*30.,5);
 float wd=.1+.075*max(cl,0.);float band=exp(-pow(abs(bb)/wd,1.5));float bul=exp(-(l*l*2.6+b*b*13.));float br=band*(.26+.5*pow(max(cl*.5+.5,0.),2.))+bul*.42;
 float rift=smoothstep(.43,.67,fbm(w*vec3(7.)+vec3(3.),7)+.17*exp(-pow((bb-.012)/.05,2.)))*exp(-pow(bb/.13,2.));br*=.45+1.1*n;br*=1.-.88*rift*smoothstep(-.7,.3,cl);
 vec3 c=mix(vec3(.5,.6,.85),vec3(1.,.78,.55),clamp(bul*1.3+.25*max(cl,0.),0.,1.))*br*.15*(.75+.6*m);c+=vec3(.75,.16,.24)*band*pow(smoothstep(.6,.8,fbm(p*13.+31.,5)),1.5)*.13;
 ivec3 q=ivec3(floor(p*330.));vec3 r=h3(q);float st=step(.986-.03*band,r.x)*r.y*r.y;c+=st*(.012+.02*band)*mix(vec3(.7,.8,1.),vec3(1.,.85,.7),r.z);
 // 마젤란은하
 vec3 lm=normalize(vec3(-.055,-.9976,.041));c+=vec3(.6,.65,.8)*.09*exp(-pow(length(p-lm)/.055,2.))*(.5+n);
 gl_FragColor=vec4(c+vec3(.0012,.0015,.0024),1.);}`;

// ---------- 후처리 ----------
export const DOWN_F = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;
void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb;c/=8.;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-4);c=min(c,vec3(24.));}gl_FragColor=vec4(c,1.);}`;
export const UP_F = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;
void main(){vec3 c=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv-px).rgb;c+=2.*(texture2D(t,vUv+px*vec2(1.4,0.)).rgb+texture2D(t,vUv-px*vec2(1.4,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.4)).rgb+texture2D(t,vUv-px*vec2(0.,1.4)).rgb);gl_FragColor=vec4(c/12.*k+texture2D(b,vUv).rgb,1.);}`;
export const FINAL_F = /* glsl */`precision highp float;uniform vec2 px;varying vec2 vUv;uniform sampler2D t,b;uniform float uBl,uEx,uT,uFade,uHeat,uFlash,uWarp,uDmg;uniform vec3 uFlashC;
// 계단 현상 줄이기(FXAA)
float lm(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(1.+l);}
vec3 fx(vec2 u){vec3 m=texture2D(t,u).rgb;float M=lm(m),a=lm(texture2D(t,u+px*vec2(-1.,-1.)).rgb),b1=lm(texture2D(t,u+px*vec2(1.,-1.)).rgb),c=lm(texture2D(t,u+px*vec2(-1.,1.)).rgb),d=lm(texture2D(t,u+px).rgb);float lo=min(M,min(min(a,b1),min(c,d))),hi=max(M,max(max(a,b1),max(c,d)));if(hi-lo<max(.03,hi*.12)||max(max(a,b1),max(c,d))-min(min(a,b1),min(c,d))<.05)return m;
 vec2 D=vec2(-((a+b1)-(c+d)),(a+c)-(b1+d));float r=max((a+b1+c+d)*.03,.008),k=1./(min(abs(D.x),abs(D.y))+r);D=clamp(D*k,-8.,8.)*px;vec3 A=.5*(texture2D(t,u+D*(1./3.-.5)).rgb+texture2D(t,u+D*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,u-D*.5).rgb+texture2D(t,u+D*.5).rgb);float l=lm(B);return l<lo||l>hi?A:B;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vUv,c=u-.5;float r2=dot(c,c);if(uHeat>0.)u+=uHeat*.004*vec2(sin(u.y*60.+uT*7.),cos(u.x*50.+uT*6.));
 vec3 a=fx(u);float ca=.0012*r2*4.+uWarp*.02*r2;a.r+=texture2D(t,u+c*ca).r-texture2D(t,u).r;a.b+=texture2D(t,u-c*ca).b-texture2D(t,u).b;a=max(a,0.);a+=texture2D(b,u).rgb*uBl;a*=uEx;a*=1.-r2*.75;a=mix(a,uFlashC,uFlash);a=aces(a);a=mix(a,vec3(.8,.12,.02),clamp(max(uHeat*.7,uDmg)*smoothstep(.1,.5,r2),0.,1.));a*=1.-uFade;
 a=mix(12.92*a,1.055*pow(max(a,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,a));float n=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(a+(n-.5)*.016,1.);}`;

// ---------- 전체 화면 배경 공통 ----------
const RAY = /* glsl */`precision highp float;precision highp int;varying vec2 vUv;uniform mat3 uCam;uniform vec2 uFov;uniform vec3 uPos;uniform float uT;uniform samplerCube tSky;${TEX}
vec3 ray(){return normalize(uCam*vec3((vUv*2.-1.)*uFov,-1.));}
float dith(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}`;
export const RAY_F = body => RAY + body;

export const LAUNCH_BG = RAY + /* glsl */`uniform float uH;uniform vec2 uG;uniform vec3 uSun;const float R=6371.;
const vec3 K=vec3(.036,.09,.225);
float am(float m){return 1./(max(m,0.)+.028);}
float depth(float mu,float h){if(mu>=0.)return exp(-h/8.)*am(mu);float rp=(R+h)*sqrt(1.-mu*mu)-R;return max(2.*exp(-max(rp,0.)/8.)*36.-exp(-h/8.)*am(-mu),0.);}
float land(vec2 p,float lod){float f=n3(vec3(p*.018,1.))*.6+n3(vec3(p*.05,4.))*.3+n3(vec3(p*.15,9.))*.16;if(lod<9.)f+=(n3(vec3(p*.7,3.))-.5)*.1;float d=length(p);return f+clamp(-p.y*.0042,-.35,.4)-.52-.5*smoothstep(26.,10.,d);}
void main(){vec3 rd=ray();float h=max(uH,.0005);float b=(R+h)*rd.y,c=2.*R*h+h*h,disc=b*b-c;float t=-1.;if(rd.y<0.&&disc>0.)t=c/(-b+sqrt(disc));
 float sd=max(dot(rd,uSun),0.);float dp=t>0.?0.:depth(rd.y,h);vec3 S=1.-exp(-K*dp);float warm=pow(sd*.5+.5,4.)*exp(-abs(rd.y+sqrt(2.*h/R))*5.);
 vec3 sky=S*vec3(.62,.82,1.05)*1.05;sky=mix(sky,sky*vec3(1.55,.95,.55),warm);sky+=vec3(1.,.72,.42)*pow(sd,26.)*(1.-exp(-dp*.09))*.9;sky+=vec3(1.,.9,.75)*(smoothstep(.99985,.99994,dot(rd,uSun))*60.+pow(sd,900.)*3.)*(t>0.?0.:1.);
 vec3 col=sky+textureCube(tSky,rd).rgb*exp(-dp*.6)*smoothstep(25.,90.,h)*(t>0.?0.:1.);
 if(t>0.){vec2 p=uG+rd.xz*t;float lod=t*.01/max(-rd.y,.02);vec3 n=normalize(vec3(rd.x*t,R+h+rd.y*t,rd.z*t));float L=land(p,lod);float nd=max(dot(n,uSun),0.);
  float tex=n3(vec3(p*.11,2.))*.6+n3(vec3(p*.41,6.))*.4;if(lod<3.)tex=mix(tex,n3(vec3(p*2.3,1.)),.35);
  vec3 lc=mix(vec3(.045,.075,.03),vec3(.15,.14,.07),tex);lc=mix(lc,vec3(.3,.26,.19),smoothstep(.02,0.,L)*.7);vec3 g=lc*(nd*1.8+.12);
  vec3 wn=normalize(n+vec3(n3(vec3(p*6.,uT*.3))-.5,0.,n3(vec3(p*6.+9.,uT*.3))-.5)*.16*exp(-lod*.25));float F=.03+.97*pow(1.-max(dot(-rd,n),0.),5.);vec3 rf=reflect(rd,wn);vec3 sea=vec3(.006,.03,.055)*(nd+.25)+F*vec3(.5,.68,.9)*.75*(1.-exp(-K*am(max(rf.y,.05))*2.));float gl=pow(max(dot(rf,uSun),0.),70.);sea+=vec3(1.,.72,.42)*gl*2.2;
  g=mix(sea,g,smoothstep(-.004,.004,L));
  float seg=t*(1.-exp(-h/8.))/max(h/8.,.001)/8.;vec3 T=exp(-K*seg);vec3 hz=vec3(.55,.74,1.)*(.35+.65*nd);hz=mix(hz,hz*vec3(1.5,.95,.6),warm);col=g*T+hz*(1.-T);}
 // 구름층
 float hc=3.2;float up=h<hc?1.:-1.;float tc=-1.;if(h<hc){float cc=2.*R*(h-hc)+h*h-hc*hc;tc=-b+sqrt(b*b-cc);if(rd.y<0.&&t>0.)tc=-1.;}else{float rh=h-hc;float bc=(R+h)*rd.y,c2=2.*(R+hc)*rh+rh*rh,dc=bc*bc-c2;if(rd.y<0.&&dc>0.)tc=c2/(-bc+sqrt(dc));}
 if(tc>0.){vec2 p=uG+rd.xz*tc;float lod=tc*.004;float q=n3(vec3(p*.035,uT*.01))*.5+n3(vec3(p*.09,3.))*.3+n3(vec3(p*.31,uT*.02))*.17;q+=(lod<4.?n3(vec3(p*1.1,2.)):.5)*.1;if(lod<1.)q+=(n3(vec3(p*4.,2.))-.5)*.05;float cv=smoothstep(.53,.72,q)*.93;cv*=smoothstep(.6,5.,length(p))*.9+.1;float nd=max(uSun.y+.25,0.);float edge=smoothstep(.72,.5,q);vec3 cc=mix(vec3(.55,.6,.7),vec3(1.25,1.05,.86),clamp(edge+.3+(up<0.?.4:0.),0.,1.))*(nd+.35);cc+=vec3(1.,.6,.3)*pow(sd,10.)*edge*1.;
  float seg=tc*(up>0.?.1:min((1.-exp(-(h-hc)/8.))/max((h-hc)/8.,.001)*.67/8.,.1));vec3 T=exp(-K*seg*1.);cc=cc*T+vec3(.6,.75,.98)*.8*(1.-T);col=mix(col,cc,cv*smoothstep(700.,260.,h<20.?tc:0.));}
 float in1=exp(-pow((h-hc)/.16,2.));col=mix(col,vec3(.85,.86,.9),in1*.75);gl_FragColor=vec4(col,1.);}`;

// ---------- 워프 ----------
export const WARP_BG = RAY + /* glsl */`uniform float uK;
void main(){vec3 d=ray();vec3 q=vec3(d.x,d.y,-d.z);vec2 p=(vUv-.5)*vec2(uFov.x/uFov.y,1.);float r=length(p),a=atan(p.y,p.x);vec3 c=vec3(0.);
 for(int i=0;i<4;i++){float fi=float(i);float N=70.+fi*46.;float s=floor((a/6.28318+.5)*N);float f=fract((a/6.28318+.5)*N)-.5;float rn=n3(vec3(s+.5,fi*7.3,2.5));float rn2=n3(vec3(s+.5,fi*3.1+20.,8.5));float z=fract(rn*7.+uT*(.5+rn2)*(.6+uK));float R=z*z*1.5;float len=.03+.5*uK*z;float w=smoothstep(.42,.0,abs(f))*smoothstep(R-len,R,r)*smoothstep(R+.015,R,r);vec3 h=mix(vec3(.45,.72,1.),vec3(1.,.82,.6),step(.72,rn2));c+=h*w*(.4+3.*z)*step(.35,rn);}
 float tn=fbm3(vec3(cos(a)*2.,sin(a)*2.,1.2/max(r,.05)+uT*2.6));float tn2=n3(vec3(cos(a)*6.,sin(a)*6.,2.4/max(r,.05)+uT*5.));c+=mix(vec3(.02,.1,.26),vec3(.35,.75,1.),tn*tn2)*pow(tn,2.6)*2.2*uK*smoothstep(.02,.7,r);
 c+=vec3(.8,.92,1.)*exp(-r*(16.-9.*uK))*(.3+2.4*uK);c+=textureCube(tSky,d).rgb*(1.-uK);gl_FragColor=vec4(c,1.);}`;

// ---------- 성운 부피 렌더링 ----------
export const NEBULA_BG = RAY + /* glsl */`uniform int uSteps;
#if TYPE==1
vec4 med(vec3 p){vec3 w=p+.32*(vec3(n3(p*2.2),n3(p*2.2+11.),n3(p*2.2+23.))-.5);float f=fbm5(w*3.3+2.);float r=length(p*vec3(.85,1.05,1.));float d=max(f*1.9-.86-.25*smoothstep(.1,.0,r),0.)*smoothstep(1.,.5,r)*smoothstep(.07,.34,length(p-vec3(.0,.03,.03)));
 float dust=smoothstep(.52,.7,fbm3(w*2.1+9.))*smoothstep(1.,.6,r)*.9;float l=1./(.09+r*r*5.);vec3 c=mix(vec3(1.,.2,.2),vec3(.35,.85,.88),smoothstep(.5,.08,r+(f-.5)*.7));c=mix(c,vec3(1.,.82,.72),smoothstep(.25,.0,r)*.5);return vec4(c*d*l*3.1,d*2.2+dust*1.9);}
#elif TYPE==2
float pil(vec3 p,vec3 a,float top,float w){p-=a;float n=n3(vec3(p.y*3.,a.x*9.,2.))-.5;p.x+=n*.12+.05*sin(p.y*5.+a.x*7.);p.z+=.06*sin(p.y*4.);float r=w*(1.+.42*smoothstep(top-.16,top-.05,p.y))*(1.+.35*smoothstep(.1,-.8,p.y));float d=length(p.xz)-r;return max(d,p.y-top);}
float dn(vec3 p){float d=pil(p,vec3(-.26,0.,.0),.28,.075);d=min(d,pil(p,vec3(.05,0.,.05),.08,.056));d=min(d,pil(p,vec3(.25,0.,.03),-.02,.05));d=min(d,p.y+.52+.1*n3(vec3(p.xz*4.,1.)));float n=fbm5(p*7.);return clamp((.036-d-(n-.5)*.17)*17.,0.,1.);}
vec4 med(vec3 p){float d=dn(p);vec3 L=normalize(vec3(.15,.85,-.1)-p);float s=dn(p+L*.045)+dn(p+L*.11);float lit=exp(-s*1.7);vec3 c=mix(vec3(.05,.022,.016),vec3(1.1,.62,.27),lit)*d*3.;float g=fbm3(p*2.4+5.);float r=length(p);float h=max(g*1.5-.55,0.)*smoothstep(1.,.35,r);c+=mix(vec3(.07,.3,.36),vec3(.5,.34,.14),smoothstep(-.35,.5,-p.y+(g-.5)))*h*.85*(1.-d);return vec4(c,d*17.+h*.22);}
#else
vec4 med(vec3 p){vec3 q=p*vec3(1.25,.95,1.1);float r=length(q);vec3 w=p+.16*(vec3(n3(p*4.),n3(p*4.+11.),n3(p*4.+23.))-.5);float a=1.-abs(2.*fbm3(w*5.)-1.),b=1.-abs(2.*fbm3(w*8.+5.)-1.);float f=pow(a,15.)*1.4+pow(b,17.)*.9;f*=smoothstep(.8,.6,r)*smoothstep(.12,.42,r);vec3 c=mix(vec3(1.,.3,.1),vec3(.35,.95,.55),smoothstep(.45,.7,n3(p*3.+7.)))*f*1.9;float s=exp(-r*r*7.5)*(.35+1.3*fbm3(p*vec3(6.,10.,6.)+uT*.06));c+=vec3(.3,.56,1.)*s*.3;return vec4(c,f*2.6+s*.25);}
#endif
void main(){vec3 rd=ray(),ro=uPos;float b=dot(ro,rd),c=dot(ro,ro)-1.,D=b*b-c;vec3 bg=textureCube(tSky,rd).rgb*.8;if(D<=0.){gl_FragColor=vec4(bg,1.);return;}D=sqrt(D);float t0=max(-b-D,0.),t1=-b+D;if(t1<=0.){gl_FragColor=vec4(bg,1.);return;}
 float dt=(t1-t0)/float(uSteps);float t=t0+dt*dith();float T=1.;vec3 C=vec3(0.);for(int i=0;i<uSteps;i++){vec4 m=med(ro+rd*t);float a=exp(-m.a*dt*2.4);C+=T*m.rgb*dt*2.1;T*=a;t+=dt;if(T<.02)break;}
 gl_FragColor=vec4(C+bg*T,1.);}`;

// ---------- 블랙홀: 빛의 휜 경로를 따라간다. 단위 1 = 슈바르츠실트 반지름 ----------
export const HOLE_BG = RAY + /* glsl */`uniform int uSteps;
vec4 disk(vec3 p,vec3 v){float r=length(p.xz);if(r<2.9||r>13.)return vec4(0.);float a=atan(p.z,p.x);float om=2.2/pow(r,1.5);float ph=a+uT*om*1.4;vec3 q=vec3(cos(ph)*r*.55,sin(ph)*r*.55,0.);float s=n3(vec3(r*3.4,3.,ph*.5+20.))*.45+n3(vec3(r*7.5,1.,2.))*.25+fbm3(vec3(q.xy*1.6,r*1.4))*.55;
 float d=smoothstep(2.9,3.5,r)*smoothstep(13.,6.5,r);float te=pow(3.2/r,.8);vec3 c=mix(vec3(1.,.22,.04),vec3(1.,.62,.26),smoothstep(.25,.55,te));c=mix(c,vec3(1.,.93,.82),smoothstep(.6,.98,te));
 vec3 vel=normalize(vec3(p.z,0.,-p.x))*sqrt(.5/max(r-1.,.6));float D=sqrt(max(1.-dot(vel,vel),.05))/(1.+dot(vel,v));float g=D*sqrt(max(1.-1./r,.02));float I=pow(g,3.2);return vec4(c*I*te*te*(.25+1.7*s*s*1.6)*5.5*d,clamp(d*(.4+s),0.,.96));}
void main(){vec3 rd=ray(),p=uPos;float b=dot(p,rd),c0=dot(p,p)-26.*26.;vec3 col=vec3(0.);float T=1.;bool cap=false;if(c0>0.){float D=b*b-c0;if(D<=0.||b>0.){gl_FragColor=vec4(textureCube(tSky,rd).rgb,1.);return;}p+=rd*(-b-sqrt(D));}
 vec3 v=rd;vec3 hv=cross(p,v);float h2=dot(hv,hv);p+=v*.05*dith();
 for(int i=0;i<uSteps;i++){float r2=dot(p,p),r=sqrt(r2);if(r<1.02){cap=true;break;}if(r>27.&&dot(p,v)>0.)break;float dt=clamp(r*.115,.035,1.6);if(abs(p.y)<.6&&r<13.5)dt=min(dt,max(.05,abs(p.y/(v.y+sign(v.y)*1e-3))+.02));vec3 a=-1.5*h2*p/(r2*r2*r);vec3 v2=v+a*dt;vec3 np=p+(v+v2)*.5*dt;
  if(p.y*np.y<0.){float k=p.y/(p.y-np.y);vec4 d=disk(mix(p,np,k),normalize(v));col+=T*d.rgb;T*=1.-d.a;if(T<.03)break;}p=np;v=v2;}
 if(!cap)col+=T*textureCube(tSky,normalize(v)).rgb;gl_FragColor=vec4(col,1.);}`;

// ---------- 은하 원반 굽기 ----------
export const GALAXY_F = /* glsl */`precision highp float;precision highp int;varying vec2 vUv;uniform vec4 uP;uniform vec3 uSeed;${HASH}
// uP: x 팔 개수, y 감김, z 막대, w 종류(0 나선, 1 타원)
void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x);vec3 s=vec3(p*3.,0.)+uSeed*37.;vec2 w=vec2(fbm(s*1.3,5),fbm(s*1.3+9.,5))-.5;
 if(uP.w>.5){float g=exp(-r*7.)*1.6+exp(-r*3.2)*.25;g*=smoothstep(1.,.7,r);gl_FragColor=vec4(vec3(1.,.82,.6)*g,clamp(g*.6,0.,1.));return;}
 vec2 q=p+w*.16;float rq=length(q),aq=atan(q.y,q.x);float ph=aq*uP.x-log(max(rq,.02))*uP.y;float arm=pow(.5+.5*cos(ph),2.2);float arm2=pow(.5+.5*cos(ph*1.+PIH),3.);float lane=pow(.5+.5*cos(ph-.95),5.);
 float n=fbm(vec3(q*14.,1.)+uSeed*9.,6),m=fbm(vec3(q*44.,3.),5);float disc=exp(-r*3.1)*smoothstep(1.,.72,r);float in1=smoothstep(.1,.24,r);
 float L=disc*(.32+2.5*arm*in1*(.35+1.2*n)+.7*arm2*in1*n);vec3 c=mix(vec3(1.,.8,.58),vec3(.5,.68,1.),smoothstep(.12,.5,r+arm*.12))*L;
 float hii=smoothstep(.67,.8,fbm(vec3(q*26.,7.),4)+arm*.13)*arm*in1*smoothstep(.95,.5,r);c+=vec3(1.,.2,.3)*hii*.75;c+=vec3(.6,.8,1.)*smoothstep(.68,.82,m+.12*arm)*arm*disc*3.;
 float dust=lane*in1*smoothstep(.35,.62,n)*smoothstep(.95,.35,r);dust=max(dust,.8*smoothstep(.56,.74,fbm(vec3(q*9.,11.),6))*in1*smoothstep(.9,.3,r));c*=1.-.85*dust;
 float bx=cos(.5)*p.x+sin(.5)*p.y,by=-sin(.5)*p.x+cos(.5)*p.y;float bar=exp(-pow(length(vec2(bx,by*2.7))/.17,2.))*uP.z;c+=vec3(1.,.74,.44)*(exp(-r*17.)*2.6+bar*1.2+exp(-r*7.)*.45);
 gl_FragColor=vec4(c,clamp(dust*.75*disc*3.+L*.2+exp(-r*12.),0.,.95));}`.replace(/PIH/g, '1.5708');
