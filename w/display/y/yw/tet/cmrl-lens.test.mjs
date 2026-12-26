import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TET} from '../../../w/wy/tet-web/runner-format.mjs';
import {moleculeLens} from '../../../w/wy/tet-web/cmrl-lens.mjs';

const mesh=async rank=>{
  const buf=await readFile(new URL('../../../w/wy/tet-web/4-'+rank+'.mesh',import.meta.url));
  return TET.mesh(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
};

test('Lens keeps co-located paths independent and takes clock, mesh and projection from TET',async()=>{
  const [whole,small]=await Promise.all([mesh(4),mesh(2)]);
  const registry=new Map();
  const drop={x:212,y:216,hx:110,hy:110,lock:{id:'organism:tet|cmrl|172'}};
  const api={offer:(id,spec)=>registry.set(id,spec),withdraw:id=>registry.delete(id),snapshot:()=>({lens:drop})};
  const row=()=>Array.from({length:10},()=>({size:0,color:[0,0,0]}));
  const atlas={sites:Array.from(whole.paths[3]),active:163,tick:4,channel:'k ψ',
    fields:{172:{4:row(),5:row()}}};
  atlas.fields[172][5][7]={size:1,color:[1,0,0]};
  assert.equal(atlas.sites[163],atlas.sites[172]);
  const lane={querySelector:s=>({getBoundingClientRect:()=>s==='small'?{width:0}:{right:115,bottom:34}}),
    getBoundingClientRect:()=>({width:400,height:390,left:0,right:400,top:0,bottom:390})};
  const lens=moleculeLens(atlas,small,lane,p=>String(p),api);
  lens.resume();lens.resume();
  assert.equal(registry.size,256);
  const target=registry.get(drop.lock.id);
  const vertices=Array.from({length:10},(_,i)=>small.coords(i));
  lens.begin({left:12,top:16},vertices);
  lens.contact(172,200,200,7);
  assert.deepEqual(target.point(),{x:212,y:216,r:7});
  assert.ok(target.frame().top>=34);
  assert.equal(target.foreground({fieldId:'other'}),false);
  function paint(){
    const arcs=[],lines=[],text=[];
    const ctx=new Proxy({arc:(...a)=>arcs.push(a),lineTo:(...a)=>lines.push(a),fillText:s=>text.push(s)},
      {get:(obj,key)=>obj[key]??(()=>{})});
    lens.draw2D(ctx);
    assert.equal(lines.length,small.cells.at(-1).edges.length/2);
    assert.equal(arcs.length,11); // Clip plus ten native sites.
    assert.match(text[0],/^172 /);
    return arcs.slice(1);
  }
  const first=paint();
  atlas.tick=5;
  const next=paint();
  assert.equal(next.filter((a,i)=>a[2]!==first[i][2]).length,1);
  assert.equal(atlas.active,163);
  lens.begin({left:30,top:8},vertices.map(([x,y,z])=>[-y,x,z]));
  assert.equal(target.point(),null);
  lens.contact(172,180,210,7);
  assert.deepEqual(target.point(),{x:210,y:218,r:7});
  assert.notDeepEqual(paint(),next);
  lens.hide();lens.hide();
  assert.equal(registry.size,0);
});
