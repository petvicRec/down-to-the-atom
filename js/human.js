// Turns the compact posed figure into smooth surfaces.
import {V} from './gl.js';
import {ER,CORNEA} from './surface.js';
export async function loadHuman(){const b=await(await fetch('data/human.bin')).arrayBuffer(),n=new DataView(b).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=4+n,parts={};
  for(const k in h.parts){const{v,q}=h.parts[k];parts[k]={p:new Float32Array(b.slice(o+v[0],o+v[0]+v[1]*24)),q:Uint32Array.from(new Uint16Array(b.slice(o+q[0],o+q[0]+q[1]*8)))}}return{parts,J:h.joints}}
// Catmull-Clark. Vertices are S floats wide: posed position, resting position, extras.
export function subdivide(m,S=6){const{p,q}=m,nv=p.length/S,nf=q.length/4,E=new Map(),ea=[],eb=[],f0=[],f1=[],fe=new Uint32Array(nf*4);
  for(let f=0;f<nf;f++)for(let k=0;k<4;k++){const a=q[f*4+k],b=q[f*4+(k+1)%4],key=a<b?a*nv+b:b*nv+a;let e=E.get(key);if(e===undefined){e=ea.length;E.set(key,e);ea.push(a);eb.push(b);f0.push(f);f1.push(-1)}else f1[e]=f;fe[f*4+k]=e}
  const ne=ea.length,o=new Float32Array((nv+nf+ne)*S),F=nv*S,G=(nv+nf)*S;
  for(let f=0;f<nf;f++)for(let c=0;c<S;c++)o[F+f*S+c]=(p[q[f*4]*S+c]+p[q[f*4+1]*S+c]+p[q[f*4+2]*S+c]+p[q[f*4+3]*S+c])/4;
  const val=new Uint16Array(nv),bn=new Uint8Array(nv),sf=new Float32Array(nv*S),se=new Float32Array(nv*S),sb=new Float32Array(nv*S);
  for(let e=0;e<ne;e++){const a=ea[e],b=eb[e];for(let c=0;c<S;c++){const m=(p[a*S+c]+p[b*S+c])/2;if(f1[e]<0){o[G+e*S+c]=m;sb[a*S+c]+=m;sb[b*S+c]+=m}else o[G+e*S+c]=m/2+(o[F+f0[e]*S+c]+o[F+f1[e]*S+c])/4;se[a*S+c]+=m;se[b*S+c]+=m}val[a]++;val[b]++;if(f1[e]<0){bn[a]++;bn[b]++}}
  const vf=new Uint16Array(nv);for(let f=0;f<nf;f++)for(let k=0;k<4;k++){const v=q[f*4+k];vf[v]++;for(let c=0;c<S;c++)sf[v*S+c]+=o[F+f*S+c]}
  for(let v=0;v<nv;v++)for(let c=0;c<S;c++){const P=p[v*S+c];o[v*S+c]=bn[v]===2?P/2+sb[v*S+c]/4:bn[v]||!val[v]?P:(sf[v*S+c]/vf[v]+2*se[v*S+c]/val[v]+(val[v]-3)*P)/val[v]}
  const r=new Uint32Array(nf*16);let k=0;for(let f=0;f<nf;f++)for(let j=0;j<4;j++){r[k++]=q[f*4+j];r[k++]=nv+nf+fe[f*4+j];r[k++]=nv+f;r[k++]=nv+nf+fe[f*4+(j+3)%4]}return{p:o,q:r}}
export function normals(p,q,S,at=0){const n=new Float32Array(p.length/S*3);for(let f=0;f<q.length;f+=4){const[a,b,c,d]=[q[f]*S+at,q[f+1]*S+at,q[f+2]*S+at,q[f+3]*S+at],ux=p[c]-p[a],uy=p[c+1]-p[a+1],uz=p[c+2]-p[a+2],vx=p[d]-p[b],vy=p[d+1]-p[b+1],vz=p[d+2]-p[b+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(let k=0;k<4;k++){const i=q[f+k]*3;n[i]+=x;n[i+1]+=y;n[i+2]+=z}}
  for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}return n}
export function tris(q){const t=new Uint32Array(q.length*1.5);for(let i=0,k=0;i<q.length;i+=4){t[k++]=q[i];t[k++]=q[i+1];t[k++]=q[i+2];t[k++]=q[i];t[k++]=q[i+2];t[k++]=q[i+3]}return t}

const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
export const EYE=[.0302,1.5681,.1167];
// Nearest-surface lookup, so hair can rest on her shoulders instead of passing through them.
class Near{constructor(sets,c=.03){this.c=c;this.m=new Map();for(const{p,n}of sets)for(let i=0;i<n.length;i+=3){const j=i*2,k=this.k(p[j],p[j+1],p[j+2]);let a=this.m.get(k);if(!a)this.m.set(k,a=[]);a.push(p[j],p[j+1],p[j+2],n[i],n[i+1],n[i+2])}}
  k(x,y,z){const c=this.c;return(Math.floor(x/c)+64)*65536+(Math.floor(y/c)+64)*256+Math.floor(z/c)+64}
  at(p){const c=this.c;let b=1e9,r=null;for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){const a=this.m.get(this.k(p[0]+x*c,p[1]+y*c,p[2]+z*c));if(!a)continue;for(let i=0;i<a.length;i+=6){const d=(a[i]-p[0])**2+(a[i+1]-p[1])**2+(a[i+2]-p[2])**2;if(d<b){b=d;r=[a,i]}}}
    if(!r)return null;const[a,i]=r,n=[a[i+3],a[i+4],a[i+5]];return{n,r:Math.sqrt(b),d:(p[0]-a[i])*n[0]+(p[1]-a[i+1])*n[1]+(p[2]-a[i+2])*n[2]}}}
export const NP=30,GAZE=[-.60,.60,1.28];// where she looks: the first camera
export function build(H,R){
  const J=H.J,hr=J.head.R,hp=J.head.p,h0=J.head.r,rot=v=>[0,1,2].map(i=>hr[i*3]*v[0]+hr[i*3+1]*v[1]+hr[i*3+2]*v[2]),toW=p=>V.add(hp,rot(V.sub(p,h0)));
  const out={toW,rot,head:hr},M={};
  for(const k of['body','eyeL','eyeR','tights','skirt']){let m=H.parts[k];for(let i=0;i<(k==='skirt'?1:2);i++)m=subdivide(m);M[k]=m}
  out.eyes=['eyeL','eyeR'].map((k,i)=>{const s=i?-1:1,C=[EYE[0]*s,EYE[1],EYE[2]],c=toW(C),fw=V.norm(rot([0,-.03,1])),Z=((g)=>{const a=Math.acos(V.dot(g,fw)),m=.21;if(a<m)return g;const o=V.norm(V.sub(g,V.mul(fw,Math.cos(a))));return V.add(V.mul(fw,Math.cos(m)),V.mul(o,Math.sin(m)))})(V.norm(V.sub(GAZE,c))),up=rot([0,1,0]),X=V.norm(V.cross(up,Z)),Y=V.cross(Z,X),p=M[k].p,[zc,rc]=CORNEA;
    for(let j=0;j<p.length;j+=6){const d=V.norm(V.sub([p[j],p[j+1],p[j+2]],c)),dz=V.dot(d,Z);let l=ER;{const b=zc*dz,h=b*b-zc*zc+rc*rc;if(h>0&&dz>.8)l=Math.max(l,b+Math.sqrt(h))}l*=1e-3;for(let a=0;a<3;a++)p[j+a]=c[a]+d[a]*l;const r=[0,1,2].map(a=>hr[a]*d[0]+hr[3+a]*d[1]+hr[6+a]*d[2]);for(let a=0;a<3;a++)p[j+3+a]=C[a]+r[a]*l}
    return{c,X,Y,Z}});
  // Lids ride over the eye: they follow the bulge of the cornea and keep a hair's breadth of distance.
  const bulge=dz=>{const[zc,rc]=CORNEA,b=zc*dz,h=b*b-zc*zc+rc*rc;return h>0&&dz>.8?Math.max(0,b+Math.sqrt(h)-ER):0};
  {const p=M.body.p;for(const e of out.eyes)for(let j=0;j<p.length;j+=6){const v=[p[j]-e.c[0],p[j+1]-e.c[1],p[j+2]-e.c[2]],l=V.len(v)*1e3;if(l>ER+9||l<ER-4)continue;const d=V.norm(v),dz=V.dot(d,e.Z);if(dz<.3)continue;let b=0;for(const o of[-.03,-.015,0,.015,.03])b=Math.max(b,bulge(Math.min(1,dz+o)));const q=(b+.30*sm(.3,.7,dz))*sm(ER-4,ER-1.5,l)*(1-sm(ER+2,ER+9,l))*1e-3;for(let a=0;a<3;a++)p[j+a]+=d[a]*q}}
  // The opening between the lids as seen along the line of sight: upper and lower edge (mm) in columns from corner to corner.
  const LN=12,rims=out.eyes.map(e=>{const N=200,S=.2,zb=new Float32Array(N*N).fill(-1e9),p=M.body.p,q=M.body.q,ix=v=>v/S+N/2,at=i=>{const j=i*6,v=[p[j]-e.c[0],p[j+1]-e.c[1],p[j+2]-e.c[2]];return[V.dot(v,e.X)*1e3,V.dot(v,e.Y)*1e3,V.dot(v,e.Z)*1e3]};
    for(let f=0;f<q.length;f+=4){const a=q[f]*6;if(Math.abs(p[a]-e.c[0])>.03||Math.abs(p[a+1]-e.c[1])>.03||Math.abs(p[a+2]-e.c[2])>.03)continue;const w=[0,1,2,3].map(k=>at(q[f+k]));if(w[0][2]<4)continue;
      for(const[A,B,C]of[[w[0],w[1],w[2]],[w[0],w[2],w[3]]]){const D=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(Math.abs(D)<1e-7)continue;const x0=Math.max(0,Math.floor(ix(Math.min(A[0],B[0],C[0])))),x1=Math.min(N-1,Math.ceil(ix(Math.max(A[0],B[0],C[0])))),y0=Math.max(0,Math.floor(ix(Math.min(A[1],B[1],C[1])))),y1=Math.min(N-1,Math.ceil(ix(Math.max(A[1],B[1],C[1]))));
        for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const X=(x-N/2)*S,Y=(y-N/2)*S,u=((X-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Y-A[1]))/D,v=((B[0]-A[0])*(Y-A[1])-(X-A[0])*(B[1]-A[1]))/D;if(u<-.01||v<-.01||u+v>1.01)continue;const z=A[2]+u*(B[2]-A[2])+v*(C[2]-A[2]);if(z>zb[y*N+x])zb[y*N+x]=z}}}
    const cols=[];for(let x=0;x<N;x++){let best=null,s=-1;for(let y=0;y<=N;y++){const X=(x-N/2)*S,Y=(y-N/2)*S,r=Math.hypot(X,Y),l=y<N&&r<ER*.97?Math.sqrt(ER*ER-r*r):-1,o=l>0&&zb[y*N+x]<l+bulge(l/ER);if(o&&s<0)s=y;if(!o&&s>=0){if(!best||y-s>best[1]-best[0])best=[s,y];s=-1}}cols.push(best&&best[1]-best[0]>3?best:null)}
    let a=N/2,b=N/2;while(a>0&&cols[a-1])a--;while(b<N-1&&cols[b+1])b++;const zt=(x,y,d)=>{let z=-1e9;for(let k=0;k<5;k++)z=Math.max(z,zb[Math.min(N-1,Math.max(0,y+d*k))*N+x]);return z>0?z:ER-1.5};
    const raw=[];for(let x=a;x<=b;x++){const c=cols[x]||[N/2,N/2];raw.push([(c[1]-N/2)*S,zt(x,c[1],1),(c[0]-N/2)*S,zt(x,c[0]-1,-1)])}
    const sm3=raw.map((_,i)=>[0,1,2,3].map(k=>{let t=0,n=0;for(let d=-4;d<=4;d++){const r=raw[i+d];if(r){t+=r[k];n++}}return t/n}));return{x0:(a-N/2)*S,x1:(b-N/2)*S,at:u=>{const f=Math.min(.9999,Math.max(0,u))*(sm3.length-1),i=Math.floor(f),A=sm3[i],B=sm3[Math.min(i+1,sm3.length-1)];return A.map((v,k)=>v+(B[k]-v)*(f-i))}}});
  out.eyes.forEach((e,i)=>{const r=rims[i];e.lid={uLx:[r.x0,r.x1],uLid:Array.from({length:LN},(_,k)=>r.at(k/(LN-1))).flatMap(a=>[a[2],a[0]])}});
  // The bodice stands a little off the skin, with small pulls towards the waist seam. The skirt comes ready draped.
  const ns=a=>Math.sin(a)*.6+Math.sin(a*2.3+1.7)*.4;
  {const m=M.tights,n=normals(m.p,m.q,6);for(let i=0;i<n.length/3;i++){const j=i*6,x=m.p[j+3],y=m.p[j+4],z=m.p[j+5],th=Math.atan2(x,z),up=sm(1.33,1.38,y);
      const d=.0042-.0018*up+(1-up)*(.0011*ns(th*11+y*22)*sm(1.27,1.10,y)+.0016*Math.sin(th*46+ns(y*30))*Math.exp(-(((y-1.052)/.032)**2)));for(let c=0;c<3;c++)m.p[j+c]+=n[i*3+c]*d}}
  const parts=out.parts={};for(const k in M){const m=M[k];parts[k]={p:m.p,q:m.q,n:normals(m.p,m.q,6),t:tris(m.q)}}
  const B=parts.body,rn=normals(B.p,B.q,6,3),near=new Near([{p:B.p.map((v,i)=>B.p[i-i%6+3]<-.445?9:v),n:B.n},{p:parts.tights.p,n:parts.tights.n}]);out.near=near;
  const headV=[];for(let i=0;i<B.p.length/6;i++)if(B.p[i*6+4]>1.47&&B.p[i*6+5]>-.2)headV.push(i);
  // Closest point on the resting face to (x,y), seen from the front.
  const front=(x,y)=>{let b=1e9,k=0;for(const i of headV){if(rn[i*3+2]<.15)continue;const d=(B.p[i*6+3]-x)**2+(B.p[i*6+4]-y)**2-(B.p[i*6+5]>.09?0:-1e-4);if(d<b){b=d;k=i}}const n=[rn[k*3],rn[k*3+1],rn[k*3+2]],z=B.p[k*6+5]-(n[0]*(x-B.p[k*6+3])+n[1]*(y-B.p[k*6+4]))/n[2];return{p:[x,y,z],n}};out.front=front;
  // ---- lashes and brows: root(3) length | direction(3) width | bend(3) shade
  const fur=[],hair=(p,d,l,w,c,s)=>fur.push(...toW(p),l,...rot(V.norm(d)),w,...rot(c),s);
  out.eyes.forEach((E,k)=>{const sd=k?-1:1,rm=rims[k];for(const up of[1,0]){const n=up?190:80;let gu=0,gn=0;for(let i=0;i<n;i++){const u=(i+R()*.9)/n;if(gn--<=0){gn=2+Math.floor(R()*4);gu=(i+gn*.5)/n}
      const o=u,w=.05+.93*u,f=sd>0?w:1-w,[yu,zu,yl,zl]=rm.at(f),X=rm.x0+(rm.x1-rm.x0)*f,y=up?yu+.10+.45*R()*R():yl-.25-.35*R(),z=(up?zu:zl)-.12,root=V.add(E.c,V.mul(V.add(V.mul(E.X,X),V.add(V.mul(E.Y,y),V.mul(E.Z,z))),1e-3));
      const d=V.norm(rot([sd*((o-.42)*1.1+(gu-u)*9*(up?1:.6))+(R()-.5)*.16,up?.10+.14*R():-.50,1])),l=(up?.0088:.0046)*(.52+.60*o)*(.72+.45*R())*(.55+.45*sm(0,.16,u))*(1-.3*sm(.9,1,u));
      fur.push(...root,l,...d,(up?.000105:.000060)*(.8+.35*R()),...rot([sd*(o-.4)*.25,up?1.05:-.10,-.25]),.2*R())}}});
  for(const sd of[1,-1])for(let i=0;i<1500;i++){const u=Math.pow(R(),.9),x=.0128+.0375*u,mid=1.5800+.0060*Math.sin(Math.min(1,u*1.25)*1.5708)-.0062*sm(.60,1,u),th=(.0047*(1-u*.66))*(.55+.45*sm(0,.1,u)),v=(R()+R()-1),f=front(x*sd,mid+v*th);const up=sm(.35,0,u);
    hair(f.p,V.add([sd*(1-up*.75)+(R()-.5)*.35,.18+up*1.0-v*.55-.42*sm(.5,1,u)+(R()-.5)*.35,0],V.mul(f.n,.42)),(.0042+.0058*R())*(1-.35*u),.000062*(.7+.6*R()),V.mul([sd*(.05+.4*R()),-.22,-.55],1),.22+.55*R())}
  for(let i=0;i<2600;i++){const x=(R()+R()-1)*.072,a=Math.abs(x),yl=1.626-.0015*Math.sin(a*160)-(a>.045?(a-.045)*1.25:0)+(R()-.62)*.010,f=front(x,yl);if(f.p[2]<.05)continue;const s=x>.013?1:-1;hair(f.p,V.add(V.mul(f.n,.28),[s*(.35+.4*R()),.85-a*6+.4*(R()-.5),-.65]),.014+.034*R()*R(),.000050,[s*.35,-.25,-.75],.22+.34*R())}
  // Peach fuzz, visible only in close-ups against the light.
  for(let i=0;i<5200;i++){const k=headV[Math.floor(R()*headV.length)],y=B.p[k*6+4],z=B.p[k*6+5],x=B.p[k*6+3];if(y>1.63||z<.02||Math.hypot(Math.abs(x)-EYE[0],(y-EYE[1])*1.3)<.024||(Math.abs(x)<.05&&Math.abs(y-1.57)<.012)||(Math.abs(x)<.03&&Math.abs(y-1.503)<.012))continue;const n=[rn[k*3],rn[k*3+1],rn[k*3+2]];hair([x+(R()-.5)*.002,y+(R()-.5)*.002,z],V.add(n,[Math.sign(x)*.5,-1.1,-.3]),.0010+.0011*R(),.000018,[0,-.5,0],1.6)}
  out.fur=new Float32Array(fur);
  // ---- long hair: guide locks fall back from the face, slide over hands and arms, and spread out on the grass
  const line=[[-.09,1.488],[-.05,1.492],[-.02,1.512],[.004,1.545],[.03,1.588],[.05,1.585],[.066,1.578],[.082,1.599],[.10,1.616],[.115,1.622],[.130,1.625],[.2,1.632]],hl=z=>{for(let i=1;i<line.length;i++)if(z<line[i][0]){const[a,b]=[line[i-1],line[i]];return a[1]+(b[1]-a[1])*Math.max(0,(z-a[0])/(b[0]-a[0]))}return 9};out.hl=hl;
  const sub=ids=>{const p=[],n=[];for(const i of ids){for(let k=0;k<6;k++)p.push(B.p[i*6+k]);n.push(B.n[i*3],B.n[i*3+1],B.n[i*3+2])}return new Near([{p,n}],.05)},palm=[];for(let i=0;i<B.p.length/6;i++)if(B.p[i*6+3]<-.445)palm.push(i);const onHead=sub(headV.filter(i=>B.p[i*6+4]>1.50)),onHand=sub(palm);
  const pool=headV.filter(i=>{const x=B.p[i*6+3],y=B.p[i*6+4],z=B.p[i*6+5];return y>hl(z)+.001-(z>.03?.010*Math.pow(R(),2.2):0)&&!(Math.abs(x)>.0735&&y<1.592&&z<.05&&z>-.02)});
  const roots=[],grid=new Map(),gk=p=>{const c=p[2]>.045?.0036:.0052;return p.map(v=>Math.floor(v/c)).join()+(c<.004)};for(let t=0;t<60000&&roots.length<2300;t++){const i=pool[Math.floor(R()*pool.length)],p=[B.p[i*6+3],B.p[i*6+4],B.p[i*6+5]],k=gk(p);if(grid.has(k))continue;grid.set(k,1);roots.push([p,[rn[i*3],rn[i*3+1],rn[i*3+2]],[B.p[i*6],B.p[i*6+1],B.p[i*6+2]]])}
  const G=new Float32Array(NP*roots.length*4),part0=.013,iv=v=>[0,1,2].map(i=>hr[i]*v[0]+hr[3+i]*v[1]+hr[6+i]*v[2]);
  const HC=toW([0,1.585,-.01]),FAR=V.norm([hr[1],0,hr[7]]);
  roots.forEach(([r,n,w],g)=>{const part=part0+.0045*Math.sin(r[2]*95)+.0035*(R()-.5),s=r[0]>part?1:-1,sl=Math.max(-1,Math.min(1,(r[0]-part)/.055)),fr=sm(.02,.10,r[2]),top=sm(1.585,1.655,r[1]),L=.42+.10*R(),lift=.0040+.0105*R()*(.35+.65*top),lay=.010+.034*Math.pow(R(),1.4),ta=Math.atan2(r[0],-r[2]+.02),lr=.34*Math.sin(ta*3+r[1]*22)+.16*Math.sin(ta*8+r[1]*50+1)+.10*(R()-.5),l2=.30*Math.sin(ta*4+2+r[1]*30)+.18*Math.sin(ta*11+r[1]*70)+.10*(R()-.5);
    const bk=sm(.075,.015,r[2]);const wv=rot([sl*(.42+.20*top)*(1-bk*.5)+lr*.22,.10+.32*top,-1.0]);let p=w.slice(),d=V.norm(V.add(V.mul(rot(n),.30+.30*fr),V.mul(wv,.9)));const ds=L/(NP-1)/3;
    let tight=0,bad=0;for(let i=0;i<NP;i++){if(i>19&&p[1]>.075&&g)bad=1;G.set([p[0],p[1],p[2],tight?.0006:lift],(g*NP+i)*4);tight=0;for(let q=0;q<3;q++){const t=(i+q/3)/(NP-1),o=p;const comb=Math.exp(-t*9.),fl=lay*(1-.7*t)+.012,near0=sm(fl+.055,fl+.004,p[1]);
        let out=[p[0]-HC[0],0,p[2]-HC[2]];const ol=V.len(out)||1;out=V.add(V.mul(out,1/ol),V.mul(FAR,1.7+.5*lr));const sw=[-out[2],0,out[0]],bend=1.7*Math.sin(t*6.+lr*9)*(.35+Math.abs(l2))+1.5*l2;
        let want=V.add([0,-1.0*(1-near0*.93),0],V.add(V.mul(wv,2.2*comb),V.mul(V.add(out,V.mul(sw,bend*.55)),near0*.9)));want=V.add(want,V.mul(V.norm(V.cross(d,rot(n))),.60*Math.sin(t*21+lr*13+l2*9)*sm(.04,.14,t)*(1-near0)));
        d=V.norm(V.add(V.mul(d,.78),V.mul(V.norm(want),.22)));p=V.add(p,V.mul(d,ds));if(p[1]<fl)p=[p[0],p[1]+(fl-p[1])*.7,p[2]];
        for(let e=0;e<2;e++){const c=near.at(p);if(!c)break;const m=lift*sm(0,.10,t)+.0015+.012*((g*.618)%1)*sm(.12,.35,t);if(c.d<m&&c.d>-.05)p=V.add(p,V.mul(c.n,(m-c.d)*.9))}
        {const f=onHand.at(p);if(f&&f.r<.036){const c=onHead.at(p);if(c&&c.d<.075){p=V.add(p,V.mul(c.n,.0014+.0016*((g*.618)%1)-c.d));tight=1}}}
        const l=V.add(h0,iv(V.sub(p,hp)));if(l[2]>.045&&l[1]<1.62&&l[1]>1.43){const lim=.066+.010*sm(1.60,1.52,l[1]);const a=Math.abs(l[0]);if(a<lim){l[0]=s*(a+(lim-a)*.45);p=toW(l)}}
        const mv=V.sub(p,o),ml=V.len(mv);if(ml>1e-6)d=V.norm(V.add(V.mul(d,.35),V.mul(mv,.65/ml)))}}// A lock left hanging on an arm follows its neighbour instead.
    if(bad){const a=(g*NP+11)*4,b=a-NP*4;for(let i=1;i<NP-11;i++)for(let c=0;c<3;c++){const k=sm(0,8,i),o=G[a+c]+G[b+i*4+c]-G[b+c];G[a+i*4+c]=o+(G[b+i*4+c]-o)*k}}});
  out.guides=G;out.ng=roots.length;
  const N=out.nh=84000,a=new Float32Array(N*4),b=new Float32Array(N*4);for(let i=0;i<N;i++){const g=i%roots.length;a.set([g,R(),R(),R()],i*4);b.set([R()*6.2832,Math.sqrt(R()),.80+.24*Math.sqrt(R()),R()],i*4)}out.ha=a;out.hb=b;
  const nearest=(P,t)=>{let b=1e9,k=0;for(let i=0;i<P.p.length;i+=6){const d=(P.p[i+3]-t[0])**2+(P.p[i+4]-t[1])**2+(P.p[i+5]-t[2])**2;if(d<b){b=d;k=i}}return{p:[P.p[k],P.p[k+1],P.p[k+2]],n:[P.n[k/2],P.n[k/2+1],P.n[k/2+2]]}};
  {const nc=[],na=[],nd=[],a0=V.norm(V.sub(J['finger2-3.L'].e,J['finger2-1.L'].r)),ac=V.sub(J['finger5-1.L'].r,J['finger2-1.L'].r);let up=V.norm(V.cross(a0,ac));if(up[1]<0)up=V.mul(up,-1);
    for(let i=1;i<6;i++){const f=J[`finger${i}-3.L`],a=V.norm(V.sub(f.e,f.r));let d=i===1?V.norm(V.add(V.mul(up,.45),[.35,.1,.8])):up;d=V.norm(V.sub(d,V.mul(a,V.dot(d,a))));let P=V.add(f.e,V.mul(a,-.0062)),b=-1;for(let q=0;q<B.p.length;q+=6){const w=V.sub([B.p[q+3],B.p[q+4],B.p[q+5]],P),h=V.dot(w,d),k=V.sub(w,V.mul(d,h));if(V.len(k)<.004&&h>b&&h<.014)b=h}nc.push(...V.add(P,V.mul(d,Math.max(b,.004))));na.push(...a);nd.push(...d)}const kc=[],ka=[],kd=[];for(const k of['1-3','2-2','3-2','4-2','5-2','2-3','3-3','4-3','5-3']){const f=J[`finger${k}.L`],a=V.norm(V.sub(f.e,f.r)),i=+k[0]-1;kc.push(f.r[0]*1e3,(f.r[1]-1.55)*1e3,(f.r[2]-.1)*1e3);ka.push(...a);kd.push(nd[i*3],nd[i*3+1],nd[i*3+2])}out.nails={uNc:nc,uNa:na,uNd:nd,uKc:kc,uKa:ka,uKd:kd}}
  out.spots={skin:nearest(B,[-.043,1.538,.13]),eye:(e=>({p:V.add(e.c,V.mul(V.add(V.mul(e.Z,14.6),V.add(V.mul(e.X,2.2),V.mul(e.Y,-3.1))),1e-3)),n:V.norm(V.add(e.Z,V.mul(e.Y,-.30)))}))(out.eyes[1]),dress:nearest(parts.tights,[-.075,1.17,.10])};
  {const T=toW([-.018,1.685,.045]);let b=1e9,k=null;for(let g=0;g<roots.length;g++)for(let q=3;q<12;q++){const o=(g*NP+q)*4,p=[G[o],G[o+1],G[o+2]],d=V.len(V.sub(p,T))-p[1]*.3-p[2]*.5;if(d<b){b=d;k=p}}out.spots.hair={p:k,n:V.norm([-.35,.75,.55])}}
  return out}
