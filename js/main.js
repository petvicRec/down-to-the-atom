import {GL,V,clamp,smooth,FULLVS,rng} from './gl.js';
import {World} from './world.js';
import {Micro} from './micro.js';
import {UI} from './ui.js';
const $=q=>document.querySelector(q),cv=$('#view');
const HOME=innerWidth<innerHeight?{cam:[-0.72, 0.95, 1.5],yaw:0.2001,pitch:-0.49}:{cam:[-0.6, 0.6, 1.28],yaw:0.285,pitch:-0.2671};
// rel = camera minus target, kept separately in double precision so 1e-15 m still means something.
const S={P:[-.1,.2,.05],rel:null,yaw:HOME.yaw,pitch:HOME.pitch,fov:.62,light:.74,hit:null,vel:[0,0,0],spin:[0,0],zoom:0,keys:new Set(),frame:0,micro:null,pan:[0,0],dive:null,focus:2.5,auto:true};
S.rel=V.sub(HOME.cam,S.P);
const MIND=2.2e-15,cam=()=>V.add(S.P,S.rel),dist=()=>V.len(S.rel);
export const basis=(y=S.yaw,p=S.pitch)=>{const cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p),f=[sy*cp,sp,-cy*cp],r=[cy,0,sy];return{f,r,u:V.cross(r,f)}};
const aim=f=>[Math.atan2(f[0],-f[2]),Math.asin(clamp(f[1],-1,1))];
const light=()=>{const k=S.light,az=-2.30+.25*(1-k),el=.62+.30*(1-k);return{k,dir:V.norm([Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)]),sun:V.mul([3.45,2.65,1.80],k),sky:V.mix([.80,.85,.93],[.56,.61,.72],k),gnd:[.16,.17,.10],soft:1-k*.85}};
let G,gl,W,M,ui,FIN,ADD,T={},size=[0,0],scale=1,dirty=true,last=0,ema=16,moving=0,need=true;
const R=rng(5),halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const FINFS=`in vec2 uv;uniform sampler2D uT;uniform float uN,uV,uSeed,uSh;uniform vec2 uPxl;out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=max(texture(uT,uv).rgb,0.);if(uSh>0.){vec2 e=1./uPxl;vec3 a=vec3(0),lo=c,hi=c;for(int i=0;i<4;i++){vec3 s=max(textureLod(uT,uv+e*vec2(i<2?i*2-1:0,i<2?0:i*2-5),0.).rgb,0.);a+=s*.25;lo=min(lo,s);hi=max(hi,s);}c=clamp(c+(c-a)*uSh,lo*.9,hi*1.08);}vec3 b=vec3(0);for(int i=0;i<12;i++){float a=float(i)*2.4,r=sqrt(float(i)+.5)*.011;b+=max(textureLod(uT,uv+vec2(cos(a)*uPxl.y/uPxl.x,sin(a))*r,0.).rgb-1.1,0.);}c+=b/12.*.35;
  vec2 q=uv-.5;c*=1.-dot(q,q)*.55*uV;c*=.98;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));{float l=dot(c,vec3(.30,.59,.11));c=mix(vec3(l),c,.90);c+=vec3(.010,.002,-.010)*(l-.35);}c+=(h(gl_FragCoord.xy+uSeed)-.5)*.018;o=vec4(c,1.);}`;
// Joins a new picture to what is already there. The world is frozen, so while the camera moves each point can be
// traced back to where it was a moment ago and keep the detail gathered so far.
const ADDFS=`in vec2 uv;uniform sampler2D uA,uM,uPrev,uG,uD;uniform float uMi,uK,uKG,uMode;uniform vec2 uQ,uRS,uJ,uT,uNF;uniform vec3 uR,uU,uF,uDC,uPR,uPU,uPF;out vec4 o;
float lin(float d){return 2.*uNF.x*uNF.y/(uNF.x+uNF.y-(2.*d-1.)*(uNF.y-uNF.x));}
vec3 tm(vec3 c){return c/(1.+dot(c,vec3(.3,.6,.1)));}vec3 im(vec3 c){return c/max(1.-dot(c,vec3(.3,.6,.1)),.02);}
vec4 cat(sampler2D t,vec2 p){vec2 s=vec2(textureSize(t,0)),q=p*s,c=floor(q-.5)+.5,f=q-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/s,b=(c+w2/w)/s,d=(c+2.)/s;
  vec4 r=textureLod(t,vec2(b.x,a.y),0.)*w.x*w0.y+textureLod(t,vec2(a.x,b.y),0.)*w0.x*w.y+textureLod(t,b,0.)*w.x*w.y+textureLod(t,vec2(d.x,b.y),0.)*w3.x*w.y+textureLod(t,vec2(b.x,d.y),0.)*w.x*w3.y;return r/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y);}
void main(){ivec2 lim=ivec2(uRS)-1;
  if(uMode<.5){vec3 a=uMi<1.?texture(uA,min(uv*uQ,uQ-.5/vec2(textureSize(uA,0)))).rgb:vec3(0),m=uMi>0.?texture(uM,uv).rgb*mix(vec3(1.),texelFetch(uG,ivec2(0),0).rgb,uKG):vec3(0);vec3 c=min(mix(a,m,uMi),vec3(24.));if(any(isnan(c)))c=vec3(0);
    float z=1.;for(int i=0;i<9;i++)z=min(z,texelFetch(uD,clamp(ivec2(uv*uRS)+ivec2(i%3-1,i/3-1),ivec2(0),lim),0).r);o=vec4(uK>=1.?c:mix(texture(uPrev,uv).rgb,c,uK),lin(z));return;}
  vec2 p=uv*uRS,q=p-uJ;ivec2 c0=ivec2(floor(q));vec3 sum=vec3(0),m1=vec3(0),m2=vec3(0);float ws=0.,wm=0.,z=1.,kk=2.2/(uQ.x*uQ.x);
  for(int i=0;i<9;i++){ivec2 k=clamp(c0+ivec2(i%3-1,i/3-1),ivec2(0),lim);vec3 c=texelFetch(uA,k,0).rgb;if(any(isnan(c)))c=vec3(0);c=tm(min(c,vec3(24.)));vec2 d=vec2(k)+.5-q;float w=exp(-dot(d,d)*kk);sum+=c*w;ws+=w;wm=max(wm,w);m1+=c;m2+=c*c;z=min(z,texelFetch(uD,k,0).r);}
  vec3 cur=sum/max(ws,1e-5);m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.));float zl=lin(z);
  vec2 n=uv*2.-1.;vec3 w=(uF+uR*n.x*uT.x+uU*n.y*uT.y)*zl+uDC;float zp=dot(w,uPF);vec2 pu=vec2(dot(w,uPR)/uT.x,dot(w,uPU)/uT.y)/zp*.5+.5;
  float k=uK*mix(.35,1.,clamp(wm*1.2,0.,1.));vec3 h=cur;
  if(zp>0.&&all(greaterThan(pu,vec2(0)))&&all(lessThan(pu,vec2(1)))){float hz=texelFetch(uPrev,ivec2(pu*vec2(textureSize(uPrev,0))),0).a;bool ok=abs(hz-zp)<.025*zp+.004;h=tm(max(cat(uPrev,pu).rgb,0.));float g=ok?3.5:1.1;h=clamp(h,m1-sg*g-.004,m1+sg*g+.004);if(!ok)k=max(k,.22);}else{k=1.;}
  o=vec4(im(mix(h,cur,k)),zl);}`;
function resize(){const dpr=Math.min(devicePixelRatio||1,2),cw=cv.clientWidth||innerWidth,ch=cv.clientHeight||innerHeight;const cap=matchMedia('(pointer:coarse)').matches?2.4e6:5.4e6;let s=Math.min(dpr,Math.sqrt(cap/(cw*ch)));const w=Math.max(2,Math.round(cw*s)),h=Math.max(2,Math.round(ch*s));
  if(w===size[0]&&h===size[1])return;size=[w,h];cv.width=w;cv.height=h;for(const k in T)T[k].del();
  const F=gl.getExtension('OES_texture_float_linear')?gl.RGBA32F:gl.RGBA16F,k=Math.min(1,Math.sqrt(2.1e6/(w*h))),a=G.target(w,h),dt=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,dt);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT32F,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,a.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,dt,0);
  const del=a.del;a.d=dt;a.del=()=>{gl.deleteTexture(dt);del()};hist=null;
  T={ms:G.msaa(w,h,4),a,b:G.target(w,h,1,F),c:G.target(w,h,1,F),m:G.target(Math.round(w*k),Math.round(h*k))};need=true}
// The world itself is drawn down to a few millimetres; only then does the close-up take over.
const WIDE=[.0115,.0050],HAND={6:[.0068,.0036],2:[.0025,.0010],4:[.0040,.0017],5:[.0040,.0017]};
export const microAmount=()=>{const[a,b]=HAND[S.hit?.mat]||WIDE;return S.micro?smooth(Math.log10(a),Math.log10(b),Math.log10(dist())):0};
const refr=()=>S.hit?.mat===6?smooth(.0075,.035,dist()):1;
// quality / rest: share of the screen's pixels drawn per axis while moving and at rest. Both adapt to the graphics card.
let quality=.6,frameGap=16,rest=1,tick=0,hist=null,h0=0;
function draw(){const[W0,H0]=size,mv=moving>0,n=S.frame,L=light(),d=dist(),C=cam(),B=basis(),mi=microAmount(),t=Math.tan(S.fov/2),as=W0/H0;
  const Q=mv?quality:rest,w=Math.round(W0*Q),h=Math.round(H0*Q),ix=mi>0?(mv?0:n):mv?tick++%64+1:n+1;
  const jx=ix?halton(ix%256+1,2)-.5:0,jy=ix?halton(ix%256+1,3)-.5:0,la=ix?halton(ix%512+1,5)*6.2831:0,lr=ix?Math.sqrt(halton(ix%512+1,7)):0;
  const soft=.018+.10*(1-L.k),jd=V.norm(V.add(L.dir,[Math.cos(la)*lr*soft,Math.sin(la*1.7)*lr*soft*.6,Math.sin(la)*lr*soft]));
  const near=clamp(d*.12,.0001,.05);
  // Can the last picture be reused? Yes, unless the view jumped or a close-up is in it.
  const moved=hist?V.len(V.sub(C,hist.C)):9,reuse=!!hist&&mi===0&&moved<.25*Math.max(.05,d)&&V.dot(B.f,hist.B.f)>.8;
  if(!n&&!mv)h0=reuse?8:0;
  if(mi<1){const fd=S.focus,ap=mv?0:Math.min(.0016,fd*.006),bx=Math.cos(la*2.3)*Math.sqrt(halton(n%512+1,11))*ap,by=Math.sin(la*2.3)*Math.sqrt(halton(n%512+1,11))*ap;
    const cl=V.add(C,V.add(V.mul(B.r,bx),V.mul(B.u,by)));if((mv?tick%4===1:!n||n%2===0)||!W.svp){const k=smooth(1.1,2.1,d),c=V.mix(S.P,[C[0]*.45,.35,C[2]*.45],S.hit||d<1.2?k:1);W.shadows(C,{c,r:Math.max(.10,Math.min(d*.95,1.1)*(1-k)+3.4*k)},L,jd)}
    W.draw(T.ms.f,w,h,cl,B,S.fov,near,{...L,dir:jd,mv,lod:clamp((mv?1.02:1.32)-.27*d,.42,1)},{x:2*jx/w,y:2*jy/h,sx:-bx/fd,sy:-by/fd},S.micro?{uRef:refr(),uTw:S.hit?smooth(.24,.09,d):0,uTm:S.micro.mat,uTc:V.sub(cl,S.P),uTt:S.micro.t,uTb:S.micro.b,uTn:S.micro.n,uTa:S.micro.ta,uTk:S.micro.tk}:{uRef:1,uTw:0});
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.a.f);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)}
  if(mi>0){M.draw(T.m,{w:T.m.w,h:T.m.h,S,d,B,fov:S.fov,light:L,jd,n,jx,jy,la,lr,moving:mv,mi,ref:refr()});if(mi<1)M.match(0,T.a.t[0],T.m.t[0],Q)}
  gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,T.c.f);gl.viewport(0,0,W0,H0);
  const temporal=reuse&&(mv||!n),P=hist||{B};
  ADD.use().set({uMi:mi,uMode:temporal?1:0,uK:temporal?(mv?.10:.12):mv||!n?1:1/(n+1+h0),uQ:[w/W0,h/H0],uRS:[w,h],uJ:[jx,jy],uR:B.r,uU:B.u,uF:B.f,uT:[t*as,t],uNF:[near,260],uDC:hist?V.sub(C,hist.C):[0,0,0],uPR:P.B.r,uPU:P.B.u,uPF:P.B.f,uKG:M.keep(0,d,(HAND[S.hit?.mat]||WIDE)[1])}).tex('uG',3,M.g[0].t[0]).tex('uA',0,T.a.t[0]).tex('uM',1,T.m.t[0]).tex('uPrev',2,T.b.t[0]).tex('uD',4,T.a.d);G.full();[T.b,T.c]=[T.c,T.b];
  hist=mi===0?{C,B}:null;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W0,H0);FIN.use().set({uV:1,uSeed:0,uPxl:[W0,H0],uSh:mi>0?0:.35}).tex('uT',0,T.b.t[0]);G.full();S.frame++}
// ---- interaction ----------------------------------------------------------
const touch=()=>{S.frame=0;need=true;S.idle=0};
const ray=(nx,ny,B=basis())=>{const t=Math.tan(S.fov/2);return V.norm(V.add(B.f,V.add(V.mul(B.r,nx*t*size[0]/size[1]),V.mul(B.u,ny*t))))};
function pickRay(c,B,d,o){const L=light();if(!W.svp)W.shadows(cam(),{c:[0,.8,0],r:3.4},L,L.dir);return W.pick(c,B,S.fov,d,size[1],L,o)}
const pick=(nx,ny)=>pickRay(cam(),basis(),ray(nx,ny),{ref:refr()});
// A second look from very near fixes the point to a hair's breadth, and tells which way strands and petals run.
function sharpen(h,from,B){const u=V.norm(V.sub(from,h.p)),plant=h.mat>3&&h.mat<6;let q=h,mat=h.mat;
  if(mat===6){const E=W.she.h.eyes,e=E[V.len(V.sub(h.p,E[0].c))<V.len(V.sub(h.p,E[1].c))?0:1],v=V.sub(h.p,e.c),x=V.dot(v,e.X),y=V.dot(v,e.Y),r=Math.hypot(x,y),lo=.00205;if(h.q[3]>.5&&r<lo){const k=r>1e-6?lo/r:0;h.p=V.add(e.c,V.add(V.mul(e.Z,V.dot(e.Z,v)<.0135?.0146:V.dot(e.Z,v)),V.add(V.mul(e.X,k?x*k:lo),V.mul(e.Y,y*k))))}}
  for(const s of[.03,.012]){const c=V.add(q.p,V.mul(u,s)),r=pickRay(c,B,V.mul(u,-1),{near:.0006,ref:0,want:mat,only:plant?'plants':'she'})||(plant?pickRay(c,B,V.mul(u,-1),{near:.0006,want:mat,only:'she'}):null);if(!r||r.mat!==mat||V.len(V.sub(r.p,q.p))>.02)break;q=r}return q}
function lock(h){const C=cam();S.P=h.p;S.rel=V.sub(C,h.p);S.hit=h;S.pan=[0,0];S.micro=M.frame(h,W.she.h.eyes);S.focus=Math.max(.0001,-V.dot(S.rel,basis().f));M.prepare(S.micro.mat)}
function target(nx,ny){const h=pick(nx,ny);if(!h)return false;lock(sharpen(h,cam(),basis()));return true}
function focusCenter(){const h=pick(0,0);let f=h?clamp(h.d,.05,60):12;const C=cam(),B=basis(),v=V.sub(W.she.h.toW([0,1.54,.10]),C),z=V.dot(v,B.f),t=Math.tan(S.fov/2);if(z>.3&&z<8&&f>z&&Math.abs(V.dot(v,B.u))<z*t*1.1&&Math.abs(V.dot(v,B.r))<z*t*size[0]/size[1]*.95)f=z;if(Math.abs(f-S.focus)/f>.01){S.focus=f}}
let ptr=[0,0],lastPick=0,drag=null,pinch=0;
const ndc=e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2]};
function zoomBy(z,at){S.fly=S.glide=null;if(z<0&&dist()>1.4&&!S.hit){S.vel=V.add(S.vel,V.mul(basis().f,z*9));return}if(dist()>.07&&z>0){const now=performance.now();if(!S.hit||now-lastPick>220||S.stale){if(!target(...at)){S.hit=null;const B=basis(),t=Math.tan(S.fov/2),d=V.norm(V.add(B.f,V.add(V.mul(B.r,at[0]*t*size[0]/size[1]),V.mul(B.u,at[1]*t))));S.vel=V.add(S.vel,V.mul(d,z*9));return}S.stale=false}lastPick=now}S.zoom+=z}
export function flyTo(o){S.dive=S.glide=null;S.zoom=0;S.fly={t:0,from:{c:cam(),y:S.yaw,p:S.pitch},...o}}
function start(){
  cv.addEventListener('wheel',e=>{e.preventDefault();S.dive=null;S.fly=S.glide=null;ptr=ndc(e);const k=e.deltaMode?16:1;zoomBy(clamp(-e.deltaY*k*(e.ctrlKey?.012:.0032),-.6,.6),ptr);ui.used()},{passive:false});
  const pts=new Map();
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,e);drag={x:e.clientX,y:e.clientY,b:e.button||(e.shiftKey?2:0),m:0};S.fly=S.glide=null;S.spin=[0,0];cv.focus()});
  cv.addEventListener('pointermove',e=>{ptr=ndc(e);S.stale=true;if(!pts.has(e.pointerId))return;pts.set(e.pointerId,e);
    if(pts.size===2){const[a,b]=[...pts.values()],q=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(pinch){const mid=ndc({clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});zoomBy(Math.log(q/pinch)*1.6,mid)}pinch=q;drag=null;return}
    if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.m+=Math.abs(dx)+Math.abs(dy);if(drag.m<4)return;turn(dx,dy,drag.b);S.spin=[dx,dy];S.dragT=performance.now();ui.used()});
  const up=e=>{if(e.type==='pointerup'&&drag&&drag.m<4&&!drag.b&&pts.size<2){ptr=ndc(e);S.stale=true;S.dive=null;zoomBy(1.15,ptr);ui.used()}pts.delete(e.pointerId);pinch=0;if(performance.now()-(S.dragT||0)>60)S.spin=[0,0];drag=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('dblclick',e=>{ptr=ndc(e);dive(ptr)});cv.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{if(e.target.matches?.('input,button')&&(e.code==='Space'||e.code.startsWith('Arrow')))return;if(e.metaKey||e.ctrlKey)return;S.keys.add(e.code);if(e.code==='Escape')home();if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()});
  addEventListener('keyup',e=>S.keys.delete(e.code));addEventListener('blur',()=>S.keys.clear());addEventListener('resize',()=>{resize();touch()});
}
export function dive(at){if(dist()>.07&&!target(...at))return;S.zoom=0;S.dive={to:MIND};ui.used()}
// One unbroken move from wherever you stand: turn to face the spot while approaching it, and keep going.
const OFF={eye:.40,hair:.45},MAT={skin:1,hair:2,shirt:3,petal:4,leaf:5,eye:6};
export function spot(k){S.zoom=0;S.fly=S.glide=null;if(dist()<.3){S.dive={to:.75,then:()=>spot(k)};return}
  const{p:P,n}=W.spots[k],c=V.add(P,V.mul(k==='eye'||k==='leaf'?n:V.norm(V.add(V.mul(n,.9),V.norm(V.sub(HOME.cam,P)))),OFF[k]||.55)),f=V.norm(V.sub(P,c));
  const[y,p]=aim(f),B=basis(y,p);let h=pickRay(c,B,f,{want:MAT[k],ref:k==='eye'?0:1});if(!h)return;h=sharpen(h,c,B);lock(h);
  const uo=V.norm(V.sub(c,h.p)),u0=V.norm(S.rel),a=Math.acos(clamp(V.dot(uo,u0),-1,1)),keep=k==='petal'||k==='leaf'||k==='eye'?0:Math.min(a,.30);let u1=uo;if(a>1e-3)u1=V.norm(V.add(V.mul(uo,Math.sin(a-keep)),V.mul(u0,Math.sin(keep))));if(V.dot(u1,h.n)<.5&&V.dot(uo,h.n)>V.dot(u1,h.n))u1=uo;
  const[y0,p0]=aim(V.mul(u0,-1));let dy=S.yaw-y0;dy-=Math.round(dy/6.28318)*6.28318;const ang=Math.acos(clamp(V.dot(u0,u1),-1,1));S.glide={t:0,T:1.9+ang*.9,u0,u1,ang,off:[dy,S.pitch-p0],wait:ang>.9};S.dive={to:MIND};touch()}
export function home(){S.dive=null;if(dist()<.3){S.dive={to:.5,then:()=>flyTo({c:HOME.cam,y:HOME.yaw,p:HOME.pitch,d:2.2})}}else flyTo({c:HOME.cam,y:HOME.yaw,p:HOME.pitch,d:2.4})}
export function goScale(d){if(!S.hit)target(0,0);S.zoom=0;S.dive={to:d}}
// Swing camera and gaze together around the point: it keeps its place on the screen.
function swing(dy,dp){const c=Math.cos(dy),s=Math.sin(dy),a=S.rel;S.rel=[a[0]*c-a[2]*s,a[1],a[2]*c+a[0]*s];S.yaw+=dy;const p=clamp(S.pitch+dp,-1.5,1.5);dp=p-S.pitch;const B=basis(),x=V.dot(S.rel,B.r),y=V.dot(S.rel,B.f),z=V.dot(S.rel,B.u);S.pitch=p;const N=basis();S.rel=V.add(V.mul(N.r,x),V.add(V.mul(N.f,y),V.mul(N.u,z)))}
const facing=()=>S.hit?V.dot(V.norm(S.rel),S.hit.n):1;
function turn(dx,dy,b){const k=S.fov/cv.clientHeight,near=1-smooth(.12,.5,dist());
  if(b===2){if(microAmount()>.5){S.pan[0]=clamp(S.pan[0]-dx*k,-.8,.8);S.pan[1]=clamp(S.pan[1]+dy*k,-.8,.8)}else{const B=basis();move(V.add(V.mul(B.r,-dx*k*2),V.mul(B.u,dy*k*2)))}touch();return}
  if(dist()>.3){S.yaw-=dx*k*1.15;S.pitch=clamp(S.pitch-dy*k*1.15,-1.5,1.5)}
  else{const a=dx*.0062,e=-dy*.0062,s=[S.rel,S.yaw,S.pitch],c=facing(),bad=()=>dist()>1.2e-6&&facing()<.14&&facing()<c,undo=()=>{[S.rel,S.yaw,S.pitch]=s};swing(a,e);if(bad()){undo();swing(a,0);if(bad()){undo();swing(0,e);if(bad())undo()}}}touch()}
function move(v){const C=V.add(cam(),v);C[1]=clamp(C[1],.12,14);const r=Math.hypot(C[0],C[2]);if(r>38){C[0]*=38/r;C[2]*=38/r}const f=basis().f;const dd=Math.max(.8,Math.min(dist(),3));S.P=V.add(C,V.mul(f,dd));S.rel=V.sub(C,S.P);S.hit=null;S.stale=true;touch()}
function setDist(nd){const d=dist();nd=clamp(nd,MIND,45);S.rel=V.mul(S.rel,nd/d);if(nd<d){const k=Math.min(1,Math.log(d/nd)*.9);S.pan[0]*=1-k*.5;S.pan[1]*=1-k*.5}
  // Zooming is a straight line. Only a surface seen almost edge-on is eased towards the viewer, very gradually.
  if(S.hit&&!S.glide&&nd<d&&nd<.35&&nd>.0008){const c=facing(),want=.52;if(c<want){const e=.002,s=[S.rel,S.yaw,S.pitch],g=[[e,0],[0,e]].map(([a,b])=>{swing(a,b);const r=(facing()-c)/e;[S.rel,S.yaw,S.pitch]=s;return r}),l=Math.hypot(...g);if(l>.05){const k=Math.min(.03,(Math.acos(Math.max(-1,c))-Math.acos(want))*clamp(Math.log(d/nd)*.55));swing(g[0]/l*k,g[1]/l*k)}}}
  S.focus=Math.max(nd*.3,-V.dot(S.rel,basis().f));touch()}
function step(dt){const d=dist();
  if(S.fly){const f=S.fly;f.t=Math.min(1,f.t+dt/2.4);const e=f.t*f.t*(3-2*f.t);const C=V.mix(f.from.c,f.c,e);let dy=f.y-f.from.y;dy-=Math.round(dy/6.28318)*6.28318;S.yaw=f.from.y+dy*e;S.pitch=f.from.p+(f.p-f.from.p)*e;const F=basis().f;S.P=V.add(C,V.mul(F,f.d||2));S.rel=V.sub(C,S.P);S.focus=f.d||2;S.hit=null;S.stale=true;if(f.t>=1){S.fly=S.glide=null;f.then&&f.then()}touch()}
  if(S.dive){const g=Math.log(S.dive.to/d);let w=clamp(g*1.4,-2.3,S.dive.then?5.5:2.4);if(S.glide)w*=S.glide.wait?smooth(.55,.95,S.glide.t):smooth(0,.35,S.glide.t);S.dv=(S.dv||0)+(w-(S.dv||0))*(1-Math.exp(-dt*3.2));if(Math.abs(g)<.012){const t=S.dive.then;S.dive=null;S.dv=0;t&&t()}else setDist(d*Math.exp(S.dv*dt))}else S.dv=0;
  if(S.glide){const f=S.glide;f.t=Math.min(1,f.t+dt/f.T);const e=f.t*f.t*f.t*(f.t*(6*f.t-15)+10),d=dist(),r=e*f.ang;let u=f.ang<1e-4?f.u1:V.norm(V.add(V.mul(f.u0,Math.sin(f.ang-r)),V.mul(f.u1,Math.sin(r))));S.rel=V.mul(u,d);const[y,p]=aim(V.mul(u,-1));S.yaw=y+f.off[0]*(1-e);S.pitch=clamp(p+f.off[1]*(1-e),-1.5,1.5);S.focus=Math.max(d*.3,-V.dot(S.rel,basis().f));touch();if(f.t>=1)S.glide=null}
  if(Math.abs(S.zoom)>1e-4){const z=S.zoom*(1-Math.exp(-dt*9));S.zoom-=z;setDist(d*Math.exp(-z))}else S.zoom=0;
  const K=S.keys,a=[(K.has('KeyD')||K.has('ArrowRight'))-(K.has('KeyA')||K.has('ArrowLeft')),(K.has('KeyE')||K.has('Space'))-(K.has('KeyQ')||K.has('KeyC')),(K.has('KeyW')||K.has('ArrowUp'))-(K.has('KeyS')||K.has('ArrowDown'))];
  if(a.some(x=>x)){S.fly=S.glide=null;ui.used();if(dist()<.3){S.dive=null;if(a[2])S.zoom+=a[2]*dt*2.6;if(a[0]||a[1])turn(-a[0]*dt*260,a[1]*dt*260,0)}else S.dive=null}
  const B=basis(),sp=(K.has('ShiftLeft')||K.has('ShiftRight')?5.5:1.9)*clamp(dist()>.3?1:0,0,1),want=V.add(V.add(V.mul(B.r,a[0]*sp),V.mul([0,1,0],a[1]*sp)),V.mul(B.f,a[2]*sp));
  S.vel=V.mix(S.vel,want,1-Math.exp(-dt*7));if(V.len(S.vel)>.004)move(V.mul(S.vel,dt));else S.vel=[0,0,0];
  if(!drag&&(Math.abs(S.spin[0])+Math.abs(S.spin[1])>.3)){S.spin=S.spin.map(x=>x*Math.exp(-dt*7));turn(S.spin[0],S.spin[1],0)}}
// Measures what a moving frame really costs on this graphics card and trades sharpness for smoothness.
let tq=null,qs=null,slow=0;
const adapt=(ms,mv)=>{if(mv){if(frameGap>200)return;ms=Math.min(ms,frameGap);ema+=(ms-ema)*.2;if(ema>19)quality=Math.max(.5,quality-.02);else if(ema<14)quality=Math.min(1,quality+.01)}else if(frameGap<400&&Math.min(ms,frameGap)>110){if(++slow>3){rest=Math.max(.65,rest-.1);slow=0}}else slow=0};
function timed(f){if(!tq||qs){f();return poll()}qs={q:gl.createQuery(),mv:moving>0};gl.beginQuery(tq.TIME_ELAPSED_EXT,qs.q);f();gl.endQuery(tq.TIME_ELAPSED_EXT)}
function poll(){if(!qs||!gl.getQueryParameter(qs.q,gl.QUERY_RESULT_AVAILABLE))return;const ms=gl.getQueryParameter(qs.q,gl.QUERY_RESULT)/1e6;if(!gl.getParameter(tq.GPU_DISJOINT_EXT)&&ms>0)adapt(ms,qs.mv);gl.deleteQuery(qs.q);qs=null}
function loop(t){requestAnimationFrame(loop);const gap=t-last,dt=Math.min(.05,gap/1000||.016);last=t;frameGap=gap;const was=moving;step(dt);if(need){need=false;moving=6}else if(moving>0)moving--;
  if(moving===0&&was===1){if(dist()>.3)focusCenter();S.frame=0}
  if(!tq&&S.frame&&gap<200)adapt(gap>21?gap:gap>18?11:9,moving>0);
  if(S.frame<220){timed(draw)}ui.update(S,dist(),M)}
(async()=>{try{
  G=new GL(cv);gl=G.gl;tq=gl.getExtension('EXT_disjoint_timer_query_webgl2');ui=new UI({S,dive,home,goScale,flyTo,touch,target,dist,spot});
  ADD=G.prog(FULLVS,ADDFS,'add');
  FIN=G.prog(FULLVS,FINFS,'final');W=new World();M=new Micro(G);ui.progress(.15);await W.load(G,p=>ui.progress(.15+p*.8));resize();start();S.focus=2.5;draw();
  window.dz={spot,get quality(){return quality},set quality(v){quality=v},get gpu(){return ema},get rest(){return rest},set rest(v){rest=v},get moving(){return moving},set moving(v){moving=v},S,W,M,G,draw,dist,setDist,target,pick,touch,step,resize,basis,cam,frames(n){for(let i=0;i<n;i++)draw();gl.finish();return S.frame}};if(location.search==='?debug')await import('./debug.js');ui.ready();last=performance.now();requestAnimationFrame(loop)}catch(e){console.error(e);ui?ui.fail(e.message):document.body.append(e.message)}})();
