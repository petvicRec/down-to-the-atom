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
    if(!r)return null;const[a,i]=r,n=[a[i+3],a[i+4],a[i+5]];return{n,d:(p[0]-a[i])*n[0]+(p[1]-a[i+1])*n[1]+(p[2]-a[i+2])*n[2]}}}
export const NP=30;
export function build(H,R){
  const J=H.J,hr=J.head.R,hp=J.head.p,h0=J.head.r,rot=v=>[0,1,2].map(i=>hr[i*3]*v[0]+hr[i*3+1]*v[1]+hr[i*3+2]*v[2]),toW=p=>V.add(hp,rot(V.sub(p,h0)));
  const out={toW,rot,head:hr},M={};
  for(const k of['body','eyeL','eyeR','tights','skirt']){let m=H.parts[k];for(let i=0;i<(k==='skirt'?3:2);i++)m=subdivide(m);M[k]=m}
  out.eyes=['eyeL','eyeR'].map((k,i)=>{const s=i?-1:1,C=[EYE[0]*s,EYE[1],EYE[2]],c=toW(C),Z=V.norm(V.sub([.40,1.49,2.3],c)),up=rot([0,1,0]),X=V.norm(V.cross(up,Z)),Y=V.cross(Z,X),p=M[k].p,[zc,rc]=CORNEA;
    for(let j=0;j<p.length;j+=6){const d=V.norm(V.sub([p[j],p[j+1],p[j+2]],c)),dz=V.dot(d,Z);let l=ER;{const b=zc*dz,h=b*b-zc*zc+rc*rc;if(h>0&&dz>.8)l=Math.max(l,b+Math.sqrt(h))}l*=1e-3;for(let a=0;a<3;a++)p[j+a]=c[a]+d[a]*l;const r=[0,1,2].map(a=>hr[a]*d[0]+hr[3+a]*d[1]+hr[6+a]*d[2]);for(let a=0;a<3;a++)p[j+3+a]=C[a]+r[a]*l}
    return{c,X,Y,Z}});
  // Lids ride over the eye: they follow the bulge of the cornea and keep a hair's breadth of distance.
  const bulge=dz=>{const[zc,rc]=CORNEA,b=zc*dz,h=b*b-zc*zc+rc*rc;return h>0&&dz>.8?Math.max(0,b+Math.sqrt(h)-ER):0};
  {const p=M.body.p;for(const e of out.eyes)for(let j=0;j<p.length;j+=6){const v=[p[j]-e.c[0],p[j+1]-e.c[1],p[j+2]-e.c[2]],l=V.len(v)*1e3;if(l>ER+9||l<ER-4)continue;const d=V.norm(v),dz=V.dot(d,e.Z);if(dz<.3)continue;let b=0;for(const o of[-.03,-.015,0,.015,.03])b=Math.max(b,bulge(Math.min(1,dz+o)));const q=(b+.30*sm(.3,.7,dz))*sm(ER-4,ER-1.5,l)*(1-sm(ER+2,ER+9,l))*1e-3;for(let a=0;a<3;a++)p[j+a]+=d[a]*q}}
  // The visible edge of the lids, all the way round each eye: distance from the line of sight and depth, in 72 directions.
  const RN=72,rims=out.eyes.map(e=>{const r=[...Array(RN)].map(()=>null),p=M.body.p;for(let j=0;j<p.length;j+=6){const v=[p[j]-e.c[0],p[j+1]-e.c[1],p[j+2]-e.c[2]],l=V.len(v)*1e3,z=V.dot(v,e.Z)*1e3;if(l>ER+4||z<6)continue;const x=V.dot(v,e.X)*1e3,y=V.dot(v,e.Y)*1e3,h=Math.hypot(x,y);if(l<ER+.25+bulge(z/l))continue;const k=Math.floor((Math.atan2(y,x)/6.28319+1)*RN)%RN;if(!r[k]||h<r[k][0])r[k]=[h,z]}
    const f=k=>{for(let i=0;i<RN;i++)for(const s of[i,-i]){const q=r[(k+s+RN*2)%RN];if(q)return q}return[13,12]},g=r.map((_,k)=>f(k));return g.map((_,k)=>[0,1].map(i=>(g[(k+RN-1)%RN][i]+2*g[k][i]+g[(k+1)%RN][i])/4))});
  const rim=(i,ph)=>{const x=((ph/6.28319+2)%1)*RN-.5,k=Math.floor(x),f=x-k,a=rims[i][(k+RN)%RN],b=rims[i][(k+1+RN)%RN];return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]};
  // Cloth: ease, gathers at the waist, elbow creases, hanging folds.
  const ns=a=>Math.sin(a)*.6+Math.sin(a*2.3+1.7)*.4;
  {const m=M.tights,n=normals(m.p,m.q,6);for(let i=0;i<n.length/3;i++){const j=i*6,x=m.p[j+3],y=m.p[j+4],z=m.p[j+5],a=Math.abs(x),arm=sm(.17,.21,a),th=Math.atan2(x,z);
      let d=.0065+(1-arm)*(.0035*ns(th*9+y*14)*sm(1.30,1.12,y)+.0030*Math.sin(th*34+ns(y*20))*Math.exp(-(((y-1.0)/.055)**2)));const s=(a-.163)*1.35,el=Math.exp(-(((a-.325)/.035)**2)),sh=Math.exp(-(((a-.19)/.035)**2));
      d+=arm*(.0045*sm(.36,.42,a)+.0045*el*Math.sin(s*210+y*60+z*40)+.0028*ns(s*46+z*50))+.0025*sh*Math.sin(y*170+a*120);d*=1-.55*Math.exp(-(((y-.988)/.012)**2))*(1-arm);
      for(let c=0;c<3;c++)m.p[j+c]+=n[i*3+c]*d}}
  {const m=M.skirt;for(let j=0;j<m.p.length;j+=6){const y=m.p[j+1],t=Math.min(1,Math.max(0,(1.008-y)/.70)),x=m.p[j]-.003,z=m.p[j+2]-.012,th=Math.atan2(x,z),f=1+(.155*t*sm(0,.35,t)+.016)*(.6*Math.sin(th*11+1.6*Math.sin(th*2+.5)+t*.6)+.4*Math.sin(th*17+2.1*Math.sin(th*3)-t));m.p[j]=.003+x*f;m.p[j+2]=.012+z*f;m.p[j+1]+=.008*t*Math.sin(th*5)}}
  const parts=out.parts={};for(const k in M){const m=M[k];parts[k]={p:m.p,q:m.q,n:normals(m.p,m.q,6),t:tris(m.q)}}
  const B=parts.body,rn=normals(B.p,B.q,6,3),near=new Near([{p:B.p,n:B.n},{p:parts.tights.p,n:parts.tights.n}]);out.near=near;
  const headV=[];for(let i=0;i<B.p.length/6;i++)if(B.p[i*6+4]>1.47&&B.p[i*6+5]>-.2)headV.push(i);
  // Closest point on the resting face to (x,y), seen from the front.
  const front=(x,y)=>{let b=1e9,k=0;for(const i of headV){if(rn[i*3+2]<.15)continue;const d=(B.p[i*6+3]-x)**2+(B.p[i*6+4]-y)**2-(B.p[i*6+5]>.09?0:-1e-4);if(d<b){b=d;k=i}}const n=[rn[k*3],rn[k*3+1],rn[k*3+2]],z=B.p[k*6+5]-(n[0]*(x-B.p[k*6+3])+n[1]*(y-B.p[k*6+4]))/n[2];return{p:[x,y,z],n}};out.front=front;
  // ---- lashes and brows: root(3) length | direction(3) width | bend(3) shade
  const fur=[],hair=(p,d,l,w,c,s)=>fur.push(...toW(p),l,...rot(V.norm(d)),w,...rot(c),s);
  out.eyes.forEach((E,k)=>{const sd=k?-1:1;for(const up of[1,0]){const n=up?150:70;let gu=0,gn=0;for(let i=0;i<n;i++){const u=(i+R()*.9)/n;if(gn--<=0){gn=2+Math.floor(R()*4);gu=(i+gn*.5)/n}
      const ca=(2*u-1)*.94,sa=Math.sqrt(1-ca*ca),ph=Math.atan2((up?1:-1)*4.6*sa,sd*13*ca),[h,z]=rim(k,ph),o=u,hh=(h+.12+.35*R()*R())*1e-3,root=V.add(E.c,V.add(V.mul(E.X,Math.cos(ph)*hh),V.add(V.mul(E.Y,Math.sin(ph)*hh),V.mul(E.Z,(z-.05)*1e-3))));
      const d=V.norm(rot([sd*((o-.42)*1.1+(gu-u)*9*(up?1:.6))+(R()-.5)*.16,up?-.02+.12*R():-.46,1])),l=(up?.0092:.0050)*(.50+.62*o)*(.72+.45*R())*(.75+.25*sm(0,.12,u));
      fur.push(...root,l,...d,(up?.000098:.000058)*(.8+.35*R()),...rot([sd*(o-.4)*.25,up?1.05:-.10,-.25]),.2*R())}}});
  for(const sd of[1,-1])for(let i=0;i<1150;i++){const u=Math.pow(R(),.9),x=.0128+.0375*u,mid=1.5800+.0060*Math.sin(Math.min(1,u*1.25)*1.5708)-.0062*sm(.60,1,u),th=(.0047*(1-u*.66))*(.55+.45*sm(0,.1,u)),v=(R()+R()-1),f=front(x*sd,mid+v*th);const up=sm(.35,0,u);
    hair(f.p,V.add([sd*(1-up*.75)+(R()-.5)*.35,.18+up*1.0-v*.55-.42*sm(.5,1,u)+(R()-.5)*.35,0],V.mul(f.n,.42)),(.0042+.0058*R())*(1-.35*u),.000062*(.7+.6*R()),V.mul([sd*(.05+.4*R()),-.22,-.55],1),.38+.6*R())}
  for(let i=0;i<1500;i++){const x=(R()+R()-1)*.072,a=Math.abs(x),yl=1.634-.0015*Math.sin(a*160)-(a>.045?(a-.045)*1.25:0)+(R()-.62)*.010,f=front(x,yl);if(f.p[2]<.05)continue;const s=x>.013?1:-1;hair(f.p,V.add(V.mul(f.n,.28),[s*(.55+.5*R()),.75-a*9+.4*(R()-.5),-.35]),.012+.020*R()*R(),.000045,[s*.35,-.35,-.45],.75+.25*R())}
  // Peach fuzz, visible only in close-ups against the light.
  for(let i=0;i<5200;i++){const k=headV[Math.floor(R()*headV.length)],y=B.p[k*6+4],z=B.p[k*6+5],x=B.p[k*6+3];if(y>1.63||z<.02||Math.hypot(Math.abs(x)-EYE[0],(y-EYE[1])*1.3)<.024||(Math.abs(x)<.05&&Math.abs(y-1.57)<.012)||(Math.abs(x)<.03&&Math.abs(y-1.503)<.012))continue;const n=[rn[k*3],rn[k*3+1],rn[k*3+2]];hair([x+(R()-.5)*.002,y+(R()-.5)*.002,z],V.add(n,[Math.sign(x)*.5,-1.1,-.3]),.0010+.0011*R(),.000018,[0,-.5,0],1.6)}
  out.fur=new Float32Array(fur);
  // ---- long hair: guide locks fall under gravity and slide over head, neck and shoulders
  const line=[[-.09,1.488],[-.05,1.492],[-.02,1.512],[.004,1.545],[.03,1.588],[.05,1.585],[.066,1.578],[.082,1.603],[.10,1.623],[.115,1.630],[.130,1.634],[.2,1.9]],hl=z=>{for(let i=1;i<line.length;i++)if(z<line[i][0]){const[a,b]=[line[i-1],line[i]];return a[1]+(b[1]-a[1])*Math.max(0,(z-a[0])/(b[0]-a[0]))}return 9};out.hl=hl;
  const pool=headV.filter(i=>{const x=B.p[i*6+3],y=B.p[i*6+4],z=B.p[i*6+5];return y>hl(z)+.001&&!(Math.abs(x)>.0735&&y<1.592&&z<.05&&z>-.02)});
  const roots=[],grid=new Map(),gk=(p)=>p.map(v=>Math.floor(v/.0052)).join();for(let t=0;t<26000&&roots.length<1700;t++){const i=pool[Math.floor(R()*pool.length)],p=[B.p[i*6+3],B.p[i*6+4],B.p[i*6+5]],k=gk(p);if(grid.has(k))continue;grid.set(k,1);roots.push([p,[rn[i*3],rn[i*3+1],rn[i*3+2]],[B.p[i*6],B.p[i*6+1],B.p[i*6+2]]])}
  const G=new Float32Array(NP*roots.length*4),part0=.013,iv=v=>[0,1,2].map(i=>hr[i]*v[0]+hr[3+i]*v[1]+hr[6+i]*v[2]);
  roots.forEach(([r,n,w],g)=>{const part=part0+.0045*Math.sin(r[2]*95)+.0035*(R()-.5),s=r[0]>part?1:-1,dp=Math.abs(r[0]-part),fr=sm(.02,.10,r[2]),top=sm(1.585,1.655,r[1]),L=(.41+.10*R())*(1-.10*fr)+.10*top,lift=.0030+.0065*R()*(.45+.55*top),wide=(fr>.45?.080:.100)+.030*R();
    const bk=sm(.075,.015,r[2]);const wv=rot([(s*(.80+.45*top))*(1-bk)+bk*(r[0]/.075)*.55,-.10-.35*bk,-.70*(1-.35*fr)]);let p=w.slice(),d=V.norm(V.add(V.mul(rot(n),.30),V.mul(wv,.9)));const ds=L/(NP-1)/3,front=fr>.45||R()<.22;
    for(let i=0;i<NP;i++){G.set([p[0],p[1],p[2],lift],(g*NP+i)*4);for(let q=0;q<3;q++){const t=(i+q/3)/(NP-1),o=p;const comb=Math.exp(-t*12.);let want=V.add([0,-1,0],V.mul(wv,1.5*comb));const h=near.at(p);if(h&&h.d<.03&&h.n[1]>.25&&p[1]<1.42)want=V.add(want,[-Math.sign(p[0])*.55*sm(.02,.14,Math.abs(p[0])),0,(front?1.0:-1.2)*h.n[1]]);
        {const x=p[0]-.01,a=Math.abs(x);if(p[1]<1.55)want=V.add(want,[-Math.sign(x)*1.7*sm(wide-.02,wide+.045,a),0,0])}
        d=V.norm(V.add(V.mul(d,.72),V.mul(V.norm(want),.28)));p=V.add(p,V.mul(d,ds));
        for(let e=0;e<2;e++){const c=near.at(p);if(!c)break;const m=(p[1]<1.40?.003+.011*((g*.618)%1):lift*sm(0,.10,t)+.0015);if(c.d<m&&c.d>-.05)p=V.add(p,V.mul(c.n,(m-c.d)*.9))}
        const l=V.add(h0,iv(V.sub(p,hp)));if(l[2]>.045&&l[1]<1.62&&l[1]>1.43){const lim=.054+.012*sm(1.60,1.52,l[1]);const a=Math.abs(l[0]);if(a<lim){l[0]=s*(a+(lim-a)*.45);p=toW(l)}}
        const mv=V.sub(p,o),ml=V.len(mv);if(ml>1e-6)d=V.norm(V.add(V.mul(d,.35),V.mul(mv,.65/ml)))}}});
  out.guides=G;out.ng=roots.length;
  const N=out.nh=84000,a=new Float32Array(N*4),b=new Float32Array(N*4);for(let i=0;i<N;i++){const g=i%roots.length;a.set([g,R(),R(),R()],i*4);b.set([R()*6.2832,Math.sqrt(R()),.62+.42*Math.sqrt(R()),R()],i*4)}out.ha=a;out.hb=b;
  // ---- flowers in her right hand
  const f1=J['finger2-3.R'].p,f2=J['finger5-3.R'].p,k1=J['finger3-1.R'].p,fist=V.mix(V.mix(f1,f2,.5),k1,.42),ax=V.norm(V.sub(J['finger2-3.R'].p,J['finger5-3.R'].p));out.fist=fist;out.axis=V.norm([ax[0]*.35+.10,Math.abs(ax[1])+.55,ax[2]*.35+.10]);
  const nearest=(P,t)=>{let b=1e9,k=0;for(let i=0;i<P.p.length;i+=6){const d=(P.p[i+3]-t[0])**2+(P.p[i+4]-t[1])**2+(P.p[i+5]-t[2])**2;if(d<b){b=d;k=i}}return[P.p[k],P.p[k+1],P.p[k+2]]};
  {const nc=[],na=[],nd=[],a0=V.norm(V.sub(J['finger2-3.L'].e,J['finger2-1.L'].r)),ac=V.sub(J['finger5-1.L'].r,J['finger2-1.L'].r);let up=V.norm(V.cross(a0,ac));if(up[1]<0)up=V.mul(up,-1);
    for(let i=1;i<6;i++){const f=J[`finger${i}-3.L`],a=V.norm(V.sub(f.e,f.r));let d=i===1?V.norm(V.add(V.mul(up,.45),[.35,.1,.8])):up;d=V.norm(V.sub(d,V.mul(a,V.dot(d,a))));let P=V.add(f.e,V.mul(a,-.0062)),b=-1;for(let q=0;q<B.p.length;q+=6){const w=V.sub([B.p[q+3],B.p[q+4],B.p[q+5]],P),h=V.dot(w,d),k=V.sub(w,V.mul(d,h));if(V.len(k)<.004&&h>b&&h<.014)b=h}nc.push(...V.add(P,V.mul(d,Math.max(b,.004))));na.push(...a);nd.push(...d)}out.nails={uNc:nc,uNa:na,uNd:nd}}
  const E=[EYE[0],EYE[1],EYE[2]];out.spots={skin:nearest(B,[.043,1.538,.13]),eye:(e=>V.add(e.c,V.mul(V.add(V.mul(e.Z,14.6),V.add(V.mul(e.X,2.7),V.mul(e.Y,-1.7))),1e-3)))(out.eyes[0]),dress:nearest(parts.tights,[.05,1.20,.13])};
  {let b=1e9,k=null;for(let g=0;g<roots.length;g++){const o=(g*NP+16)*4,p=[G[o],G[o+1],G[o+2]],d=(p[0]-.09)**2+(p[1]-1.36)**2-p[2]*.02;if(p[2]>.03&&d<b){b=d;k=p}}out.spots.hair=k||[G[64],G[65],G[66]]}
  return out}
