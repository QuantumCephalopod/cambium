'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm'),{createHash}=require('node:crypto'),{gzipSync}=require('node:zlib');
const [fold,navigation,openingFile]=process.argv.slice(2);
const source=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json')));
const transport=fs.readFileSync(openingFile),opening=JSON.parse(transport),canonical=Buffer.from(JSON.stringify(source));
assert(transport.length<canonical.length);
assert(gzipSync(transport).length<gzipSync(canonical).length);
assert.equal(opening.format,'crawlerbait-index-v2');
assert(!['encounters','symbols','events','files'].some(k=>k in opening),'global entry contains raw rows');
const renderer=fs.readFileSync(path.join(__dirname,'render.js'),'utf8');
const registration='modules.set(id,Object.freeze(';
function enter(projection){
  const scope={performance,SSSRecursiveFold:require(path.resolve(fold)),SSSDisplayNavigation:require(path.resolve(navigation))};
  // Exercise the same native clock, simulation, buffers and shader as the browser.
  vm.runInNewContext(renderer.replace(registration,'globalThis.replay={SIM,resetTo,step,advance,replayProjection,visit:placeVisits,room:(path,t,place)=>ROOMS.at(path,t,place),work:()=>preparedFields.get(lastProjection)?.work,focusBytes:()=>focusSplats.byteLength};'+registration),scope);
  const owner=scope.SSSInterlocutorModules.get('organism:crawlerbait');
  assert.equal(scope.replay.SIM.sPos.byteLength,0,'inactive Reef reserved scene geometry');
  assert.equal(scope.replay.focusBytes(),0,'inactive Reef reserved focused geometry');
  owner.fieldProjection(projection);
  scope.replay.advance(0);
  return {...scope.replay,owner};
}
const full=enter(source),part=enter(opening);
const duration=full.SIM.life.seconds;
assert.equal(part.SIM.life.t0,full.SIM.life.t0);
assert.equal(part.SIM.life.seconds,duration);
assert.deepEqual(opening.summary,source.summary);
assert.strictEqual(full.replayProjection(source),source,'native source compatibility');
const json=value=>JSON.parse(JSON.stringify(value));
assert.deepEqual(json(part.SIM.life.totals),json(full.SIM.life.totals));
const late=duration*.90;
const lateOnly=enter(opening);
assert(lateOnly.work().profiles<opening.beings.length);
assert.deepEqual(frame(lateOnly,late),frame(full,late));
const direct={...lateOnly.work()};
assert(direct.sessions<opening.sessions.length/3 && direct.routes<opening.places.length/3);
assert.equal(direct.visitPaths,0);
const place=source.encounters[0].path;
for(const t of [0,late,0]){
 const utc=full.SIM.life.t0+t*1000;
 assert.deepEqual(json(lateOnly.visit(place,utc)),json(full.visit(place,utc)));
}
assert.equal(lateOnly.work().visitPaths,1,'contact hydrated other places');
function frame(site,t){
  const {SIM,owner}=site;
  site.resetTo(t);
  SIM.playing=false;
  site.step(0,100,(_,r)=>r*900);
  // Frozen large jumps test earned facts, forward walk geometry, partial/hidden
  // splats and address births. Compare the bytes the normal renderer uploads.
  const splats=Buffer.from(SIM.sPos.buffer,0,SIM.ns*7*4);
  const actors=[...SIM.alive].map(o=>[o.S.b.id,o.S.t0,o.reached,o.S.L,o.S.v,o.dist,o.p,o.facts,o.cell]);
  const frontier=owner.shader.snapshot({container:'w'}).points.map(p=>[p.id,p.path,p.count,p.label,p.route?.href]);
  return json({actors,frontier,counts:SIM.counts,material:createHash('sha256').update(splats).digest('hex')});
}
for(const t of [0,duration*.90,1800,duration*.319,duration,7,duration*.99,0]){
  assert.deepEqual(frame(part,t),frame(full,t),'frame at replay second '+t);
  for(const path of ['w','x','y','z','wx','yz']){
    const utc=full.SIM.life.t0+t*1000;
    assert.deepEqual(json(part.room(path,utc)),json(full.room(path,utc)),'room prefix at '+path+' '+t);
  }
  const utc=full.SIM.life.t0+t*1000;
  for(const {path,route} of part.owner.shader.snapshot({container:'w'}).points){
    if(route)assert.deepEqual(json(part.room(path,utc,route.path)),json(full.room(path,utc)),'resolved room at '+path+' '+t);
  }
}
// The actual clock crosses a former time boundary at maximum pace in one step,
// then wraps at the native archive end. Neither operation has a readiness gate.
for(const start of [48*3600-1,duration-1]){
  for(const site of [part,full]){
    site.resetTo(start);site.SIM.playing=true;site.SIM.paceLog=site.SIM.paceCur=5.54;
    site.step(.05,700,(_p,r)=>r*900);
  }
  assert.equal(part.SIM.simT,full.SIM.simT);
  assert.equal(part.SIM.simT,start===duration-1?0:start+.05*10**5.54);
}
const stored=enter(opening),exact=enter(source);
let eventFacts=0;const checkedBeings=new Set();
for(const [i,s] of exact.SIM.life.sessions.entries()){
 const indexed=stored.SIM.life.session(i);
 assert.deepEqual([indexed.b.id,indexed.b.k,indexed.b.events,indexed.t0,indexed.tLast],[s.b.id,s.b.k,s.b.events,s.t0,s.tLast]);
 assert.deepEqual(json(indexed.wps),json(s.wps));
 if(!checkedBeings.has(s.b.id)){
   checkedBeings.add(s.b.id);assert.equal(indexed.b.history.length,s.b.history.length);
   for(const [at,row] of s.b.history.entries()){
     const reconstructed=indexed.b.history[at];
     assert.equal(reconstructed.t,row.t);assert.deepEqual(json(reconstructed.facts),json(row.facts));eventFacts++;
   }
 }
}
assert.equal(eventFacts,source.encounters.length);
for(const r of source.routes){
 const h=exact.SIM.life.growth.histories.get(r.path);
 assert.equal(stored.SIM.life.growth.firstAddress(r.path),h[0].a,'native birth ties for '+r.path);
 assert.equal(stored.SIM.life.growth.address(r.path,Infinity),r.address);
}
assert.equal(part.focusBytes(),0,'unfocused Reef reserved a second geometry buffer');
console.log(JSON.stringify({directLateSeek:direct,sessions:opening.sessions.length,places:opening.places.length,checkedBeingHistories:checkedBeings.size,eventFacts}));
console.log('PASS · exact all-time trajectories, birth ties, visible field, local visit material, instant forward and reverse clock');
