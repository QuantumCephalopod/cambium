'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');
const path=require('node:path');
const [navigation,openingPath]=process.argv.slice(2);
globalThis.SSSDisplayNavigation=require(path.resolve(navigation));
require('./render.js');
const {reefForProjection,reefLimb,foldReef,roomWalls,decodeReef,reefRead,reefWitness,buildReefScene,reefLoadBend,bendReefPoint,blurWeight}=globalThis.SSSInterlocutorModules.get('organism:crawlerbait')._law;
const {GENES,V0,cellTet}=globalThis.SSSDisplayNavigation;

const epoch=Date.parse('2026-09-10T00:00:00Z');
const stamp=s=>new Date(epoch+s*1000).toISOString();
const route=(path,address,second)=>({path,address,first_seen:stamp(second)});
const encounter=(path,crawler,second)=>({path,crawler,t:stamp(second)});
const specimen={
  routes:[route('/a','ww',0),route('/b','wx',4),route('/c','x',1)],
  crawlers:[{id:'one',genome:'19a23ef0'},{id:'two',genome:'75c87280'},{id:'three',genome:'9a1efe50'}],
  encounters:[
    encounter('/a','one',0),encounter('/c','one',1),encounter('/a','one',2),
    encounter('/a','two',3),encounter('/b','three',4),encounter('/a','one',5),
    encounter('/b','one',6),encounter('/b','three',7),encounter('/a','two',8),
  ],
};
const reef=reefForProjection(specimen),time=s=>epoch+s*1000;
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
function outwardFlower(packet,t,slot){
  const plant=reef.flower(packet.leaf,t,slot),axis=V0[slot];
  assert(plant?.stems.length,'no open-light growth');
  const [base,tip]=plant.stems[0];
  assert.deepEqual(base,plant.root);
  assert(dot(base,axis)<0,'the flower did not root on the Earth-facing side');
  assert(dot(tip,axis)>dot(base,axis),'the first shoot did not grow toward exterior light');
  assert.deepEqual(reefLimb(packet,slot).restAnchor,base.map((v,i)=>(axis[i]+v)*.5),'the support missed the flower root');
  return plant;
}
assert(reef.advance(time(2)));
assert.equal(reef.packet('w',time(2)),null,'repeats by the first Being grew a flower');
assert(reef.ready(time(2)+200),'a gap in the captured clock stalled the index');
assert(reef.advance(time(3)));
const founder=reef.packet('w',time(3));
assert(founder?.leaf&&founder.mass>0,'the second distinct Being did not germinate');
const firstShape=outwardFlower(founder,time(3),GENES.indexOf('w'));
assert(reef.advance(time(4)));
assert.equal(reef.packet('w',time(4)).leaf,0,'a historical collision failed to turn the old chamber into a support');
assert.equal(reef.packet('ww',time(4)).mass,founder.mass,'a collision reset existing wood');
assert.equal(reef.packet('wx',time(4)),null,'a first arrival grew a flower');
assert(reef.advance(time(8)));
const a=reef.packet('ww',time(8)),b=reef.packet('wx',time(8)),w=reef.packet('w',time(8));
assert(a.mass>founder.mass&&b.mass>0,'return visits did not supply material');
outwardFlower(b,time(8),GENES.indexOf('x'));
assert.equal(reef.flower(a.leaf,time(3),0).stems.length,firstShape.stems.length,'rewind leaked later buds');
assert.deepEqual(reef.packet('w',time(3)),founder);
assert.equal(reef.packet('ww',time(3)),null,'rewind retained the future address');
const folded=foldReef([{slot:0,packet:a},{slot:1,packet:b}]);
assert.deepEqual({...folded,leaf:0},w);
assert.deepEqual({...foldReef([{slot:0,packet:w}]),leaf:0},reef.packet('',time(8)));
const bent=reefLimb(w,0);
assert(bent.angle>0&&bent.centroid.every(Number.isFinite));
const history={count:8,first:epoch,sum:[32767,16384,600,700,400,1300]};
const before=roomWalls('w',history),after=roomWalls('w',history,w);
assert.notDeepEqual(before.map(x=>x.vertices[2]),after.map(x=>x.vertices[2]));
assert.deepEqual(before.map(x=>x.vertices.slice(0,2)),after.map(x=>x.vertices.slice(0,2)),'the load moved the canonical room aperture');

const outerBend=reefLoadBend(reef.packet('',time(8)),[w,null,null,null]);
const displaced=roomWalls('w',history,w,outerBend);
assert.notDeepEqual(displaced.map(f=>f.vertices.slice(0,2)),after.map(f=>f.vertices.slice(0,2)),'the outer chamber never moved');
assert(bendReefPoint(V0[0],outerBend).every((n,i)=>Math.abs(n-V0[0][i])<1e-12));
const left=cellTet('ww'),right=cellTet('wx');
assert.deepEqual(bendReefPoint(left[1],outerBend),bendReefPoint(right[0],outerBend),'a shared Tet junction separated');
const leaf=i=>({count:1,value:specimen.routes[i]});
const body={count:3,children:{w:{count:2,children:{w:leaf(0),x:leaf(1)}},x:leaf(2)}};
const visits={at:()=>history,cut:(t,path)=>path==='ww'&&t>=time(8)?1:0};
const earlier=buildReefScene(body,time(7),reef,visits);
const scene=buildReefScene(body,time(8),reef,visits,earlier);
assert.equal(scene.rooms,3,'the realized architecture omitted rooms');
assert.equal(scene.deepest,2,'the overview scene replaced nested geometry');
assert(scene.stems>0);
assert.notEqual(scene.parts.get('ww'),earlier.parts.get('ww'),'a new local encounter did not update its geometric batch');
assert.equal(scene.parts.get('wx'),earlier.parts.get('wx'),'unchanged geometry was rebuilt for another room’s encounter');
assert.deepEqual(scene,buildReefScene(body,time(8),reef,visits),'reuse changed the exact geometry of the cut');
assert.deepEqual(buildReefScene(body,time(7),reef,visits,scene),earlier,'reuse retained future geometry on rewind');
assert(blurWeight(-3.2,-3.2)<blurWeight(-3.4,-3.2)&&blurWeight(-3.4,-3.2)<blurWeight(-3.6,-3.2));
const ridden={reached:0,p:[.3,.17,-.35],S:{wps:[{path:'/a',a:'w'},{path:'/c',a:'x'}]}};
const witnessAt=(t)=>reefWitness('yyz',ridden,path=>path==='/a'&&t>=time(4)?'ww':null);
assert.equal(reefWitness('yyz',null).container,'yyz');
assert.equal(witnessAt(time(8)).container,'w','focus follows the current replay address of the observed Being');
assert.strictEqual(witnessAt(time(8)).position,ridden.p,'focus must use the observed Being position');
assert.equal(witnessAt(time(3)).container,'','rewind must restore the earlier focus rank');
ridden.reached=1;
assert.equal(witnessAt(time(8)).container,'','focus must follow the Being into its next actual frame');

async function published(openingPath){
  const source=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json')));
  const opening=JSON.parse(fs.readFileSync(openingPath));
  const indices=[source,opening].map(data=>{
    const growth=reefForProjection(data),started=performance.now();
    growth.advance(Infinity);
    return {growth,ms:performance.now()-started};
  });
  const comparable=packet=>packet&&{mass:packet.mass,centroid:packet.centroid,leaf:Boolean(packet.leaf)};
  const directory=openingPath.replace(/-opening\.json$/,'-detail'),parts=new Map();
  async function part(key){
    if(!parts.has(key)){
      const value=JSON.parse(fs.readFileSync(path.join(directory,'reef-'+key+'.json')));
      assert.equal(value.generation,opening.updated_at);
      assert.equal(value.version,2);
      assert.equal(value.key,key);
      parts.set(key,await decodeReef(value.bytes));
    }
    return parts.get(key);
  }
  const compare=async(address,t)=>{
    const full=comparable(indices[0].growth.packet(address,t)),compact=comparable(indices[1].growth.packet(address,t));
    assert.deepEqual(full,compact,address+' at '+new Date(t));
    const loaded=await part(address.length<=2?'root':address.slice(0,2));
    const row=reefRead(loaded.data,loaded.paths[address],6,t);
    if(!full){assert(!row?.[1]);return}
    assert(row?.[1]&&row[0]<=t);
    assert.equal(Boolean(row[5]),full.leaf);
    assert(Math.abs(row[1]/full.mass-1)<.0005,'mass encoding exceeded its stated precision');
    assert(full.centroid.every((v,i)=>Math.abs(v-row[i+2])<=1/16384));
  };
  const last=Date.parse(source.raw_capture_end);
  for(const t of [Date.parse(source.raw_capture_start),last*.33+opening.origin*.67,last,last-17e7,last]){
    for(const a of ['','w','x','y','z','yyzx','yyzxx','yyzxxz','yyzxxzx'])await compare(a,t);
  }
  for(const r of source.routes.filter(r=>r.address.startsWith('yyzx'))){
    await compare(r.address,last);
    const [full,compact]=indices.map(({growth})=>{const p=growth.packet(r.address,last);return p&&growth.flower(p.leaf,last,GENES.indexOf(r.address.at(-1)))});
    assert.deepEqual(full,compact,'opening changed grown centreline topology at '+r.address);
  }
  console.log(JSON.stringify({scopedPlaces:116,encounters:source.encounters.length,elapsedMs:indices.map(x=>Math.round(x.ms)),
    macro:['yyzxxz','yyzxx','yyzx'].map(a=>{const p=indices[1].growth.packet(a,last);return {address:a,mass:p.mass,centroid:p.centroid}})}));
}
if(openingPath)published(openingPath).catch(error=>{console.error(error);process.exitCode=1});
console.log('PASS · exterior light, Earth-facing attachment, replay/rewind, load-conserving inheritance and room deformation');
