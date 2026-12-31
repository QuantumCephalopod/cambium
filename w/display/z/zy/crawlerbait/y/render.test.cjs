'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');

// The enclosing witness lends a capability, so whole-body relocation needs no host path edit.
if(!process.argv[2]||!process.argv[3]||!process.argv[4])throw new Error('pass shared recursive-fold, navigation and ui-grid modules as witness arguments');
globalThis.SSSRecursiveFold=require(path.resolve(process.argv[2]));
const N=globalThis.SSSDisplayNavigation=require(path.resolve(process.argv[3]));
const UI=require(path.resolve(process.argv[4]));
globalThis.SSSInterlocutorModules=new Map();
require('./render.js');

const moduleRef=globalThis.SSSInterlocutorModules.get('organism:crawlerbait');
assert(moduleRef,'crawlerbait module did not register');
// LLLL · individual contacts sleep in Beings. The root clock survives failed shards.
{
 const source=fs.readFileSync(path.join(__dirname,'render.js'),'utf8');
 const code=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
 const ctx={setTransform(){},clearRect(){}},canvas={style:{},dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:200,height:200})};
 const o={S:{b:{id:'b'}},p:[1,1],fine:0,fade:1},withdrawn=[],GENES=[...'wxyz'];
 const env={INK:{canvas,offers:new Map(),reservedAt:1},SIM:{alive:new Set([o]),lockedId:'b'},CAM:{},MODE:'reef',id:'reef',
   GENES,KIND:Object.fromEntries(GENES.map(k=>[k,{name:k}])),KIND_DE:{},word:(_,e)=>e,colonyGeom:()=>({cen:[2,2]}),
   materialContacts:()=>({addresses:new Map(),groups:new Map()}),SSSDisplayLens:{withdraw:id=>withdrawn.push(id)}};
 require('node:vm').runInNewContext(code('function updateInk(', 'function drawFallback('),env);
 let projected=0;
 const frame=()=>env.updateInk(p=>{projected++;return {front:true,x:p[0],y:p[1]}},11,200,200,1);
 frame();assert(env.INK.offers.has('crawlerbait:being:b'));
 env.MODE='beings';frame();frame();assert.equal(projected,9);assert.deepEqual(withdrawn,['crawlerbait:being:b']);
 assert.deepEqual([...env.INK.offers.keys()],GENES.map(k=>'crawlerbait:type:'+k));
 env.MODE='reef';frame();assert.equal(env.INK.offers.size,1);assert(env.INK.offers.has('crawlerbait:being:b'));
 (async()=>{
   let release,lateSignal,decodes=0,stops=0;
   const pending=new Promise(resolve=>release=resolve),requests=[];
   const scope={URL,AbortController,reefRead:(_,clock)=>clock,reefForProjection:()=>({request:t=>requests.push(t),ready:()=>false,stop:()=>stops++}),
     decodeReef:()=>{decodes++;return {clock:[42],shards:['late','failed']}},
     fetch:async(url,{signal})=>{
       if(url.pathname==='/reef-failed.json')return {ok:false};
       if(url.pathname==='/reef-late.json'){lateSignal=signal;return {ok:true,json:()=>pending}}
       return {ok:true,json:()=>({version:2,generation:1,key:'root'})};
     }};
   require('node:vm').runInNewContext(code('function publishedReef(', 'function installProjection('),scope);
   const reef=scope.publishedReef({updated_at:1,reefFirst:10},'https://example.invalid/');
   reef.request(55);await reef.acquire();assert(lateSignal.aborted);assert.equal(reef.cut(55),'2|42');
   release({version:2,generation:1,key:'late'});await new Promise(r=>setImmediate(r));
   assert.equal(decodes,1);assert.equal(reef.cut(55),'2|42');
   reef.request(3);assert(reef.ready(3));reef.stop();reef.request(60);
   assert.equal(stops,1);assert.deepEqual(requests,[55,3,60]);
   console.log('PASS · reef contacts restore on entry and late siblings cannot decode or advance fallback');
 })().catch(error=>{console.error(error);process.exitCode=1});
}
// The same source windows also run without an external traffic projection.
{
 const source=fs.readFileSync(path.join(__dirname,'render.js'),'utf8');
 const code=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
 let now=0,writes=0;
 const text=()=>{let value='';return {get textContent(){return value},set textContent(v){writes++;value=v}}};
 const row=text(),scrub={value:'0'},origin=Date.UTC(2026,1,1);
 const HUD={legend:{children:[{dataset:{kind:'w'},querySelector:()=>row}]},clock:text(),alive:text(),paceLabel:text(),scrub};
 const SIM={life:{t0:origin,seconds:3600,totals:{w:32}},counts:{w:3},simT:0,alive:{size:3},paceCur:0};
 const ctx={HUD,SIM,performance:{now:()=>now+=200},CAM:{on:false},DAY:86400,selectedAddress:'',document:{},word:(_,e)=>e};
 require('node:vm').runInNewContext(code('function upperIndex(', 'function indexedField(')+code('function paceText(', 'function lifeParts('),ctx);
 ctx.tickHud();const initial=writes,first=HUD.clock.textContent;
 SIM.simT=59.99;ctx.tickHud();assert.equal(writes,initial);
 SIM.simT=60;SIM.counts.w=5;ctx.tickHud();assert.equal(writes,initial+2);
 assert.equal(row.textContent,'5 / 32');assert.notEqual(HUD.clock.textContent,first);
 const prior=scrub.value;ctx.document.activeElement=scrub;SIM.simT=0;ctx.tickHud();
 assert.equal(scrub.value,prior);assert.equal(HUD.clock.textContent,first);
 ctx.document.activeElement=null;HUD.clock=text();ctx.tickHud();assert.equal(scrub.value,'0');assert.equal(HUD.clock.textContent,first);
 const routes=Array.from({length:64},(_,i)=>({path:'/r'+i,address:((i*37)%64).toString(4).padStart(3,'0').replace(/./g,d=>'wxyz'[+d]),first_seen:new Date(origin+Math.floor(i/3)*1000).toISOString(),legacy_404_observations:i<2?1:0}));
 const branches={},places=routes.map(({path,address,first_seen,legacy_404_observations})=>{
   for(let j=0;j<address.length;j++){const p=address.slice(0,j);branches[p]=(branches[p]||'')+address[j]}
   return [path,address,first_seen,legacy_404_observations];
 });
 const indexed=ctx.indexedGrowth({places,branches},{branches:0}),expected=moduleRef._law.buildGrowth(routes);
 for(const t of [-Infinity,Infinity,...Array.from({length:135},(_,i)=>origin+(i*29%74-4)*333.5),origin,origin-1,origin+1000,origin+999])for(const {path} of routes){
   assert.strictEqual(indexed.address(path,t),expected.address(path,t),'rewind must preserve each exact collision interval');
 }
 console.log('PASS · unchanged HUD, remount, scrub ownership, exact birth intervals and reverse seeks');
}
const projection=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json'),'utf8'));
const field=moduleRef.fieldProjection(projection);

assert(field&&field.root&&Array.isArray(field.points),'crawlerbait field projection missing root/points');
assert(field.points.length<=16,'entry must resolve at most its two-rank frontier');
const folded=moduleRef._law.createBaitFold(moduleRef._law.buildGrowth(projection.routes));folded.seek(Infinity);
const endField=folded.view('');

function nodeAt(root,address){
  let node=root;
  for(const gene of address){
    node=node?.children?.[gene];
    if(!node)return null;
  }
  return node;
}
function assertClosedSplits(node,address=''){
  const children=node?.children||{};
  const keys=Object.keys(children);
  if(!keys.length)return;
  assert.deepStrictEqual(new Set(keys),new Set(['w','x','z','y']),`partial tetrahedral split at ${address||'ε'}`);
  for(const gene of ['w','x','z','y'])assertClosedSplits(children[gene],address+gene);
}

assertClosedSplits(field.root,'');
for(const route of projection.routes){
  assert(/^[wxzy]+$/.test(route.address),`invalid bait address ${route.address}`);
  assert.deepStrictEqual(folded.routeAt(route.address),route,'fold lost exact source tissue');
}
assert.strictEqual(folded.root.count,projection.routes.length,'fold lost an occupant');
const represented=endField.points.reduce((n,p)=>n+(p.fold?p.count:1),0);
assert.strictEqual(represented,projection.routes.length,'frontier folds must carry every contained Bait');
assertClosedSplits(endField.root);
assert.strictEqual(field.root.noun,'Crawlerbait','public name must remain Crawlerbait at root');
assert(!['Traces','Membrane','Tide'].includes(field.root.children?.w?.noun),'non-bait root anatomy leaked into bait-space field');
console.log(`PASS · ${projection.routes.length} baits remain exact behind the bounded two-rank Bait frontier`);
// beings: every being keeps its derived kind, walks only Sierpinski edges between its own recorded baits, and the goo stays inside its splat budget
const law=moduleRef._law;
// Dirty spans keep the actual 16-batch painter order and unchanged GPU data,
// even if a culled batch skips a cut and the next visible cut is a rewind.
{
 const genes=N.GENES,at='wwxzw',second='wwyyz';
 function branch(path,depth){
   if(!depth)return {count:1,value:{path}};
   return {count:4**depth,children:Object.fromEntries(genes.map(g=>[g,branch(path+g,depth-1)]))};
 }
 const root=branch('',5);
 const cut=(t,path)=>+(t>=1&&at.startsWith(path)) + +(t>=2&&second.startsWith(path));
 let visits=0;
 const history={cut,at(path,t){visits++;return {count:cut(t,path),first:0,sum:[0,0,1,1,1,1]}}};
 const reef={stamp:(p,t)=>cut(t,p),packet:(p,t)=>({mass:.001*(1+cut(t,p)),centroid:[0,0,0]})};
 const batches={rooms:{},stems:{}};
 let sent=0,active;
 const gl={bindBuffer(){},bufferData(_,data){active.bytes=data.slice();sent+=data.length},
   bufferSubData(_,offset,data,start,length){active.bytes.set(data.subarray(start,start+length),offset/4);sent+=length}};
 let prior;
 for(const t of [0,1,2,1,0,2]){
   visits=0;
   const scene=law.buildReefScene(root,t,reef,history,prior);
   if(prior)assert.equal(visits,t===2&&prior.time===0?8:4);
   const part=scene.parts.get('ww'),fresh=law.buildReefScene(root,t,reef,history).parts.get('ww');
   for(const key of ['min','max','deepest','rooms','stems'])assert.deepStrictEqual(part[key],fresh[key]);
   if(t!==2||prior.time===0)for(const key of ['rooms','stems']){
     sent=0;active=batches[key];law.uploadReefPart(gl,active,part,key);
     assert.deepStrictEqual(active.bytes,part[key]);
     if(prior)assert(sent<part[key].length,'unchanged spans were transferred');
   }
   prior={...scene,time:t};
 }
 const session=addresses=>law.prepareWalk({wps:addresses.map((a,path)=>({a,path})),g:new Uint8Array(32),b:{k:'w'},tLast:0});
 const source=['ww','xx','yy','zz','xw'],S=session(source),o={S,reached:1,dist:S.wd[1],seg:0};
 const G={index:t=>t,address:(path,t)=>t>=2&&path===2?'yyw':source[path]};
 for(const t of [1,2,3,1]){
   const old=S.pts,legs=S.legs.slice(),unchanged=S.wps[2].a===G.address(2,t);
   law.syncWalk(o,t,G);
   assert.equal(S.pts===old,unchanged);
   for(const j of [0,3])assert.strictEqual(S.legs[j],legs[j]);
   const cold=session(source.map((_,i)=>G.address(i,t)));
   for(const key of ['pts','cum','wd','L'])assert.deepStrictEqual(S[key],cold[key]);
 }
 console.log('PASS · reef span uploads, skipped draws and reverse seeks, exact unchanged and incident walk geometry');
}

assert(law&&typeof law.buildLife==='function','crawlerbait life law missing');
// Pin the old edge walk independently of the borrowed cell implementation.
// This bounded recursive oracle describes source order, not the deep executor.
{
 const genes=['w','x','z','y'],base=[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(v=>v.map(x=>x/Math.sqrt(3)));
 const mid=(a,b)=>a.map((x,i)=>(x+b[i])/2),child=(t,i)=>t.map((p,j)=>i===j?p:mid(t[i],p));
 const cell=(t,s)=>{for(const g of s)t=child(t,genes.indexOf(g));return t};
 const point=s=>cell(base,s)[genes.indexOf(s.at(-1))];
 function corner(s,t,k){const a=genes.indexOf(s[0]),rest=s.slice(1);if(!rest.length)return a===k?[t[a]]:[t[a],t[k]];const sub=corner(rest,child(t,a),k);if(a!==k)sub.push(t[k]);return sub}
 function oldRoute(sa,sb){if(sa===sb)return [point(sa)];let p=0;while(p<sa.length&&p<sb.length&&sa[p]===sb[p])p++;
  const u=sa.slice(0,p),C=cell(base,u),ra=sa.slice(p),rb=sb.slice(p);
  if(!ra.length)return corner(rb,C,genes.indexOf(u.at(-1))).reverse();if(!rb.length)return corner(ra,C,genes.indexOf(u.at(-1)));
  const a=genes.indexOf(ra[0]),b=genes.indexOf(rb[0]),m=mid(C[a],C[b]);
  const pa=ra.length===1?[C[a],m]:corner(ra.slice(1),child(C,a),b),pb=(rb.length===1?[C[b],m]:corner(rb.slice(1),child(C,b),a)).reverse();return pa.concat(pb.slice(1));
 }
 const addresses=[...genes];let rank=[...genes];for(let depth=2;depth<=3;depth++){rank=rank.flatMap(p=>genes.map(g=>p+g));addresses.push(...rank)}
 for(const a of addresses)for(const b of addresses)assert.deepStrictEqual(law.route(a,b),oldRoute(a,b),`edge sequence changed: ${a} → ${b}`);
 for(const record of projection.routes)assert.deepStrictEqual(law.pointOf(record.address),point(record.address),'shared cell geometry changed an actual source coordinate');
 for(const [a,b] of [['wxzyw','wxz'],['xzywx','xzyyzz'],['z'.repeat(24)+'xy','z'.repeat(24)+'ww']]){
  assert.deepStrictEqual(law.route(a,b),oldRoute(a,b));assert.deepStrictEqual(law.route(b,a),oldRoute(b,a));
 }
 const deep='w'.repeat(12000)+'x',forward=law.route(deep,'z'),backward=law.route('z',deep);
 assert.equal(forward.length,12002,'deep genealogy lost an edge step');
 assert.deepStrictEqual(backward,[...forward].reverse(),'reverse deep traversal changed its ordered edge sequence');
 assert.deepStrictEqual(forward[0],law.pointOf(deep));assert.deepStrictEqual(forward.at(-1),law.pointOf('z'));
 assert(forward.every(p=>p.every(Number.isFinite)),'deep executor produced a non-finite coordinate');
 console.log('PASS · exact shared source coordinates, 7056 old forward/reverse sequences and actual 12001-rank edge executor');
}
const life=law.buildLife(projection);
assert(life&&life.sessions.length>0,'no being walks: projection encounters did not become sessions');
const kinds={w:0,x:0,z:0,y:0};for(const c of projection.crawlers)kinds[c.kind]++;
assert.deepStrictEqual(life.totals,kinds,'life kind totals diverged from projected being kinds');
assert.strictEqual(Object.values(life.totals).reduce((a,b)=>a+b,0),projection.crawlers.length,'a being fell out of its kind');
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<1e-9;
assert(life.sessions.every(S=>!S.prepared),'initial acquisition prepared future walks');
for(const S of life.sessions.slice(0,400)){law.prepareWalk(S);
  assert(near(S.pts[0],law.pointOf(S.wps[0].a)),'a walk does not begin at its first recorded bait');
  assert(near(S.pts[S.pts.length-1],law.pointOf(S.wps[S.wps.length-1].a))||S.wps.length===1,'a walk does not end at its last recorded bait');
  for(let j=1;j<S.wps.length;j++)assert(S.wps[j].t>=S.wps[j-1].t,'a walk reorders its own record');
}
for(const at of [.3,.85]){
  const r=law.simulate({projection,at,frames:90});
  assert(r.alive>0,`no being alive at ${at} of the record`);
  assert(r.splats>0&&r.splats<=90000,`goo splat budget broken at ${at}: ${r.splats}`);
}
// A foreground sibling selection must never remove source population. With the
// same camera/pixel resolution, all local containers yield the same LOD tissue.
const neutral=law.simulate({projection,at:.3,frames:90,container:''});
for(const container of ['w','z','wxzy']){
  const r=law.simulate({projection,at:.3,frames:90,container});
  assert.deepStrictEqual(r.ids,neutral.ids,'selection removed an observed sibling Being');
  assert.deepStrictEqual(r.cells,neutral.cells,'selection, rather than pixels, changed LOD');
  assert.equal(r.hidden,0);assert(r.splats<90000);
  const byCell=new Map();for(const c of r.cells)if(c)byCell.set(c,(byCell.get(c)||0)+1);
  for(const n of byCell.values())assert(n>=2,'a lone Being cannot coalesce with itself');
}
assert.equal(law.resolutionCell('wxyz',(p,r)=>r*1e8),'');
assert(law.resolutionCell('wxzy',(p,r)=>r)>='w');
console.log(`PASS · ${life.sessions.length} walks by ${projection.crawlers.length} beings keep their kinds and their recorded order`);

// The same public tissue changes address without changing identity. A terminal
// repeat remains an inhabited self-child; the other occupant derives its sibling.
const births=[{path:'/a',address:'ww',first_seen:'2026-01-01T00:00:00Z'},{path:'/b',address:'wx',first_seen:'2026-01-02T00:00:00Z'},{path:'/c',address:'x',first_seen:'2026-01-03T00:00:00Z'}];
const G=law.buildGrowth(births),t=Date.parse('2026-01-01T12:00:00Z');
assert.equal(G.address('/a',t),'w');assert.equal(G.address('/b',t),null);
assert.equal(G.address('/a',t+86400000),'ww');assert.equal(G.address('/b',t+86400000),'wx');
assert(near(law.pointOf('w'),law.pointOf('ww')),'self-child moved off its original point');
const early=moduleRef.fieldProjection({routes:G.routesAt(t)}),late=moduleRef.fieldProjection({routes:G.routesAt(Infinity)});
assert.equal(early.points[0].id,late.points.find(p=>p.label==='/a').id,'split replaced public identity');
assert(nodeAt(late.root,'ww').bait,'living tissue excluded from self-child');
const whole=law.buildGrowth(projection.routes);for(const r of projection.routes)assert.equal(whole.address(r.path,Infinity),r.address,'replay does not recover canonical address');
const facts=law.publicFacts([{t:1,a:'w',method:'GET',status:200},{t:86400001,a:'x',method:'GET',status:200},{t:86400002,a:'z',method:'GET',status:404},{t:86400003,a:'y',method:'POST',status:201}]);
assert.deepEqual(law.prefixFacts(facts,0),{events:0,days:0,baits:0,k:'x'});
for(const [at,k,events,days]of [[1,'x',1,1],[86400001,'z',2,2],[86400002,'y',3,2],[86400003,'w',4,2]]){const f=law.prefixFacts(facts,at);assert.equal(f.k,k);assert.equal(f.events,events);assert.equal(f.days,days)}
console.log('PASS · stable tissue, eligible self-child, all canonical addresses, temporal births and earned morphology');

const blend=law.simulate({projection,at:.3,frames:91,container:'',changeAt:90,nextContainer:'w'});assert(blend.fineShares.every(x=>x>=0&&x<=1));assert.deepStrictEqual(blend.ids,law.simulate({projection,at:.3,frames:91}).ids,'container change removed a Being');

for(const S of life.sessions){assert.equal(law.prefixFacts(S.b.history,Infinity).k,S.b.k,'prefix replay kind fails to recover canonical kind')}

// Full source is an independent oracle for folds, including reverse replay.
// A fold must never ask growth for the flat population it is replacing.
const reference=law.buildGrowth(projection.routes),indexed=law.buildGrowth(projection.routes);
indexed.routesAt=()=>{throw new Error('fold requested the flat population')};
const F=law.createBaitFold(indexed),start=Date.parse(projection.raw_capture_start),end=Date.parse(projection.raw_capture_end);
for(const fraction of [0,.01,.1,.3,.85,1,.3,0,1]){
  const t=start+(end-start)*fraction;F.seek(t);
  const expected=reference.routesAt(t);
  assert.equal(F.root.count,expected.length);
  for(const r of expected)assert.deepStrictEqual(F.routeAt(r.address),r,'replay/rewind lost source truth');
  const v=F.view('');assertClosedSplits(v.root);
  assert(v.points.length<=16);assert(F.work.visited<=21);
  assert.equal(v.points.reduce((n,p)=>n+(p.fold?p.count:1),0),expected.length);
  const same=F.root;F.seek(t);assert.strictEqual(F.root,same);assert.equal(F.work.edits,0);
}
const small=law.createBaitFold(law.buildGrowth(births));small.seek(t);
const untouched=small.root.children.w;
small.seek(Date.parse('2026-01-03T12:00:00Z'));
assert.strictEqual(small.root.children.w.children.w.value,births[0],'leaf must retain actual source identity');
const w=small.root.children.w;small.seek(Date.parse('2026-01-02T12:00:00Z'));
assert.strictEqual(small.root.children.w,w,'an x birth/rewind rebuilt its w sibling');
small.seek(t);assert.strictEqual(small.routeAt('w').path,'/a');assert.equal(small.routeAt('ww'),null);
assert.equal(untouched.value.path,'/a','a prior generation was mutated');
assert.throws(()=>small.view('invalid'),/invalid/);

// Every birth and collision in a small independent source, including equal-time
// births, is compared with the old full-history projection in both directions.
function population(depth){
  const genes=['w','x','z','y'],out=[];
  for(let i=0;i<4**depth;i++){
    let n=i,address='';for(let j=0;j<depth;j++){address=genes[n%4]+address;n=Math.floor(n/4)}
    out.push({path:'/fixture/'+i,address,first_seen:new Date(1700000000000+Math.floor(i/2)).toISOString()});
  }return out;
}
const fixtureSource=population(3),fixtureG=law.buildGrowth(fixtureSource),fixtureFold=law.createBaitFold(fixtureG);
for(const order of [fixtureG.births,[...fixtureG.births].reverse()])for(const birth of order){
  fixtureFold.seek(birth.t);const expected=fixtureG.routesAt(birth.t);
  assert.equal(fixtureFold.root.count,expected.length);
  for(const r of expected)assert.deepStrictEqual(fixtureFold.routeAt(r.address),r);
}
const scaling=[];
for(const depth of [4,6,8]){
  const G=law.buildGrowth(population(depth)),fold=law.createBaitFold(G);fold.seek(Infinity);
  const v=fold.view('');assert.equal(v.points.length,16);assert.equal(fold.work.visited,21);
  assert.equal(v.points.reduce((n,p)=>n+p.count,0),4**depth);
  const path='w'.repeat(depth-2),deep=fold.view(path);
  assert(deep.points.length<=16);assert(fold.work.visited<=4*path.length+21);
  const last=G.births.at(-1).t;fold.seek(last-1);fold.seek(last);
  assert(fold.work.edits<=12*depth,'one equal-time birth group paid for unrelated population');
  scaling.push({baits:4**depth,overviewVisits:21,descentVisits:fold.work.visited,birthPathEdits:fold.work.edits});
}
// Genealogy is iterative; no configured end rank or JS recursion ceiling.
const prefix='w'.repeat(1536),deepRoutes=[{path:'/deep-a',address:prefix+'x',first_seen:'2026-01-01T00:00:00Z'},
  {path:'/deep-b',address:prefix+'z',first_seen:'2026-01-02T00:00:00Z'}];
const deep=law.createBaitFold(law.buildGrowth(deepRoutes));deep.seek(Infinity);
assert.equal(deep.routeAt(prefix+'x').path,'/deep-a');
assert.equal(deep.view(prefix).points.length,2);assert(deep.work.visited<=4*prefix.length+21);
deep.seek(Date.parse('2026-01-01T12:00:00Z'));assert.equal(deep.routeAt('w').path,'/deep-a');

// Explicit generation acquisition also reacquires a reused source object.
const reused={routes:[...births]};moduleRef.fieldProjection(reused);reused.routes=[];
assert.equal(moduleRef.fieldProjection(reused).points.length,0);
const actual=moduleRef.fieldProjection(projection);assert(actual.points.length<=16);
const snapshot=moduleRef.shader.snapshot({container:''});assert(snapshot.root&&snapshot.points.length<=16);
assert.strictEqual(moduleRef.shader.snapshot({container:''}),snapshot,'unchanged clock/container rebuilt a carrier');
const entered=moduleRef.shader.snapshot({container:'w'});assert.notStrictEqual(entered,snapshot);
assert.strictEqual(moduleRef.shader.snapshot({container:'w'}),entered);
moduleRef.fieldProjection(projection);
const reacquired=moduleRef.shader.snapshot({container:'w'});
assert.notStrictEqual(reacquired.revision,entered.revision,'a new source acquisition reused an old revision token at the same clock/container');
console.log('PASS · changed-path replay, exact rewind, immutable siblings, 1537-rank genealogy, fresh generation, cached production snapshots');
console.log(JSON.stringify({foldWork:scaling}));

// The contact relation uses the existing Display cell/content dimensions, not a
// fixed follow rank or a camera-dependent body exponent. Public source facts
// and collision addresses are the independent input to each replay witness.
for(const at of [start,start+(end-start)*.3,end]){
 const current=reference.routesAt(at);
 for(const bait of current){
  const a=bait.address,place=N.bodyPlacement({addresses:[]},a),cell=N.cellForPath(a);
  const o={S:{wps:[{a}],wd:[0]},reached:0,dist:0,facts:{events:1}};
  const f=law.beingFrame(o);assert.equal(f.container,a.slice(0,-1));
  assert.equal(law.bodySize(o),place.k/4,'Being is not two content ranks inside the Bait body');
  assert(near(law.pointOf(a),cell.point),'Being contact is not Display exact address locus');
  const edge=Math.hypot(...cell.tet[0].map((v,i)=>v-cell.tet[1][i]));
  const rootEdge=Math.hypot(...N.V0[0].map((v,i)=>v-N.V0[1][i]));
  assert(Math.abs(f.scale*edge/rootEdge-.51)<1e-10,'camera does not frame the same local cell relation');
 }
}
const moving=(a,b,u)=>({S:{wps:[{a},{a:b}],wd:[0,1]},reached:0,dist:u,facts:{events:43}});
for(const u of [0,.01,.25,.5,.99,1])for(const prefix of ['w','xz','w'.repeat(24)]){
 const a=moving('wx','xzy',u),b=moving(prefix+'wx',prefix+'xzy',u),fa=law.beingFrame(a),fb=law.beingFrame(b);
 assert(Math.abs(fb.scale/fa.scale-Math.pow(2,prefix.length))<1e-7);
 assert(Math.abs(law.bodySize(b)/law.bodySize(a)-Math.pow(.5,prefix.length))<1e-12);
 assert(Math.abs(fa.scale*law.bodySize(a)-fb.scale*law.bodySize(b))<1e-12,'same encounter changes apparent size after rank substitution');
}
console.log('PASS · real replay contact and scale, camera/body covariance through unequal-rank travel and 24-rank substitution');

// Independent earned-prefix oracle: no future encounter or incomplete group is lost.
const visitSource={crawlers:[{id:'a',genome:'01234567'},{id:'b',genome:'89abcdef'}],encounters:Array.from({length:69},(_,i)=>({path:'/p',crawler:i%2?'a':'b',t:new Date(1700000000000+i*1000).toISOString()}))};
const visits=law.buildVisits(visitSource);assert(!visits.places.get('/p').ready,'unseen place prepared its entire future sculpture');
for(let n=0;n<=69;n++){
 const at=visits.at('/p',1700000000000+(n-1)*1000);
 assert.equal(at.count,n);assert.equal(at.beings,Math.min(n,2));
 assert.equal(at.roots.reduce((sum,r)=>sum+r.node.count,0),n);
 const walk=node=>{if(node.children){assert.equal(node.children.length,4);assert.equal(node.count,node.children.reduce((sum,c)=>sum+c.count,0));for(const c of node.children)walk(c)}};
 for(const {node} of at.roots)walk(node);
}
for(const n of [1,4,16,64])assert.equal(visits.at('/p',1700000000000+(n-1)*1000).roots.length,1);
assert.deepStrictEqual(visits.at('/p',1699999999999),{count:0,beings:0,roots:[]});
// Coarse rooms retain every admitted witness across a fold and a rewind.
const rooms=law.roomHistory(160,i=>i,i=>i%2?'wy':'wx',i=>i%2?'89abcdef':'01234567');
assert.equal(rooms.at('w',-1),null);
const firstRoom=rooms.at('w',1),earlyWalls=law.roomWalls('w',firstRoom);
const parent=rooms.at('w',159),left=rooms.at('wx',159),right=rooms.at('wy',159);
assert.equal(parent.count,left.count+right.count);
assert.deepStrictEqual(parent.sum,left.sum.map((value,i)=>value+right.sum[i]));
assert.notDeepStrictEqual(law.roomWalls('w',left),law.roomWalls('w',right),'different visitors shaped the same space');
const lateWalls=law.roomWalls('w',parent),corners=N.cellTet('w');
assert.equal(lateWalls.length,12);
assert(earlyWalls.every((wall,i)=>wall.alpha<lateWalls[i].alpha),'visits did not build up the walls');
for(const wall of lateWalls)assert(wall.vertices.slice(0,2).every(p=>corners.some(v=>near(v,p))),'material detached from its room boundary');
assert.deepStrictEqual(rooms.at('w',1),firstRoom,'rewind kept future material');
assert.deepStrictEqual(rooms.at('w',159),parent,'seek changed the admitted wall material');
const contextual=F.view('wx',{context:true});
assert.equal(contextual.points.reduce((sum,p)=>sum+(p.fold?p.count:1),0),F.root.count);
assert(contextual.points.some(p=>p.context));assert(contextual.points.length<=16+3*2);
console.log('PASS · selection-independent population, pixel LOD, bounded sibling context and earned 1/4/16/64 visit composition');

// Lazy admission yields the same actual geometry, speed and session end as the
// independently applied eager formula, and repeated demand retains the tissue.
for(const S of life.sessions){law.prepareWalk(S);const pts=[law.pointOf(S.wps[0].a)];let length=0;for(let j=1;j<S.wps.length;j++){const path=law.route(S.wps[j-1].a,S.wps[j].a);for(let i=1;i<path.length;i++){const d=Math.hypot(...path[i].map((v,k)=>v-pts.at(-1)[k]));if(d<1e-7)continue;length+=d;pts.push(path[i])}}assert(Math.abs(S.L-length)<1e-9);const keep=S.pts;law.prepareWalk(S);assert.strictEqual(S.pts,keep)}
console.log('PASS · all actual session geometries are deferred, source-exact and retained on repeated demand');

// Execute the actual native controls at frozen historical time. This verifies
// semantics and intrinsic grouping, not a browser CSS-layout or pointer witness.
const originalDocument=global.document,originalWorld=global.SSSWorldView,originalSetTimeout=global.setTimeout,originalClearTimeout=global.clearTimeout;
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attributes={};this.style={setProperty(){}};this.classList={add(){},remove(){}};this.textContent='';this.listeners={};this.hidden=false}
 append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n)}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 setAttribute(k,v){this.attributes[k]=v} addEventListener(k,fn){this.listeners[k]=fn}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null}
 querySelectorAll(selector){const out=[];for(const c of this.children){if(selector.startsWith('.')?c.className?.split(' ').includes(selector.slice(1)):c.tag===selector)out.push(c);out.push(...c.querySelectorAll(selector))}return out}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this)}
}
try {
 global.document={createElement:tag=>new Element(tag)};global.setTimeout=()=>0;global.clearTimeout=()=>{};
 for(const language of ['en','de']){
  global.SSSWorldView={language};moduleRef.fieldProjection(projection);
  const host=new Element('section'),content=new Element('div'),bound=[];
  assert(moduleRef.render({host,content,projection,ui:{bind:(el,name)=>bound.push(name)}}));
  assert.deepStrictEqual(bound,['header','description','timeline'],'selected context created a competing overlay');
  assert.equal(content.querySelector('h1').textContent,'Crawlerbait');
  const rail=content.querySelector('.crawlerbait-hud-rail'),reading=rail.querySelector('.crawlerbait-explanation'),readButton=rail.querySelector('.crawlerbait-modes').children[2];
  assert.equal(reading.tabIndex,0);assert.equal(reading.children.length,4);
  assert.equal(reading.children[0].textContent,language==='de'?'Jede Anfrage an diese Seite ist eine Begegnung.':'Every request to this site is an encounter.');
  assert.equal(readButton.attributes['aria-controls'],reading.id);
  assert(reading.hidden);assert.equal(readButton.attributes['aria-expanded'],'false');readButton.listeners.click();assert(moduleRef.canEscape());
  assert.equal(readButton.attributes['aria-expanded'],'true');
  assert(!reading.hidden);assert.equal(moduleRef.shader.focus(),null,'reading took over the field camera');
  assert(moduleRef.escape());assert(reading.hidden);assert(!moduleRef.canEscape());
  const scrub=content.querySelector('.crawlerbait-scrub');scrub.value='400';scrub.listeners.input();
  const before=moduleRef.shader.snapshot({container:''}),modes=content.querySelector('.crawlerbait-modes').children;
  modes[1].listeners.click();assert.equal(moduleRef.shader.snapshot({container:''}).revision,'being-types');
  assert(content.querySelector('.crawlerbait-inspector').hidden);modes[0].listeners.click();
  assert.strictEqual(moduleRef.shader.snapshot({container:''}),before,'view switch reset clock or geography');
  assert(!content.querySelector('.crawlerbait-inspector').hidden);
  const route=projection.routes.find(r=>r.path.includes('/~/'));moduleRef.activateFieldPoint({point:{route}});
  assert(content.querySelector('.crawlerbait-place-name').textContent.length<14,'opaque public path is still compulsory label');
  const details=content.querySelector('details');details.open=true;moduleRef.activateFieldPoint({point:{route}});assert.strictEqual(content.querySelector('details'),details);assert(details.open);
  assert.equal(content.querySelector('.crawlerbait-transport').children[0].textContent,language==='de'?'Pause':'pause');moduleRef.unmount({host,content});
 }
} finally {global.document=originalDocument;global.SSSWorldView=originalWorld;global.setTimeout=originalSetTimeout;global.clearTimeout=originalClearTimeout}
console.log('PASS · actual DE/EN controls preserve historical clock and geography, one current rail and disclosed provenance');

const layout=JSON.parse(fs.readFileSync(path.join(__dirname,'../ui-grid.json')));
for(const [w,h] of [[390,844],[1280,800]]){
 const state=UI.normalizeState(layout);
 assert.equal(state.meta.name,'site-holon-layout');const time=UI.fieldInfo(state,'timeline').bounds;
 assert.deepStrictEqual(time,{x:.25,y:.875,w:.5,h:.125});
 const view=UI.fieldInfo(state,'viewport').bounds,description=UI.fieldInfo(state,'description').bounds,compass=UI.fieldInfo(state,'compass').bounds;
 assert.equal(description.x+description.w,view.x);assert(time.x+time.w<=compass.x);assert(view.y+view.h<=time.y);
}
console.log('PASS · one immutable timeline geometry shared by Crawlerbait/Schattenseiten, with declared viewport/description/compass overlap');

// A large visible place in a sibling must retain its actual form, rather than
// becoming a blank summary simply because a foreground cell was selected.
moduleRef.fieldProjection(projection);
const visibleSource=reference.routesAt(law.buildLife(projection).t0),neighbour=visibleSource.find(r=>!r.address.startsWith('w')&&r.address.length>3);assert(neighbour);
const neighbourCell=N.cellForPath(neighbour.address),zoom=Math.pow(2,neighbour.address.length)*320;
const witnessProject=p=>({x:640+(p[0]-neighbourCell.center[0])*zoom,y:400-(p[1]-neighbourCell.center[1])*zoom,front:true});
const request={container:'w',project:witnessProject,viewport:{width:1280,height:800}},nearby=moduleRef.shader.snapshot(request);
const visibleBait=nearby.points.find(p=>p.id==='bait:'+neighbour.path);assert(visibleBait&&!visibleBait.fold&&visibleBait.context,'visible sibling lost its actual place');
assert.strictEqual(moduleRef.shader.snapshot(request),nearby,'unchanged projected frontier rebuilt GPU tissue');
const away=moduleRef.shader.snapshot({...request,project:p=>({x:1e8+p[0],y:1e8+p[1],front:true})});
assert(away.points.length<nearby.points.length);assert.equal(nearby.points.reduce((n,p)=>n+(p.fold?p.count:1),0),visibleSource.length);
const deeper=moduleRef.shader.snapshot({...request,container:'ww'});
const enclosing=deeper.points.find(p=>p.path===neighbour.address[0]);
assert(enclosing?.context&&enclosing.fold,'a different Macro expanded wider context');
assert.equal(enclosing.count,visibleSource.filter(r=>r.address.startsWith(enclosing.path)).length);
console.log('PASS · a visible fine sibling survives foreground selection; offscreen context remains folded and unchanged geometry is reused');

(async()=>{
 const vm=require('vm'),source=fs.readFileSync(path.join(__dirname,'render.js'),'utf8');
 function fresh(){const scope={SSSRecursiveFold:globalThis.SSSRecursiveFold,SSSDisplayNavigation:N,performance,SSSInterlocutorModules:new Map()};vm.runInNewContext(source,scope);return scope.SSSInterlocutorModules.get('organism:crawlerbait')}
 const sync=fresh(),asyncOwner=fresh();const field=sync.fieldProjection(projection);sync.shader.focus({ms:0});const before=JSON.stringify(sync.shader.snapshot({container:''}));
 let yields=0;const progress=[];const prepared=await asyncOwner.prepareFieldProjection(projection,{yieldControl:async()=>{yields++;assert.equal(asyncOwner.shader.snapshot(),null,'preparation mutated the current source')},onProgress:p=>progress.push(p)});
 assert(yields>=2);assert.deepEqual(progress,[1/3,2/3,1]);assert.equal(asyncOwner.shader.snapshot(),null,'prepared source installed before acceptance');
 const readyField=asyncOwner.fieldProjection(projection);asyncOwner.shader.focus({ms:0});assert.equal(JSON.stringify(readyField),JSON.stringify(field));assert.equal(JSON.stringify(asyncOwner.shader.snapshot({container:''})),before,'cooperative preparation changed source/replay frontier');
 const again=await asyncOwner.prepareFieldProjection(projection,{yieldControl:()=>{throw Error('completed generation rebuilt')}});assert.strictEqual(again,prepared);
 const refusal=fresh();await assert.rejects(refusal.prepareFieldProjection(projection,{yieldControl:()=>{throw Error('yield refused')}}),/yield refused/);assert.equal(refusal.shader.snapshot(),null);await refusal.prepareFieldProjection(projection,{yieldControl:async()=>{}});
 console.log('PASS · cooperative source preparation preserves exact field/first replay, stays uninstalled, reuses completed generation and retries refusal');
})().catch(error=>{console.error(error);process.exitCode=1});
