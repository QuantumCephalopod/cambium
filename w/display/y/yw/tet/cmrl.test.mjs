import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {TET} from '../../../w/wy/tet-web/runner-format.mjs';

const assets=new URL('../../../w/wy/tet-web/',import.meta.url);
const asset=name=>readFile(new URL(name,assets));
const {words,sites,env,probes}=JSON.parse(gunzipSync(await asset('cmrl.json.gz')));
const bytes=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const trace=s=>TET.file(bytes(Buffer.from(s,'base64')));

test('CMRL addresses match the native T4 mesh and all 256 independent material probes',async()=>{
  const mesh=TET.mesh(bytes(await asset('4-4.mesh')));
  assert.deepEqual(sites,Array.from(mesh.paths[3]));
  assert.equal(probes.length,256);
  const hits=Array(mesh.sites).fill(0);
  for(const [i,[source,raw]] of probes.entries()){
    const path=Array.from(i.toString(4).padStart(4,'0'),n=>'wxyz'[n]).join('.');
    assert.ok(source.trimEnd().endsWith('\n'+path+' 1°0!'),path);
    const v=mesh.resolve(path);
    assert.equal(v,sites[i],path);
    hits[v]++;
    const probe=trace(raw);
    assert.deepEqual([probe.mesh,probe.sites,probe.values.length,probe.values[0].tick],['4-4',130,1,0]);
    for(let j=0;j<mesh.sites;j++){
      const [x,y]=TET.pair(probe.values[0],1,j);
      assert.ok(x===Number(j===v)&&y===0,path+' at site '+j);
    }
  }
  assert.deepEqual(hits,[...Array(4).fill(1),...Array(126).fill(2)]);
});

test('All four environments expose 256 words with measured k/n and both control tracks',()=>{
  const axes=[['Create','Copy','Control','Cultivate'],['Micro','Meso','Macro','Meta'],
    ['Rise','Remain','Return','Ripen'],['Lie','Lean','Load','Loom']];
  assert.deepEqual(words,axes.reduce((prefixes,axis)=>
    prefixes.flatMap(prefix=>axis.map(word=>[...prefix,word])),[[]]));
  assert.equal(env.length,4);
  const ticks=Array.from({length:12},(_,i)=>i);
  for(const {tracks,rows} of env){
    assert.equal(rows.length,256);
    for(const encoded of tracks){
      const t=trace(encoded);
      assert.equal(t.mesh,'4-2');
      assert.equal(t.sites,10);
      assert.deepEqual(t.values.map(f=>f.tick),ticks);
    }
    for(const [source,...refs] of rows){
      assert.ok(source.includes('⊤>[k]@0.11')&&source.includes('⊤>[n]@0.11'));
      assert.equal(refs.length,4);
      assert.ok(refs.every(i=>Number.isInteger(i)&&i>=0&&i<tracks.length));
    }
  }
});

test('Site 4 opens two separate programs whose k/n bytes replay exactly in the Display worker',async t=>{
  const wasm=await asset('tet.wasm');
  t.mock.method(globalThis,'fetch',async name=>{
    assert.equal(name,'./tet.wasm');return new Response(wasm);
  });
  t.mock.method(console,'log',()=>{});
  const {runRequest}=await import(new URL('worker.js',assets));
  const {rows,tracks}=env[2];
  assert.notEqual(rows[21][0],rows[64][0]);
  for(const i of [21,64]){
    assert.equal(sites[i],4);
    const [source,k,n]=rows[i];
    const job=await runRequest({source,observeMedia:false});
    assert.equal(job.code,0,job.error);
    assert.deepEqual(job.errors,[]);
    for(const [key,index] of [['k',k],['n',n]]){
      const actual=job.files['out/tetra/'+key+'.tetra'];
      assert.ok(Buffer.from(actual).equals(Buffer.from(tracks[index],'base64')),'word '+i+' track '+key);
    }
    const [marker,expected]=probes[i];
    const probe=await runRequest({source:marker,observeMedia:false});
    assert.equal(probe.code,0,probe.error);
    assert.deepEqual(probe.errors,[]);
    assert.ok(Buffer.from(probe.files['out/tetra/probe.tetra']).equals(Buffer.from(expected,'base64')));
  }
});
