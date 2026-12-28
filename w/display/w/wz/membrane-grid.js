/* Display's UI fields use the same recursive address algebra as site fields.
 * Readable tissue supplies a fit constraint; the realized addresses, never a
 * stored pixel edge or a viewport breakpoint, supply the resulting rectangles.
 */
(function(root,factory){
  'use strict';
  const UI=typeof module==='object'&&module.exports?require('./ui-grid.js'):root.SSSUIGrid;
  const api=factory(UI);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else {
    const node=root.document?.getElementById('display-ui-grids');
    if(!node)throw new Error('Display membrane UI grids are missing');
    const raw=JSON.parse(node.textContent);
    root.SSSDisplayMembraneGrid=api.create(raw.membrane,raw.navigator);
  }
})(typeof globalThis==='object'?globalThis:this,function(UI){
  'use strict';
  if(!UI)throw new Error('recursive UI-grid algebra is required');
  function clone(x){return JSON.parse(JSON.stringify(x))}
  function num(v){v=Number(v);return Number.isFinite(v)?v:0}
  function box(left,top,width,height){return {left,top,width,height,right:left+width,bottom:top+height}}
  function projection(b,parent){return box(parent.left+b.x*parent.width,parent.top+b.y*parent.height,b.w*parent.width,b.h*parent.height)}
  function address(x,y,depth){
    let out='';
    for(let i=depth-1;i>=0;i--){
      const div=2**i,qx=Math.floor(x/div)%2,qy=Math.floor(y/div)%2;
      out+=qy?(qx?'z':'y'):(qx?'x':'w');
    }
    return out;
  }
  function realize(base,changes){
    const s=clone(base),splits=new Set(s.splits);
    for(const [name,cells] of Object.entries(changes)){
      if(!s.fields[name])throw new Error('unaddressed membrane field '+name);
      for(const cell of cells)for(let i=0;i<cell.length;i++)splits.add(cell.slice(0,i));
      s.fields[name].cells=cells;
    }
    s.splits=[...splits];return UI.normalizeState(s);
  }
  function topBand(base,height,headerBottom,statusBottom,statusHeight,inset,limit,quantum){
    if(height<=0)return base;
    const seed=UI.spanInfo(base,base.fields.top.cells),seedTop=seed.bounds.y*height;
    const need=Math.max(0,headerBottom-seedTop)+Math.max(0,inset);
    if(need<=0)return base;
    let depth=seed.depth,unit=height/(2**depth),scale=1;
    // The next realized split is admitted while the actual reading body fits.
    // Floating point resolution is the carrier's finite bound, not a fixed rank.
    while(unit/2>=need&&unit/2>0&&Number.isSafeInteger(2**(depth+1))){unit/=2;depth++;scale*=2}
    const withStatus=Math.max(need,statusHeight>0?Math.max(0,statusBottom-seedTop)+Math.max(0,inset):0);
    let rows=Math.min((seed.maxY-seed.minY+1)*scale,Math.ceil(need/unit));
    if(withStatus>rows*unit){
      // The same fit relation recurs for the actual status tissue. Its own
      // height, not a viewport breakpoint or a fixed rank, earns refinement.
      while(statusHeight>0&&unit/2>=statusHeight&&unit/2>0&&Number.isSafeInteger(2**(depth+1))){unit/=2;depth++;scale*=2}
      rows=Math.min((seed.maxY-seed.minY+1)*scale,Math.ceil(withStatus/unit));
    }
    // Keep the idle rim within one eighth of the measured title row.
    // Retain full feedback capacity when a live status is taller.
    const edgeLimit=statusHeight>0?limit:Math.min(limit,need+need/8);
    while(Number.isFinite(edgeLimit)&&seedTop+rows*unit>edgeLimit&&seedTop+withStatus<edgeLimit&&unit/2>=quantum&&Number.isSafeInteger(2**(depth+1))){
      unit/=2;depth++;scale*=2;rows=Math.min((seed.maxY-seed.minY+1)*scale,Math.ceil(withStatus/unit));
    }
    const cells=[],firstX=seed.minX*scale,lastX=(seed.maxX+1)*scale,firstY=seed.minY*scale;
    for(let y=firstY;y<firstY+rows;y++)for(let x=firstX;x<lastX;x++)cells.push(address(x,y,depth));
    return realize(base,{top:cells});
  }
  function triggerState(base,compass,read,mode){
    if(!read||read.width<=0||read.height<=0)return base;
    // Fit the real input in its existing, orientation-specific trigger span.
    // If that span is too small, its containing address supplies the least
    // enlargement; deeper addresses are admitted only while the input fits.
    const variant=mode==='portrait'&&base.fields.trigger.variants?.upright?'upright':'';
    const seed=UI.fieldInfo(base,'trigger',variant);
    // A full-height end strip shares the Back row. Its entire vertical
    // extent keeps the optical hull and both neighbouring buttons aligned.
    if(!variant&&seed.bounds.h===1&&seed.bounds.w<=.25)return base;
    let candidate=seed.cells.find(cell=>{const c=UI.coord(cell);return c.x===seed.maxX&&c.y===seed.maxY}),chosen=null;
    const fits=cell=>{const b=UI.bounds(cell);return b.w*compass.width+1e-6>=read.width&&b.h*compass.height+1e-6>=read.height};
    if(seed.cells.length===1)while(candidate&&!fits(candidate))candidate=candidate.slice(0,-1);
    for(;;){
      if(!fits(candidate))break;
      chosen=candidate;
      if(!Number.isSafeInteger(2**(candidate.length+1)))break;
      candidate+=mode==='portrait'?'x':'z';
    }
    if(chosen===null)return base;
    if(!variant)return realize(base,{trigger:[chosen]});
    const s=clone(base),splits=new Set(s.splits);
    for(let i=0;i<chosen.length;i++)splits.add(chosen.slice(0,i));
    s.splits=[...splits];s.fields.trigger.variants[variant]=[chosen];return UI.normalizeState(s);
  }
  function create(membrane,navigator){
    const base=UI.normalizeState(membrane),navBase=UI.normalizeState(navigator);
    for(const name of ['top','compass','ascent'])if(!base.fields[name])throw new Error('missing membrane field '+name);
    for(const name of ['pocket','help','trigger','legal'])if(!navBase.fields[name])throw new Error('missing navigator field '+name);
    const topSeed=UI.fieldInfo(base,'top').bounds;
    if(topSeed.x!==0||topSeed.y!==0||topSeed.w!==1)throw new Error('global top field must span the upper viewport');
    let bandState=base,outer=base,inner=navBase,viewport=box(0,0,0,0),compassInfo=null,compassState=null,topKey='',triggerKey='',fit={top:true,trigger:true};
    const mode=()=>UI.orientation(viewport.width,viewport.height);
    function ascentCells(compass){
      // The map occupies the corner down to the return row. Its
      // physical extent is independent of header and status changes.
      const c=compass.bounds,depth=compass.depth,n=2**depth;
      const x0=Math.round(c.x*n),x1=Math.round((c.x+c.w)*n);
      const y0=0,y1=Math.round(c.y*n);
      if(x1<=x0||y1<=y0){
        // No free strip exists on this actual carrier; retain the authored
        // compact instrument rather than erasing its accessible return.
        return UI.fieldInfo(base,'ascent','compact').cells;
      }
      const cells=[];
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)cells.push(address(x,y,depth));
      return cells;
    }
    function dock(state,compass){
      const ascent=ascentCells(compass),changes={compass:compass.cells,ascent};
      const c=compass.bounds;
      if(c.x>0&&c.y>0&&c.x+c.w===1){
        // Clip the strip in address space before turning the whole grid.
        const band=UI.spanInfo(state,state.fields.top.cells);
        const depth=Math.max(band.depth,compass.depth),n=2**depth;
        const cells=[];
        for(let y=0;y<Math.round(band.bounds.h*n);y++)
          for(let x=0;x<Math.round(c.x*n);x++)cells.push(address(x,y,depth));
        changes.top=cells;
      }
      return realize(state,changes);
    }
    function useCompass(state,field){
      if(!state||!field)return;
      const check=UI.spanInfo(state,field.cells);
      if(!check.ok)throw new Error('global compass has no realized field');
      if(compassState===state&&compassInfo?.cells.join(',')===check.cells.join(','))return;
      compassState=state;compassInfo=check;
      outer=dock(bandState,check);
    }
    // Normalizing a fine strip per glass sample would rewalk every
    // address. Cache logical bounds only, never screen coordinates.
    let measuredOuter=null;
    const bounds=new Map();
    function logicalBounds(name){
      if(measuredOuter!==outer){measuredOuter=outer;bounds.clear()}
      if(!bounds.has(name))bounds.set(name,UI.spanInfo(outer,outer.fields[name].cells).bounds);
      return bounds.get(name);
    }
    function authoredRect(name){
      const own=UI.orientBounds(logicalBounds(name),mode());
      return projection(own,viewport);
    }
    // The upper field carries the map. The lower field contains a bounded
    // return row and legal links. Upright carriers retain their side-by-side spans.
    function rect(name){
      return name==='ascent'?authoredNested('pocket'):authoredRect(name);
    }
    function topCapacity(width,height){
      const area=box(0,0,Math.max(0,num(width)),Math.max(0,num(height)));
      return projection(UI.orientBounds(UI.fieldInfo(base,'top').bounds,UI.orientation(area.width,area.height)),area);
    }
    function authoredRelative(name){return UI.orientBounds(UI.carrierField(inner,name,mode()).bounds,mode())}
    function authoredNested(name){return projection(authoredRelative(name),authoredRect('compass'))}
    function nested(name){
      if(name==='pocket')return authoredRect('ascent');
      if(name==='help'||name==='trigger')return projection(authoredRelative(name),rect('ascent'));
      return authoredNested(name);
    }
    function container(){
      const a=authoredRect('compass'),b=authoredRect('ascent');
      const left=Math.min(a.left,b.left),top=Math.min(a.top,b.top);
      return box(left,top,Math.max(a.right,b.right)-left,Math.max(a.bottom,b.bottom)-top);
    }
    function relative(name){
      const a=nested(name),b=container();
      return {x:b.width?(a.left-b.left)/b.width:0,y:b.height?(a.top-b.top)/b.height:0,
        w:b.width?a.width/b.width:0,h:b.height?a.height/b.height:0};
    }
    function role(value){return UI.orientEdges(value,mode())}
    function logicalRead(r){
      if(!r)return null;
      return mode()==='portrait'?{bottom:viewport.width-num(r.left),height:num(r.width)}:r;
    }
    function reconcile(input={}){
      viewport=box(0,0,Math.max(0,num(input.width)),Math.max(0,num(input.height)));
      const rotated=mode()==='portrait',h=logicalRead(input.headerRect),s=logicalRead(input.statusRect),t=input.triggerRect;
      const logicalHeight=rotated?viewport.width:viewport.height;
      const limit=Number.isFinite(input.limit)?input.limit:Infinity,quantum=num(input.quantum)>0?num(input.quantum):Number.EPSILON;
      const key=[mode(),logicalHeight,num(h?.bottom),s&&num(s.height)>0?num(s.bottom):0,num(s?.height),num(input.inset),limit,quantum].join('|');
      if(key!==topKey){
        bandState=topBand(base,logicalHeight,num(h?.bottom),s&&num(s.height)>0?num(s.bottom):0,num(s?.height),num(input.inset),limit,quantum);
        outer=compassInfo?dock(bandState,compassInfo):bandState;
        topKey=key;
      }
      const c=rect('ascent'),logicalCompass=rotated?{width:c.height,height:c.width}:c,
        logicalTrigger=rotated&&t?{width:t.height,height:t.width}:t,
        inputKey=[mode(),c.width,c.height,num(t?.width),num(t?.height)].join('|');
      if(inputKey!==triggerKey){inner=triggerState(navBase,logicalCompass,logicalTrigger,mode());triggerKey=inputKey}
      const topBounds=logicalBounds('top'),trigger=nested('trigger');
      fit={top:Math.max(num(h?.bottom),s&&num(s.height)>0?num(s.bottom):0)+num(input.inset)<=(topBounds.y+topBounds.h)*logicalHeight,
        trigger:!t||(num(t.width)<=trigger.width&&num(t.height)<=trigger.height)};
      return snapshot();
    }
    function surfaceRect(el,raw){
      const name=el?.getAttribute?.('data-display-ui-field');
      if(name==='top'||name==='ascent')return rect(name);
      if(name==='pocket'||name==='help'||name==='trigger'||name==='legal')return nested(name);
      if(name==='return-well'||el?.dataset?.uiBounded==='true')return raw;
      throw new Error('Display surface lacks a realized recursive UI field');
    }
    function snapshot(){
      return {outer,inner,viewport:{...viewport},orientation:mode(),compassState,compassInfo,fit:{...fit},
        top:rect('top'),compass:rect('compass'),container:container(),ascent:rect('ascent'),pocket:nested('pocket'),help:nested('help'),trigger:nested('trigger'),legal:nested('legal')};
    }
    return Object.freeze({useCompass,reconcile,rect,cornerSpan:()=>1-logicalBounds('top').w,topCapacity,nested,relative,role,surfaceRect,snapshot});
  }
  return Object.freeze({create,address,topBand,triggerState});
});
