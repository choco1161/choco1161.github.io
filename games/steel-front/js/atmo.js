// 깊이 기반 차폐 음영, 대기 산란, 낮은 안개, 빛줄기
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const COM = `varying vec2 u;uniform sampler2D tD;uniform vec2 nf;
float lin(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}`;

export class AtmoPass extends Pass {
  constructor(cam, world) {
    super(); this.cam = cam; this.world = world; this.sp = new THREE.Vector3();
    const o = { depthBuffer: false, type: THREE.UnsignedByteType }; this.half = new THREE.WebGLRenderTarget(4, 4, o);
    const nf = { value: new THREE.Vector2() }, tD = { value: null }, pr = { value: new THREE.Vector2() }, sun = { value: new THREE.Vector3() };
    // r=차폐, g=빛줄기
    this.ao = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tD, nf, pr, sun }, vertexShader: VS, fragmentShader: `${COM}uniform vec2 pr;uniform vec3 sun;
vec3 P(vec2 q){float z=lin(texture2D(tD,q).r);return vec3((q*2.-1.)*pr*z,-z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float d0=texture2D(tD,u).r,ao=1.;float n=ign(gl_FragCoord.xy);
if(d0<.999999){vec3 p=P(u);if(-p.z<170.){
vec2 e=1./vec2(textureSize(tD,0));vec3 a=P(u+vec2(e.x,0.))-p,b=p-P(u-vec2(e.x,0.)),c=P(u+vec2(0.,e.y))-p,d=p-P(u-vec2(0.,e.y));
vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));float R=clamp(-p.z*.05,.35,1.9),o=0.;
for(int i=0;i<9;i++){float f=(float(i)+.5+n*.5)/9.,g=float(i)*2.399+n*6.283;vec2 q=u+vec2(cos(g),sin(g))*f*R/(-p.z*pr);
vec3 v=P(q)-p;float l=dot(v,v);o+=max(dot(v,N)-.012*-p.z*.12-.015,0.)/(l+.03*R)*smoothstep(R*R*2.2,R*R*.3,l);}
ao=clamp(1.-o*R*.30,0.,1.);ao=mix(ao,1.,smoothstep(90.,170.,-p.z));}}
float sh=0.;if(sun.z>0.){vec2 st=(sun.xy-u)/11.;vec2 q=u+st*n;for(int i=0;i<10;i++){sh+=step(.999999,texture2D(tD,clamp(q,0.,1.)).r);q+=st;}sh=sh*.1*sun.z*exp(-dot((sun.xy-u)*vec2(1.5,1.),(sun.xy-u)*vec2(1.5,1.))*2.6);}
gl_FragColor=vec4(ao,sh,0.,1.);}` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tA: { value: this.half.texture }, tD, nf, pr, hp: { value: new THREE.Vector2() }, cw: { value: new THREE.Matrix4() }, sd: { value: new THREE.Vector3() }, glow: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, k: { value: new THREE.Vector4() } }, vertexShader: VS, fragmentShader: `${COM}uniform sampler2D tC,tA;uniform vec2 pr,hp;uniform mat4 cw;uniform vec3 sd,glow,fogC;uniform vec4 k;
void main(){vec4 c=texture2D(tC,u);float d=texture2D(tD,u).r,z=lin(d);
float w=0.,ao=0.,sh=0.;for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec2 q=u+(vec2(float(i),float(j))*2.-1.)*hp;vec2 a=texture2D(tA,q).rg;float g=1./(.02+abs(lin(texture2D(tD,q).r)-z)/z);ao+=a.r*g;sh+=a.g;w+=g;}ao/=w;sh*=.25;
vec3 v=vec3((u*2.-1.)*pr,-1.);float L=length(v);vec3 r=(cw*vec4(v/L,0.)).xyz;float s=max(dot(r,sd),0.);
if(d<.999999){float D=z*L;float lum=dot(c.rgb,vec3(.3,.6,.1));c.rgb*=mix(1.,mix(ao*ao,ao,clamp(lum*.45,0.,1.)),k.x);
float hz=1.-exp(-D*k.y);c.rgb=mix(c.rgb,c.rgb*.55+glow*.62,hz*pow(s,7.)*.75);
float a=r.y*D*.075;float m=1.-exp(-k.z*exp(-max(cw[3].y-3.,0.)*.075)*D*(abs(a)<.001?1.:(1.-exp(-a))/a));c.rgb=mix(c.rgb,fogC+glow*pow(s,5.)*.35,clamp(m,0.,.8));}
c.rgb+=glow*sh*k.w;gl_FragColor=c;}` }));
    this.needsSwap = true;
  }
  setSize(w, h) { this.half.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.mix.material.uniforms.hp.value.set(1 / w, 1 / h); }
  render(r, write, read) {
    const c = this.cam, a = this.ao.material.uniforms, m = this.mix.material.uniforms, p = this.world.preset, S = this.world.skyU;
    a.tD.value = read.depthTexture; a.nf.value.set(c.near, c.far); const pm = c.projectionMatrix.elements; a.pr.value.set(1 / pm[0], 1 / pm[5]);
    this.sp.copy(S.uSun.value).multiplyScalar(1000).add(c.position).applyMatrix4(c.matrixWorldInverse); const f = this.sp.z < 0 ? Math.min(1, -this.sp.z / 500) : 0; this.sp.applyMatrix4(c.projectionMatrix); a.sun.value.set(this.sp.x * .5 + .5, this.sp.y * .5 + .5, f);
    m.tC.value = read.texture; m.cw.value.copy(c.matrixWorld); m.sd.value.copy(S.uSun.value); m.glow.value.copy(S.glow.value); m.fogC.value.set(p.fog); m.k.value.set(1, p.haze, p.low, p.ray);
    r.setRenderTarget(this.half); this.ao.render(r); r.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(r);
  }
}
