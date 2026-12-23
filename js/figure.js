// How she looks: skin, eyes, cloth, hair, flowers, and the soft contact shadows between them.
import {V,rng,mul4,viewRot,ortho,NOISE} from './gl.js';
import {LOOK,OUT,aster} from './world.js';
import {SURF,EYEG} from './surface.js';
import {loadHuman,build,NP,EYE} from './human.js';
const BODYVS=LOOK+`layout(location=0)in vec3 p;layout(location=1)in vec3 r;layout(location=2)in vec3 n;layout(location=3)in vec3 ao;out vec3 vW,vN,vR;out vec3 vA;void main(){vW=p;vN=n;vR=r;vA=ao;gl_Position=uVP*vec4(p-uCam,1.);}`;
const CUT=`float sleeve(vec3 r){return dot(vec3(abs(r.x),r.yz)-vec3(.328,1.153,.026),vec3(.520,-.567,.639));}// distance along the forearm
float neckline(vec3 r){float x=abs(r.x);return r.z>0.?mix(1.318,1.405,smoothstep(.0,.085,x))+.012*smoothstep(.05,0.,x):1.400+.004*smoothstep(.0,.06,x);}
bool cut(vec3 r){return (abs(r.x)<.15&&r.y>neckline(r))||sleeve(r)>.155;}`;
// Tilt a normal by a height field H (mm) known at this pixel and at its right and upper neighbours.
const DF=`vec3 relief(vec3 n,vec3 w,float h,float hx,float hy,float k){vec3 dx=dFdx(w)*1000.,dy=dFdy(w)*1000.;vec3 a=cross(dy,n),b=cross(n,dx);float det=dot(dx,a);return normalize(abs(det)*n-sign(det)*k*((hx-h)*a+(hy-h)*b)+n*1e-12);}
`;
const SKINFS=LOOK+OUT+CUT+SURF+DF+`in vec3 vW,vN,vR;in vec3 vA;
#define AO clamp(vA,0.,1.)
uniform vec3 uNc[5],uNa[5],uNd[5];
float gs(vec3 p,vec3 c,vec3 r){vec3 d=(p-c)/r;return exp(-dot(d,d));}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
float under(vec3 r){return .11*n3(r*.30)+.060*n3(r*.75+4.)+.022*n3(r*1.9+8.);}
void main(){vec3 r=vR,n=normalize(vN),v=normalize(uCam-vW),g0=n;float px=max(length(dFdx(vW)),length(dFdy(vW))),pm=px*1000.;float ax=abs(r.x);vec3 s=vec3(ax,r.yz),rm=(r-vec3(0,1.55,.1))*1000.;
  float hd=step(1.415,r.y)*step(ax,.13),hand=smoothstep(.395,.42,ax);
  // --- pigment: blood, melanin and the yellow of fat vary on their own scales
  float mo=fbm3(r*70.),mo2=fbm3(r*260.+3.),bl=fbm3(r*140.+9.);vec3 c=vec3(.535,.335,.245);c*=.90+.20*mo;c=mix(c,vec3(.520,.262,.195),smoothstep(.42,.72,bl)*.42);c=mix(c,vec3(.56,.385,.270),smoothstep(.50,.75,mo2)*.30);
  float red=hd*(.80*gs(s,vec3(.043,1.541,.12),vec3(.024,.019,.05))+.95*gs(s,vec3(.0,1.537,.163),vec3(.014,.012,.02))+.55*gs(s,vec3(.015,1.530,.145),vec3(.007,.010,.02))+.35*gs(s,vec3(0.,1.470,.14),vec3(.014,.010,.03))+.28*gs(s,vec3(0.,1.60,.14),vec3(.03,.02,.03))+.85*smoothstep(.070,.080,ax)*step(1.50,r.y));
  red+=hand*(.40+.5*smoothstep(.45,.62,fbm3(r*60.+3.)))+.30*(1.-hd)*(1.-hand)*mo+(1.-hd)*.35*smoothstep(1.30,1.38,r.y)*step(ax,.12)*fbm3(r*45.);c=mix(c,vec3(.470,.165,.125),clamp(red*(.45+1.0*bl),0.,1.)*.50);
  float lid=gs(s,vec3(.0305,1.5755,.125),vec3(.018,.0060,.03)),und=gs(s,vec3(.026,1.5555,.125),vec3(.015,.0050,.03));c=mix(c,vec3(.40,.200,.165),hd*lid*.55);c=mix(c,vec3(.36,.200,.200),hd*und*.42);
  float rim=length(s-vec3(${EYE.join(',')}));c=mix(c,vec3(.44,.155,.130),hd*smoothstep(.0188,.0170,rim)*.70);c=mix(c,vec3(.085,.035,.022),hd*smoothstep(.0192,.0176,rim)*smoothstep(1.5700,1.5725,r.y)*.85);
  float fm=hd*clamp(1.10*gs(s,vec3(.024,1.548,.14),vec3(.044,.022,.07))+.50*gs(s,vec3(.0,1.61,.13),vec3(.06,.035,.07))+.35*gs(s,vec3(.03,1.49,.12),vec3(.05,.03,.08))+.20,0.,1.)+(1.-hd)*mix(.62,.45,hand);fm*=.78+.7*smoothstep(.35,.62,fbm3(r*38.+2.));
  float fk=freck(rm,min(fm,1.));c=mix(c,c*vec3(.62,.41,.27),fk*.72);c*=mix(vec3(1.),vec3(.90,.80,.72),hd*.55*smoothstep(.44,.66,fbm3(r*430.))*min(fm*1.3,1.));
  // --- lips
  float lx=min(ax/.0252,1.),up=mix(1.5128-.0014*exp(-pow(ax/.0028,2.)),1.5050,pow(lx,1.7)),lo=mix(1.4935,1.5048,pow(lx,2.6));float edge=min(up-r.y,r.y-lo)+.0009*(mo2-.5);float lip=hd*step(.10,r.z)*smoothstep(-.0010,.0016,edge)*smoothstep(1.02,.86,ax/.0252);
  float seam=exp(-pow((r.y-(1.5043-.0002*sin(ax*300.)))/.0010,2.));vec3 lc=mix(vec3(.455,.190,.170),vec3(.385,.142,.132),smoothstep(1.5035,1.507,r.y));lc*=.84+.32*n3(vec3(rm.x*1.5,rm.y*.18,rm.z));lc=mix(lc,vec3(.13,.030,.028),seam*.85);c=mix(c,lc,lip*.86);if(hd>.5&&r.z<.131-.10*max(ax-.018,0.)&&r.z>.05&&r.y>1.492&&r.y<1.512&&ax<.024)c=mix(c,vec3(.10,.022,.020),.8);
  c*=1.-.62*hd*step(.10,r.z)*gs(s,vec3(.0250,1.5051,.134),vec3(.0030,.0017,.012));
  float nos=hd*clamp(1.6*gs(s,vec3(.0070,1.5290,.146),vec3(.0045,.0036,.010)),0.,1.)*smoothstep(.0,-.35,g0.y);c=mix(c,vec3(.085,.022,.016),nos*.75);
  float hz=r.z,hl=hz<-.05?1.489:hz<-.02?mix(1.492,1.512,(hz+.05)/.03):hz<.004?mix(1.512,1.545,(hz+.02)/.024):hz<.03?mix(1.545,1.588,(hz-.004)/.026):hz<.066?mix(1.588,1.578,(hz-.03)/.036):hz<.082?mix(1.578,1.603,(hz-.066)/.016):hz<.115?mix(1.603,1.630,(hz-.082)/.033):mix(1.630,1.634,(hz-.115)/.015);
  float sc=hd*smoothstep(-.004,.014,r.y-hl+.010*(n3(rm*.5)-.5))*(1.-smoothstep(.071,.075,ax)*step(r.y,1.592)*step(-.02,hz)*step(hz,.05));{float pt=.013+.0045*sin(r.z*95.);c=mix(c,mix(vec3(.170,.062,.028),vec3(.27,.125,.080),smoothstep(.0017,.0004,abs(r.x-pt))*step(.02,r.z)),sc*.90);}
  float bu=clamp((ax-.0128)/.0375,0.,1.),bm=1.5800+.0060*sin(min(1.,bu*1.25)*1.5708)-.0062*smoothstep(.60,1.,bu);float br=hd*step(.08,r.z)*smoothstep(.0060*(1.-bu*.60),.0006,abs(r.y-bm))*smoothstep(.0105,.016,ax)*smoothstep(.0525,.046,ax);c=mix(c,c*vec3(.60,.40,.29),br*.52);
  // --- nails
  float nail=0.,ngr=0.;vec2 nq=vec2(0);if(ax>.44)for(int i=0;i<5;i++){vec3 d=s-uNc[i];float al=dot(d,uNa[i]),up_=dot(d,uNd[i]);vec3 sd=cross(uNa[i],uNd[i]);float ac=dot(d,sd);if(up_<-.0030)continue;float w=i==0?.0060:i==4?.0040:.0050,l=i==0?.0068:i==4?.0050:.0062;vec2 q=vec2(ac/w,al/l);float e=pow(pow(abs(q.x),3.2)+pow(abs(q.y),3.2),1./3.2);float m=smoothstep(1.03,.97,e);if(m>nail){nail=m;nq=q;}ngr=max(ngr,exp(-pow((e-1.04)/.07,2.)));}
  if(nail>0.){vec3 nc=vec3(.60,.335,.285);nc=mix(nc,vec3(.66,.46,.41),smoothstep(-.55,-.75,nq.y+.25*nq.x*nq.x));nc=mix(nc,vec3(.70,.60,.52),smoothstep(.74,.80,nq.y-.18*nq.x*nq.x));c=mix(c,nc,nail);}c*=1.-.35*ngr*(1.-nail);
  // --- relief: soft unevenness seen from afar, pores and furrows from close by
  vec2 kk=vec2(lip,hd*(.45+.75*gs(s,vec3(.016,1.545,.14),vec3(.028,.025,.06)))+(1.-hd)*.25);float f0=smoothstep(2.4,.7,pm)*(1.-sc)*(1.-nail),f=smoothstep(.70,.16,pm)*(1.-sc)*(1.-nail);float cav=0.;
  if(f0>0.){vec3 rx=dFdx(rm),ry=dFdy(rm);float a=under(rm),b=under(rm+rx),d=under(rm+ry);if(f>0.){float h=skinH(rm,kk);a+=f*h;b+=f*skinH(rm+rx,kk);d+=f*skinH(rm+ry,kk);cav=f*clamp((.028-h)*15.,-.5,1.3);}n=relief(n,vW,a,b,d,f0);c*=1.-vec3(.15,.21,.24)*cav*(1.-lip);}
  // --- light
  vec3 L=uSunD,h=normalize(v+L);float sh=shadow(vW,g0,.0035)*mix(1.,smoothstep(.12,.50,dot(g0,L)),hd*step(.03,r.z)),ao=max(AO.x,.02),nv=max(dot(n,v),.03),sk=AO.y;
  // Red light travels furthest under the skin, so it wraps around the shadow edge and softens the relief.
  vec3 nr=normalize(mix(n,g0,.80)),ng=normalize(mix(n,g0,.45));vec3 nl=vec3(dot(nr,L),dot(ng,L),dot(n,L));vec3 wr=vec3(.34,.13,.07);vec3 dif=max((nl+wr)/(1.+wr),0.);dif*=dif*.30+.70;vec3 sh3=vec3(pow(sh,.50),pow(sh,.92),pow(sh,1.10));
  float ear=hd*smoothstep(.0705,.078,ax);vec3 trans=vec3(.80,.13,.05)*(ear*.60+hand*.12)*pow(max(dot(-v,L)*.5+.5,0.),2.)*max(-nl.x+.2,0.);
  vec3 ao3=pow(vec3(ao),vec3(.70,1.05,1.20));vec3 amb=uSkyC*(.66+.34*n.y)*.36*ao3+uGndC*.75*max(.45-.55*n.y,0.)*mix(ao,1.,.35)+uSunC*vec3(.050,.040,.022)*ao3;
  float ky=clamp(vA.z,0.,1.2),kd=clamp((dot(mix(n,g0,.25),KEY)+.55)/(dot(g0,KEY)+.55),.4,1.7);vec3 key=uSkyC*vec3(1.24,1.05,.88)*1.24;vec3 ky3=pow(vec3(ky),vec3(.80,1.02,1.14));
  vec3 col=c*(amb+key*ky3*kd+uSunC*(dif*sh3*.78+trans));
  float oil=hd*clamp(gs(s,vec3(0.,1.548,.15),vec3(.011,.045,.04))+.8*gs(s,vec3(0.,1.61,.14),vec3(.04,.022,.04))+.5*gs(s,vec3(.045,1.555,.12),vec3(.014,.012,.03))+.5*gs(s,vec3(0.,1.472,.14),vec3(.012,.010,.03)),0.,1.);
  float ro=mix(.52,.40,oil);ro=mix(ro,.32,lip);ro=mix(ro,.22,nail);ro=mix(ro+.05,ro,smoothstep(.5,.08,pm));float spk=(1.-.55*max(cav,0.))*(.80+.4*mo2);float nh=max(dot(n,h),0.),nld=max(dot(n,L),0.);float F=.028+.972*pow(1.-clamp(dot(h,v),0.,1.),5.);
  float D=ggx(nh,ro*ro)*.80+ggx(nh,ro*ro*.38)*.20;float vis=.25/mix(nv+nld,2.*nv*nld+.001,ro);col+=uSunC*sh*nld*smoothstep(.10,.50,nld)*min(D*vis*F*1.25,.5)*spk*(1.-sc)*(1.+lip*.6);
  {vec3 hk=normalize(v+KEY);float nk=max(dot(n,hk),0.),lk=max(dot(n,KEY),0.),rk=ro*ro+.10;float Fk=.028+.972*pow(1.-clamp(dot(hk,v),0.,1.),5.);col+=key*min(ggx(nk,rk)*.80+ggx(nk,rk*.55)*.35,6.)*Fk*(.25/mix(nv+lk,2.*nv*lk+.001,ro))*lk*ky*2.6*spk*(1.-sc)*(1.+lip*.8+nail*.8);}
  float fr=.022+.17*pow(1.-nv,5.);vec3 rf=reflect(-v,n);col+=pano(vec3(rf.x,abs(rf.y),rf.z),mix(6.5,3.5,max(nail,lip*.6)))*fr*sk*ao*spk*(1.+lip*.9+nail*1.2)*(1.-sc)*(1.-nos)*.95;
  aux(vec4(rm,lip),vec4(min(fm,1.),kk.y,fk,0.));emit(haze(col,vW),1.,vW,g0,1.,sqrt(c));}`;
const EYEFS=LOOK+OUT+EYEG+`in vec3 vW,vN,vR;in vec3 vA;
#define AO clamp(vA,0.,1.)
uniform vec3 uR,uU,uF,uEo;uniform vec4 uRay;uniform vec2 uRes;uniform mat3 uEm;uniform float uRef,uLe;
void main(){vec2 nd=gl_FragCoord.xy/uRes*2.-1.;vec3 rw=normalize(uF+uR*(nd.x*uRay.x+uRay.z)+uU*(nd.y*uRay.y+uRay.w)),rd=rw*uEm,L=uSunD*uEm;float dc=length(uCam-vW);Eye e=eye(uEo,rd,L,uPx*dc*1000.,uRef);
  vec3 v=-rw,g=uEm*e.g;float lt=vR.y-${EYE[1]},lx=abs(vR.x)-${EYE[0]};
  // The upper lid, its lashes and both corners shade the ball.
  float top=.0052-.10*abs(lx)-8.*lx*lx;float lid=smoothstep(top,top-.0060,lt)*.80+.20;float cor=smoothstep(.0168,.0105,length(vec2(lx,lt*1.5)))*.60+.40;float ao=mix(AO.x,1.,.30)*lid*cor,sh=shadow(vW,g,.004)*mix(lid,1.,.25);
  vec3 K=KEY*uEm;float ks=lid*cor*mix(clamp(vA.z,0.,1.),1.,.45);vec3 col=eyeLit(e,K,uSkyC*.62+uGndC*.35,uSkyC*vec3(1.08,1.02,.95)*.95,ao,ks)+e.a*uSunC*.35*sh*max(dot(e.n,L),0.);
  // Wet surface: the meadow and sky mirrored in the cornea, cut off by the lashes above.
  vec3 rf=reflect(rw,uEm*mix(e.g,e.n,.0));float fr=.024+.60*pow(1.-clamp(dot(g,v),0.,1.),5.);float cov=smoothstep(top-.0008,top-.0040,lt+.0007*n2(vec2(vR.x*2600.,3.)))*mix(.35,1.,cor);col+=pano(rf,2.2)*fr*cov*1.25*uRef;
  {float k=dot(rf,KEY);col+=uSkyC*(smoothstep(.955,.985,k)*1.5+smoothstep(.70,.98,k)*.10)*cov*uRef;}vec3 h=normalize(v+uSunD);float nh=max(dot(g,h),0.);col+=uSunC*shadow(vW,g,.004)*(min(pow(nh,2600.)*60.,9.)+pow(nh,160.)*.05)*cov*uRef;
  float bot=smoothstep(-.0050,-.0062,lt+.10*abs(lx));col+=uSkyC*bot*.10*pow(max(dot(g,normalize(v+vec3(0,1,0))),0.),14.);
  vec3 X=uEm*(e.x-uEo)*.001;aux(vec4(X,e.in_),vec4(ao,ks,0,0));emit(haze(col,vW),1.,vW,e.in_>.5?uEm[2]:g,6.,sqrt(e.a));}`;
const CLOTHFS=LOOK+OUT+CUT+SURF+DF+`in vec3 vW,vN,vR;in vec3 vA;
#define AO clamp(vA,0.,1.)
uniform float uSk;
void main(){vec3 r=vR,n=normalize(vN),v=normalize(uCam-vW);float ax=abs(r.x),px=max(length(dFdx(vW)),length(dFdy(vW)));if(uSk<.5&&cut(r))discard;bool ins=dot(n,v)<-.05;if(dot(n,v)<0.)n=-n;vec3 g0=n;vec2 q;float cells;
  float arm=uSk>.5?0.:smoothstep(.168,.172,ax);
  if(arm>.5){vec3 A=vec3(.1626,1.334,.022),E=vec3(.328,1.153,.026),W=vec3(.4435,1.027,.168);vec3 s=vec3(ax,r.yz);vec3 d1=normalize(E-A),d2=normalize(W-E);float k=smoothstep(-.05,.05,dot(s-E,normalize(d1+d2)));vec3 d=normalize(mix(d1,d2,k)),o=mix(A,E,k);float t=dot(s-o,d)+k*length(E-A);vec3 u=normalize(cross(d,vec3(0,0,1))),w=cross(u,d);vec3 e=s-o-d*dot(s-o,d);q=vec2(atan(dot(e,w),dot(e,u))*.0446,t);cells=.0446*6.28318;}
  else if(uSk>.5){float th=atan(r.x,r.z-.02);q=vec2(th*.1719,vW.y);cells=.1719*6.28318;}
  else{float th=atan(r.x,r.z-.01);q=vec2(th*.1337,r.y-ax*.95*smoothstep(.05,.11,ax)*smoothstep(1.29,1.36,r.y));cells=.1337*6.28318;}
  // Rust viscose with small, hand-printed-looking dots.
  vec2 qm=q*1000.;float pm=px*1000.,kd=uSk>.5?2.:arm;float dot_=dots(qm,kd,pm);
  vec3 wa=dFdx(vW),wb=dFdy(vW);vec2 qa=dFdx(q),qb=dFdy(q);float la=max(length(wa),1e-7);vec3 wu=wa/la;float bu=dot(wb,wu);float bv=max(length(wb-wu*bu),1e-7);vec2 ju=qa/la,jv=(qb-ju*bu)/bv;float E2=dot(ju,ju)+dot(jv,jv),De=ju.x*jv.y-ju.y*jv.x,str=sqrt(max(.5*(E2-sqrt(max(E2*E2-4.*De*De,0.))),0.));dot_*=smoothstep(.36,.54,str);
  float band=uSk>.5?0.:(1.-arm)*smoothstep(.0008,.0,abs(r.y-.990)-.0120);float nk=uSk>.5||ax>.15?1.:neckline(r)-r.y;float trim=uSk>.5?0.:smoothstep(.0075,.0068,nk);float cuff=arm*smoothstep(.1470,.1478,sleeve(r));dot_*=1.-max(max(band,trim),cuff);
  if(ins)dot_=0.;vec3 c=vec3(.300,.070,.047)*(ins?.45:1.);c*=.90+.20*fbm(q*40.);c=mix(c,vec3(.70,.62,.54),dot_*.93);c*=1.-.45*smoothstep(.0009,.0,abs(nk-.0072))*(1.-uSk)*(1.-arm);c*=1.-.4*smoothstep(.0010,.0,abs(abs(r.y-.990)-.0124))*(1.-uSk)*(1.-arm);
  float f=smoothstep(.13,.045,pm);vec2 qx=dFdx(qm),qy=dFdy(qm);float H=.55*n2(qm*vec2(.12,.05))+.30*n2(qm*vec2(.07,.10)+7.),Hx=.55*n2((qm+qx)*vec2(.12,.05))+.30*n2((qm+qx)*vec2(.07,.10)+7.),Hy=.55*n2((qm+qy)*vec2(.12,.05))+.30*n2((qm+qy)*vec2(.07,.10)+7.);
  if(f>0.){float w=weaveH(qm);H+=f*w;Hx+=f*weaveH(qm+qx);Hy+=f*weaveH(qm+qy);c*=mix(1.,.62+3.0*clamp(w+.05,0.,.22),f);}
  // folds: soft pulls across the bodice, fine gathers into the waistband
  {float gz=uSk>.5?exp(-max(.985-vW.y,0.)*13.):(1.-arm)*exp(-max(r.y-1.0,0.)*17.);
  #define FOLD(P) (3.6*(n2((P)*vec2(.017,.0085)+(P).yx*vec2(.006,-.008)+kd*9.)+.5*n2((P)*vec2(.036,.017)+4.))*(uSk>.5?.55:1.)+arm*2.6*n2(vec2((P).x*.03+(P).y*.022,(P).y*.052))+gz*1.5*n2(vec2((P).x*.115,(P).y*.012)+3.))
  H+=FOLD(qm);Hx+=FOLD(qm+qx);Hy+=FOLD(qm+qy);}
  if(length(qx)+length(qy)<6.*pm+1e-9)n=relief(n,vW,H,Hx,Hy,1.);
  vec3 L=uSunD;float sh=shadow(vW,g0,.005),nl=dot(n,L),ao=max(AO.x,.02);vec3 ao3=pow(vec3(ao),vec3(.85,1.1,1.15));float wr=max((nl+.12)/1.12,0.);
  vec3 col=c*(uSkyC*.46*(.66+.34*n.y)*ao3+uSkyC*1.22*clamp(vA.z,0.,1.2)*clamp((dot(n,KEY)+.45)/(dot(g0,KEY)+.45),.3,1.8)+uGndC*.4*max(.3-.7*n.y,0.)+uSunC*sh*wr*1.25+uSunC*c*.9*max(-nl,0.)*sh*.35);float nv=clamp(dot(n,v),0.,1.);col+=c*uSkyC*pow(1.-nv,4.)*.55*ao;vec3 h=normalize(v+L);col+=uSunC*sh*pow(max(dot(n,h),0.),18.)*.022;
  if(!gl_FrontFacing&&uSk>.5)col*=.45;aux(vec4(qm,0.,kd),vec4(dot_,0,0,0));emit(haze(col,vW),1.,vW,g0,3.,sqrt(c));}`;
const GUIDE=`uniform sampler2D uGd;vec4 gd(int i,int g){return texelFetch(uGd,ivec2(clamp(i,0,${NP-1}),g),0);}
vec3 gp(float t,int g){float f=clamp(t,0.,1.)*${NP-1}.;int i=int(f);f=fract(f);vec3 a=gd(i-1,g).xyz,b=gd(i,g).xyz,c=gd(i+1,g).xyz,d=gd(i+2,g).xyz;return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));}`;
const HN=31,HR=66;
// Every strand is worked out once and stored, 31 points each. Drawing only has to look the points up.
const STRANDVS=GUIDE+NOISE+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec2 uSz;out vec4 vO;
vec3 curve(float t,int g,float lh){float T=t*b.z;vec3 p=gp(T,g),d=normalize(gp(T+.03,g)-gp(T-.03,g));vec3 u=normalize(cross(d,vec3(.31,.2,.93))),w=cross(d,u);
  float sp=mix(.0056,.0105,smoothstep(0.,.25,T))*mix(1.,.55,smoothstep(.35,1.02,t))*(.8+.5*lh);float an=b.x+T*(3.+5.*lh);p+=(u*cos(an)+w*sin(an))*sp*b.y;
  float wa=smoothstep(.10,.55,T),fq=15.+10.*lh,ph=lh*40.;p+=(u*sin(T*fq+ph)+w*cos(T*fq+ph))*wa*(.0085+.0100*fract(lh*7.3));p+=(u*sin(T*31.+a.y*6.3)+w*cos(T*27.+a.z*6.3))*wa*.0016;
  float fly=step(.955,b.w);p+=(u*(a.y-.5)+w*(a.z-.5))*(fly*.050*T+.0050*T*T)+fly*vec3(sin(T*14.+a.w*9.),cos(T*11.+a.y*9.),sin(T*9.))*.006*T;return p;}
void main(){vO=vec4(curve(float(gl_VertexID)/${HN-1}.,int(a.x),h11(a.x*1.37+2.)),1.);int i=gl_InstanceID;gl_PointSize=1.;gl_Position=vec4((vec2((i%${HR})*${HN}+gl_VertexID,i/${HR})+.5)/uSz*2.-1.,0.,1.);}`;
const HAIRVS=LOOK+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform float uWd,uSg;uniform sampler2D uHt;out vec3 vW,vT;out float vV,vK,vS;flat out float vR;
vec3 hp(int k){return texelFetch(uHt,ivec2((gl_InstanceID%${HR})*${HN}+clamp(k,0,${HN-1}),gl_InstanceID/${HR}),0).xyz;}
void main(){int k=(gl_VertexID/2)*int(uSg+.5);float t=float(k)/${HN-1}.,s=float(gl_VertexID&1)*2.-1.,lh=h11(a.x*1.37+2.);vec3 p=hp(k);vT=normalize(hp(k+1)-hp(k-1));vec3 v=normalize(uCam-p);vec3 sd=normalize(cross(vT,v));
  float dc=length(uCam-p);float w=uWd*(.75+.5*a.w)*(1.-.72*t*t*t);w=mix(w,.000085*(.8+.4*a.w),smoothstep(.55,.04,dc));w=max(w,dc*uPx*.62);vS=s;vW=p+sd*s*w*.5;vV=t;vK=b.y;vR=fract(lh*3.7+a.w*.35);gl_Position=uVP*vec4(vW-uCam,1.);}`;
const HAIRFS=LOOK+OUT+`in vec3 vW,vT;in float vV,vK,vS;flat in float vR;uniform vec3 uHp;void main(){vec3 t=normalize(vT),v=normalize(uCam-vW),L=uSunD,h=normalize(v+L);
  vec3 ax=vec3(uHp.x,min(vW.y,uHp.y),uHp.z-.02);vec3 on=normalize(vW-ax+vec3(0.,.02,0.));float dep=clamp((length(vW-ax)-.080)/.055,0.,1.);
  // Pheomelanin copper: absorption, so thin tips glow and thick roots go deep.
  float mel=1.10+.95*vR-.40*vV;vec3 c=exp(-vec3(1.18,2.18,3.35)*mel);c=mix(c,c*vec3(.70,.55,.50),(1.-smoothstep(0.,.18,vV))*.7);
  float tl=dot(t,L),tv=dot(t,v),dif=sqrt(max(1.-tl*tl,0.));float sh=shadow(vW,on,.010);float ao=mix(.10,1.,vK*vK*.74+.26*dep)*mix(.55,1.,smoothstep(.0,.12,vV));vec3 sun=uSunC*sh;float sd=max(dot(on,L)*.55+.45,0.);
  float kw=max(dot(on,KEY)*.62+.38,0.),kt=dot(t,KEY),kf=sqrt(max(1.-kt*kt,0.));vec3 kh=normalize(v+KEY);float k1=dot(normalize(t+on*.09),kh),k2=dot(normalize(t-on*.13),kh);
  vec3 col=c*(uSkyC*(.72+.28*on.y)*ao*.62+uSkyC*kw*kf*ao*.80+uGndC*.20+sun*dif*sd*.62*mix(.45,1.,ao));
  float s1=dot(normalize(t+on*.10),h),s2=dot(normalize(t-on*.14),h);float hi=pow(sqrt(max(1.-s1*s1,0.)),150.),h2=pow(sqrt(max(1.-s2*s2,0.)),38.);col+=sun*sd*(hi*vec3(1.,.80,.62)*.15+h2*sqrt(c)*c*1.7)*mix(.4,1.,ao);
  col+=uSkyC*kw*ao*(pow(sqrt(max(1.-k1*k1,0.)),46.)*vec3(.95,.86,.76)*.125+pow(sqrt(max(1.-k2*k2,0.)),16.)*sqrt(c)*c*.95);col+=uSkyC*sqrt(c)*c*.30*pow(max(1.-abs(dot(on,v)),0.),2.)*ao;float bk=pow(max(dot(-v,L),0.),5.);col+=pow(c,vec3(.75))*uSunC*mix(sh,1.,.12)*bk*1.5+sqrt(c)*uSunC*sh*pow(1.-clamp(dot(on,v),0.,1.),2.)*max(dot(-v,L),0.)*.35;aux(vec4(t,0.),vec4(0));emit(haze(col,vW),1.,vW,v,2.,sqrt(c));}`;
const FURVS=LOOK+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;out vec3 vW,vT;out float vV,vK,vA,vS;void main(){float t=floor(float(gl_VertexID)/2.)/11.,s=float(gl_VertexID&1)*2.-1.;float L=a.w;vec3 p=a.xyz+b.xyz*L*t+c.xyz*L*t*t*.6;vT=normalize(b.xyz+c.xyz*1.2*t);vec3 v=normalize(uCam-p);float dc=length(uCam-p);
  vS=s;float w0=b.w*(1.-.94*t*t),w=max(w0,dc*uPx*.75);vA=clamp(w0/w*1.35,0.,1.);if(c.w>1.5&&dc>.32){p=a.xyz;w=0.;}vW=p+normalize(cross(vT,v))*s*w*.5;vV=t;vK=c.w;gl_Position=uVP*vec4(vW-uCam,1.);}`;
const FURFS=LOOK+OUT+`in vec3 vW,vT;in float vV,vK,vA,vS;void main(){vec3 t=normalize(vT),v=normalize(uCam-vW),h=normalize(v+uSunD);float th=dot(t,h),sp=sqrt(max(1.-th*th,0.));bool fz=vK>1.5;vec3 c=fz?vec3(.80,.62,.45):mix(vec3(.020,.008,.005),vec3(.20,.072,.030),smoothstep(.2,1.,vK));float sh=shadow(vW,v,.004);
  vec3 col=c*(uSkyC*1.05+uSunC*sh*.45)+uSunC*sh*(pow(sp,60.)*(vK<.6?.0:.02)+(fz?pow(max(dot(-v,uSunD),0.),2.)*.5:0.));float rd=sqrt(max(1.-vS*vS,0.)),kh=dot(t,normalize(v+KEY));if(!fz)col=col*(.45+.75*rd)+uSkyC*pow(sqrt(max(1.-kh*kh,0.)),40.)*rd*.028;aux(vec4(t,0.),vec4(0));emit(haze(col,vW),vA*(fz?.35:1.)*smoothstep(1.01,.90,vV),vW,v,fz?1.:2.,sqrt(c));}`;
const POSYVS=LOOK+`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 c;out vec3 vW,vN;out vec4 vC;flat out float vR;void main(){vW=p;vN=n;vC=c;vR=.5;gl_Position=uVP*vec4(p-uCam,1.);}`;
const AOVS=`const vec3 KEY=vec3(-.4157,.4454,.7930);layout(location=0)in vec3 p;layout(location=2)in vec3 n;uniform mat4 uSVP;uniform vec3 uD;uniform vec2 uSz;uniform sampler2DShadow uShadow;out vec4 vO;void main(){vec3 q=(uSVP*vec4(p+n*.0030+uD*.0015,1.)).xyz*.5+.5;float vis=0.;for(int i=0;i<4;i++)vis+=.25*texture(uShadow,vec3(q.xy+(vec2(i&1,i>>1)-.5)*.0008,q.z-.0009));float c=max(dot(n,uD),0.),w=c*(uD.y>0.?.65+.35*uD.y:.30);float k=dot(KEY,uD),lo=exp(5.5*(k-1.));vO=vec4(vis*w,w,vis*c*c*c,vis*c*lo);
  int W=int(uSz.x);gl_Position=vec4((vec2(gl_VertexID%W,gl_VertexID/W)+.5)/uSz*2.-1.,0.,1.);gl_PointSize=1.;}`;
export class Figure{
  async load(G,PLANTFS,both){this.G=G;const gl=this.gl=G.gl,H=this.h=build(await loadHuman(),rng(77));
    const e='void main(){}',disc='in vec3 vR;'+CUT+'uniform float uSk;void main(){if(uSk<.5&&cut(vR))discard;}';
    this.P={skin:both(BODYVS,SKINFS,'skin'),eye:both(BODYVS,EYEFS,'eye'),cloth:both(BODYVS,CLOTHFS,'cloth'),hair:both(HAIRVS,HAIRFS,'hair'),fur:both(FURVS,FURFS,'fur'),posy:both(POSYVS,PLANTFS,'posy')};
    this.S={skin:G.prog(BODYVS,e,'s-skin'),cloth:G.prog(BODYVS,disc,'s-cloth'),hair:G.prog(HAIRVS,e,'s-hair'),posy:G.prog(POSYVS,e,'s-posy')};
    this.gt=G.tex(NP,H.ng,gl.RGBA32F,gl.RGBA,gl.FLOAT,H.guides,{nearest:1});this.hair=G.vao([[0,G.buf(H.ha),4,0,0,1],[1,G.buf(H.hb),4,0,0,1]]);
    {const w=HN*HR,h=Math.ceil(H.nh/HR),q=G.target(w,h,1,gl.RGBA32F);this.ht=q.t[0];gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);G.prog(STRANDVS,'in vec4 vO;out vec4 o;void main(){o=vO;}','strands').use().set({uSz:[w,h]}).tex('uGd',6,this.gt);gl.bindVertexArray(this.hair);gl.drawArraysInstanced(gl.POINTS,0,HN,H.nh);gl.deleteFramebuffer(q.f)}const fb=G.buf(H.fur);this.fur={v:G.vao([[0,fb,4,48,0,1],[1,fb,4,48,16,1],[2,fb,4,48,32,1]]),n:H.fur.length/12};
    const pv=this.posy_(rng(21));this.posy={v:G.vao([[0,G.buf(pv),3,40,0],[1,G.buf(pv),3,40,12],[2,G.buf(pv),4,40,24]]),n:pv.length/10};
    this.m={};for(const k in H.parts){const p=H.parts[k],b=G.buf(p.p),nb=G.buf(p.n);this.m[k]={b,nb,t:p.t,n:p.t.length,c:p.n.length/3,v:G.vao([[0,b,3,24,0],[1,b,3,24,12],[2,nb,3]],p.t)}}this.bake()}
  posy_(R){const H=this.h,F=H.fist,A=H.axis,out=[];const U=V.norm(V.cross(A,[0,0,1])),W=V.cross(U,A);let best=null;for(let i=0;i<34;i++){const src=aster(rng(100+i),1),an=i*2.4,rr=Math.sqrt(i/34),tilt=rr*.42,d=V.norm(V.add(A,V.add(V.mul(U,Math.cos(an)*tilt),V.mul(W,Math.sin(an)*tilt)))),u=V.norm(V.cross(d,[.3,.1,.9])),w=V.cross(u,d),sc=.40+.03*R()-.035*rr,o=V.add(F,V.add(V.mul(U,Math.cos(an)*rr*.011),V.mul(W,Math.sin(an)*rr*.011))),y0=.42;
      for(let k=0;k<src.length;k+=10){const m=src[k+9];let x=src[k],y=src[k+1],z=src[k+2];const wide=Math.hypot(x,z)>.012;if(Math.round(m)===5&&y<.56&&wide){const q=.012/Math.hypot(x,z);x*=q;z*=q}const s=sc*(y>.60?1.0:1),hd=y>.60?1.9:1;const P=V.add(o,V.add(V.mul(d,(y-y0)*sc*1.05),V.add(V.mul(u,x*s*hd),V.mul(w,z*s*hd)))),n=V.add(V.mul(d,src[k+4]),V.add(V.mul(u,src[k+3]),V.mul(w,src[k+5])));out.push(...P,...n,src[k+6],src[k+7],src[k+8],m);
        if(Math.round(m)===4&&src[k+8]>.4){const q=P[2]*1.2-Math.abs(P[1]-F[1]-.13)-Math.abs(P[0]-F[0]-.02)*.6;if(!best||q>best[0])best=[q,P]}}}
    H.spots.petal=best[1];return new Float32Array(out)}
  bake(){const{gl,G}=this,N=2048,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT32F,N,N,0,gl.DEPTH_COMPONENT,gl.FLOAT,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);
    const A=G.prog(AOVS,'in vec4 vO;out vec4 o;void main(){o=vO;}','ao'),T={};for(const k in this.m){const w=1024,h=Math.ceil(this.m[k].c/w);T[k]=G.target(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,T[k].f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
    const M=128,c=[0,.85,.03];for(let i=0;i<M;i++){const y=1-(i+.5)/M*2,r=Math.sqrt(1-y*y),an=i*2.39996,d=[Math.cos(an)*r,y,Math.sin(an)*r],fw=V.mul(d,-1),rt=V.norm(V.cross(fw,[.01,1,.02])),up=V.cross(rt,fw),o=V.add(c,V.mul(d,3)),svp=mul4(ortho(.97,.97,1,5),viewRot(rt,up,fw)),tr=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,-o[0],-o[1],-o[2],1]),vp=mul4(svp,tr);
      gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,N,N);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);this.each(this.S,null,P=>P.use().set({uVP:vp,uCam:[0,0,0],uPx:0}),true,.16);
      gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(const k in this.m){const q=T[k];gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.viewport(0,0,q.w,q.h);A.use().set({uSVP:vp,uD:d,uSz:[q.w,q.h]}).tex('uShadow',1,t);gl.bindVertexArray(this.m[k].v);gl.drawArrays(gl.POINTS,0,this.m[k].c)}gl.disable(gl.BLEND)}
    for(const k in this.m){const q=T[k],m=this.m[k],px=new Float32Array(q.w*q.h*4);gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.readPixels(0,0,q.w,q.h,gl.RGBA,gl.FLOAT,px);const a=new Float32Array(m.c*3);for(let i=0;i<m.c;i++){a[i*3]=px[i*4]/(px[i*4+1]||1);a[i*3+1]=Math.min(1,px[i*4+2]/(M/8));a[i*3+2]=px[i*4+3]/(M*.0909)}m.v=G.vao([[0,m.b,3,24,0],[1,m.b,3,24,12],[2,m.nb,3],[3,G.buf(a),3]],m.t);q.del()}
    gl.deleteFramebuffer(f);gl.deleteTexture(t)}
  // T binds a program with the scene's shared light and camera.
  each(set,k,T,shadow,frac=1,cm=null){const gl=this.gl,g=n=>k===null?set[n]:set[n][k],H=this.h,lod=shadow||!cm?1:cm.uLod??1,st=shadow?2:lod>.93&&!cm.uMv?1:2,el=m=>{gl.bindVertexArray(m.v);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)};let P;
    const hair=p=>{const P=T(p);P.set({uSg:st,uWd:(shadow?(frac<1?.0017:.0012):.00034)*(shadow?1:1/Math.sqrt(lod)),uHp:H.toW([0,1.60,.02])}).tex('uHt',6,this.ht);gl.bindVertexArray(this.hair);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(HN-1)/st+2,Math.floor(H.nh*(shadow?Math.min(frac,.32):lod)));};hair(g('hair'));
    P=T(g('skin'));P.set(H.nails);el(this.m.body);if(!shadow)P=T(g('eye'));for(let i=0;i<2;i++){if(!shadow){const e=H.eyes[i];P.set({uEm:new Float32Array([...e.X,...e.Y,...e.Z]),uEo:V.mul([e.X,e.Y,e.Z].map(a=>V.dot(a,V.sub(cm.uCam,e.c))),1000)})}el(this.m[i?'eyeR':'eyeL'])}
    P=T(g('cloth'));P.set({uSk:0});el(this.m.tights);P.set({uSk:1});el(this.m.skirt);
    P=T(g('posy'));gl.bindVertexArray(this.posy.v);gl.drawArrays(gl.TRIANGLES,0,this.posy.n);
    if(!shadow){P=T(g('fur'));if(k===0)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.bindVertexArray(this.fur.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,24,this.fur.n);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}}
}
