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

test('Site 4 reads two independent historical recordings without executing them on the new runtime',async()=>{
  const {createHash}=await import('node:crypto');
  assert.equal(createHash('sha256').update(await asset('cmrl.json.gz')).digest('hex'),
    'ffa7df3da77d4b479927933adeb0a6f23bb73b34655547e8b689e3078def37a4');
  const {rows,tracks}=env[2];
  assert.notEqual(rows[21][0],rows[64][0]);
  for(const i of [21,64]){
    assert.equal(sites[i],4);
    const [source,k,n]=rows[i];
    assert.ok(source.includes('⊤>[k]@0.11')&&source.includes('⊤>[n]@0.11'));
    for(const index of [k,n])assert.deepEqual(trace(tracks[index]).values.map(f=>f.tick),Array.from({length:12},(_,t)=>t));
  }
});
