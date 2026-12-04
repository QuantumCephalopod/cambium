'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm'),{createHash}=require('node:crypto');
const [fold,navigation,openingFile]=process.argv.slice(2);
const source=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json')));
const opening=JSON.parse(fs.readFileSync(openingFile));
const renderer=fs.readFileSync(path.join(__dirname,'render.js'),'utf8');
const registration='modules.set(id,Object.freeze(';
function enter(projection){
  const scope={performance,SSSRecursiveFold:require(path.resolve(fold)),SSSDisplayNavigation:require(path.resolve(navigation))};
  // Exercise the same native clock, simulation, buffers and shader as the browser.
  vm.runInNewContext(renderer.replace(registration,'globalThis.replay={SIM,resetTo,step,advance,focusBytes:()=>focusSplats.byteLength};'+registration),scope);
  const owner=scope.SSSInterlocutorModules.get('organism:crawlerbait');
  assert.equal(scope.replay.SIM.sPos.byteLength,0,'inactive Reef reserved scene geometry');
  assert.equal(scope.replay.focusBytes(),0,'inactive Reef reserved focused geometry');
  owner.fieldProjection(projection);
  scope.replay.advance(0);
  return {...scope.replay,owner};
}
const full=enter(source),part=enter(opening);
const coverage=opening.opening.throughSeconds;
assert.equal(part.SIM.life.t0,full.SIM.life.t0);
assert.equal(part.SIM.life.seconds,full.SIM.life.seconds);
assert.deepEqual(opening.summary,source.summary);
const json=value=>JSON.parse(JSON.stringify(value));
assert.deepEqual(json(part.SIM.life.totals),json(full.SIM.life.totals));
const admitted=life=>life.sessions.filter(s=>s.t0-1800<=coverage);
const exact=admitted(full.SIM.life),small=admitted(part.SIM.life);
assert.equal(small.length,exact.length);
for(let i=0;i<exact.length;i++){
  const a=exact[i],b=small[i];
  assert.deepEqual([b.b.id,b.b.k,b.b.events,b.t0,b.tLast],[a.b.id,a.b.k,a.b.events,a.t0,a.tLast]);
  assert.deepEqual(json(b.wps),json(a.wps));
  for(const w of b.wps){
    const first=growth=>growth.histories.get(w.path)?.[0].a;
    assert.equal(first(part.SIM.life.growth),first(full.SIM.life.growth),'future waypoint birth '+w.path);
  }
}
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
for(const t of [0,1800,25199,86400,coverage-1,coverage,7]){
  assert.deepEqual(frame(part,t),frame(full,t),'opening frame at replay second '+t);
}
assert.equal(part.focusBytes(),0,'unfocused Reef reserved a second geometry buffer');
console.log('PASS · exact source bounds, totals, complete admitted walks, birth-address witnesses and native frame bytes at seven instants');
