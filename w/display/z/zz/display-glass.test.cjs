'use strict';
const assert=require('assert');
const G=require('./display-glass.js');

/* derive: centre + half-size in buffer pixels, origin bottom-left */
let g=G.derive([{id:'a',rect:{left:20,top:10,width:100,height:40}}],{left:0,top:0,width:1000,height:600},{width:1500,height:900});
assert.strictEqual(g.count,1);
assert.strictEqual(g.scale,1.5);
assert.deepStrictEqual([...g.data.slice(0,4)],[105,855,75,30]);
assert.strictEqual(g.data.length,G.MAX*4);

/* a canvas that does not start at the viewport origin: rects are taken relative to it */
g=G.derive([{rect:{left:600,top:300,width:200,height:100}}],{left:500,top:200,width:500,height:400},{width:500,height:400});
assert.deepStrictEqual([...g.data.slice(0,4)],[200,400-(350-200),100,50]);

/* a surface that does not touch the canvas is not glass for it */
g=G.derive([{rect:{left:2000,top:10,width:100,height:40}},{rect:{left:-300,top:10,width:100,height:40}}],{left:0,top:0,width:1000,height:600},{width:1000,height:600});
assert.strictEqual(g.count,0);

/* too small to be a surface */
g=G.derive([{rect:{left:10,top:10,width:1,height:40}}],{left:0,top:0,width:1000,height:600},{width:1000,height:600});
assert.strictEqual(g.count,0);

/* one slab, one lens: a surface wholly inside a larger one is not glass of its own */
g=G.derive([
  {id:'pocket',rect:{left:800,top:400,width:222,height:240}},
  {id:'trigger',rect:{left:982,top:600,width:40,height:40}}
],{left:0,top:0,width:1100,height:700},{width:1100,height:700});
assert.strictEqual(g.count,1);
assert.strictEqual(g.data[2],111);

const well=G.derive([{rect:{left:10,top:10,width:100,height:40},kind:'well'}],
  {left:0,top:0,width:400,height:300},{width:400,height:300});
assert.equal(well.mergeData[0],-1,'the independent Back well reverses optical polarity');

/* identical rectangles collapse to one, whatever the order */
g=G.derive([{rect:{left:10,top:10,width:100,height:40}},{rect:{left:10,top:10,width:100,height:40}}],{left:0,top:0,width:400,height:300},{width:400,height:300});
assert.strictEqual(g.count,1);

/* at most MAX surfaces, in document order */
const many=[];for(let i=0;i<G.MAX+4;i++)many.push({rect:{left:(i+1)*50,top:10,width:40,height:20}});
g=G.derive(many,{left:0,top:0,width:2000,height:600},{width:2000,height:600});
assert.strictEqual(g.count,G.MAX);
assert.strictEqual(g.data[0],70);

/* a surface flush with the canvas edge has no bevel there: that edge is pushed off-canvas */
g=G.derive([{rect:{left:0,top:0,width:1000,height:50}}],{left:0,top:0,width:1000,height:600},{width:1000,height:600});
assert.deepStrictEqual([...g.data.slice(0,4)],[500,623,596,73]);
/* and a free-floating one is untouched */
g=G.derive([{rect:{left:100,top:100,width:200,height:100}}],{left:0,top:0,width:1000,height:600},{width:1000,height:600});
assert.deepStrictEqual([...g.data.slice(0,4)],[200,450,100,50]);

/* degenerate inputs are refused quietly */
assert.strictEqual(G.derive(null,{left:0,top:0,width:0,height:0},{width:0,height:0}).count,0);
assert.strictEqual(G.derive([{rect:{left:0,top:0,width:10,height:10}}],{left:0,top:0,width:100,height:100},{width:0,height:0}).count,0);

/* collect: occupied surfaces are glass unless they opt out; anything may opt in; hidden ones are not */
const el=(attrs,rect,style={})=>({id:attrs.id||'',getAttribute:k=>attrs[k]??null,getBoundingClientRect:()=>({left:0,top:0,width:100,height:30,...rect}),style});
// These synthetic rectangles isolate reservoir merging. Production supplies
// realized field rectangles; their address projection has its own witness.
globalThis.SSSDisplayMembraneGrid={surfaceRect:(_el,r)=>G.readingFrame(r,8).rect};
const all=[
  el({id:'header','data-display-occupancy':'top'}),
  el({id:'optout','data-display-occupancy':'top','data-display-glass':'off'}),
  el({id:'optin','data-display-glass':'on'}),
  el({id:'hidden','data-display-occupancy':'right'},{},{opacity:'0'}),
  el({id:'thin','data-display-occupancy':'right'},{width:1}),
];
const doc={querySelectorAll:()=>all};
const style=e=>({display:'block',visibility:'visible',opacity:e.style.opacity??'1'});
const got=G.collect(doc,style).map(e=>e.id);
assert.deepStrictEqual(got,['header','optin']);

/* the parameters are frozen first drafts, in CSS pixels and radians */
assert.ok(Object.isFrozen(G.PARAMS));
for(const k of ['radius','bevel','bevelMax','refract','theta','aberr','mag','spec','fres','shadow','shadowK'])assert.ok(Number.isFinite(G.PARAMS[k]),k);
assert.ok(G.PARAMS.dot>0&&G.PARAMS.halftone>=0&&G.PARAMS.halftone<=1);
assert.strictEqual(G.PARAMS.tint.length,4);assert.ok(Object.isFrozen(G.PARAMS.tint));
console.log('display glass contract witness: PASS');

/* Compatible addressed top surfaces become one same-layer reservoir. */
const topEntries=[
  el({id:'top-a','data-display-occupancy':'top'},{left:0,top:0,width:500,height:60}),
  el({id:'top-b','data-display-occupancy':'top'},{left:0,top:60,width:500,height:62}),
];
const topGlass=G.collect({querySelectorAll:()=>topEntries},style);
assert.strictEqual(topGlass.length,1);
assert.strictEqual(topGlass[0].rect.bottom,130);
assert.deepStrictEqual(topGlass[0].ids,['top-a','top-b']);
const otherLayer=el({id:'other-layer','data-display-occupancy':'top','data-display-glass-layer':'other'},{width:500,height:20});
assert.strictEqual(G.collect({querySelectorAll:()=>[...topEntries,otherLayer]},style).length,2);
const anonymous=[el({'data-display-glass':'on'}),el({'data-display-glass':'on'})];
const first=G.collect({querySelectorAll:()=>anonymous},style).map(e=>e.id);
assert.notStrictEqual(first[0],first[1]);
assert.deepStrictEqual(G.collect({querySelectorAll:()=>anonymous},style).map(e=>e.id),first);
console.log('compatible top fields and stable UI/layer identity witness: PASS');

/* The actual compact membrane carriers have no empty overfill strip. Real
 * feedback still joins the same top reservoir; an empty status has no hull. */
{
 const fs=require('node:fs'),path=require('node:path');
 const template=fs.readFileSync(path.join(__dirname,'../../w/wz/template.html'),'utf8');
 const attrs=id=>Object.fromEntries([...template.match(new RegExp('<[^>]+id="'+id+'"[^>]*>'))[0].matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
 const header=el(attrs('display-header'),{left:0,top:0,width:800,height:54});
 const feedback=height=>el(attrs('display-membrane-status'),{left:28,top:54,width:744,height});
 const idle=G.collect({querySelectorAll:()=>[header,feedback(0)]},style);
 assert.equal(idle.length,1);assert.equal(idle[0].rect.bottom,62);
 const pending=G.collect({querySelectorAll:()=>[header,feedback(14)]},style);
 assert.equal(pending.length,1);assert.equal(pending[0].rect.bottom,76);
 assert.deepEqual(pending[0].ids,['display-header','display-membrane-status']);
 assert.equal(pending[0].readRect.bottom,68,'feedback reading extent survives the shared hull');
}
console.log('compact header and real feedback share one measured top reservoir: PASS');

/* Full measured content stays inside its optical hull at root-relative scales.
 * Protected rectangles keep original geometry, including merged top content. */
for(const rem of [12,16,24,32]){
 const inset=G.readInset({documentElement:{}},()=>({fontSize:rem+'px'}));
 const content={left:0,top:0,width:390,height:60};
 const a=G.readingFrame(content,inset);
 assert.equal(inset,rem/2);
 assert.equal(a.rect.left,-inset);assert.equal(a.rect.right,390+inset);
 const p=G.derive([a],{left:0,top:0,width:390,height:844},{width:780,height:1688});
 assert.deepEqual([...p.readData.slice(0,4)],[390,1628,390,60]);
 assert.equal(p.inset,inset);assert.equal(p.scale,2);
}
assert.deepEqual(topGlass[0].readRect,{left:0,top:0,width:500,height:122,right:500,bottom:122});
console.log('root-relative optical hull and unchanged reading rectangle witness: PASS');

const nested=G.derive([
 {rect:{left:0,top:0,width:200,height:200},readRect:{left:10,top:10,width:180,height:180}},
 {rect:{left:180,top:100,width:20,height:40},readRect:{left:185,top:105,width:14,height:30}}
],{left:0,top:0,width:300,height:300},{width:300,height:300});
assert.equal(nested.count,1);assert.equal(nested.readData[0]+nested.readData[2],199);
console.log('nested reading tissue survives one-slab coalescence: PASS');

const oldMedia=globalThis.matchMedia;
try{globalThis.matchMedia=()=>({matches:true});assert.equal(G.enabled(),false);globalThis.matchMedia=()=>({matches:false});assert.equal(G.enabled(),true)}finally{if(oldMedia===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=oldMedia}
console.log('reduced-transparency keeps the ordinary source path: PASS');

/* Coalescence follows ownership, including nested foreign liquid. No name or
 * particular reservoir is embedded in the carrier or optical membership. */
{
 const entries=[
  {rect:{left:10,top:10,width:240,height:220},kind:'a',layer:'one'},
  {rect:{left:150,top:140,width:180,height:180},kind:'a',layer:'one'},
  {rect:{left:30,top:30,width:60,height:60},kind:'a',layer:'two'},
  {rect:{left:110,top:30,width:60,height:60},kind:'b',layer:'one'}];
 const pack=G.derive(entries,{left:0,top:0,width:390,height:844},{width:780,height:1688},{kind:'a',layer:'one'});
 assert.equal(pack.count,4,'foreign nested surfaces keep their own boundary');assert.deepEqual([...pack.mergeData],[1,1,0,0,0,0,0,0]);
 const other=G.derive(entries,{left:0,top:0,width:390,height:844},{width:390,height:844},{kind:'b',layer:'one'});
 assert.deepEqual([...other.mergeData],[0,0,0,1,0,0,0,0]);
}
console.log('compatible phase membership and foreign-layer nesting witness: PASS');
delete globalThis.SSSDisplayMembraneGrid;
