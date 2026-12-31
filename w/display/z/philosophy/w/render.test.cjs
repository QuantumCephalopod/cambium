"use strict";
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const body=path.dirname(__dirname),manifest=JSON.parse(fs.readFileSync(path.join(body,'site.json')));
const projection=JSON.parse(fs.readFileSync(path.join(body,manifest.projection))),events=[],modules=new Map();
const style=fs.readFileSync(path.join(body,manifest.style),'utf8');
const origin=Number((style.match(/--philosophy-type-r0:([\d.]+)rem/)||[])[1]);
const below=Number((style.match(/--philosophy-type-rn1:([\d.]+)rem/)||[])[1]);
assert.ok(Math.abs(origin-.875)<1e-12,'Philosophy narrow origin preserves its compactness');
assert.ok(Math.abs(origin/below-Math.SQRT2)<1e-12,'Philosophy narrow ranks remain on the shared half-octave lattice');
let frame,draws,labels
const ink=new Proxy({drawImage(...args){assert(args.slice(1).every(Number.isFinite));draws++},measureText(t){return {width:t.length*10}}},{get:(obj,key)=>obj[key]||(()=>{})})
function node(tag){return {tag,children:[],dataset:{},isConnected:true,clientWidth:320,clientHeight:512,
 classList:{add(){}},getContext:k=>k==='2d'?ink:null,setAttribute(k,v){this[k]=v},append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs}}}
const focus={key:'',sync(){}}
const context={console,SSSDisplayNavigation:{Tetra:{vertices:[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]]}},SSSInterlocutorModules:modules,SSSWorldView:{orientation:[1,0,0,0],globalTargets:[]},
 PhilosophyFocus:focus,document:{createElement:node,getElementById:()=>null},addEventListener(){},AbortController,performance,devicePixelRatio:1,
 ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:f=>{frame=f;return 1},cancelAnimationFrame(){},matchMedia:()=>({matches:false}),
 SSSDisplayType:{fontEpoch:()=>0,rankPx:()=>16,fillText:(c,t)=>labels.push(t)}}
const js=fs.readFileSync(path.join(body,manifest.renderer),'utf8')
vm.runInNewContext(js.replace('let state=913','globalThis.builds=(globalThis.builds||0)+1;let state=913'),context)
const site=modules.get('organism:philosophy'),host=node('host'),content=node('content')
assert(site.shader.bodyPlaceholder?.fragment.includes('void main'))
for(const language of ['de','en'])for(const path of ['','w','x','y','z']){
 site.render({host,content,projection,language,path})
 const section=content.children[0],cv=section.children[0]
 assert.deepEqual(section.children.map(n=>n.tag),['canvas'])
 assert.equal(cv.dataset.paths,path||'wxyz')
 const said=projection.expression[path][language];assert.equal(cv["aria-label"],[said.position,...(said.body||[])].filter(Boolean).join(" "))
 draws=0;labels=[];frame(performance.now()+100)
 assert.equal(draws,1024)
 assert.deepEqual(labels,[...(path||'wxyz')].map(k=>projection.root.children[k][language]))
}
site.unmount({host,content})
assert.equal(focus.read,null)

assert.equal(context.builds,2,'one deterministic population per density across focus and language changes')
