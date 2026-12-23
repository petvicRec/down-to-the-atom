// Small WebGL2 + vector helpers.
export const V = {
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len:a=>Math.hypot(a[0],a[1],a[2]),
  norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t] };
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function rng(seed){let s=seed>>>0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function mul4(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
// Rotation-only view matrix: everything is drawn relative to the camera, which keeps precision.
export const viewRot=(r,u,f)=>new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,0,0,0,1]);
export function persp(fy,as,n,f,jx=0,jy=0,sx=0,sy=0){const t=1/Math.tan(fy/2);return new Float32Array([t/as,0,0,0,0,t,0,0,jx+sx*t/as,jy+sy*t,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
export function ortho(w,h,n,f){return new Float32Array([1/w,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])}
export class GL{
  constructor(canvas){
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
    if(!gl)throw new Error('This browser has no WebGL 2, which the 3D world needs.');
    this.gl=gl;if(!gl.getExtension('EXT_color_buffer_float'))throw new Error('This graphics card cannot render in high dynamic range.');
    gl.getExtension('OES_texture_float_linear');this.par=gl.getExtension('KHR_parallel_shader_compile');
    this.empty=gl.createVertexArray();
  }
  prog(vs,fs,name=''){const gl=this.gl,p=gl.createProgram(),mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n'+s);gl.compileShader(o);gl.attachShader(p,o);return o};
    const v=mk(gl.VERTEX_SHADER,vs),f=mk(gl.FRAGMENT_SHADER,fs);gl.linkProgram(p);
    const P={p,name,u:null,ready:()=>!this.par||gl.getProgramParameter(p,this.par.COMPLETION_STATUS_KHR),
      use:()=>{if(!P.u){if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const e=name+': '+(gl.getShaderInfoLog(v)||'')+(gl.getShaderInfoLog(f)||'')+gl.getProgramInfoLog(p);console.error(e);throw new Error(e)}
        P.u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);P.u[a.name.replace('[0]','')]={l:gl.getUniformLocation(p,a.name),t:a.type,s:a.size}}}
        gl.useProgram(p);return P},
      set:o=>{for(const k in o){const u=P.u[k];if(!u)continue;const x=o[k];switch(u.t){case gl.FLOAT:u.s>1?gl.uniform1fv(u.l,x):gl.uniform1f(u.l,x);break;case gl.FLOAT_VEC2:gl.uniform2fv(u.l,x);break;case gl.FLOAT_VEC3:gl.uniform3fv(u.l,x);break;case gl.FLOAT_VEC4:gl.uniform4fv(u.l,x);break;case gl.FLOAT_MAT4:gl.uniformMatrix4fv(u.l,false,x);break;case gl.FLOAT_MAT3:gl.uniformMatrix3fv(u.l,false,x);break;default:gl.uniform1i(u.l,x)}}return P},
      tex:(n,unit,t,target)=>{if(P.u[n]){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(target||gl.TEXTURE_2D,t);gl.uniform1i(P.u[n].l,unit)}return P}};return P}
  buf(d){const gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b}
  vao(attrs,index){const gl=this.gl,v=gl.createVertexArray();gl.bindVertexArray(v);
    for(const[loc,b,size,stride=0,off=0,div=0]of attrs){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,off);if(div)gl.vertexAttribDivisor(loc,div)}
    if(index){const b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)}gl.bindVertexArray(null);return v}
  tex(w,h,ifmt,fmt,type,data,o={}){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    if(data&&data.width)gl.texImage2D(gl.TEXTURE_2D,0,ifmt,fmt,type,data);else gl.texImage2D(gl.TEXTURE_2D,0,ifmt,w,h,0,fmt,type,data||null);
    const f=o.nearest?gl.NEAREST:gl.LINEAR;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip?gl.LINEAR_MIPMAP_LINEAR:f);
    const wr=o.wrap||gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr);
    if(o.mip){gl.generateMipmap(gl.TEXTURE_2D);const e=gl.getExtension('EXT_texture_filter_anisotropic');if(e)gl.texParameterf(gl.TEXTURE_2D,e.TEXTURE_MAX_ANISOTROPY_EXT,8)}return t}
  target(w,h,n=1,ifmt){const gl=this.gl,f=gl.createFramebuffer(),t=[];gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    for(let i=0;i<n;i++){t[i]=this.tex(w,h,ifmt||gl.RGBA16F,gl.RGBA,gl.FLOAT);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t[i],0)}
    gl.drawBuffers(t.map((_,i)=>gl.COLOR_ATTACHMENT0+i));return{f,t,w,h,del(){t.forEach(x=>gl.deleteTexture(x));gl.deleteFramebuffer(f)}}}
  msaa(w,h,s=4){const gl=this.gl,f=gl.createFramebuffer(),c=gl.createRenderbuffer(),d=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.RGBA16F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);
    gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT32F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
    return{f,w,h,del(){gl.deleteRenderbuffer(c);gl.deleteRenderbuffer(d);gl.deleteFramebuffer(f)}}}
  full(){const gl=this.gl;gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3)}
}
export const FULLVS=`out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
export const NOISE=`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p.yzx*2.03+1.7;a*=.5;}return s;}
// F1, F2, cell id
vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g);vec2 r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h21(i+g+7.);}else b=min(b,d);}return vec3(sqrt(a),sqrt(b),id);}
`;
