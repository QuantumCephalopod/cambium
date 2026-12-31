(()=>{
'use strict';
const id='organism:tet';
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
let draft=null,current=null;
const chromeSlot=globalThis.SSSRepresentationHandoff?.returnSlot?.();
const mul=([w,x,y,z],[v,i,j,k])=>[w*v-x*i-y*j-z*k,w*i+x*v+y*k-z*j,w*j-x*k+y*v+z*i,w*k+x*j-y*i+z*v];
function focus(){
  const s=current;
  if(s?.field?.mesh.arity!==4||!s.canvas)return null;
  const lane=s.ui?.fieldBounds();if(!lane)return null;
  const r=s.canvas.getBoundingClientRect();
  const fit=s.field.atlas?1.09:1;
  const scale=Math.min(.67,lane.width/r.height*.91*fit,lane.height/r.height*.98*fit);
  const projection=s.frameGeometry;
  if(!projection)return {center:[0,0,0],scale,stiffness:18};
  const {proj,viewRect}=projection,base=viewRect.width<560?1.42:1.75;
  const q=globalThis.SSSWorldView.orientation,[w,x,y,z]=q;
  const delta=[lane.left+lane.width/2-r.left-r.width/2,lane.top+lane.height/2-r.top-r.height/2];
  const camera=[0,-delta[0]*2*3.2/(r.width*proj[0]*base*scale),delta[1]*2*3.2/(r.height*proj[5]*base*scale),0];
  return {center:mul(mul([w,-x,-y,-z],camera),q).slice(1),scale,stiffness:18};
}
const runnerLocations=new WeakMap();
const shader={id:'shader:organism:tet',clear:[.015,.022,.03,1],fragment:`#version 300 es
precision highp float;
in vec3 vN;in vec3 vW;out vec4 outColor;
uniform bool runnerOwnsBody;
void main(){
 if(runnerOwnsBody)discard;
 float edge=pow(1.-abs(normalize(vN).z),2.);
 float wave=.5+.5*cos(68.*vW.x+14.*sin(vW.y*7.));
 outColor=vec4(vec3(.035,.07,.07)+vec3(.69,.31,.16)*(.15*wave+edge),1.);
}`,
focus,
get fallbackAlpha(){return current?.field?.mesh.arity===4?0:.12},
beforeDraw({gl,program}){
  if(!runnerLocations.has(program))runnerLocations.set(program,gl.getUniformLocation(program,'runnerOwnsBody'));
  gl.uniform1i(runnerLocations.get(program),current?.field?.mesh.arity===4?1:0);
},
afterDraw(args){
  const s=current;if(!s)return;
  const canvas=args.canvas||args.gl?.canvas;
  s.frameGeometry={proj:args.proj,viewRect:args.viewRect};
  if(canvas&&s.canvas!==canvas){
    s.pointer?.abort();s.pointer=new AbortController();s.canvas=canvas;
    const opt={passive:true,capture:true,signal:s.pointer.signal};
    canvas.addEventListener('pointerdown',e=>s.ui?.pointerDown(e),opt);
    canvas.addEventListener('pointerup',e=>s.ui?.pointerUp(e,canvas),opt);
  }
  if(s.field?.mesh.arity===4)s.ui?.draw(args);
}};
function unmount({host}){
  const s=current;current=null;
  if(s){s.controls.forEach(button=>button.onclick=null);s.releaseReading?.();s.ui?.dispose();s.pong?.dispose();s.dataObserver?.disconnect();s.pointer?.abort();s.panel.remove();}
  host.hidden=true;
}
function render({host,content,projection,language,dependency,ui}){
  host.hidden=false;
  if(current?.language===language&&current.host===host)return true;
  if(current)unmount({host:current.host});
  host.hidden=false;
  const s=current={language,host};
  // Keep the passive switches. A fresh panel isolates all late runner work.
  const prepare=()=>{
    const mount=document.createElement('section');
    mount.className='tet-runner-site';mount.dataset.typeFold='off';
    const tabBar=document.createElement('nav');
    tabBar.className='tet-app-switch';tabBar.setAttribute('aria-label',language==='de'?'TET-Ansicht':'TET view');
    const controls=['Runner','Pong'].map(label=>{
      const button=document.createElement('button');button.type='button';button.textContent=label;
      tabBar.append(button);return button;
    });
    return {mount,tabBar,controls};
  };
  const {mount,tabBar,controls}=chromeSlot?chromeSlot.obtain(host,language,prepare):prepare();
  s.controls=controls;mount.scrollTop=mount.scrollLeft=0;
  const panel=s.panel=document.createElement('div');panel.className='tet-app-panel';
  mount.replaceChildren(tabBar,panel);content.replaceChildren(mount);ui.bind(mount,'studio');
  // The host witnesses dataset on the existing site root; the Runner writes its panel.
  const dataObserver=new MutationObserver(()=>{for(const key of ['body','tick','sites']){
    if(panel.dataset[key]!==undefined)mount.dataset[key]=panel.dataset[key];
    else delete mount.dataset[key];
  }}); dataObserver.observe(panel,{attributes:true,attributeFilter:['data-body','data-tick','data-sites']});
  s.dataObserver=dataObserver;
  const member=name=>dependency(projection.package,name);
  const pongMember=name=>dependency(projection.pongPackage,name);
  let generation=0;
  function show(index){
    const token=++generation;
    s.releaseReading?.();s.releaseReading=null;s.atlas=undefined;
    s.ui?.dispose();s.ui=null;s.pong?.dispose();s.pong=null;s.field=null;
    for(const key of ['body','tick','sites']){delete panel.dataset[key];delete mount.dataset[key]}
    panel.replaceChildren();mount.dataset.view=index?'pong':'runner';
    controls.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    const alive=()=>current===s&&generation===token;
    mount.setAttribute('aria-busy','true');
    const task=index===0
      ?import(member('runner-site.mjs')).then(({mountRunner})=>{
        if(!alive())return;
        s.ui=mountRunner({mount:panel,member,draft,onDraft:value=>{draft=value;},
          showField:value=>{
            if(!alive())return;
            const atlas=!!value?.atlas;
            s.field=value;
            if(s.atlas===atlas)return;
            s.atlas=atlas;
            s.releaseReading?.();
            const ink=panel.firstElementChild?.shadowRoot?.querySelector(atlas?'.cmrl > .bar':'.runner > header');
            if(ink)s.releaseReading=globalThis.SSSDisplaySafeArea.offerReading(mount,()=>({bounds:ui.rect('toolbar',true),ink}));
          },
          compassHome:()=>globalThis.SSSWorldView?.restoreHome?.()});
      })
      :import(pongMember('view.mjs')).then(({mountPong})=>{
        if(!alive())return;
        const engine={wasm:member('tet.wasm'),plan:member('runner-plan.mjs'),wasi:member('wasi/index.js')};
        for(const key in engine)engine[key]=new URL(engine[key],document.baseURI).href;
        s.pong=mountPong({mount:panel,language,engine});
      });
    task.catch(e=>{if(alive())panel.textContent=(index?'Pong':'TET Runner')+' · '+e.message;})
      .finally(()=>{if(alive())mount.removeAttribute('aria-busy');});
  }
  controls.forEach((button,i)=>{button.onclick=()=>{
    if(button.getAttribute('aria-pressed')!=='true')show(i);
  }});
  show(0);
  return true;
}
modules.set(id,{id,shader,render,unmount});
})();
