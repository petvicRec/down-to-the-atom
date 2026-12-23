// The frozen meadow: grass, flowers, plumes, ground and sky around her.
import {GL,NOISE,FULLVS,rng,mul4,viewRot,persp,ortho,V} from './gl.js';
export const LOOK=NOISE+`
uniform mat4 uVP,uSVP;uniform vec3 uCam,uSunD,uSunC,uSkyC,uGndC,uSCam;uniform float uPx,uSoft;uniform sampler2D uPano;uniform sampler2DShadow uShadow;
float hills(vec2 p){return .10*sin(p.x*.31+1.)*cos(p.y*.27)+.22*(n2(p*.13)-.5)+.03*n2(p*1.1);}
float ground(vec2 p){return hills(p)-hills(vec2(0))*exp(-dot(p,p)*.5);}
vec3 pano(vec3 d,float lod){float az=atan(d.x,-d.z)/6.2831853*6.+.5,el=asin(clamp(d.y,-1.,1.))*57.2958;
  float m=abs(mod(az,2.)-1.);vec2 q=vec2(mix(.02,.98,m),clamp((13.5-el)/13.5*.29,.004,.29));
  vec3 t=textureLod(uPano,q,lod).rgb;t=pow(t,vec3(2.2))*1.25;
  float ridge=9.5+3.2*sin(az*1.9+.6)+1.9*sin(az*4.3+2.)+1.1*n2(vec2(az*9.,3.))+.5*n2(vec2(az*31.,1.));
  float up=max(d.y,0.);vec2 cp=d.xz/(up+.22);float cl=fbm(cp*1.1+vec2(3.,8.))*.6+.4*fbm(cp*2.7);cl=smoothstep(.28,.72,cl);
  vec3 blue=mix(vec3(.62,.74,.90),vec3(.20,.37,.68),pow(up,.55));vec3 cloud=mix(vec3(.62,.66,.74),vec3(1.05,1.03,1.),cl);
  vec3 sky=mix(mix(blue,cloud,cl*.75),cloud*.8,uSoft)*uSkyC*1.25;
  float s=max(dot(d,uSunD),0.);sky+=uSunC*(pow(s,6.)*.10+pow(s,60.)*.25+pow(s,1800.)*12.*(1.-uSoft));
  t*=.55+.75*uSkyC+uSunC*.12;t=mix(t,sky,smoothstep(4.,14.,el)*.16);
  return mix(t,sky,smoothstep(ridge-1.1,ridge+1.3,el));}
float shadow(vec3 w,vec3 n,float bias){vec4 q=uSVP*vec4(w-uSCam+n*bias,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998))))return 1.;
  float r=0.;vec2 t=vec2(1./2048.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*1.5-.75;r+=texture(uShadow,vec3(s.xy+o*t,s.z-.0006));}return r*.25;}
vec3 haze(vec3 c,vec3 w){vec3 d=w-uCam;float l=length(d);float f=1.-exp(-pow(max(l-5.,0.)/34.,1.35));vec3 dd=normalize(vec3(d.x,max(d.y,.0)+l*.05,d.z));return mix(c,pano(dd,5.),f);}
`;
export const OUT=`
#ifdef PICK
layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;void emit(vec3 lit,float a,vec3 w,vec3 n,float mat,vec3 alb){o0=vec4(length(w-uCam),mat,n.xy);o1=vec4(n.z,alb);}
#else
out vec4 o0;void emit(vec3 lit,float a,vec3 w,vec3 n,float mat,vec3 alb){o0=vec4(lit,a);}
#endif
`;
const GRASSVS=LOOK+`
layout(location=0)in vec4 a;uniform float uTile,uInner,uW,uSeg,uTall;out vec3 vW,vN,vC;out float vT;out float vS;
void main(){float t=floor(float(gl_VertexID)/2.)/uSeg,s=float(gl_VertexID&1)*2.-1.;
  vec2 g=a.xy*uTile;g+=floor((uCam.xz-g)/uTile+.5)*uTile;float dc=length(g-uCam.xz);
  float r1=h21(g*7.13+1.),r2=h21(g*3.7+9.),r3=a.z,patchy=fbm(g*.55+3.);
  float H=mix(.30,.74,patchy*1.25)*(.55+.7*r1)*uTall;float dg=length((g-vec2(.03,-.04))*vec2(1.,1.2));H*=smoothstep(.13,.34,dg);H=min(H,mix(.70,2.,smoothstep(.4,1.4,dg)));
  float trail=abs(g.x+.55+.22*sin(g.y*.8)+.05*g.y);H*=mix(.16,1.,smoothstep(.12,.5,trail+.2*(r2-.5)));
  H*=smoothstep(uTile*.5,uTile*.38,dc)*smoothstep(uInner*.72,uInner,dc+.001);
  float w=uW*(.6+.8*r2)*(1.-t*t*.93)*(.6+.4*sin(t*3.14+.4));w=max(w,dc*uPx*.55*(1.-t*.8));w*=smoothstep(.01,.05,H);
  float an=r3*6.2831+patchy*2.;vec2 dir=vec2(cos(an),sin(an));float lean=(.12+.75*r2*r2)*H;
  vec3 p=vec3(g.x,ground(g),g.y);p.xz+=dir*lean*t*t;p.y+=H*(t-.22*(r2)*t*t*t);
  vec3 side=vec3(-dir.y,0.,dir.x);vec3 tan_=normalize(vec3(dir*lean*2.*t,H*(1.-.6*r2*t*t)).xzy);
  p+=side*s*w*.5;vN=normalize(cross(side,tan_)+side*s*.55);vW=p;vT=t;vS=s;
  vec3 c1=vec3(.050,.082,.022),c2=vec3(.125,.150,.040),c3=vec3(.36,.27,.14),c4=vec3(.045,.085,.055);
  float dry=smoothstep(.55,.95,r1*.65+patchy*.5);vC=mix(mix(c1,c4,r3),c2,r2*.75);vC=mix(vC,c3,dry*(.35+.65*t));vC*=.75+.5*h21(g);
  gl_Position=uVP*vec4(p-uCam,1.);}`;
const GRASSFS=LOOK+OUT+`in vec3 vW,vN,vC;in float vT,vS;void main(){vec3 n=normalize(vN);vec3 v=normalize(uCam-vW);if(dot(n,v)<0.)n=-n;
  float px=length(fwidth(vW));vec3 c=vC*(1.+.22*sin(vS*22.)*smoothstep(.0012,.0002,px));c*=1.-.25*exp(-vS*vS*60.)*smoothstep(.002,.0004,px);
  float ao=mix(.10,1.,smoothstep(0.,.85,vT));float sh=shadow(vW,n,.004);float nl=dot(n,uSunD);
  vec3 l=uSkyC*(.62+.38*n.y)*ao+uGndC*.2*ao;vec3 sun=uSunC*sh*mix(.35,1.,ao);
  vec3 col=c*(l+sun*max(nl,0.)*.85);col+=c*vec3(1.25,1.5,.45)*sun*max(-nl,0.)*.75;
  vec3 h=normalize(v+uSunD);float sp=pow(max(dot(n,h),0.),38.);col+=sun*sp*.10+uSkyC*pow(1.-max(dot(n,v),0.),4.)*.05*ao;
  emit(haze(col,vW),1.,vW,n,5.,sqrt(c));}`;
const PLANTVS=LOOK+`
layout(location=0)in vec3 p0;layout(location=1)in vec3 n0;layout(location=2)in vec4 c0;layout(location=3)in vec4 a;uniform float uTile;out vec3 vW,vN;out vec4 vC;flat out float vR;
void main(){vec2 g=a.xy;if(uTile>0.){g*=uTile;g+=floor((uCam.xz-g)/uTile+.5)*uTile;}
  float R=h21(g*5.1+2.),R2=h21(g*2.3+7.);float an=a.z*6.2831,c=cos(an),s=sin(an);float sc=a.w*(.78+.45*R);
  float dg=length(g);if(dg<.42)sc=0.;float dc=length(g-uCam.xz);if(uTile>0.)sc*=smoothstep(uTile*.5,uTile*.42,dc);
  vec3 p=p0*sc;p.xz+=vec2(cos(R2*40.),sin(R2*40.))*(R-.3)*.28*p.y*p.y;p.xz=mat2(c,s,-s,c)*p.xz;vec3 n=n0;n.xz=mat2(c,s,-s,c)*n.xz;
  vW=p+vec3(g.x,ground(g)-.01,g.y);vN=n;vC=c0;vR=R;gl_Position=uVP*vec4(vW-uCam,1.);}`;
const PLANTFS=LOOK+OUT+`in vec3 vW,vN;in vec4 vC;flat in float vR;void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);if(dot(n,v)<0.)n=-n;
  vec3 c=vC.rgb*(.8+.4*vR);float m=vC.a;float ao=smoothstep(-.1,.55,vW.y-ground(vW.xz))*.8+.2;
  float sh=shadow(vW,n,.004),nl=dot(n,uSunD);vec3 sun=uSunC*sh;float tr=m>5.5?.9:m>3.5&&m<4.5?.6:.4;
  vec3 col=c*(uSkyC*(.7+.3*n.y)*ao+uGndC*.15+sun*max(nl,0.)*.85)+c*c*2.2*sun*max(-nl,0.)*tr+c*sun*(m>5.5?.35*pow(max(dot(-v,uSunD),0.),3.):0.);
  emit(haze(col,vW),1.,vW,n,m>5.5?5.:m,sqrt(c));}`;
const GROUNDVS=LOOK+`layout(location=0)in vec2 a;out vec3 vW,vN;void main(){float r=length(a);vec2 g=a*mix(.6,1.,r)*r*110.+floor(uCam.xz);vec3 p=vec3(g.x,ground(g),g.y);float e=.05;vN=normalize(vec3(ground(g-vec2(e,0))-ground(g+vec2(e,0)),2.*e,ground(g-vec2(0,e))-ground(g+vec2(0,e))));vW=p;gl_Position=uVP*vec4(p-uCam,1.);}`;
const GROUNDFS=LOOK+OUT+`in vec3 vW,vN;void main(){vec3 n=normalize(vN);vec2 g=vW.xz;float f=fbm(g*9.),k=fbm(g*70.);n=normalize(n+vec3(n2(g*160.)-.5,0.,n2(g*160.+9.)-.5)*.7);
  vec3 c=mix(vec3(.050,.040,.028),vec3(.13,.105,.068),k);c=mix(c,vec3(.045,.065,.022),smoothstep(.35,.7,f)*.7);float d=length(vW-uCam);c=mix(c,vec3(.085,.105,.045)*(.6+.8*f),smoothstep(4.,16.,d));
  float sh=shadow(vW,n,.01);float occ=mix(.42,1.,smoothstep(5.,18.,d));vec3 col=c*(uSkyC*.8*occ+uSunC*sh*max(dot(n,uSunD),0.)*occ);emit(haze(col,vW),1.,vW,vec3(0,1,0),5.,sqrt(c));}`;
const SKYFS=LOOK+`in vec2 uv;uniform vec3 uR,uU,uF;uniform vec2 uT;out vec4 o;void main(){vec2 q=uv*2.-1.;vec3 d=normalize(uF+uR*q.x*uT.x+uU*q.y*uT.y);o=vec4(pano(d,1.),1.);}`;

// ---- plant geometry -------------------------------------------------------
function mesh(){const v=[];return{v,tri(a,b,c,n,col){for(const p of[a,b,c])v.push(...p,...n,...col)},
  strip(pts,wid,side,col,tip=.15){for(let i=0;i<pts.length-1;i++){const f=i/(pts.length-1),g=(i+1)/(pts.length-1),w0=wid(f),w1=wid(g),A=pts[i],B=pts[i+1],n=V.norm(V.cross(side,V.sub(B,A)));
    const a=V.add(A,V.mul(side,w0)),b=V.sub(A,V.mul(side,w0)),c=V.add(B,V.mul(side,w1)),d=V.sub(B,V.mul(side,w1));const c0=col(f),c1=col(g);v.push(...a,...n,...c0,...b,...n,...c0,...c,...n,...c1,...b,...n,...c0,...d,...n,...c1,...c,...n,...c1)}}}}
const stem=(m,h,r,c)=>{for(let k=0;k<3;k++){const an=k*2.094,s=[Math.cos(an),0,Math.sin(an)];m.strip([0,.33,.66,1].map(t=>[0,h*t,0]),t=>r*(1-.4*t),s,()=>c)}};
export function aster(R){const m=mesh(),gr=[.055,.085,.030,5];stem(m,.78,.0016,gr);
  for(let i=0;i<9;i++){const an=i*2.4,y=.12+i*.065,l=.055+.03*R(),d=[Math.cos(an),0,Math.sin(an)];m.strip([0,.35,.7,1].map(t=>[d[0]*l*t,y+l*(.55*t-.5*t*t),d[2]*l*t]),t=>.0065*Math.sin(Math.min(1,t*1.05+.12)*3)+.0003,[-d[2],0,d[0]],t=>[.05+.03*t,.095,.035,5])}
  const heads=[[0,.80,0]];for(let i=0;i<7;i++){const an=i*2.4+R(),r=.03+.05*R(),y=.72+.09*R();heads.push([Math.cos(an)*r,y,Math.sin(an)*r]);m.strip([[0,.62,0],[Math.cos(an)*r*.6,y-.05,Math.sin(an)*r*.6],heads.at(-1)],()=>.0008,[-Math.sin(an),0,Math.cos(an)],()=>gr)}
  for(const h of heads){const tx=(R()-.5)*.9,tz=(R()-.5)*.9,N=15,pr=.012+.004*R();for(let i=0;i<N;i++){const an=i/N*6.283+R()*.15,d=[Math.cos(an),0,Math.sin(an)],dr=.25*R()-.05;const P=t=>{const q=pr*t+.0025,y=.002+.004*t-dr*.012*t*t+tx*d[0]*q+tz*d[2]*q;return[h[0]+d[0]*q,h[1]+y,h[2]+d[2]*q]};
      const br=.85+.3*R();m.strip([0,.33,.66,1].map(P),t=>.0016*Math.sin(Math.min(1,.2+t*.72)*3)+.0002,[-d[2],0,d[0]],t=>[.36*br+.12*t,.25*br+.10*t,.66*br+.12*t,4])}
    for(let i=0;i<14;i++){const an=i*2.4,r=.0032*Math.sqrt(i/14);m.strip([[h[0]+Math.cos(an)*r,h[1],h[2]+Math.sin(an)*r],[h[0]+Math.cos(an)*r*1.3,h[1]+.0034,h[2]+Math.sin(an)*r*1.3]],()=>.0007,[-Math.sin(an),0,Math.cos(an)],t=>[.62,.36*t+.12,.03,4])}}
  return new Float32Array(m.v)}
function plume(R,H,len,fluff,col,sc,n){const m=mesh();stem(m,H,.0016,sc);const base=H-len*.15;
  for(let i=0;i<n;i++){const t=R(),an=R()*6.283,y=base+len*t,l=fluff*(.5+.7*R())*Math.sin(Math.min(1,t*.92+.1)*3.0),d=[Math.cos(an),0,Math.sin(an)],k=.55+.6*R();const up=fluff>.03?1.5+.9*R():.7+.5*R();
    m.strip([[0,y,0],[d[0]*l*.45,y+l*up*.8,d[2]*l*.45],[d[0]*l*.8,y+l*up*1.35-.15*l,d[2]*l*.8]],u=>(fluff>.03?.00062:.0008)*(1-.6*u),[-d[2],0,d[0]],u=>[col[0]*k,col[1]*k,col[2]*k,6])}
  for(let i=0;i<4;i++){const an=R()*6.28,l=.22+.18*R(),y=.08+.12*i,d=[Math.cos(an),0,Math.sin(an)];m.strip([0,.3,.6,1].map(t=>[d[0]*l*t,y+l*(1.1*t-1.15*t*t),d[2]*l*t]),t=>.0028*(1-t*.9),[-d[2],0,d[0]],()=>[sc[0]*.9,sc[1],sc[2],5])}
  return new Float32Array(m.v)}
function herb(R){const m=mesh();stem(m,.55,.0018,[.05,.07,.03,5]);for(let i=0;i<34;i++){const an=i*2.4,y=.06+.5*i/34,l=(.085-.05*i/34)*(.7+.6*R()),d=[Math.cos(an),0,Math.sin(an)],k=.7+.6*R();
  m.strip([0,.25,.5,.75,1].map(t=>[d[0]*l*t,y+l*(.8*t-.75*t*t),d[2]*l*t]),t=>l*.17*Math.sin(Math.min(1,t*.97+.05)*3.05)+.0002,[-d[2],.12,d[0]],t=>[.045*k,.085*k,.034*k,5])}return new Float32Array(m.v)}

export class World{
  async load(G,progress){
    const gl=this.gl=G.gl;this.G=G;const img=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})};
    const back=await img('assets/backdrop.jpg');progress(.2);this.tPano=G.tex(0,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,back,{mip:1});
    const both=(vs,fs,n)=>[G.prog(vs,fs,n),G.prog(vs,'#define PICK\n'+fs,n+'-pick')];
    this.P={grass:both(GRASSVS,GRASSFS,'grass'),plant:both(PLANTVS,PLANTFS,'plant'),ground:both(GROUNDVS,GROUNDFS,'ground')};
    const e='void main(){}';this.S={grass:G.prog(GRASSVS,e,'s-grass'),plant:G.prog(PLANTVS,e,'s-plant')};
    this.sky=G.prog(FULLVS.replace('*2.-1.,0,1)','*2.-1.,1,1)'),SKYFS,'sky');this.build();progress(.4);await new Promise(r=>setTimeout(r));const{Figure}=await import('./figure.js');this.she=new Figure();await this.she.load(G,PLANTFS,both);this.spots=this.she.h.spots;progress(.8);
    this.sm=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.sm);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT32F,2048,2048,0,gl.DEPTH_COMPONENT,gl.FLOAT,null);
    for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.sm,0);gl.drawBuffers([gl.NONE]);
    this.pk=G.target(1,1,2,gl.RGBA32F);const d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT32F,1,1);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);progress(1)}
  build(){const G=this.G,R=rng(11);
    const blades=n=>{const a=new Float32Array(n*4);for(let i=0;i<n;i++){a[i*4]=R();a[i*4+1]=R();a[i*4+2]=R();a[i*4+3]=R()}return G.vao([[0,G.buf(a),4,0,0,1]])};
    this.grass=[{v:blades(62000),n:62000,tile:6.5,inner:0,w:.0042,seg:7,tall:1,sh:1},{v:blades(70000),n:70000,tile:22,inner:2.7,w:.0068,seg:4,tall:1.04,sh:0},{v:blades(60000),n:60000,tile:75,inner:9,w:.016,seg:3,tall:1.1,sh:0}];
    const plant=(data,inst,tile,sh)=>({v:G.vao([[0,G.buf(data),3,40,0],[1,this._b=G.buf(data),3,40,12],[2,G.buf(data),4,40,24],[3,G.buf(inst),4,0,0,1]]),n:data.length/10,c:inst.length/4,tile,sh});
    const inst=(n,f)=>{const a=[];for(let i=0;i<n;i++)a.push(...f(i));return new Float32Array(a)},any=(n,s)=>inst(n,()=>[R(),R(),R(),s*(.85+.3*R())]);
    const silver=[.62,.58,.56],straw=[.46,.31,.17];
    this.plants=[plant(aster(rng(3)),any(260,.92),9,1),plant(aster(rng(8)),any(300,.86),14,1),plant(herb(rng(5)),any(420,1),11,1),plant(herb(rng(6)),any(500,1.25),20,0),
      plant(plume(rng(4),1.0,.16,.018,straw,[.30,.22,.11,5],260),any(120,.95),10,1),plant(plume(rng(14),.86,.13,.013,[.5,.36,.22],[.28,.22,.12,5],220),any(150,1),15,1),
      plant(plume(rng(9),1.75,.40,.075,silver,[.32,.27,.15,5],1100),inst(420,()=>{const x=1.8+R()*15,z=-4.5-R()*13;return[x+z*.1,z,R(),.85+.3*R()]}),0,1),
      plant(plume(rng(19),1.6,.36,.07,silver,[.32,.27,.15,5],760),inst(380,()=>{const a=R()*6.28,r=9+R()*16;return[Math.cos(a)*r,Math.sin(a)*r,R(),.8+.35*R()]}),0,0)];
    const gN=150,gv=[],gi=[];for(let y=0;y<=gN;y++)for(let x=0;x<=gN;x++)gv.push(x/gN*2-1,y/gN*2-1);for(let y=0;y<gN;y++)for(let x=0;x<gN;x++){const i=y*(gN+1)+x;gi.push(i,i+1,i+gN+1,i+1,i+gN+2,i+gN+1)}this.gnd={v:G.vao([[0,G.buf(new Float32Array(gv)),2]],new Uint32Array(gi)),n:gi.length};}
  each(set,k,common,shadow){const gl=this.gl,T=P=>P.use().set(common).tex('uPano',0,this.tPano).tex('uShadow',1,shadow?null:this.sm),g=n=>k===null?set[n]:set[n][k];let P;
    this.she.each(shadow?this.she.S:this.she.P,k,T,shadow);
    P=T(g('plant'));for(const p of this.plants){if(shadow&&!p.sh)continue;P.set({uTile:p.tile});gl.bindVertexArray(p.v);gl.drawArraysInstanced(gl.TRIANGLES,0,p.n,p.c)}
    P=T(g('grass'));for(const b of this.grass){if(shadow&&!b.sh)continue;P.set({uTile:b.tile,uInner:b.inner,uW:b.w,uSeg:b.seg,uTall:b.tall});gl.bindVertexArray(b.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,b.seg*2+2,b.n)}
    if(!shadow){P=T(g('ground'));gl.bindVertexArray(this.gnd.v);gl.drawElements(gl.TRIANGLES,this.gnd.n,gl.UNSIGNED_INT,0)}}
  common(cam,light){return{uCam:cam,uSunD:light.dir,uSunC:light.sun,uSkyC:light.sky,uGndC:light.gnd,uSoft:light.soft}}
  shadows(cam,focus,light,jd){const gl=this.gl,f=V.mul(jd,-1),r=V.norm(V.cross(f,[0,1,0.001])),u=V.cross(r,f),sc=focus.r;this.sc=focus.c;const o=V.sub(this.sc,V.mul(f,12));this.scam=o;
    this.svp=mul4(ortho(sc,sc,.5,26),viewRot(r,u,f));gl.bindFramebuffer(gl.FRAMEBUFFER,this.sf);gl.viewport(0,0,2048,2048);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    // Vertex shaders subtract uCam; shift the light matrix so plants still wrap around the real camera.
    const T=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,cam[0]-o[0],cam[1]-o[1],cam[2]-o[2],1]);
    this.each(this.S,null,{...this.common(cam,light),uVP:mul4(this.svp,T),uPx:0},true)}
  draw(fb,w,h,cam,B,fov,near,light,j){const gl=this.gl,as=w/h;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const vp=mul4(persp(fov,as,near,260,j.x,j.y,j.sx,j.sy),viewRot(B.r,B.u,B.f)),t=Math.tan(fov/2);
    this.each(this.P,0,{...this.common(cam,light),uVP:vp,uSVP:this.svp,uSCam:this.scam,uPx:2*t/h},false);
    gl.depthFunc(gl.LEQUAL);this.sky.use().set({...this.common(cam,light),uR:B.r,uU:B.u,uF:B.f,uT:[t*as,t]}).tex('uPano',0,this.tPano);this.G.full();gl.depthFunc(gl.LESS)}
  pick(cam,B,fov,as,nx,ny,h,light){const gl=this.gl,t=Math.tan(fov/2),d=V.norm(V.add(B.f,V.add(V.mul(B.r,nx*t*as),V.mul(B.u,ny*t)))),r=V.norm(V.cross(d,B.u)),u=V.cross(r,d);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.pk.f);gl.viewport(0,0,1,1);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clearBufferfv(gl.COLOR,0,[-1,0,0,0]);gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]);gl.clear(gl.DEPTH_BUFFER_BIT);
    const a=2*t/h*1.6;this.each(this.P,1,{...this.common(cam,light),uVP:mul4(persp(a,1,.004,260),viewRot(r,u,d)),uSVP:this.svp,uSCam:this.scam,uPx:2*t/h},false);
    const A=new Float32Array(4),C=new Float32Array(4);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,A);gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,C);gl.readBuffer(gl.COLOR_ATTACHMENT0);
    if(A[0]<=0)return null;return{d:A[0],mat:Math.round(A[1]),n:V.norm([A[2],A[3],C[0]]),col:[C[1]**2,C[2]**2,C[3]**2],p:V.add(cam,V.mul(d,A[0]))}}
}
