(() => {
'use strict';
const Nav=globalThis.SSSDisplayNavigation,H=globalThis.SSSSiteHolon,F=globalThis.SSSSiteFold,W=globalThis.SSSWorldView,Fields=globalThis.SSSInterlocutorFields,Safe=globalThis.SSSDisplaySafeArea,UI=globalThis.SSSUIGrid,Membrane=globalThis.SSSDisplayMembraneGrid;
const Modules=globalThis.SSSInterlocutorModules,RH=globalThis.SSSRepresentationHandoff;
if(!H||!F||!W||!Fields||!Safe||!UI||!Membrane||!RH||!(Modules instanceof Map)) throw new Error('Display runtime dependencies missing');
const SPEC=JSON.parse(document.getElementById('site-registry').textContent);
const PROJECTIONS=JSON.parse(document.getElementById('site-projections').textContent);
const FEED_URLS=JSON.parse(document.getElementById('site-feed-locations')?.textContent||'{}');
const OPENING_FEED_URLS=JSON.parse(document.getElementById('site-opening-feed-locations')?.textContent||'{}');
const UI_GRIDS=JSON.parse(document.getElementById('site-ui-grids').textContent);
const DEPENDENCIES=JSON.parse(document.getElementById('display-dependencies').textContent);
const GLOBAL_SCOPE='main';
/* The glass drop's current viewport geometry (or null). Display lends where it lies; what it means over a site is the site's. */
function lensNow(){const s=globalThis.SSSDisplayLens?.snapshot?.()?.lens;return s?{x:s.x,y:s.y,r:Math.min(s.hx,s.hy),hx:s.hx,hy:s.hy,round:s.round,corner:s.corner,angle:s.angle,lock:s.lock,held:!!s.held,docked:!!s.docked}:null}
function dependency(identity,member=''){
  if(typeof identity!=='string'||!identity)throw new TypeError('dependency identity required');
  const dep=DEPENDENCIES?.[identity];if(!dep)throw new Error('unknown Display dependency identity: '+identity);
  if(typeof member!=='string')throw new TypeError('dependency member must be a relative path');
  const path=member.replaceAll('\\','/');
  if(path.startsWith('/')||path.split('/').some(x=>x==='..'))throw new Error('dependency member escaped its body: '+member);
  return new URL(dep.base+path,document.baseURI).href;
}
function surfaceRect(host){
  const r=typeof host?.getBoundingClientRect==='function'?host.getBoundingClientRect():null;
  if(r&&Number.isFinite(r.width)&&Number.isFinite(r.height)){
    const left=Number(r.left)||0,top=Number(r.top)||0;
    return {left,top,right:Number.isFinite(r.right)?r.right:left+r.width,bottom:Number.isFinite(r.bottom)?r.bottom:top+r.height,width:r.width,height:r.height};
  }
  return {left:0,top:0,right:innerWidth,bottom:innerHeight,width:innerWidth,height:innerHeight};
}
/* UI declarations address the full site surface. Global occupied tissue
 * informs internal reading; it never shifts the site's canonical field. */
function safeCarrier(host){
  return carrierFor(surfaceRect(host));
}
function carrierFor(hr){
  return {x:0,y:0,w:hr.width,h:hr.height};
}
function makeSiteUI(id,host,raw){
  const state=UI.normalizeState(raw),bindings=new Map(),bounded=true;
  if(state.meta.extent==='intrinsic')throw new Error('Display UI fields require address-derived extents');
  const carrier=()=>safeCarrier(host);
  function field(name){
    const mode=UI.orientation(innerWidth,innerHeight),info=UI.carrierField(state,name,mode);
    return Object.freeze({id:name,label:info.label,cells:Object.freeze([...info.cells]),bounds:Object.freeze(UI.orientBounds(info.bounds,mode)),z:info.z,variant:info.variant||'default',orientation:mode});
  }
  function apply(el,name,hr=surfaceRect(host)){
    if(!el)throw new TypeError('UI field element required');
    const c=carrierFor(hr),info=field(name),b=info.bounds;
    // Stacking is deterministic within the site's isolated Display layer.
    const tie=Object.keys(state.fields).sort().indexOf(name);
    el.style.setProperty?.('--ui-field-x',(c.x+b.x*c.w)+'px');
    el.style.setProperty?.('--ui-field-y',(c.y+b.y*c.h)+'px');
    Object.assign(el.style,{
      position:'absolute',
      left:(c.x+b.x*c.w)+'px',
      top:(c.y+b.y*c.h)+'px',
      zIndex:String(4+info.z*64+tie)
    });
    Object.assign(el.style,{right:'auto',bottom:'auto',width:b.w*c.w+'px',height:b.h*c.h+'px',inlineSize:b.w*c.w+'px',blockSize:b.h*c.h+'px',minWidth:'0',minHeight:'0',maxWidth:'none',maxHeight:'none',maxInlineSize:'none',maxBlockSize:'none',boxSizing:'border-box',margin:'0',transform:'none',overflow:'auto',overflowWrap:'anywhere',overscrollBehavior:'contain',contain:'layout paint'});
    if(el.dataset){
      el.dataset.uiField=name;el.dataset.uiVariant=info.variant;el.dataset.uiBounded='true';
      // Only a field actually meeting the viewport edge shares its global
      // occupied tissue. This remains geometric, independent of site names.
      const hostEdge=hr.right;
      el.dataset.uiGlobalRight=String(info.orientation==='portrait'&&Math.abs(hostEdge-(1-b.x-b.w)*c.w-innerWidth)<.5);
    }
    return el;
  }
  function bind(el,name){bindings.set(el,name);return apply(el,name)}
  function refresh(){
    // All absolute bindings in this pass inhabit the same measured host.
    let hr;
    for(const [el,name] of [...bindings]){
      if(el.isConnected===false){bindings.delete(el);continue}
      apply(el,name,hr??=surfaceRect(host));
    }
  }
  function rect(name,global=false){const hostRect=surfaceRect(host),c=carrierFor(hostRect),b=field(name).bounds,x=c.x+b.x*c.w+(global?hostRect.left:0),y=c.y+b.y*c.h+(global?hostRect.top:0),width=b.w*c.w,height=b.h*c.h;return {x,y,left:x,top:y,right:x+width,bottom:y+height,width,height}}
  return Object.freeze({id,state,field,rect,bind,refresh,bounded,get carrier(){return Object.freeze({...carrier()})}});
}
// Direct registry edits and runtime remounts invalidate the same inventory.
let inventory=null;
const relations=H.createRegistry();
const registry=Object.freeze({...relations,
  mount(id,placement){inventory=null;return relations.mount(id,placement)},
  unmount(id){inventory=null;return relations.unmount(id)}
});
const specs=new Map(),surfaces=new Map(),uiById=new Map();
for(const s of SPEC.interlocutors||[]){
  const site=H.defineInterlocutor({id:s.id,localScope:s.local_scope,shader:s.shader,manifestation:s.manifestation,state:{activity:null}});
  registry.register(site);specs.set(site.id,s);
}
for(const m of SPEC.mounts||[]) registry.mount(m.interlocutor,{scope:m.scope,address:m.address});
for(const id of specs.keys()){
  const host=document.querySelector(`[data-interlocutor="${CSS.escape(id)}"]`);
  if(!host) throw new Error('missing interlocutor surface: '+id);
  const canvas=host.querySelector('.interlocutor-background'),labelHost=host.querySelector('.interlocutor-field-labels'),content=host.querySelector('.interlocutor-content');
  if(!canvas||!labelHost||!content) throw new Error('incomplete interlocutor surface: '+id);
  const module=Modules.get(id);if(!module) throw new Error('missing interlocutor module: '+id);
  if(!(id in PROJECTIONS)) throw new Error('missing interlocutor projection: '+id);
  if(!(id in UI_GRIDS)) throw new Error('missing interlocutor UI grid: '+id);
  const preview=PROJECTIONS[id],deferred=Object.prototype.hasOwnProperty.call(FEED_URLS,id);
  // A public _feed preview belongs to this child. Full source is not present yet.
  // An unopted-in site keeps its existing eager source/renderer behavior.
  const previewFieldProjection=deferred
    ?(module.feedPreview?module.feedPreview(preview):preview)
    :(module.fieldProjection?module.fieldProjection(preview):preview);
  if(!previewFieldProjection?.root)throw new Error('site preview lacks a rooted body: '+id);
  const projection=deferred?null:preview,fieldProjection=previewFieldProjection,ui=makeSiteUI(id,host,UI_GRIDS[id]);
  uiById.set(id,ui);surfaces.set(id,{host,canvas,labelHost,content,module,projection,fieldProjection,previewFieldProjection,ui});
}
const rootResolved=registry.resolve(GLOBAL_SCOPE,'',{width:innerWidth,height:innerHeight});
if(!rootResolved.interlocutors.length) throw new Error('Display site-space has no overview interlocutor');
const ROOT_IDS=rootResolved.interlocutors.map(x=>x.interlocutorId);
const rootSurface=surfaces.get(ROOT_IDS[0]);
const GLOBAL_PROJECTION=rootSurface.fieldProjection;
if(!rootSurface.projection||!GLOBAL_PROJECTION?.root) throw new Error('overview interlocutor must expose its full public root; an outer preview cannot replace site-space authority');
const activity=H.createActivityBus(registry),fold=F.createFold(document.getElementById('tetra-fold'));
const home=document.getElementById('root-home'),ascent=document.getElementById('display-ascent'),ascentLabel=document.getElementById('display-ascent-label'),ascentSlot=document.getElementById('display-ascent-slot'),stateEl=document.getElementById('site-state'),stage=document.getElementById('interlocutor-stage');
let pendingEncounter=null;
const fieldById=new Map();
/* A site floats inside the container the witness came through: the encounter it
 * was entered from on the walked stack, else the overview interlocutor that
 * contains all of site-space. Its geometric path inside that host is its mount
 * address relative to the host's own. Central Display names no specimen. */
const hostStructures=new Map();
function placeIn(hostId,root,path){let st=hostStructures.get(hostId);if(!st){st=Nav.collectStructure(root);hostStructures.set(hostId,st)}return Fields.placement(st,path)}
function hostEnvironment(id){
  const m=registry.getMount(id);if(!m||m.scope!==GLOBAL_SCOPE||!activeIds.includes(id))return null;
  const from=stack.length?stack.at(-1).activeIds.find(x=>x!==id):null,hostId=from||ROOT_IDS.find(x=>x!==id);
  if(!hostId)return null;const hm=registry.getMount(hostId);if(!hm||!m.rawAddress.startsWith(hm.rawAddress)||m.rawAddress===hm.rawAddress)return null;
  const hs=surfaces.get(hostId),shader=hs?.module?.shader,root=hs?.fieldProjection?.root;
  if(!shader?.fragment||!root)return null;
  const path=m.rawAddress.slice(hm.rawAddress.length);
  return Object.freeze({hostId,shader,palette:specs.get(hostId)?.shader?.palette,path,place:placeIn(hostId,root,path)});
}
/* Organisms float as bodies inside the overview interlocutor that contains all of
 * site-space, each at its mount cell. Nested hosting beyond one membrane is not yet
 * realized. */
const noBodies=Object.freeze([]);
function floatingBodies(id){
  return ROOT_IDS.includes(id)?siteInventory().bodies:noBodies;
}
function activateField(id){
  if(fieldById.has(id))return fieldById.get(id);
  const surface=surfaces.get(id),spec=specs.get(id);
  if(!surface?.projection)throw new Error('site detail not acquired: '+id);
  if(surface.fieldProjection===surface.previewFieldProjection && FEED_URLS[id]){
    inventory=null;
    surface.fieldProjection=surface.module.fieldProjection?surface.module.fieldProjection(surface.projection):surface.projection;
  }
  const field=Fields.create({id,element:surface.host,canvas:surface.canvas,labelHost:surface.labelHost,projection:surface.fieldProjection,palette:spec.shader?.palette,inspectable:Boolean(spec.manifestation?.background_inspect),draggable:spec.manifestation?.background_drag!==false,localScope:spec.local_scope,environment:()=>hostEnvironment(id),bodies:()=>floatingBodies(id),presentation:()=>surface.ui.bounded&&surface.ui.state.fields.viewport?surface.ui.rect('viewport'):null});
  fieldById.set(id,field);return field;
}
// Unprepared small/inlined bodies keep their established eager behavior.
// An owner with preparation waits for its identity dependencies before field allocation.
// Feed-opted children remain real mounted identities without GPU initialization.
for(const [id,s] of surfaces)if(s.projection&&typeof s.module.prepareFieldProjection!=='function')activateField(id);
const detailHandoff=RH.create({limit:2}),preparationHandoff=RH.create({limit:2}),feedProgress=new Map();
const yieldPreparation=()=>new Promise(resolve=>setTimeout(resolve,0));
async function readFeed(id,entry,options){
  if(typeof entry!=='string'||!/^assets\/[a-f0-9]{16}\/site-[a-z0-9-]+-(?:feed|opening)\.json$/.test(entry))throw new Error('untrusted feed source for '+id);
  const data=await globalThis.SSSFeedAcquisition.acquire(new URL(entry,document.baseURI),options);
  if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('malformed public feed for '+id);
  return data;
}
function acquireDetail(id){
  const s=surfaces.get(id);if(!s)throw new Error('unknown site identity: '+id);
  if(s.projection)return null;
  const opening=OPENING_FEED_URLS[id],retry=detailHandoff.get(id)?.status==='failed';
  return detailHandoff.request(id,()=>readFeed(id,opening||FEED_URLS[id],{boundedOpening:!!opening,retry,onProgress:value=>feedProgress.set(id,value)})
    .then(detail=>{s.projection=detail;feedProgress.set(id,.6);return detail}),{retryFailed:true}).promise;
}
function acquireTarget(ids){
  const jobs=ids.map(id=>{
    const acquired=acquireDetail(id),s=surfaces.get(id);
    if(!acquired&&(fieldById.has(id)||typeof s.module.prepareFieldProjection!=='function')){feedProgress.set(id,1);return null}
    const record=preparationHandoff.request(id,()=>Promise.resolve(acquired).then(async()=>{
      if(typeof s.module.prepareFieldProjection==='function'&&!fieldById.has(id)){
        await s.module.prepareFieldProjection(s.projection,{dependency,yieldControl:yieldPreparation,onProgress:value=>feedProgress.set(id,.6+.4*Math.max(0,Math.min(1,value)))});
      }
      feedProgress.set(id,1);
    }),{retryFailed:true});
    return record.promise;
  }).filter(Boolean);
  return jobs.length?Promise.all(jobs):null;
}
let activeIds=[...ROOT_IDS],activeAddress='',stack=[],restoring=false;
function sameIds(a,b){return a.length===b.length&&a.every((x,i)=>x===b[i])}
/* A walked parent is a container that actually offers the child body. A mount's
 * textual prefix and an earlier visit alone do not cross an organism membrane. */
function structuralStack(ids,frames=[]){
  if(sameIds(ids,ROOT_IDS))return [];
  const result=[],seen=new Set(ids);let children=ids;
  for(let i=frames.length-1;i>=0;i--){
    const p=frames[i];if(!p||!Array.isArray(p.activeIds)||p.activeIds.some(id=>seen.has(id)))break;
    const r=resolveGlobal(p.activeAddress||'');
    if(!p.activeIds.every(id=>r.interlocutors.some(x=>x.interlocutorId===id)))break;
    const offered=new Set(p.activeIds.flatMap(id=>floatingBodies(id).map(b=>b.id)));
    if(!children.every(id=>offered.has(id)))break;
    result.unshift({activeIds:[...p.activeIds],activeAddress:p.activeAddress||'',localView:typeof p.localView==='string'?p.localView:''});
    if(sameIds(p.activeIds,ROOT_IDS))return result;
    p.activeIds.forEach(id=>seen.add(id));children=p.activeIds;
  }
  return [{activeIds:[...ROOT_IDS],activeAddress:'',localView:''}];
}
function resolveGlobal(path=''){return registry.resolve(GLOBAL_SCOPE,path,{width:innerWidth,height:innerHeight})}
function snap(){return {globalScope:GLOBAL_SCOPE,activeIds:[...activeIds],activeAddress,stack:stack.map(x=>({...x,activeIds:[...x.activeIds]})),localView:W.view}}
function composition(){const c=H.composeInterlocutors(activeIds.map(interlocutorId=>({interlocutorId})),{width:innerWidth,height:innerHeight});document.documentElement.dataset.composition=c.mode;document.documentElement.dataset.compositionAxis=c.axis||'';stage.dataset.composition=c.mode;stage.dataset.axis=c.axis||'';stage.style.setProperty('--interlocutor-columns',String(c.columns||1));return c}
function syncMembraneGrid(){
 const navigator=uiById.get(ROOT_IDS[0]);
 const ui=activeIds.map(id=>uiById.get(id)).find(u=>u?.bounded&&u.state.fields.compass)||navigator;
 const mini=document.getElementById('mini');if(!mini||!navigator?.bounded||!navigator.state.fields.compass)return;
 // Local grid elements may align the instrument inside the shared pocket.
 const anchor=activeIds.map(id=>uiById.get(id)?.state.elements.compass?.anchor).find(Boolean);
 if(anchor)mini.dataset.mapAnchor=anchor;else delete mini.dataset.mapAnchor;
 // The navigator belongs to the outer membrane. A mounted site's controls
 // must not replace its address and shrink the map when entering that site.
 const info=navigator.field('compass',{x:0,y:0,w:innerWidth,h:innerHeight});mini.dataset.gridBounded='true';
 Membrane.useCompass(navigator.state,info);
 const layout=Membrane.snapshot(),r=layout.container;
 globalThis.SSSDisplayGlass?.invalidate?.();
 if(ascentSlot){
   const a=Membrane.rect('ascent');
   const position={left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'};
   for(const [k,v]of Object.entries(position))if(ascentSlot.style[k]!==v)ascentSlot.style[k]=v;
 }
 const values={left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',right:'auto',bottom:'auto',transform:'none'};
 for(const [k,v]of Object.entries(values))if(mini.style[k]!==v)mini.style[k]=v;
 for(const [k,v]of [['--compass-field-height',layout.pocket.height+'px'],['--compass-field-width',layout.pocket.width+'px']])if(mini.style.getPropertyValue?.(k)!==v)mini.style.setProperty?.(k,v);
 for(const name of ['pocket','help','trigger','legal']){
   const f=Membrane.relative(name);
   for(const [axis,value]of Object.entries({x:f.x,y:f.y,w:f.w,h:f.h})){
     const k='--membrane-'+name+'-'+axis,v=(value*100)+'%';
     if(mini.style.getPropertyValue?.(k)!==v)mini.style.setProperty?.(k,v);
   }
 }
 const hb=ui.state.fields.header?ui.field('header').bounds:null,header=hb?{width:hb.w*innerWidth,height:hb.h*innerHeight}:null;
 if(header){
   const rootStyle=document.documentElement.style;
   const portrait=UI.orientation(innerWidth,innerHeight)==='portrait';
   const statusWidth=portrait?Math.min(header.width,Membrane.topCapacity(innerWidth,innerHeight).width):header.width;
   if(rootStyle?.getPropertyValue?.('--display-header-field-width')!==statusWidth+'px')rootStyle?.setProperty?.('--display-header-field-width',statusWidth+'px');
   // The global edge turns with the membrane and spans the carrier's long
   // axis. A site's short upright title field cannot clip those controls.
   for(const name of ['display-header','display-membrane-status']){const el=document.getElementById(name);if(!el)continue;for(const [k,v]of Object.entries({maxWidth:header.width+'px',maxHeight:(portrait?innerHeight:header.height)+'px',overflow:'hidden'}))if(el.style[k]!==v)el.style[k]=v}
 }
}
function siteTitle(id){const root=surfaces.get(id)?.fieldProjection?.root;return root?.[W.language]||specs.get(id)?.title||root?.noun||id.replace(/^organism:/,'')}
function handoffStatus(){
  if(!pendingEncounter){delete stateEl.dataset.handoffPhase;stateEl.textContent='';return}
  const {phase,ids}=pendingEncounter,de=W.language==='de';
  stateEl.dataset.handoffPhase=phase;
  stateEl.textContent=(phase==='opening'?(de?'ÖFFNEN':'OPENING'):(de?'LADEN':'LOADING'))+' · '+ids.map(siteTitle).join(' + ')+' · '+(de?'ESC: ZURÜCK':'ESC: RETURN');
}
// The compass sees every mount. The overview field receives only drawable
// previews, in registry order. Neither list owns projected positions or drift.
function siteInventory(){
  if(inventory&&inventory.language===W.language)return inventory;
  const loci=new Map(),bodies=[];
  for(const id of specs.keys()){
    const m=registry.getMount(id);if(!m||m.scope!==GLOBAL_SCOPE)continue;
    let t=loci.get(m.locus);
    if(!t){t={path:m.rawAddress,locus:m.locus,interlocutorIds:[],titles:{},bodies:[]};loci.set(m.locus,t)}
    if(m.rawAddress.length<t.path.length||(m.rawAddress.length===t.path.length&&m.rawAddress<t.path))t.path=m.rawAddress;
    if(!t.interlocutorIds.includes(id))t.interlocutorIds.push(id);
    t.titles[id]=siteTitle(id);
    if(!m.rawAddress)continue;
    t.bodies.push(Object.freeze({id,path:m.rawAddress}));
    if(ROOT_IDS.includes(id))continue;
    const surface=surfaces.get(id),shader=surface?.module?.shader,projection=surface?.previewFieldProjection,root=projection?.root;
    if((shader?.body?.fragment||shader?.fragment)&&root)bodies.push(Object.freeze({id,path:m.rawAddress,shader,root,projection,palette:specs.get(id)?.shader?.palette,title:t.titles[id]}));
  }
  const targets=[...loci.values()].sort((a,b)=>a.path.length-b.path.length||a.path.localeCompare(b.path));
  for(const t of targets){
    Object.freeze(t.interlocutorIds);Object.freeze(t.titles);Object.freeze(t.bodies);Object.freeze(t);
  }
  inventory={language:W.language,bodies:Object.freeze(bodies),targets:Object.freeze(targets)};
  return inventory;
}
function globalTargets(){return siteInventory().targets}
// Preserve synchronous view events for other observers. These changes already
// have an explicit final render, so this runtime ignores intermediate views.
let syncingView=false;
function syncView(change){
  const previous=syncingView;
  syncingView=true;
  try{change()}finally{syncingView=previous}
}
function syncGlobalNavigator(){
  syncView(()=>{
    const r=resolveGlobal(activeAddress);
    W.setGlobalTargets(globalTargets());W.setActiveGlobalAddress(activeAddress,r.locus);
  });
}
function inspectCapable(ids=activeIds){return ids.some(id=>Boolean(specs.get(id)?.manifestation?.background_inspect))}
function resetSurface(id){const s=surfaces.get(id);if(!s)return;if(typeof s.module.unmount==='function')s.module.unmount({host:s.host,content:s.content,projection:s.projection});else{s.host.hidden=true;s.content.replaceChildren()}}
let renderedIds=new Set();
let installingEncounter=false;
function renderFailure(id,cause){const error=new Error('Body unavailable: '+id+(cause?.message?' · '+cause.message:''));error.code='RENDER_UNAVAILABLE';error.cause=cause;return error}
function render(path=W.view,{retainPrior=false,requireReady=false}={}){
  if(!retainPrior)for(const id of surfaces.keys())resetSurface(id);
  for(const id of activeIds){
    const s=surfaces.get(id),spec=specs.get(id);if(!s||!spec)continue;
    const localPath=spec.manifestation?.background_inspect?(path||''):'';
    let accepted;
    try{accepted=s.module.render({id,host:s.host,content:s.content,projection:s.projection,path:localPath,language:W.language,activity:registry.getInterlocutor(id)?.state?.activity||null,safeArea:Safe.snapshot(),backgroundDrag:spec.manifestation?.background_drag!==false,dependency,lens:lensNow,ui:s.ui})}
    catch(error){if(requireReady)throw renderFailure(id,error);throw error}
    if(requireReady&&(accepted===false||s.host.hidden))throw renderFailure(id);
  }
  if(retainPrior&&requireReady){
    // During this synchronous covered preparation, take the previous hosts
    // out of the grid without unmounting them or giving their fields a hidden
    // animation frame. Restore them if any candidate refuses its first paint.
    const prior=[...surfaces].filter(([id,s])=>!activeIds.includes(id)&&!s.host.hidden).map(([,s])=>s.host);
    for(const host of prior)host.hidden=true;
    try{
      composition();syncMembraneGrid();Safe.refresh();
      for(const id of activeIds){const field=fieldById.get(id);if(!field||!field.prepareFrame())throw renderFailure(id,new Error('prepared frame unavailable'))}
    }catch(error){for(const host of prior)host.hidden=false;throw error}
  }
  if(retainPrior)for(const id of surfaces.keys())if(!activeIds.includes(id))resetSurface(id);
  for(const id of activeIds)if(!renderedIds.has(id))fieldById.get(id)?.arriveFrom(null);
  renderedIds=new Set(activeIds);
  syncResidents();
  composition();syncMembraneGrid();Safe.refresh();
  handoffStatus();
  document.documentElement.dataset.scope=GLOBAL_SCOPE;
}
/* Background inspection is local. Global encounter changes happen only through explicit global target events. */
/* The address hash is an input as well as a witness: a typed, linked or restored
 * #scope:address moves the global encounter there. A hash of another form
 * (a skip link, a foreign anchor) is not an address and is left alone. */
// Keep one view per raw address, including when distinct addresses share a locus.
function residents(address){
  return registry.getRawOccupants(GLOBAL_SCOPE,address).slice().sort();
}
function focused(path,id=null){
  if(!/^[wxyz]*$/.test(path))return null;
  const room=resolveGlobal(path);
  const target=id && room.interlocutors.find(x=>x.interlocutorId===id);
  if(id && (!target || target.mount.rawAddress!==path))return null;
  const interlocutors=room.interlocutors.filter(x=>{
    const raw=x.mount.rawAddress;
    return x.interlocutorId===(target?.mount.rawAddress===raw?id:residents(raw)[0]);
  });
  return {...room,interlocutors};
}
function hashFor(address,ids=activeIds){
  const base='#'+encodeURIComponent(GLOBAL_SCOPE)+':'+encodeURIComponent(address||'overview');
  const chosen=ids.find(id=>{
    const raw=registry.getMount(id)?.rawAddress;
    return raw!==undefined && residents(raw)[0]!==id;
  });
  return chosen ? base+'@'+encodeURIComponent(chosen) : base;
}
function hashTarget(hash){
  const m=/^#([^:]*):([^@]*)(?:@(.+))?$/.exec(hash||'');
  if(!m)return null;
  try{
    if(decodeURIComponent(m[1])!==GLOBAL_SCOPE)return null;
    const raw=decodeURIComponent(m[2]);
    return {path:raw==='overview'?'':raw,id:m[3]?decodeURIComponent(m[3]):null};
  }catch(_){return null}
}
function syncResidents(){
  const nav=document.getElementById('display-residents');
  if(!nav)return;
  nav.replaceChildren();
  nav.setAttribute('aria-label',W.language==='de'?'Am selben Ort':'At this address');
  for(const current of activeIds){
    const raw=registry.getMount(current)?.rawAddress;
    const ids=residents(raw);
    if(ids.length<2)continue;
    for(const id of ids){
      const a=document.createElement('a');
      a.textContent=siteTitle(id);a.href=hashFor(raw,[id]);a.dataset.resident=id;
      if(current===id)a.setAttribute('aria-current','page');
      a.addEventListener('click',e=>{
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
        e.preventDefault();
        navigateGlobal(raw,true,{x:e.clientX,y:e.clientY},stack,null,id);
      });
      nav.append(a);
    }
  }
  nav.hidden=!nav.childElementCount;
}
function writeHistory(mode){if(mode&&!restoring)history[mode==='replace'?'replaceState':'pushState'](snap(),'',hashFor(activeAddress))}
function setLocalView(path='',source='restore'){syncView(()=>{if(path)W.inspect(path,source);else W.clearInspection(source)});render(W.view)}
/* Detail data is only one readiness boundary. Paint the candidate under the
 * membrane before retiring the prior body, and roll back a refused renderer. */
function installEncounter(ids,address,nextStack,localView='',source='encounter-change'){
  const prior=snap(),priorRendered=new Set(renderedIds),priorText=stateEl.textContent;
  installingEncounter=true;
  try{
    for(const id of ids)activateField(id);
    activeIds=[...ids];activeAddress=address;stack=structuralStack(ids,nextStack);syncGlobalNavigator();
    if(inspectCapable(activeIds)&&localView)W.inspect(localView,source);else W.clearInspection(source);
    render(W.view,{retainPrior:true,requireReady:true});
  }catch(error){
    for(const id of ids)if(!prior.activeIds.includes(id)){
      try{resetSurface(id)}catch(cleanup){console.warn('refused body cleanup failed',cleanup)}
      const s=surfaces.get(id);if(s)s.host.hidden=true;
    }
    activeIds=prior.activeIds;activeAddress=prior.activeAddress;stack=prior.stack;renderedIds=priorRendered;syncGlobalNavigator();
    if(inspectCapable(activeIds)&&prior.localView)W.inspect(prior.localView,'refused-encounter');else W.clearInspection('refused-encounter');
    composition();syncMembraneGrid();Safe.refresh();stateEl.textContent=priorText;
    throw error;
  }finally{installingEncounter=false}
}
function enter(r,path,push=true,parents=[]){
  if(!r.interlocutors.length)return false;
  // Expensive per-site geometry is installed only at the membrane crossing,
  // under the closing fold; the parent proxy has remained visible until now.
  const nextStack=structuralStack(r.interlocutors.map(x=>x.interlocutorId),parents);
  installEncounter(r.interlocutors.map(x=>x.interlocutorId),path,nextStack);
  writeHistory(push);
  return true;
}
let handoffIntent=0,cancelHandoff=null;
function nextHandoff(){cancelHandoff?.();cancelHandoff=null;pendingEncounter=null;handoffStatus();return ++handoffIntent}
function hasPendingEncounter(){return Boolean(pendingEncounter&&fold.busy&&cancelHandoff)}
function cancelPendingEncounter(){
  if(!hasPendingEncounter())return false;
  nextHandoff();
  for(const id of activeIds)fieldById.get(id)?.arriveFrom(null);
  render(W.view);
  return true;
}
function feedWound(error){
  console.warn('Display representation handoff refused; prior encounter preserved',error);
  // A refused target returns the still-active approached field to its walked
  // container as well as preserving the prior identity and visit boundary.
  for(const id of activeIds)fieldById.get(id)?.arriveFrom(null);
  stateEl.dataset.feedWound=String(error?.message||error);
  pendingEncounter=null;handoffStatus();
  stateEl.textContent=(error?.code==='RENDER_UNAVAILABLE'?'ENCOUNTER UNAVAILABLE':'FEED UNAVAILABLE')+' · RETRY THE ENCOUNTER';
  writeHistory('replace');
}
function navigateGlobal(path,push=true,origin=null,parents=[],contact=null,id=null){
  const r=focused(path,id||contact?.id);if(!r?.interlocutors.length)return false;
  const ids=r.interlocutors.map(x=>x.interlocutorId);
  if(fold.busy)return false;
  const token=nextHandoff();
  if(path===activeAddress&&sameIds(ids,activeIds)){if(inspectCapable())setLocalView('','global-current');if(push==='replace')writeHistory('replace');return true}
  const context={origin,from:activeAddress,to:path,onClosing:duration=>{
    if(token!==handoffIntent)return;
    const owner=contact?.from||activeIds[0],site=contact?.id||ids[0]
    const fld=fieldById.get(owner)
    if(fld&&surfaces.get(owner)?.module?.shader?.linkedOverview&&globalThis.SSSDisplayLens?.enterLens(owner+'|'+site,Math.min(duration,1100))){
      context.riding=true
      fld.approachBody(site,Math.min(duration,1100))
      return
    }
    if(contact)fieldById.get(contact.from)?.approachBody(contact.id);
    globalThis.SSSDisplayLens?.departFrom?.(origin,duration);
  }};
  const acquired=acquireTarget(ids);
  // Acquisition and owner preparation drive a moving, deliberately incomplete
  // fill. Failure/cancellation reverse it over the still-live prior encounter.
  const ready=acquired?Promise.race([acquired.then(()=>{if(token===handoffIntent&&pendingEncounter){pendingEncounter.phase='opening';handoffStatus()}return {ok:true}},error=>({ok:false,error})),new Promise(resolve=>{cancelHandoff=()=>resolve({cancelled:true})})]):null;
  context.readiness=ready;context.progress=()=>ids.reduce((sum,id)=>sum+(feedProgress.get(id)||0),0)/Math.max(1,ids.length);
  const commit=()=>{if(token!==handoffIntent)return false;pendingEncounter=null;handoffStatus();const ok=enter(r,path,push,parents);if(context.riding)globalThis.SSSDisplayLens.finishLens(ok!==false);return ok};
  const swap=()=>fold.swap(()=>ready?ready.then(result=>{if(result.cancelled)return false;if(!result.ok)throw result.error;return commit()}):commit(),context);
  const launch=()=>{try{const result=swap();if(result&&typeof result.catch==='function')result.catch(error=>{if(token===handoffIntent)feedWound(error)})}catch(error){if(token===handoffIntent)feedWound(error)}};
  if(acquired){pendingEncounter={ids,phase:'loading'};handoffStatus()}
  launch();
  return true;
}
function leave(push=true){
  if(!stack.length)return false;
  nextHandoff();
  const prev=stack.at(-1);
  try{installEncounter(prev.activeIds,prev.activeAddress||'',stack.slice(0,-1),prev.localView,'return');writeHistory(push);return true}
  catch(error){feedWound(error);return false}
}
/* A live site can own a finer return than its enclosing membrane. The runtime
 * asks the active site first and never infers its inner navigation state. */
function canLocalEscape(){return [...activeIds].reverse().some(id=>surfaces.get(id)?.module?.canEscape?.()===true)}
function escapeLocal(sourceId=null){for(const id of sourceId?[sourceId]:[...activeIds].reverse()){const m=surfaces.get(id)?.module;if(m?.canEscape?.()===true&&m.escape?.()===true)return true}return false}
function ascendFromControl(sourceId=null,source='ascent:control'){
  if(fold.busy)return false;
  // Site-owned finer returns precede the same field ascent that an empty
  // contact used to invoke; the field itself owns local walk and membrane.
  if(escapeLocal(sourceId))return true;
  const field=fieldById.get(sourceId||activeIds.at(-1));if(!field)return false;
  field.ascend(source);return true;
}
function ascentLanguage(){
  if(!ascent)return;
  const de=W.language==='de',label=de?'Eine Ebene zurück':'Go back one level';
  ascent.setAttribute('aria-label',label);ascent.setAttribute('title',label);
  if(ascentLabel)ascentLabel.textContent=de?'ZURÜCK':'BACK';
}
// The addressed slot locates Back. Only its visibly inset button owns contact.
function isAscentPoint(x,y){
  if(!ascent?.getBoundingClientRect)return false;
  const r=ascent.getBoundingClientRect();
  return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;
}
addEventListener('sss:view',e=>{if(installingEncounter||syncingView||e.detail.scopeId!==GLOBAL_SCOPE)return;render(e.detail.path||'')});
addEventListener('sss:global-navigate',e=>{if(e.detail?.scopeId!==GLOBAL_SCOPE)return;navigateGlobal(e.detail.path??'',true,e.detail.origin||null,[],null,e.detail.residentId)});
/* Ascent past a site's own root continues through the membrane: the same
 * gesture returns to the container the witness came through. */
addEventListener('sss:enter-body',e=>{const d=e.detail||{};if(!d.id||!activeIds.includes(d.from)||!floatingBodies(d.from).some(b=>b.id===d.id))return;const m=registry.getMount(d.id);if(m&&m.scope===GLOBAL_SCOPE)navigateGlobal(m.rawAddress,true,d.origin||null,[...stack,{activeIds:[...activeIds],activeAddress,localView:W.view}],{from:d.from,id:d.id})});
addEventListener('sss:outside-doubleclick',e=>{const id=e.detail?.id;if(id&&activeIds.includes(id))ascendFromControl(id,'ascent:doubleclick')});
/* Leaving an organism is the same transition as arriving: the membrane closes,
 * the host returns, and the host camera zooms out from the body it left. */
addEventListener('sss:membrane-ascend',e=>{
  const id=e.detail?.id;if(!id||!activeIds.includes(id)||fold.busy)return;
  if(!stack.length&&!activeAddress)return; /* already the outermost container: nothing to ascend into */
  const env=hostEnvironment(id);
  const back=()=>{let returned=false;if(stack.length)returned=leave();else{const r=resolveGlobal('');if(r.interlocutors.length)returned=enter(r,'',true)}if(returned&&env)fieldById.get(env.hostId)?.arriveFrom(env.place,id)};
  const origin={x:innerWidth/2,y:innerHeight/2};
  try{const result=fold.swap(back,{origin,from:activeAddress,to:'',onClosing:duration=>globalThis.SSSDisplayLens?.departFrom?.(origin,duration)});if(result&&typeof result.catch==='function')result.catch(feedWound)}catch(error){feedWound(error)}
});
addEventListener('sss:language',()=>{ascentLanguage();syncGlobalNavigator();render(W.view)});
// Safe.refresh synchronously dispatches this event after measuring. Bind
// once to that result, including separate preparation and rollback passes.
addEventListener('sss:safe-area',()=>{syncMembraneGrid();for(const ui of uiById.values())ui.refresh()});
addEventListener('sss:navigator-measure',()=>{const mini=document.getElementById('mini'),before=mini?.style.top+':'+mini?.style.height;syncMembraneGrid();if(before!==mini?.style.top+':'+mini?.style.height)Safe.refresh()});
addEventListener('resize',()=>{composition();Safe.refresh()});
ascent?.addEventListener('click',e=>{e.preventDefault();ascendFromControl()});ascentLanguage();
home.addEventListener('click',e=>{e.preventDefault();if(cancelPendingEncounter())return;if(activeAddress||!sameIds(activeIds,ROOT_IDS))navigateGlobal('',true,{x:innerWidth/2,y:innerHeight/2});else{nextHandoff();setLocalView('','home')}});
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(e.key==='Escape'){e.preventDefault();if(cancelPendingEncounter())return;if(escapeLocal())return;if(stack.length)leave();else home.click()}});
activity.subscribe(e=>{if(e.projectionChanged||e.semanticChanged)inventory=null;const site=registry.getInterlocutor(e.interlocutorId);if(site)site.state.activity=e;fieldById.get(e.interlocutorId)?.pulse();if(activeIds.includes(e.interlocutorId))render(W.view)});
function receiveActivity(event){return activity.receive(event)}
addEventListener('sss:activity',e=>{if(e.detail)receiveActivity(e.detail)});
/* A stored visit carries body identities as well as their former address.
 * Reacquire the current mount before restoring an identity after relocation. */
function historyAddress(ids,prior){
  const matches=path=>{
    const members=resolveGlobal(path).interlocutors;
    const raw=new Set(members.map(x=>x.mount.rawAddress));
    return ids.length===raw.size && ids.every(id=>members.some(x=>x.interlocutorId===id)&&raw.delete(registry.getMount(id).rawAddress));
  };
  if(matches(prior))return prior;
  for(const id of ids){const m=registry.getMount(id);if(m?.scope===GLOBAL_SCOPE&&matches(m.rawAddress))return m.rawAddress}
  throw new Error('stored encounter no longer has a matching mounted body');
}
/* An unresolvable address is answered by restoring the truthful current hash. */
function followHash(target=hashTarget(location.hash)){
  if(!target)return;
  if(!navigateGlobal(target.path,'replace',{x:innerWidth/2,y:innerHeight/2},[],null,target.id))writeHistory('replace')
}
addEventListener('popstate',e=>{
  if(!e.state){followHash();return}
  const desired=e.state,ids=desired.activeIds||[...ROOT_IDS],token=nextHandoff();
  let address;try{address=historyAddress(ids,desired.activeAddress||'')}catch(error){feedWound(error);writeHistory('replace');return}
  const restore=()=>{
    if(token!==handoffIntent)return;
    restoring=true;
    try{installEncounter(ids,address,desired.stack||[],desired.localView,'history')}
    catch(error){restoring=false;feedWound(error)}
    finally{restoring=false}
    if(address!==(desired.activeAddress||''))writeHistory('replace');
  };
  const acquired=acquireTarget(ids);
  if(acquired)acquired.then(restore).catch(error=>{if(token===handoffIntent)feedWound(error)});
  else restore();
});
/* Fallback for a substrate that changes the fragment without popstate; history traversal has already restored by the time it fires. */
addEventListener('hashchange',()=>{if(location.hash!==hashFor(activeAddress)&&!fold.busy)followHash()});
const arrival=hashTarget(globalThis.location?.hash);
Safe.start();syncView(()=>W.setScope({id:GLOBAL_SCOPE,projection:GLOBAL_PROJECTION}));syncGlobalNavigator();history.replaceState(snap(),'',hashFor(''));render('');
/* Arriving at #scope:address enters that encounter directly; overview stays beneath it, so ascent and Escape return there. */
if(arrival?.path)followHash(arrival)
function remount(id,scope,address){const relation=registry.mount(id,{scope,address});if(activeIds.length===1&&activeIds[0]===id&&scope===GLOBAL_SCOPE)activeAddress=relation.rawAddress;syncGlobalNavigator();render(W.view);return relation}
globalThis.SSSDisplayRuntime=Object.freeze({registry,activity,receiveActivity,navigateGlobal,resolveGlobal,isAscentPoint,resolve:(scope,path)=>registry.resolve(scope,path,{width:innerWidth,height:innerHeight}),dependency,remount,get state(){return snap()},get fields(){return fieldById},get ui(){return uiById},get pendingEncounter(){return hasPendingEncounter()},get hasLocalEscape(){return canLocalEscape()},get pendingFeeds(){return detailHandoff.pending()},get globalScope(){return GLOBAL_SCOPE},get globalTargets(){return globalTargets()},get rootIds(){return [...ROOT_IDS]}});
})();
