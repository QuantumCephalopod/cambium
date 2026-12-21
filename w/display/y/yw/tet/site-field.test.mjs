import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { TET } from '../../../w/wy/tet-web/runner-format.mjs';
import { createSiteField,sitePoints,vortexOrbits,vortexChirality } from '../../../w/wy/tet-web/site-field.mjs';

const nav=globalThis.SSSDisplayNavigation={
  GENES:['w','x','z','y'],
  V0:[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(p=>p.map(x=>x/Math.sqrt(3)))
};
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const mesh=rank=>{
  const buf=readFileSync(new URL('../../../w/wy/tet-web/4-'+rank+'.mesh',import.meta.url));
  return TET.mesh(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
};
const raw=(grid,re,im)=>({fields:Array.from({length:4},(_,j)=>new Float64Array(Array.from({length:2*grid.sites},(_,i)=>j?0:i%2?im:re)))});

test('native addresses and edge midpoints embed in the site compass, not display-index order',()=>{
  for(let rank=1;rank<=4;rank++){
    const grid=mesh(rank),points=sitePoints(grid,nav);
    for(const g of 'wxyz')assert.deepEqual(points[grid.resolve(g)],nav.V0[nav.GENES.indexOf(g)]);
    if(rank>1)for(let k=0;k<3;k++){
      const expected=(points[grid.resolve('w')][k]+points[grid.resolve('x')][k])/2;
      assert.ok(Math.abs(points[grid.resolve('w.x')][k]-expected)<1e-10);
    }
  }
});

test('tick changes ink, site model changes picking, zero-grid vortex still occupies the same carrier',()=>{
  const values=[];
  const ctx={
    save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},arc(){},
    stroke(){},fill(){values.push(this.fillStyle)},
    createLinearGradient(){return {addColorStop(){}}}
  };
  const grid=mesh(3);
  const scene=createSiteField(),args={context2D:ctx,model:identity,view:identity,proj:identity,rect:{width:200,height:200},ms:100};
  const w=grid.resolve('w'), p=sitePoints(grid,nav)[w],sx=x=>100+100*x,sy=y=>100-100*y;
  scene.draw(args,{mesh:grid,frame:raw(grid,1,0)});
  assert.equal(scene.pick(sx(p[0]),sy(p[1])),w);
  const first=values.splice(0);
  scene.draw(args,{mesh:grid,frame:raw(grid,0,1)});
  assert.notDeepEqual(first,values);
  const mirror=identity.slice();mirror[0]=-1;
  scene.draw({...args,model:mirror},{mesh:grid,frame:raw(grid,1,0),selected:w,grid:0,vortex:true});
  assert.equal(scene.pick(sx(-p[0]),sy(p[1])),w);
  scene.dispose();
  assert.equal(scene.pick(sx(-p[0]),sy(p[1])),-1);
});

test('the four C3 axes carry 11 disjoint native Rank-3 orbits, with the named corner fixed',()=>{
  const grid=mesh(3),sites=grid.cells.at(-1).indices;
  const sets=[];
  for(const g of 'wxyz'){
    const orbits=vortexOrbits(grid,sites,g);
    assert.equal(orbits.length,11);
    assert.equal(new Set(orbits.flat()).size,33);
    assert.ok(!orbits.flat().includes(grid.resolve(g)));
    sets.push(orbits.map(o=>o.join()).join(';'));
  }
  assert.equal(new Set(sets).size,4);
  const a=[1,0],b=[-.5,Math.sqrt(3)/2],c=[-.5,-Math.sqrt(3)/2];
  const cw=vortexChirality([a,b,c]),ccw=vortexChirality([a,c,b]);
  assert.ok(cw.plus>.999 && cw.minus<1e-8);
  assert.ok(ccw.minus>.999 && ccw.plus<1e-8);
  assert.equal(vortexChirality([a,a,a]).plus,0);
});

test('browser mesh catalogue decodes all shapes without flattening rank',()=>{
  for(const [arity,max] of [[1,1],[2,15],[3,8],[4,8]])for(let rank=1;rank<=max;rank++){
    const compressed=(arity===2&&rank>=10)||(arity>=3&&rank>=6);
    const filename='../../../w/wy/tet-web/'+arity+'-'+rank+'.mesh'+(compressed?'.gz':'');
    const data=readFileSync(new URL(filename,import.meta.url));
    const mesh=TET.mesh(Uint8Array.from(compressed?gunzipSync(data):data).buffer);
    assert.deepEqual([mesh.arity,mesh.rank],[arity,rank]);
  }
});
