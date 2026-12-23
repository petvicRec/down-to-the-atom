// The frozen meadow: grass, flowers, plumes, ground and sky around her.
import {SURF,NEARP} from './surface.js';
import {GL,NOISE,FULLVS,rng,mul4,viewRot,persp,ortho,V} from './gl.js';
export const LOOK=NOISE+`
const vec3 KEY=vec3(-.3599,.7398,.5698);// the bright open sky in front of her: a huge soft light
uniform mat4 uVP,uSVP;uniform vec3 uCam,uSunD,uSunC,uSkyC,uGndC,uSCam;uniform float uPx,uSoft;uniform sampler2D uPano;uniform sampler2DShadow uShadow;
float hills(vec2 p){return .10*sin(p.x*.31+1.)*cos(p.y*.27)+.22*(n2(p*.13)-.5)+.03*n2(p*1.1);}
// Where she lies: distance outside her outline, and the level, trodden spot beneath her.
float lie(vec2 p){vec2 a=vec2(-.72,.262),b=vec2(1.02,-.37),d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t)-mix(.27,.20,smoothstep(.40,.7,t));}
// The open side, towards the first camera: nothing tall grows there.
float lane(vec2 p){return smoothstep(.95,.60,abs(p.x+.30)/(.75+.25*p.y))*smoothstep(-.1,.3,p.y)*smoothstep(2.9,2.2,p.y);}
float ground(vec2 p){vec2 q=vec2(p.x*.940-p.y*.342,p.x*.342+p.y*.940)/vec2(1.7,1.05);float w=exp(-pow(dot(q,q),2.));return (hills(p)-hills(vec2(0)))*(1.-w);}
vec3 pano(vec3 d,float lod){float az=atan(d.x,-d.z)/6.2831853*6.+.5,el=asin(clamp(d.y,-1.,1.))*57.2958;
  float m=abs(mod(az,2.)-1.);vec2 q=vec2(mix(.02,.98,m),clamp((13.5-el)/13.5*.29,.004,.29));
  vec3 t=textureLod(uPano,q,lod).rgb;t=pow(t,vec3(2.2))*1.25;
  float ridge=4.6+1.5*sin(az*1.9+.6)+.8*sin(az*4.3+2.)+.8*n2(vec2(az*9.,3.))+.35*n2(vec2(az*31.,1.));
  float up=max(d.y,0.);vec2 cp=d.xz/(up+.22);float cl=fbm(cp*1.1+vec2(3.,8.))*.6+.4*fbm(cp*2.7);cl=smoothstep(.28,.72,cl);
  vec3 blue=mix(vec3(.80,.84,.90),vec3(.20,.37,.68),pow(up,.50));vec3 cloud=mix(vec3(.62,.66,.74),vec3(1.05,1.03,1.),cl);
  vec3 sky=mix(mix(blue,cloud,cl*.75),cloud*.8,uSoft)*uSkyC*1.25;
  float s=max(dot(d,uSunD),0.);sky+=uSunC*((1.-uSoft)*pow(max(dot(normalize(d.xz+1e-5),normalize(uSunD.xz))*.5+.5,0.),2.5)*exp(-up*5.)*vec3(.17,.15,.13)+pow(s,6.)*.10+step(lod,3.)*(pow(s,60.)*.25+pow(s,1800.)*12.*(1.-uSoft)));
  t*=.55+.75*uSkyC+uSunC*.12;t=mix(t,sky,smoothstep(4.,14.,el)*.16);
  t=mix(t*1.25,sky*vec3(.62,.70,.78),.42);return mix(t,sky,smoothstep(ridge-.35,ridge+.45,el));}
float shadow(vec3 w,vec3 n,float bias){vec4 q=uSVP*vec4(w-uSCam+n*bias,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998))))return 1.;
  float r=0.;vec2 t=vec2(1./2048.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*1.5-.75;r+=texture(uShadow,vec3(s.xy+o*t,s.z-.0006));}return r*.25;}
vec3 haze(vec3 c,vec3 w){vec3 d=w-uCam;float l=length(d);if(l<5.05)return c;float f=1.-exp(-pow(max(l-5.,0.)/150.,1.25));vec3 dd=normalize(vec3(d.x,l*.02,d.z));return mix(c,pano(dd,5.)*vec3(1.05,1.02,1.),f);}
`;
export const OUT=`
#ifdef PICK
layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;layout(location=3)out vec4 o3;vec4 A2=vec4(0),A3=vec4(0);void aux(vec4 a,vec4 b){A2=a;A3=b;}void emit(vec3 lit,float a,vec3 w,vec3 n,float mat,vec3 alb){o0=vec4(length(w-uCam),mat,n.xy);o1=vec4(n.z,alb);o2=A2;o3=A3;}
#else
out vec4 o0;void aux(vec4 a,vec4 b){}void emit(vec3 lit,float a,vec3 w,vec3 n,float mat,vec3 alb){o0=vec4(lit,a);}
#endif
`;
// Blades grow in tufts, fan outwards and bend in an arc, heavier ones until the tip hangs.
const GRASSVS=LOOK+`
layout(location=0)in vec4 a;uniform float uTile,uInner,uW,uSeg,uTall;uniform vec2 uMg;out vec3 vW,vN,vC;out float vT;out float vS;
void main(){float t=floor(float(gl_VertexID)/2.)/uSeg,s=float(gl_VertexID&1)*2.-1.;
  vec2 g=a.xy*uTile;g+=floor((uCam.xz-g)/uTile+.5)*uTile;float dc=length(g-uCam.xz);
  if(uPx>0.){vec4 q=uVP*vec4(g.x-uCam.x,.35-uCam.y,g.y-uCam.z,1.);float m=max(q.w,0.)+.9;if(q.w<-.9||abs(q.x)>m+uMg.x*.95||abs(q.y)>m+uMg.y*1.1||dc>uTile*.5||dc<uInner*.70){gl_Position=vec4(2.,2.,2.,1.);vW=vN=vC=vec3(0);vT=vS=0.;return;}}
  float r1=h21(g*7.13+1.),r2=h21(g*3.7+9.),r3=a.z,r4=a.w;float cs=uTile<8.?.13:uTile<30.?.20:.42;vec2 ci=floor(g/cs),tc=(ci+.5+(h22(ci+3.)-.5)*.8)*cs;float tr=h21(ci+11.),far=smoothstep(3.,14.,dc);
  vec2 off=g-tc;g=mix(g,tc,mix(.62,.12,far)*step(.18,r4));float patchy=fbm(g*.55+3.),big=fbm(g*.13+7.);
  float H=mix(.20,.60,patchy*1.2)*(.50+.55*r1)*(.62+.75*tr)*uTall*(.8+.5*big);float dg=lie(g);float ln=lane(g);H=max(H,.10*smoothstep(1.5,.4,dg));H=min(H,.055+.26*max(dg,0.)+.05*r2+smoothstep(.9,1.6,dg));H=mix(H,min(H,.10+.09*r1),ln);if(dg<.0)H*=mix(.55,.14,smoothstep(-.09,-.15,dg));float lay=smoothstep(.35,-.05,dg);
  float trail=abs(g.x+3.1+.22*sin(g.y*.8)+.05*g.y);H*=mix(.16,1.,smoothstep(.12,.5,trail+.2*(r2-.5)));
  H*=smoothstep(uTile*.5,uTile*.40,dc)*smoothstep(uInner*.72,uInner,dc+.001);
  bool thin=r4>.86;float w=uW*(thin?.34:.62+.75*r2)*(1.-pow(t,2.6))*(.62+.38*sin(min(t*2.6,1.57)));w=max(w,dc*uPx*.60*(1.-t*.85));w*=smoothstep(.01,.05,H);if(thin)H*=1.28;
  float an=atan(off.y,off.x)+(r3-.5)*2.6;vec2 dir=vec2(cos(an),sin(an));dir=normalize(dir+vec2(.35,-.12));
  float th=.05+.34*r2*r2+.10*tr+lay*(.5+.7*r1),ka=(thin?.25:.35+1.75*r3*r3)*(.6+.8*r1);float th1=th+ka*t;vec2 arc=vec2(cos(th)-cos(th1),sin(th1)-sin(th))/ka*H*1.12;
  vec3 p=vec3(g.x,ground(g),g.y);p.xz+=dir*arc.x;p.y+=arc.y;
  float tw=(r1-.5)*1.5*t;vec3 side0=vec3(-dir.y,0.,dir.x),tn=normalize(vec3(dir.x*sin(th1),cos(th1),dir.y*sin(th1))),up=cross(side0,tn);vec3 side=side0*cos(tw)+up*sin(tw);
  p+=side*s*w*.5;vN=normalize(cross(side,tn)*(1.-.35*far)+side*s*.62+vec3(0.,.9*far,0.));vW=p;vT=t;vS=s;
  vec3 c1=vec3(.034,.078,.016),c2=vec3(.088,.142,.026),c3=vec3(.40,.31,.17),c4=vec3(.030,.072,.034);
  vC=mix(mix(c1,c4,tr),c2,.15+.75*r2*(.5+big));float dry=smoothstep(.70,.98,r1*.55+tr*.30+patchy*.28);vC=mix(vC,c3,dry*(.25+.70*t));
  vC=mix(vC,c3*.9,(1.-dry)*smoothstep(.80,1.,t)*.45*step(.45,r3));vC*=(.80+.60*h21(g+tc))*mix(1.,.95+.75*fbm(g*.42+20.),far);vC=mix(vC,vec3(.27,.225,.115),far*smoothstep(.45,1.,t)*(.18+.5*smoothstep(.35,.7,big)));
  gl_Position=uVP*vec4(p-uCam,1.);}`;
const GRASSFS=LOOK+OUT+SURF+NEARP+`in vec3 vW,vN,vC;in float vT,vS;void main(){vec3 n=normalize(vN);vec3 v=normalize(uCam-vW);if(dot(n,v)<0.)n=-n;
  float px=length(fwidth(vW));vec3 c=vC*(1.+.16*sin(vS*22.)*smoothstep(.0012,.0002,px));float rib=exp(-vS*vS*70.);c*=1.+.28*rib*smoothstep(.0022,.0006,px);
  c*=plantTint(vW,5.,uTa);aux(vec4(vT,1,0,0),vec4(0));float dc=length(uCam-vW),fr=smoothstep(3.,14.,dc);float ao=mix(.05,1.,pow(smoothstep(0.,.92,vT),1.25-.35*fr));float sh=shadow(vW,n,.004);float nl=dot(n,uSunD);
  vec3 l=uSkyC*(.55+.45*n.y)*ao*.92+uGndC*.16*ao;vec3 sun=uSunC*sh*mix(.12,1.,ao);
  vec3 col=c*(l+sun*max(nl,0.)*.95);
  // sunlight through the blade: yellow-green and bright, which is what makes backlit grass glow
  float bk=max(-nl,0.)*.65+.35*pow(max(dot(-v,uSunD),0.),3.);col+=pow(c,vec3(.86))*vec3(1.05,1.30,.30)*sun*bk*(.95-.30*rib);
  vec3 h=normalize(v+uSunD);float sp=pow(max(dot(n,h),0.),46.);col+=sun*sp*.055*(1.-fr)+uSkyC*pow(1.-max(dot(n,v),0.),4.)*.035*ao;
  emit(haze(col,vW),1.,vW,n,5.,sqrt(c));}`;
const PLANTVS=LOOK+`
layout(location=0)in vec3 p0;layout(location=1)in vec3 n0;layout(location=2)in vec4 c0;layout(location=3)in vec4 a;uniform float uTile,uTall;out vec3 vW,vN;out vec4 vC;flat out float vR;
void main(){vec2 g=a.xy;if(uTile>0.){g*=uTile;g+=floor((uCam.xz-g)/uTile+.5)*uTile;}
  float R=h21(g*5.1+2.),R2=h21(g*2.3+7.);float an=a.z*6.2831,c=cos(an),s=sin(an);float sc=a.w*(.78+.45*R);
  float dg=lie(g);sc*=smoothstep(.02,.16,dg)*mix(.42,1.,smoothstep(.15,1.1,dg))*(1.-.80*lane(g));float dc=length(g-uCam.xz);if(uTile>0.)sc*=smoothstep(uTile*.5,uTile*.42,dc);
  vec3 p=p0*sc;p.xz+=vec2(cos(R2*40.),sin(R2*40.))*(uTall>0.?.05+.06*R:(R-.3)*.28)*p.y*p.y;p.xz=mat2(c,s,-s,c)*p.xz;vec3 n=n0;n.xz=mat2(c,s,-s,c)*n.xz;
  vW=p+vec3(g.x,ground(g)-.01,g.y);vN=n;vC=c0;vR=R;gl_Position=uVP*vec4(vW-uCam,1.);}`;
const PLANTFS=LOOK+OUT+SURF+NEARP+`in vec3 vW,vN;in vec4 vC;flat in float vR;void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);if(dot(n,v)<0.)n=-n;
  vec3 c=vC.rgb*(.8+.4*vR);float m=floor(vC.a+.5),ac=vC.a-m;c*=plantTint(vW,m>5.5?5.:m,ac);aux(vec4(ac,0,0,0),vec4(0));float ao=smoothstep(-.1,.55,vW.y-ground(vW.xz))*.8+.2;
  float sh=shadow(vW,n,.004),nl=dot(n,uSunD);vec3 sun=uSunC*sh;float tr=m>5.5?1.3:m>3.5&&m<4.5?.6:.4;
  vec3 col=c*(uSkyC*(.7+.3*n.y)*ao+uGndC*.15+sun*max(nl,0.)*.85)+c*c*2.2*sun*max(-nl,0.)*tr+c*sun*(m>5.5?.35*pow(max(dot(-v,uSunD),0.),3.):0.);
  emit(haze(col,vW),1.,vW,n,m>5.5?5.:m,sqrt(c));}`;
const GROUNDVS=LOOK+`layout(location=0)in vec2 a;out vec3 vW,vN;void main(){float r=length(a);vec2 g=a*mix(.6,1.,r)*r*110.+floor(uCam.xz);vec3 p=vec3(g.x,ground(g),g.y);float e=.05;vN=normalize(vec3(ground(g-vec2(e,0))-ground(g+vec2(e,0)),2.*e,ground(g-vec2(0,e))-ground(g+vec2(0,e))));vW=p;gl_Position=uVP*vec4(p-uCam,1.);}`;
const GROUNDFS=LOOK+OUT+`in vec3 vW,vN;void main(){vec3 n=normalize(vN);vec2 g=vW.xz;float f=fbm(g*9.),k=fbm(g*70.);n=normalize(n+vec3(n2(g*160.)-.5,0.,n2(g*160.+9.)-.5)*.7);
  vec3 c=mix(vec3(.050,.040,.028),vec3(.13,.105,.068),k);c=mix(c,vec3(.045,.065,.022),smoothstep(.35,.7,f)*.7);c=mix(c,mix(vec3(.070,.085,.030),vec3(.16,.135,.070),k)*(.5+.7*f),.75*smoothstep(1.3,.2,lie(g)));float d=length(vW-uCam);c=mix(c,mix(vec3(.050,.078,.022),vec3(.105,.100,.045),smoothstep(.3,.7,fbm(g*.13+7.)))*(.55+.7*k)*(.7+.6*f),smoothstep(3.,14.,d));
  float sh=shadow(vW,n,.01);float occ=mix(.36,.80,smoothstep(5.,24.,d));vec3 col=c*(uSkyC*.8*occ+uSunC*sh*max(dot(n,uSunD),0.)*occ);emit(haze(col,vW),1.,vW,vec3(0,1,0),5.,sqrt(c));}`;
// Trees at the edge of the meadow: crowns of leafy twigs, lit as rounded masses.
const TREEVS=LOOK+`layout(location=0)in vec4 p;layout(location=1)in vec4 q;layout(location=2)in vec4 n;layout(location=3)in vec4 a;out vec3 vW,vN;out vec2 vQ;out vec4 vD;flat out vec3 vC;
void main(){float c=cos(a.w*6.28),s=sin(a.w*6.28);mat2 m=mat2(c,s,-s,c);vec3 x=p.xyz,nn=n.xyz;float leaf=step(p.w,.5);vec3 e1=normalize(cross(nn,vec3(.13,.95,.31)+.6*(h33(x*17.)-.5))),e2=cross(nn,e1);
  if(leaf>.5)x+=(e1*q.x+e2*q.y)*q.z/a.z*mix(1.,1.35,h11(q.w*91.));x.xz=m*x.xz;nn=n.xyz;nn.xz=m*nn.xz;vW=vec3(a.x,ground(a.xy)-.2,a.y)+x*a.z;vN=nn;vQ=q.xy;vD=vec4(leaf,n.w,q.w,p.y);
  float r=h11(a.w*37.+a.x),r2=h11(a.w*91.+a.y);vC=mix(mix(vec3(.042,.082,.018),vec3(.070,.105,.024),r),vec3(.125,.118,.026),smoothstep(.62,1.,r2));gl_Position=uVP*vec4(vW-uCam,1.);}`;
const TREEFS=LOOK+OUT+`in vec3 vW,vN;in vec2 vQ;in vec4 vD;flat in vec3 vC;void main(){vec3 v=normalize(uCam-vW),n=normalize(vN),c;float ao=vD.y;aux(vec4(0),vec4(0));
  if(vD.x>.5){float d=9.;vec2 q=vQ;for(int k=0;k<7;k++){float f=float(k),sd=mod(f,2.)*2.-1.;vec2 b=k==6?vec2(0.,.62):vec2(sd*.38,-.72+.24*f);vec2 u=k==6?vec2(0.,1.):normalize(vec2(sd,.75));vec2 e=q-b;e=vec2(dot(e,vec2(u.y,-u.x)),dot(e,u));d=min(d,length(e*vec2(2.1,1.))-.34);}if(d>0.)discard;
    c=vC*(.62+.76*h11(vD.z*53.));n=normalize(n+.55*(h33(vec3(vD.z*71.,1.,2.))-.5)*2.);}
  else{c=vec3(.085,.070,.055)*(.6+.6*n2(vec2(vW.x*9.+vW.z*9.,vW.y*2.)));ao*=.8;}
  float nl=dot(n,uSunD);vec3 col=c*(uSkyC*(.50+.50*n.y)*ao*1.05+uGndC*.25*ao+uSunC*(max(nl*.75+.25,0.)*.78)*ao*ao);
  if(vD.x>.5)col+=pow(c,vec3(.88))*vec3(1.05,1.2,.32)*uSunC*max(dot(-v,uSunD)*.6+.4,0.)*.62*ao*ao;
  emit(haze(col,vW),1.,vW,n,5.,sqrt(c));}`;
const SKYFS=LOOK+`in vec2 uv;uniform vec3 uR,uU,uF;uniform vec2 uT;out vec4 o;void main(){vec2 q=uv*2.-1.;vec3 d=normalize(uF+uR*q.x*uT.x+uU*q.y*uT.y);o=vec4(pano(d,1.),1.);}`;

// ---- plant geometry -------------------------------------------------------
function mesh(){const v=[];return{v,tri(a,b,c,n,col){for(const p of[a,b,c])v.push(...p,...n,...col)},
  strip(pts,wid,side,col,ac=0){const cc=(c,x)=>[c[0],c[1],c[2],c[3]+x*ac];const sn=pts.slice(1).map((p,i)=>V.norm(V.cross(side,V.sub(p,pts[i])))),pn=pts.map((_,i)=>V.norm(V.add(sn[Math.max(0,i-1)],sn[Math.min(sn.length-1,i)])));for(let i=0;i<pts.length-1;i++){const f=i/(pts.length-1),g=(i+1)/(pts.length-1),w0=wid(f),w1=wid(g),A=pts[i],B=pts[i+1],n=pn[i],nb=pn[i+1];
    const a=V.add(A,V.mul(side,w0)),b=V.sub(A,V.mul(side,w0)),c=V.add(B,V.mul(side,w1)),d=V.sub(B,V.mul(side,w1));const c0=col(f),c1=col(g);const a0=cc(c0,w0),b0=cc(c0,-w0),c2=cc(c1,w1),d1=cc(c1,-w1);v.push(...a,...n,...a0,...b,...n,...b0,...c,...nb,...c2,...b,...n,...b0,...d,...nb,...d1,...c,...nb,...c2)}}}}
const stem=(m,h,r,c)=>{for(let k=0;k<3;k++){const an=k*2.094,s=[Math.cos(an),0,Math.sin(an)];m.strip([0,.33,.66,1].map(t=>[0,h*t,0]),t=>r*(1-.4*t),s,()=>c)}};
export function aster(R,fine,pal=[.33,.235,.60]){const m=mesh(),gr=[.055,.085,.030,5];stem(m,.78,.0016,gr);
  for(let i=0;i<9;i++){const an=i*2.4,y=.12+i*.065,l=.055+.03*R(),d=[Math.cos(an),0,Math.sin(an)];m.strip([0,.12,.25,.4,.55,.7,.82,.92,1].map(t=>[d[0]*l*t,y+l*(.55*t-.5*t*t),d[2]*l*t]),t=>.0065*Math.sin(Math.min(1,t*1.05+.12)*3)+.0003,[-d[2],0,d[0]],t=>[.05+.03*t,.095,.035,5],45)}
  const heads=[[0,.80,0]];for(let i=0;i<7;i++){const an=i*2.4+R(),r=.03+.05*R(),y=.72+.09*R();heads.push([Math.cos(an)*r,y,Math.sin(an)*r]);m.strip([[0,.62,0],[Math.cos(an)*r*.6,y-.05,Math.sin(an)*r*.6],heads.at(-1)],()=>.0008,[-Math.sin(an),0,Math.cos(an)],()=>gr)}
  // Each petal is two narrow halves meeting in a shallow fold, so it catches light like something curved.
  for(const h of heads){const tx=(R()-.5)*.9,tz=(R()-.5)*.9,N=17,pr=.0125+.0035*R();for(let i=0;i<N;i++){const an=i/N*6.283+R()*.20,d=[Math.cos(an),0,Math.sin(an)],sd=[-d[2],0,d[0]],dr=.34*R()-.08,L=pr*(.88+.2*R()),cu=.10+.5*R(),br=.80+.32*R(),K=fine?6:3;
      const wd=t=>(.00155*Math.pow(Math.sin(Math.min(1,.10+t*.84)*3.05),.62))*Math.sqrt(Math.max(0,1-t**7))+.00005,P=(t,s)=>{const q=L*t+.0022,w=wd(t),y=.0019+.0042*t-dr*.013*t*t-cu*.004*t*t*t+tx*d[0]*q+tz*d[2]*q+Math.abs(s)*w*.42;return[h[0]+d[0]*q+sd[0]*w*s,h[1]+y,h[2]+d[2]*q+sd[2]*w*s]},C=(t,s)=>[(pal[0]*br+.10*t)*(1-.14*(1-Math.abs(s))),(pal[1]*br+.085*t)*(1-.16*(1-Math.abs(s))),(pal[2]*br+(pal[2]>.3?.11:.01)*t)*(1-.08*(1-Math.abs(s))),4+s*100*wd(t)];
      for(const s of[-1,1])for(let k=0;k<K;k++){const a=1-(1-k/K)**1.7,b=1-(1-(k+1)/K)**1.7,q=[[a,0],[a,s],[b,0],[b,s]].map(([t,z])=>[P(t,z),C(t,z)]);let n=V.norm(V.cross(V.sub(q[1][0],q[0][0]),V.sub(q[2][0],q[0][0])));if(n[1]<0)n=V.mul(n,-1);const mid=V.norm(V.add(n,[0,.9,0])),N4=[mid,n,mid,n];for(const z of[0,1,2,1,3,2])m.v.push(...q[z][0],...N4[z],...q[z][1])}}
    const nf=fine?34:11;for(let i=0;i<nf;i++){const an=i*2.4,r=.0030*Math.sqrt((i+.5)/nf),c=[h[0]+Math.cos(an)*r,h[1]+.0019-.0014*(r/.003)**2+(tx*Math.cos(an)+tz*Math.sin(an))*r,h[2]+Math.sin(an)*r],w=fine?.00042:.00072,H=.0011+.0006*R(),y=.75+.4*R();const sd=fine?5:3;for(let k=0;k<sd;k++){const a=k*6.2832/sd,b=a+6.2832/sd,A=[Math.cos(a),0,Math.sin(a)],B=[Math.cos(b),0,Math.sin(b)],lo=(D)=>[c[0]+D[0]*w,c[1],c[2]+D[2]*w],up=D=>[c[0]+D[0]*w*.8,c[1]+H*.75,c[2]+D[2]*w*.8],tp=[c[0],c[1]+H,c[2]],nA=V.norm([A[0],.5,A[2]]),nB=V.norm([B[0],.5,B[2]]),k0=[.34*y,.17*y,.012,4],k1=[.62*y,.38*y,.03,4],k2=[.78*y,.50*y,.06,4];
        m.v.push(...lo(A),...nA,...k0,...lo(B),...nB,...k0,...up(A),...nA,...k1,...lo(B),...nB,...k0,...up(B),...nB,...k1,...up(A),...nA,...k1,...up(A),...nA,...k1,...up(B),...nB,...k1,...tp,0,1,0,...k2)}}}
  return new Float32Array(m.v)}
function plume(R,H,len,fluff,col,sc,n){const m=mesh(),base=H-len*.15,big=fluff>.03,nod=big?.13+.09*R():.0,bend=y=>{const q=Math.max(0,(y-H*.62)/(H*.55));return nod*q*q*1.5};
  for(let k=0;k<3;k++){const an=k*2.094;m.strip([0,.3,.6,.75,.88,1,1.12].map(t=>[bend(t*H),t*H-bend(t*H)*.35,0]),t=>.0017*(1-.5*t),[Math.cos(an),0,Math.sin(an)],()=>sc)}
  for(let i=0;i<n;i++){const t=Math.pow(R(),.85),an=R()*6.283,y=base+len*t,pr=Math.pow(Math.sin(Math.min(1,t*.90+.10)*3.02),.8),l=(big?.115:fluff*1.5)*(.50+.75*R())*(.30+.70*pr),d=[Math.cos(an),0,Math.sin(an)],k=.62+.5*R(),out=(big?.34:.30)*(1-.60*t),dr=big?.42:.10,sw=big?.42*l:0,bx=bend(y);
    const pt=u=>[bx+d[0]*l*(out*Math.sin(u*1.7)+.10*u)+sw*u*u,y-bx*.35+l*(u*1.05-dr*u*u*u),d[2]*l*(out*Math.sin(u*1.7)+.10*u)];
    m.strip([0,.35,.7,1].map(pt),u=>(big?.0019:.0011)*(1-.75*u*u)*(.6+.4*Math.min(1,u*4)),[-d[2],.15,d[0]],u=>{const q=k*(.50+.62*u);return[col[0]*q,col[1]*q,col[2]*q,6]})}
  for(let i=0;i<6;i++){const an=R()*6.28,l=(big?.55:.24)*(.7+.6*R()),y=.04+(big?.10:.11)*i,d=[Math.cos(an),0,Math.sin(an)];m.strip([0,.15,.3,.45,.6,.75,.9,1].map(t=>[d[0]*l*t*.8,y+l*(1.35*t-1.35*t*t),d[2]*l*t*.8]),t=>(big?.0042:.0028)*(1-t*t*.95),[-d[2],0,d[0]],()=>[sc[0]*.55,sc[1]*.85,sc[2]*.75,5])}
  return new Float32Array(m.v)}
function herb(R){const m=mesh();stem(m,.55,.0018,[.05,.07,.03,5]);for(let i=0;i<34;i++){const an=i*2.4,y=.06+.5*i/34,l=(.085-.05*i/34)*(.7+.6*R()),d=[Math.cos(an),0,Math.sin(an)],k=.7+.6*R();
  m.strip([0,.08,.18,.3,.42,.55,.68,.8,.9,.96,1].map(t=>[d[0]*l*t,y+l*(.8*t-.75*t*t),d[2]*l*t]),t=>l*.17*Math.sin(Math.min(1,t*.97+.05)*3.05)+.0002,[-d[2],.12,d[0]],t=>[.045*k,.085*k,.034*k,5],1.8/l)}return new Float32Array(m.v)}

// A crown is a handful of rounded masses; twigs sit near their surface, darker the deeper they are.
function tree(R,o){const v=[],ix=[],blobs=[];for(let i=0;i<o.blobs;i++){const u=i/(o.blobs-1||1),an=i*2.4+R(),y=o.lo+(1-o.lo)*u*.86,rr=o.w*Math.sin(Math.min(1,.22+u*.85)*2.9)*(i?.62:.2);blobs.push([Math.cos(an)*rr*(.7+.7*R()),y+(R()-.5)*.10,Math.sin(an)*rr*(.7+.7*R()),o.w*(.30+.34*R())*(1-.35*u)])}
  for(let i=0;i<o.n;i++){const b=blobs[Math.floor(R()*blobs.length)],z=R()*2-1,an=R()*6.283,h=Math.sqrt(1-z*z),d=[Math.cos(an)*h,z,Math.sin(an)*h],r=Math.pow(R(),.36)*(1+.22*Math.sin(an*3+z*5+b[1]*20)+.16*Math.sin(an*8-z*9+b[0]*30))*(R()<.10?1.10:1),p=[b[0]+d[0]*b[3]*r,b[1]+d[1]*b[3]*.82*r,b[2]+d[2]*b[3]*r];if(p[1]<.02)continue;
    let deep=-1;for(const q of blobs){const l=Math.hypot(p[0]-q[0],(p[1]-q[1])/.82,p[2]-q[2])/q[3];deep=Math.max(deep,1-l)}if(deep<-.03-.05*R())continue;deep=Math.max(deep,0);const ao=(.22+.78*Math.exp(-deep*3.4))*(.62+.38*Math.min(1,(p[1]-o.lo*.6)/.55)),n=V.norm([d[0]+p[0]*.8,d[1]*.8+.25,d[2]+p[2]*.8]),s=o.s*(.7+.6*R()),id=R();
    const b0=v.length/12;ix.push(b0,b0+1,b0+2,b0+2,b0+1,b0+3);for(const[x,y]of[[-1,-1],[1,-1],[-1,1],[1,1]])v.push(...p,0,x,y,s,id,...n,ao)}
  const limb=(a,b,r0,r1)=>{const d=V.norm(V.sub(b,a)),e=V.norm(V.cross(d,[.3,.2,.9])),f=V.cross(d,e);for(let k=0;k<5;k++){const c=[k,k+1].map(i=>{const t=i*1.2566;return V.add(V.mul(e,Math.cos(t)),V.mul(f,Math.sin(t)))}),q=(m,p,r)=>[...V.add(p,V.mul(m,r)),1,0,0,0,0,...m,.7];const A=q(c[0],a,r0),B=q(c[1],a,r0),C=q(c[1],b,r1),D=q(c[0],b,r1);const b0=v.length/12;ix.push(b0,b0+1,b0+2,b0,b0+2,b0+3);v.push(...A,...B,...C,...D)}};
  if(o.trunk){limb([0,0,0],[.01,.55,.01],o.trunk,o.trunk*.6);for(const b of blobs)limb([.006,.22+.3*R(),.006],[b[0]*.8,b[1],b[2]*.8],o.trunk*.45,o.trunk*.12)}
  return{v:new Float32Array(v),ix:new Uint32Array(ix)}}
const PN=21,CG=12;// picking reads a small square of pixels
export class World{
  async load(G,progress){
    const gl=this.gl=G.gl;this.G=G;const img=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})};
    const back=await img('assets/backdrop.jpg');progress(.2);this.tPano=G.tex(0,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,back,{mip:1});
    const both=(vs,fs,n)=>[G.prog(vs,fs,n),G.prog(vs,'#define PICK\n'+fs,n+'-pick')];
    this.P={grass:both(GRASSVS,GRASSFS,'grass'),tree:both(TREEVS,TREEFS,'tree'),plant:both(PLANTVS,PLANTFS,'plant'),ground:both(GROUNDVS,GROUNDFS,'ground')};
    const e='void main(){}';this.S={grass:G.prog(GRASSVS,e,'s-grass'),plant:G.prog(PLANTVS,e,'s-plant')};
    this.sky=G.prog(FULLVS.replace('*2.-1.,0,1)','*2.-1.,1,1)'),SKYFS,'sky');this.build();progress(.4);await new Promise(r=>setTimeout(r));const{Figure}=await import('./figure.js');this.she=new Figure();await this.she.load(G,PLANTFS,both);this.spots=this.she.h.spots;progress(.8);
    this.sm=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.sm);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT32F,2048,2048,0,gl.DEPTH_COMPONENT,gl.FLOAT,null);
    for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.sm,0);gl.drawBuffers([gl.NONE]);
    this.pk=G.target(PN,PN,4,gl.RGBA32F);const d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT32F,PN,PN);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);progress(1)}
  build(){const G=this.G,R=rng(11);
    // Blades are stored patch by patch (CG x CG per tile), so patches outside the picture are never sent.
    const blades=m=>{const R=rng(501+m);const a=new Float32Array(m*CG*CG*4);let q=0;for(let y=0;y<CG;y++)for(let x=0;x<CG;x++)for(let i=0;i<m;i++){a[q++]=(x+R())/CG;a[q++]=(y+R())/CG;a[q++]=R();a[q++]=R()}const b=G.buf(a);return{b,v:G.vao([[0,b,4,0,0,1]])}};
    const dn=this.dn=matchMedia('(pointer:coarse)').matches?.5:1,bl=n=>{const m=Math.round(n*dn/CG/CG);return{...blades(m),m}};
    this.grass=[{...bl(120000),tile:6.5,inner:0,w:.0050,seg:9,tall:1,sh:1},{...bl(150000),tile:22,inner:2.7,w:.0075,seg:5,tall:1.03,sh:0},{...bl(170000),tile:80,inner:9,w:.017,seg:3,tall:1.12,sh:0}];
    const plant=(data,inst,tile,sh,big)=>{const d=G.buf(data),b=G.buf(inst);return{big,b,a:inst,o:new Float32Array(inst.length),v:G.vao([[0,d,3,40,0],[1,d,3,40,12],[2,d,4,40,24],[3,b,4,0,0,1]]),n:data.length/10,c:inst.length/4,tile,sh}};
    const inst=(n,f)=>{const a=[];for(let i=0;i<n;i++)a.push(...f(i));return new Float32Array(a)},any=(n,s)=>inst(n,()=>[R(),R(),R(),s*(.85+.3*R())]);
    const silver=[.50,.395,.30],straw=[.44,.31,.17];
    this.plants=[plant(aster(rng(3)),any(260,.92),9,1),plant(aster(rng(8)),any(300,.86),14,1),plant(aster(rng(31),0,[.66,.66,.60]),any(150,.72),12,1),plant(aster(rng(57),0,[.72,.44,.03]),any(170,.58),13,1),plant(herb(rng(5)),any(420,1),11,1),plant(herb(rng(6)),any(500,1.25),20,0),
      plant(plume(rng(4),1.0,.16,.018,straw,[.30,.22,.11,5],260),any(120,.95),10,1),plant(plume(rng(14),.86,.13,.013,[.5,.36,.22],[.28,.22,.12,5],220),any(150,1),15,1),
      plant(plume(rng(9),1.75,.40,.075,silver,[.32,.27,.15,5],620),inst(420,()=>{const x=1.8+R()*15,z=-4.5-R()*13;return[x+z*.1,z,R(),.80+.36*R()]}),0,1,1),
      plant(plume(rng(19),1.6,.36,.07,silver,[.32,.27,.15,5],480),inst(380,()=>{const a=R()*6.28,r=9+R()*16;return[Math.cos(a)*r,Math.sin(a)*r,R(),.8+.35*R()]}),0,0,1)];
    // Trees stand outside the part you can fly in: shrubs in front, tall ones behind.
    const wood=(o,n,r0,r1,h0,h1)=>{const d=tree(R,{...o,n:Math.round(o.n*dn)}),b=G.buf(d.v),a=[];for(let i=0;i<n;i++){const an=(i+R()*.9)/n*6.283,r=r0+(r1-r0)*R();a.push(Math.cos(an)*r,Math.sin(an)*r,h0+(h1-h0)*R(),R())}const A=new Float32Array(a),ib=G.buf(A);return{a:A,o:new Float32Array(A.length),b:ib,v:G.vao([[0,b,4,48,0],[1,b,4,48,16],[2,b,4,48,32],[3,ib,4,0,0,1]],d.ix),n:d.ix.length,c:n}};
    this.trees=[wood({blobs:17,lo:.24,w:.42,n:17000,s:.128,trunk:.022},34,50,64,9,14),wood({blobs:19,lo:.18,w:.30,n:15000,s:.12,trunk:.016},40,47,66,10,16),wood({blobs:14,lo:.10,w:.50,n:10500,s:.10,trunk:.02},38,45,56,5,8.5),wood({blobs:12,lo:.16,w:.85,n:4600,s:.085},110,41.5,49,1.4,3.4)];
    const gN=150,gv=[],gi=[];for(let y=0;y<=gN;y++)for(let x=0;x<=gN;x++)gv.push(x/gN*2-1,y/gN*2-1);for(let y=0;y<gN;y++)for(let x=0;x<gN;x++){const i=y*(gN+1)+x;gi.push(i,i+1,i+gN+1,i+1,i+gN+2,i+gN+1)}this.gnd={v:G.vao([[0,G.buf(new Float32Array(gv)),2]],new Uint32Array(gi)),n:gi.length};}
  each(set,k,common,shadow,only){const gl=this.gl,T=P=>P.use().set(common).tex('uPano',0,this.tPano).tex('uShadow',1,shadow?null:this.sm),g=n=>k===null?set[n]:set[n][k];let P;
    if(only!=='plants')this.she.each(shadow?this.she.S:this.she.P,k,T,shadow,1,common);if(only==='she')return;
    P=T(g('plant'));const C=common.uCam,see=this.seer(shadow,k,C);for(const p of this.plants){if(shadow&&!p.sh)continue;const n=this.keep(p,C,see,p.big?1.1:.75);if(!n)continue;P.set({uTile:p.tile,uTall:p.big?1:0});gl.bindVertexArray(p.v);gl.drawArraysInstanced(gl.TRIANGLES,0,p.n,n)}
    P=T(g('grass'));for(const b of this.grass){if(shadow&&!b.sh)continue;P.set({uTile:b.tile,uInner:b.inner,uW:b.w*(shadow?1.5:1),uSeg:b.seg,uTall:b.tall});gl.bindVertexArray(b.v);gl.bindBuffer(gl.ARRAY_BUFFER,b.b);const t=b.tile,cs=t/CG,rr=cs*.71+.95;
      for(let i=0;i<CG*CG;i++){let x=(i%CG+.5)*cs-C[0],z=(Math.floor(i/CG)+.5)*cs-C[2];x-=Math.floor(x/t+.5)*t;z-=Math.floor(z/t+.5)*t;const l=Math.hypot(x,z);if(l>t*.5+cs*.71||l+cs*.71<b.inner*.7)continue;
        const ex=Math.abs(x)>t/2-cs/2,ez=Math.abs(z)>t/2-cs/2,x2=x-Math.sign(x)*t,z2=z-Math.sign(z)*t;if(!(see(x,z,rr)||ex&&see(x2,z,rr)||ez&&see(x,z2,rr)))continue;gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,i*b.m*16);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,b.seg*2+2,shadow?b.m>>1:b.m)}}
    if(!shadow){P=T(g('tree'));for(const t of this.trees){const n=this.keep(t,C,see,9);if(n){gl.bindVertexArray(t.v);gl.drawElementsInstanced(gl.TRIANGLES,t.n,gl.UNSIGNED_INT,0,n)}}}
    if(!shadow){P=T(g('ground'));gl.bindVertexArray(this.gnd.v);gl.drawElements(gl.TRIANGLES,this.gnd.n,gl.UNSIGNED_INT,0)}}
  // Can something r metres wide, x and z metres from the camera, matter for this picture (or for its shadows)?
  seer(shadow,k,C){if(shadow){const x0=this.sc[0]-C[0],z0=this.sc[2]-C[2],R=this.scr*1.5+.3;return(x,z,r)=>Math.hypot(x-x0,z-z0)<R+r}
    const F=this.fwd;if(k===1||!F||F.up)return()=>true;return(x,z,r)=>{const f=x*F.f[0]+z*F.f[2],s=Math.abs(x*F.r[0]+z*F.r[2]);return f>-r&&s<Math.max(f,0)*F.t+r*F.q}}
  keep(t,C,see,r){let n=0;const a=t.a,T=t.tile;for(let i=0;i<t.c;i++){let x=a[i*4],z=a[i*4+1];if(T){x*=T;z*=T;x-=C[0];z-=C[2];x-=Math.floor(x/T+.5)*T;z-=Math.floor(z/T+.5)*T;if(x*x+z*z>T*T*.25)continue}else{x-=C[0];z-=C[2]}if(see(x,z,r)){for(let q=0;q<4;q++)t.o[n*4+q]=a[i*4+q];n++}}
    if(n){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,t.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,t.o,0,n*4)}return n}
  common(cam,light){return{uCam:cam,uSunD:light.dir,uSunC:light.sun,uSkyC:light.sky,uGndC:light.gnd,uSoft:light.soft}}
  shadows(cam,focus,light,jd){const gl=this.gl,f=V.mul(jd,-1),r=V.norm(V.cross(f,[0,1,0.001])),u=V.cross(r,f),sc=focus.r;this.sc=focus.c;this.scr=sc;const o=V.sub(this.sc,V.mul(f,12));this.scam=o;
    this.svp=mul4(ortho(sc,sc,.5,26),viewRot(r,u,f));gl.bindFramebuffer(gl.FRAMEBUFFER,this.sf);gl.viewport(0,0,2048,2048);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    // Vertex shaders subtract uCam; shift the light matrix so plants still wrap around the real camera.
    const T=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,cam[0]-o[0],cam[1]-o[1],cam[2]-o[2],1]);
    this.each(this.S,null,{...this.common(cam,light),uVP:mul4(this.svp,T),uPx:0},true)}
  draw(fb,w,h,cam,B,fov,near,light,j,tg){const gl=this.gl,as=w/h;this.fwd={f:B.f,r:B.r,t:Math.tan(fov/2)*as/Math.max(.3,Math.hypot(B.f[0],B.f[2])),up:Math.abs(B.f[1])>.8};{const h=Math.hypot(B.f[0],B.f[2])||1,q=Math.max(.2,h-Math.abs(B.f[1])*Math.tan(fov/2));this.fwd.f=[B.f[0]/h,0,B.f[2]/h];this.fwd.t=Math.tan(fov/2)*as/q;this.fwd.q=Math.hypot(1,this.fwd.t)}gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const vp=mul4(persp(fov,as,near,260,j.x,j.y,j.sx,j.sy),viewRot(B.r,B.u,B.f)),t=Math.tan(fov/2);
    this.each(this.P,0,{...this.common(cam,light),...tg,uLod:light.lod??1,uMv:light.mv?1:0,uVP:vp,uSVP:this.svp,uSCam:this.scam,uPx:2*t/h,uMg:[1/(t*as),1/t],uR:B.r,uU:B.u,uF:B.f,uRes:[w,h],uRay:[t*as,t,j.x*t*as+j.sx,j.y*t+j.sy]},false);
    gl.depthFunc(gl.LEQUAL);this.sky.use().set({...this.common(cam,light),uR:B.r,uU:B.u,uF:B.f,uT:[t*as,t]}).tex('uPano',0,this.tPano);this.G.full();gl.depthFunc(gl.LESS)}
  // What is along direction d? Reads a small window so the nearest pixel of a wanted material can be chosen,
  // and so the surface's own coordinates can be differentiated around the hit.
  pick(cam,B,fov,d,h,light,o={}){const gl=this.gl,t=Math.tan(fov/2),r=V.norm(V.cross(d,B.u)),u=V.cross(r,d),e=PN*t/h;
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.pk.f);gl.viewport(0,0,PN,PN);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.clearBufferfv(gl.COLOR,0,[-1,0,0,0]);for(let i=1;i<4;i++)gl.clearBufferfv(gl.COLOR,i,[0,0,0,0]);gl.clear(gl.DEPTH_BUFFER_BIT);
    this.each(this.P,1,{...this.common(cam,light),uVP:mul4(persp(2*Math.atan(e),1,o.near||.004,260),viewRot(r,u,d)),uSVP:this.svp,uSCam:this.scam,uPx:2*t/h,uMg:[1/e,1/e],uR:r,uU:u,uF:d,uRes:[PN,PN],uRay:[e,e,0,0],uTw:0,uRef:o.ref??1},false,o.only);
    const A=[0,1,2,3].map(i=>{const a=new Float32Array(PN*PN*4);gl.readBuffer(gl.COLOR_ATTACHMENT0+i);gl.readPixels(0,0,PN,PN,gl.RGBA,gl.FLOAT,a);return a});gl.readBuffer(gl.COLOR_ATTACHMENT0);
    const m=(PN-1)/2,mat=k=>Math.round(A[0][k*4+1]),ok=k=>A[0][k*4]>0,at=k=>{const x=k%PN,y=(k-x)/PN,v=V.norm(V.add(d,V.add(V.mul(r,(x-m)*2*t/h),V.mul(u,(y-m)*2*t/h))));return V.mul(v,A[0][k*4])};
    let c=m*PN+m;if(!ok(c)||(o.want&&mat(c)!==o.want)){let b=1e9,q=-1;for(let k=0;k<PN*PN;k++)if(ok(k)&&(!o.want||mat(k)===o.want)){const x=k%PN-m,y=(k-k%PN)/PN-m,z=x*x+y*y;if(z<b){b=z;q=k}}if(q>=0)c=q;else if(!ok(c))return null}
    const g=(i,k=c)=>[A[i][k*4],A[i][k*4+1],A[i][k*4+2],A[i][k*4+3]],M=mat(c),n=V.norm([A[0][c*4+2],A[0][c*4+3],A[1][c*4]]),o2=g(2),rel=M===6?o2.slice(0,3):at(c),nb=[],lim=PN*2*t/h*A[0][c*4]*2;
    if(M!==6)for(let k=0;k<PN*PN;k++)if(k!==c&&mat(k)===M){const w=V.sub(at(k),rel),kn=[A[0][k*4+2],A[0][k*4+3],A[1][k*4]];if(V.len(w)<lim&&V.dot(kn,n)>.8)nb.push([w,V.sub(g(2,k),o2)])}
    return{d:V.len(rel),mat:M,n,col:[A[1][c*4+1]**2,A[1][c*4+2]**2,A[1][c*4+3]**2],p:V.add(cam,rel),q:o2,k:g(3),nb}}
}
