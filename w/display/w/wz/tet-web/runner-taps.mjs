/* A short, local rhythm becomes ordinary, editable TET source. */
'use strict';
const TapScore=(()=>{
  const corners='wxyz',limit=12,tail=24,lastInput=214;
  const colors=['#78ebce','#92c4ff','#f4bd87','#d1a7ff'];

  function quantize(taps){
    const origin=taps[0]?.time??0,elapsed=taps.length?taps.at(-1).time-origin:0;
    const step=Math.max(10,Math.ceil(elapsed/lastInput));
    // Round absolute onsets, never the individual intervals (which would drift).
    const hits=taps.map(({corner,time})=>({corner,tick:Math.round((time-origin)/step)}));
    const last=hits.at(-1)?.tick??0;
    return {hits,elapsed,step,last,stop:last+tail}
  }
  function program({hits,last,stop},compare){
    if(!hits.length)return null;
    function body(name,input){
      const lines=['T.'+name+'@0.'+stop+':','  T:','    T:'];
      for(const {corner,tick} of input)lines.push(corner+' 1°0@'+tick+'.'+tick);
      return lines.join('\n')+'\n'
    }
    const result={source:body('Ruf',hits),name:'klopfzeichen.tet'};
    if(compare){
      // Reflect only the attacks in the occupied interval. Both tails run forward.
      const reversed=hits.map(({corner,tick})=>({corner,tick:last-tick})).sort((a,b)=>a.tick-b.tick);
      result.source+=body('Krebs',reversed);
      result.pair=0
    }
    return result
  }

  function el(tag,cls,text){
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    return node
  }
  function action(text,hint,fn){
    const b=el('button',null,text);b.type='button';b.title=hint;b.setAttribute('aria-label',hint);b.onclick=fn;
    return b
  }

  function show({box,onAccept}){
    const dialog=box.closest('dialog'),root=el('section','tapScore'),taps=[];
    const intro=el('div','tapIntro','Tippe auf die Ecken oder drücke W, X, Y, Z.');
    const pads=el('div','tapPads'),buttons=new Map(),lanes=new Map();
    const plot=el('div','tapPlot'),stats=el('div','tapStats'),meter=el('strong'),grid=el('span');
    const chart=el('div','tapLines'),axis=el('div','tapAxis'),end=el('span'),readout=el('span');
    meter.setAttribute('role','status');
    stats.append(meter,grid);
    chart.setAttribute('aria-hidden','true');
    axis.append(el('span',null,'0'),readout,end);
    plot.append(stats,chart,axis);

    for(const [i,corner] of [...corners].entries()){
      // Pointer attacks use the onset, not release. A zero-detail click supports
      // keyboard and assistive activation without counting a physical click twice.
      const b=action(corner,'Ecke '+corner+' anschlagen',e=>{if(e.detail===0)hit(corner,e)});
      b.style.setProperty('--ink',colors[i]);
      b.setAttribute('aria-keyshortcuts',corner.toUpperCase());
      b.onpointerdown=e=>{
        if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey)return;
        b.focus({preventScroll:true});hit(corner,e)
      };
      buttons.set(corner,b);pads.append(b);
      const row=el('div','tapLine'),lane=el('div','tapRail');
      row.style.setProperty('--ink',colors[i]);
      row.append(el('span',null,corner),lane);lanes.set(corner,lane);chart.append(row)
    }

    const edit=el('div','tapEdit');
    const undo=action('Zurück','Letzten Schlag entfernen',()=>{taps.pop();render();if(!taps.length)focusPad()});
    const reset=action('Leeren','Alle Schläge löschen',()=>{taps.length=0;render();focusPad()});
    const compare=el('input');compare.type='checkbox';compare.onchange=render;
    const toggle=el('label');toggle.append(compare,el('span',null,'Krebs'));
    edit.append(undo,reset,toggle);
    const description=el('div','tapDescription'),timing=el('div'),mirror=el('div');
    description.append(timing,mirror);
    const preview=el('details','tapPreview'),summary=el('summary',null,'Quelltext'),source=el('pre');
    preview.append(summary,source);
    const run=action('Starten','Klopfzeichen im Editor öffnen und starten',()=>{
      if(active()&&taps.length){
        const q=quantize(taps);
        onAccept({...program(q,compare.checked),tickMs:q.step})
      }
    });
    run.className='primary';
    const footer=el('div','tapFooter');
    footer.append(preview,run);
    root.append(intro,pads,plot,edit,description,footer);
    box.replaceChildren(el('style',null,style),root);

    // Event handlers live only on this dialog's contents, never on the document.
    function active(){return box.contains(root)&&(!dialog||dialog.open)}
    function focusPad(){buttons.get('w').focus({preventScroll:true})}
    root.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
      const key=e.key.toLowerCase();
      if(buttons.has(key)){e.preventDefault();if(!e.repeat)hit(key,e)}
      else if(e.repeat&&(key==='enter'||key===' '))e.preventDefault()
    };
    function hit(corner,event){
      if(!active()||taps.length>=limit)return;
      const time=Math.max(event.timeStamp??performance.now(),taps.at(-1)?.time??0);
      taps.push({corner,time});
      const b=buttons.get(corner);
      if(b.animate&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
        b.animate([{backgroundColor:colors[corners.indexOf(corner)]+'66'},{backgroundColor:'#0d1622'}],310)
      }
      render()
    }
    function render(){
      const q=quantize(taps),has=taps.length>0,paired=compare.checked;
      const note=program(q,paired);
      const seconds=(q.elapsed/1000).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
      meter.textContent=taps.length+' / '+limit+' · '+seconds+' s';
      grid.textContent=q.step+' ms / Tick';
      readout.textContent=has?'Letzter Schlag bei Tick '+q.last:'Erster Schlag bei Tick 0';
      end.textContent=has?String(q.stop):'–';
      for(const [key,b] of buttons){
        b.disabled=taps.length===limit;
        b.classList.toggle('latest',taps.at(-1)?.corner===key);
        lanes.get(key).replaceChildren()
      }
      // Filled marks are Ruf. The hollow second line is the reflected input.
      chart.classList.toggle('paired',paired);
      chart.style.setProperty('--last',has?100*q.last/q.stop+'%':'100%');
      for(const {corner,tick} of q.hits){
        function mark(at,reverse){
          const dot=el('i',reverse?'reverse':'');
          dot.style.left=100*at/q.stop+'%';
          dot.title=(reverse?'Krebs':'Ruf')+' · '+corner+' · Tick '+at;
          lanes.get(corner).append(dot)
        }
        mark(tick,false);if(paired)mark(q.last-tick,true)
      }
      timing.textContent=(taps.length===limit?'12 Schläge erreicht. ':'')+
        'Ab dem ersten Schlag wird auf ganze Ticks gerundet. '+
        (q.step===10?'Nach 2,14 s wird das Raster gröber. ':'Das Raster wurde vergrößert. ')+tail+' Ticks Nachklang.';
      mirror.textContent=paired?'○ Krebs verlegt jeden Schlag von Tick t auf '+q.last+' − t. Die Ecke bleibt gleich.':
        'Krebs spiegelt die Schlagzeiten für den Vergleich.';
      source.textContent=note?.source||'';
      preview.hidden=!has;
      undo.disabled=reset.disabled=run.disabled=!has
    }
    render();focusPad()
  }

  const style=`
  #modal:has(.tapScore){max-height:94dvh}
  .tapScore{display:grid;grid-template-columns:minmax(0,1fr);gap:13px;font-size:13px}
  .tapScore .tapIntro{color:var(--text)}
  .tapScore .tapPads{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
  #modalBody .tapScore .tapPads button{
    position:relative;isolation:isolate;overflow:hidden;height:clamp(64px,15vh,100px);
    border:1px solid #34495d;border-radius:12px;background:#0d1622;color:var(--ink);
    font:600 24px/1 var(--mono);user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent
  }
  .tapScore .tapPads button::before,.tapScore .tapPads button::after{
    content:'';position:absolute;z-index:-1;width:42px;aspect-ratio:1;border:1px solid currentColor;
    border-radius:50%;opacity:.45;box-shadow:0 0 25px currentColor,inset 0 0 10px #092330
  }
  .tapScore .tapPads button::after{width:72px;opacity:.16;box-shadow:none}
  #modalBody .tapScore .tapPads button:is(.latest,:hover,:active){border-color:var(--ink)}
  #modalBody .tapScore .tapPads button:active{background:#263647}
  .tapScore .tapPlot{border:1px solid #314356;border-radius:9px;background:#0b141f;padding:10px 14px}
  .tapScore .tapStats,.tapScore .tapAxis,.tapScore .tapEdit,.tapScore .tapFooter{display:flex;align-items:center;gap:7px}
  .tapScore .tapStats,.tapScore .tapAxis{justify-content:space-between;font:12px var(--mono);color:var(--muted)}
  .tapScore .tapStats strong{color:var(--mint);font-weight:500}
  .tapScore .tapLines{margin:8px 4px 5px 0}
  .tapScore .tapLine{display:grid;grid-template-columns:21px minmax(0,1fr);align-items:center;color:var(--ink);font:13px var(--mono)}
  .tapScore .tapRail{
    height:23px;position:relative;background:
      linear-gradient(to right,transparent var(--last),#749cc112 var(--last)),
      linear-gradient(#273b4e,#273b4e) center / 100% 1px no-repeat,
      repeating-linear-gradient(to right,#25354988 0 1px,transparent 1px 12.5%)
  }
  .tapScore .tapRail i{position:absolute;width:8px;height:8px;top:50%;transform:translate(-50%,-50%);border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
  .tapScore .paired .tapRail i{top:29%;width:7px;height:7px}
  .tapScore .paired .tapRail i.reverse{top:72%;background:#0b141f;box-shadow:none;border:1px solid currentColor}
  .tapScore .tapAxis{padding-left:17px;font-size:11px}
  #modalBody .tapScore .tapEdit label{gap:6px;margin:0 0 0 auto;cursor:pointer;font-size:13px}
  .tapScore .tapEdit input{margin:0;width:16px;height:16px}
  .tapScore .tapEdit button{color:#c6d9e8;padding-inline:9px}
  .tapScore .tapDescription{font-size:12px;color:var(--muted);line-height:1.5}
  .tapScore .tapFooter{align-items:flex-start;justify-content:space-between}
  .tapScore .tapPreview{min-width:0;flex:1}
  .tapScore .tapPreview summary{cursor:pointer;color:var(--mint);padding:6px 0}
  #modalBody .tapScore .tapPreview pre{margin:0;max-height:200px;overflow:auto;white-space:pre;font-size:12px}
  .tapScore .primary{margin-left:auto;min-width:107px}
  @media(max-width:480px),(max-height:620px){
    #modalBody:has(.tapScore){padding:9px 12px 12px}
    .tapScore{gap:8px;font-size:12px}
    .tapScore .tapPads{gap:6px}
    #modalBody .tapScore .tapPads button{height:60px;font-size:21px}
    .tapScore .tapPads button::before{width:34px}
    .tapScore .tapPads button::after{width:51px}
    .tapScore .tapPlot{padding:9px}
    .tapScore .tapStats{font-size:11px}
    .tapScore .tapRail{height:19px}
    .tapScore .tapAxis{font-size:10px}
    .tapScore .tapDescription{line-height:1.4}
    .tapScore .tapEdit button{padding-inline:6px}
  }`;
  return {show,quantize,program}
})();
if(typeof module!=='undefined')module.exports=TapScore;

export {TapScore};
