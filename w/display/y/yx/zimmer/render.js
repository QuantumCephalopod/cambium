(()=>{
'use strict';
const id='organism:zimmer';
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
/* The four faces of the shared tetrahedron wear the four grounds of the rooms: Lie, Lean, Load, Loom. */
const shader=Object.freeze({id:'shader:organism:zimmer',clear:[.020,.149,.169,1],fallbackAlpha:.3,fragment:`#version 300 es
precision highp float;
in vec3 vN;in vec3 vW;in float vRegion;
uniform float uFocus;
out vec4 outColor;
void main(){
  vec3 n=normalize(vN);int k=int(clamp(floor(vRegion+.5),0.,3.));
  vec3 c=k==0?vec3(.851,.800,.902):k==1?vec3(.961,.639,.361):k==2?vec3(.72,.10,.20):vec3(.30,.74,.56);
  float l=.42+.58*smoothstep(-.4,.9,dot(n,normalize(vec3(-.45,.75,.55))));
  float a=(uFocus<-.5||abs(vRegion-uFocus)<.2)?.94:.5;
  outColor=vec4(c*l,a);
}`});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function render({host,content,projection,language='de',ui}={}){
  const t=projection?.text?.[language==='de'?'de':'en'];if(!host||!content||!t)return false;
  host.hidden=false;content.className='interlocutor-content zimmer-content';content.replaceChildren();
  const box=el('div','zimmer-entrance'),enter=el('a','',t.enter+' →');
  box.lang=language==='de'?'de':'en';box.dataset.typeFold='off';enter.href='/256-zimmer/#'+box.lang;
  box.append(el('h1','',t.title),el('p','',t.body),enter,el('small','',t.by));
  content.append(box);ui.bind(box,'description');return true;
}
function unmount({host,content}={}){if(host)host.hidden=true;if(content)content.replaceChildren()}
modules.set(id,Object.freeze({id,shader,render,unmount}));
})();
