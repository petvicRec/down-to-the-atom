// How she looks: skin, eyes, cloth, hair, flowers, and the soft contact shadows between them.
import {V,rng,mul4,viewRot,ortho} from './gl.js';
import {LOOK,OUT,aster} from './world.js';
import {loadHuman,build,NP,EYE} from './human.js';
const BODYVS=LOOK+`layout(location=0)in vec3 p;layout(location=1)in vec3 r;layout(location=2)in vec3 n;layout(location=3)in vec2 ao;out vec3 vW,vN,vR;out vec2 vA;void main(){vW=p;vN=n;vR=r;vA=ao;gl_Position=uVP*vec4(p-uCam,1.);}`;
const CUT=`float neckline(vec3 r){float x=abs(r.x);return r.z>0.?mix(1.318,1.405,smoothstep(.0,.085,x))+.012*smoothstep(.05,0.,x):1.400+.004*smoothstep(.0,.06,x);}
bool cut(vec3 r){return (abs(r.x)<.15&&r.y>neckline(r))||abs(r.x)>.424;}`;
const DF=`float df(float px,float s){return smoothstep(s*.9,s*.25,px);}
// Tilt a normal by the slope of a height field drawn in surface coordinates q.
vec3 bump(vec3 n,vec3 w,vec2 q,vec2 g){vec3 dx=dFdx(w),dy=dFdy(w);vec2 a=dFdx(q),b=dFdy(q);float det=a.x*b.y-a.y*b.x;if(abs(det)<1e-20)return n;vec3 T=(dx*b.y-dy*a.y)/det,B=(dy*a.x-dx*b.x)/det;T-=n*dot(T,n);B-=n*dot(B,n);T/=max(length(T),1e-4);B/=max(length(B),1e-4);return normalize(n-T*g.x-B*g.y);}
`;
const SKINFS=LOOK+OUT+CUT+DF+`in vec3 vW,vN,vR;in vec2 vA;
#define AO clamp(vA,0.,1.)

float gs(vec3 p,vec3 c,vec3 r){vec3 d=(p-c)/r;return exp(-dot(d,d));}
float pores(vec2 q){vec3 a=vor(q*1500.),b=vor(q*vec2(620.,780.)+4.);return smoothstep(0.,.30,a.y-a.x)*.35+smoothstep(0.,.20,b.y-b.x)*.35-.75*smoothstep(.20,.02,b.x)*step(.55,b.z)+n2(q*3600.)*.16;}
float creases(vec2 q){return n2(vec2(q.x*2100.+3.*n2(q*400.),q.y*150.))+.5*n2(vec2(q.x*4100.,q.y*420.));}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
void main(){vec3 r=vR,n=normalize(vN),v=normalize(uCam-vW),g0=n;float px=max(length(dFdx(vW)),length(dFdy(vW)));float ax=abs(r.x);vec3 s=vec3(ax,r.yz);
  float hd=step(1.415,r.y)*step(ax,.13),hand=step(.40,ax);vec2 q=hd>.5?vec2(atan(r.x,r.z-.03)*.085,r.y):hand>.5?vec2(r.x*.7+r.z*.7,r.y*.8-r.z*.6+r.x*.3):vec2(atan(r.x,r.z)*.1,r.y);
  // --- pigment
  float mo=fbm3(r*85.),mo2=fbm3(r*320.);vec3 c=vec3(.475,.262,.182);c*=.90+.20*mo;c=mix(c,vec3(.49,.245,.175),smoothstep(.45,.72,mo2)*.30);
  float red=hd*(.95*gs(s,vec3(.045,1.538,.12),vec3(.022,.018,.05))+.85*gs(s,vec3(.0,1.537,.163),vec3(.013,.012,.02))+.45*gs(s,vec3(.015,1.530,.145),vec3(.007,.010,.02))+.35*gs(s,vec3(0.,1.472,.14),vec3(.014,.010,.03))+.75*smoothstep(.070,.080,ax)*step(1.50,r.y));
  red+=hand*.45*smoothstep(.45,.62,fbm3(r*60.+3.))+.25*(1.-hd)*(1.-hand)*mo;c=mix(c,vec3(.45,.155,.115),clamp(red*(.65+.7*mo),0.,1.)*.52);
  float lid=gs(s,vec3(.0305,1.5745,.125),vec3(.018,.0070,.03)),und=gs(s,vec3(.028,1.5570,.125),vec3(.016,.0055,.03));c=mix(c,vec3(.37,.175,.14),hd*lid*.55);c=mix(c,vec3(.38,.195,.175),hd*und*.45);
  float rim=length((s-vec3(${EYE.join(',')}))/vec3(1.,1.,1.));c=mix(c,vec3(.40,.145,.12),hd*smoothstep(.0190,.0172,rim)*.75);
  float fm=hd*clamp(1.15*gs(s,vec3(.026,1.545,.14),vec3(.042,.024,.07))+.42*gs(s,vec3(.0,1.61,.13),vec3(.06,.035,.07))+.30*gs(s,vec3(.03,1.49,.12),vec3(.05,.03,.08))+.18,0.,1.)+(1.-hd)*(hand>.5?.45:.62);
  for(int i=0;i<3;i++){float sc=i==0?330.:i==1?560.:980.;vec3 f=vor(q*sc+float(i)*11.);float k=fract(f.z*7.13);float on=step(1.-fm*(i==0?.17:i==1?.30:.46),f.z);float rad=(.10+.20*k)*(.8+.5*n2(q*sc*5.));c=mix(c,c*vec3(.72,.50,.36),on*smoothstep(rad*1.25,rad*.25,f.x+.10*(n2(q*sc*7.)-.5))*(.30+.55*fract(k*5.7))*(i==2?.60:.80));}
  // --- lips
  float lx=min(ax/.0252,1.),up=mix(1.5128-.0014*exp(-pow(ax/.0028,2.)),1.5050,pow(lx,1.7)),lo=mix(1.4935,1.5048,pow(lx,2.6));float lip=hd*step(.10,r.z)*smoothstep(-.0004,.0011,min(up-r.y,r.y-lo)+.0006*(mo2-.5))*smoothstep(1.,.93,ax/.0252);
  float seam=exp(-pow((r.y-(1.5043-.0002*sin(ax*300.)))/.0011,2.));vec3 lc=mix(vec3(.42,.135,.118),vec3(.34,.098,.092),smoothstep(1.5035,1.507,r.y));lc*=.86+.28*n2(vec2(q.x*1500.,q.y*160.));lc=mix(lc,vec3(.13,.030,.028),seam*.85);c=mix(c,lc,lip*.88);if(hd>.5&&r.z<.131-.10*max(ax-.018,0.)&&r.z>.05&&r.y>1.492&&r.y<1.512&&ax<.024)c=mix(c,vec3(.10,.022,.020),.8);
  float nos=hd*clamp(1.6*gs(s,vec3(.0070,1.5290,.146),vec3(.0045,.0036,.010)),0.,1.)*smoothstep(.0,-.35,g0.y);c=mix(c,vec3(.085,.022,.016),nos*.75);
  float hz=r.z,hl=hz<-.05?1.489:hz<-.02?mix(1.492,1.512,(hz+.05)/.03):hz<.004?mix(1.512,1.545,(hz+.02)/.024):hz<.03?mix(1.545,1.588,(hz-.004)/.026):hz<.066?mix(1.588,1.578,(hz-.03)/.036):hz<.082?mix(1.578,1.603,(hz-.066)/.016):hz<.115?mix(1.603,1.634,(hz-.082)/.033):mix(1.634,1.641,(hz-.115)/.015);
  float sc=hd*smoothstep(-.004,.010,r.y-hl+.006*(n2(q*600.)-.5))*(1.-smoothstep(.071,.075,ax)*step(r.y,1.592)*step(-.02,hz)*step(hz,.05));c=mix(c,vec3(.115,.034,.017),sc*.88);
  float bu=clamp((ax-.0128)/.0375,0.,1.),bm=1.5800+.0060*sin(min(1.,bu*1.25)*1.5708)-.0062*smoothstep(.60,1.,bu);float br=hd*step(.08,r.z)*smoothstep(.0060*(1.-bu*.60),.0006,abs(r.y-bm))*smoothstep(.0105,.016,ax)*smoothstep(.0525,.046,ax);c=mix(c,c*vec3(.60,.40,.30),br*.60);
  if(hand>.5){float nail=0.;c=mix(c,vec3(.62,.36,.29),nail);}
  // --- relief
  float f=df(px,.0007)*(1.-sc);float spk=1.;if(f>0.){float e=.00006;float am=mix(.00005,.000085,hd*gs(s,vec3(.018,1.545,.14),vec3(.03,.025,.06)))*(1.-lip);float h=pores(q);vec2 g=vec2(pores(q+vec2(e,0))-h,pores(q+vec2(0,e))-h)/e*am;
    if(lip>.01){float k=creases(q);g+=lip*vec2(creases(q+vec2(e,0))-k,creases(q+vec2(0,e))-k)/e*.00010;}n=bump(n,vW,q,clamp(g*f,-.8,.8));c*=1.+(h-.45)*.16*f*(1.-lip);spk=mix(1.,.55+.75*clamp(h+.2,0.,1.),f);}
  // --- light
  vec3 L=uSunD,h=normalize(v+L);float sh=shadow(vW,g0,.0035),ao=max(AO.x,.02),nv=max(dot(n,v),.03),sk=AO.y;
  vec3 sm=normalize(mix(n,g0,.75));vec3 nl=vec3(dot(sm,L),dot(normalize(mix(n,g0,.4)),L),dot(n,L));vec3 wr=vec3(.30,.13,.08);vec3 dif=max((nl+wr)/(1.+wr),0.);dif*=dif*.25+.75;vec3 sh3=mix(vec3(sh),vec3(pow(sh,.62),sh,pow(sh,1.15)),.85);
  float ear=hd*smoothstep(.0705,.078,ax);vec3 trans=vec3(.75,.12,.05)*(ear*.55+hand*.10)*pow(max(dot(-v,L)*.5+.5,0.),2.)*max(-nl.x+.2,0.);
  vec3 ao3=pow(vec3(ao),vec3(.72,1.05,1.18));vec3 amb=uSkyC*(.74+.26*n.y)*.88*ao3+uGndC*.55*max(.35-.65*n.y,0.)*mix(ao,1.,.4)+uSunC*vec3(.060,.042,.026)*ao3;
  vec3 col=c*(amb+uSunC*(dif*sh3*.60+trans));
  float ro=mix(.50,.40,hd*clamp(gs(s,vec3(0.,1.545,.15),vec3(.012,.05,.04))+gs(s,vec3(0.,1.61,.14),vec3(.04,.025,.04)),0.,1.));ro=mix(ro,.33,lip);ro+=min(px*40.,.08);float nh=max(dot(n,h),0.),nld=max(dot(n,L),0.);float F=.028+.972*pow(1.-clamp(dot(h,v),0.,1.),5.);
  float D=ggx(nh,ro*ro)*.75+ggx(nh,ro*ro*.36)*.25;float vis=.25/mix(nv+nld,2.*nv*nld+.001,ro);col+=uSunC*sh*nld*min(D*vis*F,.55)*spk*(1.-sc)*(1.+lip*.5);
  float fr=.028+.45*pow(1.-nv,5.);vec3 rf=reflect(-v,n);col+=pano(vec3(rf.x,abs(rf.y),rf.z),6.)*fr*sk*ao*spk*(1.+lip*.8)*(1.-sc)*(1.-nos)*.8;
  emit(haze(col,vW),1.,vW,g0,1.,sqrt(c));}`;
const EYEFS=LOOK+OUT+`in vec3 vW,vN,vR;in vec2 vA;
#define AO clamp(vA,0.,1.)
uniform mat3 uHead;float ring(float x,float a,float b){return smoothstep(a,b,x);}
void main(){float sd=sign(vR.x);vec3 C=vec3(${EYE[0]}*sd,${EYE[1]},${EYE[2]}),d=normalize(vR-C);vec3 gz=normalize(vec3(-.035*sd+.02,.015,1.));vec3 v=normalize(uCam-vW),vl=transpose(uHead)*v;
  vec3 X=normalize(cross(vec3(0,1,0),gz)),Y=cross(gz,X);vec2 p=vec2(dot(d,X),dot(d,Y))/.338;float rr=length(p),front=step(0.,dot(d,gz));vec2 pv=vec2(dot(vl,X),dot(vl,Y))/max(dot(vl,gz),.35);
  float in_=front*smoothstep(1.03,.97,rr);vec2 q=p-pv*.17*sqrt(max(1.-rr*rr,0.));float ir=length(q),an=atan(q.y,q.x);
  float px=length(fwidth(vW));vec3 sc=vec3(.36,.315,.295);sc=mix(sc,vec3(.34,.165,.135),.65*smoothstep(1.4,2.35,abs(p.x))+.10);float ve=smoothstep(.055,.0,abs(fbm(vec2(p.x*2.2,p.y*7.)+sd*3.)-.47))*smoothstep(1.1,2.1,abs(p.x));sc=mix(sc,vec3(.36,.10,.08),ve*.38);
  float fb=n2(vec2(an*22.,ir*2.5))*.55+n2(vec2(an*47.+3.*n2(vec2(an*8.,ir*6.)),ir*5.))*.45;float pr=.335;
  vec3 ic=mix(vec3(.30,.165,.048),vec3(.105,.145,.095),smoothstep(.40,.62,ir+.12*(fb-.5)));ic=mix(ic,vec3(.120,.165,.165),smoothstep(.6,.85,ir)*.6);ic*=(.45+1.15*fb)*.50;ic*=1.-.35*smoothstep(.02,.0,abs(ir-.50-.05*n2(vec2(an*9.,2.))));ic=mix(ic,vec3(.018,.026,.026),smoothstep(.80,1.0,ir)*.92);
  ic=mix(vec3(.0025),ic,smoothstep(pr-.015,pr+.030,ir+.01*n2(vec2(an*20.,1.))));vec3 c=mix(sc,ic,in_);
  vec3 n0=normalize(uHead*d),nc=normalize(uHead*normalize(d+(d-gz*dot(d,gz))*.75)),n=normalize(mix(n0,nc,in_));float sh=shadow(vW,n0,.004);
  // The upper lid and its lashes shade the top of the eye.
  float lt=(vR.y-C.y),lidS=smoothstep(.0072,-.0010,lt-.0008)*.72+.28;float ao=mix(AO.x,1.,.35)*lidS;ao*=smoothstep(.0175,.0120,length(vec2(vR.x-C.x,(vR.y-C.y)*1.5)))*.55+.45;
  vec3 L=uSunD,h=normalize(v+L);float nl=max(dot(n0,L)*.85+.15,0.);vec3 caus=in_*vec3(max(dot(q,-vec2(dot(transpose(uHead)*L,X),dot(transpose(uHead)*L,Y)))*.9+.5,0.));vec3 col=c*(uSkyC*1.18*ao+uGndC*.2+uSunC*sh*lidS*(nl+caus*.45)*.62);
  vec3 rf=reflect(-v,n);float fr=.022+.5*pow(1.-clamp(dot(n,v),0.,1.),5.);float cov=smoothstep(.0068,.0035,lt);col+=pano(rf,3.)*fr*cov*1.5;col+=uSunC*sh*min(pow(max(dot(n,h),0.),700.)*7.,3.5)*cov;
  float wet=smoothstep(-.0048,-.0066,lt);col+=uSkyC*wet*.05*pow(max(dot(n0,normalize(v+vec3(0,1,0))),0.),20.);emit(haze(col,vW),1.,vW,n0,6.,sqrt(c));}`;
const CLOTHFS=LOOK+OUT+CUT+DF+`in vec3 vW,vN,vR;in vec2 vA;
#define AO clamp(vA,0.,1.)
uniform float uSk;
void main(){vec3 r=vR,n=normalize(vN),v=normalize(uCam-vW);float ax=abs(r.x),px=max(length(dFdx(vW)),length(dFdy(vW)));if(uSk<.5&&cut(r))discard;if(dot(n,v)<0.)n=-n;vec3 g0=n;vec2 q;float cells;
  float arm=uSk>.5?0.:smoothstep(.168,.172,ax);
  if(arm>.5){vec3 A=vec3(.1626,1.334,.022),E=vec3(.328,1.153,.026),W=vec3(.4435,1.027,.168);vec3 s=vec3(ax,r.yz);vec3 d1=normalize(E-A),d2=normalize(W-E);float k=smoothstep(-.02,.02,dot(s-E,normalize(d1+d2)));vec3 d=normalize(mix(d1,d2,k)),o=mix(A,E,k);float t=dot(s-o,d)+k*length(E-A);vec3 u=normalize(cross(d,vec3(0,0,1))),w=cross(u,d);vec3 e=s-o-d*dot(s-o,d);q=vec2(atan(dot(e,w),dot(e,u))*.0446,t);cells=.0446*6.28318;}
  else if(uSk>.5){float th=atan(r.x,r.z-.02);q=vec2(th*.1719,vW.y);cells=.1719*6.28318;}
  else{float th=atan(r.x,r.z-.01);q=vec2(th*.1337,r.y-ax*.95*smoothstep(.05,.11,ax)*smoothstep(1.29,1.36,r.y));cells=.1337*6.28318;}
  // Rust viscose with small, hand-printed-looking dots.
  float S=cells/floor(cells/.0125+.5);vec2 u=q/S;u.x+=.5*mod(floor(u.y),2.);vec2 id=floor(u),fu=fract(u)-.5;id.x=mod(id.x,floor(cells/S+.5));vec2 jt=(h22(id+arm*50.+uSk*90.)-.5)*.34;float rad=.150+.05*h21(id+3.);float an=atan(fu.y-jt.y,fu.x-jt.x);float dd=length(fu-jt)*(1.+.10*sin(an*3.+h21(id)*6.));float aa=max(px/S,.02);float dot_=smoothstep(rad+aa,rad-aa,dd);dot_=mix(dot_,.085,smoothstep(.3,.9,px/S));
  float str=min(length(dFdx(q))/max(length(dFdx(vW)),1e-7),length(dFdy(q))/max(length(dFdy(vW)),1e-7));dot_*=smoothstep(.40,.60,str);
  float band=uSk>.5?0.:(1.-arm)*smoothstep(.0008,.0,abs(r.y-.990)-.0120);float nk=uSk>.5||ax>.15?1.:neckline(r)-r.y;float trim=uSk>.5?0.:smoothstep(.0075,.0068,nk);float cuff=arm*smoothstep(.4175,.4185,ax);dot_*=1.-max(max(band,trim),cuff);
  vec3 c=vec3(.300,.070,.047);c*=.90+.20*fbm(q*40.);c=mix(c,vec3(.70,.62,.54),dot_*.93);c*=1.-.45*smoothstep(.0009,.0,abs(nk-.0072))*(1.-uSk)*(1.-arm);c*=1.-.4*smoothstep(.0010,.0,abs(abs(r.y-.990)-.0124))*(1.-uSk)*(1.-arm);
  float f=df(px,.0009);if(f>0.){vec2 t=q*2100.;float i=mod(floor(t.x)+floor(t.y),2.);vec2 z=fract(t)-.5;float y=i>.5?z.x:z.y,l=i>.5?z.y:z.x;c*=1.+(-abs(y)*.55+.14+.12*sin(l*40.))*f*.8;n=bump(n,vW,q,-(i>.5?vec2(y,0):vec2(0,y))*.9*f);}
  n=bump(n,vW,q,(vec2(n2(q*vec2(120.,40.)),n2(q*vec2(60.,90.)+7.))-.5)*.16);
  vec3 L=uSunD;float sh=shadow(vW,g0,.005),nl=dot(n,L),ao=max(AO.x,.02);vec3 ao3=pow(vec3(ao),vec3(.85,1.1,1.15));float wr=max((nl+.12)/1.12,0.);
  vec3 col=c*(uSkyC*1.12*(.76+.24*n.y)*ao3+uGndC*.4*max(.3-.7*n.y,0.)+uSunC*sh*wr*.95+uSunC*c*.9*max(-nl,0.)*sh*.35);float nv=clamp(dot(n,v),0.,1.);col+=c*uSkyC*pow(1.-nv,4.)*.55*ao;vec3 h=normalize(v+L);col+=uSunC*sh*pow(max(dot(n,h),0.),18.)*.022;
  if(!gl_FrontFacing&&uSk>.5)col*=.45;emit(haze(col,vW),1.,vW,g0,3.,sqrt(c));}`;
const GUIDE=`uniform sampler2D uGd;vec4 gd(int i,int g){return texelFetch(uGd,ivec2(clamp(i,0,${NP-1}),g),0);}
vec3 gp(float t,int g){float f=clamp(t,0.,1.)*${NP-1}.;int i=int(f);f=fract(f);vec3 a=gd(i-1,g).xyz,b=gd(i,g).xyz,c=gd(i+1,g).xyz,d=gd(i+2,g).xyz;return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));}`;
const HAIRVS=LOOK+GUIDE+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform float uWd;out vec3 vW,vT,vO;out float vV,vK;flat out float vR;
vec3 curve(float t,int g,float lh){float T=t*b.z;vec3 p=gp(T,g),d=normalize(gp(T+.03,g)-gp(T-.03,g));vec3 u=normalize(cross(d,vec3(.31,.2,.93))),w=cross(d,u);
  float sp=mix(.0056,.0105,smoothstep(0.,.25,T))*mix(1.,.16,smoothstep(.25,1.02,t))*(.8+.5*lh);float an=b.x+T*(3.+5.*lh);p+=(u*cos(an)+w*sin(an))*sp*b.y;
  float wa=smoothstep(.10,.55,T),fq=15.+10.*lh,ph=lh*40.;p+=(u*sin(T*fq+ph)+w*cos(T*fq+ph))*wa*(.0085+.0105*fract(lh*7.3));p+=(u*sin(T*31.+a.y*6.3)+w*cos(T*27.+a.z*6.3))*wa*.0016;
  float fly=step(.955,b.w);p+=(u*(a.y-.5)+w*(a.z-.5))*(fly*.050*T+.0050*T*T)+fly*vec3(sin(T*14.+a.w*9.),cos(T*11.+a.y*9.),sin(T*9.))*.006*T;return p;}
void main(){float N=30.;float t=floor(float(gl_VertexID)/2.)/N,s=float(gl_VertexID&1)*2.-1.;int g=int(a.x);float lh=h11(a.x*1.37+2.);vec3 p=curve(t,g,lh),q=curve(t+.012,g,lh);vT=normalize(q-p);vec3 v=normalize(uCam-p);vec3 sd=normalize(cross(vT,v));
  float dc=length(uCam-p);float w=uWd*(.75+.5*a.w)*(1.-.72*t*t*t);w=mix(w,w*.45,smoothstep(.5,.12,dc));w=max(w,dc*uPx*.62);vW=p+sd*s*w*.5;vV=t;vK=b.y;vR=fract(lh*3.7+a.w*.35);vO=gp(t*b.z,g);gl_Position=uVP*vec4(vW-uCam,1.);}`;
const HAIRFS=LOOK+OUT+`in vec3 vW,vT,vO;in float vV,vK;flat in float vR;uniform vec3 uHp;void main(){vec3 t=normalize(vT),v=normalize(uCam-vW),L=uSunD,h=normalize(v+L);
  vec3 ax=vec3(uHp.x,min(vW.y,uHp.y),uHp.z-.02);vec3 on=normalize(vW-ax+vec3(0.,.02,0.));float dep=clamp((length(vW-ax)-.080)/.055,0.,1.);
  // Pheomelanin copper: absorption, so thin tips glow and thick roots go deep.
  float mel=1.05+1.00*vR-.45*vV;vec3 c=exp(-vec3(1.25,2.70,4.30)*mel);c=mix(c,c*vec3(.70,.55,.50),(1.-smoothstep(0.,.18,vV))*.7);
  float tl=dot(t,L),tv=dot(t,v),dif=sqrt(max(1.-tl*tl,0.));float sh=shadow(vW,on,.010);float ao=mix(.16,1.,vK*vK*.70+.30*dep)*mix(.55,1.,smoothstep(.0,.12,vV));vec3 sun=uSunC*sh;float sd=max(dot(on,L)*.55+.45,0.);
  vec3 col=c*(uSkyC*(.72+.28*on.y)*ao*1.15+uGndC*.15+sun*dif*sd*.62*mix(.45,1.,ao));
  float s1=dot(normalize(t+on*.10),h),s2=dot(normalize(t-on*.14),h);float hi=pow(sqrt(max(1.-s1*s1,0.)),150.),h2=pow(sqrt(max(1.-s2*s2,0.)),38.);col+=sun*sd*(hi*vec3(1.,.80,.62)*.085+h2*sqrt(c)*c*1.25)*mix(.4,1.,ao);
  col+=uSkyC*sqrt(c)*c*.38*pow(max(1.-abs(dot(on,v)),0.),2.)*ao;float bk=pow(max(dot(-v,L),0.),5.);col+=pow(c,vec3(.75))*uSunC*mix(sh,1.,.12)*bk*1.3;emit(haze(col,vW),1.,vW,normalize(on+v*.5),2.,sqrt(c));}`;
const FURVS=LOOK+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;out vec3 vW,vT;out float vV,vK,vA;void main(){float t=floor(float(gl_VertexID)/2.)/7.,s=float(gl_VertexID&1)*2.-1.;float L=a.w;vec3 p=a.xyz+b.xyz*L*t+c.xyz*L*t*t*.6;vT=normalize(b.xyz+c.xyz*1.2*t);vec3 v=normalize(uCam-p);float dc=length(uCam-p);
  float w0=b.w*(1.-.85*t*t),w=max(w0,dc*uPx*.75);vA=clamp(w0/w*1.35,0.,1.);if(c.w>1.5&&dc>.32){p=a.xyz;w=0.;}vW=p+normalize(cross(vT,v))*s*w*.5;vV=t;vK=c.w;gl_Position=uVP*vec4(vW-uCam,1.);}`;
const FURFS=LOOK+OUT+`in vec3 vW,vT;in float vV,vK,vA;void main(){vec3 t=normalize(vT),v=normalize(uCam-vW),h=normalize(v+uSunD);float th=dot(t,h),sp=sqrt(max(1.-th*th,0.));bool fz=vK>1.5;vec3 c=fz?vec3(.80,.62,.45):mix(vec3(.022,.009,.006),vec3(.24,.085,.034),smoothstep(.2,1.,vK));float sh=shadow(vW,v,.004);
  vec3 col=c*(uSkyC*.8+uSunC*sh*.45)+uSunC*sh*(pow(sp,60.)*(vK<.6?.006:.04)+(fz?pow(max(dot(-v,uSunD),0.),2.)*.5:0.));emit(haze(col,vW),vA*(fz?.35:.92)*smoothstep(1.02,.7,vV),vW,v,fz?1.:2.,sqrt(c));}`;
const POSYVS=LOOK+`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 c;out vec3 vW,vN;out vec4 vC;flat out float vR;void main(){vW=p;vN=n;vC=c;vR=.5;gl_Position=uVP*vec4(p-uCam,1.);}`;
const AOVS=`layout(location=0)in vec3 p;layout(location=2)in vec3 n;uniform mat4 uSVP;uniform vec3 uD;uniform vec2 uSz;uniform sampler2DShadow uShadow;out vec4 vO;void main(){vec3 q=(uSVP*vec4(p+n*.0030+uD*.0015,1.)).xyz*.5+.5;float vis=0.;for(int i=0;i<4;i++)vis+=.25*texture(uShadow,vec3(q.xy+(vec2(i&1,i>>1)-.5)*.0008,q.z-.0009));float c=max(dot(n,uD),0.),w=c*(uD.y>0.?.65+.35*uD.y:.30);float w2=c*c*c;vO=vec4(vis*w,w,vis*w2,w2);
  int W=int(uSz.x);gl_Position=vec4((vec2(gl_VertexID%W,gl_VertexID/W)+.5)/uSz*2.-1.,0.,1.);gl_PointSize=1.;}`;
export class Figure{
  async load(G,PLANTFS,both){this.G=G;const gl=this.gl=G.gl,H=this.h=build(await loadHuman(),rng(77));
    const e='void main(){}',disc='in vec3 vR;'+CUT+'uniform float uSk;void main(){if(uSk<.5&&cut(vR))discard;}';
    this.P={skin:both(BODYVS,SKINFS,'skin'),eye:both(BODYVS,EYEFS,'eye'),cloth:both(BODYVS,CLOTHFS,'cloth'),hair:both(HAIRVS,HAIRFS,'hair'),fur:both(FURVS,FURFS,'fur'),posy:both(POSYVS,PLANTFS,'posy')};
    this.S={skin:G.prog(BODYVS,e,'s-skin'),cloth:G.prog(BODYVS,disc,'s-cloth'),hair:G.prog(HAIRVS,e,'s-hair'),posy:G.prog(POSYVS,e,'s-posy')};
    this.gt=G.tex(NP,H.ng,gl.RGBA32F,gl.RGBA,gl.FLOAT,H.guides,{nearest:1});this.hair=G.vao([[0,G.buf(H.ha),4,0,0,1],[1,G.buf(H.hb),4,0,0,1]]);const fb=G.buf(H.fur);this.fur={v:G.vao([[0,fb,4,48,0,1],[1,fb,4,48,16,1],[2,fb,4,48,32,1]]),n:H.fur.length/12};
    const pv=this.posy_(rng(21));this.posy={v:G.vao([[0,G.buf(pv),3,40,0],[1,G.buf(pv),3,40,12],[2,G.buf(pv),4,40,24]]),n:pv.length/10};
    this.m={};for(const k in H.parts){const p=H.parts[k],b=G.buf(p.p),nb=G.buf(p.n);this.m[k]={b,nb,t:p.t,n:p.t.length,c:p.n.length/3,v:G.vao([[0,b,3,24,0],[1,b,3,24,12],[2,nb,3]],p.t)}}this.bake()}
  posy_(R){const H=this.h,F=H.fist,A=H.axis,out=[];const U=V.norm(V.cross(A,[0,0,1])),W=V.cross(U,A);let best=null;for(let i=0;i<34;i++){const src=aster(rng(100+i)),an=i*2.4,rr=Math.sqrt(i/34),tilt=rr*.42,d=V.norm(V.add(A,V.add(V.mul(U,Math.cos(an)*tilt),V.mul(W,Math.sin(an)*tilt)))),u=V.norm(V.cross(d,[.3,.1,.9])),w=V.cross(u,d),sc=.40+.03*R()-.035*rr,o=V.add(F,V.add(V.mul(U,Math.cos(an)*rr*.011),V.mul(W,Math.sin(an)*rr*.011))),y0=.42;
      for(let k=0;k<src.length;k+=10){const m=src[k+9];let x=src[k],y=src[k+1],z=src[k+2];const wide=Math.hypot(x,z)>.012;if(m===5&&y<.56&&wide){const q=.012/Math.hypot(x,z);x*=q;z*=q}const s=sc*(y>.60?1.0:1),hd=y>.60?1.9:1;const P=V.add(o,V.add(V.mul(d,(y-y0)*sc*1.05),V.add(V.mul(u,x*s*hd),V.mul(w,z*s*hd)))),n=V.add(V.mul(d,src[k+4]),V.add(V.mul(u,src[k+3]),V.mul(w,src[k+5])));out.push(...P,...n,src[k+6],src[k+7],src[k+8],m);
        if(m===4&&src[k+8]>.4){const q=P[2]*1.2-Math.abs(P[1]-F[1]-.13)-Math.abs(P[0]-F[0]-.02)*.6;if(!best||q>best[0])best=[q,P]}}}
    H.spots.petal=best[1];return new Float32Array(out)}
  bake(){const{gl,G}=this,N=2048,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT32F,N,N,0,gl.DEPTH_COMPONENT,gl.FLOAT,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);
    const A=G.prog(AOVS,'in vec4 vO;out vec4 o;void main(){o=vO;}','ao'),T={};for(const k in this.m){const w=1024,h=Math.ceil(this.m[k].c/w);T[k]=G.target(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,T[k].f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
    const M=72,c=[0,.85,.03];for(let i=0;i<M;i++){const y=1-(i+.5)/M*2,r=Math.sqrt(1-y*y),an=i*2.39996,d=[Math.cos(an)*r,y,Math.sin(an)*r],fw=V.mul(d,-1),rt=V.norm(V.cross(fw,[.01,1,.02])),up=V.cross(rt,fw),o=V.add(c,V.mul(d,3)),svp=mul4(ortho(.97,.97,1,5),viewRot(rt,up,fw)),tr=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,-o[0],-o[1],-o[2],1]),vp=mul4(svp,tr);
      gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,N,N);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);this.each(this.S,null,P=>P.use().set({uVP:vp,uCam:[0,0,0],uPx:0}),true,.16);
      gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(const k in this.m){const q=T[k];gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.viewport(0,0,q.w,q.h);A.use().set({uSVP:vp,uD:d,uSz:[q.w,q.h]}).tex('uShadow',1,t);gl.bindVertexArray(this.m[k].v);gl.drawArrays(gl.POINTS,0,this.m[k].c)}gl.disable(gl.BLEND)}
    for(const k in this.m){const q=T[k],m=this.m[k],px=new Float32Array(q.w*q.h*4);gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.readPixels(0,0,q.w,q.h,gl.RGBA,gl.FLOAT,px);const a=new Float32Array(m.c*2);for(let i=0;i<m.c;i++){a[i*2]=px[i*4]/(px[i*4+1]||1);a[i*2+1]=px[i*4+2]/(px[i*4+3]||1)}m.v=G.vao([[0,m.b,3,24,0],[1,m.b,3,24,12],[2,m.nb,3],[3,G.buf(a),2]],m.t);q.del()}
    gl.deleteFramebuffer(f);gl.deleteTexture(t)}
  // T binds a program with the scene's shared light and camera.
  each(set,k,T,shadow,frac=1){const gl=this.gl,g=n=>k===null?set[n]:set[n][k],H=this.h,el=m=>{gl.bindVertexArray(m.v);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)};let P;
    P=T(g('skin'));el(this.m.body);if(!shadow){P=T(g('eye'));P.set({uHead:new Float32Array([0,3,6,1,4,7,2,5,8].map(i=>H.head[i]))})}el(this.m.eyeL);el(this.m.eyeR);
    P=T(g('cloth'));P.set({uSk:0});el(this.m.tights);P.set({uSk:1});el(this.m.skirt);
    P=T(g('posy'));gl.bindVertexArray(this.posy.v);gl.drawArrays(gl.TRIANGLES,0,this.posy.n);
    P=T(g('hair'));P.set({uWd:shadow?(frac<1?.0017:.0009):.00042,uHp:H.toW([0,1.60,.02])}).tex('uGd',6,this.gt);gl.bindVertexArray(this.hair);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,62,Math.floor(H.nh*(shadow?Math.min(frac,.5):1)));
    if(!shadow){P=T(g('fur'));if(k===0)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.bindVertexArray(this.fur.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,16,this.fur.n);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}}
}
