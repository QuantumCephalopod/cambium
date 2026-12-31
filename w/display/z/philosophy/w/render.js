(() => {
'use strict';
const id='organism:philosophy';
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
const W=globalThis.SSSWorldView||null,Fields=globalThis.SSSInterlocutorFields||null;
const shader=Object.freeze({
  linkedOverview:true,
  id:'shader:organism:philosophy',
  clear:[0.006,0.009,0.014,1],
  fallbackAlpha:.16,
  /* The overview keeps a quiet coarse body until liquid reveals its owner's
   * admitted representation. Display owns the mask, Philosophy this material. */
  bodyPlaceholder:Object.freeze({state:Object.freeze({blend:false,depthTest:true,depthWrite:true}),fragment:`#version 300 es
precision highp float;
in vec3 vN;in float vRegion;uniform vec3 uPalette[4];out vec4 outColor;
void main(){float light=.5+.5*dot(normalize(vN),normalize(vec3(-.35,.6,.72)));
  vec3 c=uPalette[int(clamp(floor(vRegion+.5),0.,3.))];
  outColor=vec4(mix(vec3(.045,.055,.065),c*.42,.25+.55*light),1.);}`}),
  state:Object.freeze({blend:true,depthTest:true,depthWrite:false}),
  fragment:`#version 300 es
precision highp float;
in vec3 vN;
in vec3 vW;
in float vRegion;
uniform float uTime;
uniform float uFocus;
uniform vec2 uResolution;
uniform vec3 uPalette[4];
out vec4 outColor;
float hash21(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float dotScreen(vec2 p,float radius){vec2 q=fract(p/6.0)-.5;float d=length(q);return 1.-smoothstep(radius,radius+.09,d);}
void main(){
  vec3 n=normalize(vN);
  vec3 eye=normalize(vec3(0.,0.,3.15)-vW);
  float facing=.5+.5*dot(n,normalize(vec3(.28,.52,.81)));
  float fres=pow(1.-abs(dot(n,eye)),1.65);
  int ri=int(clamp(floor(vRegion+.5),0.,3.));
  vec3 c=uPalette[ri];
  float selected=(uFocus<-.5||abs(vRegion-uFocus)<.2)?1.:.42;
  float drift=.5+.5*sin((vW.x*1.9-vW.y*2.7+vW.z*1.15)*24.+uTime*.08+vRegion*2.3);
  float tone=clamp(.22+.52*facing+.18*fres+.08*drift,0.,1.);
  float dots=dotScreen(gl_FragCoord.xy+vec2(vRegion*2.4,uTime*.18),mix(.11,.34,1.-tone));
  float grain=hash21(gl_FragCoord.xy+floor(uTime*8.)*vec2(7.1,3.7))-.5;
  float crosshatch=.5+.5*sin(gl_FragCoord.x*.31+gl_FragCoord.y*.17+vRegion*1.7);
  vec3 ink=mix(vec3(.008,.011,.017),c*.63,.24+.40*fres+.12*facing);
  ink*=.72+.22*tone;
  ink+=c*(.035*dots+.025*crosshatch*fres);
  ink+=grain*.032;
  float alpha=(.10+.15*fres+.055*dots+.045*drift)*mix(.68,1.,selected);
  outColor=vec4(pow(max(ink,0.),vec3(.94)),clamp(alpha,.075,.34));
}`
});
let markerLayer=null,markerHost=null;
function nodeAt(root,path){let n=root;for(const g of path){n=n?.children?.[g];if(!n)return null}return n}
function titleMap(){
  const el=document.getElementById('site-registry');if(!el)return new Map();
  try{const r=JSON.parse(el.textContent);return new Map((r.interlocutors||[]).map(s=>[s.id,s.title||s.id.replace(/^organism:/,'')]))}catch(_){return new Map()}
}
function targets(){
  if(!W)return [];
  const titles=titleMap();
  return W.globalTargets.filter(t=>t.path).map(t=>({target:t,address:t.path||'ε',label:(t.interlocutorIds||[]).map(x=>titles.get(x)||x.replace(/^organism:/,'')).join(' + ')}));
}
function ensureMarkers(host){
  if(markerLayer&&markerHost===host)return markerLayer;
  markerLayer?.remove();markerHost=host;markerLayer=document.createElement('div');
  markerLayer.className='philosophy-global-sites';markerLayer.setAttribute('aria-label','Mounted global site addresses');host.append(markerLayer);return markerLayer;
}
function positionMarkers(){
  if(!markerLayer||!markerHost||markerHost.hidden||!Fields)return;
  const field=Fields.get(id);if(!field?.projectAddressCenter)return;
  for(const b of markerLayer.querySelectorAll('.philosophy-global-site')){
    const p=field.projectAddressCenter(b.dataset.address||'');
    b.style.left=p.x+'px';b.style.top=p.y+'px';b.style.opacity=String(p.z<-.18?.42:.96);
    b.dataset.active=String((b.dataset.address||'')===(W?.activeGlobalAddress||''));
  }
}
function renderMarkers(host){
  const layer=ensureMarkers(host);layer.hidden=false;layer.replaceChildren();
  for(const row of targets()){
    const b=document.createElement('button');b.type='button';b.className='philosophy-global-site';b.dataset.address=row.target.path||'';
    const a=document.createElement('small');a.textContent=row.address;
    const label=document.createElement('span');label.textContent='['+row.label.toLowerCase()+']';
    b.append(a,label);
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();W?.requestGlobalTarget(row.target,'philosophy-mounted-site',{x:e.clientX,y:e.clientY})});
    layer.append(b);
  }
  requestAnimationFrame(positionMarkers);
}
addEventListener('sss:orientation',positionMarkers);addEventListener('resize',positionMarkers);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
let describe=null;const lockIds=new Set();
/* Philosophy lends the shared droplette its lockable tissue: the Description field and the mounted
 * site-holon bodies in its field. Display owns the lock; Philosophy only says what is present. */
function offerLocks(host){
  const Lens=globalThis.SSSDisplayLens;if(!Lens?.offer)return;
  for(const x of lockIds)Lens.withdraw(x);lockIds.clear();
  const live=()=>host&&!host.hidden&&host.isConnected!==false;
  for(const row of targets())for(const site of row.target.interlocutorIds||[]){
    if(site===id)continue;
    lockIds.add(Lens.offer(id+'|'+site,{kind:'body',foreground:frame=>frame.fieldId===id?frame.drawBody(site):false,point:()=>{if(!live())return null;const f=Fields?.get(id),b=f?.projectBody?.(site);if(!b||!f.canvas)return null;const r=f.canvas.getBoundingClientRect();return {x:r.left+b.x,y:r.top+b.y,r:b.r}}}));
  }
}
function withdrawLocks(){const Lens=globalThis.SSSDisplayLens;for(const x of lockIds)Lens?.withdraw(x);lockIds.clear()}
function fitDescription(){if(!describe?.el?.isConnected)return;const c=describe.ui.carrier,b=describe.ui.field('description').bounds;describe.el.style.inlineSize=b.w*c.w+'px';describe.el.style.blockSize=b.h*c.h+'px';describe.ui.refresh()}
addEventListener('resize',fitDescription);

let disposeArt=()=>{},memory={path:null}
function installArt(copy,path,projection,language,said){
 const cv=el('canvas','ph-tet'),c=cv.getContext('2d',{willReadFrequently:true})
 let saved=memory.path===path?memory:null
 const de=language==='de',names='wxyz'
 cv.tabIndex=0;cv.role='img';cv.setAttribute('aria-label',[said.position,...(said.body||[])].filter(Boolean).join(' '))
 copy.append(cv)
 cv.dataset.paths=path||names
 const focus=globalThis.PhilosophyFocus,mini=document.getElementById('navTwin')
 const title=k=>{const n=nodeAt(projection.root,k);return n?.[language]||n?.en||n?.noun||k}
 let pointer=null,tiles=[],orientation=W.orientation,pressed=''
 const select=k=>{if(k&&k!==path)W.inspect(k,'philosophy-focus')}
 const press=e=>{
   pressed=''
   if(e.button===0&&e.isPrimary){
     pointer={x:e.clientX,y:e.clientY,target:e.target}
     focus.sync()
     pressed=focus.key
     if(pressed&&e.target===mini){
       e.preventDefault();e.stopImmediatePropagation();clear();select(pressed);return
     }
   }
   clear()
 }
 const capture=e=>{pointer=e.pointerType==='touch'||e.buttons?null:{x:e.clientX,y:e.clientY,target:e.target};focus.sync()}
 const clear=()=>{pointer=null;focus.sync()}
 const leave=e=>{if(!e.relatedTarget)clear()}
 const ac=new AbortController(),opts={capture:true,signal:ac.signal}
 addEventListener('pointermove',capture,opts);addEventListener('pointerdown',press,opts);addEventListener('pointerout',leave,opts);addEventListener('blur',clear,opts)
 focus.pressed=()=>pressed;focus.select=select;focus.read=()=>{
  if(!pointer||!cv.isConnected||drag)return null
  let {x,y,target}=pointer,key='',source=''
  const field=Fields?.get(id)
  if(target===cv){
    const b=cv.getBoundingClientRect()
    key=tiles.find(a=>Math.abs(x-b.left-a.x)<=a.dx*.49&&Math.abs(y-b.top-a.y)<=a.dy*.49)?.key
    source='animation'
  }else if(target===mini){
    const b=mini.getBoundingClientRect()
    key=focus.pick(focus.mini(),(x-b.left)*mini.width/b.width,(y-b.top)*mini.height/b.height);source='compass'
  }else if(field&&(target===field.canvas)){
    const b=field.canvas.getBoundingClientRect()
    if(field.siteHit(x-b.left,y-b.top))return null
    key=focus.pick(field.firstRank(),x-b.left,y-b.top);source='background'
  }
  return key?[key,source]:null
 }
 const green='#c6fbd3',ivory='#f1ede0'
const P=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],E=[[0,1],[0,2],[0,3],[1,2],[2,3],[3,1]],F=P.map((_,i)=>P.filter((_,j)=>i!==j))
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]),sub=(a,b)=>add(a,b,-1),mul=(a,k)=>a.map(v=>v*k),mix=(a,b,t)=>add(a,sub(b,a),t),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>mul(a,1/Math.hypot(...a)),cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
function hinge(a,b,q,end,t){
 let axis=unit(sub(b,a)),o=add(a,axis,dot(sub(q,a),axis)),d=sub(q,o),e=sub(end,o),n=cross(axis,d),theta=t*Math.atan2(dot(n,e),dot(d,e))
 return add(add(o,d,Math.cos(theta)),n,Math.sin(theta))
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
let m=0,t=0,play=true,w,h,s,r,L,glass=false,drag,prev=performance.now()
// Exactly 1024 micro-tetrahedra across the visible constructions.
const perFace=path?256:64, interior=path?190:37, chain=path?21:8
let state=913
function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
const cells=[],axis=[[1,0,0],[0,1,0],[0,0,1]]
for(let f=0;f<4;f++)for(let j=0;j<perFace;j++){
 let b=[1/3,1/3,1/3],edge=j>=interior
 if(!edge){
  let code=(j*31)%243
  for(let k=0;k<(path?5:4);k++){b=mix(b,axis[code%3],.5);code=Math.floor(code/3)}
  if(j%6===0){let a=Math.sqrt(random()),v=random();b=[1-a,a*(1-v),a*v]}
 }else if(j<perFace-3){let n=j-interior,k=Math.floor(n/chain);b=mix(axis[k],axis[(k+1)%3],(n%chain+.5)/chain)}
 else b=axis[j%3]
 let ids=[0,1,2,3].filter(i=>i!==f),weights=P.map((_,i)=>i===f?0:b[ids.indexOf(i)])
 let dest=P.reduce((v,p,i)=>add(v,p,weights[i]),[0,0,0]),noise=axis.map(()=>random()-.5)
 let radius=(path?1:1.75)*(j>=perFace-3?.073:edge?.032:.046)*(.76+random()*.54)
 let k=ids.reduce((a,i)=>weights[i]>weights[a]?i:a)
 cells.push({f,j,weights,dest,noise,radius,k,spin:Math.floor(random()*96),edge,min:Math.min(...b)})
}
// End of the construction becomes the next generation of its own seed.
function geometry(m,phase){
 let t=phase<.68?phase/.68:phase<.84?1:0
 const divide=ease((phase-.72)/.12),gather=ease((phase-.84)/.16)

 let scale=1,tri=F.map(f=>f.slice()),heat=[0,0,0,0],u=ease((t-.32)/.68)
 if(m===0){
 // Three rays first, then each pair of tips closes a side.
 let tips=P.map((p,i)=>i?mix(P[0],p,ease((6.6*t-i+1)/1.6)):p)
 tri=F.map((face,f)=>face.map(v=>tips[P.indexOf(v)]))
 let seq=[3,1,2]
 seq.forEach((f,i)=>{
  let v=ease((6.6*t-i-3)/1.6);heat[f]=4*v*(1-v)
  let a=P[(i+1)],b=P[1+(i+1)%3]
  tri[f][F[f].indexOf(b)]=mix(P[0],tips[P.indexOf(b)],v)
 })
 let v=ease((6.6*t-5)/1.6)
 tri[0]=[mix(P[0],P[1],v),mix(P[0],P[2],v),mix(P[0],P[3],v)]
 }else if(m===1){
 let [a,b,d,f]=P,v=ease((t-.36)/.47),q=mix(mix(a,b,.5),d,ease(t/.36)),p=t<.36?q:hinge(a,b,d,f,v),j=ease((t-.83)/.17)
 tri=[[b,q,mix(q,p,j)],[a,q,mix(q,p,j)],[a,b,p],[a,b,q]]
 heat[2]=4*v*(1-v)
 }else if(m===2){
 scale=.54+.46*u*u
 for(let f=1;f<4;f++){
 let [,a,b]=F[f],mid=mix(a,b,.5),tip=sub(add(a,b),P[f])
 tri[f][0]=mix(mid,hinge(a,b,tip,P[0],u),ease(t/.32));heat[f]=.82*4*u*(1-u)
 }
 }
 let cut=P.map((_,i)=>ease(t*4-i))
 if(m===3)heat=cut.map(v=>4*v*(1-v))
 let points=[]
 for(let a of cells){
  let {f,j,weights,dest,noise,radius,k,spin,edge}=a,q
  if(m===3){
   // Lift each triangular face into three cube patches. The moving
   // cutting plane clamps their common barycentric height.
   let h=Math.min(a.min,(1-cut[f])/3)
   q=add(dest,P[f],-2*h)
  }else{
   let [v,b,d]=tri[f],ids=F[f]
   let l=weights[P.indexOf(ids[1])],n=weights[P.indexOf(ids[2])]
   q=[0,1,2].map(i=>v[i]*(1-l-n)+b[i]*l+d[i]*n)
  }
  let spread=1
  if(m===0)spread=ease(t*8)
  if(m===2&&f>0)spread=.4+.6*ease(t/.32)
  let world=mul(add(q,noise,(edge?.019:.063)*spread),scale)
  let size=scale*(.78+.22*spread)
  if(phase>.72&&phase<1){
   // Each child is a contracted image of the same parent at its corresponding vertex.
   const parent=add(dest,noise,edge?.019:.063)
   const nested=mix(P[(j+f)%4],parent,.41)
   world=phase<.84?mix(parent,nested,divide):mix(nested,world,gather)
   size=phase<.84?1-.36*divide:.64+(size-.64)*gather
  }
  let pos=project(world,s)
  points.push({x:pos[0],y:pos[1],depth:pos[2],rad:radius*s*size,spin,hot:heat[f]>.12&&j%3!==0})
 }
 return points.sort((a,b)=>a.depth-b.depth)
}
let atlas,cache=''
function sprites(){
 let key=orientation.join(',')
 if(key===cache)return
 cache=key
 if(!atlas){atlas=document.createElement('canvas');atlas.width=16*48;atlas.height=12*48}
 let g=atlas.getContext('2d',{willReadFrequently:true});g.clearRect(0,0,atlas.width,atlas.height)
 let light=unit([-.45,-.75,.55])
 for(let i=0;i<96;i++){
 let ang=i*2.39996,el=Math.acos(1-2*(i+.5)/96)
 let pts=P.map(([x,y,z])=>{
 let a=x*Math.cos(ang)-y*Math.sin(ang),b=x*Math.sin(ang)+y*Math.cos(ang)
 let [X,Y,Z]=project([a,b*Math.cos(el)-z*Math.sin(el),b*Math.sin(el)+z*Math.cos(el)],1)
 return [X-w/2,Y-h/2,Z]})
 for(let j=0;j<4;j++){
 let n=mul(unit(pts[j]),-1);if(n[2]<=0)continue
 let d=dot(n,light),brightness=.25+.68*ease((d+.5)/1.13)
 for(let hot=0;hot<2;hot++){
 let index=i+96*hot,ox=index%16*48+24,oy=Math.floor(index/16)*48+24
 let color=(hot?[149,255,214]:[199,208,255]).map(x=>Math.min(255,Math.round(x*brightness+55*ease((d-.7)/.3))))
 g.fillStyle=g.strokeStyle='rgb('+color.join(',')+')';g.lineWidth=.85;g.beginPath()
 pts.forEach(([x,y],k)=>{if(j!==k)g.lineTo(ox+x*13,oy+y*13)})
 g.closePath();g.fill();g.stroke()
 }
 }
 }
}
function render(points,local=false){
 for(let p of points){
 if(local&&Math.hypot(p.x-L[0],p.y-L[1])>r/2.5+2*p.rad)continue
 let i=p.spin+(p.hot?96:0),a=p.rad*(p.linked?2.16:1.846)
 c.globalAlpha=p.linked?1:Math.min(1,.8+.135*p.depth)*(focus.key&&!path?.63:1)
 c.drawImage(atlas,i%16*48,Math.floor(i/16)*48,48,48,p.x-a,p.y-a,2*a,2*a)
 }
 c.globalAlpha=1
}
function resize(){w=cv.clientWidth;h=cv.clientHeight;let d=Math.min(3,devicePixelRatio);cv.width=w*d;cv.height=h*d;c.setTransform(d,0,0,d,0,0);s=Math.min(w,h)/3.65;r=s*.8;L=[w*.65,h*.44]}

const ro=new ResizeObserver(resize);ro.observe(cv);resize()
let raf=0,stopped=false
function schedule(){if(!stopped)raf=requestAnimationFrame(tick)}
function project([x,y,z],k){
 const [a,b,d,e]=orientation,tx=2*(d*z-e*y),ty=2*(e*x-b*z),tz=2*(b*y-d*x)
 return [w/2+k*(x+a*tx+d*tz-e*ty),h/2-k*(y+a*ty+e*tx-b*tz),z+a*tz+b*ty-d*tx]
}
function circle([x,y],r,col){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=col;c.fill()}
let lastKey;function tick(now){
 if(stopped||!cv.isConnected)return
 if(document.hidden||!w||!h){prev=now;schedule();return}
 const lens=globalThis.SSSDisplayLens?.snapshot?.()?.lens
 glass=false
 if(lens&&!lens.docked){
 let b=cv.getBoundingClientRect();L=[lens.x-b.left,lens.y-b.top];r=Math.min(lens.hx,lens.hy)
 glass=!lens.lock&&L[0]>-r&&L[0]<w+r&&L[1]>-r&&L[1]<h+r
 }
 if(cv.dataset.loupe!==(glass?'active':'idle'))cv.dataset.loupe=glass?'active':'idle'
 const elapsed=Math.max(0,now-prev);prev=now
 if(play){
  t=(t+Math.min(elapsed,200)/10800)%1
 }
 orientation=W.orientation;const hot=focus.key;let key=[SSSDisplayType.fontEpoch(),m,t,w,h,...orientation,hot,glass,glass?L.map(Math.round):0,glass?Math.round(r):0].join('|');if(key===lastKey){schedule();return}lastKey=key;sprites();const cols=path?1:w>2.65*h?4:h>2.65*w?1:2,rows=path?1:4/cols
 const dx=w/cols,dy=h/rows
 const fontsize=Math.max(8,Math.min(SSSDisplayType.rankPx(0),dy*.14,dx*.118)),band=fontsize*1.85
 s=Math.min(dx,Math.max(1,dy-band))/3.65
 const g=[];tiles=[]
 for(let i=0;i<rows*cols;i++){
  const block=geometry(path?m:i,t)
  const ox=(i%cols+.5)*dx-w/2,oy=(Math.floor(i/cols)+.5)*dy-h/2
  const gene=path||names[i]
  tiles.push({key:gene,x:w/2+ox,y:h/2+oy,dx,dy})
  for(const p of block){p.x+=ox;p.y+=oy-band*.5;p.linked=hot===gene;if(hot)p.hot=p.linked;g.push(p)}
 }
 c.clearRect(0,0,w,h)
 const tile=tiles.find(a=>a.key===hot)
 if(tile){const rad=Math.min(tile.dx,tile.dy)*.5,grad=c.createRadialGradient(tile.x,tile.y,0,tile.x,tile.y,rad);grad.addColorStop(0,'#73ffbc28');grad.addColorStop(1,'#73ffbc00');c.fillStyle=grad;c.fillRect(0,0,w,h)}
 render(g)
 c.save()
 c.textAlign='center';c.textBaseline='middle'
 c.font=fontsize+'px "SpriteSheet Mono", monospace'
 const labels=tiles.map(a=>title(a.key))
 const width=Math.max(...labels.map(t=>c.measureText(t).width))
 if(width>dx*.94)c.font=(fontsize*dx*.94/width)+'px "SpriteSheet Mono", monospace' 
 for(const a of tiles){
  const on=hot===a.key
  c.fillStyle=on?'#adffda':hot?'#898e99':'#d0d5df'
  c.shadowBlur=on?7:0;c.shadowColor='#69ffcf'
  SSSDisplayType.fillText(c,title(a.key),a.x,a.y+Math.min(dy/2-band*.6,dx*.52),dx*.94)
 }
 c.restore()
 if(glass){c.save();circle(L,r,'#18172c');c.clip();c.translate(...L);c.scale(2.5,2.5);c.translate(-L[0],-L[1]);render(g,true);c.restore();c.beginPath();c.arc(...L,r,0,7);c.strokeStyle='#bedad0';c.lineWidth=1;c.stroke()}
 schedule()
}
function choose(i){m=i;t=0;play=true}

cv.onpointerdown=e=>{let x=e.offsetX,y=e.offsetY;cv.setPointerCapture(e.pointerId);drag={x,y,startX:x,startY:y,L,lens:glass&&Math.hypot(x-L[0],y-L[1])<=r}}
cv.onpointermove=e=>{if(!drag)return;let dx=e.offsetX-drag.x,dy=e.offsetY-drag.y;if(Math.hypot(e.offsetX-drag.startX,e.offsetY-drag.startY)>3)drag.moved=true;if(drag.lens)L=[Math.max(r,Math.min(w-r,drag.L[0]+dx)),Math.max(r,Math.min(h-r,drag.L[1]+dy))];else{W.rotateBy(dx,dy,"philosophy-art");drag.x=e.offsetX;drag.y=e.offsetY}}
function toggle(){if(t===1)choose(m);else play=!play}
cv.onpointerup=()=>{const tap=drag&&!drag.moved;drag=null;if(tap){if(pressed&&pressed!==path)select(pressed);else toggle()}};cv.onpointercancel=()=>drag=null

 cv.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle()}}
 choose(Math.max(0,names.indexOf(path)))
 if(saved){({t,m,play}=saved)}
 else if(!path)t=.28
 if(!saved&&matchMedia('(prefers-reduced-motion: reduce)').matches){play=false;t=.39}
 disposeArt=()=>{disposeArt=()=>{};ac.abort();focus.pressed=null;focus.select=null;focus.read=null;focus.sync();memory={path,t,m,play};stopped=true;cancelAnimationFrame(raf);ro.disconnect()}
 schedule()
}
function render({host,content,projection,path='',language='en',ui=null}={}){
  if(!host||!content||!projection?.root)return false;
  const node=path?nodeAt(projection.root,path):projection.root,said=projection.expression?.[path]?.[language]||{};
  host.hidden=false;content.className='interlocutor-content philosophy-content';content.replaceChildren();
  const copy=el('section',path?'locus':'root');copy.lang=language;
  disposeArt();copy.classList.add('ph-art')
  installArt(copy,path,projection,language,said)
  content.append(copy);
  if(ui){describe={el:copy,ui};fitDescription();ui.bind(copy,'description')}
  offerLocks(host);markerLayer?.remove();markerLayer=null;return true; /* site labels are now Display body labels */
}
function unmount({host,content}={}){disposeArt();withdrawLocks();if(markerLayer)markerLayer.hidden=true;if(host)host.hidden=true;if(content)content.replaceChildren()}
modules.set(id,Object.freeze({id,shader,render,unmount,fieldProjection:projection=>projection}));
})();
