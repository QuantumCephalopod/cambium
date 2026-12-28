/* Display-owned occupied-region / safe-area contract.
 * Global membrane surfaces expose their actual occupied rectangles; site-holons
 * receive the same specimen-agnostic snapshot and CSS inset variables.
 */
(function(root,factory){
  'use strict';
  const UI=typeof module==='object'&&module.exports?require('../../w/wz/ui-grid.js'):root.SSSUIGrid;
  const api=factory(UI);
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.SSSDisplaySafeArea=api;
})(typeof globalThis==='object'?globalThis:this,function(UI){
  'use strict';
  if(!UI)throw new Error('recursive UI-grid algebra is required');
  const GAP=8;
  let state=Object.freeze({viewport:Object.freeze({width:0,height:0}),occupied:Object.freeze([]),insets:Object.freeze({top:0,right:0,bottom:0,left:0})});
  let started=false,resizeObserver=null,mutationObserver=null,raf=0;
  let measuringInk=null,inkWidths=new WeakMap();

  function number(v){v=Number(v);return Number.isFinite(v)?v:0}
  function rect(value={}){
    const left=number(value.left),top=number(value.top),width=Math.max(0,number(value.width??(number(value.right)-left))),height=Math.max(0,number(value.height??(number(value.bottom)-top)));
    return Object.freeze({left,top,right:left+width,bottom:top+height,width,height});
  }
  function tokens(role){return new Set(String(role||'').trim().split(/\s+/).filter(Boolean))}
  function derive(viewport={},entries=[],gap=GAP){
    const width=Math.max(0,number(viewport.width)),height=Math.max(0,number(viewport.height)),g=Math.max(0,number(gap));
    const occupied=[];
    for(const entry of entries||[]){
      if(!entry)continue;
      const r=rect(entry.rect||entry);
      if(r.width<.5||r.height<.5)continue;
      occupied.push(Object.freeze({id:String(entry.id||''),role:String(entry.role||''),rect:r,canonical:!!entry.canonical,clearance:Math.max(0,number(entry.clearance))}));
    }
    let top=0,right=0,bottom=0,left=0;
    for(const entry of occupied){
      const t=tokens(entry.role),r=entry.rect,p=entry.canonical?entry.clearance:g;
      if(t.has('top')) top=Math.max(top,r.bottom+p);
      if(t.has('right')) right=Math.max(right,width-r.left+p);
      if(t.has('bottom')) bottom=Math.max(bottom,height-r.top+p);
      if(t.has('left')) left=Math.max(left,r.right+p);
    }
    const insets=Object.freeze({
      top:Math.min(height,Math.max(0,top)),
      right:Math.min(width,Math.max(0,right)),
      bottom:Math.min(height,Math.max(0,bottom)),
      left:Math.min(width,Math.max(0,left))
    });
    return Object.freeze({viewport:Object.freeze({width,height}),occupied:Object.freeze(occupied),insets});
  }
  function snapshot(){return state}
  function measure(el){
    if(!el||typeof el.getBoundingClientRect!=='function')return null;
    const cs=globalThis.getComputedStyle?getComputedStyle(el):null;
    if(cs&&(cs.display==='none'||cs.visibility==='hidden'||number(cs.opacity)<=.02))return null;
    const raw=el.getBoundingClientRect();
    if(raw.width<.5||raw.height<.5)return null;
    return {el,raw};
  }
  function visibleEntry(measured,clearance=0,mode='landscape'){
    if(!measured)return null;
    const {el,raw}=measured;
    const r=globalThis.SSSDisplayGlass?.surfaceRect?SSSDisplayGlass.surfaceRect(el,raw):raw;
    if(r.width<.5||r.height<.5)return null;
    return {id:el.id||'',role:UI.orientEdges(el.getAttribute('data-display-occupancy')||'',mode),rect:r,readRect:rect(raw),canonical:!!globalThis.SSSDisplayMembraneGrid,clearance};
  }
  // Keep or lower the existing type rank by one half octave. The longest
  // real word decides whether that step can remove an emergency word break.
  function fitInk(el,text,width){
    if(!el||!text?.trim()||width<=0)return;
    const style=getComputedStyle(el),scale=el.hasAttribute('data-compact-type')?Math.SQRT2:1;
    const size=Number((parseFloat(style.fontSize)*scale).toFixed(4));
    const spacing=Number(((parseFloat(style.letterSpacing)||0)*scale).toFixed(4));
    const {fontWeight,fontFamily}=style;
    const words=(style.textTransform==='uppercase'?text.toUpperCase():text).trim().split(/\s+/);
    const key=JSON.stringify([fontWeight,fontFamily,size,spacing,words]);
    let measured=inkWidths.get(el);
    if(measured?.key!==key){
      measuringInk??=document.createElement('canvas').getContext('2d');
      if(!measuringInk)return;
      const widest=factor=>{
        measuringInk.font=`${fontWeight} ${size/factor}px ${fontFamily}`;
        return Math.max(...words.map(word=>measuringInk.measureText(word).width+Array.from(word).length*spacing/factor));
      };
      measured={key,ordinary:widest(1),compact:widest(Math.SQRT2)};
      inkWidths.set(el,measured);
    }
    el.toggleAttribute('data-compact-type',measured.ordinary>width&&measured.compact<=width);
  }
  // A bounded field with encapsulated controls can lend the actual first
  // reading and its own address span. Display never enters its shadow tree.
  const readings=new WeakMap();
  function offerReading(field,read){
    readings.set(field,read);schedule();
    return ()=>{if(readings.get(field)===read){readings.delete(field);schedule()}};
  }
  function readingLimit(clearance,mode,status){
    let limit=Infinity;
    for(const field of document.querySelectorAll('[data-interlocutor]:not([hidden]) [data-ui-bounded="true"]')){
      const lent=readings.get(field)?.();
      const b=lent?.bounds||field.getBoundingClientRect(),portrait=mode==='portrait';
      if(portrait?(b.right<innerWidth-.5||b.width<1):(b.top>.5||b.height<1))continue;
      const ink=lent?.ink||field.querySelector('h1:not([hidden]),h2:not([hidden]),button:not([hidden]),span:not([hidden]),b:not([hidden]),small:not([hidden])');if(!ink)continue;
      const r=ink.getBoundingClientRect(),extent=portrait?r.width:r.height;if(extent<=0)continue;
      const cs=!lent&&globalThis.getComputedStyle?getComputedStyle(field):null;
      // A stage sharing the header edge may ask to keep the surplus
      // below a quarter of the measured control row.
      if(!portrait&&cs?.getPropertyValue?.('--display-tight-header').trim()==='1')
        limit=Math.min(limit,status.bottom+clearance+extent/4);
      const padding=parseFloat(portrait?cs?.paddingLeft:cs?.paddingBottom)||0;
      const available=(portrait?innerWidth-b.left:b.bottom)-extent-padding-clearance;
      // A lent row flows with the safe edge. Allow the same optical inset
      // on either side of that edge when its preferred slot is too small.
      // A rigid reading keeps its exact address and device-pixel fit.
      const end=portrait?innerWidth-status.left:status.bottom;
      limit=Math.min(limit,lent?Math.max(available,end+2*clearance):available);
    }
    return limit;
  }
  function apply(next){
    if(typeof document!=='object')return next;
    const rootEl=document.documentElement,s=next.insets;
    rootEl.style.setProperty('--display-safe-top',s.top+'px');
    rootEl.style.setProperty('--display-safe-right',s.right+'px');
    rootEl.style.setProperty('--display-safe-bottom',s.bottom+'px');
    rootEl.style.setProperty('--display-safe-left',s.left+'px');
    rootEl.dataset.displaySafeArea='ready';
    return next;
  }
  function refresh(){
    if(typeof document!=='object')return state;
    const mode=UI.orientation(innerWidth,innerHeight),root=document.documentElement;
    if(root.dataset.displayOrientation!==mode)root.dataset.displayOrientation=mode;
    const elements=[...document.querySelectorAll('[data-display-occupancy]')];
    const status=elements.find(el=>el.id==='display-membrane-status');
    const legal=elements.find(el=>el.id==='legal-links');
    // Place feedback after the measured header in landscape or in the free
    // run between its controls in portrait, before measuring the feedback.
    const membrane=globalThis.SSSDisplayMembraneGrid;
    if(membrane?.cornerSpan){
      const end=membrane.cornerSpan()*100+'%';
      if(root.style.getPropertyValue?.('--display-corner-span')!==end)
        root.style.setProperty('--display-corner-span',end);
    }
    const header=elements.find(el=>el.id==='display-header'),headerEntry=header?measure(header):null;
    if(header){
      const style=document.documentElement.style,value=(headerEntry?.raw.bottom??(headerEntry?headerEntry.raw.top+headerEntry.raw.height:0))+'px';
      if(style.getPropertyValue?.('--display-header-bottom')!==value)style.setProperty('--display-header-bottom',value);
      if(mode==='portrait'){
        const brand=header.querySelector?.('.brand')?.getBoundingClientRect();
        const language=header.querySelector?.('.lang')?.getBoundingClientRect();
        const start=(brand?.bottom??0)+'px',end=(language?.top??innerHeight)+'px';
        if(style.getPropertyValue?.('--display-status-start')!==start)style.setProperty('--display-status-start',start);
        if(style.getPropertyValue?.('--display-status-end')!==end)style.setProperty('--display-status-end',end);
      }
    }
    const feedback=status?.firstElementChild;
    if(feedback?.textContent)fitInk(feedback,feedback.textContent,status.clientWidth);
    if(legal)fitInk(legal,[...legal.children].map(link=>link.textContent).join(' '),legal.clientWidth);
    const measured=elements.map(el=>el===header?headerEntry:measure(el)).filter(Boolean);
    const find=id=>measured.find(entry=>entry.el.id===id)?.raw;
    let inset=0;
    if(globalThis.SSSDisplayMembraneGrid){
      const glass=globalThis.SSSDisplayGlass;
      inset=glass?.readInset?.()||0;
      const status=find('display-membrane-status'),ratio=Number(globalThis.devicePixelRatio)||1;
      SSSDisplayMembraneGrid.reconcile({width:innerWidth,height:innerHeight,headerRect:headerEntry?.raw,
        statusRect:status,triggerRect:find('mini-trigger'),inset,
        limit:status?readingLimit(inset,mode,status):Infinity,quantum:1/ratio});
      glass?.invalidate?.();
    }
    const entries=measured.map(entry=>visibleEntry(entry,inset,mode)).filter(Boolean);
    state=apply(derive({width:innerWidth,height:innerHeight},entries));
    try{dispatchEvent(new CustomEvent('sss:safe-area',{detail:state}))}catch(_){}
    return state;
  }
  function schedule(){if(raf)return;if(typeof requestAnimationFrame!=='function')return refresh();raf=requestAnimationFrame(()=>{raf=0;refresh()})}
  function start(){
    if(started||typeof document!=='object')return state;
    started=true;
    const occupancy=[...document.querySelectorAll('[data-display-occupancy]')];
    if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(schedule);for(const el of occupancy)resizeObserver.observe(el)}
    /* Occupancy can change through CSS transitions driven by an ancestor state
     * (the navigator aperture is the first witness). Mutation observes the edge,
     * but settled opacity/transform is only truthful at transition completion. */
    for(const el of occupancy){
      el.addEventListener('transitionend',schedule,{passive:true});
      el.addEventListener('transitioncancel',schedule,{passive:true});
    }
    if(typeof MutationObserver==='function'){
      mutationObserver=new MutationObserver(schedule);
      for(const el of occupancy)mutationObserver.observe(el,{attributes:true,childList:true,subtree:true,characterData:true,attributeFilter:['class','hidden','aria-hidden','style']});
      const mini=document.getElementById('mini');if(mini)mutationObserver.observe(mini,{attributes:true,attributeFilter:['data-aperture','data-pinned','style']});
    }
    addEventListener('resize',schedule,{passive:true});
    document.fonts?.addEventListener('loadingdone',()=>{inkWidths=new WeakMap();schedule()});
    return refresh();
  }
  return Object.freeze({derive,snapshot,refresh,start,offerReading});
});
