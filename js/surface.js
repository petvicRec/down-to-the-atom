// Detail shared by the normal view and the extreme close-ups, so a pore, a dot or an iris fibre is the same one at every zoom.
// All coordinates here are millimetres on the surface.
export const SURF=`
vec3 vor3(vec3 p){p+=.5;vec3 i=floor(p),f=fract(p);vec3 s=step(.5,f)*2.-1.;float a=9.,b=9.;vec3 c=i;for(int k=0;k<8;k++){vec3 g=vec3(k&1,(k>>1)&1,k>>2)*s;vec3 o=.5+.62*(h33(i+g)-.5);vec3 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;c=i+g;}else b=min(b,d);}return vec3(sqrt(a),sqrt(b),h31(c+7.));}
// Skin relief: a net of fine furrows, plus pores. k = lip amount, pore strength.
float skinH(vec3 r,vec2 k){vec3 w=r+.13*vec3(n3(r*1.9),n3(r*1.9+5.),n3(r*1.9+9.));vec3 a=vor3(w*1.55),b=vor3(w*3.9+3.);float ea=a.y-a.x,eb=b.y-b.x;float A=1.-exp(-ea*ea*16.),B=1.-exp(-eb*eb*14.);
  vec3 c=vor3(r*.92+11.);float po=exp(-c.x*c.x*52.)*step(.30,c.z);float h=.015*A+.013*B*(.4+.6*A)+.034*n3(r*.8)+.012*n3(r*2.7+3.)-.085*po*k.y+.0042*n3(r*11.)+.0013*n3(r*46.);
  if(k.x>.01){float l=n3(vec3(r.x*1.9+2.*n3(r*.35),r.y*.22,r.z*1.2));float m=n3(vec3(r.x*4.3,r.y*.5,r.z*3.));h=mix(h,.16*sqrt(abs(l*2.-1.))+.05*m+.004*n3(r*14.),k.x);}return h;}
// Freckles: 0 none, 1 darkest. m = how freckled this patch is.
int FQ=4;// how many sizes of freckle are worth working out at this distance
float freck(vec3 r,float m){float o=0.;if(m<.02)return o;vec3 w=r+.55*vec3(n3(r*1.3)-.5,n3(r*1.3+4.)-.5,n3(r*1.3+8.)-.5);for(int i=0;i<FQ;i++){float s=i==0?.21:i==1?.42:i==2?.80:1.15;vec3 f=vor3(w*s+float(i)*17.);float z=fract(f.z*7.13),on=smoothstep(1.-m*(i==0?.27:i==1?.56:.66),1.02-m*(i==0?.23:i==1?.50:.58),f.z);float R=.16+.24*z;o=max(o,on*smoothstep(R,R*.30,f.x)*(.35+.60*fract(z*5.7))*(i==0?.70:i>1?.80:1.));}return o;}
// Plain weave, 0.3 mm yarns: height of the top yarn.
const float YARN=.30;
// Height of the top yarn, and which way it runs (0 or 1).
vec2 weaveV(vec2 p){vec2 q=p/YARN;q+=.10*vec2(n2(p.yx*2.),n2(p*2.+4.));vec2 b=vec2(-1.,0.);for(int k=0;k<4;k++){vec2 c=floor(q)+vec2(k&1,k>>1);float R=.118*(.9+.2*h11(c.x+.5));float e=(q.x-c.x)*YARN,y=.075*cos(3.14159*(q.y+c.x));if(abs(e)<R){float h=y+sqrt(R*R-e*e)*.8;if(h>b.x)b=vec2(h,0.);}R=.118*(.9+.2*h11(c.y+40.5));e=(q.y-c.y)*YARN;y=-.075*cos(3.14159*(q.x+c.y));if(abs(e)<R){float h=y+sqrt(R*R-e*e)*.8;if(h>b.x)b=vec2(h,1.);}}return vec2(max(b.x,-.10),b.y);}
float weaveH(vec2 p){return weaveV(p).x;}
// Denim is blue one way and nearly white the other. The shirt has one colour of yarn.
vec3 yarn(float k,float d){return k<1.5?vec3(1.):d<.5?vec3(.50,.62,.76):vec3(1.62,1.44,1.26);}
// Flower lace, p in mm: height of the pattern, raised cord, and how open the ground is here (0 filled, 1 bare net).
vec3 lace(vec2 p){const float G=32.;float h=0.,co=0.;p+=.8*vec2(n2(p*.13)-.5,n2(p*.13+7.)-.5);float ry=floor(p.y/G);
  for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){float y=ry+float(j),sh=.5*mod(y,2.);vec2 id=vec2(floor(p.x/G-sh)+float(i),y);vec2 o=h22(id+5.);float r1=h21(id+2.),R=mix(11.5,17.,r1);vec2 d=p-(id+.5+vec2(sh,0.)+(o-.5)*.30)*G;float l=length(d);if(l>R)continue;
    float N=r1>.45?6.:5.,th=atan(d.y,d.x)+o.x*6.28,k=abs(cos(th*N*.5)),pr=R*(.56+.44*pow(k,.55)),e=l-pr,in_=smoothstep(.35,-.35,e),vn=.5+.5*cos(th*N*6.);
    float a=in_*(.50+.28*k*smoothstep(R*.15,R*.6,l)+.10*vn*smoothstep(R*.25,R*.45,l)*smoothstep(R*.9,R*.6,l)),c=exp(-pow((e+.65)/.55,2.))+.8*exp(-pow((l-R*.20)/.55,2.))+.55*in_*exp(-pow((1.-k)*l*0.+k*l*.38/.6,2.))*smoothstep(R*.2,R*.3,l);a*=smoothstep(R*.08,R*.15,l);if(a+c*.4>h+co*.4){h=a;co=min(c,1.)*step(e,1.);}}
  float v=n2(p*.105+21.),s=exp(-pow((v-.5)/.040,2.))*(1.-step(.2,h)),fl=smoothstep(.56,.66,n2(p*.17+4.));h=max(h,max(s*.62,fl*.42));co=max(co,s*.7);
  float gp=smoothstep(.50,.60,n2(vec2(p.x*.052+3.,p.y*.150)+.35*n2(p*.09)))*(1.-smoothstep(.05,.30,h));return vec3(h,co,gp);}
float net(vec2 p){vec2 q=mat2(.707,.707,-.707,.707)*p/1.25;vec2 d=abs(fract(q)-.5);return max(d.x,d.y);}
// Colour of the cloth. p in mm on the flat cloth, k: 0 top (lined), 1 lace sleeve, 2 shorts.
vec3 dye(vec2 p,float k,float aa){if(k>1.5){float s=.55*n2(vec2(p.x*2.1,p.y*.05))+.45*n2(vec2(p.x*.7+9.,p.y*.03)),m=fbm(p*.035+5.);return vec3(.150,.215,.310)*(.72+.38*s+.30*m);}
  vec3 l=lace(p);float far=smoothstep(2.5,7.,aa);l=mix(l,vec3(.42,.30,.12),far);return mix(vec3(.060,.0042,.0090),vec3(.112,.0078,.0168),clamp(l.x*1.15,0.,1.))*(1.+.26*l.y)*(1.-.22*l.z);}
vec3 vorZ(vec2 p){p+=.5;vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g;vec2 o=dot(c,c)<.5?vec2(.5):.12+.76*h22(c+3.);vec2 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h21(c+7.);}else b=min(b,d);}return vec3(sqrt(a),sqrt(b),id);}
// Petal and leaf colour around the point being zoomed into; p.y runs along the petal. m fades the cells in.
vec3 petalC(vec2 p,float m){float ve=abs(fract(p.x*.9+.06*sin(p.y*.8)+.5)-.5)/.9;vec3 c=mix(vec3(1.),vec3(.74,.60,.88),exp(-ve*ve*700.)*.8)*(.93+.14*fbm(p*vec2(3.,.5)));if(m>0.){vec3 w=vorZ(p*32.258);c*=mix(1.,(.80+.34*w.z)*(1.18-.55*w.x),m);}return c;}
vec2 leafW(vec2 p){return p+.26*vec2(sin(p.y*2.1+1.)+.4*sin(p.y*4.7),sin(p.x*2.3)+.4*sin(p.x*4.3+2.));}
vec3 leafC(vec2 p,float m){float ve=abs(fract(p.x*1.6+.03*sin(p.y*.9)+.35)-.5)/1.6;vec3 c=mix(vec3(1.),vec3(1.45,1.35,1.3),exp(-ve*ve*900.)*.5)*(.88+.24*fbm(p*vec2(4.,.7)));if(m>0.){vec3 w=vor(leafW(p*100.)/3.6+9.);c*=mix(1.,(.80+.40*w.z)*mix(.62,1.,smoothstep(0.,.18,w.y-w.x)),m);}return c;}
`;
// World-side helper: tint plants with the same pattern the close-up will show.
export const NEARP=`uniform vec3 uTc,uTt,uTb,uTn;uniform float uTw,uTm;uniform float uTa,uTk;vec3 plantTint(vec3 w,float m,float a){if(uTw<=0.||abs(m-uTm)>.5)return vec3(1.);vec3 p=(w-uCam+uTc)*1000.;float r=length(p);if(r>40.)return vec3(1.);vec2 q=vec2(uTk>0.?(a-uTa)*uTk:dot(p,uTt),dot(p,uTb));return mix(vec3(1.),m<4.5?petalC(q,0.):leafC(q,0.),uTw*smoothstep(40.,14.,r));}
`;
// The eye, in its own space: millimetres from the centre of the eyeball, looking along +z.
export const ER=16.42,EL=6.0,EC=9.2;
const ZL=Math.sqrt(ER*ER-EL*EL),ZC=ZL-Math.sqrt(EC*EC-EL*EL),ZI=ZL-.75;
export const IRISZ=ZI,CORNEA=[ZC,EC];
export const EYEG=`
const float ER=${ER.toFixed(4)},EL=${EL.toFixed(4)},EC=${EC.toFixed(4)},ZL=${ZL.toFixed(5)},ZC=${ZC.toFixed(5)},ZI=${ZI.toFixed(5)},PUP=.315;
float pn(vec2 p,float N){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,N),b=mod(i.x+1.,N);return mix(mix(h21(vec2(a,i.y)),h21(vec2(b,i.y)),f.x),mix(h21(vec2(a,i.y+1.)),h21(vec2(b,i.y+1.)),f.x),f.y);}
float rdg(float x){x=1.-abs(2.*x-1.);return x*x*(1.6-.6*x);}
// height (mm), fibre brightness
vec2 iris(vec2 p,float px){float r=length(p)/EL,a=atan(p.y,p.x)/6.2831853+.5;float lp=smoothstep(PUP+.13,PUP+.27,r+.05*(pn(vec2(a*14.,1.),14.)-.5));
  float wv=(pn(vec2(a*11.,r*5.),11.)-.5)*.034*lp+(pn(vec2(a*37.,r*9.),37.)-.5)*.010;float b=a+wv;
  float f1=rdg(pn(vec2(b*46.,r*3.2),46.)),f2=rdg(pn(vec2((b+.013)*91.,r*5.),91.)),f3=rdg(pn(vec2((b-.6*wv)*210.,r*8.),210.)),f4=rdg(pn(vec2(b*480.,r*17.),480.));
  float cr=smoothstep(.60,.80,pn(vec2(b*17.,r*6.5+3.),17.))*smoothstep(PUP+.20,PUP+.32,r)*smoothstep(.93,.75,r);
  float col=exp(-pow((r-PUP-.185-.035*(pn(vec2(a*19.,4.),19.)-.5))/.045,2.));float fu=smoothstep(.62,.80,r)*(.5+.5*sin((r+.012*pn(vec2(a*7.,2.),7.))*88.));
  float pf=mix(.45*f2+.75*f3,.70*f1+.42*f2+.25*f3,lp);float n=n2(p*9.),m=px<.02?n2(p*31.):.5,o=px<.006?n2(p*110.):.5,z=px<.002?n2(p*420.):.5;
  float h=.17*pf+.16*col-.20*cr-.035*fu*fu+.030*f4+.016*n+.010*m+.0036*o+.0010*z-.10*smoothstep(.80,1.02,r);h+=.05*smoothstep(PUP+.035,PUP+.012,r);h=mix(-3.,h,smoothstep(PUP-.004,PUP+.010,r+.006*pn(vec2(a*60.,1.),60.)));
  return vec2(h,clamp(pf*.78+.16*f4+.14*(n-.5)+.16*(m-.5)+.14*(o-.5)+.10*(z-.5)-.45*cr+.18*col,0.,1.3));}
vec3 irisC(vec2 p,float f){float r=length(p)/EL,a=atan(p.y,p.x)/6.2831853+.5;float w=pn(vec2(a*9.,3.),9.);vec3 deep=vec3(.022,.036,.030),hi=vec3(.150,.200,.160);vec3 c=mix(deep,hi,smoothstep(.05,1.05,f));
  float am=smoothstep(.36,.06,r-PUP-.06-.12*(w-.5)-.10*(f-.5));c=mix(c,mix(vec3(.050,.022,.008),vec3(.265,.145,.052),f),am*.78);float sp=smoothstep(.25,.12,vor(p*.55+3.).x)*step(.72,vor(p*.55+3.).z);c=mix(c,vec3(.14,.055,.018)*(.5+f),sp*.75);
  c=mix(c,c*vec3(.20,.24,.25),smoothstep(.80,.99,r));return c*smoothstep(PUP-.002,PUP+.05,r);}
vec3 scleraC(vec3 s,float px){float r=length(s.xy);vec3 c=mix(vec3(.365,.318,.290),vec3(.36,.205,.170),.60*smoothstep(9.,14.5,abs(s.x))+.06+.10*fbm3(s*.35));vec2 q=s.xy+.9*vec2(fbm(s.xy*.55)-.5,fbm(s.xy*.55+7.)-.5);
  float v=0.;for(int i=0;i<3;i++){float k=i==0?.42:i==1?.95:2.1;float n=abs(n2(q*vec2(.45,1.)*k+float(i)*9.+.5*n2(q*k*1.7))-.5);v+=smoothstep(i==0?.030:.040,.0,n)*(i==0?.75:i==1?.5:.35)*smoothstep(.35,.6,n2(q*.22+float(i)*5.));}
  c=mix(c,vec3(.42,.105,.080),clamp(v,0.,1.)*.42*smoothstep(6.2,10.5,r));if(px<.02)c*=.94+.12*n2(s.xy*24.)+.06*(n2(s.xy*95.)-.5);return c;}
float sph(vec3 ro,vec3 rd,vec3 c,float R){vec3 o=ro-c;float b=dot(o,rd),h=b*b-dot(o,o)+R*R;return h<0.?-1.:-b-sqrt(h);}
struct Eye{vec3 a,n,g,x;float in_,ao,ca,sh;};// colour, surface normal, outer normal, point, inside iris, occlusion, light gathered by the cornea, self shadow
Eye eye(vec3 ro,vec3 rd,vec3 L,float px,float ref){Eye e;float k=ref;float ts=sph(ro,rd,vec3(0),ER),tc=sph(ro,rd,vec3(0,0,ZC),EC);bool inside=length(ro-vec3(0,0,ZC))<EC&&ro.z>ZI;vec3 pc=ro+rd*max(tc,0.),ps=ro+rd*max(ts,0.);bool cor=inside||(tc>0.&&pc.z>ZL);
  if(!cor&&ts<0.){float b=max(-dot(ro,rd),0.);ps=normalize(ro+rd*b)*ER;}
  vec3 s=cor?pc:ps;e.g=cor&&!inside?normalize(pc-vec3(0,0,ZC)):normalize(s);e.n=e.g;e.x=s;e.ao=1.;e.ca=0.;e.sh=1.;e.in_=0.;vec3 sc=scleraC(s,px);e.a=sc;
  if(cor){vec3 d=inside?rd:normalize(mix(rd,refract(rd,e.g,.749),k)),o=inside?ro:pc;float t0=max((ZI+.36-o.z)/min(d.z,-.05),0.),t1=(ZI-.45-o.z)/min(d.z,-.05);float dt=(t1-t0)/18.,t=t0;vec2 h=vec2(0);float pv=t0;bool hit=false;for(int i=0;i<19;i++){vec3 q=o+d*t;h=iris(q.xy,px);if(q.z<ZI+h.x){hit=true;break;}pv=t;t+=dt;}
    if(hit){float a=pv,b=t;for(int i=0;i<6;i++){float m=.5*(a+b);vec3 q=o+d*m;if(q.z<ZI+iris(q.xy,px).x)b=m;else a=m;}t=b;}vec3 q=o+d*t;h=iris(q.xy,px);float r=length(q.xy)/EL,E=max(px*.8,.0006);vec2 g=vec2(iris(q.xy+vec2(E,0),px).x-h.x,iris(q.xy+vec2(0,E),px).x-h.x)/E;g=clamp(g,-2.2,2.2);if(r<PUP+.012)g*=0.;vec3 n=normalize(vec3(-g*.85,1.));
    vec3 l=normalize(vec3(L.xy*.72,max(L.z,.25)));float sh=1.;for(int i=1;i<=6;i++){float u=float(i)*float(i)*.012;vec3 w=q+n*.01+l*u;sh=min(sh,1.-smoothstep(.0,.05,ZI+iris(w.xy,px).x-w.z));}
    float ed=smoothstep(.90,1.0,r+.03*(n2(s.xy*2.3)-.5));vec3 ic=irisC(q.xy,h.y);e.in_=1.-ed;e.a=mix(ic,sc*vec3(.62,.62,.64),ed*.96);e.n=normalize(mix(n,e.g,ed));e.x=mix(q,s,step(.98,ed));e.ao=mix(clamp(.42+h.x*2.6+.3*(1.-smoothstep(.0,.3,abs(r-.5))),.25,1.)*smoothstep(1.04,.80,r)+.10,1.,ed);e.sh=mix(sh,1.,ed);e.ca=e.in_*pow(clamp(.5-dot(q.xy/EL,normalize(L.xy+1e-4))*.62*length(L.xy),0.,1.),1.5);}
  else{float lim=smoothstep(EL+.60,EL-.1,length(s.xy));if(s.z>0.)e.a=mix(e.a,vec3(.16,.15,.15),lim*.5);if(px<.05){vec3 b=vec3(n3(s*7.),n3(s*7.+3.),n3(s*7.+6.))-.5;e.n=normalize(e.g+b*.05);}}
  return e;}
vec3 eyeLit(Eye e,vec3 L,vec3 amb,vec3 sun,float ao,float sh){float nl=dot(e.n,L),w=mix(max((nl+.20)/1.20,0.),max(nl,0.)*.55+e.ca*1.25,e.in_);return e.a*(amb*ao*e.ao+sun*sh*w*mix(.35,1.,e.sh));}
`;
