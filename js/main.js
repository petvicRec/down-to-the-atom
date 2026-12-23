import {GL,V,clamp,smooth,FULLVS,rng} from './gl.js';
import {World} from './world.js';
import {Micro} from './micro.js';
import {UI} from './ui.js';
const $=q=>document.querySelector(q),cv=$('#view');
const HOME=innerWidth<innerHeight?{cam:[.40,1.42,2.75],yaw:-.15,pitch:-.10}:{cam:[.40,1.46,2.12],yaw:-.115,pitch:-.085};
// rel = camera minus target, kept separately in double precision so 1e-15 m still means something.
const S={P:[.03,1.38,.05],rel:null,yaw:HOME.yaw,pitch:HOME.pitch,fov:.62,light:.74,hit:null,vel:[0,0,0],spin:[0,0],zoom:0,keys:new Set(),frame:0,micro:null,pan:[0,0],dive:null,focus:2.5,auto:true};
S.rel=V.sub(HOME.cam,S.P);
const MIND=2.2e-15,cam=()=>V.add(S.P,S.rel),dist=()=>V.len(S.rel);
export const basis=(y=S.yaw,p=S.pitch)=>{const cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p),f=[sy*cp,sp,-cy*cp],r=[cy,0,sy];return{f,r,u:V.cross(r,f)}};
const aim=f=>[Math.atan2(f[0],-f[2]),Math.asin(clamp(f[1],-1,1))];
const light=()=>{const k=S.light,az=.95-.35*(1-k),el=.34+.34*(1-k);return{k,dir:V.norm([Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)]),sun:V.mul([2.75,2.02,1.28],k),sky:V.mix([.82,.86,.94],[.40,.48,.66],k),gnd:[.16,.17,.10],soft:1-k*.85}};
let G,gl,W,M,ui,FIN,ADD,T={},size=[0,0],scale=1,dirty=true,last=0,ema=16,moving=0,need=true;
const R=rng(5),halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const FINFS=`in vec2 uv;uniform sampler2D uT;uniform float uN,uV,uSeed;uniform vec2 uPxl;out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=max(texture(uT,uv).rgb,0.);vec3 b=vec3(0);for(int i=0;i<12;i++){float a=float(i)*2.4,r=sqrt(float(i)+.5)*.011;b+=max(textureLod(uT,uv+vec2(cos(a)*uPxl.y/uPxl.x,sin(a))*r,0.).rgb-1.1,0.);}c+=b/12.*.35;
  vec2 q=uv-.5;c*=1.-dot(q,q)*.55*uV;c*=.98;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+uSeed)-.5)*.018;o=vec4(c,1.);}`;
function resize(){const dpr=Math.min(devicePixelRatio||1,2),cw=cv.clientWidth||innerWidth,ch=cv.clientHeight||innerHeight;let s=Math.min(dpr,Math.sqrt(2.1e6/(cw*ch)));const w=Math.max(2,Math.round(cw*s)),h=Math.max(2,Math.round(ch*s));
  if(w===size[0]&&h===size[1])return;size=[w,h];cv.width=w;cv.height=h;for(const k in T)T[k].del();
  T={ms:G.msaa(w,h,4),a:G.target(w,h),b:G.target(w,h,1,gl.RGBA32F),c:G.target(w,h,1,gl.RGBA32F),m:G.target(w,h)};need=true}
export const microAmount=()=>smooth(Math.log10(.065),Math.log10(.022),Math.log10(dist()));
function draw(sub){const[w,h]=size,n=S.frame,L=light(),d=dist(),C=cam(),B=basis(),mi=microAmount();
  const jx=n?halton(n%256+1,2)-.5:0,jy=n?halton(n%256+1,3)-.5:0;const la=n?halton(n%512+1,5)*6.2831:0,lr=n?Math.sqrt(halton(n%512+1,7)):0;
  const soft=.018+.10*(1-L.k),jd=V.norm(V.add(L.dir,[Math.cos(la)*lr*soft,Math.sin(la*1.7)*lr*soft*.6,Math.sin(la)*lr*soft]));
  let src=null;
  if(mi<1){const near=clamp(d*.12,.003,.05),fd=S.focus,ap=Math.min(.011,fd*.012)*(n?1:0),bx=Math.cos(la*2.3)*Math.sqrt(halton(n%512+1,11))*ap,by=Math.sin(la*2.3)*Math.sqrt(halton(n%512+1,11))*ap;
    const cl=V.add(C,V.add(V.mul(B.r,bx),V.mul(B.u,by)));if(!n||n%2===0||!W.svp){const c=d<1.2?[S.P[0],S.P[1],S.P[2]]:[C[0]*.45,.75,C[2]*.45+.2];W.shadows(C,{c,r:d<1.2?1.1:3.4},L,jd)}
    W.draw(T.ms.f,w,h,cl,B,S.fov,near,{...L,dir:jd},{x:2*jx/w,y:2*jy/h,sx:-bx/fd,sy:-by/fd});
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.a.f);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);src=T.a.t[0]}
  if(mi>0){M.draw(T.m,{w,h,S,d,B,fov:S.fov,light:L,jd,n,jx,jy,la,lr,moving:moving>0,mi});}
  gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,T.c.f);gl.viewport(0,0,w,h);
  ADD.use().set({uMi:mi,uK:1/(n+1)}).tex('uA',0,T.a.t[0]).tex('uM',1,T.m.t[0]).tex('uPrev',2,T.b.t[0]);G.full();[T.b,T.c]=[T.c,T.b];
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);FIN.use().set({uV:1,uSeed:0,uPxl:[w,h]}).tex('uT',0,T.b.t[0]);G.full();S.frame++}
// ---- interaction ----------------------------------------------------------
const touch=()=>{S.frame=0;need=true;S.idle=0};
function pick(nx,ny){const L=light();if(!W.svp)W.shadows(cam(),{c:[0,.8,0],r:3.4},L,L.dir);return W.pick(cam(),basis(),S.fov,size[0]/size[1],nx,ny,size[1],L)}
function target(nx,ny){const h=pick(nx,ny);if(!h)return false;const C=cam();S.P=h.p;S.rel=V.sub(C,h.p);S.hit=h;S.focus=dist();S.pan=[0,0];S.micro=M.frame(h,S.rel);M.prepare(S.micro.mat);return true}
function focusCenter(){const h=pick(0,0);let f=h?clamp(h.d,.05,60):12;const C=cam(),B=basis(),v=V.sub([.02,1.45,.03],C),z=V.dot(v,B.f),t=Math.tan(S.fov/2);if(z>.3&&z<8&&f>z&&Math.abs(V.dot(v,B.u))<z*t*1.1&&Math.abs(V.dot(v,B.r))<z*t*size[0]/size[1]*.95)f=z;if(Math.abs(f-S.focus)/f>.01){S.focus=f}}
let ptr=[0,0],lastPick=0,drag=null,pinch=0;
const ndc=e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2]};
function zoomBy(z,at){S.fly=null;if(z<0&&dist()>1.4&&!S.hit){S.vel=V.add(S.vel,V.mul(basis().f,z*9));return}if(dist()>.07&&z>0){const now=performance.now();if(!S.hit||now-lastPick>220||S.stale){if(!target(...at)){S.hit=null;const B=basis(),t=Math.tan(S.fov/2),d=V.norm(V.add(B.f,V.add(V.mul(B.r,at[0]*t*size[0]/size[1]),V.mul(B.u,at[1]*t))));S.vel=V.add(S.vel,V.mul(d,z*9));return}S.stale=false}lastPick=now}S.zoom+=z}
export function flyTo(o){S.dive=null;S.zoom=0;S.fly={t:0,from:{c:cam(),y:S.yaw,p:S.pitch},...o}}
function start(){
  cv.addEventListener('wheel',e=>{e.preventDefault();S.dive=null;S.fly=null;ptr=ndc(e);const k=e.deltaMode?16:1;zoomBy(clamp(-e.deltaY*k*(e.ctrlKey?.012:.0032),-.6,.6),ptr);ui.used()},{passive:false});
  const pts=new Map();
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,e);drag={x:e.clientX,y:e.clientY,b:e.button||(e.shiftKey?2:0),m:0};S.fly=null;S.spin=[0,0];cv.focus()});
  cv.addEventListener('pointermove',e=>{ptr=ndc(e);S.stale=true;if(!pts.has(e.pointerId))return;pts.set(e.pointerId,e);
    if(pts.size===2){const[a,b]=[...pts.values()],q=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(pinch){const mid=ndc({clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});zoomBy(Math.log(q/pinch)*1.6,mid)}pinch=q;drag=null;return}
    if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.m+=Math.abs(dx)+Math.abs(dy);if(drag.m<4)return;turn(dx,dy,drag.b);S.spin=[dx,dy];S.dragT=performance.now();ui.used()});
  const up=e=>{if(e.type==='pointerup'&&drag&&drag.m<4&&!drag.b&&pts.size<2){ptr=ndc(e);S.stale=true;S.dive=null;zoomBy(1.15,ptr);ui.used()}pts.delete(e.pointerId);pinch=0;if(performance.now()-(S.dragT||0)>60)S.spin=[0,0];drag=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('dblclick',e=>{ptr=ndc(e);dive(ptr)});cv.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{if(e.target.matches?.('input,button')&&(e.code==='Space'||e.code.startsWith('Arrow')))return;if(e.metaKey||e.ctrlKey)return;S.keys.add(e.code);if(e.code==='Escape')home();if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()});
  addEventListener('keyup',e=>S.keys.delete(e.code));addEventListener('blur',()=>S.keys.clear());addEventListener('resize',()=>{resize();touch()});
}
export function dive(at){if(dist()>.07&&!target(...at))return;S.zoom=0;S.dive={to:MIND};ui.used()}
export function home(){S.dive=null;if(dist()<.3){S.dive={to:.5,then:()=>flyTo({c:HOME.cam,y:HOME.yaw,p:HOME.pitch,d:2.2})}}else flyTo({c:HOME.cam,y:HOME.yaw,p:HOME.pitch,d:2.4})}
export function goScale(d){if(!S.hit)target(0,0);S.zoom=0;S.dive={to:d}}
function turn(dx,dy,b){const k=S.fov/cv.clientHeight,near=1-smooth(.12,.5,dist());
  if(b===2){if(microAmount()>.5){S.pan[0]=clamp(S.pan[0]-dx*k,-.8,.8);S.pan[1]=clamp(S.pan[1]+dy*k,-.8,.8)}else{const B=basis();move(V.add(V.mul(B.r,-dx*k*2),V.mul(B.u,dy*k*2)))}touch();return}
  if(dist()>.3){S.yaw-=dx*k*1.15;S.pitch=clamp(S.pitch-dy*k*1.15,-1.5,1.5)}
  else{const a=-dx*.0062,e=dy*.0062;const d=dist();let r=V.mul(S.rel,1/d);let[y,p]=aim(V.mul(r,-1));const[y0,p0]=[y,p];y-=a;p=clamp(p-e,-1.5,1.5);let nr=V.mul(basis(y,p).f,-1);
    if(S.hit&&d>1.2e-6&&V.dot(nr,S.hit.n)<.12){nr=V.mul(basis(y,p0).f,-1);p=p0;if(V.dot(nr,S.hit.n)<.12)return}S.yaw+=y-y0;S.pitch=clamp(S.pitch+p-p0,-1.5,1.5);S.rel=V.mul(nr,d)}touch()}
function move(v){const C=V.add(cam(),v);C[1]=clamp(C[1],.12,14);const r=Math.hypot(C[0],C[2]);if(r>38){C[0]*=38/r;C[2]*=38/r}const f=basis().f;const dd=Math.max(.8,Math.min(dist(),3));S.P=V.add(C,V.mul(f,dd));S.rel=V.sub(C,S.P);S.hit=null;S.stale=true;touch()}
function setDist(nd){const d=dist();nd=clamp(nd,MIND,45);S.rel=V.mul(S.rel,nd/d);if(nd<d){const k=Math.min(1,Math.log(d/nd)*.9);S.pan[0]*=1-k*.5;S.pan[1]*=1-k*.5}
  if(nd<.9){const[y,p]=aim(V.mul(S.rel,-1/nd)),k=nd<.02?1:clamp(Math.abs(Math.log(d/nd))*1.5*(1-smooth(.02,.9,nd)));let dy=y-S.yaw;dy-=Math.round(dy/6.28318)*6.28318;S.yaw+=dy*k;S.pitch+=(p-S.pitch)*k}
  if(S.hit&&nd<.25&&nd>1e-6){let r=V.mul(S.rel,1/nd);const c=V.dot(r,S.hit.n),want=.74;if(c<want&&nd<d){const k=clamp(Math.log(d/nd)*.7);r=V.norm(V.add(r,V.mul(S.hit.n,(want-c)*k)));S.rel=V.mul(r,nd)}}
  S.focus=nd;touch()}
function step(dt){const d=dist();
  if(S.fly){const f=S.fly;f.t=Math.min(1,f.t+dt/2.4);const e=f.t*f.t*(3-2*f.t);const C=V.mix(f.from.c,f.c,e);let dy=f.y-f.from.y;dy-=Math.round(dy/6.28318)*6.28318;S.yaw=f.from.y+dy*e;S.pitch=f.from.p+(f.p-f.from.p)*e;const F=basis().f;S.P=V.add(C,V.mul(F,f.d||2));S.rel=V.sub(C,S.P);S.focus=f.d||2;S.hit=null;S.stale=true;if(f.t>=1){S.fly=null;f.then&&f.then()}touch()}
  if(S.dive){const g=Math.log(S.dive.to/d),v=clamp(g*1.6,-1.6,2.6)*dt;if(Math.abs(g)<.01){const t=S.dive.then;S.dive=null;t&&t()}else setDist(d*Math.exp(v))}
  if(Math.abs(S.zoom)>1e-4){const z=S.zoom*(1-Math.exp(-dt*9));S.zoom-=z;setDist(d*Math.exp(-z))}else S.zoom=0;
  const K=S.keys,a=[(K.has('KeyD')||K.has('ArrowRight'))-(K.has('KeyA')||K.has('ArrowLeft')),(K.has('KeyE')||K.has('Space'))-(K.has('KeyQ')||K.has('KeyC')),(K.has('KeyW')||K.has('ArrowUp'))-(K.has('KeyS')||K.has('ArrowDown'))];
  if(a.some(x=>x)){S.fly=null;ui.used();if(dist()<.3){S.dive=null;if(a[2])S.zoom+=a[2]*dt*2.6;if(a[0]||a[1])turn(-a[0]*dt*260,a[1]*dt*260,0)}else S.dive=null}
  const B=basis(),sp=(K.has('ShiftLeft')||K.has('ShiftRight')?5.5:1.9)*clamp(dist()>.3?1:0,0,1),want=V.add(V.add(V.mul(B.r,a[0]*sp),V.mul([0,1,0],a[1]*sp)),V.mul(B.f,a[2]*sp));
  S.vel=V.mix(S.vel,want,1-Math.exp(-dt*7));if(V.len(S.vel)>.004)move(V.mul(S.vel,dt));else S.vel=[0,0,0];
  if(!drag&&(Math.abs(S.spin[0])+Math.abs(S.spin[1])>.3)){S.spin=S.spin.map(x=>x*Math.exp(-dt*7));turn(S.spin[0],S.spin[1],0)}}
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000||.016);last=t;const f0=S.frame;step(dt);if(need){need=false;moving=6}else if(moving>0)moving--;
  if(moving===1&&dist()>.3){focusCenter();S.frame=0}
  if(S.frame<220){const N=!moving&&S.frame>2&&microAmount()<.5?1:1;for(let i=0;i<N;i++)draw()}ui.update(S,dist(),M)}
(async()=>{try{
  G=new GL(cv);gl=G.gl;ui=new UI({S,dive,home,goScale,flyTo,touch,target,dist});
  ADD=G.prog(FULLVS,`in vec2 uv;uniform sampler2D uA,uM,uPrev;uniform float uMi,uK;out vec4 o;void main(){vec3 a=uMi<1.?texture(uA,uv).rgb:vec3(0),m=uMi>0.?texture(uM,uv).rgb:vec3(0);vec3 c=min(mix(a,m,uMi),vec3(24.));if(any(isnan(c)))c=vec3(0);o=vec4(uK>=1.?c:mix(texture(uPrev,uv).rgb,c,uK),1.);}`,'add');
  FIN=G.prog(FULLVS,FINFS,'final');W=new World();M=new Micro(G);ui.progress(.15);await W.load(G,p=>ui.progress(.15+p*.8));ui.a.spots=W.spots;resize();start();S.focus=2.5;draw();
  window.dz={S,W,M,G,draw,dist,setDist,target,pick,touch,step,resize,basis,cam,frames(n){for(let i=0;i<n;i++)draw();gl.finish();return S.frame}};if(location.search==='?debug')await import('./debug.js');ui.ready();last=performance.now();requestAnimationFrame(loop)}catch(e){console.error(e);ui?ui.fail(e.message):document.body.append(e.message)}})();
