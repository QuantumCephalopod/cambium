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

// The module owns a single reusable drawing surface across navigation.
// Local pose, ink and size vary; the mesh is lent by Display.
let surface=null
function primitiveSurface(Tetra){
 if(surface)return surface.lost?null:surface
 const canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,failIfMajorPerformanceCaveat:true})
 if(!gl?.drawArraysInstanced)return null
 const vs=`#version 300 es
 precision highp float;
 layout(location=0) in vec4 corner;
 layout(location=1) in vec4 pose;
 layout(location=2) in vec3 ink;
 uniform vec2 extent;
 uniform vec4 orientation,spin[96];
 uniform vec3 tet[4];
 flat out vec4 paint;
 vec3 rotate(vec3 v,vec4 s){
   float x=v.x*s.x-v.y*s.y,y=v.x*s.y+v.y*s.x;
   vec3 p=vec3(x,y*s.z-v.z*s.w,y*s.w+v.z*s.z);
   vec3 q=orientation.yzw;
   return p+2.*cross(q,cross(q,p)+orientation.x*p);
 }
 void main(){
   vec4 turn=spin[int(ink.x)];
   vec3 vertex=rotate(tet[int(corner.x)],turn);
   int opposite=6-int(corner.y+corner.z+corner.w);
   vec3 normal=-normalize(rotate(tet[opposite],turn));
   if(normal.z<=0.){gl_Position=vec4(2.,2.,2.,1.);paint=vec4(0.);return;}
   float light=dot(normal,normalize(vec3(-.45,-.75,.55)));
   float brightness=.25+.68*smoothstep(-.5,.63,light);
   vec3 color=mix(vec3(199.,208.,255.),vec3(149.,255.,214.),ink.y);
   float alpha=ink.z;
   paint=vec4(min(vec3(1.),(color*brightness+55.*smoothstep(.7,1.,light))/255.)*alpha,alpha);
   vec2 xy=pose.xy+vertex.xy*vec2(1.,-1.)*pose.w;
   gl_Position=vec4(xy/extent*vec2(2.,-2.)+vec2(-1.,1.),-.2*pose.z-.0005*vertex.z,1.);
 }`
 const fs=`#version 300 es
 precision highp float;
 flat in vec4 paint;
 out vec4 color;
 void main(){color=paint;}`
 const program=gl.createProgram()
 try{
  for(const [kind,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const shader=gl.createShader(kind)
   gl.shaderSource(shader,text);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 }catch(err){gl.deleteProgram(program);console.warn('Tetra canvas fallback',err);return null}
 gl.useProgram(program)
 const vao=gl.createVertexArray(),buffer=gl.createBuffer()
 gl.bindVertexArray(vao);Tetra.bind(gl,buffer,[4,3])
 gl.bufferData(gl.ARRAY_BUFFER,1024*7*4,gl.DYNAMIC_DRAW)
 const loc=name=>gl.getUniformLocation(program,name),angles=[]
 for(let i=0;i<96;i++){
  const a=i*2.39996,e=Math.acos(1-2*(i+.5)/96)
  angles.push(Math.cos(a),Math.sin(a),Math.cos(e),Math.sin(e))
 }
 gl.uniform4fv(loc('spin[0]'),angles)
 gl.uniform3fv(loc('tet[0]'),Tetra.vertices.flat().map(Math.sign))
 const extent=loc('extent'),orientation=loc('orientation')
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
 const pass={canvas,lost:false,draw(data,q,w,h,target){
  if(canvas.width!==target.width||canvas.height!==target.height){
   canvas.width=target.width;canvas.height=target.height;gl.viewport(0,0,canvas.width,canvas.height)
  }
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniform2f(extent,w,h);gl.uniform4fv(orientation,q)
  gl.bufferSubData(gl.ARRAY_BUFFER,0,data)
  Tetra.draw(gl,data.length/7)
 }}
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pass.lost=true})
 canvas.addEventListener('webglcontextrestored',()=>{if(surface===pass)surface=null})
 surface=pass
 return pass
}

// The two seeded populations belong to the primitive, never to a canvas.
// Positions, samples, focus and phase remain local to each installation.
const populations=new WeakMap()
function population(Tetra,path,P,add,mix){
 let pair=populations.get(Tetra)
 if(!pair)populations.set(Tetra,pair=[])
 const slot=path?1:0
 if(pair[slot])return pair[slot]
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
 const parent=dest.map((v,i)=>v+noise[i]*(edge?.019:.063))
 const nested=parent.map((v,i)=>P[(j+f)%4][i]*.59+v*.41)
 cells.push({parent,nested,f,j,weight:1-b[1]-b[2],jitter:noise.map(x=>x*(edge?.019:.063)),l:b[1],n:b[2],dest,noise,radius,k,spin:Math.floor(random()*96),edge,min:Math.min(...b)})
}
 return pair[slot]=cells
}
let disposeArt=()=>{},memory={path:null}
function installArt(copy,path,projection,language,said){
 const cv=el('canvas','ph-tet')
 const Tetra=globalThis.SSSDisplayNavigation.Tetra
 let gpu=primitiveSurface(Tetra)
 const c=cv.getContext('2d',{willReadFrequently:!gpu})
 cv.dataset.backend=gpu?'webgl2':'canvas2d'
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
const P=[0,3,2,1].map(i=>Tetra.vertices[i].map(Math.sign)),F=P.map((_,i)=>P.filter((_,j)=>i!==j))
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]),sub=(a,b)=>add(a,b,-1),mul=(a,k)=>a.map(v=>v*k),mix=(a,b,t)=>add(a,sub(b,a),t),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>mul(a,1/Math.hypot(...a)),cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
function hinge(a,b,q,end,t){
 let axis=unit(sub(b,a)),o=add(a,axis,dot(sub(q,a),axis)),d=sub(q,o),e=sub(end,o),n=cross(axis,d),theta=t*Math.atan2(dot(n,e),dot(d,e))
 return add(add(o,d,Math.cos(theta)),n,Math.sin(theta))
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
let m=0,t=0,play=true,w,h,s,r,L,glass=false,drag,prev=performance.now()
// Exactly 1024 micro-tetrahedra across the visible constructions.
const cells=population(Tetra,path,P,add,mix)
// End of the construction becomes the next generation of its own seed.
// One persistent stream. Canvas uses stable depth buckets instead of sorting
// objects and WebGL consumes the stream directly with depth testing.
const samples=new Float32Array(1024*7),heads=new Int16Array(512),next=new Int16Array(1024)
let used=0
function geometry(m,phase,ox,oy,linked,hot){
 let t=phase<.68?phase/.68:phase<.84?1:0
 const divide=ease((phase-.72)/.12),gather=ease((phase-.84)/.16)

 const [a,b,c,d]=orientation
 const xx=1-2*(c*c+d*d),xy=2*(b*c-a*d),xz=2*(b*d+a*c)
 const yx=2*(b*c+a*d),yy=1-2*(b*b+d*d),yz=2*(c*d-a*b)
 const zx=2*(b*d-a*c),zy=2*(c*d+a*b),zz=1-2*(b*b+c*c)
 // Only the split shares all positions. The first tile writes relative
 // double-precision coordinates and the remaining tiles read them this frame.
 if(phase>.72&&phase<.84){
  const first=used===0
  let offset=0
  for(const cell of cells){
   if(first){
    const {parent,nested}=cell
    const x=parent[0]+(nested[0]-parent[0])*divide
    const y=parent[1]+(nested[1]-parent[1])*divide
    const z=parent[2]+(nested[2]-parent[2])*divide
    split[offset]=s*(xx*x+xy*y+xz*z)
    split[offset+1]=s*(yx*x+yy*y+yz*z)
    split[offset+2]=zx*x+zy*y+zz*z
   }
   emit(cell,ox,oy,split[offset],split[offset+1],split[offset+2],1-.36*divide,linked,hot,false)
   offset+=3
  }
  return
 }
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
 const spread=m===0?ease(t*8):m===2?.4+.6*ease(t/.32):1
 // The ordinary path keeps coordinates in scalars. Only the
 // final gather needs a second position for interpolation.
 const gathering=phase>=.84
 for(let index=0;index<cells.length;index++){
  const cell=cells[index],{f,l,n,dest,jitter,weight}=cell
  const factor=m===2&&f===0?1:spread
  let size=scale*(.78+.22*factor)
  let x,y,z
  if(m===3){
   const h=2*Math.min(cell.min,(1-cut[f])/3),tip=P[f]
   x=dest[0]-h*tip[0]+jitter[0]
   y=dest[1]-h*tip[1]+jitter[1]
   z=dest[2]-h*tip[2]+jitter[2]
  }else{
   const face=tri[f],v=face[0],e=face[1],g=face[2]
   x=(v[0]*weight+e[0]*l+g[0]*n+jitter[0]*factor)*scale
   y=(v[1]*weight+e[1]*l+g[1]*n+jitter[1]*factor)*scale
   z=(v[2]*weight+e[2]*l+g[2]*n+jitter[2]*factor)*scale
  }
  if(gathering){
   const p=cell.nested
   x=p[0]+(x-p[0])*gather;y=p[1]+(y-p[1])*gather;z=p[2]+(z-p[2])*gather
   size=.64+(size-.64)*gather
  }
  const depth=zx*x+zy*y+zz*z
  emit(cell,ox,oy,s*(xx*x+xy*y+xz*z),s*(yx*x+yy*y+yz*z),depth,size,linked,hot,heat[f]>.12)
 }
}
function emit({radius,spin,j},ox,oy,dx,dy,depth,size,linked,hot,heated){
  const index=used++,i=index*7
  samples[i]=ox+dx
  samples[i+1]=oy-dy
  samples[i+2]=depth
  samples[i+3]=radius*s*size*(linked?2.16:1.846)*13/24
  samples[i+4]=spin
  samples[i+5]=Number(hot?linked:heated&&j%3!==0)
  samples[i+6]=linked?1:Math.min(1,.8+.135*depth)*(hot&&!path?.63:1)
  if(!gpu){
   const bin=Math.max(0,Math.min(511,Math.floor(depth*96+256)))
   next[index]=heads[bin];heads[bin]=index
  }
}
const split=new Float64Array(cells.length*3)
let atlas,cache='',turns
const points=P.map(()=>[0,0,0])
function spinCorners(_,i){
 const ang=i*2.39996,el=Math.acos(1-2*(i+.5)/96)
 return P.map(([x,y,z])=>{
  const a=x*Math.cos(ang)-y*Math.sin(ang),b=x*Math.sin(ang)+y*Math.cos(ang)
  return [a,b*Math.cos(el)-z*Math.sin(el),b*Math.sin(el)+z*Math.cos(el)]
 })
}
function sprites(){
 let key=orientation.join(',')
 if(key===cache)return
 cache=key
 if(!atlas){atlas=document.createElement('canvas');atlas.width=16*48;atlas.height=12*48}
 let g=atlas.getContext('2d',{willReadFrequently:true});g.clearRect(0,0,atlas.width,atlas.height)
 let light=unit([-.45,-.75,.55])
 for(let i=0;i<96;i++){
 turns??=Array.from({length:96},spinCorners)
 const pts=points
 for(let j=0;j<4;j++)project(turns[i][j],pts[j])
 for(let j=0;j<4;j++){
 const p=pts[j];if(p[2]>=0)continue
 const d=-dot(p,light)/Math.sqrt(3),brightness=.25+.68*ease((d+.5)/1.13)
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
function paint(local=false){
 if(gpu){c.drawImage(gpu.canvas,0,0,w,h);return}
 for(let bin=0;bin<heads.length;bin++)for(let index=heads[bin];index!==-1;index=next[index]){
  const i=index*7,x=samples[i],y=samples[i+1],a=samples[i+3]*24/13
  if(local&&Math.hypot(x-L[0],y-L[1])>r/2.5+2*a)continue
  const sprite=samples[i+4]+96*samples[i+5]
  c.globalAlpha=samples[i+6]
  c.drawImage(atlas,sprite%16*48,Math.floor(sprite/16)*48,48,48,x-a,y-a,2*a,2*a)
 }
 c.globalAlpha=1
}
function resize(){w=cv.clientWidth;h=cv.clientHeight;let d=Math.min(3,devicePixelRatio);cv.width=w*d;cv.height=h*d;c.setTransform(d,0,0,d,0,0);s=Math.min(w,h)/3.65;r=s*.8;L=[w*.65,h*.44]}

const ro=new ResizeObserver(resize);ro.observe(cv);resize()
let raf=0,stopped=false
function schedule(){if(!stopped)raf=requestAnimationFrame(tick)}
function project([x,y,z],out){
 const [a,b,d,e]=orientation,tx=2*(d*z-e*y),ty=2*(e*x-b*z),tz=2*(b*y-d*x)
 out[0]=x+a*tx+d*tz-e*ty;out[1]=-(y+a*ty+e*tx-b*tz);out[2]=z+a*tz+b*ty-d*tx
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
 orientation=W.orientation;const hot=focus.key;let key=[SSSDisplayType.fontEpoch(),m,t,w,h,...orientation,hot,glass,glass?L.map(Math.round):0,glass?Math.round(r):0].join('|');if(key===lastKey){schedule();return}lastKey=key
 if(gpu?.lost){gpu=null;cv.dataset.backend='canvas2d'}
 if(!gpu){sprites();heads.fill(-1)}
 const cols=path?1:w>2.65*h?4:h>2.65*w?1:2,rows=path?1:4/cols
 const dx=w/cols,dy=h/rows
 const fontsize=Math.max(8,Math.min(SSSDisplayType.rankPx(0),dy*.14,dx*.118)),band=fontsize*1.85
 s=Math.min(dx,Math.max(1,dy-band))/3.65
 used=0;tiles=[]
 for(let i=0;i<rows*cols;i++){
  const ox=(i%cols+.5)*dx-w/2,oy=(Math.floor(i/cols)+.5)*dy-h/2
  const gene=path||names[i]
  tiles.push({key:gene,x:w/2+ox,y:h/2+oy,dx,dy})
  geometry(path?m:i,t,w/2+ox,h/2+oy-band*.5,hot===gene,hot)
 }
 c.clearRect(0,0,w,h)
 const tile=tiles.find(a=>a.key===hot)
 if(tile){const rad=Math.min(tile.dx,tile.dy)*.5,grad=c.createRadialGradient(tile.x,tile.y,0,tile.x,tile.y,rad);grad.addColorStop(0,'#73ffbc28');grad.addColorStop(1,'#73ffbc00');c.fillStyle=grad;c.fillRect(0,0,w,h)}
 if(gpu)gpu.draw(samples,orientation,w,h,cv)
 paint()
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
 if(glass){c.save();circle(L,r,'#18172c');c.clip();c.translate(...L);c.scale(2.5,2.5);c.translate(-L[0],-L[1]);paint(true);c.restore();c.beginPath();c.arc(...L,r,0,7);c.strokeStyle='#bedad0';c.lineWidth=1;c.stroke()}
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
