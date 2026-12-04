'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm'),{createHash}=require('node:crypto'),{gzipSync}=require('node:zlib');
const [fold,navigation,openingFile]=process.argv.slice(2);
const source=JSON.parse(fs.readFileSync(path.join(__dirname,'projection.json')));
const transport=fs.readFileSync(openingFile),opening=JSON.parse(transport),canonical=Buffer.from(JSON.stringify(source));
assert(transport.length<canonical.length);
assert(gzipSync(transport).length<gzipSync(canonical).length);
assert.equal(opening.format,'crawlerbait-replay-v1');
const renderer=fs.readFileSync(path.join(__dirname,'render.js'),'utf8');
const registration='modules.set(id,Object.freeze(';
function enter(projection){
  const scope={performance,SSSRecursiveFold:require(path.resolve(fold)),SSSDisplayNavigation:require(path.resolve(navigation))};
  // Exercise the same native clock, simulation, buffers and shader as the browser.
  vm.runInNewContext(renderer.replace(registration,'globalThis.replay={SIM,resetTo,step,advance,replayProjection,focusBytes:()=>focusSplats.byteLength};'+registration),scope);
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
const native=part.replayProjection(opening);
assert.strictEqual(part.replayProjection(opening),native);
assert.strictEqual(full.replayProjection(source),source,'native source compatibility');
for(const [kind,fields] of [
  ['routes',['path','address','first_seen','legacy_404_observations','href']],
  ['crawlers',['id','kind','genome','events']],
  ['encounters',['t','crawler','path','bait_address','status','method','source_index','source_file']]
]){
  assert.equal(native[kind].length,source[kind].length);
  for(const [i,row] of native[kind].entries()){
    for(const key of fields)assert.equal(row[key],source[kind][i][key],kind+' '+i+' '+key);
  }
}
const json=value=>JSON.parse(JSON.stringify(value));
assert.deepEqual(json(part.SIM.life.totals),json(full.SIM.life.totals));
const exact=full.SIM.life.sessions,small=part.SIM.life.sessions;
assert.equal(small.length,exact.length);
for(let i=0;i<exact.length;i++){
  const a=exact[i],b=small[i];
  assert.deepEqual([b.b.id,b.b.k,b.b.events,b.t0,b.tLast],[a.b.id,a.b.k,a.b.events,a.t0,a.tLast]);
  assert.deepEqual(json(b.wps),json(a.wps));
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
for(const t of [0,duration*.90,1800,duration*.319,duration,7,duration*.99,0]){
  assert.deepEqual(frame(part,t),frame(full,t),'frame at replay second '+t);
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
assert.equal(part.focusBytes(),0,'unfocused Reef reserved a second geometry buffer');
console.log('PASS · full replay, all source identities, event receipts, field/material bytes, forward/reverse seeks and unrestricted clock');
