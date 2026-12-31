'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const H=require('./site-holon.js'),N=require('../y/yw/navigation-physiology.js'),UI=require('../w/wy/ui-grid.js'),RH=require('./representation-handoff.js');
const Membrane=require('../w/wy/membrane-grid.js'),membraneState=require('../w/wy/membrane-grid.json'),navigatorState=require('../w/wy/navigator-grid.json');
const runtimeSource=fs.readFileSync(process.env.RUNTIME_SOURCE||path.join(__dirname,'display-runtime-v2.js'),'utf8');
const fieldSource=fs.readFileSync(path.join(__dirname,'../w/wz/locus-shader.js'),'utf8');
const ids=['organism:origin','organism:branch','organism:nested','organism:plain'];
const atom=noun=>({noun,children:{}});
const anatomy=noun=>({noun,children:{w:atom('W'),x:atom('X'),z:atom('Z'),y:atom('Y')}});
function boot(version=1,hash='',insets={},feedKinds={},renderKinds={},holdFold=false,lens=null,bounded=false,preparations={},openingFeeds={}){
  const membrane=Membrane.create(membraneState,navigatorState);
  const calls=new Map(),sources=new Map(),projected=new Map(),renders=[],unmounts=[],options=new Map(),pulses=new Map(),collected=[];
  const events=new Map(),elements=new Map(),history=[],swaps=[],arrivals=[],fetches=[],held=[],ascents=[];
  const heldFolds=[],approaches=[],foldLayer={dataset:{fold:'open'},hidden:true};let foldBusy=false;
  const fold=holdFold==='real'?require('../y/yz/site-fold.js').createFold(foldLayer,{reduced:true}):{get busy(){return foldBusy},swap(fn,details){swaps.push(details);details.onClosing?.(380);if(!holdFold)return fn();foldBusy=true;return new Promise((resolve,reject)=>heldFolds.push(()=>{try{resolve(fn())}catch(error){reject(error)}finally{foldBusy=false}}))}};
  const element=()=>({hidden:true,dataset:{},attrs:{},style:{setProperty(k,v){this[k]=v},getPropertyValue(k){return this[k]||''}},replaceChildren(){},addEventListener(name,fn){this[name]=fn},setAttribute(name,value){this.attrs[name]=value}});
  const spec={interlocutors:ids.map(id=>({id,local_scope:id==='organism:origin'?'main':id,shader:{palette:[.4,.7,.9]},manifestation:{background_inspect:id==='organism:origin'}})),mounts:ids.map((id,i)=>({interlocutor:id,scope:'main',address:['','w','wx','y'][i]}))};
  const input=Object.fromEntries(ids.map(id=>[id,{sourceMarker:id,version,root:anatomy('source '+id)}]));
  const grids=Object.fromEntries(ids.map(id=>[id,{schema:UI.SCHEMA,meta:{name:id,...(bounded===true?{extent:'bounded'}:bounded==='intrinsic'?{extent:'intrinsic'}:{})},splits:[''],fields:{...(bounded?{compass:{cells:['z'],label:'compass'},viewport:{cells:['x'],label:'view'},header:{cells:['w'],label:'header'},description:{cells:['y'],label:'description'}}:{}),slot:{cells:['w'],label:'slot',z:2}},elements:{}}]));
  const feedUrls=Object.fromEntries(Object.keys(feedKinds).map(id=>[id,'assets/0123456789abcdef/site-'+id.replace(':','-')+'-feed.json']));
  const openingUrls=Object.fromEntries(Object.keys(openingFeeds).map(id=>[id,feedUrls[id].replace('-feed.json','-opening.json')]));
  const previews=Object.fromEntries(ids.map(id=>[id,feedKinds[id]?{schema:'sss.display.feed-preview.v1',identity:id,root:anatomy('preview '+id)}:input[id]]));
  elements.set('site-registry',{textContent:JSON.stringify(spec)});elements.set('site-projections',{textContent:JSON.stringify(previews)});
  elements.set('site-feed-locations',{textContent:JSON.stringify(feedUrls)});
  elements.set('site-opening-feed-locations',{textContent:JSON.stringify(openingUrls)});
  elements.set('site-ui-grids',{textContent:JSON.stringify(grids)});elements.set('display-dependencies',{textContent:'{}'});
  for(const id of ['tetra-fold','root-home','display-ascent','display-ascent-label','display-ascent-slot','site-state','interlocutor-stage',...(bounded?['mini']:[])])elements.set(id,element());
  const hosts=new Map(ids.map(id=>{const host=element(),canvas=element(),labelHost=element(),content=element();host.querySelector=selector=>({'.interlocutor-background':canvas,'.interlocutor-field-labels':labelHost,'.interlocutor-content':content})[selector];return [id,host]}));
  const Modules=new Map();
  for(const id of ids){
    const module={shader:{id,fragment:'identity-owned fragment'},render(payload){renders.push(payload);payload.host.hidden=false;if(renderKinds[id]==='throw')throw new Error('renderer unavailable');if(renderKinds[id]==='decline'){payload.host.hidden=true;return false}if(renderKinds[id]==='hidden'){payload.host.hidden=true;return}assert.equal(payload.projection.sourceMarker,id);assert.equal(payload.projection.version,version);if(sources.has(id))assert.strictEqual(payload.projection,sources.get(id),'render retains the original source carrier')},unmount(payload){unmounts.push(payload);payload.host.hidden=true}};
    if(id!=='organism:plain')module.fieldProjection=function(source){
      assert.strictEqual(this,module,'projection method retains its owning module');
      calls.set(id,(calls.get(id)||0)+1);sources.set(id,source);
      const result={root:{...anatomy('projected '+id),en:'English '+id,de:'Deutsch '+id},version:source.version};projected.set(id,result);return result;
    };
    if(preparations[id])module.prepareFieldProjection=preparations[id];
    Modules.set(id,module);
  }
  const emit=(name,detail)=>{if(name==='sss:safe-area')membrane.reconcile({width:context.innerWidth,height:context.innerHeight});for(const fn of events.get(name)||[])fn({detail})};
  const W={view:'',language:'en',scopeId:'main',orientation:[1,0,0,0],setScope({id,projection}){this.scopeId=id;this.projection=projection;this.notify()},setGlobalTargets(targets){this.targets=targets;this.notify()},setActiveGlobalAddress(address,locus){this.activeGlobalAddress=address;this.activeGlobalLocus=locus;this.notify()},notify(){emit('sss:view',{scopeId:this.scopeId,path:this.view})},inspect(view){this.view=view;emit('sss:view',{scopeId:this.scopeId,path:view});return true},clearInspection(){this.view='';emit('sss:view',{scopeId:this.scopeId,path:''})}};
  const cachedFailures=new Set();
  function fetchFeed(url,options){
    const opening=Object.keys(openingUrls).find(id=>String(url).endsWith(openingUrls[id]));
    const target=opening||Object.keys(feedUrls).find(id=>String(url).endsWith(feedUrls[id]));
    assert(target,'unexpected feed URL '+String(url));fetches.push(opening?opening+'/opening':target);
    const payload=opening?{...input[target],...openingFeeds[target]}:input[target];
    if(feedKinds[target]==='cacheable-503')cachedFailures.add(target);
    if(cachedFailures.has(target)){
      if(options.cache!=='reload')return Promise.resolve({ok:false,status:503});
      cachedFailures.delete(target);
    }
    if(feedKinds[target]==='fail')return Promise.reject(new Error('offline'));
    if(feedKinds[target]==='hold')return new Promise(resolve=>held.push(()=>resolve({ok:true,text:async()=>JSON.stringify(payload)})));
    return Promise.resolve({ok:true,text:async()=>JSON.stringify(payload)});
  }
  const context={Map,URL,console,fetch:fetchFeed,innerWidth:1000,innerHeight:800,CSS:{escape:value=>value},document:{baseURI:'https://display.invalid/',getElementById:id=>elements.get(id),querySelector:selector=>{const id=selector.match(/data-interlocutor="([^"]+)"/)?.[1];return hosts.get(id)},documentElement:{dataset:{}}},location:{hash},history:{pushState(state,_,url){history.push({kind:'push',state,url});context.location.hash=url},replaceState(state,_,url){history.push({kind:'replace',state,url});context.location.hash=url}},addEventListener(name,fn){if(!events.has(name))events.set(name,[]);events.get(name).push(fn)},SSSDisplayNavigation:{...N,collectStructure(root){collected.push(root);return N.collectStructure(root)}},SSSUIGrid:UI,SSSDisplayMembraneGrid:membrane,SSSRepresentationHandoff:RH,SSSSiteHolon:H,SSSSiteFold:{createFold:()=>fold},SSSWorldView:W,SSSDisplaySafeArea:{start(){this.refresh()},refresh(){emit('sss:safe-area')},snapshot:()=>({insets})},SSSInterlocutorModules:Modules};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'feed-acquisition.js'),'utf8'),context);
  // Use the real placement physiology; only rendering/canvas creation is a fixture.
  vm.runInContext(fieldSource,context,{filename:'locus-shader.js'});
  const fields=context.SSSInterlocutorFields;
  context.SSSInterlocutorFields={...fields,create(config){options.set(config.id,config);return {prepareFrame(){return renderKinds[config.id]!=='frame-fail'},approachBody(id){approaches.push({from:config.id,id});return true},pulse(){pulses.set(config.id,(pulses.get(config.id)||0)+1)},arriveFrom(place,bodyId){arrivals.push({id:config.id,place,bodyId})},ascend(source){ascents.push({id:config.id,source});if(config.localScope===W.scopeId&&W.view){const up=W.view.slice(0,-1);if(up)W.inspect(up);else W.clearInspection();return true}emit('sss:membrane-ascend',{id:config.id,source});return false}}}};
  if(lens)context.SSSDisplayLens=lens;
  if(lens)for(const [id,owner] of Modules){
    const render=owner.render,unmount=owner.unmount;
    owner.render=function(payload){const accepted=render.call(this,payload);if(accepted!==false&&!payload.host.hidden)lens.offer(id+'|tissue',{kind:'field',rect:()=>payload.host.hidden?null:{left:90+payload.path.length*40,top:210,width:260,height:100}});return accepted};
    owner.unmount=function(payload){lens.withdraw(id+'|tissue');return unmount.call(this,payload)};
  }
  vm.runInContext(runtimeSource,context,{filename:'display-runtime-v2.js'});
  const hand=(url,kind='popstate')=>{context.location.hash=url;for(const fn of events.get(kind)||[])fn({state:null})};
  return {context,elements,Modules,runtime:context.SSSDisplayRuntime,hand,location:context.location,W,calls,sources,projected,renders,unmounts,options,pulses,collected,emit,history,swaps,input,arrivals,fetches,held,heldFolds,approaches,ascents,fold,foldLayer,hosts,renderKinds,stateEl:elements.get('site-state'),home:elements.get('root-home'),ascent:elements.get('display-ascent'),pop(state,url){context.location.hash=url;for(const fn of events.get('popstate')||[])fn({state})},key(event){for(const fn of events.get('keydown')||[])fn(event)}};
}
// World-view emits synchronously during scope, target and address changes.
// The field and compass share stable descriptors, never projected positions.
{
 const f=boot(),field=f.options.get(ids[0]),initial=field.bodies();
 assert.equal(f.renders.length,1,'one initial render after all scope events');
 assert.strictEqual(initial,field.bodies());
 assert.strictEqual(f.W.targets,f.runtime.globalTargets);
 assert.ok(Object.isFrozen(initial)&&initial.every(Object.isFrozen));
 f.W.language='de';f.emit('sss:language');
 assert.equal(f.renders.length,2,'one render for the complete language change');
 assert.notStrictEqual(field.bodies(),initial);
 assert.equal(field.bodies()[0].title,'Deutsch '+ids[1]);
 assert.equal(f.W.targets.find(t=>t.path==='w').titles[ids[1]],field.bodies()[0].title);
 f.W.inspect('wx');assert.equal(f.renders.length,3,'independent inspection still renders');
 f.home.click({preventDefault(){}});assert.equal(f.renders.length,4,'one render when clearing inspection');
 f.runtime.registry.unmount(ids[1]);assert.ok(!field.bodies().some(b=>b.id===ids[1]));
 f.runtime.remount(ids[1],'main','x');assert.equal(field.bodies()[0].path,'x');
 assert.equal(f.W.targets.find(t=>t.path==='x').bodies[0].id,ids[1]);
 const before=field.bodies();
 f.runtime.receiveActivity({siteId:ids[1],kind:'fixture',projectionChanged:true});
 assert.notStrictEqual(field.bodies(),before);
}
{
 const f=boot(),ui=f.runtime.ui.get(ids[0]),host=f.hosts.get(ids[0]);
 const nodes=[0,1,2].map(()=>({style:{setProperty(k,v){this[k]=v}},dataset:{}}));
 for(const n of nodes)ui.bind(n,'slot');
 let reads=0;
 host.getBoundingClientRect=()=>{reads++;return {left:20,top:15,width:500,height:300}};
 f.emit('resize');
 assert.equal(reads,1,'one host measurement for all bindings on resize');
 assert.ok(nodes.every(n=>n.style.width==='250px'));
 reads=0;f.W.inspect('w');assert.equal(reads,1,'one pass after safe-area dispatch');
 reads=0;assert.equal(ui.rect('slot',true).left,20);assert.equal(reads,1);
}
{
 const b=boot(),click=()=>b.ascent.click({preventDefault(){}});
 b.W.inspect('wx');click();assert.equal(b.W.view,'w','return pops one actual local rank');
 click();assert.equal(b.W.view,'');const swaps=b.swaps.length;click();assert.equal(b.swaps.length,swaps,'outer root is inert');
 b.W.inspect('wx');b.emit('sss:outside-doubleclick',{id:ids[0]});assert.equal(b.W.view,'w','empty double-click uses the same local return');
 b.emit('sss:outside-doubleclick',{id:ids[1]});assert.equal(b.W.view,'w','an inactive body cannot request return');
 b.emit('sss:outside-doubleclick',{id:ids[0]});assert.equal(b.W.view,'');
 b.runtime.navigateGlobal('w');click();assert.equal(b.runtime.state.activeAddress,'','return crosses the actual containing membrane');
 b.runtime.navigateGlobal('w');let local=0;const owner=b.Modules.get(ids[1]);owner.canEscape=()=>true;owner.escape=()=>{local++;return true};
 const count=b.ascents.length;click();assert.equal(local,1,'site-owned finer return takes priority');assert.equal(b.ascents.length,count);assert.equal(b.runtime.state.activeAddress,'w');
 b.emit('sss:outside-doubleclick',{id:ids[1]});assert.equal(local,2,'empty double-click asks the contacted owner first');assert.equal(b.ascents.length,count);
 b.W.language='de';b.emit('sss:language');assert.equal(b.elements.get('display-ascent-label').textContent,'ZURÜCK');assert.equal(b.ascent.attrs['aria-label'],'Eine Ebene zurück');
 const refusal=boot();refusal.runtime.navigateGlobal('w');const pushes=refusal.history.filter(e=>e.kind==='push').length;
 refusal.renderKinds[ids[0]]='decline';refusal.ascent.click({preventDefault(){}});
 assert.equal(refusal.runtime.state.activeAddress,'w','a refused return preserves the active encounter');
 assert.equal(refusal.history.filter(e=>e.kind==='push').length,pushes,'a refused return does not invent a visit');
}
{
 const b=boot(),priorHistory=b.history.length,priorUnmounts=b.unmounts.filter(p=>p.host===b.hosts.get(ids[0])).length;
 b.renderKinds[ids[1]]='frame-fail';b.runtime.navigateGlobal('w');
 assert.equal(b.runtime.state.activeAddress,'','unprepared return changed the encounter');
 assert.equal(b.hosts.get(ids[0]).hidden,false,'unprepared return retired the prior field');
 assert.equal(b.unmounts.filter(p=>p.host===b.hosts.get(ids[0])).length,priorUnmounts,'unprepared return unmounted the prior owner');
 assert.equal(b.hosts.get(ids[1]).hidden,true,'unprepared candidate was exposed');
 assert.equal(b.history.length,priorHistory+1,'refusal should only replace the preserved history state');
 b.renderKinds[ids[1]]='ready';b.runtime.navigateGlobal('w');
 assert.equal(b.runtime.state.activeAddress,'w','a recovered candidate could not be retried');
}
const f=boot(),runtime=f.runtime;
assert.equal(f.stateEl.textContent,'','settled encounter has no technical status copy');
const once=()=>{for(const id of ids.slice(0,3))assert.equal(f.calls.get(id),1,'one anatomy resolution per parsed source entry: '+id);assert.equal(f.calls.has('organism:plain'),false)};
once();assert.strictEqual(f.W.projection,f.projected.get('organism:origin'));
assert.equal(f.W.targets.find(t=>t.path==='w').titles['organism:branch'],'English organism:branch');
for(const target of f.W.targets)for(const body of target.bodies)assert.equal(body.path,runtime.registry.getMount(body.id).rawAddress,'compass receives each identity actual raw mount path');
assert.equal(f.options.get('organism:origin').bodies().find(b=>b.id==='organism:branch').title,'English organism:branch');
{
 const moved=boot();moved.runtime.navigateGlobal('w');const visit=moved.history.at(-1).state;
 moved.runtime.remount(ids[1],'main','z');moved.runtime.navigateGlobal('');moved.pop(visit,'#main:w');
 assert.equal(moved.runtime.state.activeIds[0],ids[1]);assert.equal(moved.runtime.state.activeAddress,'z','restored visits follow stable identity to its current mount');
 assert.equal(moved.history.at(-1).kind,'replace');assert.equal(moved.history.at(-1).url,'#main:z','restored hash names the actual current address');
}
assert.deepEqual([...f.options.keys()],[ids[0]],'only the overview allocates a field on boot');
assert.strictEqual(f.options.get(ids[0]).projection,f.projected.get(ids[0]));
const slotBounds=runtime.ui.get(ids[0]).field('slot').bounds;assert.equal(slotBounds.x,0);assert.equal(slotBounds.y,0);assert.equal(slotBounds.w,.5);assert.equal(slotBounds.h,.5);
assert.equal(runtime.ui.get(ids[0]).field('slot').z,2);
/* Occupied HUDs do not shift a site's address-derived containing field. */
const orient=boot(1,'',{top:170,right:310,bottom:320,left:90});
const ui=orient.runtime.ui.get(ids[0]);
assert.deepEqual({...ui.carrier},{x:0,y:0,w:1000,h:800});
const node={style:{width:'36rem',height:'max-content',right:'12px',setProperty(k,v){this[k]=v}},dataset:{},isConnected:true};
ui.bind(node,'slot');
assert.equal(node.style.left,'0px');assert.equal(node.style.top,'0px');
assert.equal(node.style.width,'500px');assert.equal(node.style.height,'400px');
assert.equal(node.style.right,'auto');assert.equal(node.style.zIndex,'132');assert.equal(node.style['--ui-field-x'],node.style.left);assert.equal(node.style['--ui-field-y'],node.style.top);
orient.emit('sss:safe-area');
assert.equal(node.style.width,'500px');assert.equal(node.style.height,'400px');
assert.equal(node.dataset.uiGlobalRight,'false');
orient.context.innerWidth=800;orient.context.innerHeight=1000;ui.refresh();
assert.equal(node.dataset.uiGlobalRight,'true','the turned top field meets the global right edge');
orient.hosts.get(ids[0]).getBoundingClientRect=()=>({left:0,top:0,width:400,height:1000,right:400,bottom:1000});ui.refresh();
assert.equal(node.dataset.uiGlobalRight,'false','an internal carrier does not borrow the viewport edge inset');
const plain=f.options.get(ids[0]).bodies().find(b=>b.id===ids[3]).projection;assert.equal(plain.sourceMarker,'organism:plain');
for(let frame=0;frame<30;frame++){
  const bodies=f.options.get('organism:origin').bodies();
  assert.equal(bodies.length,3);
  for(const body of bodies){const projection=f.projected.get(body.id)||plain;assert.strictEqual(body.root,projection.root,'floating body uses its field anatomy');assert.strictEqual(body.projection,projection,'own host draw receives the bounded source preview rather than a central specimen reconstruction')}
  assert.equal(f.options.has('organism:branch'),false,'preview does not allocate the child field');
}
once();
assert.equal(runtime.navigateGlobal('w'),true);assert.equal(runtime.state.activeAddress,'w');
assert.equal(f.stateEl.textContent,'','successful navigation leaves the live region quiet');
for(let frame=0;frame<30;frame++){
  const environment=f.options.get('organism:branch').environment();
  assert.equal(environment.hostId,'organism:origin');assert.equal(environment.path,'w');
  assert.deepEqual(Array.from(environment.place.center),N.cellForPath('w').center);
}
assert.strictEqual(f.collected[0],f.projected.get('organism:origin').root);
assert.strictEqual(f.options.get(ids[1]).projection,f.projected.get(ids[1]));
assert.equal(runtime.navigateGlobal('wx'),true);
assert.strictEqual(f.options.get(ids[2]).projection,f.projected.get(ids[2]));
assert.equal(f.options.get(ids[1]).environment(),null,'inactive field has no host environment');
for(let frame=0;frame<30;frame++){
  const environment=f.options.get('organism:nested').environment();
  assert.equal(environment.hostId,'organism:origin');assert.equal(environment.path,'wx');
  assert.deepEqual(Array.from(environment.place.center),N.cellForPath('wx').center);
}
assert.equal(f.collected.length,1,'mount prefixes do not create independently rooted host interiors');
f.W.language='de';f.emit('sss:language');assert.equal(f.renders.at(-1).language,'de');
assert.equal(f.stateEl.textContent,'','language changes do not restore diagnostic copy');
assert.equal(f.W.targets.find(t=>t.path==='wx').titles['organism:nested'],'Deutsch organism:nested');
runtime.receiveActivity({siteId:'organism:nested',kind:'fixture',projectionChanged:true});assert.equal(f.pulses.get('organism:nested'),1);assert.equal(f.renders.at(-1).activity.kind,'fixture');
assert.equal(runtime.navigateGlobal('y'),true);assert.strictEqual(f.renders.at(-1).projection,plain,'no-projector site keeps the source object');
runtime.navigateGlobal('');f.W.inspect('x');assert.equal(f.renders.at(-1).path,'x');
runtime.navigateGlobal('w');runtime.remount('organism:branch','main','z');assert.equal(runtime.state.activeAddress,'z');
assert.equal(f.options.get('organism:branch').environment().path,'z');
runtime.remount('organism:nested','other-scope','w');assert.ok(!f.options.get('organism:origin').bodies().some(body=>body.id==='organism:nested'));
once();assert.ok(f.swaps.length>=5);assert.ok(f.history.length>=5);assert.ok(f.unmounts.length>ids.length);
for(const [id,source] of f.sources)assert.equal(JSON.stringify(source),JSON.stringify(f.input[id]),'projection does not replace/mutate source');
const next=boot(2);
for(const id of ids.slice(0,3)){assert.equal(next.calls.get(id),1);assert.equal(next.projected.get(id).version,2);assert.notStrictEqual(next.projected.get(id),f.projected.get(id),'new source/re-entry resolves afresh')}
// History carries raw paths and stable identities, not serialized locus keys.
// Rebuild a registry at the changed y/z representative and replay a saved visit.
{
 const r=boot();r.runtime.remount(ids[1],'main','zy');r.runtime.remount(ids[2],'main','yz');
 assert.deepEqual(new Set(r.runtime.resolveGlobal('yz').interlocutors.map(x=>x.interlocutorId)),new Set([ids[1],ids[2]]));
 assert.equal(r.runtime.resolveGlobal('zy').locus,'junction:yz');
 r.runtime.navigateGlobal('zy');const previous=JSON.parse(JSON.stringify(r.history.at(-1).state));
 assert.equal(previous.activeAddress,'zy');assert.ok(!JSON.stringify(previous).includes('junction:'));
 r.runtime.navigateGlobal('');r.pop(previous,'#main:zy');
 assert.equal(r.runtime.state.activeAddress,'zy');assert.deepEqual(new Set(r.runtime.state.activeIds),new Set([ids[1],ids[2]]));
 r.hand('#main:yz');assert.equal(r.runtime.state.activeAddress,'yz');
 assert.deepEqual(new Set(r.runtime.state.activeIds),new Set([ids[1],ids[2]]));
}
/* The address hash is an input: arrival, a hand-made change, an unknown address and a foreign anchor. */
const arrive=boot(1,'#main:w');
assert.equal(arrive.runtime.state.activeAddress,'w','arrival at #main:w enters w');
assert.equal(arrive.runtime.state.stack.length,1,'overview stays beneath the arrival');
assert.equal(arrive.history.at(-1).kind,'replace');assert.equal(arrive.history.at(-1).url,'#main:w');
assert.equal(arrive.history.filter(h=>h.kind==='push').length,0,'arrival makes no extra entry');
const swaps=arrive.swaps.length;
arrive.hand('#main:overview');assert.equal(arrive.runtime.state.activeAddress,'','a hand-made #main:overview returns to the overview');
assert.equal(arrive.swaps.length,swaps+1,'through the same membrane fold');
assert.equal(arrive.history.at(-1).kind,'replace');assert.equal(arrive.history.at(-1).state.activeAddress,'','the hand-made entry receives its state');
arrive.hand('#main:y');assert.equal(arrive.runtime.state.activeAddress,'y');
arrive.hand('#main:y','hashchange');assert.equal(arrive.swaps.length,swaps+2,'hashchange after popstate is a no-op');
arrive.hand('#main:w','hashchange');assert.equal(arrive.runtime.state.activeAddress,'w','hashchange alone also moves the encounter');
arrive.hand('#main:y');
const before=arrive.history.length;
arrive.hand('#main:zzzz');assert.equal(arrive.runtime.state.activeAddress,'y','an unresolvable address does not move the encounter');
assert.equal(arrive.location.hash,'#main:y','and the truthful hash is restored');assert.equal(arrive.history.length,before+1);
arrive.hand('#mini-trigger');assert.equal(arrive.location.hash,'#mini-trigger','a foreign anchor is left alone');assert.equal(arrive.runtime.state.activeAddress,'y');
assert.equal(boot(1,'#main:zzzz').runtime.state.activeAddress,'','unresolvable arrival stays at the overview');
assert.equal(boot(1,'#other:w').runtime.state.activeAddress,'','another scope is not this address');
/* Cached fields re-enter their current container on root-home/global return;
 * ordinary language/activity repaint is not another arrival. Explicit membrane
 * return still supplies its body/place after that generic restoration. */
for(const address of ['w','y']){
  const cycle=boot(),rootArrivals=()=>cycle.arrivals.filter(a=>a.id===ids[0]);
  const before=rootArrivals().length;cycle.runtime.navigateGlobal(address);
  cycle.home.click({preventDefault(){}});
  assert.equal(cycle.runtime.state.activeAddress,'');
  assert.equal(rootArrivals().length,before+1,'root-home reveals a cached zoom without reframing');
  assert.equal(rootArrivals().at(-1).place,null,'root-home restores the truthful current container');
  const stable=cycle.arrivals.length;cycle.emit('sss:language');cycle.runtime.receiveActivity({siteId:ids[0],kind:'fixture'});
  assert.equal(cycle.arrivals.length,stable,'repaint resets an already-visible camera');
  cycle.runtime.navigateGlobal(address);const beforeEscape=rootArrivals().length;
  cycle.key({key:'Escape',preventDefault(){}});assert.equal(cycle.runtime.state.activeAddress,'');
  assert.equal(rootArrivals().length,beforeEscape+1,'Escape return reveals a cached camera without reframing');
  cycle.runtime.navigateGlobal(address);cycle.emit('sss:membrane-ascend',{id:address==='w'?ids[1]:ids[3]});
  const explicit=rootArrivals().at(-1);assert(explicit.place?.k>0,'explicit membrane zoom-out lost its place');assert.equal(explicit.bodyId,address==='w'?ids[1]:ids[3]);
}
/* Local Escape belongs to the active owner before crossing its host membrane.
 * Use two unrelated owners and verify inactive/refusing owners cannot consume it. */
{
 const f=boot(),counts={branch:0,plain:0,nested:0};let branchOpen=true,plainOpen=true;
 Object.assign(f.Modules.get(ids[1]),{canEscape:()=>branchOpen,escape:()=>{counts.branch++;branchOpen=false;return true}});
 Object.assign(f.Modules.get(ids[2]),{canEscape:()=>true,escape:()=>{counts.nested++;return true}});
 Object.assign(f.Modules.get(ids[3]),{canEscape:()=>plainOpen,escape:()=>{counts.plain++;plainOpen=false;return true}});
 f.runtime.navigateGlobal('w');assert.equal(f.runtime.hasLocalEscape,true);const before=JSON.stringify(f.runtime.state),history=f.history.length;
 f.key({key:'Escape',preventDefault(){}});assert.equal(counts.branch,1);assert.equal(counts.nested,0);assert.equal(counts.plain,0);
 assert.equal(JSON.stringify(f.runtime.state),before,'local return cannot cross the host membrane');assert.equal(f.history.length,history);
 assert.equal(f.runtime.hasLocalEscape,false);f.key({key:'Escape',preventDefault(){}});assert.equal(f.runtime.state.activeAddress,'');
 f.runtime.navigateGlobal('y');assert(f.runtime.hasLocalEscape);f.key({key:'Escape',preventDefault(){}});assert.equal(counts.plain,1);assert.equal(counts.nested,0);assert.equal(f.runtime.state.activeAddress,'y');
 f.key({key:'Escape',preventDefault(){}});assert.equal(f.runtime.state.activeAddress,'');
 const g=boot();g.Modules.get(ids[1]).canEscape=()=>true;g.Modules.get(ids[1]).escape=()=>false;g.runtime.navigateGlobal('w');g.key({key:'Escape',preventDefault(){}});assert.equal(g.runtime.state.activeAddress,'','a refusing owner cannot strand global return');
 console.log('PASS — active owner local Escape, independent owner substitution and enclosing fallback');
}
/* Run the real aperture capture before the real runtime bubble with one event,
 * including its stop-immediate boundary. Only the active site's return wins. */
{
 const f=boot(),listeners=new Map(),mk=()=>({dataset:{},style:{getPropertyValue(){return ''},setProperty(){}},events:{},setAttribute(){},addEventListener(k,fn){this.events[k]=fn},contains(n){return n===this},focus(){}});
 const mini=mk(),trigger=mk(),pocket=mk(),nodes=new Map([['mini',mini],['mini-trigger',trigger],['mini-pocket',pocket]]);
 const nav={MutationObserver:class{observe(){}},SSSDisplayRuntime:f.runtime,document:{getElementById:id=>nodes.get(id),documentElement:{dataset:{},lang:'en'},activeElement:null},addEventListener(k,fn){listeners.set(k,fn)},setTimeout(){return 1},clearTimeout(){}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../y/yy/navigation-aperture.js'),'utf8'),nav);nav.SSSNavigationAperture.open();
 let local=true,handled=0,inactive=0;Object.assign(f.Modules.get(ids[1]),{canEscape:()=>local,escape:()=>{handled++;local=false;return true}});Object.assign(f.Modules.get(ids[2]),{canEscape:()=>true,escape:()=>{inactive++;return true}});
 f.runtime.navigateGlobal('w');const send=()=>{let stopped=false,prevented=false;const e={key:'Escape',preventDefault(){prevented=true},stopImmediatePropagation(){stopped=true}};listeners.get('keydown')(e);if(!stopped)f.key(e);return {stopped,prevented}};
 const first=send();assert(!first.stopped&&first.prevented);assert.equal(handled,1);assert.equal(inactive,0);assert.equal(f.runtime.state.activeAddress,'w');assert.equal(mini.dataset.aperture,'open');
 const second=send();assert(second.stopped&&second.prevented);assert.equal(mini.dataset.aperture,'closed');assert.equal(f.runtime.state.activeAddress,'w');
 const third=send();assert(!third.stopped&&third.prevented);assert.equal(f.runtime.state.activeAddress,'');
 console.log('PASS — real navigator capture then runtime bubble preserve local, navigator and host Escape order');
}
/* Global visits do not become walked parents. Actual body descent retains its
 * own container, and the browser's history can independently restore a visit. */
for(const first of ['w','wx','y'])for(const second of ['w','wx','y']){
 const f=boot();f.runtime.navigateGlobal(first);f.runtime.navigateGlobal(second);
 assert.equal(f.runtime.state.stack.length,1);
 assert.equal(f.runtime.state.stack[0].activeAddress,'');
 const visited=f.history.at(-1).state,expected=f.runtime.state.activeIds[0];
 f.emit('sss:membrane-ascend',{id:expected});
 assert.equal(f.runtime.state.activeAddress,'');assert.equal(f.runtime.state.stack.length,0);
 const stable=[f.history.length,f.swaps.length];f.emit('sss:membrane-ascend',{id:ids[0]});
 assert.deepEqual([f.history.length,f.swaps.length],stable,'outside at root is inert');
 f.pop(visited,'#main:'+second);assert.equal(f.runtime.state.activeAddress,second,'browser history restores the visit');
 f.emit('sss:membrane-ascend',{id:expected});assert.equal(f.runtime.state.activeAddress,'','history does not alter structural parent');
}
{
 const f=boot();f.W.inspect('w');
 f.emit('sss:enter-body',{from:ids[0],id:ids[2]});
 assert.equal(f.runtime.state.activeAddress,'wx');assert.equal(f.runtime.state.stack[0].localView,'w');
 f.emit('sss:membrane-ascend',{id:ids[2]});
 assert.equal(f.runtime.state.activeAddress,'');assert.equal(f.W.view,'w','body ascent returns to the actual local container');
 f.runtime.navigateGlobal('w');f.emit('sss:enter-body',{from:ids[1],id:ids[2]});
 assert.equal(f.runtime.state.activeAddress,'w','a textual mount prefix alone does not offer a child body');
}
{
 const f=boot();f.runtime.navigateGlobal('w');const obsolete=f.history.at(-1).state;
 f.runtime.navigateGlobal('y');const visited=f.history.at(-1).state;
 visited.stack.push({...obsolete,stack:undefined});
 f.pop(visited,'#main:y');
 assert.equal(f.runtime.state.stack.length,1,'old browser snapshots discard visit-derived parent links');
 f.emit('sss:membrane-ascend',{id:ids[3]});assert.equal(f.runtime.state.activeAddress,'');
}
/* Real promise-based public feed boundary: same proxy identity; body materializes only after acquisition. */
async function feedHandoffWitness(){
  const drain=async()=>{for(let i=0;i<24;i++)await Promise.resolve()};
  const feedId='organism:branch',f=boot(1,'',{}, {[feedId]:'hold'});
  assert.equal(f.calls.has(feedId),false,'unentered feed must not project detailed anatomy');
  assert.equal(f.options.has(feedId),false,'unentered feed must not allocate a field');
  const before=f.options.get(ids[0]).bodies().find(b=>b.id===feedId).root;
  assert.equal(before.noun,'preview '+feedId,'parent sees child-owned preview body');
  assert.equal(f.runtime.navigateGlobal('w'),true);
  assert.equal(f.runtime.state.activeAddress,'','parent must remain present during fetch');
  assert.deepEqual([...f.runtime.pendingFeeds],[feedId]);
  assert.deepEqual(f.fetches,[feedId]);
  f.held.shift()();await drain();
  assert.equal(f.runtime.state.activeAddress,'w');
  assert.equal(f.calls.get(feedId),1,'full source processed only at encounter');
  assert.equal(f.options.has(feedId),true);
  assert.strictEqual(f.options.get(ids[0]).bodies().find(b=>b.id===feedId).root,before,'host preview is stable across handoff');
  f.runtime.navigateGlobal('');f.runtime.navigateGlobal('w');
  assert.deepEqual(f.fetches,[feedId],'revisit reuses acquired immutable feed');

  const entryModes={[feedId]:'cacheable-503'};
  const cold=boot(1,'',{},entryModes,{},false,null,false,{}, {[feedId]:{format:'owner-encoding'}});
  assert.deepEqual(cold.fetches,[]);
  cold.runtime.navigateGlobal('w');await drain();
  assert.equal(cold.runtime.state.activeAddress,'','failed opening preserves the prior scene');
  assert.deepEqual(cold.fetches,[feedId+'/opening'],'a failed opening must not cause an archive fetch');
  entryModes[feedId]='hold';
  cold.runtime.navigateGlobal('w');
  cold.held.shift()();
  await drain();
  const first=cold.renders.at(-1);
  assert.equal(first.projection.format,'owner-encoding');
  cold.runtime.navigateGlobal('');
  cold.runtime.navigateGlobal('w');await drain();
  assert.strictEqual(cold.renders.at(-1).projection,first.projection);
  assert.deepEqual(cold.fetches,[feedId+'/opening',feedId+'/opening']);

  const sibling=boot(1,'',{}, {[feedId]:'hold'});
  sibling.runtime.navigateGlobal('y');sibling.runtime.navigateGlobal('w');
  sibling.held.shift()();await drain();
  sibling.emit('sss:membrane-ascend',{id:feedId});
  assert.equal(sibling.runtime.state.activeAddress,'','lazy acquisition never makes the prior sibling its parent');

  const race=boot(1,'',{}, {[feedId]:'hold'});
  race.runtime.navigateGlobal('w');race.home.click({preventDefault(){}});
  race.held.shift()();await drain();
  assert.equal(race.runtime.state.activeAddress,'','home cancels pending navigation without canceling harmless resource acquisition');

  const failed=boot(1,'',{}, {[feedId]:'fail'});
  const beforeFailedCamera=failed.arrivals.length;
  failed.runtime.navigateGlobal('w');await drain();
  assert.equal(failed.runtime.state.activeAddress,'','missing feed preserves parent');
  assert.equal(failed.runtime.pendingFeeds.length,0,'failed feed may be retried');
  assert.match(failed.stateEl.textContent,/FEED UNAVAILABLE/);
  assert.equal(failed.arrivals.length,beforeFailedCamera+1,'acquisition failure restores the approached field, not only initial mounting');
  assert.deepEqual(failed.arrivals.at(-1),{id:ids[0],place:null,bodyId:undefined},'acquisition failure also restores the active field camera');

  const arrival=boot(1,'#main:w',{}, {[feedId]:'hold'});
  assert.equal(arrival.runtime.state.activeAddress,'','deep link begins with parent body');
  arrival.held.shift()();await drain();
  assert.equal(arrival.runtime.state.activeAddress,'w','deep link resumes when detailed feed is ready');
  assert.equal(arrival.history.at(-1).kind,'replace');
  assert.equal(arrival.history.at(-1).url,'#main:w');

  /* Valid acquired detail is not a usable body when its owner refuses rendering.
   * This reproduces live Papers in a WebGL-less browser without naming Papers. */
  for(const kind of ['decline','hidden','throw']){
    const kinds={[feedId]:kind},refused=boot(1,'',{}, {[feedId]:'hold'},kinds);
    refused.W.inspect('x');
    const oldUnmounts=refused.unmounts.filter(p=>p.host===refused.hosts.get(ids[0])).length;
    const oldArrivals=refused.arrivals.length;
    refused.runtime.navigateGlobal('w');refused.held.shift()();await drain();
    assert.equal(refused.runtime.state.activeAddress,'','renderer refusal preserves prior identity');
    assert.equal(refused.W.view,'x','renderer refusal preserves prior local container');
    assert.equal(refused.runtime.state.stack.length,0,'renderer refusal does not add a visit');
    assert.equal(refused.location.hash,'#main:overview','renderer refusal restores truthful history');
    assert.equal(refused.hosts.get(ids[0]).hidden,false,'the prior body remains visible');
    assert.equal(refused.hosts.get(feedId).hidden,true,'the refused body is not visible');
    assert.equal(refused.unmounts.filter(p=>p.host===refused.hosts.get(ids[0])).length,oldUnmounts,'failed candidate never unmounts the prior body');
    assert.match(refused.stateEl.textContent,/ENCOUNTER UNAVAILABLE/);
    assert.equal(refused.arrivals.length,oldArrivals+1,'renderer refusal restores the approached field, not only initial mounting');
    assert.deepEqual(refused.arrivals.at(-1),{id:ids[0],place:null,bodyId:undefined},'a refused body restores the prior field camera to its walked container');
    kinds[feedId]='ready';assert.doesNotThrow(()=>refused.runtime.navigateGlobal('w'));await drain();
    assert.equal(refused.runtime.state.activeAddress,'w','the same immutable body can retry');
    assert.deepEqual(refused.fetches,[feedId],'render retry does not refetch ready detail');
    assert.equal(refused.calls.get(feedId),1,'render retry does not remint source anatomy');
  }

  const historyKinds={},historyRefusal=boot(1,'',{}, {},historyKinds);
  historyRefusal.runtime.navigateGlobal('w');const visited=historyRefusal.history.at(-1).state;
  historyRefusal.runtime.navigateGlobal('');historyKinds[feedId]='decline';
  assert.doesNotThrow(()=>historyRefusal.pop(visited,'#main:w'));
  assert.equal(historyRefusal.runtime.state.activeAddress,'','history restoration also validates the renderer');
  assert.equal(historyRefusal.hosts.get(ids[0]).hidden,false);
  assert.equal(historyRefusal.location.hash,'#main:overview');

  const leaveKinds={},leaveRefusal=boot(1,'',{}, {},leaveKinds);
  leaveRefusal.runtime.navigateGlobal('w');leaveKinds[ids[0]]='decline';
  assert.doesNotThrow(()=>leaveRefusal.key({key:'Escape',preventDefault(){}}));
  assert.equal(leaveRefusal.runtime.state.activeAddress,'w','failed ascent preserves current identity');
  assert.equal(leaveRefusal.runtime.state.stack.length,1,'failed ascent preserves return stack');
  assert.equal(leaveRefusal.hosts.get(feedId).hidden,false);

  const closing=boot(1,'',{}, {},{},true);
  closing.runtime.navigateGlobal('w');closing.home.click({preventDefault(){}});
  closing.heldFolds.shift()();await drain();
  assert.equal(closing.runtime.state.activeAddress,'','home also cancels a fold already closing');
  assert.equal(closing.runtime.state.stack.length,0);

  const busy=boot(1,'',{}, {},{},true);
  busy.runtime.navigateGlobal('w');assert.equal(busy.runtime.navigateGlobal('y'),false);
  busy.heldFolds.shift()();await drain();
  assert.equal(busy.runtime.state.activeAddress,'w','rejected busy navigation cannot replace the running intent');

  const asyncRefusal=boot(1,'',{}, {},{[feedId]:'throw'},true);
  asyncRefusal.runtime.navigateGlobal('w');asyncRefusal.heldFolds.shift()();await drain();
  assert.equal(asyncRefusal.runtime.state.activeAddress,'','promise-based fold refusal rolls back');
  assert.equal(asyncRefusal.hosts.get(ids[0]).hidden,false);
  assert.match(asyncRefusal.stateEl.textContent,/ENCOUNTER UNAVAILABLE/);
}
feedHandoffWitness().then(()=>console.log('display runtime: address-bounded carrier + lazy feed identity handoff/navigation PASS'))
  .catch(error=>{console.error(error);process.exitCode=1});
/* A source-owned Inquiry encounter uses the actual offered body membrane.
 * The containing Philosophy view survives while the project restarts locally. */
{
 const inquiry=boot();inquiry.W.inspect('w');inquiry.emit('sss:enter-body',{from:ids[0],id:ids[1],origin:{x:30,y:40}});
 assert.equal(inquiry.runtime.state.activeIds[0],ids[1]);assert.equal(inquiry.runtime.state.localView,'');assert.equal(inquiry.runtime.state.stack[0].localView,'w');
 assert.equal(inquiry.runtime.state.activeAddress,'w');
 assert.equal(inquiry.options.get(ids[0]).localScope,'main');
 assert.equal(inquiry.options.get(ids[1]).localScope,ids[1]);
 assert.equal(inquiry.renders.at(-1).path,'','the host mount word cannot become the entered owner’s local path');
 inquiry.key({key:'Escape',preventDefault(){}});assert.equal(inquiry.runtime.state.activeIds[0],ids[0]);assert.equal(inquiry.runtime.state.localView,'w');
 assert.equal(inquiry.renders.at(-1).path,'w','Back restores the host’s local address');
}

/* The real runtime withdraws/reoffers a continuing owner during local repaint.
 * The lens samples that accepted identity, while a genuine visit change ends it. */
{
 const lens=require('../y/yy/display-lens.js'),v={w:1000,h:800},f=boot(1,'',{}, {},{},false,lens),s=lens.create(null,v),id=ids[0]+'|tissue';
 const sample=()=>lens.resolveTargets(s.lock?.id).find(t=>t.id===id),advance=()=>{for(let i=0;i<240;i++)lens.step(s,[],1/120,v,null,sample())};
 lens.lockTo(s,sample());advance();
 f.W.inspect('w');advance();assert.equal(s.lock.id,id);assert(Math.abs(s.x-260)<.01,'descent uses the accepted renderer geometry');
 f.W.inspect('');advance();assert.equal(s.lock.id,id);assert(Math.abs(s.x-220)<.01,'ascent follows the continuing target');
 f.emit('sss:language');advance();assert.equal(s.lock.id,id,'language repaint is not target withdrawal');
 const visit=f.history.at(-1).state;
 f.renderKinds[ids[1]]='decline';f.runtime.navigateGlobal('w');advance();assert.equal(s.lock.id,id,'a refused encounter retains the prior accepted contact');
 delete f.renderKinds[ids[1]];f.runtime.navigateGlobal('w');advance();assert.equal(s.lock,null,'accepted foreign encounter withdraws the prior relation');
 f.pop(visit,'#main:overview');advance();assert.equal(s.lock,null,'restoration offers contact without inventing a new grab');
 lens.lockTo(s,sample());advance();assert.equal(s.lock.id,id,'the restored owner can lend the same stable identity again');
 for(const owner of ids)lens.withdraw(owner+'|tissue');
}
console.log('PASS — runtime descent/ascent/repaint/refusal/restoration preserve or end the actual offered relation');

/* The receiving owner sees the actual capillary axes and orientation, while
 * the legacy radius remains a conservative inscribed contact. */
{
 const L=require('../y/yy/display-lens.js'),s=L.create(null,{w:1000,h:800});s.strain=.2;s.angle=.6;
 const g=L.geometry(s,null),f=boot(1,'',{}, {},{},false,{...L,snapshot:()=>({lens:g})}),got=f.renders.at(-1).lens();
 assert.equal(got.angle,g.angle);assert.equal(got.hx,g.hx);assert.equal(got.hy,g.hy);assert.equal(got.r,Math.min(g.hx,g.hy));
 for(const owner of ids)L.withdraw(owner+'|tissue');
}

/* Execute the actual fold, not the immediate-swap fixture: closing starts
 * camera/lens together while acquisition is pending and commits only covered. */
(async()=>{
 const departures=[],id=ids[1],origin={x:320,y:260};let f;
 f=boot(1,'',{}, {[id]:'hold'}, {},'real',{offer(){},withdraw(){},departFrom:(point,duration)=>departures.push({point,duration,phase:f.foldLayer.dataset.fold})});
 f.emit('sss:enter-body',{from:ids[0],id,origin});
 assert.equal(f.runtime.state.activeAddress,'');assert.equal(f.approaches.length,0,'motion starts at the fold frame, not from an independent timeout');
 await new Promise(resolve=>setTimeout(resolve,100));
 assert.equal(f.foldLayer.dataset.fold,'closing');assert.equal(f.runtime.state.activeAddress,'','pending acquisition cannot reveal an unready receiver');assert(f.fold.busy);
 assert.deepEqual(f.approaches,[{from:ids[0],id}]);assert.deepEqual(departures,[{point:origin,duration:40,phase:'closing'}]);
 assert.equal(f.runtime.navigateGlobal('y'),false,'a busy fold rejects another camera transaction');assert.equal(f.approaches.length,1);assert.equal(departures.length,1);
 f.held.shift()();
 for(let i=0;i<50&&f.fold.busy;i++)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(f.fold.busy,false);assert.equal(f.foldLayer.dataset.fold,'open');assert(f.foldLayer.hidden);assert.equal(f.runtime.state.activeAddress,'w');
 assert.equal(f.history.filter(h=>h.kind==='push').length,1,'only the accepted covered swap earns history');
 const cancelled=boot(1,'',{}, {[id]:'hold'}, {},'real');cancelled.emit('sss:enter-body',{from:ids[0],id,origin});
 await new Promise(resolve=>setTimeout(resolve,100));assert.equal(cancelled.foldLayer.dataset.fold,'closing');
 cancelled.home.click({preventDefault(){}});
 for(let i=0;i<50&&cancelled.fold.busy;i++)await new Promise(resolve=>setTimeout(resolve,10));
 assert(!cancelled.fold.busy&&cancelled.foldLayer.hidden,'home cancellation must open the prior encounter without waiting for the cold feed');
 cancelled.held.shift()();for(let i=0;i<24;i++)await Promise.resolve();assert.equal(cancelled.runtime.state.activeAddress,'','late feed readiness cannot resurrect the cancelled swap');
 console.log('PASS — actual concurrent fold, covered feed readiness, busy admission, cold-load cancellation and one committed history boundary');
})().catch(error=>{console.error(error);process.exitCode=1});

(async()=>{
 const drain=async()=>{for(let i=0;i<40;i++)await Promise.resolve()},id=ids[1],f=boot(1,'',{}, {[id]:'hold'});let release,prepared=0;
 f.Modules.get(id).prepareFieldProjection=async(source,{onProgress})=>{assert.equal(source.sourceMarker,id);prepared++;onProgress(.4);await new Promise(r=>release=r);onProgress(1)};
 f.runtime.navigateGlobal('w');f.held.shift()();await drain();assert.equal(prepared,1);assert.equal(f.runtime.state.activeAddress,'');assert(!f.calls.has(id),'unfinished owner state was installed');assert(Math.abs(f.swaps.at(-1).progress()-.76)<1e-9);
 f.home.click({preventDefault(){}});await drain();release();await drain();assert.equal(f.runtime.state.activeAddress,'','late preparation resurrected cancelled encounter');
 f.runtime.navigateGlobal('w');await drain();assert.equal(f.runtime.state.activeAddress,'w');assert.equal(prepared,1,'completed preparation was rebuilt on retry');assert.equal(f.fetches.length,1);
 const refused=boot(1,'',{}, {[id]:'hold'});let tries=0;refused.Modules.get(id).prepareFieldProjection=async()=>{if(++tries===1)throw Error('preparation refused')};
 refused.runtime.navigateGlobal('w');refused.held.shift()();await drain();assert.equal(refused.runtime.state.activeAddress,'');assert(!refused.calls.has(id));assert.match(refused.stateEl.textContent,/UNAVAILABLE/);
 refused.runtime.navigateGlobal('w');await drain();assert.equal(refused.runtime.state.activeAddress,'w');assert.equal(tries,2);assert.equal(refused.fetches.length,1);
 console.log('owner preparation progresses before install, cancellation preserves scene, ready reuse and refused preparation retry PASS');
})().catch(e=>{console.error(e);process.exitCode=1});

(async()=>{
 // A pending successor is cancellable from any already-entered encounter.
 // Home used to be refused by the busy fold; Escape used to pop the old visit.
 const settle=async f=>{for(let i=0;i<100&&f.fold.busy;i++)await new Promise(r=>setTimeout(r,5));assert(!f.fold.busy)};
 for(const gesture of ['home','escape']){
  const f=boot(1,'',{}, {[ids[2]]:'hold'}, {},'real');
  f.emit('sss:enter-body',{from:ids[0],id:ids[1],origin:{x:120,y:140}});await settle(f);
  assert.equal(f.runtime.state.activeAddress,'w');assert.equal(f.runtime.state.stack.length,1);
  let localEscapes=0;f.Modules.get(ids[1]).canEscape=()=>true;f.Modules.get(ids[1]).escape=()=>{localEscapes++;return true};
  const prior=JSON.stringify(f.runtime.state),visits=f.history.length,arrivalCount=f.arrivals.length;
  f.runtime.navigateGlobal('wx');await new Promise(r=>setTimeout(r,60));
  assert.equal(f.runtime.pendingEncounter,true,'shared Escape priority cannot see the pending encounter');
  assert.equal(f.stateEl.dataset.handoffPhase,'loading');assert.match(f.stateEl.textContent,/LOADING.*ESC: RETURN/);
  assert.equal(f.runtime.state.activeAddress,'w');assert.equal(f.foldLayer.dataset.waiting,'true');
  if(gesture==='home')f.home.click({preventDefault(){}});else f.key({key:'Escape',preventDefault(){}});
  await settle(f);assert.equal(JSON.stringify(f.runtime.state),prior,'cancellation changed the prior encounter/container/stack');
  assert.equal(f.runtime.pendingEncounter,false,'cancelled resource acquisition still claimed Escape');assert.equal(localEscapes,0,'pending successor must cancel before local owner return');
  assert.equal(f.history.length,visits,'cancellation wrote a visit');assert.equal(f.stateEl.dataset.handoffPhase,undefined);
  assert.equal(f.stateEl.textContent,'','cancelled handoff leaves no stale loading message');
  assert.equal(f.foldLayer.dataset.waiting,undefined);assert(f.arrivals.length>arrivalCount,'cancelled approach did not return to its prior container');
  f.held.shift()();for(let i=0;i<40;i++)await Promise.resolve();
  assert.equal(JSON.stringify(f.runtime.state),prior,'late readiness resurrected the cancelled successor');assert.equal(f.history.length,visits);
 }
 console.log('pending Home/Escape from entered body preserve prior encounter, stack/history and camera return; late source cannot commit PASS');
})().catch(e=>{console.error(e);process.exitCode=1});

// Bounded declarations are actual boxes on the full presentation carrier.
// An unrelated identity exercises resize, camera lending and shared compass.
{
 const f=boot(1,'',{top:170}, {}, {}, false,null,true),u=f.runtime.ui.get(ids[0]);
 assert(u.bounded);assert.deepEqual({...u.carrier},{x:0,y:0,w:1000,h:800});
 const n={style:{width:'36rem',height:'max-content',right:'12px',setProperty(k,v){this[k]=v}},dataset:{},isConnected:true};u.bind(n,'slot');
 assert.equal(n.style.inlineSize,'500px');assert.equal(n.style.blockSize,'400px');assert.equal(n.style.right,'auto');assert.equal(n.style.overflow,'auto');assert.equal(n.style.contain,'layout paint');
 assert.deepEqual({...f.options.get(ids[0]).presentation()},{x:500,y:0,left:500,top:0,right:1000,bottom:400,width:500,height:400});
 const before=JSON.stringify(u.state);f.context.innerWidth=390;f.context.innerHeight=844;u.refresh();assert.equal(n.style.left,'195px');assert.equal(n.style.top,'0px');assert.equal(n.style.inlineSize,'195px');assert.equal(n.style.blockSize,'422px');assert.equal(JSON.stringify(u.state),before);
 const mini=f.elements.get('mini');f.emit('sss:safe-area');const layout=f.context.SSSDisplayMembraneGrid.snapshot();
 for(const k of ['left','top','width','height'])assert.equal(mini.style[k],layout.container[k]+'px');
 assert.equal(mini.style['--compass-field-width'],layout.pocket.width+'px');assert.equal(mini.style['--compass-field-height'],layout.pocket.height+'px');assert.equal(mini.dataset.gridBounded,'true');
 console.log('PASS — bounded arbitrary-owner grid enforces actual rectangles, unchanged addresses on resize, camera frame and shared compass bounds');
}

// An unrelated owner may lend an explicitly addressed reading span on the
// same quarter-turn; resize must not rewrite the declaration or other fields.
{
 const f=boot(1,'',{}, {}, {},false,null,true),u=f.runtime.ui.get(ids[0]);
 u.state.fields.slot.variants={upright:['w','x']};
 const n={style:{setProperty(k,v){this[k]=v}},dataset:{},isConnected:true};u.bind(n,'slot');
 const original=JSON.stringify(u.state);assert.equal(u.field('slot').variant,'default');
 assert.equal(n.style.inlineSize,'500px');assert.equal(n.style.blockSize,'400px');
 f.context.innerWidth=390;f.context.innerHeight=844;u.refresh();
 assert.equal(u.field('slot').variant,'upright');assert.equal(n.style.left,'195px');assert.equal(n.style.top,'0px');
 assert.equal(n.style.inlineSize,'195px');assert.equal(n.style.blockSize,'844px');assert.equal(JSON.stringify(u.state),original);
 f.context.innerWidth=800;f.context.innerHeight=600;u.refresh();assert.equal(u.field('slot').variant,'default');
 assert.equal(n.style.inlineSize,'400px');assert.equal(n.style.blockSize,'300px');assert.equal(JSON.stringify(u.state),original);
 console.log('PASS — owner-declared upright span follows the shared turn and live resize without mutating its state');
}

// An owner's compass alignment only affects the square inside the pocket.
{
 const f=boot(1,'',{}, {}, {},false,null,true),mini=f.elements.get('mini');
 const before=f.context.SSSDisplayMembraneGrid.snapshot().pocket;
 f.runtime.ui.get(ids[1]).state.elements.compass={kind:'panel',cells:['x'],anchor:'east'};
 f.runtime.navigateGlobal('w');
 assert.equal(mini.dataset.mapAnchor,'east');
 assert.deepEqual(f.context.SSSDisplayMembraneGrid.snapshot().pocket,before);
 f.runtime.navigateGlobal('');
 assert.equal(mini.dataset.mapAnchor,undefined,'leaving must release the requested alignment');
}

// The overview also lends the navigator to sites without their own compass.
// Its hidden site host can measure 0×0, but the global carrier is still real.
{
 const f=boot(1,'',{}, {}, {},false,null,true),u=f.runtime.ui.get(ids[0]),mini=f.elements.get('mini');
 u.state.splits.push('x','z');u.state.fields.compass.cells=['zx','zz'];
 u.state.fields.compass.variants={portrait:['z'],compact:['xz','zx','zz']};
 f.hosts.get(ids[0]).getBoundingClientRect=()=>({left:0,top:0,width:0,height:0,right:0,bottom:0});
 const assertGlobal=()=>{const s=f.context.SSSDisplayMembraneGrid.snapshot();for(const k of ['left','top','width','height'])assert.equal(mini.style[k],s.container[k]+'px');assert.deepEqual(s.compassInfo.cells,UI.fieldInfo(u.state,'compass').cells)};
 mini.dataset.mapChrome='86';f.context.innerWidth=1363;f.context.innerHeight=936;f.emit('sss:safe-area');
 assertGlobal();
 f.context.innerWidth=667;f.context.innerHeight=375;f.context.SSSDisplaySafeArea.refresh();f.emit('sss:navigator-measure');
 assertGlobal();
 f.context.innerWidth=390;f.context.innerHeight=844;f.emit('sss:safe-area');
 assertGlobal();
 console.log('PASS — a hidden overview lends its canonical compass to the global orientation');
}

assert(boot(1,'',{}, {}, {},false,null,'template').runtime.ui.get(ids[0]).bounded,'the supplied role declaration depended on an extra flag');
assert.throws(()=>boot(1,'',{}, {}, {},false,null,'intrinsic'),/require address-derived extents/);
console.log('PASS — common role declarations bind actual extents without an extra user sizing flag');

(async()=>{
 const id=ids[1];let calls=0;const prepare=async(_source,{dependency})=>{calls++;assert.equal(dependency,f.runtime.dependency)};
 const f=boot(1,'',{}, {},{},false,null,false,{[id]:prepare});assert(!f.runtime.fields.has(id),'inline prepared owner allocated a field before dependency readiness');
 f.runtime.navigateGlobal('w');for(let i=0;i<60;i++)await Promise.resolve();assert.equal(f.runtime.state.activeAddress,'w');assert.equal(calls,1);assert(f.runtime.fields.has(id));
 f.runtime.navigateGlobal('');for(let i=0;i<60;i++)await Promise.resolve();f.runtime.navigateGlobal('w');for(let i=0;i<60;i++)await Promise.resolve();assert.equal(calls,1,'same ready preparation is reused');
 console.log('PASS — identity dependency preparation before inline arbitrary-owner field allocation and entry, cached on revisit');
})().catch(e=>{console.error(e);process.exitCode=1});
