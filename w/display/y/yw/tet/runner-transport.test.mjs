import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TET} from '../../../w/wy/tet-web/runner-format.mjs';
import {MAX_PROGRAM,planRun,programBytes} from '../../../w/wy/tet-web/runner-plan.mjs';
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
  // The name no longer freezes an extra unit of liquid matter. Native, WASI
  // and Worker traces reproduce the historical anonymous-body magnitude.
  assert(Math.abs(TET.polar(trace.values[151],0,0).mag-0.21644713339758817)<1e-12);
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

test('The Display accepts large 600-body source while retaining byte and trace budgets', async()=>{
  const large=Array.from({length:600},(_,i)=>
    'T.body'+i+'@0.0:\nw 1°0!\nx 1°90!\ny 1°180!\nz 1°270!\n\n# '+'x'.repeat(320)
  ).join('\n');
  assert.ok(large.split('\n').length>4096);
  assert.ok(programBytes(large)>192*1024);
  const {plan}=await planRun({source:large});
  assert.equal(plan.roots.length,600);
  assert.equal(Object.keys(plan.slots).length,0);
  assert.equal(plan.prepared,large);
  assert.equal(plan.probe,false);
  assert.ok(plan.notes.some(s=>s.includes('600 Körper: ohne zusätzliche Messpunkte')));
  const auto=(await planRun({source: Array.from({length:24},(_,i)=>'T.c'+i+'@0.0:\nw 1°0!').join('\n')})).plan;
  assert.equal(Object.keys(auto.slots).length,24);
  assert.equal(MAX_PROGRAM,4*1024**2);
  assert.equal(programBytes('°'),2);
  await assert.rejects(planRun({source:'°'.repeat(MAX_PROGRAM/2+1),probe:false}),/max. 4 MiB/);
  const long=Array.from({length:24},(_,i)=>'T.body'+i+'@0.2000:\n  T:\n    T:\nw 1°0!').join('\n');
  await assert.rejects(planRun({source:long,limit:3072}),/Messungen zusammen größer als 96 MiB/);
});
test('Signed Sub-P passes Display transport for supported forms only', async()=>{
  for(const row of ['/-1:°>P','/+1:°>P','/:°-90>P','⊥-1:°>P.sign','\\[{w}]-1:°<P.sign','w -1:°!']){
    const source='T@0.0:\nw 1°0!\n'+row+'\n';
    assert.equal((await planRun({source,probe:false})).plan.prepared,source);
  }
  for(const row of ['⊤-1:°>P.sign','/-1:°>P.sign','/-1:°>P:output']){
    const source='T@0.0:\nw 1°0!\n'+row+'\n';
    await assert.rejects(planRun({source,probe:false}),/Pfade nur in Anführungszeichen/);
  }
});
test('Display Worker executes signed Sub-P as opposite nonzero phasors',async t=>{
  const wasm=await readFile(new URL('tet.wasm',workerAssets));
  t.mock.method(globalThis,'fetch',async name=>{
    assert.equal(name,'./tet.wasm');return new Response(wasm);
  });
  t.mock.method(console,'log',()=>{});
  const {runRequest}=await import(new URL('worker.js',workerAssets));
  for(const sign of [1,-1]){
    const source='P.sign@0.0:\nw 1°90!\n\nT@0.0:\n\\[{w}]'+sign+':°<P.sign\n/>T.edge\n';
    const result=await runRequest({source,probe:false,observeMedia:false});
    assert.equal(result.code,0,result.error);assert.deepEqual(result.errors,[]);
    const abc=Buffer.from(result.files['out/body/run.abc']);
    let at=abc.indexOf(Buffer.from('TETABC3\0'));
    assert(at>=0);
    at+=8;
    assert.equal(abc.readBigUInt64LE(at+2),1n);
    at+=10;
    at+=2+abc.readUInt16LE(at);
    assert.deepEqual([0,8,16,24].map(offset=>abc.readBigUInt64LE(at+offset)),[1n,4n,1n,4n]);
    at+=32;
    for(let i=0;i<4;i++){
      assert(Math.abs(abc.readDoubleLE(at+16*i))<1e-12);
      assert(Math.abs(abc.readDoubleLE(at+16*i+8)-sign*.25)<1e-12);
    }
  }
});

test('Display Worker preserves immutable input staging and in-run exact .tetra reads',async t=>{
  const wasm=await readFile(new URL('tet.wasm',workerAssets));
  t.mock.method(globalThis,'fetch',async name=>{
    assert.equal(name,'./tet.wasm');return new Response(wasm);
  });
  t.mock.method(console,'log',()=>{});
  const {runRequest}=await import(new URL('worker.js',workerAssets));
  const options={probe:false,observeMedia:false,size:16};
  const run=async (source,inputs=[])=>{
    const job=await runRequest({source,inputs,...options});
    assert.equal(job.code,0,job.error);assert.deepEqual(job.errors,[]);
    return job.files;
  };
  const real=bytes=>{
    const track=TET.file(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    return TET.polar(track.values[0],0,0).re;
  };
  const stage=[];for(const [i,n] of [1,2].entries()){
    const out=await run('⊤>[sample]@0.0\nT.origin@0.0:\nw '+n+'°0!\n');
    stage.push({name:'pick'+i+'.tetra',data:out['out/tetra/sample.tetra']});
  }
  const exact=await run([
    '\\<"pick0.tetra"@0.0','⊤>[first]@0.0','T.a@0.0:',
    '\\<"pick1.tetra"@1.1','⊤>[second]@1.1','T.b@1.1:',
  ].join('\n'),stage);
  assert.deepEqual(['first','second'].map(k=>real(exact['out/tetra/'+k+'.tetra'])),[1,2]);
  const internal=await run([
    '⊤>"carry.tetra"','T.p1@0.0:','w 1°0!',
    '\\<"carry.tetra"@1.1','⊤>[first]@1.1','T.r1@1.1:',
    '⊤>"carry.tetra"','T.p2@2.2:','w 2°0!',
    '\\<"carry.tetra"@3.3','⊤>[second]@3.3','T.r2@3.3:',
  ].join('\n'));
  assert.deepEqual(['first','second'].map(k=>real(internal['out/tetra/'+k+'.tetra'])),[1,2]);
  assert.equal(real(internal['export01.tetra']),2);
});

test('Display Worker preserves @@ value pulses and advances seeded gate draws at ticks 2, 5, 8',async t=>{
  const wasm=await readFile(new URL('tet.wasm',workerAssets));
  t.mock.method(globalThis,'fetch',async name=>{
    assert.equal(name,'./tet.wasm');return new Response(wasm);
  });
  t.mock.method(console,'log',()=>{});
  const {runRequest}=await import(new URL('worker.js',workerAssets));
  async function run(lines){
    const source='⊤>[probe]@0.8\nT.p@0.8:\n'+lines+'\n';
    const job=await runRequest({source,probe:false,observeMedia:false,size:16});
    assert.equal(job.code,0,job.error);assert.deepEqual(job.errors,[]);
    const raw=job.files['out/tetra/probe.tetra'];
    assert.ok(raw);
    const trace=TET.file(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    assert.deepEqual(trace.values.map(f=>f.tick),[0,1,2,3,4,5,6,7,8]);
    return [raw,trace];
  }
  const [beat]=await run('w 1°0@@2.1');
  const [windows]=await run('w 1°0@2.2\nw 1°0@5.5\nw 1°0@8.8');
  const [blank]=await run('');
  assert.deepEqual(beat,windows);assert.notDeepEqual(beat,blank);
  const [raw,trace]=await run('w ^0,2?13@@2.1');
  const [again]=await run('w ^0,2?13@@2.1');
  assert.deepEqual(raw,again);
  const gates=trace.values.map(f=>TET.pair(f,3,0));
  const draws=gates.slice(1).map((g,i)=>g.map((v,j)=>v-gates[i][j]));
  for(let i=0;i<8;i++){
    const expected=[1,4,7].includes(i)?0.2:0;
    assert.ok(Math.abs(Math.hypot(...draws[i])-expected)<1e-12,'gate step at '+(i+1));
  }
  for(const [a,b] of [[1,4],[4,7],[1,7]])
    assert.ok(Math.hypot(...draws[a].map((v,i)=>v-draws[b][i]))>0.001);
});

test('Named body keeps the same material and flow at its timed melt as the anonymous body',async t=>{
  const wasm=await readFile(new URL('tet.wasm',workerAssets));
  t.mock.method(globalThis,'fetch',async name=>{
    assert.equal(name,'./tet.wasm');return new Response(wasm);
  });
  t.mock.method(console,'log',()=>{});
  const {runRequest}=await import(new URL('worker.js',workerAssets));
  const run=async (head,lines)=>{
    const source='⊤>[trace]@0.6\n'+head+'@0.6:\n'+lines+'\n';
    const result=await runRequest({source,probe:false,observeMedia:false,size:16});
    assert.equal(result.code,0,result.error);assert.deepEqual(result.errors,[]);
    const raw=result.files['out/tetra/trace.tetra'];
    assert.ok(raw);
    return TET.file(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)).values;
  };
  const anonymous=await run('T','w 0,5°0!\nw 0,3°90!@3¡');
  const named=await run('T.watch','w 0,5°0!\nw 0,3°90!@3¡');
  const impulse=await run('T','w 0,3°90@3.3');
  const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-12);
  for(const [tick,frame] of named.entries()){
    // Display pair modes 1/2 and 4/5 expose the four separate physical planes.
    for(const plane of [1,2,4,5])
      assert.ok(close(TET.pair(frame,plane,0),TET.pair(anonymous[tick],plane,0)), 'name changed plane '+plane+' at '+tick);
    assert.ok(close(TET.pair(frame,1,0),[0.5,tick<3?0.3:0]), 'melt moved another solid write');
    assert.ok(close(TET.pair(frame,2,0),TET.pair(impulse[tick],2,0)), 'melt flow differs from its single impulse');
  }
});
