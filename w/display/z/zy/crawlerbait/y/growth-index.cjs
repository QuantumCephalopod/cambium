'use strict';

const fs=require('node:fs');
const {gzipSync}=require('node:zlib');

// The growth index works in the public unit Tet. The live renderer consumes
// Display's actual cell geometry when it places those local coordinates.
const GENES=['w','x','z','y'];
const V0=[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]].map(v=>v.map(n=>n/Math.sqrt(3)));
const childTet=(tet,gene)=>tet.map((v,i)=>i===GENES.indexOf(gene)?v:v.map((n,j)=>(n+tet[GENES.indexOf(gene)][j])*.5));
const cellTet=(path,parent=V0)=>[...path].reduce(childTet,parent);
globalThis.SSSDisplayNavigation={GENES,V0,cellTet,childTet};
require('./render.js');
const {reefForProjection}=globalThis.SSSInterlocutorModules.get('organism:crawlerbait')._law;

// Angular coordinates and logarithmic load are quantized only at the
// publication boundary. Encounter times, identities and grown topology are exact.
function growthAssets(opening){
  const index=reefForProjection(opening);
  index.advance(Infinity);
  const groups=index.publication(),shards=[...groups.keys()].sort(),origin=opening.origin;
  const tick=opening.elapsedMs.every(t=>t%1000===0)&&opening.places.every(place=>{
    const first=Date.parse(place[2]);
    return !Number.isFinite(first)||(first-origin)%1000===0;
  })?1000:1;
  const time=t=>(t-origin)/tick,mass=m=>m?Math.round(Math.log(m)*1024)+1:0;
  const scalar=n=>Math.round(n*8192),identity=n=>n;
  const assets={};
  for(const key of shards){
    const {paths,flowers,blocks,cuts}=groups.get(key);
    const frames=[],tissue={},buds={};
    const values=Float64Array.from(blocks.flatMap(b=>Array.from(b)));
    let size=0;
    function put(n){
      let magnitude=n<0?-n*2-1:n*2;
      if(!Number.isSafeInteger(magnitude))throw new Error('Reef load cannot be carried exactly');
      while(magnitude>=128){frames.push(magnitude%128+128);magnitude=Math.floor(magnitude/128)}
      frames.push(magnitude);
    }
    function table(rows,width,at,convert){
      let previous=convert.map(()=>0),count=0;
      for(let i=0;i<rows;i++){
        const next=convert.map((fn,j)=>fn(at(i,j)));
        if(count&&next.slice(1).every((n,j)=>n===previous[j+1])&&width>1)continue;
        for(const [j,n] of next.entries())put(n-previous[j]);
        previous=next;count++;
      }
      size+=count*width;
      return count;
    }
    for(const [path,[start,rows]] of Object.entries(paths)){
      tissue[path]=table(rows,6,(i,j)=>values[start+i*6+j],[time,mass,scalar,scalar,scalar,identity]);
    }
    for(const [leaf,[[start,rows],points,parents]] of Object.entries(flowers)){
      const count=table(rows,9,(i,j)=>values[start+i*9+j],[time,mass,scalar,identity,scalar,scalar,scalar,scalar,identity]);
      buds[leaf]=[count,points,parents];
    }
    const clock=cuts?table(cuts.length,1,i=>cuts[i],[time]):0;
    const header=Buffer.from(JSON.stringify({origin,tick,size,paths:tissue,flowers:buds,cuts:clock,...(key==='root'?{shards}:{})}));
    const prefix=Buffer.alloc(4);
    prefix.writeUInt32LE(header.length);
    const raw=Buffer.concat([prefix,header,Buffer.from(frames)]);
    assets['reef-'+key]={version:2,key,generation:opening.updated_at,bytes:gzipSync(raw).toString('base64')};
  }
  return assets;
}
if(require.main===module)process.stdout.write(JSON.stringify(growthAssets(JSON.parse(fs.readFileSync(0,'utf8')))));
module.exports=growthAssets;
