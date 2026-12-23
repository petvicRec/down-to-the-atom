// How she looks: skin, eyes, cloth, hair, flowers, and the soft contact shadows between them.
import {V,rng,mul4,viewRot,ortho,NOISE} from './gl.js';
import {LOOK,OUT,aster} from './world.js';
import {SURF,EYEG} from './surface.js';
import {loadHuman,build,NP,EYE} from './human.js';
const BODYVS=LOOK+`layout(location=0)in vec3 p;layout(location=1)in vec3 r;layout(location=2)in vec3 n;layout(location=3)in vec3 ao;out vec3 vW,vN,vR;out vec3 vA;void main(){vW=p;vN=n;vR=r;vA=ao;gl_Position=uVP*vec4(p-uCam,1.);}`;
// Cut of her clothes on the resting body, in metres inside the edge of the cloth. uGar: 0 T-shirt, 2 shorts. The same as in tools/human.py.
const CUT=`uniform float uGar;
float neck(vec3 r){float d=r.y>1.42?.5:.035+.060*smoothstep(-.02,.03,r.z);return (length(vec2(r.x/.105,(r.y-1.42)/d))-1.)*.095;}
float fore(vec3 r){return dot(vec3(abs(r.x),r.yz)-vec3(.328,1.153,.026),vec3(.520,-.568,.640));}
float leg(vec3 r){return .180-dot(vec3(abs(r.x),r.yz)-vec3(.1,.86,.018),vec3(.107,-.991,.081));}
float hem(vec3 r){return uGar>1.?leg(r):abs(r.x)>.158?.195-fore(r):r.y-1.085;}
float edge(vec3 r){return uGar>1.?min(leg(r),1.030-r.y):min(neck(r),hem(r));}`;
// Tilt a normal by a height field H (mm) known at this pixel and at its right and upper neighbours.
const DF=`vec3 relief(vec3 n,vec3 w,float h,float hx,float hy,float k){vec3 dx=dFdx(w)*1000.,dy=dFdy(w)*1000.;vec3 a=cross(dy,n),b=cross(n,dx);float det=dot(dx,a);return normalize(abs(det)*n-sign(det)*k*((hx-h)*a+(hy-h)*b)+n*1e-12);}
`;
const SKINFS=LOOK+OUT+CUT+SURF+DF+`in vec3 vW,vN,vR;in vec3 vA;
#define AO clamp(vA,0.,1.)
uniform vec3 uNc[5],uNa[5],uNd[5],uKc[9],uKa[9],uKd[9];
float n3(vec3);
// Folds over the finger joints: a few on the back, one deep one inside.
float knk(vec3 p){p.x=abs(p.x);float h=0.;for(int i=0;i<9;i++){vec3 d=p-uKc[i];float al=dot(d,uKa[i]);if(abs(al)>7.||dot(d,d)>190.)continue;float b=smoothstep(-2.,3.,dot(d,uKd[i])),k=i>4?.7:1.;float w=al+.7*sin(dot(d,cross(uKa[i],uKd[i]))*.5+float(i))+1.3*(n3(p*.45)-.5);
  #define CR(o,s,a) a*exp(-pow((w-(o)*k)/(s),2.))
  h-=b*k*(CR(.1,.42,.26)+CR(1.9,.34,.17)+CR(-1.8,.34,.18)+CR(3.5,.30,.09)+CR(-3.4,.30,.09))*smoothstep(6.5,3.5,abs(al))+(1.-b)*exp(-pow(al/.45,2.))*.26;}return h;}
float knr(vec3 p){p.x=abs(p.x);float h=0.;for(int i=0;i<9;i++){vec3 d=p-uKc[i];h=max(h,exp(-dot(d,d)/75.)*smoothstep(-1.,4.,dot(d,uKd[i])));}for(int i=0;i<5;i++){vec3 d=p-(uNc[i]*1000.-vec3(0.,1550.,100.));h=max(h,.75*exp(-dot(d,d)/90.));}return h;}
float gs(vec3 p,vec3 c,vec3 r){vec3 d=(p-c)/r;return exp(-dot(d,d));}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
float under(vec3 r){return .11*n3(r*.30)+.060*n3(r*.75+4.)+.022*n3(r*1.9+8.);}
void main(){vec3 r=vR,n=normalize(vN),v=normalize(uCam-vW),g0=n;float px=max(length(dFdx(vW)),length(dFdy(vW))),pm=px*1000.;float ax=abs(r.x);vec3 s=vec3(ax,r.yz),rm=(r-vec3(0,1.55,.1))*1000.;
  if(r.y>5.){vec3 g=vec3(.80,.47,.15),rf=reflect(-v,n),hh=normalize(v+uSunD),hk=normalize(v+KEY);float sh=shadow(vW,n,.002),a=max(AO.x,.25);vec3 cl=g*(pano(vec3(rf.x,abs(rf.y),rf.z),3.)*a*.9+uSkyC*.22*a+uSunC*sh*min(pow(max(dot(n,hh),0.),220.)*9.,5.)+uSkyC*pow(max(dot(n,hk),0.),60.)*1.6);aux(vec4(12.,-20.,46.,0.),vec4(.3,.4,0.,0.));emit(haze(cl,vW),1.,vW,n,1.,sqrt(g));return;}
  float hd=step(1.415,r.y)*step(ax,.13),hand=smoothstep(.395,.42,ax);
  // --- pigment: blood, melanin and the yellow of fat vary on their own scales
  float mo=fbm3(r*70.),mo2=fbm3(r*260.+3.),bl=fbm3(r*140.+9.);vec3 c=mix(vec3(.535,.335,.245),vec3(.590,.372,.285),hd);c*=.90+.20*mo;c=mix(c,vec3(.520,.262,.195),smoothstep(.42,.72,bl)*.42);c=mix(c,vec3(.56,.385,.270),smoothstep(.50,.75,mo2)*.30);
  float red=hd*(.80*gs(s,vec3(.043,1.541,.12),vec3(.024,.019,.05))+.55*gs(s,vec3(.0,1.537,.163),vec3(.014,.012,.02))+.55*gs(s,vec3(.015,1.530,.145),vec3(.007,.010,.02))+.35*gs(s,vec3(0.,1.470,.14),vec3(.014,.010,.03))+.28*gs(s,vec3(0.,1.60,.14),vec3(.03,.02,.03))+.45*smoothstep(.070,.080,ax)*step(1.50,r.y));
  if(hand>0.)red+=hand*.62*knr(rm);red+=hand*(.12+.5*smoothstep(.45,.62,fbm3(r*60.+3.)))+.30*(1.-hd)*(1.-hand)*mo+(1.-hd)*.35*smoothstep(1.30,1.38,r.y)*step(ax,.12)*fbm3(r*45.);c=mix(c,vec3(.470,.165,.125),clamp(red*(.45+1.0*bl),0.,1.)*.50);
  // Legs and arms: warmer knees and elbows, cooler shins, faint veins and the blotchiness of real skin.
  {float lb=1.-hd;float kn=gs(s,vec3(.142,.475,.085),vec3(.060,.055,.07))+.8*gs(s,vec3(.328,1.153,-.01),vec3(.05,.05,.04))+.8*gs(s,vec3(.17,.05,.0),vec3(.06,.05,.07));float b1=fbm3(r*vec3(26.,11.,26.)+3.),b2=fbm3(r*vec3(9.,5.,9.)+7.);c=mix(c,vec3(.500,.215,.160),lb*clamp(kn*(.30+.55*b1)+.30*smoothstep(.45,.75,b1),0.,.6)*.62);c*=1.+lb*.22*(b2-.5);float ve=exp(-pow((n3(r*vec3(34.,13.,34.)+11.)-.5)/.035,2.));c=mix(c,vec3(.36,.29,.27),lb*ve*.13*smoothstep(.45,.6,b2));}
  // Blush across the cheeks and the bridge of the nose.
  {float b=1.0*gs(s,vec3(.044,1.542,.12),vec3(.022,.018,.05))+.55*gs(s,vec3(.020,1.546,.14),vec3(.020,.011,.05))+.30*gs(s,vec3(0.,1.538,.16),vec3(.012,.012,.03))+.25*gs(s,vec3(0.,1.468,.13),vec3(.016,.010,.03));c=mix(c,vec3(.600,.225,.185),hd*clamp(b*(.62+.6*mo),0.,1.)*.50);}
  float lid=gs(s,vec3(.0305,1.5755,.125),vec3(.018,.0060,.03)),und=gs(s,vec3(.026,1.5555,.125),vec3(.015,.0050,.03));c=mix(c,vec3(.40,.200,.165),hd*lid*.55);c=mix(c,vec3(.36,.200,.200),hd*und*.42);
  float rim=length(s-vec3(${EYE.join(',')}));c=mix(c,vec3(.44,.155,.130),hd*smoothstep(.0188,.0170,rim)*.70);c=mix(c,vec3(.085,.035,.022),hd*smoothstep(.0192,.0176,rim)*smoothstep(1.5700,1.5725,r.y)*.85);
  // Gold on the lids, brightest at the inner corner, with a dark line along the lashes that flicks out a little.
  float gold=0.,line=0.;if(hd>.5&&r.z>.07&&ax<.062&&abs(r.y-1.574)<.022){float ex=ax-.0302,arc=1.5742-14.*ex*ex,top=1.5815-9.*ex*ex;gold=smoothstep(arc-.0030,arc+.0004,r.y)*smoothstep(top+.0025,top-.0035,r.y)*smoothstep(.0245,.017,abs(ex-.001));float inn=gs(s,vec3(.0150,1.5665,.12),vec3(.0045,.0050,.03));gold=max(gold,inn);
    float gl=n3(rm*4.),gs2=smoothstep(.72,.86,n3(rm*9.));c=mix(c,mix(vec3(.700,.350,.090),vec3(.860,.560,.130),clamp(inn+.5*gl,0.,1.)),gold*(.42+.20*inn+.20*gs2));gold*=.30+2.4*gs2;
    line=smoothstep(.0194,.0184,rim)*smoothstep(1.5715,1.5735,r.y-.10*max(ex,0.)*0.);c=mix(c,vec3(.022,.012,.010),line*.90);}
  float fm=hd*clamp(1.45*gs(s,vec3(.024,1.548,.14),vec3(.044,.021,.07))+.50*gs(s,vec3(.0,1.61,.13),vec3(.06,.035,.07))+.35*gs(s,vec3(.03,1.49,.12),vec3(.05,.03,.08))+.20,0.,1.)+(1.-hd)*mix(.62,.45,hand);fm*=.78+.7*smoothstep(.35,.62,fbm3(r*38.+2.));
  FQ=pm>1.?2:pm>.5?3:4;float fk=freck(rm,min(fm,1.));fk*=1.-.8*line;c=mix(c,c*vec3(.56,.36,.235),fk*.88);c*=mix(vec3(1.),vec3(.90,.80,.72),hd*.55*smoothstep(.44,.66,fbm3(r*430.))*min(fm*1.3,1.));
  // --- lips
  float lx=min(ax/.0252,1.),up=mix(1.5138-.0016*exp(-pow(ax/.0028,2.)),1.5050,pow(lx,1.7)),lo=mix(1.4920,1.5048,pow(lx,2.8));float edge=min(up-r.y,r.y-lo)+.0009*(mo2-.5);float lip=hd*step(.10,r.z)*smoothstep(-.0010,.0016,edge)*smoothstep(1.02,.90,ax/.0252);
  float seam=exp(-pow((r.y-(1.5043-.0002*sin(ax*300.)))/.0010,2.));vec3 lc=mix(vec3(.510,.140,.118),vec3(.395,.092,.080),smoothstep(1.5035,1.507,r.y));lc*=.84+.32*n3(vec3(rm.x*1.5,rm.y*.18,rm.z));lc=mix(lc,vec3(.13,.030,.028),seam*.85);c=mix(c,lc,lip*.86);if(hd>.5&&r.z<.131-.10*max(ax-.018,0.)&&r.z>.05&&r.y>1.492&&r.y<1.512&&ax<.024)c=mix(c,vec3(.10,.022,.020),.8);
  c*=1.-.40*hd*step(.10,r.z)*gs(s,vec3(.0250,1.5051,.134),vec3(.0030,.0017,.012));
  float nos=hd*clamp(1.6*gs(s,vec3(.0070,1.5290,.146),vec3(.0045,.0036,.010)),0.,1.)*smoothstep(.0,-.35,g0.y);c=mix(c,vec3(.085,.022,.016),nos*.75);
  float hz=r.z,hl=hz<-.05?1.489:hz<-.02?mix(1.492,1.512,(hz+.05)/.03):hz<.004?mix(1.512,1.545,(hz+.02)/.024):hz<.03?mix(1.545,1.588,(hz-.004)/.026):hz<.066?mix(1.588,1.578,(hz-.03)/.036):hz<.082?mix(1.578,1.599,(hz-.066)/.016):hz<.115?mix(1.599,1.622,(hz-.082)/.033):mix(1.622,1.625,(hz-.115)/.015);
  float sc=hd*smoothstep(-.007,.010,r.y-hl+.007*(n3(rm*vec3(.55,.3,.4))-.5))*(1.-smoothstep(.071,.075,ax)*step(r.y,1.592)*step(-.02,hz)*step(hz,.05));{float pt=.013+.0045*sin(r.z*95.);c=mix(c,mix(vec3(.170,.062,.028),vec3(.27,.125,.080),smoothstep(.0017,.0004,abs(r.x-pt))*step(.02,r.z)),sc*.90);}
  float bu=clamp((ax-.0128)/.0375,0.,1.),bm=1.5800+.0060*sin(min(1.,bu*1.25)*1.5708)-.0062*smoothstep(.60,1.,bu);float br=hd*step(.08,r.z)*smoothstep(.0060*(1.-bu*.60),.0006,abs(r.y-bm))*smoothstep(.0105,.016,ax)*smoothstep(.0525,.046,ax);c=mix(c,c*vec3(.66,.42,.27),br*.60);
  // Fold above the eye.
  {float cx=ax-.0305,cy=r.y-(1.5800-15.*cx*cx),cm=hd*step(.09,r.z)*smoothstep(.0175,.010,abs(cx));c*=1.-cm*(.30*exp(-pow(cy/.00075,2.))+.12*smoothstep(.0042,.0,abs(cy+.0016)));}
  // --- nails
  float nail=0.,ngr=0.;vec2 nq=vec2(0);if(ax>.44)for(int i=0;i<5;i++){vec3 d=s-uNc[i];float al=dot(d,uNa[i]),up_=dot(d,uNd[i]);vec3 sd=cross(uNa[i],uNd[i]);float ac=dot(d,sd);if(up_<-.0030)continue;float w=i==0?.0060:i==4?.0040:.0050,l=i==0?.0068:i==4?.0050:.0062;vec2 q=vec2(ac/w,al/l);float e=pow(pow(abs(q.x),3.2)+pow(abs(q.y),3.2),1./3.2);float m=smoothstep(1.03,.97,e);if(m>nail){nail=m;nq=q;}ngr=max(ngr,exp(-pow((e-1.04)/.07,2.)));}
  if(nail>0.){vec3 nc=vec3(.60,.335,.285);nc=mix(nc,vec3(.66,.46,.41),smoothstep(-.55,-.75,nq.y+.25*nq.x*nq.x));nc=mix(nc,vec3(.70,.60,.52),smoothstep(.74,.80,nq.y-.18*nq.x*nq.x));c=mix(c,nc,nail);}c*=1.-.35*ngr*(1.-nail);
  // --- relief: soft unevenness seen from afar, pores and furrows from close by
  vec2 kk=vec2(lip,hd*(.45+.75*gs(s,vec3(.016,1.545,.14),vec3(.028,.025,.06)))+(1.-hd)*.25);float f0=smoothstep(2.4,.7,pm)*(1.-sc)*(1.-nail),f=smoothstep(.70,.16,pm)*(1.-sc)*(1.-nail);float cav=0.;
  if(f0>0.){vec3 rx=dFdx(rm),ry=dFdy(rm);float a=under(rm),b=under(rm+rx),d=under(rm+ry);if(f>0.){float h=skinH(rm,kk);a+=f*h;b+=f*skinH(rm+rx,kk);d+=f*skinH(rm+ry,kk);cav=f*clamp((.028-h)*15.,-.5,1.3);}if(hand>0.){float kf=hand*1.3;float h=knk(rm);a+=kf*h;b+=kf*knk(rm+rx);d+=kf*knk(rm+ry);c*=1.+hand*h*1.1;}n=relief(n,vW,a,b,d,f0);c*=1.-vec3(.15,.21,.24)*cav*(1.-lip);}
  // --- light
  vec3 L=uSunD,h=normalize(v+L);float sh=shadow(vW,g0,.0035)*mix(1.,smoothstep(.12,.50,dot(g0,L)),hd*step(.03,r.z)),ao=max(AO.x,.02),nv=max(dot(n,v),.03),sk=AO.y;
  // Red light travels furthest under the skin, so it wraps around the shadow edge and softens the relief.
  vec3 nr=normalize(mix(n,g0,.80)),ng=normalize(mix(n,g0,.45));vec3 nl=vec3(dot(nr,L),dot(ng,L),dot(n,L));vec3 wr=vec3(.34,.13,.07);vec3 dif=max((nl+wr)/(1.+wr),0.);dif*=dif*.30+.70;vec3 sh3=vec3(pow(sh,.50),pow(sh,.92),pow(sh,1.10));
  float ear=hd*smoothstep(.0705,.078,ax);vec3 trans=vec3(.80,.13,.05)*(ear*.22+hand*.03)*pow(max(dot(-v,L)*.5+.5,0.),2.)*max(-nl.x+.2,0.);
  vec3 ao3=pow(vec3(ao),vec3(.70,1.05,1.20));vec3 amb=uSkyC*(.66+.34*n.y)*.36*ao3+uGndC*.75*max(.45-.55*n.y,0.)*mix(ao,1.,.35)+uSunC*vec3(.050,.040,.022)*ao3;
  float ky=clamp(vA.z,0.,1.2),kd=clamp((dot(mix(n,g0,.25),KEY)+.55)/(dot(g0,KEY)+.55),.4,1.7);vec3 key=uSkyC*vec3(1.24,1.05,.88)*.98;vec3 ky3=pow(vec3(ky),vec3(.80,1.02,1.14));
  vec3 col=c*(amb+key*ky3*kd+uSunC*(dif*sh3*.62+trans));
  float oil=hd*clamp(gs(s,vec3(0.,1.548,.15),vec3(.011,.045,.04))+.8*gs(s,vec3(0.,1.61,.14),vec3(.04,.022,.04))+.5*gs(s,vec3(.045,1.555,.12),vec3(.014,.012,.03))+.5*gs(s,vec3(0.,1.472,.14),vec3(.012,.010,.03)),0.,1.);
  float ro=mix(.52,.40,oil);ro=mix(ro,.32,lip);ro=mix(ro,.22,nail);ro=mix(ro,.30,min(gold,1.)*.8);ro=mix(ro+.05,ro,smoothstep(.5,.08,pm));float spk=(1.-.55*max(cav,0.))*(.80+.4*mo2);float nh=max(dot(n,h),0.),nld=max(dot(n,L),0.);float F=.028+.972*pow(1.-clamp(dot(h,v),0.,1.),5.);
  float D=ggx(nh,ro*ro)*.80+ggx(nh,ro*ro*.38)*.20;float vis=.25/mix(nv+nld,2.*nv*nld+.001,ro);col+=uSunC*sh*nld*smoothstep(.10,.50,nld)*min(D*vis*F*1.25,.5)*spk*(1.-sc)*(1.+lip*.6);
  {vec3 hk=normalize(v+KEY);float nk=max(dot(n,hk),0.),lk=max(dot(n,KEY),0.),rk=ro*ro+.10;float Fk=.028+.972*pow(1.-clamp(dot(hk,v),0.,1.),5.);col+=key*min(ggx(nk,rk)*.80+ggx(nk,rk*.55)*.35,6.)*Fk*(.25/mix(nv+lk,2.*nv*lk+.001,ro))*lk*ky*2.6*spk*(1.-sc)*(1.+lip*.8+nail*.8+gold*vec3(5.,3.2,1.)*.55);}
  float fr=.022+.10*pow(1.-nv,5.);vec3 rf=reflect(-v,n);col+=pano(vec3(rf.x,abs(rf.y),rf.z),mix(6.5,3.5,max(nail,lip*.6)))*fr*sk*ao*spk*(1.+lip*.9+nail*1.2)*(1.-sc)*(1.-nos)*.95;
  aux(vec4(rm,lip),vec4(min(fm,1.),kk.y,fk,0.));emit(haze(col,vW),1.,vW,g0,1.,sqrt(c));}`;
const EYEFS=LOOK+OUT+EYEG+`in vec3 vW,vN,vR;in vec3 vA;
#define AO clamp(vA,0.,1.)
uniform vec3 uR,uU,uF,uEo;uniform vec4 uRay;uniform vec2 uRes;uniform mat3 uEm;uniform float uRef,uLe;uniform vec2 uLid[12],uLx;
void main(){vec2 nd=gl_FragCoord.xy/uRes*2.-1.;vec3 rw=normalize(uF+uR*(nd.x*uRay.x+uRay.z)+uU*(nd.y*uRay.y+uRay.w)),rd=rw*uEm,L=uSunD*uEm;float dc=length(uCam-vW);Eye e=eye(uEo,rd,L,uPx*dc*1000.,uRef);
  vec3 v=-rw,g=uEm*e.g;float lt=vR.y-${EYE[1]},lx=abs(vR.x)-${EYE[0]};
  // The upper lid, its lashes and both corners shade the ball.
  vec3 qe=(vW-uCam)*uEm*1000.+uEo;float lu=clamp((qe.x-uLx.x)/(uLx.y-uLx.x),0.,1.)*10.999;int li=int(lu);vec2 le=mix(uLid[li],uLid[li+1],fract(lu));float dT=le.y-qe.y,dB=qe.y-le.x,dC=min(qe.x-uLx.x,uLx.y-qe.x);
  float lid=.22+.78*smoothstep(-.3,3.6,dT);lid*=.72+.28*smoothstep(0.,1.3,dB);float cor=.50+.50*smoothstep(0.,4.5,dC);if(e.in_<.5)e.a*=mix(vec3(.86,.62,.56),vec3(.94,.86,.80),smoothstep(0.,5.5,dC));float ao=mix(AO.x,1.,.30)*lid*cor,sh=shadow(vW,g,.004)*mix(lid,1.,.25);
  vec3 K=KEY*uEm;float ks=lid*cor*mix(clamp(vA.z,0.,1.),1.,.45);vec3 col=eyeLit(e,K,uSkyC*.62+uGndC*.35,uSkyC*vec3(1.08,1.02,.95)*.95,ao,ks)+e.a*uSunC*.35*sh*max(dot(e.n,L),0.);
  // Wet surface: the meadow and sky mirrored in the cornea, cut off by the lashes above.
  vec3 rf=reflect(rw,uEm*mix(e.g,e.n,.0));float fr=.024+.60*pow(1.-clamp(dot(g,v),0.,1.),5.);float cov=smoothstep(.3,1.9,dT-.7*n2(vec2(qe.x*2.6,3.)))*mix(.35,1.,cor);col+=pano(rf,2.2)*fr*cov*.80*uRef;
  {float k=dot(rf,KEY);col+=uSkyC*(smoothstep(.975,.992,k)*.9+smoothstep(.70,.98,k)*.03)*cov*uRef;}vec3 h=normalize(v+uSunD);float nh=max(dot(g,h),0.);col+=uSunC*shadow(vW,g,.004)*(min(pow(nh,2600.)*60.,9.)+pow(nh,160.)*.05)*cov*uRef;
  float bot=smoothstep(.55,.15,dB);col+=uSkyC*bot*.10*pow(max(dot(g,normalize(v+vec3(0,1,0))),0.),14.);
  vec3 X=uEm*(e.x-uEo)*.001;aux(vec4(X,e.in_),vec4(ao,ks,0,0));emit(haze(col,vW),1.,vW,e.in_>.5?uEm[2]:g,6.,sqrt(e.a));}`;
const CLOTHFS=LOOK+OUT+CUT+SURF+DF+`in vec3 vW,vN,vR;in vec3 vA;
#define AO clamp(vA,0.,1.)
float ln(float d,float w,float px){return smoothstep(w+px*.6,max(w-px*.6,0.),abs(d))*min(1.,w*2./px+.15);}
void main(){vec3 r=vR,n=normalize(vN),v=normalize(uCam-vW);float px=max(length(dFdx(vW)),length(dFdy(vW))),ed=edge(r);if(ed<0.)discard;bool bk=dot(n,v)<0.,ins=dot(n,v)<-.02&&(uGar<1.||leg(r)<.045||r.y>1.);if(dot(n,v)<0.)n=-n;vec3 g0=n;
  bool jean=uGar>1.;float ax=abs(r.x),hm=hem(r),nk=neck(r),slv=jean?0.:step(.158,ax);vec2 q;float kd=jean?2.:slv;
  // The crook of the elbow: folded lace lies double here, so no skin shows between the flowers.
  vec3 ek=vec3(ax,r.yz)-vec3(.328,1.153,.026);float crook=slv*smoothstep(-.012,.012,dot(ek,vec3(-.23,.26,.94)))*smoothstep(.085,.045,abs(dot(ek,vec3(.633,-.693,.348))));
  if(jean)q=vec2(atan(ax-.085,r.z-.03)*.09,r.y);else if(slv>.5){vec3 d=vec3(ax,r.yz)-vec3(.328,1.153,.026);const vec3 A=vec3(.674,-.739,.016),B=vec3(.520,-.568,.640);float k=smoothstep(-.045,.045,dot(d,A+B)*.53);vec3 D=normalize(mix(A,B,k)),X=vec3(.739,.674,0.);q=vec2(atan(dot(d,X),dot(d,cross(X,D)))*.042,1.2-dot(d,D));}else q=vec2(atan(r.x,r.z-.03)*.125,r.y);
  vec2 qm=q*1000.;float pm=px*1000.,dn=1.-smoothstep(1.6,3.6,pm);vec3 c=dye(qm,kd,pm),la=jean?vec3(0.):lace(qm);
  if(jean){
    // Worn denim: pale where it rubs, puckered along the hems, sewn with ochre thread.
    float along=q.x*1000.,wear=exp(-pow((q.x-.02)/.05,2.))*smoothstep(.66,.75,r.y)*smoothstep(.97,.86,r.y)*step(.03,r.z);c*=1.+.34*wear*(.7+.6*fbm(q*30.));
    float pk=n2(vec2(along*.16+hm*260.,3.))-.5;c*=1.+.75*pk*smoothstep(.019,.012,hm)*dn+.35*smoothstep(.0022,.0,hm);
    vec3 th=vec3(.62,.35,.10);float st=0.,sd=0.;float dash=smoothstep(.0,.15,abs(fract(along/3.1)-.5)-.10),dv=smoothstep(.0,.15,abs(fract(r.y*322.)-.5)-.10);
    st=max(st,ln(hm-.0150,.00058,px)*mix(.8,dash,dn));sd=max(sd,ln(hm-.0168,.0008,px));
    if(ax>.11){float z=r.z-.028;sd=max(sd,ln(z,.0010,px)*1.3);st=max(st,ln(z+.0042,.00058,px)*mix(.8,dv,dn)*step(.017,hm));c*=1.+.5*(n2(vec2(r.y*170.,8.))-.5)*smoothstep(.008,.002,abs(z))*dn;}
    if(r.z>.028&&r.y<1.0){vec2 d=vec2(.141-q.x,(1.-r.y)*.85);float a=length(d)-.060;if(d.x>0.){sd=max(sd,ln(a,.0009,px)*1.6);st=max(st,max(ln(a-.0022,.00055,px),ln(a-.0080,.00055,px))*mix(.8,dash,dn));}
      vec2 b=abs(vec2(r.x,r.y-.985))-vec2(.0,.045);float j=length(max(b,0.))-.031;if(r.x>0.)st=max(st,max(ln(j,.00055,px),ln(j+.0055,.00055,px))*mix(.8,dv,dn));if(r.y<.985)sd=max(sd,ln(r.x,.0008,px)*1.4);}
    float bd=r.y-.998;sd=max(sd,ln(bd,.0010,px)*1.5);st=max(st,ln(bd-.0024,.00055,px)*mix(.8,dash,dn));
    c*=1.-.36*min(sd,1.);c=mix(c,th,min(st,1.)*.88);
    if(r.z>.05){float b=length(r.xy-vec2(.004,1.0135));c*=1.-.5*smoothstep(.0112,.0085,b);c=mix(c,vec3(.36,.22,.11)*(.75+.5*smoothstep(.0050,.0056,b)+.4*step(b,.0022)),smoothstep(.0084,.0080,b));}if(ins)c=r.y>1.?mix(c,vec3(.36,.41,.46),.6):c*.62;else if(bk)c*=vec3(.50,.66,.88);
  }else{
    // Scalloped lace edge, a row of eyelets above it, a narrow binding round the neck, and bare net between the flowers of the sleeves.
    vec3 skn=vec3(.47,.265,.190),red=vec3(.088,.0062,.0132);float hmm=hm*1000.,per=slv>.5?11.:15.,u=fract(qm.x/per)-.5,sc=(1.-sqrt(max(1.-3.6*u*u,0.)))*per*.36;if(hmm<sc)discard;
    float hb=hmm-sc,gap=slv*la.z*(1.-crook);
    if(hmm<19.){vec2 g=vec2(u*per,mod(hmm-6.5,6.)-3.);float ho=step(6.5,hmm)*step(hmm,18.5)*smoothstep(.45,-.45,abs(abs(g.x)-per*.25)*1.0+abs(g.y)*.62-1.75);c=mix(red*1.15,c,smoothstep(17.,19.,hmm));c*=1.+.45*exp(-pow((hb-1.1)/.6,2.))+.35*exp(-pow((hmm-19.)/.7,2.));gap=max(gap,ho*.95);}
    if(nk<.0045){gap=0.;c=red*.95;}c*=1.-.35*ln(nk-.0045,.0006,px);
    if(gap>.01){float nt=net(qm),th=smoothstep(.40,.44,nt),fine=smoothstep(.45,.15,pm);if(gap>.5&&nt<.40&&pm<.10&&hmm<19.)discard;c=mix(c,mix(mix(skn,red,.30),mix(skn*.9,red*1.1,th),fine),gap);}
    if(slv>.5)c=mix(c,skn,.07*(1.-la.x)*(1.-gap));c*=1.-.35*ln(ax-.158,.0009,px)*step(1.25,r.y);if(ins)c=slv>.5?red*.55:c*.85;}
  c*=.94+.11*fbm(q*46.);c*=1.-.30*smoothstep(.0012,.0,ed);
  float f=smoothstep(.13,.045,pm);vec2 qx=dFdx(qm),qy=dFdy(qm);
  float ga=jean?.55:.16,lw=jean?0.:.55*smoothstep(2.6,.9,pm);
  #define FOLD(P) (ga*(.55*n2((P)*vec2(.12,.05))+.30*n2((P)*vec2(.07,.10)+7.)+1.2*n2((P)*vec2(.021,.014)+kd*9.)+.8*n2((P)*vec2(.05,.03)+4.))+(lw>0.?lw*dot(lace(P).xy,vec2(1.,.45)):0.))
  float H=FOLD(qm),Hx=FOLD((qm+qx)),Hy=FOLD((qm+qy));
  if(f>0.){vec2 w=weaveV(qm);H+=f*w.x;Hx+=f*weaveH(qm+qx);Hy+=f*weaveH(qm+qy);c*=mix(vec3(1.),yarn(kd,w.y)*(.62+3.0*clamp(w.x+.05,0.,.22)),f);}
  if(length(qx)+length(qy)<6.*pm+1e-9)n=relief(n,vW,H,Hx,Hy,.8);
  vec3 L=uSunD;float sh=shadow(vW,g0,.004),nl=dot(n,L),ao=max(AO.x,mix(.02,.42,crook));vec3 ao3=pow(vec3(ao),vec3(.80,.95,1.0));float wr=max((nl+.18)/1.18,0.);
  vec3 col=c*(uSkyC*.50*(.66+.34*n.y)*ao3+uSkyC*1.10*max(clamp(vA.z,0.,1.2),.30*crook)*clamp((dot(n,KEY)+.45)/(dot(g0,KEY)+.45),.3,1.8)+uGndC*.5*max(.4-.6*n.y,0.)+uSunC*sh*wr*.74);
  col+=pow(c,vec3(1.3))*uSunC*(max(-nl,0.)*.55+.10*pow(max(dot(-v,L),0.),3.))*sh*vec3(1.,.93,.80)*(jean?.12:.35);
  float nv=clamp(dot(n,v),0.,1.);col+=c*uSkyC*pow(1.-nv,4.)*.30*ao;if(ins)col=col*.75+c*uSkyC*.12;
  aux(vec4(qm,0.,kd),vec4(0));emit(haze(col,vW),1.,vW,g0,3.,sqrt(c));}`;
const GUIDE=`uniform sampler2D uGd;vec4 gd(int i,int g){return texelFetch(uGd,ivec2(clamp(i,0,${NP-1}),g),0);}
vec3 gp(float t,int g){float f=clamp(t,0.,1.)*${NP-1}.;int i=int(f);f=fract(f);vec3 a=gd(i-1,g).xyz,b=gd(i,g).xyz,c=gd(i+1,g).xyz,d=gd(i+2,g).xyz;return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));}`;
const HN=31,HR=66;
// Every strand is worked out once and stored, 31 points each. Drawing only has to look the points up.
const STRANDVS=GUIDE+NOISE+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec2 uSz;uniform vec3 uHp;out vec4 vO;
vec3 curve(float t,int g,float lh){float T=t*b.z+(1.-t)*.030*a.z*a.z;vec3 p=gp(T,g),d=normalize(gp(T+.03,g)-gp(T-.03,g));bool fr=gd(1,g).w<0.;vec3 u=normalize(cross(d,fr?normalize(p-uHp):vec3(.31,.2,.93))),w=cross(d,u);
  float sp=mix(.0058,.0105,smoothstep(0.,.25,T))*mix(1.,.40,smoothstep(.30,1.02,t))*(.8+.5*lh)*min(1.,abs(gd(int(T*float(${NP-1})),g).w)/.0035+.12);float an=b.x+T*(fr?.9:3.+5.*lh);p+=(u*cos(an)+w*sin(an))*sp*b.y;
  // Loose waves: neighbouring locks swing together, side to side along the head or the ground.
  vec3 hv=p-uHp;float gr=smoothstep(.10,.19,length(hv));vec3 no=normalize(mix(normalize(hv),vec3(0.,1.,0.),gr)),sw=normalize(cross(d,no)+1e-5);vec3 r0=gd(0,g).xyz;float wa=fr?.045*T:smoothstep(.10,.42,T),ph=9.*n2(r0.xz*19.+3.)+7.*n2(r0.yx*23.)+1.5*lh,fq=30.+7.*n2(r0.xy*31.+9.),am=.0088+.0050*fract(lh*7.3);
  p+=wa*(sw*sin(T*fq+ph)*am+no*cos(T*fq+ph)*am*.42);p+=(u*sin(T*31.+a.y*6.3)+w*cos(T*27.+a.z*6.3))*wa*(fr?.0:.0007);
  float fly=step(.972,b.w);if(fr)fly*=.25;p+=(u*(a.y-.5)+w*(a.z-.5))*(fly*.030*T+(fr?.0090:.0022)*T*T)+fly*vec3(sin(T*14.+a.w*9.),cos(T*11.+a.y*9.),sin(T*9.))*.006*T;return p;}
void main(){vO=vec4(curve(float(gl_VertexID)/${HN-1}.,int(a.x),h11(a.x*1.37+2.)),1.);int i=gl_InstanceID;gl_PointSize=1.;gl_Position=vec4((vec2((i%${HR})*${HN}+gl_VertexID,i/${HR})+.5)/uSz*2.-1.,0.,1.);}`;
const HAIRVS=LOOK+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform float uWd,uSg;uniform sampler2D uHt;out vec3 vW,vT;out float vV,vK,vS;flat out float vR;
vec3 hp(int k){return texelFetch(uHt,ivec2((gl_InstanceID%${HR})*${HN}+clamp(k,0,${HN-1}),gl_InstanceID/${HR}),0).xyz;}
void main(){int k=(gl_VertexID/2)*int(uSg+.5);float t=float(k)/${HN-1}.,s=float(gl_VertexID&1)*2.-1.,lh=h11(a.x*1.37+2.);vec3 p=hp(k);vT=normalize(hp(k+1)-hp(k-1));vec3 v=normalize(uCam-p);vec3 sd=normalize(cross(vT,v));
  float dc=length(uCam-p);float w=uWd*(.75+.5*a.w)*(1.-.72*t*t*t);w=mix(w,.000085*(.8+.4*a.w),smoothstep(.55,.04,dc));w=max(w,dc*uPx*.62);vS=s;vW=p+sd*s*w*.5;vV=t;vK=b.y;vR=fract(lh*3.7+a.w*.35);gl_Position=uVP*vec4(vW-uCam,1.);}`;
const HAIRFS=LOOK+OUT+`in vec3 vW,vT;in float vV,vK,vS;flat in float vR;uniform vec3 uHp;void main(){vec3 t=normalize(vT),v=normalize(uCam-vW),L=uSunD,h=normalize(v+L);
  vec3 hv=vW-uHp;float hl=length(hv),flat_=smoothstep(.105,.19,hl);vec3 on=normalize(mix(hv/hl,normalize(vec3(hv.x*.8,.12,hv.z*.8)),flat_));float dep=mix(clamp((hl-.085)/.03,0.,1.),clamp((vW.y-ground(vW.xz)-.004)/.035,0.,1.),flat_);
  // Pheomelanin copper: absorption, so thin tips glow and thick roots go deep.
  float mel=1.04+.62*vR-.10*vV;vec3 c=exp(-vec3(1.10,2.32,3.9)*mel);c=mix(c,c*vec3(.70,.55,.50),(1.-smoothstep(0.,.18,vV))*.7);
  float tl=dot(t,L),tv=dot(t,v),dif=sqrt(max(1.-tl*tl,0.));float sh=shadow(vW,on,.010);float ao=mix(.10,1.,vK*vK*.74+.26*dep)*mix(.55,1.,smoothstep(.0,.12,vV));vec3 sun=uSunC*sh;float sd=max(dot(on,L)*.55+.45,0.);
  float kw=max(dot(on,KEY)*.62+.38,0.),kt=dot(t,KEY),kf=sqrt(max(1.-kt*kt,0.));vec3 kh=normalize(v+KEY);float k1=dot(normalize(t+on*.09),kh),k2=dot(normalize(t-on*.13),kh);
  vec3 col=c*(uSkyC*(.72+.28*on.y)*ao*.62+uSkyC*kw*kf*ao*.80+uGndC*.20+sun*dif*sd*.62*mix(.45,1.,ao));
  float s1=dot(normalize(t+on*.10),h),s2=dot(normalize(t-on*.14),h);float rt=mix(.12,1.,smoothstep(.03,.30,vV));float hi=rt*pow(sqrt(max(1.-s1*s1,0.)),150.),h2=rt*pow(sqrt(max(1.-s2*s2,0.)),38.);col+=sun*sd*(hi*vec3(1.,.80,.62)*.09+h2*sqrt(c)*c*1.7)*mix(.4,1.,ao);
  col+=rt*uSkyC*kw*ao*(pow(sqrt(max(1.-k1*k1,0.)),46.)*vec3(.95,.80,.66)*.045+pow(sqrt(max(1.-k2*k2,0.)),16.)*sqrt(c)*c*.95);col+=uSkyC*sqrt(c)*c*.30*pow(max(1.-abs(dot(on,v)),0.),2.)*ao;float bk=pow(max(dot(-v,L),0.),5.);col+=pow(c,vec3(.75))*uSunC*mix(sh,1.,.12)*bk*1.5+sqrt(c)*uSunC*sh*pow(1.-clamp(dot(on,v),0.,1.),2.)*max(dot(-v,L),0.)*.35;aux(vec4(t,0.),vec4(0));emit(haze(col,vW),1.,vW,v,2.,sqrt(c));}`;
const FURVS=LOOK+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;out vec3 vW,vT;out float vV,vK,vA,vS;void main(){float t=floor(float(gl_VertexID)/2.)/11.,s=float(gl_VertexID&1)*2.-1.;float L=a.w;vec3 p=a.xyz+b.xyz*L*t+c.xyz*L*t*t*.6;vT=normalize(b.xyz+c.xyz*1.2*t);vec3 v=normalize(uCam-p);float dc=length(uCam-p);
  vS=s;float w0=b.w*(1.-.94*t*t),w=max(w0,dc*uPx*.75);vA=clamp(w0/w*1.35,0.,1.);if(c.w>1.5&&dc>.32){p=a.xyz;w=0.;}vW=p+normalize(cross(vT,v))*s*w*.5;vV=t;vK=c.w;gl_Position=uVP*vec4(vW-uCam,1.);}`;
const FURFS=LOOK+OUT+`in vec3 vW,vT;in float vV,vK,vA,vS;void main(){vec3 t=normalize(vT),v=normalize(uCam-vW),h=normalize(v+uSunD);float th=dot(t,h),sp=sqrt(max(1.-th*th,0.));bool fz=vK>1.5;vec3 c=fz?vec3(.80,.62,.45):mix(vec3(.018,.007,.004),vec3(.19,.062,.022),smoothstep(.15,1.,vK));float sh=shadow(vW,v,.004);
  vec3 col=c*(uSkyC*1.05+uSunC*sh*.45)+uSunC*sh*(pow(sp,60.)*(vK<.6?.0:.02)+(fz?pow(max(dot(-v,uSunD),0.),2.)*.5:0.));float rd=sqrt(max(1.-vS*vS,0.)),kh=dot(t,normalize(v+KEY));if(!fz)col=col*(.45+.75*rd)+uSkyC*pow(sqrt(max(1.-kh*kh,0.)),40.)*rd*.028;aux(vec4(t,0.),vec4(0));emit(haze(col,vW),vA*(fz?.35:1.)*smoothstep(1.01,.90,vV),vW,v,fz?1.:2.,sqrt(c));}`;
const POSYVS=LOOK+`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 c;out vec3 vW,vN;out vec4 vC;flat out float vR;void main(){vW=p;vN=n;vC=c;vR=.5;gl_Position=uVP*vec4(p-uCam,1.);}`;
const AOVS=`const vec3 KEY=vec3(-.3599,.7398,.5698);layout(location=0)in vec3 p;layout(location=2)in vec3 n;uniform mat4 uSVP;uniform vec3 uD;uniform vec2 uSz;uniform sampler2DShadow uShadow;out vec4 vO;void main(){vec3 q=(uSVP*vec4(p+n*.0030+uD*.0015,1.)).xyz*.5+.5;float vis=0.;for(int i=0;i<4;i++)vis+=.25*texture(uShadow,vec3(q.xy+(vec2(i&1,i>>1)-.5)*.0008,q.z-.0009));float c=max(dot(n,uD),0.),w=c*(uD.y>0.?.55+.45*uD.y:.12);float k=dot(KEY,uD),lo=exp(5.5*(k-1.));vO=vec4(vis*w,w,vis*c*c*c,vis*c*lo);
  int W=int(uSz.x);gl_Position=vec4((vec2(gl_VertexID%W,gl_VertexID/W)+.5)/uSz*2.-1.,0.,1.);gl_PointSize=1.;}`;
export class Figure{
  async load(G,PLANTFS,both){this.G=G;const gl=this.gl=G.gl,H=this.h=build(await loadHuman(),rng(77));
    const e='void main(){}',disc='in vec3 vR;'+CUT+'void main(){if(edge(vR)<0.)discard;}';
    this.P={skin:both(BODYVS,SKINFS,'skin'),eye:both(BODYVS,EYEFS,'eye'),cloth:both(BODYVS,CLOTHFS,'cloth'),hair:both(HAIRVS,HAIRFS,'hair'),fur:both(FURVS,FURFS,'fur'),posy:both(POSYVS,PLANTFS,'posy')};
    this.S={skin:G.prog(BODYVS,e,'s-skin'),cloth:G.prog(BODYVS,disc,'s-cloth'),hair:G.prog(HAIRVS,e,'s-hair'),posy:G.prog(POSYVS,e,'s-posy')};
    this.gt=G.tex(NP,H.ng,gl.RGBA32F,gl.RGBA,gl.FLOAT,H.guides,{nearest:1});this.hair=G.vao([[0,G.buf(H.ha),4,0,0,1],[1,G.buf(H.hb),4,0,0,1]]);
    {const w=HN*HR,h=Math.ceil(H.nh/HR),q=G.target(w,h,1,gl.RGBA32F);this.ht=q.t[0];gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);G.prog(STRANDVS,'in vec4 vO;out vec4 o;void main(){o=vO;}','strands').use().set({uSz:[w,h],uHp:H.toW([0,1.585,.0])}).tex('uGd',6,this.gt);gl.bindVertexArray(this.hair);gl.drawArraysInstanced(gl.POINTS,0,HN,H.nh);gl.deleteFramebuffer(q.f)}const fb=G.buf(H.fur);this.fur={v:G.vao([[0,fb,4,48,0,1],[1,fb,4,48,16,1],[2,fb,4,48,32,1]]),n:H.fur.length/12};
    const pv=this.posy_(rng(21));this.posy={v:G.vao([[0,G.buf(pv),3,40,0],[1,G.buf(pv),3,40,12],[2,G.buf(pv),4,40,24]]),n:pv.length/10};
    this.m={};for(const k in H.parts){const p=H.parts[k],b=G.buf(p.p),nb=G.buf(p.n);this.m[k]={b,nb,t:p.t,n:p.t.length,c:p.n.length/3,v:G.vao([[0,b,3,24,0],[1,b,3,24,12],[2,nb,3]],p.t)}}this.bake()}
  // A few finely made flowers beside her, for looking at closely.
  posy_(R){const H=this.h,out=[];let best=null,leaf=null;[[-.60,.98,.46],[-.52,1.05,.40],[-.69,1.03,.43],[-.93,.86,.50]].forEach(([x,z,sc],i)=>{const src=aster(rng(100+i),1),a=R()*6.28,c=Math.cos(a),s=Math.sin(a),lx=(R()-.5)*.16,lz=(R()-.5)*.16;
      for(let k=0;k<src.length;k+=10){const X=src[k]*sc*1.5,Y=src[k+1]*sc,Z=src[k+2]*sc*1.5,P=[x+X*c-Z*s+lx*Y*Y*4,Y,z+X*s+Z*c+lz*Y*Y*4],n=[src[k+3]*c-src[k+5]*s,src[k+4],src[k+3]*s+src[k+5]*c];out.push(...P,...n,src[k+6],src[k+7],src[k+8],src[k+9]);
        if(Math.round(src[k+9])===5&&src[k+7]>.09&&n[1]>.4){const q=P[1]+P[2]*.6+n[1]*.25;if(!leaf||q>leaf[0])leaf=[q,P,n]}
        if(Math.round(src[k+9])===4&&src[k+8]>.4){const q=P[1]+P[2]*.3+n[1]*.05;if(!best||q>best[0])best=[q,P,n]}}});
    H.spots.leaf={p:leaf[1],n:V.norm(V.add(leaf[2],[0,.3,.5]))};H.spots.petal={p:best[1],n:V.norm(V.add(best[2],[0,.5,.4]))};return new Float32Array(out)}
  bake(){const{gl,G}=this,N=2048,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT32F,N,N,0,gl.DEPTH_COMPONENT,gl.FLOAT,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);
    const A=G.prog(AOVS,'in vec4 vO;out vec4 o;void main(){o=vO;}','ao'),T={};for(const k in this.m){const w=1024,h=Math.ceil(this.m[k].c/w);T[k]=G.target(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,T[k].f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
    const M=128,c=[0,.22,0];for(let i=0;i<M;i++){const y=1-(i+.5)/M*2,r=Math.sqrt(1-y*y),an=i*2.39996,d=[Math.cos(an)*r,y,Math.sin(an)*r],fw=V.mul(d,-1),rt=V.norm(V.cross(fw,[.01,1,.02])),up=V.cross(rt,fw),o=V.add(c,V.mul(d,3)),svp=mul4(ortho(1.12,1.12,1,5),viewRot(rt,up,fw)),tr=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,-o[0],-o[1],-o[2],1]),vp=mul4(svp,tr);
      gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,N,N);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);this.each(this.S,null,P=>P.use().set({uVP:vp,uCam:[0,0,0],uPx:0}),true,.16);
      gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(const k in this.m){const q=T[k];gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.viewport(0,0,q.w,q.h);A.use().set({uSVP:vp,uD:d,uSz:[q.w,q.h]}).tex('uShadow',1,t);gl.bindVertexArray(this.m[k].v);gl.drawArrays(gl.POINTS,0,this.m[k].c)}gl.disable(gl.BLEND)}
    for(const k in this.m){const q=T[k],m=this.m[k],px=new Float32Array(q.w*q.h*4);gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.readPixels(0,0,q.w,q.h,gl.RGBA,gl.FLOAT,px);const a=new Float32Array(m.c*3);for(let i=0;i<m.c;i++){a[i*3]=px[i*4]/(px[i*4+1]||1);a[i*3+1]=Math.min(1,px[i*4+2]/(M/8));a[i*3+2]=px[i*4+3]/(M*.0909)}m.v=G.vao([[0,m.b,3,24,0],[1,m.b,3,24,12],[2,m.nb,3],[3,G.buf(a),3]],m.t);q.del()}
    gl.deleteFramebuffer(f);gl.deleteTexture(t)}
  // T binds a program with the scene's shared light and camera.
  each(set,k,T,shadow,frac=1,cm=null){const gl=this.gl,g=n=>k===null?set[n]:set[n][k],H=this.h,lod=shadow||!cm?1:cm.uLod??1,st=shadow?2:lod>.93&&!cm.uMv?1:2,el=m=>{gl.bindVertexArray(m.v);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)};let P;
    const hair=p=>{const P=T(p);P.set({uSg:st,uWd:(shadow?(frac<1?.0017:.0012):.00034)*(shadow?1:1/Math.sqrt(lod)),uHp:H.toW([0,1.585,.0])}).tex('uHt',6,this.ht);gl.bindVertexArray(this.hair);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(HN-1)/st+2,Math.floor(H.nh*(shadow?Math.min(frac,.32):lod)));};hair(g('hair'));
    P=T(g('skin'));P.set(H.nails);el(this.m.body);if(!shadow)P=T(g('eye'));for(let i=0;i<2;i++){if(!shadow){const e=H.eyes[i];P.set({...e.lid,uEm:new Float32Array([...e.X,...e.Y,...e.Z]),uEo:V.mul([e.X,e.Y,e.Z].map(a=>V.dot(a,V.sub(cm.uCam,e.c))),1000)})}el(this.m[i?'eyeR':'eyeL'])}
    P=T(g('cloth'));P.set({uGar:0});el(this.m.tee);P.set({uGar:2});el(this.m.shorts);
    P=T(g('posy'));gl.bindVertexArray(this.posy.v);gl.drawArrays(gl.TRIANGLES,0,this.posy.n);
    if(!shadow){P=T(g('fur'));if(k===0)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.bindVertexArray(this.fur.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,24,this.fur.n);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}}
}
