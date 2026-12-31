// 화면 깊이로 구석의 그늘을 만든다: 건물과 땅이 만나는 곳, 차 밑, 나무 아래
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class ScenePass extends Pass {
  constructor(scene, cam, n) { super(); this.scene = scene; this.cam = cam; this.needsSwap = true; this.rt = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, depthBuffer: false }); const U = this.U = { tC: { value: null }, tD: { value: null }, tA: { value: this.rt.texture }, uI: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uR: { value: new THREE.Vector2() }, uK: { value: 1 }, uSat: { value: 1 } };
    this.a = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D tD;uniform mat4 uI,uP;uniform vec2 uR;
vec3 V(vec2 q){float d=texture2D(tD,q).r;vec4 p=uI*vec4(vec3(q,d)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=V(u);if(-p.z>420.){gl_FragColor=vec4(1.);return;}vec2 e=1./uR;vec3 a=V(u+vec2(e.x,0.))-p,b=p-V(u-vec2(e.x,0.)),c=V(u+vec2(0.,e.y))-p,d=p-V(u-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
vec2 f=mod(floor(gl_FragCoord.xy),4.);float j=fract((f.x+f.y*4.)*.618034+.1),o=0.;float R=1.1-p.z*.022;
for(int i=0;i<${n};i++){float t=(float(i)+j)/${n}.;float g=float(i)*2.399963+j*6.2832;float r=sqrt(t);vec3 s=vec3(cos(g)*r,sin(g)*r,1.-t*.75);vec3 q=normalize(abs(n.z)<.9?cross(n,vec3(0.,0.,1.)):cross(n,vec3(1.,0.,0.))),w=cross(n,q);vec3 h=p+n*(.03-p.z*.003)+(q*s.x+w*s.y+n*s.z*.7)*R*(.15+.85*t);vec4 k=uP*vec4(h,1.);vec2 z=k.xy/k.w*.5+.5;float y=V(z).z;float x=y-h.z;o+=smoothstep(.02-p.z*.002,.05-p.z*.006,x)*smoothstep(R*1.6,R*.35,x);}
gl_FragColor=vec4(mix(1.-o/${n}.,1.,smoothstep(200.,420.,-p.z)));}` }));
    this.b = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D tC,tA,tD;uniform vec2 uR;uniform float uK,uSat;uniform mat4 uI;float Z(vec2 q){float d=texture2D(tD,q).r;vec4 p=uI*vec4(vec3(q,d)*2.-1.,1.);return p.z/p.w;}
void main(){vec3 c=texture2D(tC,u).rgb;float z=Z(u),a=0.,w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 q=u+(vec2(float(i),float(j))-1.5)/uR;float k=1./(1.+abs(Z(q)-z)*1.6/(1.-z*.09));a+=texture2D(tA,q).r*k;w+=k;}a/=w;float l=dot(c,vec3(.3,.6,.1));a=mix(1.,a*a*.7+a*.3,uK*(1.-smoothstep(.9,2.2,l)));c*=a;vec2 v=u-.5;c*=1.-dot(v,v)*.42;c=max(mix(vec3(dot(c,vec3(.3,.6,.1))),c,uSat),0.);gl_FragColor=vec4(c,1.);}` })); }
  setSize(w, h) { this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.U.uR.value.set(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  render(ren, wr, rd) { const U = this.U; ren.setRenderTarget(rd); ren.clear(); ren.render(this.scene, this.cam); U.tC.value = rd.texture; U.tD.value = rd.depthTexture; U.uI.value.copy(this.cam.projectionMatrixInverse); U.uP.value.copy(this.cam.projectionMatrix); ren.setRenderTarget(this.rt); this.a.render(ren); ren.setRenderTarget(wr); this.b.render(ren); }
}
