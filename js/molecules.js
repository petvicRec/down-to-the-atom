// Atom-by-atom models, in nanometres. Backbone and base geometry follow published B-DNA, alpha-helix, porphyrin and sugar dimensions.
import {rng,V} from './gl.js';
const RAD={C:.17,N:.155,O:.152,P:.18,S:.18,Mg:.173,H:.11},ID={C:0,N:1,O:2,P:3,S:4,Mg:5,H:6,W:7};
const pol=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
const D=Math.PI/180;
const BASES={A:[['N',-1.291,4.498],['C',.024,4.897],['N',.877,3.902],['C',.071,2.771],['C',.369,1.398],['N',1.611,.909],['N',-.668,.532],['C',-1.912,1.023],['N',-2.320,2.290],['C',-1.267,3.124]],
T:[['N',-1.284,4.5],['C',-1.462,3.135],['O',-2.562,2.608],['N',-.298,2.407],['C',.994,2.897],['O',1.944,2.119],['C',1.106,4.338],['C',2.466,4.961],['C',-.024,5.057]],
G:[['N',-1.289,4.551],['C',.023,4.962],['N',.870,3.969],['C',.071,2.833],['C',.424,1.460],['O',1.554,.955],['N',-.7,.641],['C',-1.999,1.087],['N',-2.949,.139],['N',-2.342,2.364],['C',-1.265,3.177]],
C:[['N',-1.285,4.542],['C',-1.472,3.158],['O',-2.628,2.709],['N',-.391,2.344],['C',.837,2.868],['N',1.875,2.027],['C',1.056,4.275],['C',-.023,5.068]]};
// cylindrical: element, radius (angstrom), angle, height, relative to the base pair
const BB=[['P',8.91,87.9,-1.6],['O',10.2,91.2,-1.4],['O',8.82,79,-.85],['O',7.73,94.3,-1.35],['C',7.70,102.5,-2.3],['C',7.59,112.4,-1.57],['O',6.22,116.3,-1.36],['C',8.20,112.4,-.17],['O',8.75,120.5,.25],['C',7.04,109.1,.71],['C',5.89,114.9,0]];
function dna(n,seq){const out=[];for(let i=0;i<n;i++){const a=i*36*D,z=(i-n/2)*3.38,b=seq[i%seq.length],c={A:'T',T:'A',G:'C',C:'G'}[b];const put=(e,x,y,h)=>out.push([e,(x*Math.cos(a)-y*Math.sin(a))/10,(z+h)/10,-(x*Math.sin(a)+y*Math.cos(a))/10]);
  for(const s of[1,-1]){for(const[e,x,y]of BASES[s>0?b:c])put(e,x,y*s,0);for(const[e,r,an,h]of BB){const p=pol(r,an*D,h);put(e,p[0],p[1]*s,p[2]*s)}}}return out}
function helix(n,flip,R){const out=[],at=(e,r,f,z)=>out.push([e,r*Math.cos(f*D)/10,z/10,-r*Math.sin(f*D)/10]);for(let i=0;i<n;i++){const f=i*100,z=(i-n/2)*1.5;at('N',1.55,f,z);at('C',2.28,f+28,z+.87);at('C',1.66,f+55,z+1.97);at('O',2.0,f+60,z+3.17);at('C',3.3,f+16,z-.1);
  const k=R();if(k<.82)at(k<.12?'S':'C',4.35+.3*R(),f+20+12*R(),z-.9);if(k<.6)at(k<.25?'O':k<.36?'N':'C',5.5+.4*R(),f+14+16*R(),z-1.3*R());if(k<.4)at(k<.2?'N':'C',6.6,f+16+16*R(),z-1.6*R())}return out}
const move=(m,f)=>m.map(([e,x,y,z])=>[e,...f([x,y,z])]);
const rotY=(a,p)=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],-p[0]*Math.sin(a)+p[2]*Math.cos(a)],rotX=(a,p)=>[p[0],p[1]*Math.cos(a)-p[2]*Math.sin(a),p[1]*Math.sin(a)+p[2]*Math.cos(a)],rotZ=(a,p)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a),p[2]];
function chlorophyll(R){const o=[['Mg',0,0,0]];for(let k=0;k<4;k++){const a=k*90*D,q=(e,x,y,z=0)=>{const p=[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];o.push([e,p[0]/10,z/10,p[1]/10])};q('N',0,2.05);q('C',1.10,2.87);q('C',-1.10,2.87);q('C',.68,4.2);q('C',-.68,4.2);q('C',2.42,2.42);q('C',1.55,5.4,.1);if(k===1){q('C',-1.5,5.45,-.2);q('C',-2.8,5.6,.3)}else if(k!==2)q('C',-1.55,5.4)}
  o.push(['C',.36,0,-.43],['O',.45,.02,-.52],['C',.42,.03,-.30]);let p=[-.30,0,-.56];for(let i=0;i<20;i++){p=[p[0]-.045+.02*R(),p[1]-.112,p[2]-(i%2?.075:-.075)];o.push([i===2||i===3?'O':'C',...p]);if(i%4===3)o.push(['C',p[0]-.13,p[1]+.02,p[2]+(i%2?-.08:.08)])}return o}
function hex(cx,cy,r=1.4,a0=30){return[...Array(6)].map((_,i)=>[cx+r*Math.cos((a0+60*i)*D),cy+r*Math.sin((a0+60*i)*D)])}
function anthocyanin(){const A=hex(0,0),B=hex(2.425,0),C=hex(2.425+3.65,-2.1,1.4,30),o=[];const put=(e,x,y,z=0)=>o.push([e,x/10,z/10,y/10]);A.forEach(p=>put('C',...p));B.forEach(([x,y],i)=>{if(Math.hypot(x-1.21,y)>.9)put(i===5?'O':'C',x,y)});C.forEach(p=>put('C',...p));
  put('O',-2.42,1.38);put('O',0,-2.76);put('O',C[0][0]+1.18,C[0][1]+.68);put('O',C[5][0]+1.18,C[5][1]-.68);put('O',C[4][0],C[4][1]-1.36);put('O',2.425,2.76);
  const g=[3.6,4.8];hex(g[0],g[1],1.44,10).forEach(([x,y],i)=>{put(i===2?'O':'C',x,y,i%2?.25:-.25);if(i!==2&&i!==4)put('O',g[0]+(x-g[0])*1.98,g[1]+(y-g[1])*1.98,i%2?.5:-.5)});return o}
function cellulose(n){const o=[];for(let i=0;i<n;i++){const z=(i-n/2)*5.19,f=i%2?-1:1;const put=(e,x,y,h)=>o.push([e,x/10,(z+h)/10,y/10]);for(let k=0;k<6;k++){const a=(k*60+30)*D,x=1.44*Math.cos(a)*f,h=1.44*Math.sin(a),y=(k%2?.25:-.25)*f;put(k===1?'O':'C',x,y,h);if(k===3||k===5||k===2)put('O',x*1.95,y*1.6,h*1.7)}put('O',.25*f,.1,2.6);put('C',2.4*f,.5,1.5);put('O',3.3*f,-.4,1.9)}return o}
function water(R,n,s,keep){const o=[];for(let i=0;i<n;i++){const p=[(R()-.5)*s,(R()-.5)*s,(R()-.5)*s];if(!keep(p))continue;o.push(['O',...p]);for(let k=0;k<2;k++){const d=V.norm([R()-.5,R()-.5,R()-.5]);o.push(['H',p[0]+d[0]*.096,p[1]+d[1]*.096,p[2]+d[2]*.096])}}return o}
function recentre(m,pred){let best=null,bd=1e9;for(const a of m)if(pred(a)){const d=Math.hypot(a[1],a[2],a[3]);if(d<bd){bd=d;best=a}}const[,x,y,z]=best;return m.map(a=>[a[0],a[1]-x,a[2]-y,a[3]-z])}
export function molecule(mat){const R=rng(mat*77+3);let m=[],el='C';
  if(mat===1||mat===6){m=recentre(dna(74,'ATGCGATTACAGGCTA'),a=>a[0]==='C'&&Math.hypot(a[1],a[3])>.65&&a[3]>.4);
    const lay=[[2.9,-3.2,.5,.3],[-3.6,-4.5,1.2,-.35],[.8,-7.5,-.8,.6],[-7,-8,.2,.2],[6.5,-7,1.7,-.5]];for(const[x,z,ry,rz]of lay)m.push(...move(dna(64,'GCATTAGCCGTA'),p=>V.add(rotY(ry,rotZ(rz,p)),[x,0,z])));m.push(...water(R,1500,13,p=>Math.hypot(p[0]+.3,p[2]+.6)>1.55&&p[2]<1.6))}
  else if(mat===2){el='S';const pair=(x,z,ph)=>{const o=[];for(const s of[0,Math.PI])o.push(...move(helix(150,0,R),p=>{const a=p[1]*.45+s+ph;return[p[0]*.98+x+.48*Math.cos(a),p[1],p[2]*.98+z+.48*Math.sin(a)]}));return o};for(let i=-2;i<=2;i++)for(let j=-3;j<=0;j++)m.push(...pair(i*1.95+(j&1)*.97,j*1.7,i*1.3+j*2.1));m=recentre(m,a=>a[0]==='S'&&a[3]>.55)}
  else if(mat===3){el='O';for(let i=-5;i<=5;i++)for(let j=-7;j<=0;j++)m.push(...move(cellulose(44),p=>{const q=rotY(.35,p);return[q[0]+i*.82+(j&1)*.41,q[1]+(j&1)*.26,q[2]+j*.42]}));m=recentre(m,a=>a[0]==='O'&&a[3]>.02)}
  else if(mat===4){el='O';for(let i=0;i<330;i++){const p=i?[(R()-.5)*15,(R()-.5)*15,-R()*11+.5]:[0,0,0];if(i&&Math.hypot(...p)<1.25)continue;const a=R()*6.3,b=R()*3,c=i?R()*6.3:.4;m.push(...move(anthocyanin(),q=>V.add(rotZ(a,rotX(i?b:1.25,rotY(c,q))),p)))}m=recentre(m,a=>a[0]==='O'&&Math.abs(a[1])<.7&&Math.abs(a[2])<.7&&Math.abs(a[3])<.7);m.push(...water(R,1700,13,p=>Math.hypot(...p)>.95&&p[2]<1))}
  else{el='Mg';for(let i=-4;i<=4;i++)for(let j=-6;j<=0;j++)for(let k=-2;k<=2;k++){const hub=!i&&!j&&!k;const a=hub?.3:R()*6.3,b=hub?1.15:.9+R()*.8;m.push(...move(chlorophyll(R),q=>V.add(rotZ(a,rotX(b,q)),[i*1.75+(j&1)*.8+(hub?0:(R()-.5)*.3),k*2.2+(i&1)*1.0,j*1.25])))}
    for(let i=-3;i<=3;i++)m.push(...move(helix(60,0,R),p=>V.add(rotZ(.2*i,p),[i*2.3+.9,0,-1.9-(i&1)*2.4])))}
  // thin out hydrogens-free crowding: drop atoms that sit inside another
  const cell=.35,g=new Map(),key=(a,b,c)=>a*73856093^b*19349663^c*83492791;const keep=[];for(const a of m){const c=[a[1],a[2],a[3]].map(v=>Math.floor(v/cell));let bad=false;for(let x=-1;x<=1&&!bad;x++)for(let y=-1;y<=1&&!bad;y++)for(let z=-1;z<=1&&!bad;z++)for(const b of g.get(key(c[0]+x,c[1]+y,c[2]+z))||[])if((a[1]-b[1])**2+(a[2]-b[2])**2+(a[3]-b[3])**2<.0072){bad=true;break}if(bad)continue;const k=key(...c);g.has(k)?g.get(k).push(a):g.set(k,[a]);keep.push(a)}
  // ambient occlusion: how crowded each atom is, and which way is open
  const n=keep.length,A=new Float32Array(n*4),B=new Float32Array(n*4);keep.forEach((a,i)=>{const c=[a[1],a[2],a[3]].map(v=>Math.floor(v/cell));let s=[0,0,0],w=0;for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++)for(const b of g.get(key(c[0]+x,c[1]+y,c[2]+z))||[]){const d=[a[1]-b[1],a[2]-b[2],a[3]-b[3]],l=Math.hypot(...d);if(l<.01||l>.75)continue;const k=(1-l/.75)**1.2;w+=k;s=V.add(s,V.mul(d,k/l))}
    const oc=Math.min(1,w/11),sl=V.len(s)||1,dir=V.mul(s,Math.min(1,sl/(w*.5+.5))/sl);A.set([a[1],a[2],a[3],RAD[a[0]]||.17],i*4);B.set([ID[a[0]]+Math.min(.98,oc*.98),...dir],i*4)});
  const near=keep.filter(a=>{const l=Math.hypot(a[1],a[2],a[3]);return l>.05&&l<.235}).map(a=>[a[1]*10,a[2]*10,a[3]*10,ID[a[0]]]).slice(0,4);
  return{A,B,n,near,el}}
export const NUC={C:[6,6],O:[8,8],S:[16,16],Mg:[12,12]};
export function nucleus(el){const[p,q]=NUC[el],n=p+q,R=rng(n),P=[];for(let i=0;i<n;i++)P.push([(R()-.5)*4,(R()-.5)*4,(R()-.5)*4]);
  for(let it=0;it<900;it++)for(let i=0;i<n;i++){P[i]=V.mul(P[i],.985);for(let j=0;j<i;j++){const d=V.sub(P[i],P[j]),l=V.len(d)||.01;if(l<1.62){const k=(1.62-l)*.5/l;P[i]=V.add(P[i],V.mul(d,k));P[j]=V.sub(P[j],V.mul(d,k))}}}
  P.sort((a,b)=>b[2]-a[2]);const o=P[0],t=[...Array(n)].map((_,i)=>i<p?1:0);for(let i=n-1;i>0;i--){const j=Math.floor(R()*(i+1));[t[i],t[j]]=[t[j],t[i]]}t[0]=1;const a=new Float32Array(32*4);P.forEach((v,i)=>a.set([v[0]-o[0],v[1]-o[1],v[2]-o[2],t[i]],i*4));return{a,n}}
