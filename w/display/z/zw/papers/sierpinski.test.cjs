'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'sierpinski.js'),'utf8');
function load(text=source,field=null,environment={}){
  const context={SSSInterlocutorFields:field?{get:()=>field}:null,console,performance,SSSDisplayType:{rankPx:()=>12},SSSDisplayNavigation:require(process.argv[2]),document:{},SSSWorldView:{orientation:[1,0,0,0]},...environment};
  vm.runInNewContext(text.replace(/\}\)\(\);\s*$/,`globalThis.test={applyProjection,paperReadingChrome,paperReadingRegion,foldedEdgeGlyphs,bodyDoorPoint,setChamber,openGlobal,hitGlobal,enterOverviewTarget,attachInput,canEscape,escape,updateTransition,collectVisibleBody,edgeMaterial,faceReading,tutorialCandidates,startTutorial,tutorialStep,stopTutorial,cameraZ,draw,ensureBeing,organismReach,driftBodies,driftOrganisms,flowPoint,holdInTet,random01,collectBody,organismEmber,populationBodies,populationInView,tissueGlyphs,flushTissue,shader,fieldProjection,identityIndex,parentIndex,buildRecords,mergeGenealogyRepair,createRenderer,createFlatRenderer,clipCameraPlane,drawNames,paperLensParts,syncPaperLens,withdrawPaperLens,syncOverviewLens,withdrawOverviewLens,liveOverviewLensPart,drawOverviewForeground,overviewCenterFor,overviewOrientation,overviewBodyProjection,updateOverviewApproach,currentDisplayScale,projectPoint,paperLensReading,paperLensPage,paperLensReady,livePaperLensPart,lensLocal,inLens,drawPaperLens,setLensAPI:L=>globalThis.SSSDisplayLens=L,nameCalls:()=>globalThis.nameCalls||0,setState:s=>state=s,getState:()=>state,setPretext:p=>pretextModule=p,setLens:f=>lensAccess=f};})();`),context);
  return context.test;
}
const api=load(),clone=x=>JSON.parse(JSON.stringify(x));
function referenceDrift(sim,items,dt,reach,spring=6){
  const bodies=items.map(it=>{let b=sim.bodies.get(it.id);if(!b){b={p:[...it.target],v:[0,0,0]};sim.bodies.set(it.id,b)}return b});
  const force=bodies.map((b,i)=>items[i].target.map((v,k)=>(v-b.p[k])*spring));
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
    const R=reach(items[i],items[j]);let dv=bodies[i].p.map((v,k)=>v-bodies[j].p[k]),dist=Math.hypot(...dv);if(dist>=R)continue;
    if(dist<1e-9){const a=api.random01(items[i].id,items[j].id)*Math.PI*2;dv=[Math.cos(a),Math.sin(a),.3];dist=Math.hypot(...dv)}
    const f=12.8*(1-dist/R)*R/dist;for(let k=0;k<3;k++){force[i][k]+=dv[k]*f;force[j][k]-=dv[k]*f}
  }
  const drag=Math.exp(-4*dt);bodies.forEach((b,i)=>{for(let k=0;k<3;k++){b.v[k]=(b.v[k]+force[i][k]*dt)*drag;b.p[k]+=b.v[k]*dt}});return bodies;
}
function referenceFlow(e,now){const points=[e.motionA,e.motionB,e.motionC,e.motionD].filter(Boolean);if(points.length<2)return e.world;
  const phase=api.random01(e.id,'flow-phase')*points.length,speed=.72+(1.28-.72)*api.random01(e.id,'flow-speed'),u=now/42000*speed+phase,index=Math.floor(u%points.length),z=u%points.length-index,t=z*z*(3-2*z);
  const wander=points[index].map((v,k)=>v+(points[(index+1)%points.length][k]-v)*t);return e.world.map((v,k)=>v+(wander[k]-v)*.86);
}
const reach=(a,b)=>.08+a.size+b.size;
for(const n of [0,1,2,55,209]){
  const items=Array.from({length:n},(_,i)=>({id:'S.'+i,target:[Math.sin(i)*.2,Math.cos(i*3)*.2,(i%7)*.04],size:.0012*2**(i%7)})),a={bodies:new Map()},b={bodies:new Map()};
  if(n>1){a.bodies.set('S.0',{p:[0,0,0],v:[.1,-.2,.3]});a.bodies.set('S.1',{p:[0,0,0],v:[0,0,0]});b.bodies=new Map([...a.bodies].map(([k,v])=>[k,clone(v)]))}
  for(let frame=0;frame<120;frame++){const dt=[0,.001,1/60,.05][frame%4];referenceDrift(a,items,dt,reach,3);api.driftBodies(b,items,dt,api.organismReach,3);assert.deepEqual([...b.bodies].map(([k,v])=>[k,clone(v)]),[...a.bodies]);}
}
// A chamber may move or be re-sized between ticks. An excluded pair must
// enter the candidate set before either the new reach or the positions touch.
{
  const a={bodies:new Map()},b={bodies:new Map()};
  const items=Array.from({length:42},(_,i)=>({id:String(i),target:[i,0,0],size:.0012}));
  for(let tick=0;tick<6;tick++){
    if(tick===1)for(const sim of [a,b])sim.bodies.get('1').p[0]=.12;
    if(tick===2)items[1].size=.08;
    if(tick===4)for(const sim of [a,b])sim.bodies.get('39').p[0]=40;
    assert.deepEqual(clone(api.driftBodies(b,items,.016,api.organismReach,3)),clone(referenceDrift(a,items,.016,reach,3)));
  }
}
for(const d of [0,1e-10,.079999999,.08,.080000001,1]){
  const items=[{id:'a',target:[0,0,0],size:0},{id:'b',target:[d,0,0],size:0}],a={bodies:new Map()},b={bodies:new Map()};
  assert.deepEqual(clone(api.driftBodies(b,items,.02,reach)),clone(referenceDrift(a,items,.02,reach)));
}
const entity={id:'S.flow',world:[.1,.2,.3],motionA:[0,0,0],motionB:[1,0,0],motionC:[0,1,0],motionD:[0,0,1]};
for(const now of [0,1,6400,42000,1e7])assert.deepEqual(clone(api.flowPoint(entity,now)),referenceFlow(entity,now));
entity.motionB=[-.3,.5,.9];assert.deepEqual(clone(api.flowPoint(entity,5000)),referenceFlow(entity,5000));
function referenceHold(body,tet){const [a,b,c,d]=tet,sub=(a,b)=>a.map((v,i)=>v-b[i]),det3=(a,b,c)=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]),e1=sub(a,d),e2=sub(b,d),e3=sub(c,d),r=sub(body.p,d),det=det3(e1,e2,e3);if(Math.abs(det)<1e-12)return false;
  let l=[det3(r,e2,e3)/det,det3(e1,r,e3)/det,det3(e1,e2,r)/det];l.push(1-l[0]-l[1]-l[2]);if(l.every(x=>x>=0))return false;l=l.map(x=>Math.max(0,x));const s=l.reduce((u,v)=>u+v,0)||1;body.p=[0,1,2].map(k=>(l[0]*a[k]+l[1]*b[k]+l[2]*c[k]+l[3]*d[k])/s);return true;}
for(const tet of [require(process.argv[2]).V0,[[0,0,0],[0,0,0],[0,0,0],[0,0,0]],[[1,0,0],[0,1,0],[0,0,1],[-1,-1,-1]]])for(const p of [[0,0,0],[1,1,1],[.2,-.3,4],[-4,0,0],tet[0]]){const a={p:[...p]},b=clone(a);assert.equal(api.holdInTet(a,tet),referenceHold(b,tet));assert.deepEqual(a,b);}
console.log('Papers scalar physics/flow exact-reference checks PASS');
function referenceCollect(a,s,id,center,scale,camera,height,leaves,lights,depth=0){
  const ps=s.parents.get(id)||[],px=(scale/camera)*(height/2)/Math.tan((Math.PI/3.3)/2)*2,entity=s.identities.get(id),pal={w:[.34,.78,.64],x:[.42,.82,.88],z:[.78,.78,.60],y:[.52,.93,.48]}[entity?.gene||'x'];
  if(entity)lights.push(a.organismEmber(id,center,px,entity,depth===0));
  if(ps.length!==4||px<7||depth>=8){leaves.push({id,center,scale,color:[...pal,.11+Math.min(.30,px/150)]});return}
  for(let i=0;i<4;i++)referenceCollect(a,s,ps[i],center.map((v,k)=>v+s.renderer.V0[i][k]*scale*.5),scale*.5,camera,height,leaves,lights,depth+1);
}
function near(a,b){
  if(typeof a==='number'){assert.ok(Math.abs(a-b)<=2e-13*Math.max(1,Math.abs(b)),`${a} != ${b}`);return}
  if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))near(a[k],b[k]);return}assert.equal(a,b);
}
const V0=require(process.argv[2]).V0,identities=new Map(),parents=new Map();
for(let rank=0;rank<=8;rank++)for(let i=0;i<4;i++){const id=rank?`${rank}H.${i}`:`S.${i}`;identities.set(id,{id,rank:rank?`${rank}H`:'S',gene:['w','x','z','y'][i]});if(rank)parents.set(id,Array.from({length:4},(_,j)=>rank===1?`S.${j}`:`${rank-1}H.${j}`))}
let s={identities,parents,inquiryBodies:{},renderer:{V0}};api.setState(s);
for(const rank of [0,1,4,6,8])for(const height of [390,720])for(const px of [6.999999,7,7.000001,13.999999,14,28,224]){
  const id=rank?`${rank}H.0`:'S.0',camera=3.2,scale=px*camera*Math.tan((Math.PI/3.3)/2)/height,L=[],E=[],R=[],RE=[];
  api.collectBody(id,[.1,-.2,.3],scale,camera,height,L,E);referenceCollect(api,s,id,[.1,-.2,.3],scale,camera,height,R,RE);near(clone(L),R);near(clone(E),RE);
  assert.equal(E.length,RE.length);assert.ok(s.bodyTemplates.nodes<=200000);
}
const collect=()=>{const L=[],E=[];api.collectBody('6H.0',[0,0,0],.08,.08,720,L,E);return {L:clone(L),E:clone(E)}};
const first=collect(),cache=s.bodyTemplates;assert.equal(first.E.length-1,5460);collect();assert.equal(s.bodyTemplates,cache);
s.inquiryBodies={'6H.0':{metabolites:[{title:'new source-owned yield'}]}};const changed=collect();assert.notEqual(s.bodyTemplates,cache);assert.notEqual(changed.E[0].color[3],first.E[0].color[3]);
s.parents=new Map(s.parents);s.parents.set('6H.0',['S.0','S.1','S.2','S.3']);assert.equal(collect().E.length,5);
s.identities=new Map(s.identities);s.identities.set('S.0',{id:'S.0',rank:'S',gene:'y'});assert.deepEqual(collect().L[0].color.slice(0,3),[.52,.93,.48]);
console.log('Papers finite-LOD/background+selected collector/reference/source-invalidation checks PASS');
const names=load(source.replace('const G=nameGlyphs(rec,L);','globalThis.nameCalls=(globalThis.nameCalls||0)+1;const G=null;'));
const record={id:'S.name',rank:'S',locus:'x',world:[0,0,0]},records=[record],cached={open:1},ctx={beginPath(){},arc(){},clip(){},save(){},restore(){}};
const ns={records,identities:new Map(),namesFor:records,names:new Map([['S.name@60',cached]]),textCanvas:{dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0})},pretextStatus:'ready',canvas:{style:{}},chamberFocus:{center:[0,0,0],scale:1}};
names.setState(ns);names.setPretext({});names.setLens(()=>({x:-100,y:-100,r:20}));names.drawNames({width:800,height:600},1);assert.equal(cached.open,0);
assert.equal(names.nameCalls(),0);assert.equal(ns.names.size,1);names.setLens(()=>({x:400,y:300,r:20}));names.drawNames({width:800,height:600},2);assert.equal(names.nameCalls(),1);
console.log('Papers cold off-lens admission/re-entry execution checks PASS');
const events=[],constants=new Map();let bound,serial=0;
const gl=new Proxy({},{get(_,k){if(/^[A-Z_]+$/.test(k)){if(!constants.has(k))constants.set(k,constants.size+1);return constants.get(k)}if(k.startsWith('create'))return()=>({serial:++serial});if(k==='getShaderParameter'||k==='getProgramParameter')return()=>true;if(k==='getAttribLocation')return()=>serial++;if(k==='getUniformLocation')return(_,name)=>name;if(k==='bindBuffer')return(_,buffer)=>{bound=buffer};if(k==='bufferData')return(_,data)=>events.push({kind:'allocate',buffer:bound,data:typeof data==='number'?data:[...data]});if(k==='bufferSubData')return(_,offset,data)=>events.push({kind:'upload',buffer:bound,offset,data:[...data]});return(...args)=>events.push({kind:k,args});}});
const renderer=api.createRenderer({getContext:()=>gl}),instances=[{center:[1,.2,-.3],scale:.08,color:[.1,.2,.3,.4]}],args=[[1,0,0,0],[0,0,0],new Float32Array(16),new Float32Array(16)];
renderer.draw(instances,...args);assert.equal(events.filter(x=>x.kind==='upload').length,1);assert.deepEqual(events.find(x=>x.kind==='upload').data,[...new Float32Array([1,.2,-.3,.08,.1,.2,.3,.4])]);assert.equal(events.filter(x=>x.kind==='drawArraysInstanced').length,2);
const allocated=events.filter(x=>x.kind==='allocate').length;renderer.draw(instances,...args,{faces:false});assert.equal(events.filter(x=>x.kind==='allocate').length,allocated);assert.equal(events.filter(x=>x.kind==='upload').length,2);
const lights=[{center:[1,2,3],size:12,color:[.1,.2,.3,.4],phase:.5}];renderer.drawLights(lights,...args,1,1.5,.7);const upload=events.filter(x=>x.kind==='upload').at(-1);assert.deepEqual(upload.data,[...new Float32Array([1,2,3,18,.1,.2,.3,.4*.7,.5])]);const la=events.filter(x=>x.kind==='allocate').length;renderer.drawLights(lights,...args,2,1.5,.7);assert.equal(events.filter(x=>x.kind==='allocate').length,la);assert.deepEqual(events.filter(x=>x.kind==='depthMask').at(-1).args,[true]);
console.log('Papers reused instance/light buffer values, single upload and draw-state checks PASS');
{
  const selected={identities,parents,inquiryBodies:{},renderer:{V0}};
  api.setState(selected);
  const batch=renderer.inquiry('6H.0',.08,.08,720,1,.25);
  assert.equal(batch.tree.length,4096);assert.equal(batch.embers.length,5460);
  const initial=events.filter(e=>e.kind==='allocate').slice(-2);
  assert.equal(initial[0].data.length,4096*8);assert.equal(initial[1].data.length,5460*10);
  const before=events.length;
  renderer.draw(batch.tree,...args);
  renderer.drawLights(batch.embers,...args,1);
  const next=renderer.inquiry('6H.0',.09,.08,720,2,.75);
  assert.equal(next,batch);assert.equal(next.embers.params[3],2);
  assert(!events.slice(before).some(e=>e.kind==='allocate'||e.kind==='upload'));
  selected.inquiryBodies={};
  renderer.inquiry('6H.0',.09,.08,720,2,.75);
  assert.equal(events.slice(before).filter(e=>e.kind==='allocate').length,2);
  const small=renderer.inquiry('6H.0',.0012,3.2,390,1,.25);
  assert.equal(small.tree.length,1);assert.equal(small.embers.length,0);
  assert.equal(small.tree.buffer,initial[0].buffer);
}
console.log('Papers resident inquiry geometry, live uniforms and LOD/source invalidation PASS');
/* Encounter-relative LOD: same source organisms; no off-screen descendant rendering. */
const lod=load(),liveEntities=new Map(),liveRecords=[];
for(const [id,world] of [['S.visible',[0,0,0]],['S.offscreen',[500,0,0]]]){
  const entity={id,rank:'S',gene:'w',world};
  liveEntities.set(id,entity);liveRecords.push(entity);
}
const visibleState={records:liveRecords,identities:liveEntities,parents:new Map(),inquiryBodies:{},
  renderer:{V0},chamberFocus:{center:[0,0,0],scale:3},current:null};
lod.setState(visibleState);
const scoped=lod.populationBodies(1200,800,1,1,0,3.2);
assert.equal(scoped.considered,1,'only the visible rank-level background organism earns geometry');
assert.equal(scoped.leaves.length,1);
assert.equal(liveRecords.length,2,'unseen organism remains in local truth');
visibleState.chamberFocus.scale=1;
assert.equal(lod.populationBodies(1200,800).considered,2,'resting overview needs no extra viewport scan');
assert.equal(lod.populationInView([0,0,0],.02,1200,800,3.2,[1,0,0,0]),true);
assert.equal(lod.populationInView([100,0,0],.02,1200,800,3.2,[1,0,0,0]),false);
assert.equal(lod.populationInView([0,0,100],.02,1200,800,3.2,[1,0,0,0]),false);
const roots=new Map(),genealogy=new Map();
for(let i=0;i<4;i++)roots.set('S.'+i,{id:'S.'+i,rank:'S',gene:'w'});
for(let rank=1;rank<=10;rank++){
  const id=rank+'H.n',parent=rank===1?'S.0':(rank-1)+'H.n';
  roots.set(id,{id,rank:rank+'H',gene:'w'});genealogy.set(id,[parent,'S.1','S.2','S.3']);
}
visibleState.identities=roots;visibleState.parents=genealogy;visibleState.bodyTemplates=null;
lod.setState(visibleState);
const deepLeaves=[],deepLights=[];
lod.collectBody('10H.n',[0,0,0],10,3.2,720,deepLeaves,deepLights);
assert(deepLeaves.some(x=>x.id==='S.0'),'true rank-10 genealogy remains traversable beyond old fixed depth 8');
assert(deepLights.length>9);

const ink=load(),calls=[],tissueCanvas={dataset:{}},textCanvas={getBoundingClientRect:()=>({left:0,top:0})};
const tissueState={tissue:{draw(T){calls.push(T.length)}},tissueCanvas,textCanvas,tissueLive:false,mounted:true,
  environmentCanvas:{},canvas:{},tissueDpr:1,tissueLens:{x:30,y:30,r:10},tissueLetters:[]};
ink.setState(tissueState);
const glyphs=[{ch:'A',x:30,y:30},{ch:'B',x:300,y:300}],place=g=>({x:g.x,y:g.y,cx:g.x,cy:g.y});
ink.tissueGlyphs(glyphs,()=>true,place,5,1,()=>1);
assert.equal(tissueState.tissueLetters.length,1,'outside-lens glyphs are not instanced');
tissueState.tissueLens=null;tissueState.tissueLetters=[];
ink.tissueGlyphs(glyphs,()=>true,place,5,1,()=>1);
assert.equal(tissueState.tissueLetters.length,2,'without lens the same letters remain admissible');
tissueState.tissueLetters=[];ink.flushTissue({width:800,height:600});
assert.equal(calls.length,0,'idle overview avoids full-screen tissue pass');
assert.equal(ink.shader.composite().length,1,'unused tissue canvas is not uploaded to glass');
tissueState.tissueLetters=[{ch:'A'}];ink.flushTissue({width:800,height:600});
assert.equal(ink.shader.composite().length,2,'active tissue remains in the shared glass');
tissueState.tissueLetters=[];ink.flushTissue({width:800,height:600});
ink.flushTissue({width:800,height:600});
assert.deepEqual(calls,[1,0],'on exit the previous text clears exactly once');
assert.equal(ink.shader.composite().length,1,'the spent tissue texture is no longer composited');
console.log('Papers camera-relative LOD, rank-10 descent and bounded text-tissue compositing PASS');

module.exports={load,referenceDrift,referenceFlow,referenceCollect,near};

/* Papers is the second consumer: actual authored parts, complete range paging,
 * host-relative placement and lock lifecycle without a Descent mutation. */
{
  const reading=load(),Lens=require(process.argv[3]),box={left:120,top:40,width:480,height:600,right:600,bottom:640};
  const ctx={font:'',measureText:t=>({width:Array.from(t).length*7})};
  const state={mounted:true,host:{hidden:false,getBoundingClientRect:()=>box},current:{id:'S.authored'},transition:1,inner:null,stack:['parent'],localQ:[1,0,0,0],
    ui:{carrier:{x:0,y:60,w:480,h:540}},textCanvas:{dataset:{},getBoundingClientRect:()=>box,getContext:()=>ctx},wisdomPrepared:new Map()};
  const sourceText=Array.from({length:900},(_,i)=>'word'+i).join(' ');
  const B={id:'S.authored',verts:[{i:0,text:'w · Authored vertex'},{i:1,text:''}],edges:[{key:'wx',a:0,b:1,text:sourceText}],faces:[{key:'wxz',idx:[0,1,2],text:'A face actually earned by this source.'}]};
  const G={P:[{x:40,y:70},{x:260,y:80},{x:140,y:300},{x:180,y:160}],front:{wxz:true},mets:[]};
  reading.setState(state);reading.setLensAPI(Lens);
  reading.setPretext({prepareWithSegments:text=>({chars:Array.from(text)}),layoutNextLineRange:(p,c,w)=>c.segmentIndex>=p.chars.length?null:{start:c.segmentIndex,end:{segmentIndex:Math.min(p.chars.length,c.segmentIndex+Math.max(1,Math.floor(w/7))),graphemeIndex:0}},materializeLineRange:(p,r)=>({text:p.chars.slice(r.start,r.end.segmentIndex).join(''),width:(r.end.segmentIndex-r.start)*7})});
  const before=clone({inner:state.inner,stack:state.stack,localQ:state.localQ,current:state.current});
  reading.syncPaperLens(B,G);assert.equal(Lens.resolveTargets().length,3,'missing authored vertex is not replaced by invented content');
  assert.equal(state.lensReading,undefined,'offering parts does not acquire their readable layout');
  const target=[...state.lensParts.values()].find(p=>p.kind==='edge'),resolved=Lens.resolveTargets(target.id).find(t=>t.id===target.id);
  assert.equal(resolved.cx,box.left+150);assert.equal(resolved.cy,box.top+75);
  const page=state.lensReading;assert.match(page.font,/ monospace$/);assert.ok(page.pages>1);assert.equal(page.lines.map(l=>l.text).join(''),sourceText,'no fixed row budget drops authored text');
  assert.ok(page.frame.left>=box.left&&page.frame.top>=box.top+60,'UI carrier is converted from host-local coordinates');
  assert.ok(page.frame.left+page.frame.width<=box.right&&page.frame.top+page.frame.height<=box.bottom);
  assert.ok(page.lines.every(l=>l.width<=page.width-2*page.pad));
  const delivered=[];for(let i=0;i<page.pages;i++){delivered.push(...page.lines.slice(page.page*page.rows,(page.page+1)*page.rows).map(l=>l.text));reading.paperLensPage(1)}
  assert.equal(delivered.join(''),sourceText);assert.equal(reading.paperLensPage(1),false);reading.paperLensPage(-Infinity);assert.equal(page.page,0);
  assert.deepEqual(clone({inner:state.inner,stack:state.stack,localQ:state.localQ,current:state.current}),before,'contact and pagination do not navigate, rotate or mutate inquiry');
  assert.equal(reading.paperLensReady({round:1,hx:40,hy:40},page),false,'prior representation stays valid while the drop is still growing');
  assert.equal(reading.paperLensReady({round:0,hx:page.width/2,hy:page.height/2},page),true);
  reading.setLens(()=>({x:300,y:200,r:40,hx:100,hy:40,round:0,corner:10,lock:{id:target.id,kind:'body'}}));
  const local=reading.lensLocal(box);assert.equal(local.x,180);assert.equal(local.y,160);assert.equal(local.hx,100);assert.equal(local.lock.id,target.id);
  assert.equal(reading.inLens(local,local.x+90,local.y),true);assert.equal(reading.inLens(local,local.x+100,local.y+40),false,'interaction follows rounded geometry rather than a lost circle radius');
  const nodes={p:{textContent:''},small:{textContent:''}};state.lensReader={hidden:true,dataset:{},querySelector:s=>nodes[s]};state.tissueLetters=[];
  Object.assign(ctx,{save(){},restore(){},setTransform(){},beginPath(){},roundRect(){},arc(){},clip(){},fillText(){}});
  const shape={x:page.frame.left+page.width/2-box.left,y:page.frame.top+page.height/2-box.top,hx:page.width/2,hy:page.height/2,round:0,corner:page.pad,r:Math.min(page.width,page.height)/2};
  reading.drawPaperLens(ctx,shape,target,{width:box.width,height:box.height},1);
  assert.equal(nodes.p.textContent,sourceText,'assistive reading retains the complete admitted original');
  assert.equal(state.lensReader.hidden,false);assert.ok(state.tissueLetters.length>0);
  assert.equal(state.tissueLetters.map(g=>g.ch).join(''),page.lines.slice(0,page.rows).map(l=>l.text).join('').replace(/ /g,''),'the current page becomes actual bare letter bodies in the existing tissue plane');
  assert.ok(state.tissueLetters.every(g=>g.fat===0&&g.reading),'the contacted fine representation is readable rather than inflated tissue');
  reading.paperLensPage(Infinity);state.readingChrome=[{x:0,y:60,w:480,h:220}];
  let flowed=reading.paperLensReading(target);assert.equal(flowed.page,flowed.pages-1,'End survives a newly occupied part of the same carrier');
  assert.equal(flowed.lines.map(l=>l.text).join(''),sourceText,'occupied-space reflow retains every authored character');
  reading.paperLensPage(-Infinity);state.readingChrome=[];
  flowed=reading.paperLensReading(target);assert.equal(flowed.page,0,'Home survives the carrier becoming free again');
  reading.paperLensPage(1);state.readingChrome=[{x:0,y:60,w:480,h:180}];
  flowed=reading.paperLensReading(target);assert.equal(flowed.page,1,'ordinary continuation does not reset to the first page during reflow');
  reading.paperLensPage(Infinity);const different=reading.paperLensReading({...target,text:'Another authored part.'});
  assert.equal(different.page,0,'a different authored reading never inherits the previous End intent');
  state.readingChrome=[];reading.paperLensReading(target);
  G.P[0].x+=20;G.P[1].x+=20;reading.syncPaperLens(B,G);assert.equal(Lens.resolveTargets(target.id).find(t=>t.id===target.id).cx,box.left+170,'offered identity follows the moving body');
  G.front.wxz=false;reading.syncPaperLens(B,G);assert.equal(Lens.resolveTargets().length,2,'a vanished face withdraws');
  state.current=null;assert.equal(Lens.resolveTargets().length,0);reading.withdrawPaperLens();assert.equal(Lens.resolveTargets().length,0);
  state.current={id:'S.authored'};state.ui.carrier.h=8;assert.equal(reading.paperLensReading(target).ready,false,'no unreadable tiny-screen substitute is fabricated');
  console.log('Papers authored lens offers, full-text continuation, relocation, geometry and semantic non-mutation PASS');
}
/* A foreshortened edge never becomes a viewport-sized sentence. The full
 * authored text remains separate from this geometric material budget. */
for(const length of [.001,.1,2,30,300,1200])for(const width of [1,30,600,12000]){
 const edge={glyphs:[],bounds:{x0:-width/2,x1:width/2,y0:-10,y1:40}},m=api.edgeMaterial(edge,length);
 assert(m.scale>0&&m.scale<=1);assert((width+12)*m.scale<=length*.92+1e-8);assert.equal(m.half,length*.46);
}
assert(api.faceReading([{x:0,y:0},{x:300,y:0},{x:150,y:250}]));
assert(!api.faceReading([{x:0,y:0},{x:300,y:0},{x:150,y:2}]));
assert(!api.faceReading([{x:0,y:0},{x:30,y:0},{x:15,y:25}]));
{
const shadow=JSON.parse(fs.readFileSync(path.join(__dirname,'public/papers-shadow/current.json'))).snapshot,projection=shadow.projection;
const field={path:'x',get container(){return this.path},descendTo(path){if(!path.startsWith(this.path))return false;this.path=path;return true},ascend(){this.path=this.path.slice(0,-1);return true}};
const tour=load(source,field),built=tour.buildRecords(projection,tour.fieldProjection(projection).root),identities=tour.identityIndex(projection),parents=tour.parentIndex(projection),before=JSON.stringify(shadow);
const label={textContent:'',classList:{add(){},remove(){}}},canvas={dataset:{},getBoundingClientRect:()=>({width:390,height:844})};
const ts={structure:built.structure,records:built.records,recordById:new Map(built.records.map(r=>[r.id,r])),identities,parents,inquiryBodies:shadow.inquiry.bodies,projection,shadowApplied:true,canvas,label,renderer:{V0},chamberPath:'x',chamberFocus:{center:[0,0,0],scale:1},tutorialButton:{},textCanvas:{getContext:()=>({measureText:()=>({width:6})})},wisdomPrepared:new Map(),current:null,stack:[],transition:0};tour.setState(ts);
const eligible=tour.tutorialCandidates();assert(eligible.length>=2,'current public population must supply multiple actual rank-4 witnesses');
const visited=[];
for(let repeat=0;repeat<2;repeat++){
 assert(tour.startTutorial(0));visited.push(ts.tutorial.specimen);assert.equal(field.container,ts.recordById.get(ts.tutorial.specimen).locus);
 for(let time=5600;time<=72800&&ts.tutorial;time+=5600){tour.tutorialStep(time);if(ts.current){tour.ensureBeing(identities.get(ts.current.id),390);ts.transition=1;}}
 assert.equal(ts.tutorial,null);assert.equal(ts.current,null);assert.equal(ts.chamberPath,'x');assert.equal(field.container,'x');
}
assert.notEqual(...visited);assert.equal(JSON.stringify(shadow),before,'teaching must not mutate source-owned semantic truth');
const metSpecimen=eligible.find(rec=>shadow.inquiry.bodies[rec.id]?.metabolites?.some(m=>m&&(m.title||m.compression||m.text)));assert(metSpecimen);
assert(tour.startTutorial(0));ts.tutorial.specimen=metSpecimen.id;tour.tutorialStep(5600);tour.ensureBeing(identities.get(metSpecimen.id),390);ts.transition=1;
ts.tutorial.step=4;ts.tutorial.at=0;tour.tutorialStep(5600);
const met=shadow.inquiry.bodies[metSpecimen.id].metabolites.find(m=>m&&(m.title||m.compression||m.text));
assert.equal(ts.inner.key,metSpecimen.id+'·'+(typeof met.id==='string'&&met.id.trim()?met.id.trim():'M1'),'tutorial selects the actual metabolight identity');tour.stopTutorial();
const cached=tour.tutorialCandidates();
assert.equal(tour.tutorialCandidates(),cached);
const previousBodies=ts.inquiryBodies;ts.inquiryBodies={};
assert.equal(tour.tutorialCandidates().length,0);ts.inquiryBodies=previousBodies;
assert.equal(tour.tutorialCandidates().length,cached.length);
const saved=ts.records;ts.records=[];assert.deepEqual(clone(tour.tutorialCandidates()),[]);assert.equal(tour.startTutorial(),false);ts.records=saved;
console.log('Papers live endpoint material, facing/size gates and two actual rank-4 recursive tutorial/return witnesses PASS',JSON.stringify({eligible:eligible.length,visited}));

}

{const glyphs=Array.from({length:4000},(_,i)=>({ch:String(i)})),edge={glyphs,unravel:0,weave:0};
assert(api.foldedEdgeGlyphs(edge,80,1).length<=80);assert.equal(edge.glyphs.length,4000);
edge.weave=.2;assert.equal(api.foldedEdgeGlyphs(edge,80,1),glyphs,'opening restores every authored glyph; the source words never change');}

/* Bounded overview snack: actual public Source/Holon identities acquire and
 * follow the shared lock, without entering inquiry or changing chamber state. */
{
 const a=load(),Lens=require(process.argv[3]),projection=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json'))),root=a.fieldProjection(projection).root,built=a.buildRecords(projection,root),identities=a.identityIndex(projection),parents=a.parentIndex(projection),chosen=[built.records.find(r=>identities.get(r.id).kind==='source'),built.records.find(r=>identities.get(r.id).kind==='holon')];
 assert(chosen.every(Boolean));
 for(const [width,height]of [[390,844],[1280,800]]){
  const box={left:30,top:20,width,height,right:30+width,bottom:20+height},s={mounted:true,host:{hidden:false},records:chosen,recordById:new Map(chosen.map(r=>[r.id,r])),identities,parents,renderer:{V0},current:null,chamberPath:'',chamberFocus:{center:[0,0,0],scale:1},orgSim:{bodies:new Map(chosen.map((r,i)=>[r.id,{p:[(i?1:-1)*.05,0,0]}]))}};
  a.setState(s);a.setLensAPI(Lens);const before=JSON.stringify(projection);a.syncOverviewLens(box,1000);
  const targets=Lens.resolveTargets();assert.equal(targets.length,2);assert(targets.every(t=>t.kind==='body'));
  const sourceTarget=targets.find(t=>t.id.endsWith(encodeURIComponent(chosen[0].id))),home={id:'home',kind:'hud',layer:'hud',cx:width/2,cy:height-30,hx:60,hy:30},view={w:width+60,h:height+40},drop=Lens.create(home,view);
  for(const rec of chosen){
   const target=Lens.resolveTargets().find(t=>t.id.endsWith(encodeURIComponent(rec.id)));Lens.lockTo(drop,target);
   for(let frame=0;frame<120;frame++){s.orgSim.bodies.get(rec.id).p[0]+=.0003;a.syncOverviewLens(box,1000+frame*16);Lens.step(drop,home,1/60,view,null,Lens.resolveTargets(target.id).find(t=>t.id===target.id));}
   assert.equal(drop.lock.id,target.id);assert.equal(s.current,null);assert.equal(s.chamberPath,'');assert.equal(JSON.stringify(projection),before);
   const now=Lens.resolveTargets(target.id).find(t=>t.id===target.id);assert.notEqual(now.cx,target.cx);assert(Math.abs(drop.x-now.cx)<20,'drop did not follow '+rec.id);
  }
  s.orgSim.bodies.get(chosen[0].id).p[0]=100;a.syncOverviewLens(box,4000);assert(Lens.resolveTargets(sourceTarget.id).find(t=>t.id===sourceTarget.id).pending,'projection loss withdrew a live identity');
  s.records=[chosen[1]];a.syncOverviewLens(box,4200);assert(!Lens.resolveTargets().some(t=>t.id===sourceTarget.id),'source removal retained an offer');
  s.current={id:chosen[1].id};a.syncOverviewLens(box,4400);assert.equal(Lens.resolveTargets().length,0,'entered inquiry retained overview offers');
  s.current=null;s.records=chosen;a.syncOverviewLens(box,4500);a.withdrawOverviewLens();assert.equal(Lens.resolveTargets().length,0);
 }
 console.log('Papers overview actual Source/Holon offers, moving shared softlock, pending projection, lifetime and unchanged navigation/source PASS');
}

/* The same contacted identity survives entry; part changes never mint a new body. */
{
 const a=load(),Lens=require(process.argv[3]),projection=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json'))),built=a.buildRecords(projection,a.fieldProjection(projection).root),identities=a.identityIndex(projection),parents=a.parentIndex(projection);
 const chosen=[built.records.find(r=>identities.get(r.id).kind==='source'),built.records.find(r=>identities.get(r.id).kind==='holon')];
 for(const [width,height] of [[390,844],[1280,800]])for(const rec of chosen){
  const box={left:10,top:20,width,height,right:10+width,bottom:20+height},label={textContent:'',classList:{add(){},remove(){}}},ctx={measureText:()=>({width:7})};
  const s={mounted:true,host:{hidden:false},canvas:{getBoundingClientRect:()=>box,dataset:{}},textCanvas:{getBoundingClientRect:()=>box,getContext:()=>ctx},label,records:[rec],recordById:new Map([[rec.id,rec]]),identities,parents,renderer:{V0},current:null,chamberPath:rec.locus,chamberFocus:{center:[0,0,0],scale:1},orgSim:{bodies:new Map([[rec.id,{p:[0,0,0]}]])}};
  const home={id:'home',kind:'hud',layer:'hud',cx:width/2,cy:height-30,hx:60,hy:30},view={w:width+20,h:height+40},drop=Lens.create(home,view);
  const bridge={...Lens,snapshot:()=>({lens:{...Lens.geometry(drop,null),lock:drop.lock}})};a.setState(s);a.setLensAPI(bridge);a.syncOverviewLens(box,1000);
  const target=Lens.resolveTargets().find(t=>t.id.endsWith(encodeURIComponent(rec.id)));assert(target);Lens.lockTo(drop,target);
  const original=a.overviewBodyProjection(rec,box,1000),truth=JSON.stringify(rec);a.updateOverviewApproach(1000);for(let i=1;i<=90;i++)a.updateOverviewApproach(1000+i*16);
  const approached=a.overviewBodyProjection(rec,box,2440);assert(approached.scale>original.scale,'contacted body grows perceptually into the drop');assert.deepEqual(clone(approached.center),clone(original.center));assert.equal(a.shader.focus(),null,'overview approach does not zoom the enclosing field');assert.equal(JSON.stringify(rec),truth,'source body and its physical state remain unchanged');
  assert(a.openGlobal(rec.id,width,2440));assert.equal(s.current.entryScale,approached.scale,'entry begins with the same drawn body extent');
  const entryDepth=s.current.entryDepth,entryRatio=s.current.entryScale/entryDepth;assert(Math.abs(a.currentDisplayScale(a.cameraZ())-s.current.entryScale)<1e-9);
  for(const t of [0,.25,.5,.75,1])for(const cam of [.014,.05,.5,3.2]){s.transition=t;const depth=Math.max(1e-6,cam);const projected=a.currentDisplayScale(cam)/depth;assert(projected<=Math.max(entryRatio,s.current.scale/depth)+1e-9,'independent transition clocks cannot balloon the body projection');}
  s.transition=0;a.syncOverviewLens(box,2450);assert.equal(s.lensBodyId,target.id);assert(Lens.resolveTargets().some(t=>t.id===target.id));
  for(let frame=0;frame<10;frame++)Lens.step(drop,home,1/60,view,null,Lens.resolveTargets(target.id).find(t=>t.id===target.id));
  assert.equal(drop.lock.id,target.id,'entry retained same body lock');
  s.inner={kind:'edge',key:'wx'};s.lensParts=new Map([['part',{id:'part',kind:'edge',key:'wx',text:'authored edge',point:{x:90,y:120}}]]);
  const part=a.liveOverviewLensPart(target.id);assert.equal(part.id,target.id);assert.equal(part.text,'authored edge');assert.equal(part.point.x,90);
  s.lensParts.clear();assert.equal(a.liveOverviewLensPart(target.id),null,'unavailable selected tissue is pending, not replaced with invented text');
  assert(Lens.resolveTargets(target.id).find(t=>t.id===target.id).pending);
  s.current=null;s.inner=null;a.syncOverviewLens(box,2000);assert(Lens.resolveTargets().some(t=>t.id===target.id));a.withdrawOverviewLens();
 }
 console.log('Papers actual Source/Holon projected approach, entry identity, tissue selection and pending contact PASS');
}

/* A slow drop must settle on the real reading before the next tour step. */
{
 const a=load(),lease={},target='organism:papers|overview|S.wait',rect={left:0,top:0,width:390,height:844,right:390,bottom:844};
 const ctx={measureText:t=>({width:[...t].length*7})};let drop={x:195,y:350,hx:20,hy:20,r:20,round:1,lock:{id:target,kind:'body'}};
 const state={mounted:true,host:{hidden:false,getBoundingClientRect:()=>rect},canvas:{getBoundingClientRect:()=>rect},textCanvas:{getBoundingClientRect:()=>rect,getContext:()=>ctx},ui:{carrier:{x:0,y:60,w:390,h:700}},wisdomPrepared:new Map(),current:{id:'S.wait',entryWorld:[0,0,0],cameraFrom:3.2,cameraTo:1},lensBodyId:target,lensBodyOrganism:'S.wait',inner:null,transition:1,identities:new Map([['S.wait',{id:'S.wait',kind:'source',title:'Real'}]]),inquiryBodies:{'S.wait':{}},being:{verts:[{i:0,text:'authored'}]},renderer:{V0},localQ:[1,0,0,0],tutorial:{lease,step:0,at:0,copy:'',readyAt:0}};
 a.setState(state);a.setLensAPI({playbackActive:t=>t===lease});a.setLens(()=>drop);a.setPretext({prepareWithSegments:t=>({chars:[...t]}),layoutNextLineRange:(p,c,w)=>c.segmentIndex>=p.chars.length?null:{start:c.segmentIndex,end:{segmentIndex:Math.min(p.chars.length,c.segmentIndex+Math.max(1,Math.floor(w/7))),graphemeIndex:0}},materializeLineRange:(p,r)=>({text:p.chars.slice(r.start,r.end.segmentIndex).join(''),width:(r.end.segmentIndex-r.start)*7})});
 a.tutorialStep(12000);assert.equal(state.tutorial.step,0,'elapsed time cannot skip an unsettled drop');
 const reading=a.paperLensReading(a.liveOverviewLensPart(target));drop={...drop,hx:reading.width/2,hy:reading.height/2,round:0};a.tutorialStep(15000);assert.equal(state.tutorial.step,0,'the reading interval starts on readiness');
 a.tutorialStep(18000);assert.equal(state.tutorial.step,0);a.tutorialStep(25000);assert.equal(state.tutorial.step,1,'advance after actual contact and the reading interval');
 console.log('Papers guided reading waits for the same actual lens to settle PASS');
}
{
 const a=load(),target='organism:papers|overview|S.prior',reader={hidden:false},s={mounted:true,host:{hidden:false},current:null,lensReader:reader,lensReading:{id:target},overviewContacts:new Map([[target,{id:target,kind:'overview',text:'actual'}]])};
 a.setState(s);a.setLensAPI({withdraw(){},snapshot:()=>({lens:{lock:null}})});a.withdrawPaperLens();
 assert.equal(reader.hidden,true,'an unlocked return cannot leave stale accessible reading on the overview');assert.equal(s.lensReading,null);
 console.log('Papers unlocked return clears stale reading PASS');
}

/* One Escape resolves one truthful local level and preserves the physical lock. */
{
 const field={path:'x',get container(){return this.path},descendTo(path){this.path=path;return true},ascend(){this.path=this.path.slice(0,-1);return true}};
 const a=load(source,field),lock={id:'organism:papers|overview|S.actual',kind:'body'},lens={snapshot:()=>({lens:{lock}})};
 const s={mounted:true,host:{hidden:false},canvas:{dataset:{}},label:{classList:{remove(){}}},current:{id:'S.actual'},inner:{kind:'edge',key:'wx'},stack:[],transition:1,closing:false,chamberPath:'x',backgroundPassage:1};
 a.setState(s);a.setLensAPI(lens);assert(a.canEscape());assert(a.escape());assert.equal(s.inner,null,'first return closes selected tissue');assert(s.current);assert.equal(lock.id,'organism:papers|overview|S.actual');
 assert(a.escape());assert(s.closing,'second return closes the current body');const started=s.transitionStart;assert(a.escape());assert.equal(s.transitionStart,started,'repeated Escape cannot restart an in-flight close');
 a.updateTransition(started+1000);assert.equal(s.current,null);assert.equal(lock.id,'organism:papers|overview|S.actual');
 assert(a.escape());assert.equal(s.chamberPath,'');assert.equal(field.container,'');assert.equal(a.canEscape(),false,'local root yields enclosing return');
 s.mounted=false;assert.equal(a.escape(),false,'inactive owner cannot consume input');
 console.log('Papers Escape returns tissue, body and chamber one level at a time with stable lock PASS');
}
{
 const events={},field={path:'x',get container(){return this.path},descendTo(path){this.path=path;return true},ascend(){this.path=this.path.slice(0,-1);return true}};
 const canvas={dataset:{},addEventListener(name,fn){events[name]=fn},getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})};
 const document={createElement:()=>({setAttribute(){},append(){},hidden:false})};
 const raised=[];class CustomEvent{constructor(type,options){this.type=type;this.detail=options.detail}}
 const a=load(source,field,{document,addEventListener(){},dispatchEvent:e=>raised.push(e),CustomEvent});
 const s={mounted:true,host:{hidden:false,append(){}},canvas,records:[],recordById:new Map(),structure:{addresses:[]},current:null,stack:[],chamberPath:'x',inner:null,transition:1,backgroundDrag:true,clickContacts:[]};
 a.setState(s);a.attachInput();
 const click=()=>{const e={button:0,pointerId:3,clientX:1,clientY:1,preventDefault(){},stopImmediatePropagation(){}};events.pointerdown(e);events.pointerup(e)};
 click();assert.equal(s.chamberPath,'x','empty contact keeps the Papers chamber');
 click();events.dblclick({clientX:1,clientY:1,preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(raised.at(-1).type,'sss:outside-doubleclick');assert.equal(raised.at(-1).detail.id,'organism:papers');
 assert(a.escape());assert.equal(s.chamberPath,'','the local return still ascends the chamber');
 s.chamberPath='x';const before=raised.length;
 const touch={button:0,pointerId:4,pointerType:'touch',isPrimary:true,clientX:1,clientY:1,timeStamp:100,preventDefault(){},stopImmediatePropagation(){}};
 events.pointerdown(touch);events.pointerup(touch);assert.equal(raised.length,before);
 touch.timeStamp=250;events.pointerdown(touch);events.pointerup(touch);
 assert.equal(raised.length,before+1);assert.equal(raised.at(-1).type,'sss:outside-doubleclick');
 events.dblclick(touch);assert.equal(raised.length,before+1,'synthetic dblclick must not repeat touch return');
 s.current={id:'S.actual'};s.stack=[];s.closing=false;s.beingGeo=null;s.transition=0;
 click();assert.equal(s.closing,false,'empty contact does not close the selected body');
 assert(a.escape());assert.equal(s.closing,true,'the local return still closes the selected body');
 console.log('Papers empty contacts stay put; the shared local return preserves chamber and body passage PASS');
}

/* Contact outranks an overlapping neighbour only while the real body is projected. */
for(const [width,height] of [[390,844],[1280,800]]){
 const field={path:'',get container(){return this.path},descendTo(p){if(!p.startsWith(this.path))return false;this.path=p;return true},ascend(){this.path=this.path.slice(0,-1);return true}};
 const a=load(source,field),projection=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json'))),built=a.buildRecords(projection,a.fieldProjection(projection).root),identities=a.identityIndex(projection),parents=a.parentIndex(projection),body=built.records.find(r=>r.locus.length===1&&identities.get(r.id).kind==='source'),other=built.records.find(r=>r.id!==body.id);
 const rect={left:0,top:0,width,height,right:width,bottom:height},target='organism:papers|overview|'+encodeURIComponent(body.id),lock={id:target,kind:'body'},point={x:width/2,y:height/2,r:10},drop={x:point.x,y:point.y,hx:50,hy:50,r:50,round:1,lock};
 const s={mounted:true,host:{hidden:false},canvas:{dataset:{},getBoundingClientRect:()=>rect},textCanvas:{getBoundingClientRect:()=>rect},label:{classList:{add(){},remove(){}}},structure:built.structure,records:[other,body],recordById:new Map([[other.id,other],[body.id,body]]),identities,parents,renderer:{V0},current:null,chamberPath:'',chamberFocus:{center:[0,0,0],scale:1},orgSim:{bodies:new Map([[other.id,{p:[0,0,0]}],[body.id,{p:[0,0,0]}]])},overviewContacts:new Map([[target,{id:target,kind:'overview',key:body.id,point,rect}]])};
 a.setState(s);a.setLens(()=>drop);a.setLensAPI({snapshot:()=>({lens:drop})});
 assert.equal(a.hitGlobal(point.x,point.y,width,height,1),body.id,'locked real contact beats an overlapping earlier neighbour');
 assert.equal(a.hitGlobal(0,0,width,height,1),'','outside the drop cannot select a body');
 s.overviewContacts.get(target).point=null;assert.equal(a.hitGlobal(point.x,point.y,width,height,1),'','an unprojected offered body remains pending, never selects its neighbour');
 s.overviewContacts.get(target).point=point;s.recordById.delete(body.id);assert.equal(a.hitGlobal(point.x,point.y,width,height,1),'','a removed identity cannot be selected');s.recordById.set(body.id,body);
 const found=a.hitGlobal(point.x,point.y,width,height,1);assert(a.enterOverviewTarget(found,width,100));assert.equal(s.chamberPath,body.locus);assert.equal(s.current,null,'root follows the real chamber before entering');assert.equal(lock.id,target);
 assert(a.enterOverviewTarget(a.hitGlobal(point.x,point.y,width,height,101),width,101));assert.equal(s.current.id,body.id);assert.equal(s.lensBodyId,target,'chamber entry preserves the same source identity');
 s.transition=1;s.inner={kind:'edge',key:'wx'};s.lensParts=new Map([['edge',{id:'edge',kind:'edge',key:'wx',text:'actual tissue',point}]]);
 assert.equal(a.livePaperLensPart(target).text,'actual tissue');assert.equal(s.current.id,body.id);assert.equal(lock.id,target,'inquiry selection retains contacted body identity');
 s.current=null;s.chamberPath='';field.path='';a.setLens(()=>null);assert.equal(a.hitGlobal(point.x,point.y,width,height,102),other.id,'without a lock ordinary projected geometry is unchanged');
 console.log('Papers projected contact beats overlap; root/chamber/inquiry identity, outside and pending refusal PASS',width,height);
}

/* Canvas2D honors the same near plane as the real shared camera. */
{
 const a=load(),clip=(p,closed=true)=>clone(a.clipCameraPlane(p,3.2,.1,closed));
 assert.deepEqual(clip([[0,0,3.2],[1,0,3.3],[0,1,4]]),[],'fully behind near plane is not drawn');
 const tri=clip([[0,0,2.9],[1,0,3.3],[0,1,3.3]]);assert.equal(tri.length,3);assert(tri.every(p=>3.2-p[2]>=.1-1e-12));assert(tri.some(p=>Math.abs(p[2]-3.1)<1e-12));
 const line=clip([[0,0,2.9],[1,0,3.3]],false);assert.equal(line.length,2);assert(Math.abs(line[1][2]-3.1)<1e-12);assert.deepEqual(clip([[0,0,3.2],[1,0,3.3]],false),[]);
 const events=[],ctx={save(){},restore(){},setTransform(){},beginPath(){},moveTo(x,y){events.push(['move',x,y])},lineTo(x,y){events.push(['line',x,y])},closePath(){},fill(){events.push(['fill'])},stroke(){},arc(){}};
 const canvas={width:800,height:600,clientWidth:800,clientHeight:600,getContext:()=>ctx,getBoundingClientRect:()=>({width:800,height:600})};a.setState({sharedFrame:{scale:1}});const renderer=a.createFlatRenderer(canvas);
 renderer.draw([{center:[0,0,5],scale:.1,color:[1,1,1,1]}],[1,0,0,0],[0,0,0],null,null);assert.equal(events.length,0,'behind-camera tetrahedron paints no faces or edges');
 renderer.draw([{center:[0,0,3.08],scale:.2,color:[1,1,1,1]}],[1,0,0,0],[0,0,0],null,null);assert(events.length&&events.every(e=>e.slice(1).every(Number.isFinite)),'crossing geometry clips to finite actual near-plane projection');
 console.log('Papers Canvas2D camera-near clipping of actual faces, edges and behind-camera geometry PASS');
}

/* A real compass can cover the former preferred 1T/ORIGIN boundary point.
 * Occupying that point must expose a different free boundary, not a hidden
 * clickable label or a detached screen-space replacement. */
for(const width of [390,1280]){
 const a=load(),rect={width,height:844},points=[{x:30,y:180},{x:width-30,y:320},{x:width*.45,y:720},{x:width*.52,y:450}],before=JSON.stringify(points);
 for(const side of [1,-1]){
  const old=a.bodyDoorPoint(points,rect,side);assert(old,'an unobstructed real boundary exists');
  const occupied={x:old.x-25,y:old.y-25,w:50,h:50},next=a.bodyDoorPoint(points,rect,side,[occupied]);
  assert(next,'another actual boundary remains reachable');
  assert(next.x+12<=occupied.x||next.x-12>=occupied.x+occupied.w||next.y+12<=occupied.y||next.y-12>=occupied.y+occupied.h,'door glyph/contact must clear measured chrome');
  assert.notDeepEqual(clone(next),clone(old),'the covered point is not reused');
  assert.equal(a.bodyDoorPoint(points,rect,side,[{x:0,y:0,w:width,h:844}]),null,'no visible boundary means no fabricated door');
 }
 assert.equal(JSON.stringify(points),before,'door placement cannot move source geometry');
}
console.log('Papers actual boundary doors avoid occupied chrome, retain geometry and refuse a fully covered carrier PASS');

{
 const a=load(),bounds={x:0,y:0,w:390,h:844},chrome=[{x:0,y:0,w:390,h:180},{x:290,y:390,w:100,h:250},{x:0,y:650,w:390,h:70}],copy=JSON.stringify(chrome);
 assert.deepEqual(clone(a.paperReadingRegion(bounds,[])),bounds,'an unoccupied carrier retains its exact extent');
 const r=a.paperReadingRegion(bounds,chrome);
 assert.deepEqual(clone(r),{x:0,y:180,w:290,h:470},'actual narrow reading uses the full free column beside the compass');
 for(const b of chrome)assert(!(r.x<b.x+b.w&&r.x+r.w>b.x&&r.y<b.y+b.h&&r.y+r.h>b.y),'no reading rectangle may intersect occupied chrome');
 const blocked=a.paperReadingRegion(bounds,[bounds]);assert.equal(blocked.w*blocked.h,0,'fully occupied carrier does not fabricate reading space');
 const changed=a.paperReadingRegion(bounds,[...chrome,{x:0,y:180,w:290,h:470}]);assert(changed.w*changed.h<r.w*r.h,'newly occupied space invalidates the former extent');
 assert.equal(JSON.stringify(chrome),copy,'layout cannot move shared or owner chrome');
}
console.log('Papers free reading rectangles preserve carrier/chrome geometry and refuse a fully occupied carrier PASS');

{
 const a=load(),base=[{x:0,y:0,w:390,h:180}],rect={left:17,top:23},box={left:147,top:283,width:80,height:24},door={hidden:false,getBoundingClientRect:()=>box};
 a.setState({originButton:door});const chrome=a.paperReadingChrome(rect,base);
 assert.equal(chrome.length,2);assert.deepEqual(clone(chrome[1]),{x:122,y:252,w:96,h:40});
 assert.equal(a.paperReadingChrome(rect,base),chrome,'stable actual door geometry reuses its allocation');
 box.left+=10;assert.notEqual(a.paperReadingChrome(rect,base),chrome,'moving door invalidates only the reading extent');
 assert.equal(base.length,1,'the boundary-placement chrome never contains the origin door itself');
 door.hidden=true;assert.equal(a.paperReadingChrome(rect,base),base,'a hidden door does not consume reading space');
 a.setState({});assert.equal(a.paperReadingChrome(rect,base),base,'non-Source reading retains the exact existing occupied extents');
}
console.log('Papers visible origin door reserves reading space without repelling its own boundary placement PASS');

{
 const a=load(),p={event_id:'A',groups:{w:[{id:'p',title:'first'}]},phenotype:{}};
 const state={canvas:{dataset:{}},textCanvas:{dataset:{}}};a.setState(state);
 assert(a.applyProjection(p));
 const prior=state.records,keys=state.identities,ink=state.wisdomPrepared;
 assert(a.applyProjection(p));
 assert.equal(state.records,prior);assert.equal(state.identities,keys);assert.equal(state.wisdomPrepared,ink);
 p.event_id='B';assert(a.applyProjection(p));assert.notEqual(state.records,prior);
 const revised=state.records;assert(a.applyProjection({...p}));assert.notEqual(state.records,revised);
 const replacement=state.records;assert(a.applyProjection(state.projection,'C'));
 assert.notEqual(state.records,replacement);assert.equal(state.shadowHome,'C');
}
