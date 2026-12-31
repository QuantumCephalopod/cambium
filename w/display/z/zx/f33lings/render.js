(()=>{
'use strict';
const id='organism:f33lings';
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
const layer=document.createElement('canvas'),foreground=document.createElement('canvas');
const shader=Object.freeze({
 composite(){return active?.instrument?.composite()||[]},
 id:'shader:organism:f33lings',environment:false,clear:[.028,.065,.063,1],
 view:{rest:[.32909,-.03313,-.1747,.92741],projection:"orthographic"},
 cellInk:false,navigation:{cells:false,pointInk:false},
 fragment:`#version 300 es
 precision highp float;
 in vec3 vN;in vec3 vW;in float vRegion;
 uniform mat4 uModel;out vec4 outColor;
 void main(){
  vec3 n=normalize(vN);
  float a=abs(n.z);
  vec3 c=mix(vec3(.09,.42,.36),vec3(.98,.64,.27),smoothstep(.0,.8,abs(n.x)));
  float band=.5+.5*cos(dot(vW,vec3(140.,280.,70.)));
  outColor=vec4(c*(.6+.16*band+.32*(1.-a)),.96);
 }`
});
let active,saved,api;
const chromeSlot=globalThis.SSSRepresentationHandoff?.returnSlot?.();
async function prepareFieldProjection(){
 api=await import('/f33lings/crystal.js?v=fed0e19f8bb82e42');
 await api.prepare();
}
function canEscape(){return active?.instrument?.canEscape()===true}
function escape(){return active?.instrument?.escape()===true}
function unmount(){
 if(!active)return;
 const u=active;active=null;
 u.events.abort();if(u.instrument)saved=u.instrument.dispose();
 layer.width=foreground.width=0;u.host.hidden=true;u.content.replaceChildren();
}
function render({host,content,language,ui}){
 if(active&&active.host===host&&active.language===language){host.hidden=false;return true}
 unmount();
 const events=new AbortController(),u=active={host,content,language,events};
 host.hidden=false;content.className='interlocutor-content f33-content';
 // The instrument empties its shadow on disposal. Keep only the outer
 // frame; recreate the reading control and all live bindings every visit.
 const prepare=()=>{
  const root=document.createElement('div'),slot=document.createElement('div');
  root.className='f33-host';root.dataset.typeFold='off';slot.className='f33-shell';
  root.append(slot);
  return {root,shadow:slot.attachShadow({mode:'open'})};
 };
 const {root,shadow}=chromeSlot?chromeSlot.obtain(host,api,prepare):prepare();
 content.replaceChildren(root);ui.bind(root,'crystal');
 root.style.removeProperty('--f33-rail');
 const rail=()=>{const t=globalThis.SSSDisplayMembraneGrid?.snapshot?.()?.top;if(innerHeight>innerWidth&&t?.width)root.style.setProperty('--f33-rail',t.width+'px')};
 rail();addEventListener('sss:safe-area',rail,{signal:events.signal});
 const reading=document.createElement('button');
 reading.className='f33-reading';reading.type='button';reading.dataset.typeFold='off';
 content.append(reading);ui.bind(reading,'reading');

 if(!api)return false;
 u.instrument=api.mount(shadow,{reading,language,world:globalThis.SSSWorldView,geometry:globalThis.SSSDisplayNavigation,saved,field:host,layer,foreground});
 return true;
}
modules.set(id,Object.freeze({id,shader,render,unmount,prepareFieldProjection,canEscape,escape}));
})();
