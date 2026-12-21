import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TET} from '../../../w/wy/tet-web/runner-format.mjs';
import {planRun} from '../../../w/wy/tet-web/runner-plan.mjs';
import {encodeGif, nativePpmPaths, observedRasterFrames, readPpm} from '../../../w/wy/tet-web/runner-media.mjs';

const workerAssets=new URL('../../../w/wy/tet-web/',import.meta.url);
const fixture='T.Ruf@0.235:\n  T:\n    T:\n'
  +[[0,'x'],[13,'y'],[41,'z'],[47,'z'],[67,'y'],[84,'x'],[128,'w'],[139,'w'],[155,'x'],[185,'w'],[211,'y']]
    .map(([tick,gene])=>gene+' 1°0@'+tick+'.'+tick).join('\n')+'\n';

test('Runner plan captures exact source windows and preserves authored source',async()=>{
  const {plan}=await planRun({source:fixture});
  assert.equal(plan.source,fixture);
  assert.deepEqual(plan.slots['track01.tetra'].opening,[[1,1],[2,2],[3,3]]);
  assert.equal(plan.prepared.split('\n')[151],'⊤>"track01_0151.tetra"@151.151');
  assert.match(plan.prepared,/\nT\.Ruf@0\.235:/);
  const sparse=(await planRun({source:fixture,limit:10,stride:2})).plan;
  assert.equal(sparse.slots['track01.tetra'].parts.length,5);
  assert.equal(sparse.slots['track01.tetra'].stop,9);
  const zero=(await planRun({source:fixture,probe:false})).plan;
  assert.equal(zero.prepared,fixture);
  assert.equal(Object.keys(zero.slots).length,0);
});
test('WASI run delivers real Rank 3 tick 151 and native media',async t=>{
  const wasm=await readFile(new URL('tet.wasm',workerAssets));
  t.mock.method(globalThis,'fetch',async name=>{
    assert.equal(name,'./tet.wasm');return new Response(wasm);
  });
  // The upstream WASI build logs one debug line per file; keep unit output useful.
  t.mock.method(console,'log',()=>{});
  const {runRequest}=await import(new URL('worker.js',workerAssets));
  const result=await runRequest({source:fixture});
  assert.equal(result.code,0,result.error);assert.deepEqual(result.errors,[]);
  const trace=TET.file(result.files['track01.tetra'].buffer);
  assert.deepEqual([trace.rank,trace.sites,trace.first,trace.last,trace.values.length],[3,34,0,235,236]);
  assert.equal(trace.values[151].tick,151);
  assert(Math.abs(TET.polar(trace.values[151],0,0).mag-1.2164471333975881)<1e-12);
  const movie=await runRequest({source:'T.A@0.2:\nw 1°0!\n/>F@0.2\n/>E@0.2\n',size:64});
  assert(movie.mediaVerified);assert(Object.keys(movie.files).some(p=>p.endsWith('.wav')));
  const paths=nativePpmPaths(movie.files);
  assert.equal(paths.length,3);
  assert.equal(observedRasterFrames(movie.files['media.live'],movie.plan,3).length,3);
  const {blob,frames,width,height,fps}=await encodeGif(paths.map(p=>movie.files[p]));
  assert.deepEqual([frames,width,height,fps],[3,64,64,24]);
  assert.equal(blob.type,'image/gif');
  assert.equal(Buffer.from(await blob.arrayBuffer()).subarray(0,6).toString(),'GIF89a');
});
test('Media retains first pixel even when byte is whitespace',()=>{
  const bytes=Buffer.concat([Buffer.from('P6\n1 1\n255\n'),Buffer.from([10,32,13])]);
  assert.deepEqual([...readPpm(bytes).rgb],[10,32,13]);
  assert.throws(()=>readPpm(bytes.subarray(0,-1)),/unvollständig/);
});
