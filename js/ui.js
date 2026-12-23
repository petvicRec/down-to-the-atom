import {NAMES} from './micro.js';
import {V,clamp} from './gl.js';
const $=q=>document.querySelector(q);
const UN=[[1,'m'],[1e-2,'cm'],[1e-3,'mm'],[1e-6,'µm'],[1e-9,'nm'],[1e-12,'pm'],[1e-15,'fm']];
export function size(m){for(const[u,n]of UN)if(m>=u*.9995){const v=m/u;return(v>=100?Math.round(v):v>=10?+v.toFixed(0):+v.toFixed(1))+' '+n}return(m/1e-15).toFixed(1)+' fm'}
// Close-up starting points: where to stand, and what to look at.
export class UI{
  constructor(a){this.a=a;this.lad=$('#ladder');this.marks=[[1,'person'],[1e-2,'fingertip'],[1e-4,'hair width'],[1e-5,'cell'],[1e-7,'virus'],[1e-9,'molecule'],[1e-10,'atom'],[1e-14,'nucleus']];
    for(const[m,n]of this.marks){const e=document.createElement('button');e.type='button';e.innerHTML=`<span>${n}</span><i></i>`;e.style.top=this.y(m)*100+'%';e.setAttribute('aria-label',`Zoom to ${n} scale`);e.onclick=()=>a.goScale(m*({1:2,.01:.03,1e-4:4e-4,1e-5:4e-5,1e-7:4e-7,1e-9:4e-9,1e-10:3.5e-10,1e-14:9e-15}[m]||1));this.lad.append(e)}
    $('#light').oninput=e=>{a.S.light=+e.target.value;a.touch()};$('#home').onclick=()=>a.home();
    document.querySelectorAll('[data-spot]').forEach(b=>b.onclick=()=>this.spot(b.dataset.spot))}
  y(m){return clamp((.6-Math.log10(m))/15.4)}
  spot(k){const{a}=this;const p=a.spots[k];const go=()=>{if(k==='leaf'){const c=[.9,.95,1.25];a.flyTo({c,y:-.15,p:-.62,d:.9,then:()=>a.dive([0,0])});return}
      const c=V.add(p,k==='eye'?[.10,.05,.40]:[.10,.05,.62]),f=V.norm(V.sub(p,c));a.flyTo({c,y:Math.atan2(f[0],-f[2]),p:Math.asin(f[1]),d:V.len(V.sub(p,c)),then:()=>a.dive([0,0])})};
    if(a.dist()<.3){a.S.zoom=0;a.S.dive={to:.55,then:go}}else go();this.used()}
  used(){if(!this.u){this.u=1;$('#hint').classList.add('gone')}}
  progress(p){$('#bar').style.transform=`scaleX(${p})`}
  ready(){document.body.classList.add('ready')}
  fail(m){$('#loadmsg').textContent=m;$('#bar').parentElement.hidden=true}
  update(S,d,M){const w=2*d*Math.tan(S.fov/2),k=Math.round(Math.log10(d)*60)+'|'+(S.hit?S.micro.mat:0);if(k===this.k)return;this.k=k;
    const target=w*.24,e=10**Math.floor(Math.log10(target)),n=[5,2,1].find(x=>x*e<=target)*e;const ch=$('#view').clientHeight;$('#rule').style.width=(n/w*ch).toFixed(1)+'px';$('#rulet').textContent=size(n);
    $('#needle').style.top=this.y(d*.5)*100+'%';const h=$('#title'),t=$('#text');let T='',X='';if(S.hit&&d<.05){const i=M.info(S.micro.mat,d);T=i.title;X=i.text}else if(S.hit&&d<.7){T=NAMES[S.micro.mat];X='Keep zooming.'}
    if(this.T!==T){this.T=T;const c=$('#cap');c.classList.remove('in');clearTimeout(this.to);this.to=setTimeout(()=>{h.textContent=T;t.textContent=X;if(T)c.classList.add('in')},170)}}
}
