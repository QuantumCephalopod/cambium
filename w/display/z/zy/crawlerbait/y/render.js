(() => {
'use strict';
const typeInk=(ctx,...args)=>{if(globalThis.SSSDisplayType?.fillText)return globalThis.SSSDisplayType.fillText(ctx,...args);ctx.fillText(...args)};
const id='organism:crawlerbait';
// Owner attachments and this renderer share the content-addressed asset directory.
const scriptURL=globalThis.document?.currentScript?.src;
const evidenceBase=scriptURL?new URL(scriptURL.replace(/\.js$/,'-detail/')):null;
let evidenceRequest=null,evidenceView=null;
const geometry=globalThis.SSSDisplayNavigation;
if(!geometry?.cellTet||!geometry.childTet)throw new Error('Display cell geometry required');
const GENES=geometry.GENES;
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
let inspectorHost=null,selectedAddress='',crawlerById=new Map(),lastProjection=null;
let growth=null,fieldCache=null,fieldRevision=-1,baitFold=null;
let VISITS=null,ROOMS=null,REEF=null;

/* ============ KINDS — one exhaustive CCCC split of what a being did (z/tide.py) ============
 * Each kind owns one quarter of the complex phase circle, and one riso ink. */
const KIND=Object.freeze({
  w:Object.freeze({name:'Feeder',   gene:'CREATE',   phase:0,           speed:1.3,ink:'#b48cff',does:'writes into our own apertures'}),
  x:Object.freeze({name:'Harvester',gene:'COPY',     phase:Math.PI*.5,  speed:1.0,ink:'#58d3c4',does:'takes what exists, in one visit'}),
  y:Object.freeze({name:'Prober',   gene:'CONTROL',  phase:Math.PI,     speed:1.6,ink:'#ff5b36',does:'reaches for what we never offered'}),
  z:Object.freeze({name:'Dweller',  gene:'CULTIVATE',phase:Math.PI*1.5, speed:.6, ink:'#e6c25c',does:'returns, day after day'})
});
const STORY=Object.freeze([
  'Every request to this site is an encounter.',
  'The first time anyone asks for a path, a place condenses. When two places would collide, one divides and both sink a rank deeper.',
  'Every visitor becomes a being. Private recognition condenses into an opaque body genome; the measurements themselves never enter the public skin.',
  'They walk the edges of that space — up onto long roads, down into fine ones — and give way to whoever has further to go.'
]);
const STORY_DE=Object.freeze(['Jede Anfrage an diese Seite ist eine Begegnung.','Wenn zum ersten Mal ein Pfad angefragt wird, entsteht ein Ort. Treffen zwei Orte aufeinander, teilt sich ihr Raum und beide sinken einen Rang tiefer.','Jeder Besucher wird zu einem Being. Private Erkennung verdichtet sich zu einem undurchsichtigen Körpergenom; die Messdaten selbst gelangen nie in die öffentliche Haut.','Sie gehen entlang der Kanten dieses Raums: hinauf auf lange Wege, hinunter in feine. Wer weiter muss, bekommt Vorfahrt.']);
const stories=()=>globalThis.SSSWorldView?.language==='de'?STORY_DE:STORY;
const KIND_DE={w:'schreibt erfolgreich in unsere offenen Schnittstellen',x:'liest in einem einzelnen Besuch',y:'trifft auf eine abgewiesene Anfrage',z:'kehrt an mehreren Tagen zurück'};
const opaqueSeed=value=>Number.parseInt(String(value).slice(0,8),16)>>>0;

/* Public encounters compose a place. Four equal-rank constituents become one
 * parent; incomplete groups remain independently present. Blocks are source
 * prefix summaries, not another address registry or a catalog of time states. */
function finish(iterator){let step;do{step=iterator.next()}while(!step.done);return step.value}
function buildVisits(projection){return finish(buildVisitsSteps(projection))}
function* buildVisitsSteps(projection){
  const genomes=new Map((projection.crawlers||[]).map(c=>[c.id,String(c.genome||c.id)])),places=new Map();
  for(const [order,e]of (projection.encounters||[]).entries()){
    if(order%64===0)yield;
    const t=typeof e.t==='number'&&projection.indexedTimes?e.t:Date.parse(e.t);if(!Number.isFinite(t))continue;
    let p=places.get(e.path);if(!p)places.set(e.path,p={events:[],levels:[],visitors:[]});
    p.events.push({t,id:e.crawler,order});
  }
  function prepare(p){
    if(p.ready)return;p.events.sort((a,b)=>a.t-b.t||a.order-b.order);const ids=new Set();
    p.levels[0]=p.events.map(e=>{ids.add(e.id);p.visitors.push(ids.size);const seed=opaqueSeed(genomes.get(e.id)||e.id),phase=seed/4294967296*Math.PI*2;return {count:1,rank:0,re:Math.cos(phase),im:Math.sin(phase),form:Array.from({length:4},(_,i)=>.6+.4*((seed>>>(i*8))&255)/255),children:null}});
    for(let rank=1;p.levels[rank-1].length>=4;rank++){
      const prev=p.levels[rank-1],next=[];
      for(let i=0;i+3<prev.length;i+=4){const children=prev.slice(i,i+4);next.push({count:children.reduce((n,c)=>n+c.count,0),rank,re:children.reduce((n,c)=>n+c.re,0),im:children.reduce((n,c)=>n+c.im,0),form:[0,1,2,3].map(i=>children.reduce((n,c)=>n+c.form[i],0)),children})}p.levels.push(next);
    }p.ready=true;
  }
  function at(path,t){const p=places.get(path);if(!p)return {count:0,beings:0,roots:[]};prepare(p);
    let lo=0,hi=p.events.length;while(lo<hi){const mid=(lo+hi)>>>1;if(p.events[mid].t<=t)lo=mid+1;else hi=mid}
    const count=lo,roots=[];let offset=0,remaining=count;
    for(let r=p.levels.length-1;r>=0;r--){const size=4**r;while(remaining>=size){roots.push({node:p.levels[r][offset/size],offset});offset+=size;remaining-=size}}
    return {count,beings:count?p.visitors[count-1]:0,roots};
  }
  return {at,places};
}
function placeVisits(path,t){return VISITS?.at(path,t)||{count:0,beings:0,roots:[]}}

// Wall material is a sum of the visits to a realized address prefix. Later
// subdivisions of an exact place don't erase its earlier witnesses. Ordered
// checkpoints serve seeks and reverse playback without visiting hidden Baits.
function roomHistory(size,timeOf,addressOf,genomeOf,rowsOfPlace){
  const blockSize=4**3,signatures=new Map(),places=new Map();
  let times,addresses,root,clock;
  const makeNode=rows=>({rows,children:null,checkpoints:[[0,0,0,0,0,0]],current:null});
  function nodeAt(path){
    if(!root){
      times=Float64Array.from({length:size},(_,i)=>timeOf(i));
      addresses=Array.from({length:size},(_,i)=>addressOf(i));
      const rows=Uint32Array.from(times.keys()).sort((a,b)=>times[a]-times[b]);
      root=makeNode(rows.filter(i=>Number.isFinite(times[i])&&addresses[i]));
    }
    let node=root;
    for(let depth=0;depth<path.length;depth++){
      if(!node.children){
        const children={w:[],x:[],z:[],y:[]};
        for(const row of node.rows)children[addresses[row][depth]]?.push(row);
        node.children=Object.fromEntries(GENES.map(gene=>[gene,makeNode(Uint32Array.from(children[gene]))]));
      }
      node=node.children[path[depth]];
      if(!node.rows.length)return node;
    }
    return node;
  }
  function add(sum,slot){
    const seed=opaqueSeed(genomeOf(slot));
    if(!signatures.has(seed)){
      const phase=seed/4294967296*Math.PI*2;
      // Integer moments make the sum independent of source ordering at a tie.
      signatures.set(seed,[Math.round(Math.cos(phase)*32767),Math.round(Math.sin(phase)*32767),
        ...GENES.map((_,i)=>(seed>>>(i*8))&255)]);
    }
    const signature=signatures.get(seed);
    for(let i=0;i<sum.length;i++)sum[i]+=signature[i];
  }
  return {cut(t,path=''){
    if(path){
      const {rows}=nodeAt(path);
      return upperIndex(rows.length,i=>times[rows[i]],t);
    }
    clock??=Float64Array.from({length:size},(_,i)=>timeOf(i)).sort();
    return upperIndex(clock.length,i=>clock[i],t);
  },at(path,t,place){
    let node;
    if(place!==undefined&&rowsOfPlace){
      // The opening already carries each place's exact chronological rows.
      // A single visible Bait therefore needs no reef-wide clock preparation.
      if(!places.has(place))places.set(place,makeNode(rowsOfPlace(place)));
      node=places.get(place);
    }else node=nodeAt(path);
    const {rows,checkpoints}=node,time=i=>times?.[rows[i]]??timeOf(rows[i]);
    const count=upperIndex(rows.length,time,t);
    if(!count)return null;
    if(node.current?.count===count)return node.current;
    const block=Math.floor(count/blockSize);
    while(checkpoints.length<=block){
      const sum=checkpoints.at(-1).slice(),end=checkpoints.length*blockSize;
      for(let i=end-blockSize;i<end;i++)add(sum,rows[i]);
      checkpoints.push(sum);
    }
    const sum=checkpoints[block].slice();
    for(let i=block*blockSize;i<count;i++)add(sum,rows[i]);
    return node.current={count,first:time(0),sum};
  }};
}
function nativeRoomHistory(projection){
  const addresses=new Map((projection.routes||[]).map(route=>[route.path,route.address]));
  const genomes=new Map((projection.crawlers||[]).map(being=>[being.id,being.genome||being.id]));
  const visits=projection.encounters||[];
  const rows=new Map();
  for(const [i,visit] of visits.entries()){
    if(!rows.has(visit.path))rows.set(visit.path,[]);
    rows.get(visit.path).push(i);
  }
  for(const list of rows.values())list.sort((a,b)=>Date.parse(visits[a].t)-Date.parse(visits[b].t));
  return roomHistory(visits.length,i=>Date.parse(visits[i].t),
    i=>addresses.get(visits[i].path),i=>genomes.get(visits[i].crawler)||visits[i].crawler,p=>rows.get(p)||[]);
}

/* ============ field shader — the bait-space as paper: dark ground, faint halftone ink ============ */
const shader={
  id:'shader:organism:crawlerbait',
  clear:[0.039,0.043,0.039,1],
  fallbackAlpha:.12,
  get cellInk(){return MODE==='beings'},
  deformPoint(point){return MODE==='reef'?bendReefPoint(point,reefBend):point},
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
void main(){
  vec3 n=normalize(vN);
  vec3 eye=normalize(vec3(0.,0.,3.2)-vW);
  float fres=pow(1.-abs(dot(n,eye)),1.4);
  float light=clamp(.5+.5*dot(n,normalize(vec3(-.45,.55,.7))),0.,1.);
  float tone=.05+.22*fres+.07*light;
  float a=.46;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*gl_FragCoord.xy/3.6;
  float r=length(fract(q)-.5),rad=sqrt(tone)*.52,dotv=1.-smoothstep(rad-.08,rad+.08,r);
  float selected=(uFocus<-.5||abs(vRegion-uFocus)<.2)?1.:.55;
  vec3 ink=vec3(.925,.898,.827);
  outColor=vec4(ink,(.018+.13*dotv*tone*2.2)*selected);
}`
};

/* ============ Sierpinski address geometry: points are vertices, paths walk edges ============ */
const GI=Object.fromEntries(GENES.map((gene,i)=>[gene,i]));
const V0=geometry.V0;
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
const child=(t,i)=>geometry.childTet(t,GENES[i]);
const cellIn=(t,s)=>geometry.cellTet(s,t);
const pointCache=new Map();
function pointOf(s){let p=pointCache.get(s);if(!p){p=cellIn(V0,s)[GI[s[s.length-1]]];pointCache.set(s,p)}return p}
/* from the point addressed by s inside tet t, walk edges to corner k of t */
function toCorner(s,t,k){
  const pending=[];
  for(let i=0;i<s.length-1;i++){
    const a=GI[s[i]];if(a!==k)pending.push(t[k]);t=child(t,a);
  }
  const a=GI[s[s.length-1]],points=a===k?[t[a]]:[t[a],t[k]];
  for(let i=pending.length-1;i>=0;i--)points.push(pending[i]);
  return points;
}
function route(sa,sb){
  if(sa===sb)return [pointOf(sa)];
  let p=0;while(p<sa.length&&p<sb.length&&sa[p]===sb[p])p++;
  const u=sa.slice(0,p),C=cellIn(V0,u),ra=sa.slice(p),rb=sb.slice(p);
  if(!ra.length)return toCorner(rb,C,GI[u[u.length-1]]).reverse();
  if(!rb.length)return toCorner(ra,C,GI[u[u.length-1]]);
  const a=GI[ra[0]],b=GI[rb[0]],m=mid(C[a],C[b]);
  const pa=ra.length===1?[C[a],m]:toCorner(ra.slice(1),child(C,a),b);
  const pb=(rb.length===1?[C[b],m]:toCorner(rb.slice(1),child(C,b),a)).reverse();
  return pa.concat(pb.slice(1))}

/* The current prefix-free public addresses contain every digit needed to replay earlier
 * collisions. Identity is the public path, never its changing address. Legacy sightings
 * are a baseline, not invented exact births inside the whole-traffic clock. */
function buildGrowth(routes=[]){return finish(buildGrowthSteps(routes))}
function* buildGrowthSteps(routes=[]){
  const histories=new Map(),leaves=new Map(),splits=new Set(),births=[];let changes;
  const ordered=routes.filter(r=>/^[wxzy]+$/.test(r.address)).map(r=>({r,t:r.legacy_404_observations>0?-Infinity:(Date.parse(r.first_seen)||Infinity)}))
    .sort((a,b)=>a.t-b.t||a.r.path.localeCompare(b.r.path));
  const put=(r,a,t,from=null)=>{leaves.set(a,r);let h=histories.get(r.path);if(!h)histories.set(r.path,h=[]);h.push({t,a});changes.push({r,from,to:a})};
  for(const {r,t} of ordered){yield;changes=[];let a=r.address[0];
    for(;;){const old=leaves.get(a);
      if(old){leaves.delete(a);let n=a.length+1;while(old.address.slice(0,n)===r.address.slice(0,n))n++;
        for(let d=a.length;d<n;d++)splits.add(a+r.address.slice(a.length,d));
        put(old,old.address.slice(0,n),t,a);a=r.address.slice(0,n);break}
      if(splits.has(a)){a=r.address.slice(0,a.length+1);continue}break}
    put(r,a,t);births.push({r,t,changes});
  }
  const upper=(list,t)=>{let lo=0,hi=list.length;while(lo<hi){const m=(lo+hi)>>>1;if(list[m].t<=t)lo=m+1;else hi=m}return lo};
  return {births,histories,index:t=>upper(births,t),address(path,t){const h=histories.get(path);const i=h?upper(h,t):0;return i?h[i-1].a:null},
    routesAt(t){return births.slice(0,upper(births,t)).map(({r})=>({...r,address:this.address(r.path,t)}))}};
}

/* One fold is either a Bait or the sum of its four children. Replay edits only
 * the changed genealogy, sharing every untouched child. No catalog of historical
 * roots is retained: reverse deltas walk the same law when the clock rewinds.
 * The full public projection remains source; this is generation-local geometry. */
function createBaitFold(G,carrier=globalThis.SSSRecursiveFold){
  if(!carrier?.create)throw new Error('Display recursive fold carrier missing');
  const tissue=carrier.create();let root=tissue.empty,cursor=0,revision=0,edits=0,visited=0;
  function replace(path,value=tissue.empty){const change=tissue.replace(root,path,value);root=change.root;edits+=change.edits;if(change.edits||!path)revision++}
  function seek(t){
    const end=G.index(t);edits=0;
    if(G.foldRoot){if(end!==cursor){root=G.foldRoot(tissue,end);cursor=end;revision++}return revision}
    while(cursor<end){for(const d of G.births[cursor++].changes){if(d.from)replace(d.from);replace(d.to,tissue.leaf(d.r))}}
    while(cursor>end){const ds=G.births[--cursor].changes;for(let i=ds.length-1;i>=0;i--){const d=ds[i];replace(d.to);if(d.from)replace(d.from,tissue.leaf(d.r))}}
    return revision;
  }
  function routeAt(path){const n=tissue.at(root,path);return n?.value?{...n.value,address:path}:null}
  function view(container='',{context=false,refine=null}={}){
    const v=tissue.view(root,{container,context,refine,project({path,count,value,open}){
      if(value)return {noun:value.path,de:value.path,en:value.path,bait:true,address:path};
      if(open)return {noun:path||'Crawlerbait',de:path||'Crawlerbait',en:path||'Crawlerbait',gene:'CREATE'};
      return {noun:count?`${count} within ${path}`:'open',fold:true,count};
    }});visited=v.visited;
    const points=v.terminals.map(({path,count,value,within})=>{
      if(value){const route={...value,address:path};return Object.freeze({id:`bait:${route.path}`,gene:path[0],path,kind:'bait',anchor:'cell',context:context||!within,label:placeName(route.path),
        meta:word('Aus beobachteten Begegnungen gewachsen','Grown from recorded encounters'),address:path,route})}
      return Object.freeze({id:'fold:'+path,gene:path[0],path,kind:'holon',context:context||!within,fold:true,label:`${count} ${word('Orte','places')}`,
        meta:`${count} ${word('Orte · zum Erkunden öffnen','places · open to explore')}`,count});
    });
    return {root:v.root,points,revision,container};
  }
  return Object.freeze({seek,view,routeAt,get root(){return root},get index(){return cursor},get work(){return {edits,visited}}});
}
function prefixFacts(events,t){
  let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>>1;if(events[m].t<=t)lo=m+1;else hi=m}
  return lo?events[lo-1].facts:{events:0,days:0,baits:0,k:'x'};
}
function publicFacts(events){return finish(publicFactsSteps(events))}
function* publicFactsSteps(events){
  const days=new Set(),baits=new Set();let feeder=false,prober=false;
  for(let i=0;i<events.length;i++){if(i%64===0)yield;const e=events[i],status=Number(e.status)||0,read=['GET','HEAD','OPTIONS'].includes(String(e.method||'').toUpperCase());
    days.add(Math.floor(e.t/86400000));baits.add(e.path||e.a);feeder ||= e.act===undefined?!read&&status>0&&status<300:e.act===1;
    prober ||= e.act===undefined?status>=400&&status<500||!read&&!(status>0&&status<300):e.act===2;
    e.facts={events:i+1,days:days.size,baits:baits.size,k:feeder?'w':prober?'y':days.size>1?'z':'x'};
  }return events;
}
function walkGeometry(S){
  const pts=[pointOf(S.wps[0].a)],wd=[0],cum=[0],legs=S.legs||[];
  let L=0;
  for(let j=1;j<S.wps.length;j++){
    const a=S.wps[j-1].a,b=S.wps[j].a,leg=legs[j-1];
    // An address change touches only its two incident routes. Retain the
    // raw points so distance filtering at the joins still runs in order.
    if(!leg||leg.a!==a||leg.b!==b)legs[j-1]={a,b,points:route(a,b)};
    const r=legs[j-1].points;
    for(let i=1;i<r.length;i++){
      const q=pts.at(-1),d=Math.hypot(...r[i].map((v,k)=>v-q[k]));
      if(d<1e-7)continue;
      L+=d;pts.push(r[i]);cum.push(L);
    }
    wd.push(L);
  }
  Object.assign(S,{pts,cum,wd,L,legs});
}
function syncWalk(o,T,G=SIM.life.growth){
  const S=o.S,revision=G.index(T);if(S.revision===revision)return;
  const i=Math.min(o.reached,S.wps.length-1),span=(S.wd[i+1]??S.wd[i])-S.wd[i],u=span>0?(o.dist-S.wd[i])/span:0;
  let changed=false;
  for(const w of S.wps){
    const a=G.address(w.path,T)||(G.firstAddress?G.firstAddress(w.path):G.histories.get(w.path)?.[0].a)||w.a;
    if(a!==w.a){w.a=a;changed=true}
  }
  if(changed)walkGeometry(S);
  // Retain the original cursor normalization even on a geometry cache hit.
  o.dist=S.wd[i]+u*((S.wd[i+1]??S.wd[i])-S.wd[i]);o.seg=0;S.revision=revision;
}

/* Grown Reef. A node yields mass and the first moment of its already bent
 * children in its own Tet. The paint reads these packets at the replay cut. */
const reefZero=[0,0,0],reefGravity=[0,-1,0];
const reefAdd=(a,b)=>a.map((v,i)=>v+b[i]);
const reefSub=(a,b)=>a.map((v,i)=>v-b[i]);
const reefMul=(a,s)=>a.map(v=>v*s);
const reefMix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const reefDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const reefNorm=a=>Math.sqrt(reefDot(a,a));
const reefUnit=a=>reefMul(a,1/(reefNorm(a)||1));
const reefCross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
function reefTurn(p,axis,angle){
  if(!angle)return p;
  const c=Math.cos(angle),s=Math.sin(angle);
  return reefAdd(reefAdd(reefMul(p,c),reefMul(reefCross(axis,p),s)),reefMul(axis,(1-c)*reefDot(axis,p)));
}
const reefCorner=(p,i)=>p.map((v,j)=>v*Math.sign(V0[0][j]*V0[i][j]));
const reefClamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
function seedFlower(seed){
  const origin=reefMul(V0[0],.83);
  return {seed,origin,points:[origin],material:0,moment:reefZero,parents:[],length:0,ink:[0,0,0]};
}
function reefGenome(value){return opaqueSeed(value)%3}
function shine(point,dir,limit){
  let span=limit;
  for(const corner of V0){
    const toward=reefDot(corner,dir);
    if(toward<0)span=Math.min(span,(1/3+reefDot(corner,point)-.018)/-toward);
  }
  return Math.max(0,span);
}
function visitFlower(flower,traits){
  const {points,seed}=flower,genome=traits.reduce((a,b)=>a+b,0)||1;
  let attachment=0,direction=null,strength=0;
  // Finite light and available open space limit this local competition. A
  // crowded flower still takes material on every visit.
  if(!flower.saturated){
    const tops=flower.tips??=[{index:0,depth:0,buds:0}];
    for(const tip of tops){
      if(tip.buds>=3)continue;
      const p=points[tip.index],toward=reefUnit(reefSub(reefMul(V0[0],-1),p));
      const first=reefUnit(reefCross(Math.abs(toward[1])>.86?[1,0,0]:[0,1,0],toward));
      const phase=(seed%1021)/1021*Math.PI*2+tip.index*2.399963+tip.buds*2.08;
      const lateral=reefAdd(reefMul(first,Math.cos(phase)),reefMul(reefCross(toward,first),Math.sin(phase)));
      const width=tip.buds?.92+.48*traits[0]/genome:(tip.index?.27:.07);
      const dir=reefUnit(reefAdd(toward,reefMul(lateral,width)));
      const extent=shine(p,dir,.22/(1+.24*tip.depth));
      if(extent<.036)continue;
      const end=reefAdd(p,reefMul(dir,extent));
      const open=points.every((q,i)=>{
        if(i===tip.index)return true;
        const x=end[0]-q[0],y=end[1]-q[1],z=end[2]-q[2];
        return x*x+y*y+z*z>.052**2;
      });
      if(!open)continue;
      const energy=extent*(1+.32*tip.depth)/(1+.86*tip.buds+.12*reefNorm(end));
      if(energy<=strength)continue;
      attachment=tip;direction=reefMul(dir,extent);strength=energy;
    }
    if(!direction)flower.saturated=true;
  }
  let deposit=points.at(-1),length=0;
  if(direction){
    const start=points[attachment.index];
    const end=reefAdd(start,direction);
    length=reefNorm(direction);
    deposit=reefMix(start,end,.56);
    flower.tips.push({index:points.length,depth:attachment.depth+1,buds:0});
    points.push(end);
    flower.parents.push(attachment.index);
    attachment.buds++;
  }
  const dose=.000048+.0002*length;
  flower.material+=dose;
  flower.length+=length;
  flower.moment=reefAdd(flower.moment,reefMul(deposit,dose));
  flower.ink=traits.slice();
}
function bloomPacket(flower,slot){
  const {material,moment,origin,length,parents}=flower;
  const root=reefCorner(origin,slot);
  const mean=reefSub(reefCorner(reefMul(moment,1/material),slot),root);
  // A bounded shear about the stem's base gives a linear map of its first
  // moment. The same map bends every grown centreline and its load centre.
  const lever=reefUnit(reefSub(mean,reefMul(reefGravity,reefDot(mean,reefGravity))));
  const sag=.23*material/(material+.00075);
  const push=p=>reefAdd(p,reefMul(reefGravity,sag*reefDot(reefSub(p,root),lever)));
  const centroid=push(reefAdd(root,mean));
  return {mass:material,centroid,length,stems:parents.length,lever,sag};
}
const reefLimbs=new WeakMap();
function reefLimb(packet,slot){
  const cached=reefLimbs.get(packet);
  if(cached?.slot===slot)return cached.link;
  const rest=reefMul(V0[slot],.5);
  const mass=packet.mass/8;
  const C=reefAdd(rest,reefMul(packet.centroid,.5));
  const torque=reefMul(reefCross(C,reefGravity),mass);
  const bend=Math.sqrt(reefNorm(torque)/.0000008);
  const axis=reefUnit(torque),angle=.32*bend/(1+bend);
  const anchor=packet.leaf?reefAdd(rest,reefMul(V0[slot],.415)):rest;
  const link={axis,angle,mass,centroid:reefTurn(C,axis,angle),restAnchor:anchor};
  reefLimbs.set(packet,{slot,link});
  return link;
}
function foldReef(parts){
  let mass=0,moment=reefZero;
  for(const {slot,packet} of parts){
    const limb=reefLimb(packet,slot);
    mass+=limb.mass;
    moment=reefAdd(moment,reefMul(limb.centroid,limb.mass));
  }
  return mass?{mass,centroid:reefMul(moment,1/mass)}:null;
}

// The compact tapes are append-only for one acquired generation. A path's
// last entry at or before the clock is sufficient for a direct seek or rewind.
function reefTape(stride){
  const block=32,blocks=[];
  let size=0;
  return {push(row){
    if(size%block===0)blocks.push(new Float64Array(block*stride));
    blocks.at(-1).set(row,(size%block)*stride);
    size++;
  },get size(){return size},blocks:()=>blocks.map((rows,i)=>rows.subarray(0,Math.min(block,size-i*block)*stride)),
  at(t){
    const row=i=>blocks[Math.floor(i/block)].subarray((i%block)*stride,(i%block+1)*stride);
    const cut=upperIndex(size,i=>row(i)[0],t);
    return cut?row(cut-1):null;
  }};
}
function rootedFlower(points,parents,row,slot){
  const [,,length,count,sag,x,y,z,ink]=row,root=reefCorner(points[0],slot),lever=[x,y,z];
  const position=p=>{
    const q=reefCorner(p,slot);
    return reefAdd(q,reefMul(reefGravity,sag*reefDot(reefSub(q,root),lever)));
  };
  return {root,ink,diameter:Math.min(.075,Math.sqrt(row[1]/Math.max(.09,length))*.9),
    stems:Array.from({length:count},(_,i)=>[position(points[parents[i]]),position(points[i+1])])};
}
const reefPacket=row=>row?.[1]?{mass:row[1],centroid:Array.from(row.slice(2,5)),leaf:row[5]}:null;
const reefShard=path=>path.length<=2?'root':path.slice(0,2);
function createReefIndex({routes,size,time,place,being,genome,order}){
  const histories=new Map(),flowers=new Map(),active=new Map(),assignments=new Map();
  const identities=new Map();
  let registry;
  const residents=new Map(),carriers=new Map();
  const cuts=[];
  let until=-Infinity,pending=-Infinity,job=null;
  function tape(path){if(!histories.has(path))histories.set(path,reefTape(6));return histories.get(path)}
  function write(path,packet,t){
    if(packet)active.set(path,packet);
    else active.delete(path);
    tape(path).push([t,packet?.mass||0,...(packet?.centroid||reefZero),packet?.leaf||0]);
  }
  function* index(){
    // Birth/collision uses the existing Bait law, including legacy baseline.
    registry=typeof routes==='function'?routes():routes;
    for(const [i,r] of registry.entries()){identities.set(r.path,i+1);if(i%256===0)yield}
    const birthWork=buildGrowthSteps(registry);
    let next;
    do{next=birthWork.next();if(!next.done)yield}while(!next.done);
    const births=next.value.births,rows=new Uint32Array(size),clock=new Float64Array(size);
    next=null;
    let used=0;
    for(let i=0;i<size;i++){
      clock[i]=time(i);
      if(Number.isFinite(clock[i]))rows[used++]=i;
      if(i%256===0)yield;
    }
    const queue=rows.subarray(0,used);
    queue.sort((a,b)=>clock[a]-clock[b]||order(a)-order(b));
    let i=0,j=0;
    while(i<queue.length||j<births.length){
      const t=Math.min(i<queue.length?clock[queue[i]]:Infinity,births[j]?.t??Infinity);
      if(t===Infinity)break;
      yield t;
      const dirty=new Set(),moved=new Set();
      const touch=path=>{for(let k=path.length;k>=0;k--)dirty.add(path.slice(0,k))};
      while(j<births.length&&births[j].t===t){
        for(const {r,from,to} of births[j++].changes){
          assignments.set(r.path,to);
          const f=flowers.get(r.path);
          if(!f)continue;
          if(from){write(from,null,t);touch(from)}
          moved.add(r.path);
        }
      }
      const first=i,locations=new Map();
      while(i<queue.length&&clock[queue[i]]===t){
        const row=queue[i++],id=being(row),address=place(row);
        if(!locations.has(id))locations.set(id,address);
        else if(locations.get(id)!==address)locations.set(id,null);
      }
      const imported=new Set();
      for(let k=first;k<i;k++){
        const row=queue[k],path=place(row),id=being(row),gene=reefGenome(genome(row));
        if(!path||!assignments.has(path))continue;
        let held=residents.get(path);
        if(!held){held={first:id,gene,traits:[0,0,0]};residents.set(path,held)}
        if(!flowers.has(path)&&id!==held.first){
          held.traits[held.gene]++;held.traits[gene]++;
          flowers.set(path,Object.assign(seedFlower(opaqueSeed(genome(row))^held.gene),{tape:reefTape(9)}));
        }
        const plant=flowers.get(path),last=carriers.get(id);
        if(!imported.has(id)&&locations.get(id)&&last&&last.path!==path&&last.pollen!=null)held.traits[last.pollen]++;
        imported.add(id);
        if(!plant)continue;
        visitFlower(plant,held.traits);
        moved.add(path);
      }
      for(const [id,path] of locations){
        if(!path){carriers.delete(id);continue}
        const plant=flowers.get(path);
        const pool=plant?.ink;
        carriers.set(id,{path,pollen:pool?pool.indexOf(Math.max(...pool)):null});
      }
      for(const path of moved){
        const raw=assignments.get(path),plant=flowers.get(path);
        const slot=GI[raw.at(-1)],packet={...bloomPacket(plant,slot),leaf:identities.get(path)};
        write(raw,packet,t);touch(raw);
        plant.tape.push([t,packet.mass,packet.length,packet.stems,packet.sag,...packet.lever,plant.ink.indexOf(Math.max(...plant.ink))]);
      }
      for(const path of [...dirty].sort((a,b)=>b.length-a.length)){
        const parts=GENES.flatMap((gene,slot)=>{const packet=active.get(path+gene);return packet?[{slot,packet}]:[]});
        if(parts.length)write(path,foldReef(parts),t);
        else if(active.has(path)&&!active.get(path).leaf)write(path,null,t);
      }
      if(dirty.size)cuts.push(t);
      until=t;
    }
    until=Infinity;
  }
  const steps=index();let current=null;
  const ready=t=>t<=until||Boolean(current?.value>t);
  function advance(t,deadline=Infinity){
    if(ready(t))return true;
    do {
      if(!current)current=steps.next();
      if(current.done||current.value>t)return true;
      current=null;
    } while(performance.now()<deadline);
    return false;
  }
  const idle=typeof globalThis.requestIdleCallback==='function'?fn=>globalThis.requestIdleCallback(fn,{timeout:48}):globalThis.setTimeout;
  function request(t){
    if(ready(t))return;
    if(!idle){advance(t);return}
    pending=Math.max(pending,t);
    if(job!==null)return;
    function slice(){
      job=null;
      if(!advance(pending,performance.now()+4))job=idle(slice);
    }
    job=idle(slice);
  }
  return {request,advance,stop(){pending=until},ready,
    sample:t=>ready(t)?t:Math.min(t,until),
    cut:t=>upperIndex(cuts.length,i=>cuts[i],t),
    packet:(path,t)=>reefPacket(histories.get(path)?.at(t)),
    stamp:(path,t)=>histories.get(path)?.at(t)?.[0],
    flower(leaf,t,slot){
      const plant=flowers.get(registry[leaf-1]?.path),row=plant?.tape.at(t);
      return row?rootedFlower(plant.points,plant.parents,row,slot):null;
    },
    publication(){
      if(until!==Infinity)throw new Error('Reef publication needs the complete acquired encounter prefix');
      const groups=new Map();
      function group(key){if(!groups.has(key))groups.set(key,{paths:{},flowers:{},blocks:[],offset:0});return groups.get(key)}
      function append(group,tape){
        const start=group.offset;
        for(const block of tape.blocks()){group.blocks.push(block);group.offset+=block.length}
        return [start,tape.size];
      }
      for(const [path,tape] of histories){
        const part=group(reefShard(path));
        part.paths[path]=append(part,tape);
      }
      group('root').cuts=cuts;
      for(const [path,plant] of flowers){
        const id=identities.get(path),part=group(reefShard(registry[id-1].address));
        part.flowers[id]=[append(part,plant.tape),plant.points,plant.parents];
      }
      return groups;
    }};
}

/* ============ beings and their walks — recorded order is truth, pace is the body's own ============ */
const DAY=86400,GAP=8*3600,LEAD=1800,LINGER=12*3600,DISS=5*3600,V_BASE=2.4/DAY,V_REAL=.035;
const bytesOf=hex=>{const b=[];for(let i=0;i+1<hex.length;i+=2)b.push(parseInt(hex.slice(i,i+2),16));while(b.length<32)b.push(0);return b};
function buildLife(projection,G=null){return finish(buildLifeSteps(projection,G))}
function* buildLifeSteps(projection,G=null){
  const enc=Array.isArray(projection?.encounters)?projection.encounters:[];
  const crawlers=Array.isArray(projection?.crawlers)?projection.crawlers:[];
  if(!enc.length||!crawlers.length)return null;
  const by=new Map();let t0=Infinity;
  for(const [index,e] of enc.entries()){if(index%64===0)yield;if(!e||typeof e.bait_address!=='string'||!/^[wxzy]+$/.test(e.bait_address))continue;const t=Date.parse(e.t);if(!isFinite(t))continue;if(t<t0)t0=t;let l=by.get(e.crawler);if(!l)by.set(e.crawler,l=[]);l.push({t,a:e.bait_address,path:e.path,method:e.method,status:e.status,act:e.act})}
  if(!Number.isFinite(t0))return null;
  const end=Date.parse(projection.raw_capture_end||projection.updated_at)||t0;
  G ||= buildGrowth(projection.routes||[]);
  const sessions=[],totals={w:0,x:0,z:0,y:0};
  for(const c of crawlers){
    yield;const k=KIND[c.kind]?c.kind:'x';totals[k]++;
    const es=yield* publicFactsSteps((by.get(c.id)||[]).sort((a,b)=>a.t-b.t));if(!es.length)continue;
    const dna=String(c.genome||c.id),g=bytesOf(dna.padEnd(64,'0'));
    const days=new Set(es.map(e=>new Date(e.t).toISOString().slice(0,10))).size,baits=new Set(es.map(e=>e.a)).size;
    const b={id:c.id,k,events:c.events||es.length,days,baits,history:es};
    let cur=null;
    for(const e of es){const t=Math.round((e.t-t0)/1000);
      if(!cur||t-cur.tLast>GAP){cur={b,g,wps:[],tLast:t};sessions.push(cur)}
      const w=cur.wps[cur.wps.length-1];if(w&&w.a===e.a)w.n++;else cur.wps.push({a:e.a,path:e.path,t,n:1});cur.tLast=t}
  }
  for(const S of sessions){yield;S.t0=S.wps[0].t;S.size=.02*(1+Math.log10(Math.max(1,S.b.events))*.3)}
  sessions.sort((a,b)=>a.t0-b.t0);
  return {key:projection.updated_at||'',t0,seconds:Math.max(1,Math.round((end-t0)/1000)),sessions,totals,growth:G};
}

// Geometry is demanded by a session's first temporal admission, rather than
// preparing every future walk before the first encounter can be seen.
function prepareWalk(S){
  if(S.prepared)return S;walkGeometry(S);const L=S.L;
  S.v=Math.max(V_BASE*KIND[S.b.k].speed*(.85+S.g[9]/255*.3),L/(1.5*DAY));
  S.tEnd=S.tLast+L/S.v+LINGER+DISS;S.prepared=true;return S;
}

/* ============ simulation ============ */
const TETL=[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(v=>v.map(n=>n/Math.sqrt(3)));
const EDGES=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
const FACEN=[[0,1,2],[0,1,3],[0,2,3],[1,2,3]].map(f=>{const c=[0,1,2].map(k=>(TETL[f[0]][k]+TETL[f[1]][k]+TETL[f[2]][k])/3);const m=Math.hypot(...c);return c.map(v=>v/m)});
function rot(axis,ang,v){const c=Math.cos(ang),s=Math.sin(ang),[x,y,z]=axis,d=x*v[0]+y*v[1]+z*v[2];
  return [v[0]*c+(y*v[2]-z*v[1])*s+x*d*(1-c),v[1]*c+(z*v[0]-x*v[2])*s+y*d*(1-c),v[2]*c+(x*v[1]-y*v[0])*s+z*d*(1-c)]}
const MAXS=90000;
const SIM={life:null,simT:0,paceLog:3.2,paceCur:3.2,playing:true,alive:new Set(),drops:[],cursor:0,lastMs:0,container:'',
  sPos:new Float32Array(0),ns:0,counts:{w:0,x:0,z:0,y:0},perf:{upd:0,splats:0},resolved:0,colonies:0};
/* a splat adds w·(1−r²)³·coh·e^{iφ} to the complex field and w to its density; coh < 1 lets one splat carry a crowd whose phases partly cancel */
function splat(x,y,z,r,w,ph,coh=1){
  if(SIM.ns>=MAXS||w<=.001)return;
  if(SIM.ns*7===SIM.sPos.length){
    const grown=new Float32Array(Math.min(MAXS,Math.max(64,SIM.ns*2))*7);
    grown.set(SIM.sPos);SIM.sPos=grown;
  }
  const o=SIM.ns++*7,a=SIM.sPos;a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=r*2.2;a[o+4]=w;a[o+5]=ph;a[o+6]=coh}
function posAt(S,dist,o){const c=S.cum;while(o.seg<c.length-2&&c[o.seg+1]<dist)o.seg++;while(o.seg>0&&c[o.seg]>dist)o.seg--;
  const i=o.seg,a=S.pts[i],b=S.pts[Math.min(i+1,S.pts.length-1)],L=(i+1<c.length?c[i+1]:c[i])-c[i],u=L>0?(dist-c[i])/L:0;
  return {p:[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u],seg:L,dir:L>0?[(b[0]-a[0])/L,(b[1]-a[1])/L,(b[2]-a[2])/L]:[0,0,0]}}
function allowed(S,t,o){let j=o?o.j||0:0;if(o&&o.jt>t)j=0;while(j+1<S.wps.length&&S.wps[j+1].t<=t)j++;if(o){o.j=j;o.jt=t}return j}
function spawn(S){const o={S,seg:0,hot:0,trail:[],off:[0,0,0],head:[0,0,0],done:null,fade:0,slow:1,fine:0,coarseKey:null,facts:prefixFacts(S.b.history,SIM.life.t0+SIM.simT*1000)};
  const j=allowed(S,SIM.simT,o);o.dist=S.wd[j];o.reached=j;const r=posAt(S,o.dist,o);o.base=r.p;o.p=r.p.slice();o.head=r.dir.slice();S.o=o;SIM.alive.add(o)}
function despawn(o){o.S.o=null;SIM.alive.delete(o)}
function resetTo(t){for(const o of [...SIM.alive])despawn(o);SIM.drops.length=0;SIM.simT=t;SIM.cursor=0}
/* The existing Display content relation: each cell halves per digit, its content
 * lives two ranks inside it. A Being is content of the Bait it contacts. During
 * an earned walk, interpolate the two actual cell spans logarithmically, just as
 * Display interpolates its camera scale. Adding a shared prefix halves every
 * world length while doubling focus, without a second camera/body-size law. */
const CONTENT_RANKS=2;
function word(de,en){return globalThis.SSSWorldView?.language==='de'?de:en}
function placeName(path){const opaque=/\/~\/([0-9a-f]{24})/.exec(path);return opaque?word('Ort','Place')+' '+opaque[1].slice(0,4).toUpperCase():path}
function beingFrame(o){
  const S=o.S,i=o.reached,a=S.wps[i].a,b=S.wps[Math.min(i+1,S.wps.length-1)].a;
  const length=(S.wd[i+1]??S.wd[i])-S.wd[i];
  const u=length>0?Math.max(0,Math.min(1,(o.dist-S.wd[i])/length)):0;
  const span=Math.pow(2,-(a.length+(b.length-a.length)*u));
  return {container:a.slice(0,-1),unit:span/Math.pow(2,CONTENT_RANKS*2),scale:1.02/(2*span)};
}
function followedCrawler(){return CAM.on&&SIM.alive.has(CAM.o)?CAM.o:null}
function reefWitness(container,crawler,addressAt){
  if(!crawler)return {container,position:colonyGeom(container).cen,source:'address'};
  const stop=crawler.S.wps[crawler.reached];
  const address=addressAt?.(stop.path)||stop.a;
  return {container:address.slice(0,-1),position:crawler.p,source:'crawler'};
}
function currentReefWitness(container,t){
  return reefWitness(container,followedCrawler(),path=>growth?.address(path,t));
}
function bodySize(o){return beingFrame(o).unit*(1+Math.log10(Math.max(1,o.facts.events))*.3)}
function body(o,now,pxOf){
  const S=o.S,g=S.g,k=o.facts.k,sz=o.radius,f=o.fade*o.fine,t=now*.001,P=o.p;
  if(pxOf(P,sz)<4){const ph=KIND[k].phase;splat(P[0],P[1],P[2],sz*.62,f,ph);const tr=o.trail;for(let i=tr.length-1;i>=0;i-=3){const a=i/tr.length;splat(tr[i][0],tr[i][1],tr[i][2],sz*(.2+.22*a),.9*a*a*f,ph)}return}
  const ph0=KIND[k].phase+(g[4]/255-.5)*.5;
  const axis=S.axis||(S.axis=(()=>{const v=[g[10]/255-.5,g[11]/255-.5,g[12]/255-.5];const m=Math.hypot(...v)||1;return v.map(x=>x/m)})());
  const spin=t*(.25+g[13]/255*.4)+(g[14]/255)*6.28,an=[.8+g[0]/255*.4,.8+g[1]/255*.4,.8+g[2]/255*.4],h=o.head;
  const put=(v,sc)=>{const r=rot(axis,spin,[v[0]*an[0],v[1]*an[1],v[2]*an[2]]);return [P[0]+r[0]*sc,P[1]+r[1]*sc,P[2]+r[2]*sc]};
  const core=TETL.map(v=>put(v,sz*.75));
  // the tetrahedral skeleton the goo clings to: corners + edge midpoints
  if(o===CAM.o)splat(P[0],P[1],P[2],sz*1.5,.34*f,0,0); // the followed one wears a halo of bone
  core.forEach((c,i)=>splat(c[0],c[1],c[2],sz*.3,f,ph0+i*.14));
  EDGES.forEach(([a,b],i)=>{const m=mid(core[a],core[b]);splat(m[0],m[1],m[2],sz*.22,.85*f,ph0+.08+i*.07)});
  if(k==='x'){ // Harvester: the Sierpinski copy of itself, beads jostling
    splat(P[0],P[1],P[2],sz*.42,f,ph0);
    core.forEach((c,i)=>{const w=1+.12*Math.sin(t*3.1+i*1.7);splat(P[0]+(c[0]-P[0])*1.55*w,P[1]+(c[1]-P[1])*1.55*w,P[2]+(c[2]-P[2])*1.55*w,sz*.3,f,ph0+.1+i*.05)});
  }else if(k==='y'){ // Prober: Rosensweig spikes, one per distinct bait sought, reaching where it goes
    splat(P[0],P[1],P[2],sz*.55,f,ph0);
    const n=3+Math.min(12,Math.round(Math.log2(1+o.facts.baits)*2.2)),reach=.45+.55*o.hot;
    for(let i=0;i<n;i++){const yy=1-2*(i+.5)/n,rr=Math.sqrt(1-yy*yy),th=i*2.39996;
      let d=rot(axis,spin*.5,[Math.cos(th)*rr,yy,Math.sin(th)*rr]);d=[d[0]+h[0]*.7,d[1]+h[1]*.7,d[2]+h[2]*.7];const dm=Math.hypot(...d)||1;d=d.map(x=>x/dm);
      const act=(.3+.7*(.5+.5*Math.sin(t*(1.3+g[(15+i)%32]/255*1.6)+i*1.9)))*reach,Ls=sz*(.9+g[5]/255*.9)*act;
      for(let j=0;j<6;j++){const dd=sz*.32+j*.3*Ls;splat(P[0]+d[0]*dd,P[1]+d[1]*dd,P[2]+d[2]*dd,sz*.26*(1-j*.15),.95*f,ph0+.05*j)}}
  }else if(k==='z'){ // Dweller: one segment per day it came back, following its own trail
    const segs=Math.min(6,o.facts.days+1),tr=o.trail;
    for(let i=0;i<segs;i++){const q=tr.length?tr[Math.max(0,tr.length-1-i*3)]:P,sc=Math.pow(.86,i);
      splat(q[0],q[1],q[2],sz*.46*sc,f,ph0+i*.5);
      TETL.forEach((v,vi)=>{const r=rot(axis,spin+i*.6,v);splat(q[0]+r[0]*sz*.5*sc,q[1]+r[1]*sz*.5*sc,q[2]+r[2]*sz*.5*sc,sz*.2*sc,.8*f,ph0+i*.5+vi*.3)})}
  }else{ // Feeder: droplets bud from its faces and pinch off
    splat(P[0],P[1],P[2],sz*.5,f,ph0);
    FACEN.forEach((nv,fi)=>{const u=(t*.35+fi*.25+g[6]/255)%1,r=rot(axis,spin,nv),dd=sz*(.45+1.2*u);
      splat(P[0]+r[0]*dd,P[1]+r[1]*dd,P[2]+r[2]*dd,sz*.28,f*Math.pow(1-u,.6),ph0+.8+fi*.4)});
  }
  // trail: the same goo, thinning; below threshold it breaks into droplets by itself
  const tr=o.trail,N=tr.length;
  for(let i=0;i<N;i++){const a=i/N,q=tr[i];splat(q[0],q[1],q[2],sz*(.14+.2*a),.8*a*a*f,ph0+a*.6)}
}
// The same recursive cells locate Places and the four repertoire examples on the Beings tab.
const colonyCache=new Map();
function colonyGeom(key){
  let g=colonyCache.get(key);
  if(!g){const t=cellIn(V0,key),cen=[0,1,2].map(k=>(t[0][k]+t[1][k]+t[2][k]+t[3][k])/4),edge=Math.hypot(t[0][0]-t[1][0],t[0][1]-t[1][1],t[0][2]-t[1][2]);
    g={cen,edge};
    if(colonyCache.size>4096)colonyCache.clear();colonyCache.set(key,g)}
  return g;
}
// Optical integrals for hidden anatomy. Positions and spin do not enter these
// three zeroth moments. Coefficients are relative to radius, fade and base phase.
const anatomyMoments=new Map(), trailMoments=new Map();
function momentTable(emit){
  const groups=new Map();
  emit((radius,weight,angle,copies=1)=>{
    let g=groups.get(weight);
    if(!g){g={weight,mass:0,re:0,im:0};groups.set(weight,g)}
    const mass=radius*radius*weight*copies;
    g.mass+=mass;g.re+=mass*Math.cos(angle);g.im+=mass*Math.sin(angle);
  });
  const rows=[...groups.values()].sort((a,b)=>a.weight-b.weight);
  // Each row is a suffix. One lookup accounts for the native per-splat gate.
  let mass=0,re=0,im=0;
  for(let i=rows.length-1;i>=0;i--){const g=rows[i];g.mass=mass+=g.mass;g.re=re+=g.re;g.im=im+=g.im}
  return rows;
}
function admittedMoment(table,fade){
  let a=0,b=table.length;
  while(a<b){const i=(a+b)>>>1;if(table[i].weight*fade<=.001)a=i+1;else b=i}
  return table[a];
}
function anatomyMomentTable(kind,n){
  const key=kind+n;
  let rows=anatomyMoments.get(key);
  if(rows)return rows;
  rows=momentTable(put=>{
    for(let i=0;i<4;i++)put(.3,1,i*.14);
    for(let i=0;i<6;i++)put(.22,.85,.08+i*.07);
    if(kind==='x'){
      put(.42,1,0);
      for(let i=0;i<4;i++)put(.3,1,.1+i*.05);
    }else if(kind==='y'){
      put(.55,1,0);
      for(let j=0;j<6;j++)put(.26*(1-j*.15),.95,.05*j,n);
    }else if(kind==='z'){
      for(let i=0;i<n;i++){
        const sc=Math.pow(.86,i);
        put(.46*sc,1,i*.5);
        for(let vi=0;vi<4;vi++)put(.2*sc,.8,i*.5+vi*.3);
      }
    }else put(.5,1,0);
  });
  anatomyMoments.set(key,rows);
  return rows;
}
function trailMomentTable(count){
  let rows=trailMoments.get(count);
  if(!rows){
    rows=momentTable(put=>{
      for(let i=0;i<count;i++){const a=i/count;put(.14+.2*a,.8*a*a,a*.6)}
    });
    trailMoments.set(count,rows);
  }
  return rows;
}
function opticalMoment(o,now,followed){
  const fade=o.fade,kind=o.facts.k,g=o.S.g;
  const n=kind==='y'?3+Math.min(12,Math.round(Math.log2(1+o.facts.baits)*2.2)):
          kind==='z'?Math.min(6,o.facts.days+1):0;
  const body=admittedMoment(anatomyMomentTable(kind,n),fade),trail=admittedMoment(trailMomentTable(o.trail.length),fade);
  let mass=(body?.mass||0)+(trail?.mass||0),re=(body?.re||0)+(trail?.re||0),im=(body?.im||0)+(trail?.im||0);
  if(kind==='w'){
    for(let i=0;i<4;i++){
      const u=(now*.001*.35+i*.25+g[6]/255)%1,weight=Math.pow(1-u,.6);
      if(fade*weight<=.001)continue;
      const m=.28*.28*weight,ph=.8+i*.4;
      mass+=m;re+=m*Math.cos(ph);im+=m*Math.sin(ph);
    }
  }
  if(followed&&.34*fade>.001)mass+=1.5*1.5*.34;
  const phase=KIND[kind].phase+(g[4]/255-.5)*.5,cs=Math.cos(phase),sn=Math.sin(phase);
  const rad=2.2*o.radius,scale=rad*rad*fade;
  return {mass:mass*scale,re:(re*cs-im*sn)*scale,im:(re*sn+im*cs)*scale};
}

const opticalRootEdge=colonyGeom('').edge;
const fullResolution=()=>Infinity;
function opticalBody(o,now,pxOf){
  const pixelScale=Math.max(1e-9,pxOf(o.p,1)),physical=o.radius*.62*2.2;
  const sigma=opticalRootEdge*Math.min(.5,4*Math.pow(2,BEING_RANKS)/pixelScale)*.075*2.2;
  const blend=Math.max(0,Math.min(1,(Math.log2(o.radius/sigma)+2)/2));
  const detail=blend*blend*(3-2*blend),blur2=sigma*sigma;
  let mass=0,re=0,im=0;
  const first=SIM.ns;
  if(detail>0){
    o.fine=1;body(o,now,fullResolution);const buf=SIM.sPos;
    for(let j=first*7;j<SIM.ns*7;j+=7){
      const m=buf[j+3]*buf[j+3]*buf[j+4];mass+=m;
      if(detail<1){const mc=m*buf[j+6];re+=mc*Math.cos(buf[j+5]);im+=mc*Math.sin(buf[j+5]);}
    }
  }else{
    const moment=opticalMoment(o,now,o===CAM.o);mass=moment.mass;re=moment.re;im=moment.im;
  }
  o.fine=detail;
  if(!(mass>0))return detail;
  if(detail>0){
    const buf=SIM.sPos,gain=1+o.fade*blur2/mass,end=SIM.ns;
    let next=first;
    for(let i=first;i<end;i++){
      const j=i*7,r2=buf[j+3]**2,rr=r2+blur2,w=detail*gain*buf[j+4]*r2/rr;
      if(w<=.001)continue;
      const write=next++*7;if(write!==j)buf.copyWithin(write,j,j+7);
      buf[write+3]=Math.sqrt(rr);buf[write+4]=w;
    }
    SIM.ns=next;
  }
  if((1-detail)*o.fade>.001){
    const r=Math.hypot(physical,sigma),w=(1-detail)*(mass+o.fade*blur2)/(r*r);
    splat(...o.p,r/2.2,w,Math.atan2(im,re),Math.hypot(re,im)/mass);
  }
  return detail;
}

/* Display: content sits two ranks below its container. Baits are the field's content (container + 2);
 * beings are the content of baits, so they resolve two ranks further down. */
const BEING_RANKS=CONTENT_RANKS*2;
function resolutionCell(a,pxOf){
  for(let i=1;i<a.length;i++){
    const key=a.slice(0,i),g=colonyGeom(key);
    if(pxOf(g.cen,Math.pow(2,-(i+BEING_RANKS)))<4)return key;
  }
  return '';
}
const grid=new Map(),cellKey=(x,y,z)=>((x*73856093)^(y*19349663)^(z*83492791))|0;
function step(dt,now,pxOf){
  const L=SIM.life;if(!L)return;
  SIM.paceCur+=(SIM.paceLog-SIM.paceCur)*Math.min(1,dt*2.5);
  const dts=SIM.playing?dt*Math.pow(10,SIM.paceCur):0;
  if(SIM.playing){SIM.simT+=dts;if(SIM.simT>L.seconds)resetTo(0)}
  const T=SIM.simT,ss=L.sessions;
  const admit=S=>{prepareWalk(S);if(T<=S.tEnd&&!S.o)spawn(S)};
  if(L.candidates){
    const end=L.admitted(T);
    if(!SIM.cursor){for(const i of L.candidates(T,end))admit(L.session(i))}
    else for(let i=SIM.cursor;i<end;i++)admit(L.session(i));
    SIM.cursor=end;
  }else while(SIM.cursor<ss.length&&ss[SIM.cursor].t0-LEAD<=T)admit(ss[SIM.cursor++]);
  for(const o of SIM.alive)if(T>o.S.tEnd||T<o.S.t0-LEAD)despawn(o);
  const crowd=new Map();
  for(const o of SIM.alive){const S=o.S;o.facts=prefixFacts(S.b.history,L.t0+T*1000);syncWalk(o,L.t0+T*1000);const lim=S.wd[allowed(S,T,o)];
    let r=posAt(S,o.dist,o);const hw=Math.min(3,.7+1.3*Math.sqrt(r.seg/.08));
    // never before a recorded time; at slow pace the body still crawls at its own real speed
    o.dist=Math.min(lim,o.dist+Math.max(S.v*dts,SIM.playing?V_REAL*dt:0)*hw*o.slow);
    r=posAt(S,o.dist,o);o.base=r.p;
    if(SIM.playing)for(let k=0;k<3;k++)o.head[k]+=(r.dir[k]-o.head[k])*Math.min(1,dt*4);
    while(o.reached+1<S.wps.length&&o.dist>=S.wd[o.reached+1]-1e-9){o.reached++;const w=S.wps[o.reached];SIM.drops.push({a:w.a,p:pointOf(w.a),t:now,w:Math.min(1,.4+Math.log10(1+w.n)*.35),ph:KIND[o.facts.k].phase});o.hot=1}
    if(SIM.playing)o.hot*=Math.exp(-dt*1.2);
    if(o.done==null&&o.dist>=S.L-1e-9&&T>=S.tLast)o.done=T;
    const inF=Math.min(1,(T-(S.t0-LEAD))/LEAD),outF=o.done==null?1:1-Math.max(0,T-o.done-LINGER)/DISS;o.fade=Math.max(0,Math.min(inF,outF));
    o.radius=bodySize(o);o.pri=S.v*(S.L-o.dist+S.size);for(let k=0;k<3;k++)o.p[k]=o.base[k]+o.off[k];
    const address=S.wps[o.reached].a;
    o.cell=resolutionCell(address,pxOf);o.coarseKey=o.cell||address;
    if(o.cell)crowd.set(o.cell,(crowd.get(o.cell)||0)+1)}
  // These contact prefixes describe navigation only. Every Being's ink stays at its own position.
  SIM.lockedId=lockedBeing();
  for(const o of SIM.alive){
    if(o.cell&&(crowd.get(o.cell)<2||o===CAM.o||SIM.lockedId===o.S.b.id))o.cell='';
  }
  // right of way, felt through actual bodies: further to go and faster passes; the other gives way sideways and slows
  let maxRadius=0;for(const o of SIM.alive)maxRadius=Math.max(maxRadius,o.radius);
  const cs=maxRadius*3.2||1;grid.clear();
  for(const o of SIM.alive){const key=cellKey(Math.floor(o.p[0]/cs),Math.floor(o.p[1]/cs),Math.floor(o.p[2]/cs));let l=grid.get(key);if(!l)grid.set(key,l=[]);l.push(o)}
  for(const o of SIM.alive){if(!SIM.playing)continue;const push=[0,0,0];let slow=1;const b=o.p,R0=o.radius*1.6;
    const gx=Math.floor(b[0]/cs),gy=Math.floor(b[1]/cs),gz=Math.floor(b[2]/cs);
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){const l=grid.get(cellKey(gx+x,gy+y,gz+z));if(!l)continue;
      for(const q of l){if(q===o)continue;const R=R0+q.radius*1.6,d0=b[0]-q.p[0],d1=b[1]-q.p[1],d2=b[2]-q.p[2];let dl=Math.sqrt(d0*d0+d1*d1+d2*d2);if(dl>=R)continue;let d=[d0,d1,d2];
        if(dl<1e-6){const g=o.S.g;d=[g[20]/255-.5,g[21]/255-.5,g[22]/255-.5];dl=1e-6}
        const dm=Math.sqrt(d[0]*d[0]+d[1]*d[1]+d[2]*d[2])||1,s=(1-dl/R)*R,yields=(o.pri<q.pri||(o.pri===q.pri&&o.S.b.id<q.S.b.id)),share=yields?.85:.15;
        push[0]+=d[0]/dm*s*share;push[1]+=d[1]/dm*s*share;push[2]+=d[2]/dm*s*share;if(yields)slow=Math.min(slow,.3+.7*dl/R)}}
    o.slow=slow;const cap=o.radius*3;
    for(let k=0;k<3;k++){o.off[k]+=push[k]*Math.min(1,dt*6);o.off[k]*=Math.exp(-dt*.6)}
    const om=Math.sqrt(o.off[0]*o.off[0]+o.off[1]*o.off[1]+o.off[2]*o.off[2]);if(om>cap)for(let k=0;k<3;k++)o.off[k]*=cap/om;
    for(let k=0;k<3;k++)o.p[k]=o.base[k]+o.off[k];
    const tl=o.trail[o.trail.length-1];if(!tl||Math.hypot(o.p[0]-tl[0],o.p[1]-tl[1],o.p[2]-tl[2])>o.radius*.18){o.trail.push(o.p.slice());if(o.trail.length>34)o.trail.shift()}}
  // Every Being retains its own world support. Their projected density composes the coarse field.
  if(SIM.playing||SIM.materialAt==null)SIM.materialAt=now;
  SIM.ns=0;const counts={w:0,x:0,z:0,y:0};let resolved=0,partial=0,blurred=0;
  for(const o of SIM.alive){
    o.inkFirst=o.inkEnd=SIM.ns;
    counts[o.facts.k]++;if(o.fade<=0||MODE==='beings')continue;
    const detail=opticalBody(o,SIM.materialAt,pxOf);o.inkEnd=SIM.ns;
    if(detail===0)blurred++;else if(detail===1)resolved++;else partial++;
  }
  SIM.resolved=resolved;SIM.partial=partial;SIM.blurred=blurred;SIM.colonies=0;
  SIM.beingSplats=SIM.ns;
  for(let i=SIM.drops.length-1;i>=0;i--){const d=SIM.drops[i],age=((SIM.materialAt??now)-d.t)/1400;if(age>1){SIM.drops.splice(i,1);continue}
    splat(d.p[0],d.p[1],d.p[2],Math.pow(2,-(d.a.length+BEING_RANKS))*(1.2-age*.5),d.w*Math.min(1,age*6)*(1-age*age),d.ph)}
  SIM.counts=counts;
}

/* Shared density/ink material; source simulation and geometry remain Crawlerbait-owned. */
const {pointVertex:SPLAT_V,pointFragment:SPLAT_F,screenVertex:INK_V,inkFragment:INK_F}=globalThis.SSSGooMaterial||{};




function hexRgb(h){const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
let LAYER=null;
function compile(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function link(gl,v,f){const p=gl.createProgram();gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,v));gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p}
function layerFor(gl){
  if(LAYER&&LAYER.gl===gl)return LAYER;
  if(!gl.getExtension('EXT_color_buffer_float')){LAYER={gl,off:'EXT_color_buffer_float unavailable'};return LAYER}
  const sp=link(gl,SPLAT_V,SPLAT_F),ip=link(gl,INK_V,INK_F),copy=link(gl,INK_V,`#version 300 es
precision highp float;uniform sampler2D tInk;uniform vec2 uSize;out vec4 o;void main(){o=texture(tInk,gl_FragCoord.xy/uSize);}`),vao=gl.createVertexArray(),buf=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  for(const [name,size,off] of [['aPos',3,0],['aRad',1,12],['aW',1,16],['aPh',1,20],['aCoh',1,24]]){const loc=gl.getAttribLocation(sp,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,28,off)}
  const u=(p,n)=>gl.getUniformLocation(p,n);
  LAYER={gl,sp,ip,copy,copyTex:u(copy,'tInk'),copySize:u(copy,'uSize'),inkTex:null,inkFbo:null,vao,ivao:gl.createVertexArray(),buf,capacity:0,tex:null,fbo:null,fw:0,fh:0,maxPt:gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]||256,
    SU:{proj:u(sp,'uProj'),view:u(sp,'uView'),model:u(sp,'uModel'),px:u(sp,'uPx'),maxPt:u(sp,'uMaxPt')},
    IU:{tex:u(ip,'tGoo'),res:u(ip,'uRes'),texel:u(ip,'uTexel'),cell:u(ip,'uCell'),ink:u(ip,'uInk'),bg:u(ip,'uBg'),kinds:u(ip,'uKinds[0]')},
    kinds:new Float32Array(['w','x','y','z'].flatMap(k=>hexRgb(KIND[k].ink)))};
  return LAYER;
}
function sizeTarget(Lr,w,h){
  const gl=Lr.gl,fw=Math.max(1,Math.round(w*.75)),fh=Math.max(1,Math.round(h*.75));
  if(Lr.fbo&&Lr.fw===fw&&Lr.fh===fh)return;
  if(Lr.tex)gl.deleteTexture(Lr.tex);if(Lr.fbo)gl.deleteFramebuffer(Lr.fbo);
  Lr.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,Lr.tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,fw,fh,0,gl.RGBA,gl.HALF_FLOAT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  Lr.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,Lr.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,Lr.tex,0);
  if(Lr.inkTex)gl.deleteTexture(Lr.inkTex);if(Lr.inkFbo)gl.deleteFramebuffer(Lr.inkFbo);
  Lr.inkTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,Lr.inkTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,fw,fh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  Lr.inkFbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,Lr.inkFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,Lr.inkTex,0);
  Lr.fw=fw;Lr.fh=fh;
}
// A replay cut supplies the one realized Reef. The camera only projects it.
const ROOM_FACES=[[1,3,2],[0,2,3],[0,1,2],[0,3,1]];
const ROOM_FLOATS=30, STEM_FLOATS=11;
const REEF_INK=[[.79,.65,.95],[.42,.84,.74],[.92,.74,.43]];
const REEF_CHILD_INK=GENES.map(gene=>reefMix(hexRgb(KIND[gene].ink),[.91,.80,.69],.42));
const REEF_DIRECTIONS=V0.map((corner,i)=>reefUnit(reefCross(corner,V0[(i+1)%4])));
const NO_REEF_BEND=Object.freeze([0,0,0,0]);
let reefBend=NO_REEF_BEND,reefBendCut=null,reefScene=null;

// A single continuous displacement of the canonical world. Each corner's
// coefficient carries its entire recursively folded load. The same point
// has the same displacement on both sides of any shared Tet seam.
function reefLoadBend(packet,children){
  if(!packet?.mass)return NO_REEF_BEND;
  const strength=.23*Math.sqrt(packet.mass/(packet.mass+.0000015));
  const heaviest=Math.max(...children.map(p=>p?.mass||0));
  return children.map((p,i)=>strength*(.18+.82*(heaviest?(p?.mass||0)/heaviest:1))*
    (.92+.08*reefDot(packet.centroid,V0[i])));
}
function bendReefPoint(p,bend){
  if(bend===NO_REEF_BEND)return p;
  let shift=-bend[0];
  for(let i=0;i<4;i++){
    const w=reefClamp(.25+.75*reefDot(p,V0[i]),0,1);
    shift+=bend[i]*w*w;
  }
  return [p[0]+.22*shift,p[1]-shift,p[2]+.14*shift];
}
function updateReefBend(t){
  if(!REEF?.ready(t))return;
  const cut=REEF.cut(t);
  if(cut===reefBendCut)return;
  reefBendCut=cut;
  reefBend=reefLoadBend(REEF.packet('',t),GENES.map(gene=>REEF.packet(gene,t)));
}
function roomSurface(tet,history,load){
  const {count,first,sum}=history||{count:0,first:0,sum:[0,0,0,0,0,0]};
  const center=geometry.centroid(tet),mass=1-Math.pow(1+count,-.32);
  const form=count?sum.slice(2).map(value=>value/(count*255)):[.5,.5,.5,.5];
  const phase=Math.atan2(sum[1],sum[0])+(first%127000)/127000*Math.PI*2;
  const margin=reefNorm(reefSub(tet[0],center));
  const push=load?reefMul(reefAdd(reefMul(load.centroid,.14),reefMul(reefGravity,.09)),margin*(1-1/(1+Math.sqrt(load.mass/.0000035)))):reefZero;
  const recesses=ROOM_FACES.map((corners,face)=>{
    const weights=corners.map(i=>.5+form[i]),total=weights.reduce((a,b)=>a+b,0);
    const depth=mass*(.26+.5*form[face]);
    return center.map((v,axis)=>{
      const surface=corners.reduce((s,i,j)=>s+tet[i][axis]*weights[j]/total,0);
      return surface+(v-surface)*depth+push[axis]*(.55+.45*form[face]);
    });
  });
  return {recesses,form,phase,alpha:count?.30+.56*mass:.12};
}
function roomInk(form,phase,face,corner){
  const hue=phase+(form[face]-.5)*3+face*.58;
  return [0,2.1,4.2].map(offset=>(.52+.32*Math.cos(hue+offset))*(.79+.21*form[corner]));
}
function roomWalls(path,history,load=null,bend=NO_REEF_BEND){
  const tet=cellIn(V0,path),{recesses,form,phase,alpha}=roomSurface(tet,history,load);
  return ROOM_FACES.flatMap((corners,face)=>corners.map((corner,i)=>({
    vertices:[tet[corner],tet[corners[(i+1)%3]],recesses[face]].map(p=>bendReefPoint(p,bend)),
    ink:roomInk(form,phase,face,corner),alpha,
  })));
}
function buildReefPart(start,t,reef,visits,open,previous){
  // Keep the 16 draw batches. Inside each, fold two further generations
  // into reusable spans. No previous generation's arrays are retained.
  const blocks=start.path.length===2?new Map():null;
  const spans=[];
  let stemSize=0;
  const rooms=new Float32Array((open?Math.min(4,start.node.count):start.node.count)*ROOM_FLOATS),branches=[];
  const stack=[start],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  let offset=0,deepest=0;
  function bound(point,radius=0){
    for(let i=0;i<3;i++){min[i]=Math.min(min[i],point[i]-radius);max[i]=Math.max(max[i],point[i]+radius)}
  }
  function stem(a,b,ra,rb,ink){
    bound(a,ra);bound(b,rb);
    branches.push(a[0],a[1],a[2],b[0],b[1],b[2],ra,rb,ink[0],ink[1],ink[2]);
  }
  while(stack.length){
    const item=stack.pop(),{node,path,center,scale,ink,packet}=item;
    if(!node.count)continue;
    if(open&&path.length===2){open(item);continue}
    if(blocks&&path.length===4){
      const seen=visits?.cut?.(t,path),grown=reef?.stamp?.(path,t),old=previous?.blocks?.get(path);
      let chunk;
      if(old&&old.count===node.count&&old.seen===seen&&old.grown===grown){
        chunk={...old,rooms:previous.rooms.subarray(old.roomAt,old.roomAt+old.roomSize),
          stems:previous.stems.subarray(old.stemAt,old.stemAt+old.stemSize)};
      }else chunk={...buildReefPart(item,t,reef,visits),token:{}};
      const {rooms:cells,stems,min:lo,max:hi,token}=chunk;
      // Preserve DFS order, including all parent links before each child.
      blocks.set(path,{count:node.count,seen,grown,token,min:lo,max:hi,deepest:chunk.deepest,
        roomAt:offset,roomSize:cells.length,stemAt:branches.length+stemSize,stemSize:stems.length});
      rooms.set(cells,offset);offset+=cells.length;
      spans.push({at:branches.length,stems});stemSize+=stems.length;
      bound(lo);bound(hi);deepest=Math.max(deepest,chunk.deepest);
      continue;
    }
    if(node.value){
      deepest=Math.max(deepest,path.length);
      const position=p=>reefAdd(center,reefMul(p,scale)),tet=V0.map(position);
      const {recesses,phase,alpha,form}=roomSurface(tet,visits?.at(path,t,node.value.path),packet);
      for(const point of [...tet,...recesses]){bound(point);rooms.set(point,offset);offset+=3}
      rooms[offset++]=phase;rooms[offset++]=alpha;rooms.set(form,offset);offset+=4;
      if(packet?.leaf){
        const plant=reef.flower(packet.leaf,t,GI[path.at(-1)]);
        if(plant){
          const tint=ink?reefMix(ink,REEF_INK[plant.ink],.32):REEF_INK[plant.ink];
          for(const [i,[a,b]] of plant.stems.entries()){
            const radius=plant.diameter*scale/(2+.23*i);
            stem(position(a),position(b),radius,radius*.72,tint);
          }
        }
      }
      continue;
    }
    for(let i=3;i>=0;i--){
      const gene=GENES[i],child=node.children?.[gene];
      if(!child?.count)continue;
      const address=path+gene,childScale=scale*.5,childCenter=reefAdd(center,reefMul(V0[i],childScale));
      const load=packet?reef.packet(address,t):null,tint=ink?reefMix(ink,REEF_CHILD_INK[i],.27):REEF_CHILD_INK[i];
      stack.push({node:child,path:address,center:childCenter,scale:childScale,ink:tint,packet:load});
      if(load){
        const link=reefLimb(load,i),direction=REEF_DIRECTIONS[i];
        const radius=(.009+.034*Math.sqrt(load.mass/(load.mass+.000044)))*scale;
        const target=load.leaf?reefAdd(childCenter,reefMul(V0[i],.83*childScale)):childCenter;
        const arch=reefAdd(reefMul(direction,.09*scale),reefMul(reefGravity,link.angle*.4*scale));
        let a=center;
        for(let segment=1;segment<=5;segment++){
          const u=segment/5;
          const b=segment===5?target:reefAdd(reefMix(center,target,u),reefMul(arch,Math.sin(Math.PI*u)));
          stem(a,b,radius*(1-.55*(segment-1)/5),radius*(1-.55*u),tint);a=b;
        }
      }
    }
  }
  const stems=new Float32Array(branches.length+stemSize);
  let read=0,write=0;
  for(const span of spans){
    while(read<span.at)stems[write++]=branches[read++];
    stems.set(span.stems,write);write+=span.stems.length;
  }
  while(read<branches.length)stems[write++]=branches[read++];
  return {path:start.path,rooms:rooms.subarray(0,offset),stems,deepest,min,max,blocks};
}
function buildReefScene(root,t,reef,visits,prior){
  // Batches are cache and frustum boundaries. Their vertices always carry
  // the complete realized subtree at this clock, at every camera rank.
  const parts=new Map(),start={node:root,path:'',center:reefZero,scale:1,ink:null,packet:reef?.packet('',t)};
  const core=buildReefPart(start,t,reef,visits,item=>{
    const {path,node}=item,seen=visits?.cut?.(t,path),grown=reef?.stamp?.(path,t),previous=prior?.parts.get(path);
    const part=previous?.count===node.count&&previous.seen===seen&&previous.grown===grown
      ?previous:{...buildReefPart(item,t,reef,visits,null,previous),count:node.count,seen,grown};
    parts.set(path,part);
  });
  parts.set('',core);
  let rooms=0,stems=0,deepest=0;
  for(const part of parts.values()){
    rooms+=part.rooms.length/ROOM_FLOATS;stems+=part.stems.length/STEM_FLOATS;deepest=Math.max(deepest,part.deepest);
  }
  return {parts,rooms,stems,deepest};
}
function reefSceneAt(t){
  if(!baitFold||!REEF)return null;
  REEF.request(t);
  if(!REEF.ready(t))return null;
  baitFold.seek(t);
  const cut=ROOMS?.cut(t)+'|'+REEF.cut(t)+'|'+baitFold.index;
  if(reefScene?.cut!==cut)reefScene={...buildReefScene(baitFold.root,t,REEF,ROOMS,reefScene),cut};
  return reefScene;
}

const REEF_TRANSFORM=`
uniform mat4 uProj,uEye;
uniform vec3 uCorners[4];
uniform vec4 uBend;
vec4 eye(vec3 p){
  float shift=-uBend[0];
  for(int i=0;i<4;i++){
    float w=clamp(.25+.75*dot(p,uCorners[i]),0.,1.);
    shift+=uBend[i]*w*w;
  }
  return uEye*vec4(p+shift*vec3(.22,-1.,.14),1.);
}`;
const REEF_FOCUS=`
uniform float uFocus,uSoft;
float opacityAt(float depth){
  float soft=smoothstep(.04,.52,abs(depth-uFocus));
  return mix(1.-soft,soft,uSoft);
}`;
const ROOM_V=`#version 300 es
precision highp float;
in vec3 aT0,aT1,aT2,aT3,aR0,aR1,aR2,aR3;
in vec2 aMaterial;
in vec4 aForm;
${REEF_TRANSFORM}
out vec4 vInk;
out float vRecess,vDepth;
void main(){
  const ivec3 faces[4]=ivec3[4](ivec3(1,3,2),ivec3(0,2,3),ivec3(0,1,2),ivec3(0,3,1));
  vec3 corners[4]=vec3[4](aT0,aT1,aT2,aT3);
  vec3 recesses[4]=vec3[4](aR0,aR1,aR2,aR3);
  int face=gl_VertexID/9,side=gl_VertexID/3%3,vertex=gl_VertexID%3;
  int corner=faces[face][side];
  vec3 position=vertex==2?recesses[face]:corners[faces[face][(side+vertex)%3]];
  vec4 p=eye(position);
  float hue=aMaterial.x+(aForm[face]-.5)*3.+float(face)*.58;
  vInk=vec4((.52+.32*cos(hue+vec3(0.,2.1,4.2)))*(.79+.21*aForm[corner]),aMaterial.y);
  vRecess=vertex==2?1.:0.;vDepth=p.z;gl_Position=uProj*p;
}`;
const ROOM_F=`#version 300 es
precision highp float;
in vec4 vInk;
in float vRecess,vDepth;
${REEF_FOCUS}
out vec4 o;
void main(){
  float weight=opacityAt(vDepth);
  if(weight<=0.)discard;
  float bands=.5+.5*cos(vRecess*26.);
  float fine=1.-smoothstep(.15,.43,length(fract(gl_FragCoord.xy/3.2)-.5));
  float rim=1.-smoothstep(.01,.08,vRecess);
  float tone=.58+.30*(1.-vRecess)+.13*bands*fine+.23*rim;
  o=vec4(vInk.rgb*tone,vInk.a*weight);
}`;
const STEM_V=`#version 300 es
precision highp float;
in vec3 aStart,aEnd,aColor;
in vec2 aRadius;
uniform float uScale;
${REEF_TRANSFORM}
out vec3 vInk;
out float vDepth,vSide;
void main(){
  vec4 a=eye(aStart),b=eye(aEnd);
  vec2 d=b.xy-a.xy;
  vec2 side=vec2(-d.y,d.x)/max(.000001,length(d));
  bool farEnd=gl_VertexID>=2;
  float sign=gl_VertexID%2==0?-1.:1.;
  vec4 p=farEnd?b:a;
  p.xy+=side*sign*(farEnd?aRadius.y:aRadius.x)*uScale;
  gl_Position=uProj*p;vSide=sign;vDepth=p.z;vInk=aColor;
}`;
const STEM_F=`#version 300 es
precision highp float;
in vec3 vInk;
in float vDepth,vSide;
${REEF_FOCUS}
out vec4 o;
void main(){
  float weight=opacityAt(vDepth);
  if(weight<=0.)discard;
  float edge=1.-smoothstep(.72,1.,abs(vSide));
  o=vec4(vInk*(.67+.29*sqrt(max(0.,1.-vSide*vSide))),.96*weight*edge);
}`;
const SOFT_REEF_F=`#version 300 es
precision mediump float;
uniform sampler2D tSoft,tSharp;
uniform vec2 uSize;
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy/uSize,d=vec2(2.2)/uSize;
  vec4 soft=.4*texture(tSoft,p)+.15*(texture(tSoft,p+vec2(d.x,0.))+
    texture(tSoft,p-vec2(d.x,0.))+texture(tSoft,p+vec2(0.,d.y))+texture(tSoft,p-vec2(0.,d.y)));
  vec4 sharp=texture(tSharp,p);
  o=sharp+soft*(1.-sharp.a);
}`;
let ROOM_LAYER=null;
function reefMesh(gl,vertex,fragment,attributes,stride,vertices,mode){
  const program=link(gl,vertex,fragment);
  let offset=0;
  const layout=attributes.map(([name,size])=>{
    const loc=gl.getAttribLocation(program,name),attr=[loc,size,offset];offset+=size;return attr;
  });
  gl.useProgram(program);gl.uniform3fv(gl.getUniformLocation(program,'uCorners[0]'),new Float32Array(V0.flat()));
  const uniforms=['uProj','uEye','uFocus','uSoft','uBend','uScale'].map(name=>gl.getUniformLocation(program,name));
  return {program,layout,stride,vertices,mode,uniforms,batches:new Map()};
}
function reefTarget(gl,scale){
  const tex=gl.createTexture(),fbo=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  return {tex,fbo,scale,w:0,h:0};
}
function roomLayerFor(gl){
  if(ROOM_LAYER?.gl===gl)return ROOM_LAYER;
  const room=reefMesh(gl,ROOM_V,ROOM_F,[...['aT0','aT1','aT2','aT3','aR0','aR1','aR2','aR3'].map(n=>[n,3]),['aMaterial',2],['aForm',4]],ROOM_FLOATS,36,gl.TRIANGLES);
  const stem=reefMesh(gl,STEM_V,STEM_F,[['aStart',3],['aEnd',3],['aRadius',2],['aColor',3]],STEM_FLOATS,4,gl.TRIANGLE_STRIP);
  const program=link(gl,INK_V,SOFT_REEF_F),targets=[reefTarget(gl,.5),reefTarget(gl,1)];
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,'tSoft'),0);gl.uniform1i(gl.getUniformLocation(program,'tSharp'),1);
  return ROOM_LAYER={gl,room,stem,program,targets,vao:gl.createVertexArray(),size:gl.getUniformLocation(program,'uSize')};
}
function reefBuffer(gl,mesh,path){
  let batch=mesh.batches.get(path);
  if(!batch){
    const vao=gl.createVertexArray(),buffer=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(const [loc,size,offset] of mesh.layout){
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,mesh.stride*4,offset*4);
      gl.vertexAttribDivisor(loc,1);
    }
    batch={vao,buffer,data:null};mesh.batches.set(path,batch);
  }
  return batch;
}
function uploadReefPart(gl,batch,part,key){
  const data=part[key];
  if(batch.data===data)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,batch.buffer);
  // Compare to the last *drawn* layout. Frustum culling can skip many
  // generations, and a rewind may relocate unchanged spans.
  if(!batch.blocks?.size||!part.blocks?.size||data.length>batch.data.length){
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
  }else{
    const at=key==='rooms'?'roomAt':'stemAt',size=key==='rooms'?'roomSize':'stemSize';
    let cursor=0;
    for(const [path,block] of part.blocks){
      const old=batch.blocks.get(path);
      if(!block[size]||old?.token!==block.token||old[at]!==block[at])continue;
      if(cursor<block[at])gl.bufferSubData(gl.ARRAY_BUFFER,cursor*4,data,cursor,block[at]-cursor);
      cursor=block[at]+block[size];
    }
    if(cursor<data.length)gl.bufferSubData(gl.ARRAY_BUFFER,cursor*4,data,cursor,data.length-cursor);
  }
  batch.data=data;batch.blocks=part.blocks;
}
function drawReefMesh(gl,mesh,parts,key,proj,eye,scale,focus,soft){
  gl.useProgram(mesh.program);
  const [P,E,F,S,B,K]=mesh.uniforms;
  gl.uniformMatrix4fv(P,false,proj);gl.uniformMatrix4fv(E,false,eye);
  gl.uniform1f(F,focus);gl.uniform1f(S,soft);gl.uniform4fv(B,reefBend);if(K)gl.uniform1f(K,scale);
  for(const part of parts){
    const data=part[key];
    if(!data.length)continue;
    const batch=reefBuffer(gl,mesh,part.path);
    uploadReefPart(gl,batch,part,key);
    gl.bindVertexArray(batch.vao);
    gl.drawArraysInstanced(mesh.mode,0,mesh.vertices,data.length/mesh.stride);
  }
}
function drawReefGL(gl,scene,proj,screen,scale,width,height,focus,camera){
  if(!scene?.rooms&&!scene?.stems)return;
  const layer=roomLayerFor(gl);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.SCISSOR_TEST);gl.depthMask(false);gl.enable(gl.BLEND);
  const rendered=layer.rendered;
  if(rendered?.scene!==scene||rendered.camera!==camera||rendered.focus!==focus||rendered.bend!==reefBend){
    const parts=visibleReefParts(scene,screen);
    gl.activeTexture(gl.TEXTURE0);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const target of layer.targets){
      const w=Math.ceil(width*target.scale),h=Math.ceil(height*target.scale);
      if(w!==target.w||h!==target.h){
        target.w=w;target.h=h;
        gl.bindTexture(gl.TEXTURE_2D,target.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      }
      const soft=target.scale<1?1:0;
      const ink=parts.filter(({depth})=>soft?depth[0]<focus-.04||depth[1]>focus+.04:depth[0]<focus+.52&&depth[1]>focus-.52);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target.fbo);gl.viewport(0,0,w,h);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.CULL_FACE);drawReefMesh(gl,layer.room,ink,'rooms',proj,screen.eye,scale,focus,soft);
      gl.disable(gl.CULL_FACE);drawReefMesh(gl,layer.stem,ink,'stems',proj,screen.eye,scale,focus,soft);
    }
    layer.rendered={scene,camera,focus,bend:reefBend};
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);
  gl.useProgram(layer.program);gl.bindVertexArray(layer.vao);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,layer.targets[0].tex);
  gl.activeTexture(gl.TEXTURE0+1);gl.bindTexture(gl.TEXTURE_2D,layer.targets[1].tex);
  gl.uniform2f(layer.size,width,height);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.activeTexture(gl.TEXTURE0);
}

let reefCanvas=null;
const rgbStyle=ink=>`rgb(${ink.map(c=>Math.round(c*255)).join(',')})`;
function blurWeight(depth,focus){
  const u=reefClamp((Math.abs(depth-focus)-.04)/.48,0,1);
  return u*u*(3-2*u);
}
function visibleReefParts(scene,screen){
  const visible=[];
  for(const part of scene.parts.values()){
    if(!part.rooms.length&&!part.stems.length)continue;
    let low=-reefBend[0],high=low;
    for(const [i,corner] of V0.entries()){
      let a=0,b=0;
      for(let j=0;j<3;j++){
        a+=corner[j]*(corner[j]>0?part.min[j]:part.max[j]);
        b+=corner[j]*(corner[j]>0?part.max[j]:part.min[j]);
      }
      low+=reefBend[i]*reefClamp(.25+.75*a,0,1)**2;
      high+=reefBend[i]*reefClamp(.25+.75*b,0,1)**2;
    }
    const min=[part.min[0]+.22*low,part.min[1]-high,part.min[2]+.14*low];
    const max=[part.max[0]+.22*high,part.max[1]-low,part.max[2]+.14*high];
    const depth=screen.visibleDepth(min,max);
    if(depth)visible.push({...part,depth});
  }
  return visible;
}
function drawReefCanvas(ctx,scene,screen,pxOf,width,height,dpr,focus,camera){
  if(!ctx||(!scene?.rooms&&!scene?.stems))return;
  if(!reefCanvas)reefCanvas=[.5,1].map(scale=>{
    const canvas=el('canvas');return {canvas,context:canvas.getContext('2d'),scale};
  });
  const w=width/dpr,h=height/dpr,cache=reefCanvas.rendered;
  if(cache?.scene!==scene||cache.camera!==camera||cache.focus!==focus||cache.bend!==reefBend){
    for(const layer of reefCanvas){
      const px=Math.ceil(width*layer.scale),py=Math.ceil(height*layer.scale);
      if(layer.canvas.width!==px||layer.canvas.height!==py){layer.canvas.width=px;layer.canvas.height=py}
      layer.context.setTransform(1,0,0,1,0,0);layer.context.clearRect(0,0,px,py);
      layer.context.setTransform(px/w,0,0,py/h,0,0);layer.context.lineCap='round';
    }
    const [soft,sharp]=reefCanvas.map(l=>l.context),point=(data,i)=>[data[i],data[i+1],data[i+2]];
    const project=p=>screen(bendReefPoint(p,reefBend));
    function drawOpacity(weight,alpha,draw){
      if(weight>0){soft.globalAlpha=alpha*weight;draw(soft)}
      if(weight<1){sharp.globalAlpha=alpha*(1-weight);draw(sharp)}
    }
    const parts=visibleReefParts(scene,screen);
    function triangle(a,b,c,form,phase,face,corner,alpha){
      let vertices=[a,b,c];
      if(a.near<0||b.near<0||c.near<0){
        vertices=[];
        let last=c;
        for(const next of [a,b,c]){
          if((last.near<0)!==(next.near<0))vertices.push(screen.crossNear(last,next));
          if(next.near>=0)vertices.push(next);
          last=next;
        }
        if(vertices.length<3)return;
        [a,b,c]=vertices;
      }
      if((b.x-a.x)*(c.y-a.y)>=(b.y-a.y)*(c.x-a.x))return;
      const color=rgbStyle(roomInk(form,phase,face,corner).map(v=>v*.8));
      const blur=blurWeight((a.depth+b.depth+c.depth)/3,focus);
      drawOpacity(blur,alpha,plane=>{
        plane.fillStyle=color;plane.beginPath();plane.moveTo(a.x,a.y);
        for(let i=1;i<vertices.length;i++)plane.lineTo(vertices[i].x,vertices[i].y);
        plane.closePath();plane.fill();
      });
    }
    for(const {rooms} of parts){
      for(let i=0;i<rooms.length;i+=ROOM_FLOATS){
        const tet=[0,3,6,9].map(n=>project(point(rooms,i+n)));
        if(tet.every(p=>p.near<0))continue;
        if(tet.every(p=>p.near>=0)&&(tet.every(p=>p.x<-5)||tet.every(p=>p.x>w+5)||tet.every(p=>p.y<-5)||tet.every(p=>p.y>h+5)))continue;
        const form=rooms.subarray(i+26,i+30),phase=rooms[i+24],alpha=rooms[i+25];
        for(const [face,corners] of ROOM_FACES.entries()){
          const c=project(point(rooms,i+12+face*3));
          for(let j=0;j<3;j++){
            triangle(tet[corners[j]],tet[corners[(j+1)%3]],c,form,phase,face,corners[j],alpha);
          }
        }
      }
    }
    for(const {stems} of parts){
      for(let i=0;i<stems.length;i+=STEM_FLOATS){
        const A=bendReefPoint(point(stems,i),reefBend),B=bendReefPoint(point(stems,i+3),reefBend);
        let a=screen(A),b=screen(B);
        if(a.near<0&&b.near<0)continue;
        if(a.near<0)a=screen.crossNear(a,b);
        if(b.near<0)b=screen.crossNear(a,b);
        const radius=pxOf(a.depth,stems[i+6])+pxOf(b.depth,stems[i+7]),pad=5+radius*.5;
        if(!(radius>0)||Math.max(a.x,b.x)<-pad||Math.min(a.x,b.x)>w+pad||Math.max(a.y,b.y)<-pad||Math.min(a.y,b.y)>h+pad)continue;
        const color=rgbStyle(stems.subarray(i+8,i+11));
        drawOpacity(blurWeight((a.depth+b.depth)/2,focus),.96,plane=>{
          plane.strokeStyle=color;plane.lineWidth=radius;plane.beginPath();plane.moveTo(a.x,a.y);plane.lineTo(b.x,b.y);plane.stroke();
        });
      }
    }
    reefCanvas.rendered={scene,camera,focus,bend:reefBend};
  }
  ctx.save();ctx.imageSmoothingEnabled=true;
  for(const layer of reefCanvas)ctx.drawImage(layer.canvas,0,0,w,h);
  ctx.restore();
}
function typeBodies(now,pxOf){
  const seen=new Set(),out=[],ids=new Set();SIM.ns=0;SIM.typeCounts={w:0,x:0,z:0,y:0};
  const t=SIM.life.t0+SIM.simT*1000;
  const life=SIM.life,n=life.session?life.admitted(SIM.simT):life.sessions.length;
  for(let i=0;i<n;i++){const S=life.session?life.session(i):life.sessions[i],facts=prefixFacts(S.b.history,t);if(!facts.events||ids.has(S.b.id))continue;ids.add(S.b.id);SIM.typeCounts[facts.k]++;if(seen.has(facts.k))continue;seen.add(facts.k);
    const p=colonyGeom(facts.k).cen,o={S,facts,p,head:[0,0,0],trail:[],radius:.065,fade:1,fine:1,hot:0,cell:''};out.push(o);body(o,now,pxOf);
  }
  return out;
}
function paintGoo({gl,proj,view,model,width,height,dpr,clip=null,exact=false},diagnostic=true){
  const region=(w,h)=>{if(!clip)return;const pad=exact?0:2,l=Math.max(0,Math.floor(clip[0]*w)-pad),b=Math.max(0,Math.floor(clip[1]*h)-pad),r=Math.min(w,Math.ceil(clip[2]*w)+pad),t=Math.min(h,Math.ceil(clip[3]*h)+pad);gl.enable(gl.SCISSOR_TEST);gl.scissor(l,b,Math.max(0,r-l),Math.max(0,t-b));};
  const ms3=Math.hypot(model[0],model[1],model[2]),f=proj[5];
  const Lr=layerFor(gl);if(Lr.off)return false;
  sizeTarget(Lr,width,height);
  // 1 · accumulate the complex field
  if(clip)gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,Lr.fbo);gl.viewport(0,0,Lr.fw,Lr.fh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);region(Lr.fw,Lr.fh);
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE);
  gl.useProgram(Lr.sp);gl.uniformMatrix4fv(Lr.SU.proj,false,proj);gl.uniformMatrix4fv(Lr.SU.view,false,view);gl.uniformMatrix4fv(Lr.SU.model,false,model);
  gl.uniform1f(Lr.SU.px,ms3*f*Lr.fh/2);gl.uniform1f(Lr.SU.maxPt,Math.min(900,Lr.maxPt));
  gl.bindVertexArray(Lr.vao);gl.bindBuffer(gl.ARRAY_BUFFER,Lr.buf);
  if(SIM.ns){
    if(SIM.sPos.byteLength>Lr.capacity){Lr.capacity=SIM.sPos.byteLength;gl.bufferData(gl.ARRAY_BUFFER,Lr.capacity,gl.DYNAMIC_DRAW)}
    let rows=SIM.sPos;
    if(MODE==='reef'&&reefBend!==NO_REEF_BEND){
      if(!Lr.warped||Lr.warped.length<rows.length)Lr.warped=new Float32Array(rows.length);
      Lr.warped.set(rows.subarray(0,SIM.ns*7));
      for(let i=0;i<SIM.ns*7;i+=7)Lr.warped.set(bendReefPoint(rows.subarray(i,i+3),reefBend),i);
      rows=Lr.warped;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER,0,rows,0,SIM.ns*7);gl.drawArrays(gl.POINTS,0,SIM.ns);
  }
  // 2 · print it as ink over the field
  gl.bindFramebuffer(gl.FRAMEBUFFER,Lr.inkFbo);gl.viewport(0,0,Lr.fw,Lr.fh);gl.disable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(Lr.ip);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,Lr.tex);gl.uniform1i(Lr.IU.tex,0);
  gl.uniform2f(Lr.IU.res,Lr.fw,Lr.fh);gl.uniform2f(Lr.IU.texel,1/Lr.fw,1/Lr.fh);gl.uniform1f(Lr.IU.cell,3.4*(dpr||1)*Lr.fw/width);
  gl.uniform3f(Lr.IU.ink,.925,.898,.827);gl.uniform3fv(Lr.IU.bg,new Float32Array(shader.clear.slice(0,3)));gl.uniform3fv(Lr.IU.kinds,Lr.kinds);
  gl.bindVertexArray(Lr.ivao);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);region(width,height);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(Lr.copy);gl.bindTexture(gl.TEXTURE_2D,Lr.inkTex);gl.uniform1i(Lr.copyTex,0);gl.uniform2f(Lr.copySize,width,height);gl.drawArrays(gl.TRIANGLES,0,3);
  if(clip)gl.disable(gl.SCISSOR_TEST);
  if(diagnostic){gl.canvas.dataset.inkPixels=String(Lr.fw*Lr.fh);
  gl.canvas.dataset.gooLayer=MODE==='beings'?`${SIM.renderBodies?.length??0} class forms · ${SIM.ns} splats`:`${SIM.alive.size} alive · ${SIM.resolved} resolved · ${SIM.partial} mixed · ${SIM.blurred} blurred · ${SIM.ns} splats · ${SIM.perf.upd.toFixed(1)} ms`;}
  return true;
}
function afterDraw({gl,context2D,canvas=gl?.canvas,proj,view,model,ms,width,height,dpr=1,container='',frame}){
  if(!SIM.life&&lastProjection){SIM.life=buildLife(lastProjection,growth);resetTo(0)}
  if(!SIM.life)return;
  if(typeof container!=='string')container='';
  SIM.container=currentReefWitness(container,SIM.life.t0+SIM.simT*1000).container;
  const ms3=Math.hypot(model[0],model[1],model[2]),f=proj[5],pxBase=ms3*f*height/2;
  const pxOf=(P,r)=>{const z=model[2]*P[0]+model[6]*P[1]+model[10]*P[2]+model[14];return r*pxBase/Math.max(.05,3.2-z)};
  SIM.pxOf=pxOf;advance(ms);
  SIM.renderBodies=MODE==='beings'?typeBodies(SIM.materialAt??ms,pxOf):null;
  if(MODE==='beings')SIM.beingSplats=SIM.ns;
  const cssWidth=width/dpr,cssHeight=height/dpr,projection=MODE==='reef'?reefProjection(proj,ms3):proj;
  const screen=screenFrame(projection,view,model,cssWidth,cssHeight);
  const t=SIM.life.t0+SIM.simT*1000;
  const scene=MODE==='reef'?reefSceneAt(t):null;
  updateReefBend(t);
  const ownerScreen=p=>screen(shader.deformPoint(p));
  const witness=currentReefWitness(container,t),scope=witness.container,focus=ownerScreen(witness.position);
  const focalDepth=witness.source==='address'&&frame?.center?screen(frame.center).depth:focus.depth;
  const camera=[width,height,dpr,...projection,...screen.eye].join(',');
  SIM.container=scope;
  if(followedCrawler()){const r=canvas?.getBoundingClientRect?.();if(focus.front)CAM.origin={x:(r?.left||0)+focus.x,y:(r?.top||0)+focus.y}}
  updateInk(ownerScreen,ms,width,height,dpr,canvas);
  if(canvas){canvas.dataset.replayTime=String(Math.round(SIM.simT));canvas.dataset.opticalBodies=JSON.stringify({mode:MODE,alive:SIM.alive.size,resolved:MODE==='reef'?SIM.resolved:null,partial:MODE==='reef'?SIM.partial:null,blurred:MODE==='reef'?SIM.blurred:null,represented:MODE==='beings'?SIM.renderBodies?.length:SIM.resolved+SIM.partial+SIM.blurred,explicitColonies:0,beingKernels:SIM.beingSplats});canvas.dataset.gooBackend=gl?'webgl2':'canvas2d';canvas.dataset.reefGrowth=REEF?.ready(t)?'ready':'indexing';
    canvas.dataset.reefRooms=String(scene?.rooms||0);canvas.dataset.reefBranches=String(scene?.stems||0);
    canvas.dataset.reefGeometryCut=scene?.cut||'';canvas.dataset.reefDeepest=String(scene?.deepest||0);
    canvas.dataset.reefBend=reefBend.map(v=>v.toFixed(5)).join(':');
    canvas.dataset.reefFocus=scope||'ε';canvas.dataset.reefFocusSource=witness.source;
    canvas.dataset.reefFocusDepth=focalDepth.toFixed(5);canvas.dataset.reefFocusPoint=`${Math.round(focus.x)}:${Math.round(focus.y)}`;
  }
  if(!gl){drawReefCanvas(context2D,scene,screen,(depth,r)=>r*pxBase/(dpr*Math.max(.05,-depth)),width,height,dpr,focalDepth,camera);drawFallback(context2D,ownerScreen,dpr);camFollow(ms);tickHud();return}
  drawReefGL(gl,scene,projection,screen,ms3,width,height,focalDepth,camera);
  paintGoo({gl,proj,view,model,width,height,dpr});
  camFollow(ms);
  if(followedCrawler())gl.canvas.dataset.gooFollow=`${Math.round(focus.x)},${Math.round(focus.y)} · ${CAM.o.fine>=1?'resolved':CAM.o.fine>0?'mixed':'blurred'} · fade ${CAM.o.fade.toFixed(2)}`;
  else delete gl.canvas.dataset.gooFollow;
  tickHud();if(CAM.on&&performance.now()-(CAM.cardAt||0)>1000){CAM.cardAt=performance.now();camCard()}
}
shader.afterDraw=afterDraw;
shader.releaseContext=({gl})=>{
  if(LAYER?.gl===gl)LAYER=null;
  if(ROOM_LAYER&&ROOM_LAYER.gl===gl){
    for(const mesh of [ROOM_LAYER.room,ROOM_LAYER.stem]){
      for(const batch of mesh.batches.values()){gl.deleteBuffer(batch.buffer);gl.deleteVertexArray(batch.vao)}
      gl.deleteProgram(mesh.program);
    }
    for(const target of ROOM_LAYER.targets){gl.deleteTexture(target.tex);gl.deleteFramebuffer(target.fbo)}
    gl.deleteVertexArray(ROOM_LAYER.vao);gl.deleteProgram(ROOM_LAYER.program);
    ROOM_LAYER=null;
  }
};
shader.snapshot=temporalField;
shader.composite=()=>INK.canvas?[INK.canvas]:[];
shader.focus=camFocus;
Object.freeze(shader);

/* Source-owned words and lens targets. Display supplies one camera and one glass;
 * no private recognition material is consulted by this renderer. */
const INK={canvas:null,pretext:null,dependency:null,ui:null,offers:new Map(),prepared:new Map(),epoch:0,ms:0,reserved:[],reservedAt:0,reader:null,layout:null};
const fold=s=>globalThis.SSSDisplayType?.fold?.(s)??s;
const typePx=rank=>globalThis.SSSDisplayType?.rankPx?.(rank)??16*Math.pow(2,rank/2);
const typeFont=rank=>`400 ${typePx(rank)}px "SpriteSheet Mono", monospace`;
function lockedBeing(){const id=globalThis.SSSDisplayLens?.snapshot?.()?.lens?.lock?.id||'';return id.startsWith('crawlerbait:being:')?id.slice(18):null}
function mountInk(content,dependency,ui){
  disposeInk();INK.ui=ui;const epoch=INK.epoch;
  const c=INK.retained||(INK.retained=el('canvas','crawlerbait-ink'));c.setAttribute('aria-hidden','true');content.append(c);INK.canvas=c;INK.reader=el('p','crawlerbait-reader');INK.reader.setAttribute('aria-live','polite');content.append(INK.reader);
  if(typeof dependency==='function')import(dependency('@chenglou/pretext','layout.js')).then(m=>{if(epoch===INK.epoch){INK.pretext=m;c.dataset.pretext='ready';INK.prepared.clear();INK.reading=null}}).catch(()=>{if(epoch===INK.epoch)c.dataset.pretext='unavailable'});
  document.fonts?.load?.(typeFont(-1)).then(()=>{if(epoch===INK.epoch){INK.pretext?.clearCache?.();INK.prepared.clear();INK.reading=null}}).catch(()=>{});
}
function disposeInk(){if(INK.layout&&INK.ui?.state){INK.ui.state.fields.bottom=INK.layout.base;INK.ui.refresh()}INK.layout=null;for(const id of INK.offers.keys())globalThis.SSSDisplayLens?.withdraw?.(id);INK.offers.clear();INK.prepared.clear();INK.reading=null;INK.canvas?.remove();INK.canvas=null;INK.reader?.remove();INK.reader=null;INK.story?.remove();INK.story=null;INK.storyButton=null;INK.reserved=[];INK.reservedAt=0;INK.epoch++}
function reefProjection(proj,scale){
  if(proj[11]!==-1||scale<=3)return proj;
  // The full crystal can recede behind a deeply magnified focal plane.
  const matrix=proj.slice(),near=proj[14]/(proj[10]-1),far=3.2+6*scale;
  matrix[10]=(far+near)/(near-far);matrix[14]=2*far*near/(near-far);
  return matrix;
}
function screenFrame(proj,view,model,w,h){
  const multiply=(a,b)=>Float32Array.from({length:16},(_,i)=>{
    const r=i%4,c=i-r;return a[r]*b[c]+a[4+r]*b[c+1]+a[8+r]*b[c+2]+a[12+r]*b[c+3];
  });
  const eye=multiply(view,model),matrix=multiply(proj,eye);
  const at=(m,p,r)=>m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r];
  const pixel=(cx,cy,q,depth,near)=>({x:(cx/q*.5+.5)*w,y:(.5-cy/q*.5)*h,front:q>0,depth,near,cx,cy,q});
  const screen=p=>{
    const q=at(matrix,p,3);
    return pixel(at(matrix,p,0),at(matrix,p,1),q,at(eye,p,2),at(matrix,p,2)+q);
  };
  screen.eye=eye;
  screen.crossNear=(a,b)=>{
    const t=a.near/(a.near-b.near),mix=(p,q)=>p+(q-p)*t;
    return pixel(mix(a.cx,b.cx),mix(a.cy,b.cy),mix(a.q,b.q),mix(a.depth,b.depth),0);
  };
  screen.visibleDepth=(min,max)=>{
    // Keep the five homogeneous half-space tests. No pixel coordinates
    // are needed for a bound, including when a corner crosses the eye.
    const dx=1+12/w,dy=1+12/h;
    let outside=31,lo=Infinity,hi=-Infinity;
    for(let i=0;i<8;i++){
      const x=i&1?max[0]:min[0],y=i&2?max[1]:min[1],z=i&4?max[2]:min[2];
      const q=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];
      const cx=matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12];
      const cy=matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13];
      const near=matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]+q;
      outside&=(near<-.00001?1:0)|(cx<-dx*q?2:0)|(cx>dx*q?4:0)|(cy<-dy*q?8:0)|(cy>dy*q?16:0);
      const depth=eye[2]*x+eye[6]*y+eye[10]*z+eye[14];
      lo=Math.min(lo,depth);hi=Math.max(hi,depth);
    }
    return outside?null:[lo-.00001,hi+.00001];
  };
  return screen;
}
function setReading(on){
  if(!INK.story)return;
  INK.story.hidden=!on;
  INK.story.parentNode.dataset.reading=String(on);
  INK.storyButton.setAttribute('aria-expanded',String(on));
  (on?INK.story:INK.storyButton).focus?.({preventScroll:true});
}
function isReading(){return !!INK.story&&!INK.story.hidden}
function textPages(text,font,rows){
  const P=INK.pretext;if(!P||!rows.length)return [];
  const key=font+'\0'+text;let prepared=INK.prepared.get(key);if(!prepared){prepared=P.prepareWithSegments(fold(text),font);if(INK.prepared.size>200)INK.prepared.clear();INK.prepared.set(key,prepared)}
  let cursor={segmentIndex:0,graphemeIndex:0},out=[],pages=[];
  // Reflow all words through successive triangle pages. No line consumes a future word.
  for(let n=0;n<10000;n++){const r=rows[out.length],range=P.layoutNextLineRange(prepared,cursor,r.w);if(!range){if(out.length)pages.push(out);break}
    const line=P.materializeLineRange(prepared,range);out.push({...r,text:line.text});
    if(range.end.segmentIndex===cursor.segmentIndex&&range.end.graphemeIndex===cursor.graphemeIndex)break;cursor=range.end;
    if(out.length===rows.length){pages.push(out);out=[]}}
  return pages;
}
function textLines(text,font,rows,page=0){const pages=textPages(text,font,rows);return pages.length?pages[page%pages.length]:[]}
function freeRows(rows){return rows.flatMap(r=>{let spans=[[r.x,r.x+r.w]];for(const b of INK.reserved){if(r.y+typePx(-1)*1.4<=b.top||r.y>=b.bottom)continue;spans=spans.flatMap(([l,h])=>h<=b.left||l>=b.right?[[l,h]]:[[l,Math.min(h,b.left-6)],[Math.max(l,b.right+6),h]].filter(([a,z])=>z-a>=Math.max(96,typePx(-1)*10)))}spans.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));return spans.length?[{...r,x:spans[0][0],w:spans[0][1]-spans[0][0]}]:[]})}
function paintWords(ctx,text,rows,color,ms=INK.ms,world=true){if(world)rows=freeRows(rows);ctx.font=typeFont(-1);ctx.fillStyle=color;ctx.textBaseline='top';const lines=textLines(text,ctx.font,rows,Math.floor(ms/8000));for(const r of lines)typeInk(ctx,r.text,r.x,r.y);return lines}
// Fit source words to ellipse chords once per text/font/carrier generation.
function lensLayout(text,maxWidth,maxHeight){
  const font=`400 ${typePx(0)}px monospace`,lh=typePx(0)*1.4,pad=typePx(0)*.7,key=[text,font,maxWidth,maxHeight].join('|');
  if(INK.reading?.key===key)return INK.reading;
  let best=null,fallback=null;
  const minWidth=Math.min(maxWidth,typePx(-1)*4),maxRows=Math.max(1,Math.floor((maxHeight-2*pad)/lh));
  for(let width=maxWidth;width>=minWidth-.1;width/=Math.SQRT2){
    for(let n=1;n<=maxRows;n++){
      const height=n*lh+2*pad,a=width/2,b=height/2;
      const rows=Array.from({length:n},(_,i)=>{const y=pad+i*lh,edge=Math.max(Math.abs(y-b),Math.abs(y+lh-b)),half=a*Math.sqrt(Math.max(0,1-(edge/b)**2));return {x:a-half+pad,y,w:Math.max(0,2*(half-pad))}});
      if(rows.some(r=>r.w<typePx(-1)*3))continue;
      const pages=textPages(text,font,rows);if(!pages.length)continue;
      const candidate={width,height,rows,pages,area:width*height},capacity=pages[0].reduce((n,l)=>n+l.text.length,0);
      if(!fallback||capacity>fallback.capacity)fallback={...candidate,capacity};
      if(pages.length===1){if(!best||candidate.area<best.area)best=candidate;break;}
    }
  }
  const layout=best||fallback;if(!layout)return null;INK.reading={...layout,font,key};return INK.reading;
}
function lensFrame(point,text){
  if(!point)return null;const c=INK.canvas;if(!c||!INK.pretext)return null;const r=c.getBoundingClientRect(),pad=16,carrier=INK.ui?.carrier;
  const leftMin=r.left+(carrier?.x||0)+pad,topMin=r.top+(carrier?.y||0)+pad,maxWidth=Math.min(320,(carrier?.w||r.width)-2*pad),maxHeight=Math.min(260,(carrier?.h||r.height)-2*pad-44);
  if(maxWidth<96||maxHeight<64)return null;const layout=lensLayout(text,maxWidth,maxHeight);if(!layout)return null;const {width,height}=layout;
  return {left:Math.max(leftMin,Math.min(leftMin+(carrier?.w||r.width)-2*pad-width,r.left+point.x-width/2)),top:Math.max(topMin,Math.min(topMin+(carrier?.h||r.height)-2*pad-44-height,r.top+point.y-height/2)),width,height,ellipse:true,layout};
}
function targetFrame(t){return t?.point?lensFrame(t.point,t.o?beingText(t.o):t.text):null}
function paintLensWords(ctx,target,snap,rect,ms){
  const f=targetFrame(target);if(!f||Math.abs(snap.hx*2-f.width)>=2||Math.abs(snap.hy*2-f.height)>=2)return false;
  const left=snap.x-snap.hx-rect.left,top=snap.y-snap.hy-rect.top;ctx.save();ctx.beginPath();ctx.ellipse(snap.x-rect.left,snap.y-rect.top,snap.hx,snap.hy,0,0,Math.PI*2);ctx.clip();ctx.font=f.layout.font;ctx.fillStyle=target.o?KIND[target.o.facts.k].ink:target.color;ctx.textBaseline='top';
  const lines=f.layout.pages[Math.floor(ms/8000)%f.layout.pages.length];for(const r of lines)typeInk(ctx,r.text,left+r.x,top+r.y);ctx.restore();return true;
}
function beingText(o){const f=o.facts;return `${KIND[f.k].name}. ${word(KIND_DE[f.k],KIND[f.k].does)}. ${f.events} ${word('Begegnungen','encounters')}, ${f.baits} ${word('Orte','places')}, ${f.days} ${word('Tage im bisherigen Verlauf','days in this record so far')}.`}
// Choose among the existing canonical rows; occupied shared surfaces constrain
// intrinsic width. The presentation address remains a recursive UI-grid address.
function hudPlacement(UI,state,carrier,occupied,height,minWidth){
  const variant=carrier.h>carrier.w?'portrait':'',base=UI.fieldInfo(state,'bottom',variant),left=carrier.x+base.bounds.x*carrier.w,gap=8;
  const addresses=[...new Set(UI.leafSet(state).map(a=>a.slice(0,base.depth)))];
  for(let row=base.minY;row>=0;row--){const top=carrier.y+row/Math.pow(2,base.depth)*carrier.h;let width=carrier.x+carrier.w-left-gap;
    for(const item of occupied){const r=item.rect||item;if(r.bottom<=top||r.top>=top+height||r.right<=left||r.left>=left+width)continue;width=Math.min(width,Math.max(0,r.left-left-gap))}
    if(width<minWidth)continue;
    const cells=addresses.filter(a=>{const c=UI.coord(a);return c.y===row&&c.x>=base.minX&&c.x<=base.maxX});
    if(cells.length===base.cells.length)return {cells,top,left,width,variant};
  }
  return null;
}
function fitHud(){
  const ui=INK.ui,UI=globalThis.SSSUIGrid,parent=INK.canvas?.parentNode;if(!ui?.state||!UI||!parent||ui.bounded)return;
  const bottom=parent.querySelector('.crawlerbait-hud-bottom'),rail=parent.querySelector('.crawlerbait-hud-rail');if(!bottom||!rail)return;
  if(!INK.layout)INK.layout={base:JSON.parse(JSON.stringify(ui.state.fields.bottom))};
  const state={...ui.state,fields:{...ui.state.fields,bottom:INK.layout.base}},height=Math.max(bottom.getBoundingClientRect().height,typePx(0)*2.5);
  const plan=hudPlacement(UI,state,ui.carrier,globalThis.SSSDisplaySafeArea?.snapshot?.()?.occupied||[],height,typePx(-1)*12);if(!plan)return;
  const field={...INK.layout.base};if(plan.variant)field.variants={...field.variants,[plan.variant]:plan.cells};else field.cells=plan.cells;
  ui.state.fields.bottom=field;ui.refresh();bottom.style.maxInlineSize=plan.width+'px';rail.style.maxBlockSize=Math.max(0,plan.top-rail.getBoundingClientRect().top-8)+'px';
}
let focusSplats=new Float32Array(0);
function focusTarget(targetId,frame){
  if(frame.fieldId!==id||!INK.canvas)return false;const target=INK.offers.get(targetId),snap=globalThis.SSSDisplayLens?.snapshot?.()?.lens;if(!target||!snap||snap.lock?.id!==targetId||(!target.o&&!INK.pretext))return false;
  if(target.o&&frame.gl){const old=SIM.sPos,n=SIM.ns;try{SIM.sPos=focusSplats;SIM.ns=0;opticalBody(target.o,SIM.materialAt??frame.ms,SIM.pxOf||((p,r)=>r*900));paintGoo({...frame,clip:[(snap.x-(snap.boundX||snap.hx)-frame.rect.left)/frame.rect.width,1-(snap.y+(snap.boundY||snap.hy)-frame.rect.top)/frame.rect.height,(snap.x+(snap.boundX||snap.hx)-frame.rect.left)/frame.rect.width,1-(snap.y-(snap.boundY||snap.hy)-frame.rect.top)/frame.rect.height]},false)}finally{focusSplats=SIM.sPos;SIM.sPos=old;SIM.ns=n}}
  const c=INK.focusCanvas||(INK.focusCanvas=document.createElement('canvas')),d=frame.dpr||1;if(c.width!==frame.width)c.width=frame.width;if(c.height!==frame.height)c.height=frame.height;const ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,c.width/d,c.height/d);
  paintLensWords(ctx,target,snap,INK.canvas.getBoundingClientRect(),frame.ms);
  return [c];
}
// In a regular tetrahedron the inward half at vertex i has barycentric weight
// i >= 1/2. A second subdivision adds another 1/4 at its own vertex.
// Read the body's actual world centre against the currently occupied cells.
let microWindow=null,materialFrame=null;
function occupiedMicro(root,focus){
  if(microWindow&&microWindow.root===root&&microWindow.focus===focus)return microWindow;
  let node=root;for(const digit of focus)node=node?.children?.[digit];
  const cells=[];
  for(const a of GENES)for(const b of GENES){
    if(!node?.children?.[a]?.children?.[b]?.count)continue;
    const floor=[0,0,0,0];floor[GI[a]]+=.5;floor[GI[b]]+=.25;
    cells.push({path:focus+a+b,floor});
  }
  return microWindow={root,focus,cells,center:colonyGeom(focus).cen,scale:2**-focus.length};
}
function movingMicro(o,window){
  if(!window.cells.length)return '';
  const tolerance=8*Number.EPSILON/window.scale;
  if(tolerance>=.25)return ''; // The carrier can no longer resolve two distinct cells.
  const rel=o.p.map((x,i)=>(x-window.center[i])/window.scale);
  if(rel.some(x=>Math.abs(x)>V0[0][0]+tolerance))return '';
  const bary=V0.map(v=>(1+3*(v[0]*rel[0]+v[1]*rel[1]+v[2]*rel[2]))/4);
  const matches=window.cells.filter(c=>c.floor.every((w,i)=>bary[i]>=w-tolerance));
  if(matches.length<2)return matches[0]?.path||'';
  const s=o.S,w=s.wps[o.reached];
  const resting=w&&pointOf(w.a).every((x,i)=>Math.abs(x-o.p[i])<=8*Number.EPSILON);
  if(resting){
    const owner=matches.find(c=>w.a.startsWith(c.path));
    if(owner)return owner.path;
  }
  // At a shared vertex an actual outgoing segment can belong to one cell.
  // A body displaced into the gap, or exactly along an ambiguous edge, stays itself.
  let segment=o.seg;
  if(o.dist>=s.cum[segment+1])segment++;
  const next=s.pts[segment+1];if(!next)return '';
  const delta=next.map((x,i)=>x-s.pts[segment][i]);
  const direction=V0.map(v=>v[0]*delta[0]+v[1]*delta[1]+v[2]*delta[2]);
  const forward=matches.filter(c=>c.floor.every((w,i)=>bary[i]>w+tolerance||direction[i]>=0));
  return forward.length===1?forward[0].path:'';
}
function materialContacts(focus,screen,d,canvas){
  const window=occupiedMicro(baitFold?.root,focus),groups=new Map(),addresses=new Map();
  let shared=false;
  for(const o of SIM.alive){
    if(!(o.inkEnd>o.inkFirst))continue;
    const [x,y,z]=o.p,old=o.microContact;
    if(!old||old.window!==window||old.x!==x||old.y!==y||old.z!==z||old.segment!==o.seg||old.reached!==o.reached){
      o.microContact={window,x,y,z,segment:o.seg,reached:o.reached,path:movingMicro(o,window)};
    }
    const path=o.microContact.path;if(!path)continue;
    addresses.set(o,path);
    if(!groups.has(path))groups.set(path,[]);
    if(groups.get(path).push(o)===2)shared=true;
  }
  return {focus,screen,d,canvas,groups,addresses,shared};
}
function fallbackKernelRadius(radius){return Math.max(.12,radius/2)}
function fieldContact({x,y,container}){
  const f=materialFrame;
  if(!f||!INK.canvas||MODE!=='reef'||f.focus!==container||!f.shared)return '';
  // Hit only the same circular kernels the current backend emitted. The
  // fallback and the GL material have different native support radii.
  const a=SIM.sPos,flat=f.canvas?.dataset.gooBackend==='canvas2d';
  let hit='';
  for(const o of SIM.alive){
    for(let i=o.inkFirst;i<o.inkEnd;i++){
      const j=i*7,P=[a[j],a[j+1],a[j+2]],q=f.screen(P);
      if(!q.front)continue;
      let radius=SIM.pxOf(P,a[j+3])/f.d;
      if(flat)radius=fallbackKernelRadius(radius);
      else if(LAYER?.fh)radius=Math.min(radius,Math.min(900,LAYER.maxPt)*f.canvas.height/(2*LAYER.fh*f.d));
      if((x-q.x)**2+(y-q.y)**2>=radius**2)continue;
      const path=f.addresses.get(o);
      if(!path||f.groups.get(path).length<2||hit&&hit!==path)return '';
      hit=path;break;
    }
  }
  return hit;
}
function updateInk(screen,ms,w,h,d,fieldCanvas){
  const within=p=>p?.front;
  const c=INK.canvas;if(!c)return;INK.ms=ms;if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  c.style.visibility=fieldCanvas?.dataset.composite==='1'?'hidden':'visible';
  const ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w/d,h/d);
  const seen=new Set(),L=globalThis.SSSDisplayLens,rect=c.getBoundingClientRect();
  if(ms-INK.reservedAt>120||!INK.reservedAt){
    fitHud();INK.reservedAt=ms;
    const bounds=selector=>[...(c.parentNode?.querySelectorAll(selector)||[])].map(n=>n.getBoundingClientRect())
      .filter(r=>r.width>1&&r.height>1).map(r=>({left:r.left-rect.left,right:r.right-rect.left,top:r.top-rect.top,bottom:r.bottom-rect.top}));
    INK.reserved=bounds('.crawlerbait-hud-top,.crawlerbait-modes,.crawlerbait-explanation,.crawlerbait-cam-bar,.crawlerbait-cam,.crawlerbait-inspector,.crawlerbait-transport');
  }
  const focus=globalThis.SSSInterlocutorFields?.get(id)?.container??SIM.container;
  materialFrame=MODE==='reef'?materialContacts(focus,screen,d,fieldCanvas):null;
  // Only the reef exposes individuals. The unseen sweep below retires old contacts once.
  if(MODE==='reef')for(const o of SIM.alive){
    const shared=materialFrame?.groups.get(materialFrame.addresses.get(o));
    if(shared?.length>1&&o!==CAM.o&&o.S.b.id!==SIM.lockedId)continue;
    const id='crawlerbait:being:'+o.S.b.id,old=INK.offers.get(id);let point=screen(o.p);
    if(o.fade<.15||(o.fine<.2&&o!==CAM.o&&o.S.b.id!==SIM.lockedId)||!point.front||point.x<0||point.y<0||point.x>rect.width||point.y>rect.height)point=null;
    if(!old&&!point)continue;
    seen.add(id);if(old){Object.assign(old,{o,point});continue}
    const target={o,point};INK.offers.set(id,target);L?.offer?.(id,{kind:'body',foreground:frame=>focusTarget(id,frame),point:()=>{const p=INK.offers.get(id)?.point,r=c.getBoundingClientRect();return p?{x:r.left+p.x,y:r.top+p.y,r:Math.max(7,typePx(-1))}:null},frame:()=>{const t=INK.offers.get(id);return INK.pretext?targetFrame(t):null}});
  }
  function offerWords(id,point,text,color){
    const old=INK.offers.get(id);if(!old&&!point)return;seen.add(id);
    if(old){Object.assign(old,{point,text,color});return}
    INK.offers.set(id,{point,text,color});L?.offer?.(id,{kind:'body',foreground:frame=>focusTarget(id,frame),point:()=>{const p=INK.offers.get(id)?.point;return p?{x:rect.left+p.x,y:rect.top+p.y,r:Math.max(9,typePx(-1))}:null},frame:()=>{const t=INK.offers.get(id);return INK.pretext?targetFrame(t):null}});
  }
  const lens=L?.snapshot?.()?.lens;
  if(lens&&materialFrame)for(const [path,members] of materialFrame.groups){
    if(members.length<2)continue;
    // The address is the identity. Its nearest actually printed member lends
    // the liquid a contact position; no constituent becomes the selection.
    let point=null,best=Infinity;
    for(const o of members){
      const p=screen(o.p);if(!p.front||p.x<0||p.y<0||p.x>rect.width||p.y>rect.height)continue;
      const distance=(p.x+rect.left-lens.x)**2+(p.y+rect.top-lens.y)**2;
      if(distance<best){point=p;best=distance}
    }
    offerWords('crawlerbait:address:'+path,point,path+' · '+members.length+' Beings','#ece5d3');
  }
  if(MODE==='beings')for(const k of GENES){const p=screen(colonyGeom(k).cen);offerWords('crawlerbait:type:'+k,within(p)?p:null,`${KIND[k].name}. ${word(KIND_DE[k],KIND[k].does)}. ${SIM.typeCounts?.[k]||0} ${word('Besucher an dieser Stelle des Verlaufs','visitors at this point in the record')}.`,KIND[k].ink)}
  for(const id of INK.offers.keys())if(!seen.has(id)){L?.withdraw?.(id);INK.offers.delete(id)}
  if(!INK.pretext)return;
  if(MODE==='beings')for(const k of GENES){const p=screen(colonyGeom(k).cen);if(p.front)paintWords(ctx,`${KIND[k].name} · ${SIM.typeCounts?.[k]||0}. ${word(KIND_DE[k],KIND[k].does)}.`,[{x:p.x-90,y:p.y+35,w:180},{x:p.x-90,y:p.y+55,w:180},{x:p.x-90,y:p.y+75,w:180}],KIND[k].ink,ms)}
  // Kind is behavior, not a reef corner. Its explanatory view owns these labels.
  // Selected place facts live in its single readable context, never as a wall of opaque IDs.
  const snap=L?.snapshot?.()?.lens,target=snap?.lock?INK.offers.get(snap.lock.id):null;
  if(INK.reader){const text=target?(target.o?beingText(target.o):target.text):'';if(INK.reader.textContent!==text)INK.reader.textContent=text}
  if(target&&paintLensWords(ctx,target,snap,rect,ms))c.dataset.lensBeing=target.o?.S.b.id||snap.lock.id;
  else if(c.dataset.lensBeing!==undefined)delete c.dataset.lensBeing;
  c.dataset.replayBaits=String(baitFold?.root.count||0);
}
function drawFallback(ctx,screen,renderDpr){
  if(!ctx)return;ctx.save();
  const a=SIM.sPos,view=ctx.canvas?.getBoundingClientRect?.(),colors=[KIND.w.ink,KIND.x.ink,KIND.y.ink,KIND.z.ink];
  for(let i=0;i<(SIM.beingSplats||0);i++){
    const j=i*7,point=[a[j],a[j+1],a[j+2]],p=screen(point);if(!p.front)continue;
    const radius=fallbackKernelRadius(SIM.pxOf(point,a[j+3])/renderDpr);
    if(!Number.isFinite(radius)||view&&(p.x+radius<0||p.y+radius<0||p.x-radius>view.width||p.y-radius>view.height))continue;
    const band=((Math.round(a[j+5]/(Math.PI*.5))%4)+4)%4;
    ctx.fillStyle=colors[band];ctx.globalAlpha=Math.min(.87,a[j+4]*.64);
    ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

/* ============ site-owned DOM: panel, legend, pace, clock, story ============ */
function el(tag,cls,text){
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text!==undefined)n.textContent=text;
  return n;
}
function upperIndex(length,at,t){
  let lo=0,hi=length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(at(mid)<=t)lo=mid+1;else hi=mid}
  return lo;
}
// The publication orders places by birth time. In each raw address its digit
// sequence stably partitions that order among four constituents. A rank query
// therefore answers membership at ANY clock without replaying intervening births.
function indexedGrowth(source,work){
  const packed=source.places,routes=new Map(),routeIds=new Map(packed.map((p,i)=>[p[0],i]));
  const partitions=new Map(),firstOrdinals=new Map([['',0]]),firstAddresses=new Map();
  const birth=i=>packed[i][3]>0?-Infinity:(Date.parse(packed[i][2])||Infinity);
  const index=t=>upperIndex(packed.length,birth,t);
  function route(i){
    if(!routes.has(i)){
      const [path,address,first_seen,legacy_404_observations]=packed[i];
      const href=Object.hasOwn(source.receipts,i)?source.receipts[i]:'/crawlerbait/bait'+path+'/';
      routes.set(i,{path,address,first_seen,legacy_404_observations,href});work.routes++;
    }
    return routes.get(i);
  }
  function partition(path){
    if(!partitions.has(path)){
      const groups={w:[],x:[],z:[],y:[]},digits=source.branches[path];
      for(let i=0;i<digits.length;i++)groups[digits[i]].push(i);
      partitions.set(path,groups);work.branches++;
    }
    return partitions.get(path);
  }
  function childCount(path,gene,n){
    const members=partition(path)[gene];
    return upperIndex(members.length,i=>members[i],n-1);
  }
  function ordinal(path,k){
    for(let i=path.length-1;i>=0;i--)k=partition(path.slice(0,i))[path[i]][k];
    return k;
  }
  function first(path){
    if(!firstOrdinals.has(path))firstOrdinals.set(path,ordinal(path,0));
    return firstOrdinals.get(path);
  }
  function firstAddress(path){
    if(firstAddresses.has(path))return firstAddresses.get(path);
    const id=routeIds.get(path);if(id===undefined)return null;
    const raw=packed[id][1],t=birth(id);let p='';
    for(const digit of raw){
      p+=digit;
      if(birth(first(p))<t)continue;
      // Original buildGrowth uses native localeCompare for simultaneous births.
      // Only a prior place sharing this prefix can push this entrant deeper.
      const parent=p.slice(0,-1),n=partition(parent)[digit].length;
      let earlier=false;
      for(let k=0;k<n;k++){
        const peer=ordinal(p,k);if(birth(peer)!==t)break;
        const order=packed[peer][0].localeCompare(path);if(order<0||(!order&&peer<id)){earlier=true;break}
      }
      if(!earlier)break;
    }
    firstAddresses.set(path,p);return p;
  }
  // The address is the first singleton prefix. Its parent must already
  // have two members, and its own second member must not yet have arrived.
  // Record this exact interval in birth-index space for both directions.
  // Keep only one interval per queried route, scoped to this source.
  const addressCache=new Map();
  let cachedTime=null,cachedEnd=0;
  function address(path,t){
    const id=routeIds.get(path);if(id===undefined)return null;
    if(t!==cachedTime){cachedEnd=index(t);cachedTime=t}
    if(id>=cachedEnd)return null;
    const hit=addressCache.get(id);
    if(hit&&hit.after<cachedEnd&&cachedEnd<=hit.through)return hit.prefix;
    let p='',n=cachedEnd;
    for(const g of packed[id][1]){n=childCount(p,g,n);p+=g;if(n===1)break}
    const after=p.length>1?ordinal(p.slice(0,-1),1):-1;
    const through=ordinal(p,1)??Infinity;
    addressCache.set(id,{prefix:p,after,through});
    return p;
  }
  function foldRoot(tissue,end){
    function node(path,count){
      if(!count)return tissue.empty;
      return tissue.deferred(()=>{
        work.nodes++;
        if(path&&count===1)return {count,value:route(first(path)),children:null};
        const children={};for(const g of GENES)children[g]=node(path+g,childCount(path,g,count));
        return {count,value:null,children};
      });
    }
    return node('',end);
  }
  return {index,address,firstAddress,foldRoot,route,indexOfPath:path=>routeIds.get(path),routeForPath:path=>routeIds.has(path)?route(routeIds.get(path)):null};
}
function indexedField(source){
  const work={routes:0,branches:0,nodes:0,profiles:0,sessions:0,visitPaths:0,visitRows:0};
  const growth=indexedGrowth(source,work),people=source.beings,clock=source.elapsedMs,places=source.placeByEvent;
  const time=slot=>source.origin+clock[slot],second=slot=>Math.round(clock[slot]/1000);
  const creature=slot=>upperIndex(people.length,i=>people[i][5],slot);
  const rooms=roomHistory(clock.length,time,slot=>source.places[places[slot]][1],slot=>{
    const [id,,genome]=people[creature(slot)];
    return genome||id;
  },path=>source.visits[growth.indexOfPath(path)]||[]);
  const visitsByPath=new Map();
  const visits={at(path,t){
    const ri=growth.indexOfPath(path);
    if(ri===undefined)return {count:0,beings:0,roots:[]};
    if(!visitsByPath.has(path)){
      const rows=source.visits[ri],members=new Map();work.visitPaths++;work.visitRows+=rows.length;
      const events=rows.map(slot=>{const [id,,genome]=people[creature(slot)];members.set(id,{id,genome});return {path,crawler:id,t:time(slot)}});
      visitsByPath.set(path,buildVisits({indexedTimes:true,encounters:events,crawlers:[...members.values()]}));
    }
    return visitsByPath.get(path).at(path,t);
  }};
  const defs=source.sessions,profiles=new Map(),walks=new Map();
  const totals={w:0,x:0,z:0,y:0};
  for(const [,kind] of people)totals[KIND[kind]?kind:'x']++;
  function profile(bi){
    if(profiles.has(bi))return profiles.get(bi);
    const [id,kind,genome,events,start,end,feed,probe]=people[bi],days=new Set(),baits=new Set(),history=[];
    for(let slot=start;slot<end;slot++){
      const t=time(slot);days.add(Math.floor(t/86400000));baits.add(places[slot]);
      const k=feed!==null&&slot>=feed?'w':probe!==null&&slot>=probe?'y':days.size>1?'z':'x';
      history.push({t,facts:{events:slot-start+1,days:days.size,baits:baits.size,k}});
    }
    const b={id,k:KIND[kind]?kind:'x',events:events||end-start,days:days.size,baits:baits.size,history};
    const result={b,g:bytesOf(String(genome||id).padEnd(64,'0'))};
    profiles.set(bi,result);work.profiles++;return result;
  }
  function session(i){
    if(walks.has(i))return walks.get(i);
    const [bi,start,end]=defs[i],{b,g}=profile(bi),wps=[];
    for(let slot=start;slot<end;slot++){
      const [path,a]=source.places[places[slot]],w=wps.at(-1);
      if(w&&w.a===a)w.n++;else wps.push({path,a,t:second(slot),n:1});
    }
    const s={b,g,wps,t0:second(start),tLast:second(end-1),size:.02*(1+Math.log10(Math.max(1,b.events))*.3)};
    walks.set(i,s);work.sessions++;return s;
  }
  const cap=2**Math.ceil(Math.log2(Math.max(1,defs.length))),last=new Float64Array(2*cap);
  for(let i=0;i<defs.length;i++)last[cap+i]=second(defs[i][2]-1);
  for(let i=cap-1;i>0;i--)last[i]=Math.max(last[2*i],last[2*i+1]);
  const start=i=>second(defs[i][1]);
  function candidates(t,end){
    const indexes=[];
    function visit(node,lo,hi){
      // v >= L / (1.5 * DAY) by prepareWalk, including stationary sessions.
      if(lo>=end||last[node]+1.5*DAY+LINGER+DISS<t)return;
      if(hi-lo===1){indexes.push(lo);return}
      const mid=(lo+hi)/2;visit(node*2,lo,mid);visit(node*2+1,mid,hi);
    }
    visit(1,0,cap);return indexes;
  }
  const duration=(Date.parse(source.raw_capture_end||source.updated_at)||source.origin)-source.origin;
  const life=defs.length?{t0:source.origin,seconds:Math.max(1,Math.round(duration/1000)),key:source.updated_at||'',totals,growth,
    length:defs.length,session,start,candidates,admitted:t=>upperIndex(defs.length,start,t+LEAD)}:null;
  return {visits,rooms,growth,life,work};
}

const decodedReplays=new WeakMap(),preparedFields=new WeakMap();
function* decodeReplay(source){
  const cached=decodedReplays.get(source);if(cached)return cached;
  if(source.format==='crawlerbait-legacy-display-v1'){
    const encounters=[];
    for(const [i,[t,bi,ri,bait_address,act]] of source.records.entries()){
      if(i%256===0)yield;
      encounters.push({t,crawler:typeof bi==='number'?source.crawlers[bi].id:bi,
        path:typeof ri==='number'?source.routes[ri].path:ri,bait_address,act});
    }
    const native={...source,encounters};decodedReplays.set(source,native);return native;
  }
  if(source.format!=='crawlerbait-replay-v1')return source;
  const routes=[],crawlers=[],encounters=[],columns=source.events,words=source.symbols;
  for(const [i,[path,address,first_seen,legacy_404_observations]] of source.places.entries()){
    if(i%256===0)yield;
    const href=Object.hasOwn(source.receipts,i)?source.receipts[i]:'/crawlerbait/bait'+path+'/';
    routes.push({path,address,first_seen,legacy_404_observations,href});
  }
  for(const [i,[id,kind,genome,events]] of source.beings.entries()){
    if(i%256===0)yield;
    crawlers.push({id,kind,genome,events});
  }
  let second=0;
  for(let i=0;i<columns.time.length;i++){
    if(i%256===0)yield;
    const pi=columns.place[i],bi=columns.being[i],place=typeof pi==='number'?routes[pi]:null;
    let t=columns.time[i];
    if(typeof t==='number'){second+=t;t=new Date(second*1000).toISOString().replace('.000Z','Z')}
    encounters.push({t,path:place?place.path:pi,crawler:typeof bi==='number'?crawlers[bi].id:bi,
      bait_address:Object.hasOwn(source.addresses,i)?source.addresses[i]:place.address,
      method:words[columns.method[i]],status:columns.status[i],source_file:words[columns.file[i]],source_index:columns.index[i]});
  }
  const native={source:source.source,summary:source.summary,updated_at:source.updated_at,
    raw_capture_start:source.raw_capture_start,raw_capture_end:source.raw_capture_end,routes,crawlers,encounters};
  decodedReplays.set(source,native);
  return native;
}
function replayProjection(source){return decodedReplays.get(source)||finish(decodeReplay(source))}
async function prepareFieldProjection(source,{yieldControl=()=>new Promise(r=>setTimeout(r,0)),onProgress=()=>{}}={}){
 const prior=preparedFields.get(source);if(prior)return prior;
 const run=(async()=>{
  if(source.format==='crawlerbait-index-v2'){
    const reef=evidenceBase&&source.reefFirst!=null&&typeof DecompressionStream==='function'
      ?publishedReef(source,evidenceBase):null;
    const acquisition=reef?.acquire();
    await yieldControl();
    const ready=indexedField(source);
    onProgress(.5);
    await acquisition;
    onProgress(1);
    return {...ready,reef};
  }
  async function drain(iterator){let start=performance.now(),step;do{step=iterator.next();if(!step.done&&performance.now()-start>=4){await yieldControl();start=performance.now()}}while(!step.done);return step.value}
  const projection=await drain(decodeReplay(source));
  const visits=await drain(buildVisitsSteps(projection));onProgress(1/3);await yieldControl();
  const growth=await drain(buildGrowthSteps(projection.routes||[]));onProgress(2/3);await yieldControl();
  const life=await drain(buildLifeSteps(projection,growth));onProgress(1);
  return {visits,growth,life};
 })();preparedFields.set(source,run);
 try{const ready=await run;preparedFields.set(source,ready);preparedFields.set(replayProjection(source),ready);return ready}catch(error){preparedFields.delete(source);throw error}
}
function reefForProjection(source){
  if(source.format==='crawlerbait-index-v2'){
    const people=source.beings,clock=source.elapsedMs;
    const being=slot=>upperIndex(people.length,i=>people[i][5],slot);
    let ordinals;
    return createReefIndex({
      routes:()=>source.places.map(([path,address,first_seen,legacy_404_observations])=>({path,address,first_seen,legacy_404_observations})),
      size:clock.length,time:slot=>source.origin+clock[slot],place:slot=>source.places[source.placeByEvent[slot]]?.[0],
      being,genome:slot=>{const b=people[being(slot)];return b[2]||b[0]},
      order:slot=>{
        if(!ordinals){
          ordinals=new Uint32Array(clock.length);
          for(const rows of source.visits)for(let i=0;i<rows.length;i++)ordinals[rows[i]]=i;
        }
        return ordinals[slot];
      },
    });
  }
  const events=source.encounters||[],seeds=new Map((source.crawlers||[]).map(b=>[b.id,b.genome||b.id]));
  return createReefIndex({
    routes:source.routes||[],size:events.length,time:i=>Date.parse(events[i].t),
    place:i=>events[i].path,being:i=>events[i].crawler,genome:i=>seeds.get(events[i].crawler)||events[i].crawler,order:i=>i,
  });
}
function reefRead(data,table,stride,t){
  if(!table)return null;
  const [offset,length]=table,sample=i=>offset+i*stride;
  const cut=upperIndex(length,i=>data[sample(i)],t);
  return cut?data.subarray(sample(cut-1),sample(cut)):null;
}
async function decodeReef(bytes,signal){
  const coded=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0));
  const stream=new Blob([coded]).stream().pipeThrough(new DecompressionStream('gzip'));
  const body=await new Response(stream).arrayBuffer();
  if(signal?.aborted)return;
  const length=new DataView(body).getUint32(0,true);
  const {origin,tick,size,paths,flowers,shards,cuts}=JSON.parse(new TextDecoder().decode(new Uint8Array(body,4,length)));
  const streamBytes=new Uint8Array(body,4+length),data=new Float64Array(size);
  let read=0,write=0;
  function number(){
    let value=0,base=1;
    for(;read<streamBytes.length;){
      const byte=streamBytes[read++];
      value+=(byte%128)*base;
      if(byte<128)return value%2?-(value+1)/2:value/2;
      base*=128;
    }
    throw new Error('incomplete Reef load record');
  }
  function table(rows,fields){
    const offset=write,previous=fields.map(()=>0);
    for(let i=0;i<rows;i++){
      for(const [j,field] of fields.entries()){
        previous[j]+=number();
        data[write++]=field(previous[j]);
      }
    }
    return [offset,rows];
  }
  const time=n=>origin+n*tick, mass=n=>n?Math.exp((n-1)/1024):0, scalar=n=>n/8192, id=n=>n;
  for(const path of Object.keys(paths))paths[path]=table(paths[path],[time,mass,scalar,scalar,scalar,id]);
  for(const plant of Object.values(flowers))plant[0]=table(plant[0],[time,mass,scalar,id,scalar,scalar,scalar,scalar,id]);
  const clock=cuts?table(cuts,[time]):null;
  if(write!==size||read!==streamBytes.length)throw new Error('inconsistent Reef load record');
  return {paths,flowers,shards,clock,data};
}
function publishedReef(source,base){
  const known=new Map();
  let controller=new AbortController(),acquisition=null,fallback=null,version=0,clock=-Infinity;
  function fetchShard(key){
    if(known.has(key))return Promise.resolve(known.get(key));
    const signal=controller.signal;
    return fetch(new URL('reef-'+key+'.json',base),{signal}).then(response=>{
      if(signal.aborted)return;
      if(!response.ok)throw new Error('Reef load index unavailable');
      return response.json();
    }).then(packet=>{
      if(signal.aborted)return;
      if(packet.version!==2||packet.generation!==source.updated_at||packet.key!==key)throw new Error('Reef load index generation mismatch');
      return decodeReef(packet.bytes,signal);
    }).then(part=>{
      if(!signal.aborted){known.set(key,part);version++}
      return part;
    });
  }
  function acquire(){
    if(acquisition||fallback)return acquisition;
    const signal=controller.signal;
    acquisition=fetchShard('root').then(root=>{
      if(!signal.aborted)return Promise.all(root.shards.map(fetchShard));
    }).catch(()=>{
      if(signal.aborted)return;
      // Retain the root clock. No sibling may publish into this generation after fallback.
      controller.abort();
      fallback=reefForProjection(source);fallback.request(clock);version++;
    });
    return acquisition;
  }
  const ready=t=>t<source.reefFirst||Boolean(fallback?fallback.ready(t):known.get('root')?.shards.every(key=>known.has(key)));
  return {
    acquire,
    request(t){
      clock=t;
      if(fallback)fallback.request(t);
      else if(!ready(t))acquire();
    },
    stop(){
      controller.abort();
      controller=new AbortController();
      acquisition=null;
      fallback?.stop();
    },
    ready,sample:t=>t,
    cut(t){
      const root=known.get('root');
      const time=reefRead(root?.data,root?.clock,1,t)?.[0];
      return version+'|'+(fallback?.ready(t)?fallback.cut(t):time??0);
    },
    packet(path,t){
      if(t<source.reefFirst)return null;
      if(fallback)return fallback.ready(t)?fallback.packet(path,t):null;
      const key=reefShard(path),part=known.get(key);
      if(part)return reefPacket(reefRead(part.data,part.paths[path],6,t));
      return null;
    },
    stamp(path,t){
      if(fallback)return fallback.stamp(path,t);
      const part=known.get(reefShard(path));
      return part?reefRead(part.data,part.paths[path],6,t)?.[0]:undefined;
    },
    flower(leaf,t,slot){
      if(fallback)return fallback.ready(t)?fallback.flower(leaf,t,slot):null;
      const key=reefShard(source.places[leaf-1][1]),part=known.get(key);
      if(part){
        const flower=part.flowers[leaf];
        const row=reefRead(part.data,flower?.[0],9,t);
        return row?rootedFlower(flower[1],flower[2],row,slot):null;
      }
      return null;
    }
  };
}
function installProjection(projection){
  REEF?.stop();
  let ready=preparedFields.get(projection);
  REEF=ready?.reef||(evidenceBase&&projection.reefFirst!=null&&typeof DecompressionStream==='function'
    ?publishedReef(projection,evidenceBase):reefForProjection(projection));
  if(REEF.acquire&&!ready?.reef)REEF.acquire();
  reefScene=reefBendCut=null;reefBend=NO_REEF_BEND;
  lastProjection=projection;SIM.advancedAt=null;SIM.lastMs=0;fieldRevision=-1;fieldCache=null;
  if(!ready&&projection.format==='crawlerbait-index-v2'){ready=indexedField(projection);preparedFields.set(projection,ready)}
  VISITS=ready?.visits||buildVisits(projection);
  ROOMS=ready?.rooms||nativeRoomHistory(projection);
  growth=ready?.growth||buildGrowth(projection.routes||[]);baitFold=createBaitFold(growth);
  SIM.life=ready?.life||null;
}
function fieldProjection(projection={}){
  projection=replayProjection(projection);
  installProjection(projection);
  if(SIM.life)resetTo(0);
  const start=Date.parse(projection.raw_capture_start)||Date.parse(projection.updated_at)||Infinity;
  baitFold.seek(start);
  return baitFold.view('');
}
function visibleCell(path,project,viewport){
  const points=cellIn(V0,path).map(project);if(points.every(p=>p.front===false))return false;
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  if(right<0||left>viewport.width||bottom<0||top>viewport.height)return false;
  return Math.max(right-left,bottom-top)>typePx(0)*8;
}
function temporalField({container='',project=null,viewport=null}={}){
  if(!lastProjection)return null;
  if(!SIM.life){SIM.life=buildLife(lastProjection,growth);if(!SIM.life)return null;resetTo(0);fieldRevision=-1}
  const t=SIM.life.t0+SIM.simT*1000,i=growth.index(t);
  if(MODE==='beings')return {root:{noun:'Beings',children:Object.fromEntries(GENES.map(k=>[k,{noun:KIND[k].name,children:{}}]))},points:[],revision:'being-types'};
  updateReefBend(t);
  container=currentReefWitness(container,t).container;
  const projected=typeof project==='function'&&viewport?.width>0&&viewport?.height>0,language=globalThis.SSSWorldView?.language||'en';
  if(projected||fieldRevision!==i||fieldCache?.container!==container||fieldCache?.language!==language||fieldCache?.bend!==reefBend){
    const neighbourhood=container.slice(0,-1);
    baitFold.seek(t);const candidate=baitFold.view(container,{context:true,refine:projected?({path})=>
      path.length>=container.length&&path.startsWith(neighbourhood)&&visibleCell(path,project,viewport):null});
    const frontier=candidate.points.map(p=>p.path+':'+(p.count||1)).join('|');
    if(fieldRevision!==i||fieldCache?.container!==container||fieldCache?.frontier!==frontier||fieldCache?.language!==language||fieldCache?.bend!==reefBend){
      fieldRevision=i;fieldCache={...candidate,frontier,language,bend:reefBend,revision:Object.freeze({index:i,container,frontier,language,bend:reefBend})};
      if(selectedAddress){const a=growth.address(selectedAddress,t),selected=a?baitFold.routeAt(a):null;if(!selected)selectedAddress='';renderInspector(selected)}
    }
  }
  return fieldCache;
}
function metric(label,value){
  const n=el('span','crawlerbait-metric');
  n.append(el('b','',String(value)),el('small','',label));
  return n;
}
function prettyTime(value){
  if(!value)return '—';
  return String(value).replace('T',' ').replace('Z',' UTC');
}
let MODE='reef';
const HUD={legend:null,clock:null,pace:null,paceLabel:null,alive:null,cam:null,camBtn:null};
/* CRAWLERCAM — follows one being with Display's continuous focus: the camera eases after the body (a spring, never
 * Descent steps), attached to its actual position; the walk, pools and selection remain Display's. */
const CAM={on:false,o:null,target:null,moved:0,origin:null};
function camRide(next){const old=CAM.o;if(old&&next?.S.b.id!==old.S.b.id&&lockedBeing()===old.S.b.id)globalThis.SSSDisplayLens?.departFrom?.(CAM.origin||null);CAM.o=next;CAM.target=null}
function advance(ms){
  if(!SIM.life&&lastProjection){SIM.life=buildLife(lastProjection,growth);if(SIM.life)resetTo(0)}
  if(!SIM.life||SIM.advancedAt===ms)return;
  const dt=SIM.lastMs?Math.min(.05,(ms-SIM.lastMs)/1000):0;SIM.lastMs=ms;SIM.advancedAt=ms;
  const begin=performance.now();step(dt,ms,SIM.pxOf||((P,r)=>r*900));SIM.perf.upd+=((performance.now()-begin)-SIM.perf.upd)*.05;SIM.perf.splats=SIM.ns;camFollow(ms);
}
function camFocus({ms}={}){
  if(Number.isFinite(ms))advance(ms);
  if(MODE==='beings')return {center:[0,0,0],scale:1};
  const o=followedCrawler();
  if(!o)return null;
  const witness=currentReefWitness('',SIM.life.t0+SIM.simT*1000),frame=beingFrame(o);
  return {id:'crawlerbait:being:'+o.S.b.id,attached:true,center:[...witness.position],scale:frame.scale,stiffness:3.4};
}
/* who is worth riding with: beings whose next recorded encounter comes soonest; a being that has nothing left, or
 * nothing within a dozen real seconds at the current pace, has gone quiet and hands the cam to the next */
const CAM_QUIET=12;
function nextIn(o){const w=o.S.wps[o.reached+1];if(!w||o.done!=null)return Infinity;const moving=o.dist<o.S.wd[o.reached+1]-1e-9&&o.S.wd[o.reached+1]<=o.S.wd[allowed(o.S,SIM.simT,o)]+1e-9;return moving?0:Math.max(0,w.t-SIM.simT)/Math.pow(10,SIM.paceCur)}
function camCandidates(){return [...SIM.alive].filter(o=>o.fade>.3&&nextIn(o)<Infinity).sort((a,b)=>nextIn(a)-nextIn(b)||(a.S.b.id<b.S.b.id?-1:1))}
function camPick(dir=1){const l=camCandidates();if(!l.length)return CAM.o&&SIM.alive.has(CAM.o)?CAM.o:null;
  const active=l.filter(o=>nextIn(o)<=CAM_QUIET),pool=active.length>1?active:l;
  const i=CAM.o?pool.indexOf(CAM.o):-1;return i<0?pool[dir>0?0:pool.length-1]:pool[(i+dir+pool.length)%pool.length]}
// riding with a being means travelling at its pace: engaging the cam slows time to about ×60 (the slider still rules)
const CAM_PACE=1.8;
function camEngage(){if(!CAM.on){CAM.on=true;if(SIM.paceLog>CAM_PACE){SIM.paceLog=CAM_PACE;if(HUD.pace)HUD.pace.value=String(CAM_PACE)}}}
function camSet(on){if(on)camEngage();else CAM.on=false;CAM.target=null;if(on&&(!CAM.o||!SIM.alive.has(CAM.o)))camRide(camPick(1));if(!on)CAM.o=null;camCard()}
function camFollow(ms){
  if(!CAM.on)return;
  if(!SIM.playing&&CAM.o&&SIM.alive.has(CAM.o))return;
  if(!CAM.o||!SIM.alive.has(CAM.o)||CAM.o.done!=null||(nextIn(CAM.o)>CAM_QUIET&&ms-CAM.moved>3000)){
    const q=camCandidates().find(o=>o!==CAM.o&&nextIn(o)<=CAM_QUIET);
    if(q||!CAM.o||!SIM.alive.has(CAM.o)){camRide(q||camPick(1));CAM.moved=ms;camCard()}}
  const o=CAM.o;if(!o)return;
  const a=o.S.wps[Math.min(o.reached+1,o.S.wps.length-1)].a;
  if(a!==CAM.target){CAM.target=a;camCard()}
}
function camCard(){
  if(!HUD.cam)return;HUD.cam.replaceChildren();
  if(HUD.camBtn)HUD.camBtn.textContent=CAM.on?word('Verfolgen beenden','Stop following'):'Crawlercam';
  const o=CAM.o;if(!CAM.on||!o){HUD.cam.hidden=true;return}
  HUD.cam.hidden=false;const K=KIND[o.facts.k],c=crawlerById.get(o.S.b.id)||{},w=o.S.wps[Math.min(o.reached+1,o.S.wps.length-1)];
  const bait=baitFold?.routeAt(w.a);
  const h=el('b','crawlerbait-cam-kind',`${K.name} · ${K.gene}`);h.style.setProperty('--kind',K.ink);
  const nx=nextIn(o);
  HUD.cam.append(h,el('span','crawlerbait-cam-row',`${word('Unterwegs zu','Heading for')} ${bait?placeName(bait.path):word('einem Ort','a place')}`),
    el('span','crawlerbait-cam-row crawlerbait-cam-next',!SIM.playing?word('Pause','paused'):nx===0?word('bewegt sich','walking now'):nx===Infinity?word('Verlauf endet hier','record ends here'):`${word('Nächste Begegnung in','Next encounter in')} ${nx<90?Math.round(nx)+' s':Math.round(nx/60)+' min'}`),
    el('span','crawlerbait-cam-row',`${o.facts.events} ${word('Begegnungen','encounters')} · ${o.facts.baits} ${word('Orte','places')} · ${o.facts.days} ${word('Tage','days')}`),
    el('span','crawlerbait-cam-dna',`${word('Besucher','Visitor')} ${o.S.b.id.slice(0,4).toUpperCase()}`));
}
function paceText(x){const s=Math.pow(10,x);return s<1.5?word('Echtzeit','real time'):s<60?'×'+s.toFixed(0):s<3600?(s/60).toFixed(s<600?1:0)+' min/s':s<DAY?(s/3600).toFixed(s<36000?1:0)+' h/s':(s/DAY).toFixed(1)+' d/s'}
let hudTick=0,clockMinute=null,clockLabel='';
function hudText(node,text){if(node.textContent!==text)node.textContent=text}
function tickHud(){
  const now=performance.now();if(now-hudTick<200)return;hudTick=now;
  const L=SIM.life;if(!L||!HUD.legend)return;if(selectedAddress){updatePlaceSummary(selectedAddress);updateEvidence()}
  for(const row of HUD.legend.children){const k=row.dataset.kind;hudText(row.querySelector('span'),`${SIM.counts[k]||0} / ${L.totals[k]||0}`)}
  if(HUD.clock){
    const ms=L.t0+SIM.simT*1000,minute=Math.floor(Math.trunc(ms)/60000);
    if(clockMinute!==minute){clockLabel=new Date(ms).toISOString().slice(0,16).replace('T',' ')+' UTC';clockMinute=minute}
    hudText(HUD.clock,clockLabel);
  }
  if(HUD.paceLabel)hudText(HUD.paceLabel,paceText(SIM.paceCur));
  if(HUD.alive)hudText(HUD.alive,`${SIM.alive.size} ${word('unterwegs','alive')}`);
  if(HUD.scrub&&document.activeElement!==HUD.scrub){
    const value=String(Math.round(SIM.simT/L.seconds*1000));
    if(HUD.scrub.value!==value)HUD.scrub.value=value;
  }
  if(CAM.on&&now-(CAM.cardAt||0)>1000){CAM.cardAt=now;camCard()}
}
/* the HUD gives each kind of information its own fixed place at the edges of the reef — no floating boxes */
function lifeParts(projection){
  HUD.legend=el('div','crawlerbait-legend');
  for(const k of ['w','x','y','z']){const row=el('div','crawlerbait-kind');row.dataset.kind=k;row.style.setProperty('--kind',KIND[k].ink);
    row.title=`${KIND[k].gene} · ${KIND[k].does}`;row.append(el('b','',KIND[k].name),el('span','',''),el('em','',KIND[k].does));HUD.legend.append(row)}
  const legendBox=el('section','crawlerbait-hud-block');
  const head=el('div','crawlerbait-hud-label');head.append(el('span','',word('Besucher im Riff','Visitors in the reef')));HUD.alive=el('span','','');head.append(HUD.alive);
  legendBox.append(head,HUD.legend);
  const camBox=el('section','crawlerbait-hud-block');
  const cam=el('div','crawlerbait-cam-bar');
  HUD.camBtn=el('button','crawlerbait-play','crawlercam');HUD.camBtn.type='button';HUD.camBtn.addEventListener('click',()=>camSet(!CAM.on));
  const prev=el('button','crawlerbait-play','‹');prev.type='button';prev.setAttribute('aria-label',word('Vorheriges Being','previous being'));prev.addEventListener('click',()=>{camEngage();camRide(camPick(-1));CAM.moved=performance.now();camCard()});
  const next=el('button','crawlerbait-play','›');next.type='button';next.setAttribute('aria-label',word('Nächstes Being','next being'));next.addEventListener('click',()=>{camEngage();camRide(camPick(1));CAM.moved=performance.now();camCard()});
  cam.append(HUD.camBtn,prev,next);HUD.cam=el('div','crawlerbait-cam');HUD.cam.hidden=true;camBox.append(cam,HUD.cam);
  const bar=el('div','crawlerbait-transport');
  const play=el('button','crawlerbait-play',SIM.playing?word('Pause','pause'):word('Weiter','play'));play.type='button';
  play.addEventListener('click',()=>{SIM.playing=!SIM.playing;play.textContent=SIM.playing?word('Pause','pause'):word('Weiter','play')});
  HUD.pace=el('input','crawlerbait-pace');Object.assign(HUD.pace,{type:'range',min:'0',max:'5.54',step:'0.005',value:String(SIM.paceLog)});HUD.pace.setAttribute('aria-label',word('Tempo','pace'));
  HUD.pace.addEventListener('input',()=>{SIM.paceLog=+HUD.pace.value});
  HUD.paceLabel=el('span','crawlerbait-pace-label','');
  HUD.scrub=el('input','crawlerbait-scrub');Object.assign(HUD.scrub,{type:'range',min:'0',max:'1000',value:'0'});HUD.scrub.setAttribute('aria-label',word('Zeit','time'));
  HUD.scrub.addEventListener('input',()=>{if(SIM.life)resetTo(+HUD.scrub.value/1000*SIM.life.seconds)});
  HUD.clock=el('span','crawlerbait-clock','');
  bar.append(play,el('span','crawlerbait-dim',word('Tempo','pace')),HUD.pace,HUD.paceLabel,HUD.scrub,HUD.clock);
  camCard();
  return {legendBox,camBox,bar};
}
function updatePlaceSummary(path){const n=inspectorHost?.querySelector('.crawlerbait-place-summary');if(!n)return;const t=SIM.life?SIM.life.t0+SIM.simT*1000:Date.parse(lastProjection?.raw_capture_start),v=placeVisits(path,t);hudText(n,`${v.count} ${word('Begegnungen','encounters')} · ${v.beings} ${word('Besucher','visitors')}`)}
function updateEvidence(){
  const view=evidenceView;if(!view?.details.open||!view.rows)return;
  const now=SIM.life?SIM.life.t0+SIM.simT*1000:Date.parse(lastProjection?.raw_capture_start);
  let lo=0,hi=view.rows.length;
  while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(view.rows[mid].time<=now)lo=mid+1;else hi=mid}
  if(lo===view.shown)return;view.shown=lo;
  if(!lo){view.line.textContent=word('Bis hierhin ist keine Anfrage an diesen Ort belegt.','No request to this place is recorded by this time.');return}
  const [stamp,method,status,file,index]=view.rows[lo-1].row;
  const capture=view.files[file];
  const record=[stamp,method,status,capture,capture&&index!=null?word('Quellindex ','Source index ')+index:''].filter(v=>v!=null&&v!=='').join(' · ');
  view.line.textContent=word('Letzte belegte Anfrage · ','Latest recorded request · ')+record;
}
async function fetchEvidence(focus,generation,controller,retry){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(focus));
  const key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  const response=await fetch(new URL(key+'.json',evidenceBase),{signal:controller.signal,cache:retry?'reload':'default'});
  if(!response.ok)throw new Error('Bait evidence unavailable');
  const packet=await response.json();
  if(packet.version!==1||packet.generation!==generation||packet.focus!==focus||!Array.isArray(packet.files))throw new Error('Bait evidence generation mismatch');
  return packet;
}
async function openEvidence(view,retry=false){
  if(view!==evidenceView||!view.details.open)return;
  if(view.rows){updateEvidence();return}
  view.retry.hidden=true;view.line.textContent=word('Beleg wird geladen …','Loading evidence …');
  const {focus,generation}=view;
  if(!evidenceRequest||evidenceRequest.focus!==focus||evidenceRequest.generation!==generation||retry){
    evidenceRequest?.controller.abort();const controller=new AbortController();
    evidenceRequest={focus,generation,controller,promise:fetchEvidence(focus,generation,controller,retry)};
  }
  const request=evidenceRequest;
  try{
    const packet=await request.promise;
    if(view!==evidenceView||!view.details.open||request!==evidenceRequest)return;
    const place=packet.places?.[view.address];
    if(place?.path!==view.path||!Array.isArray(place.events))throw new Error('Bait identity mismatch');
    view.files=packet.files;
    view.rows=place.events.map(row=>({row,time:Date.parse(row[0])})).filter(e=>Number.isFinite(e.time)).sort((a,b)=>a.time-b.time);
    updateEvidence();
  }catch{
    if(view!==evidenceView||!view.details.open||request!==evidenceRequest)return;
    view.line.textContent=word('Der Einzelbeleg konnte nicht geladen werden.','The encounter evidence could not be loaded.');
    view.retry.hidden=false;
  }
}
function addEvidence(details,route){
  if(!evidenceBase)return;
  const sourceRoute=growth.routeForPath?growth.routeForPath(route.path):lastProjection.routes?.find(r=>r.path===route.path);
  const address=sourceRoute?.address;
  if(typeof address!=='string'||!/^[wxyz]+$/.test(address)||typeof route.path!=='string')return;
  const line=el('p','crawlerbait-path crawlerbait-event-evidence'),retry=el('button','crawlerbait-play',word('Beleg erneut laden','Retry evidence'));
  retry.type='button';retry.hidden=true;details.append(line,retry);
  const view={details,line,retry,address,focus:address.slice(0,-2),path:route.path,generation:lastProjection.updated_at??null};
  evidenceView=view;
  details.addEventListener('toggle',()=>{if(details.open)openEvidence(view)});
  retry.addEventListener('click',()=>openEvidence(view,true));
}
function renderInspector(route){
  if(!inspectorHost)return;if(route&&inspectorHost.dataset.place===route.path){updatePlaceSummary(route.path);return}evidenceView=null;inspectorHost.replaceChildren();
  if(!route){inspectorHost.dataset.place='';inspectorHost.append(el('span','crawlerbait-inspector-empty',word('Einen Ort im Riff berühren','Touch a place in the reef')));return}
  inspectorHost.dataset.place=route.path;inspectorHost.append(el('h2','crawlerbait-place-name',placeName(route.path)));
  inspectorHost.append(el('p','crawlerbait-place-summary'));
  updatePlaceSummary(route.path);
  const facts=el('details','crawlerbait-details'),summary=el('summary','',word('Herkunft und Beleg','Provenance and receipt'));facts.append(summary,el('code','crawlerbait-path',route.path));
  addEvidence(facts,route);
  if(route.href){const receipt=el('a','crawlerbait-receipt',word('Beleg öffnen ↗','Open receipt ↗'));receipt.href=route.href;receipt.target='_blank';receipt.rel='noopener';facts.append(receipt)}inspectorHost.append(facts);
}

function render({host,content,projection,ui=null,dependency=null}={}){
  if(!host||!content||!projection?.summary)return false;
  projection=replayProjection(projection);
  if(projection!==lastProjection)fieldProjection(projection);
  host.hidden=false;
  content.className='interlocutor-content crawlerbait-content';
  content.replaceChildren();
  mountInk(content,dependency,ui);

  const routes=projection.routes||[];
  crawlerById=new Map();
  const fmt=n=>Number(n||0).toLocaleString('en').replace(/,/g,' ');

  // top line: identity and the whole reef in one breath
  const top=el('div','crawlerbait-hud-top');
  top.append(el('h1','','Crawlerbait'));
  for(const [v,l] of [[projection.summary.baits ?? routes.length,word('Orte','places')],[projection.summary.web_requests ?? 0,word('Begegnungen','encounters')]]){
    const m=el('span','crawlerbait-hud-stat');m.append(el('b','',fmt(v)),el('small','',l));top.append(m)}
  const through=el('span','crawlerbait-hud-through',projection.updated_at?`through ${prettyTime(projection.updated_at)}`:'waiting for first tide');top.append(through);
  const machine=el('a','crawlerbait-hud-link','reef ↗');machine.href='/crawlerbait/';machine.target='_blank';machine.rel='noopener';top.append(machine);

  // the HUD is locked to the screen's borders so the centre stays free:
  // left — who the reef is and who lives in it; right — the one being you ride with and the bait you chose; bottom-left — time
  const rail=el('div','crawlerbait-hud-rail'),header=el('div','crawlerbait-hud-header');
  header.append(top);content.append(header);if(ui)ui.bind(header,'header');
  const modes=el('div','crawlerbait-modes');for(const [mode,label]of [['reef',word('Riff','Reef')],['beings',word('Beings','Beings')]]){const button=el('button','crawlerbait-play',label);button.type='button';button.setAttribute('aria-pressed',String(MODE===mode));button.addEventListener('click',()=>{MODE=mode;camSet(false);if(life)life.camBox.hidden=mode!=='reef';if(inspectorHost)inspectorHost.hidden=mode!=='reef';for(const b of modes.children)if(b!==INK.storyButton)b.setAttribute('aria-pressed',String(b===button));});modes.append(button)}
  const title=word('Über Crawlerbait','About Crawlerbait');
  const readButton=el('button','crawlerbait-play',title);readButton.type='button';
  const story=el('section','crawlerbait-explanation');
  story.id='crawlerbait-explanation';story.lang=globalThis.SSSWorldView?.language||'en';
  story.tabIndex=0;story.hidden=true;story.setAttribute('aria-label',title);
  for(const paragraph of stories())story.append(el('p','',paragraph));
  readButton.setAttribute('aria-controls',story.id);readButton.setAttribute('aria-expanded','false');
  readButton.addEventListener('click',()=>setReading(!isReading()));
  INK.storyButton=readButton;INK.story=story;modes.append(readButton);rail.append(modes,story);
  const life=(projection.format==='crawlerbait-index-v2'?projection.sessions.length:projection.encounters?.length)?lifeParts(projection):null;
  if(life)rail.append(life.legendBox);
  const side=el('div','crawlerbait-hud-side');
  if(life){life.camBox.hidden=MODE!=='reef';side.append(life.camBox)}
  inspectorHost=el('section','crawlerbait-inspector');inspectorHost.hidden=MODE!=='reef';
  side.append(inspectorHost);

  rail.append(side);content.append(rail);if(ui)ui.bind(rail,'description')
  if(life){const bottom=el('div','crawlerbait-hud-bottom');bottom.append(life.bar);content.append(bottom);if(ui)ui.bind(bottom,'timeline')}
  const selected=selectedAddress?(growth.routeForPath?growth.routeForPath(selectedAddress):routes.find(r=>r.path===selectedAddress)):null;
  renderInspector(selected||null);
  return true;
}
function activateFieldPoint({point}={}){
  if(point?.kind==='address'&&CAM.on)camSet(false);
  const route=point?.route||null;
  selectedAddress=route?.path||'';
  renderInspector(route);
}
function unmount({host,content}={}){
  REEF?.stop();
  evidenceRequest?.controller.abort();evidenceRequest=null;evidenceView=null;
  materialFrame=null;microWindow=null;
  if(host)host.hidden=true;
  if(content)content.replaceChildren();
  disposeInk();reefCanvas=null;SIM.lastMs=0;CAM.on=false;CAM.o=null;
  inspectorHost=null;crawlerById=new Map();
  for(const k of Object.keys(HUD))HUD[k]=null;
}
modules.set(id,Object.freeze({id,shader,render,unmount,canEscape:isReading,escape:()=>{if(!isReading())return false;setReading(false);return true},fieldProjection,prepareFieldProjection,fieldContact,activateFieldPoint,
  // pure witnesses for tests: the walk law, the life built from a projection, and the frame cost of living it
  _law:Object.freeze({pointOf,route,buildLife,prepareWalk,syncWalk,uploadReefPart,buildGrowth,createBaitFold,prefixFacts,publicFacts,roomHistory,roomWalls,textLines,lensLayout,screenFrame,beingFrame,bodySize,buildVisits,resolutionCell,hudPlacement,visibleCell,reefForProjection,reefLimb,foldReef,decodeReef,reefRead,reefWitness,buildReefScene,reefLoadBend,bendReefPoint,blurWeight,KIND,
    simulate({projection,at=0,frames=120,dt=1/60,pace=3.2,container='',changeAt=null,nextContainer=''}){
      SIM.life=buildLife(projection);resetTo(at*SIM.life.seconds);SIM.paceLog=SIM.paceCur=pace;SIM.playing=true;SIM.container=container;
      const pxOf=(P,r)=>r*900;let worst=0,sum=0;
      for(let i=0;i<frames;i++){if(i===changeAt)SIM.container=nextContainer;const a=performance.now();step(dt,i*dt*1000,pxOf);const d=performance.now()-a;if(i>=frames/4){sum+=d;worst=Math.max(worst,d)}}
      const cells=[...SIM.alive].map(o=>o.cell);
      return {alive:SIM.alive.size,resolved:SIM.resolved,colonies:SIM.colonies,hidden:cells.filter(c=>c===null).length,cells,fineShares:[...SIM.alive].map(o=>o.fine),ids:[...SIM.alive].map(o=>o.S.b.id),splats:SIM.ns,counts:{...SIM.counts},meanMs:sum/(frames-Math.floor(frames/4)),worstMs:worst};
    }})}));
})();
