// Display owns the liquid and its motion. TET lends it one path's projected
// geometry and the same ten samples as the atlas, on the same clock.
const prefix='organism:tet|cmrl|';
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const tau=2*Math.PI;
const color=rgb=>'rgb('+rgb.map(v=>Math.round(255*v)).join(',')+')';

export function moleculeLens(atlas,small,lane,path,lens=globalThis.SSSDisplayLens){
  const ids=atlas.sites.map((_,p)=>prefix+String(p).padStart(3,'0'));
  const points=new Array(ids.length);
  const edges=small.cells.at(-1).edges;
  const tools=lane.querySelector('.toolsCMRL'),caption=lane.querySelector('small');
  let rect,vertices,ink,offered=false;

  // Keep the readable interior clear of the transport, detail panel and
  // Compass. The measured frame changes the lock only, never its hit point.
  function frame(p){
    const c=points[p];
    if(!c)return null;
    const b=lane.getBoundingClientRect();
    const top=tools.getBoundingClientRect(),bottom=caption.getBoundingClientRect();
    const limit=Math.min(122,b.width/2,b.height/2);
    const left=clamp(c.x-limit,b.left,b.right-2*limit);
    const start=left<top.right?Math.max(b.top,top.bottom):b.top;
    const end=bottom.width&&left+2*limit>bottom.left?Math.min(b.bottom,bottom.top):b.bottom;
    const r=Math.min(limit,(end-start)/2);
    if(r<=0)return null;
    return {left:clamp(c.x-r,b.left,b.right-2*r),top:clamp(c.y-r,start,end-2*r),
      width:2*r,height:2*r,ellipse:true};
  }

  function paint(ctx,drop,p){
    const row=atlas.fields[p][atlas.tick];
    const radius=Math.min(drop.hx,drop.hy);
    const ox=drop.x-rect.left,oy=drop.y-rect.top;
    const scale=radius/100;
    ctx.save();
    try{
      ctx.translate(ox,oy);ctx.scale(scale,scale);
      ctx.beginPath();ctx.arc(0,0,97,0,tau);ctx.clip();
      ctx.fillStyle='rgba(5,15,23,.94)';ctx.fillRect(-100,-100,200,200);
      ctx.strokeStyle='#72dcc388';ctx.lineWidth=1.2;ctx.stroke();
      // Uniform zoom of the actual camera projection. Keep depth for the
      // drawing order, including when two vertices cross while turning.
      const mid=k=>vertices.slice(0,4).reduce((sum,v)=>sum+v[k]/4,0);
      const x=mid(0),y=mid(1);
      const zoom=57/Math.max(1,...vertices.map(v=>Math.hypot(v[0]-x,v[1]-y)));
      const sites=vertices.map(([u,v,z],i)=>({x:(u-x)*zoom,y:(v-y)*zoom,z,i}));
      ctx.beginPath();
      for(let j=0;j<edges.length;j+=2){
        const a=sites[edges[j]],b=sites[edges[j+1]];
        ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
      }
      ctx.strokeStyle='rgba(184,216,237,.53)';ctx.lineWidth=1;ctx.stroke();
      for(const v of sites.sort((a,b)=>b.z-a.z)){
        const sample=row[v.i];
        ctx.beginPath();ctx.arc(v.x,v.y,2.4+5.1*sample.size,0,tau);
        ctx.strokeStyle='#02121c';ctx.lineWidth=2.5;ctx.stroke();
        ctx.fillStyle=color(sample.color);ctx.fill();
        ctx.strokeStyle='#e2ffff9c';ctx.lineWidth=.75;ctx.stroke();
      }
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 11px monospace';ctx.fillStyle='#92f8db';
      ctx.fillText(String(p).padStart(3,'0')+'  '+path(p),0,-73,106);
      ctx.fillStyle='#dfedf6';ctx.font='11px monospace';
      ctx.fillText('T₂ · '+atlas.channel+' · '+String(atlas.tick).padStart(2,'0'),0,74,108);
    }finally{ctx.restore()}
  }

  function foreground(p,f){
    if(f.fieldId!=='organism:tet'||!points[p])return false;
    const drop=lens.snapshot()?.lens;
    if(drop?.lock?.id!==ids[p])return false;
    // One transparent source for the shared compositor, reused across paths.
    ink??=document.createElement('canvas');
    if(ink.width!==f.width)ink.width=f.width;
    if(ink.height!==f.height)ink.height=f.height;
    const ctx=ink.getContext('2d');
    ctx.setTransform(f.width/rect.width,0,0,f.height/rect.height,0,0);
    ctx.clearRect(0,0,rect.width,rect.height);
    paint(ctx,drop,p);
    return [ink];
  }
  return {
    resume(){
      if(offered||!lens)return;
      ids.forEach((id,p)=>lens.offer(id,{kind:'body',point:()=>points[p],
        frame:()=>frame(p),foreground:f=>foreground(p,f)}));
      offered=true;
    },
    begin(bounds,projection){
      rect=bounds;vertices=projection;points.fill(null);
    },
    contact(p,x,y,r){
      points[p]={x:x+rect.left,y:y+rect.top,r};
    },
    draw2D(ctx){
      const drop=lens?.snapshot()?.lens;
      if(!drop?.lock)return;
      const p=ids.indexOf(drop.lock.id);
      if(p>=0&&points[p])paint(ctx,drop,p);
    },
    hide(){
      if(offered)for(const id of ids)lens.withdraw(id);
      offered=false;points.fill(null);
      if(ink)ink.width=ink.height=0;
    }
  };
}
