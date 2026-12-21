import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TET } from '../../../w/wy/tet-web/runner-format.mjs';
import { decodeTrace } from '../../../w/wy/tet-web/vortex-view.mjs';

const root = new URL('../../../w/wy/tet-web/', import.meta.url);
const counts = [4,10,34,130];
function fixture(rank, sites, { tag=3, infinite=false }={}) {
  const b = Buffer.alloc(68 + 48 + 65 * sites);
  b.write('TETRA\x01\0\0'); b.writeUInt16LE(3,8); b[10]=tag;
  b.writeBigUInt64LE(BigInt(rank),11);b.writeBigUInt64LE(4n,19);
  b.writeBigUInt64LE(1n,60);
  b.writeBigInt64LE(19n,68);
  let p=76;
  for(let plane=0;plane<4;plane++) {
    b.writeBigUInt64LE(BigInt(sites),p);p+=8;
    for(let i=0;i<sites;i++) {
      b.writeDoubleLE(infinite && !i ? Infinity : (plane+1)*(i+1),p);p+=8;
      b.writeDoubleLE(-(i+1),p);p+=8;
    }
  }
  b.writeBigUInt64LE(BigInt(sites),p);
  return b;
}
for(const [i,sites] of counts.entries()) {
  const rank=i+1;
  test('native mesh and all four field planes · T'+rank,async()=>{
    const source=await readFile(new URL('4-'+rank+'.mesh',root));
    const grid=TET.mesh(Uint8Array.from(source).buffer);
    const [frame]=decodeTrace(fixture(rank,sites),'brain');
    assert.equal(grid.sites,sites);
    assert.deepEqual([frame.rank,frame.sites,frame.tick,frame.mesh,frame.name],[rank,sites,'19','4-'+rank,'brain']);
    assert.deepEqual(TET.pair(frame.raw,0,sites-1),[3*sites,-2*sites]);
    assert.deepEqual(TET.pair(frame.raw,5,sites-1),[4*sites,-sites]);
    assert.equal(frame.psi!==null,rank===1);
    if(frame.psi)assert.deepEqual(frame.psi[3],[4,-4]);
  });
}
test('reject unsupported ranks, truncated files and non-finite fields',()=>{
  assert.throws(()=>decodeTrace(fixture(5,514),'rank5'),/TETRA/);
  assert.throws(()=>decodeTrace(fixture(1,4).subarray(0,-1),'short'));
  assert.throws(()=>decodeTrace(fixture(1,4,{infinite:true}),'invalid'),/non-finite/);
});
