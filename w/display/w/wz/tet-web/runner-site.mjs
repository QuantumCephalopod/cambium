// Browser controller for the Drive Runner shell. All 3D geometry is painted by
// the Siteholon's existing shader/camera; the DOM here is only controls/data.
import {mountAtlas,readAtlas} from './cmrl.mjs';
import {TET} from './runner-format.mjs';
import {MAX_PROGRAM,programBytes} from './runner-plan.mjs';
import {createSiteField} from './site-field.mjs';
import {TapScore} from './runner-taps.mjs';
import {encodeGif,nativePpmPaths,observedRasterFrames,readPpm} from './runner-media.mjs';

const meshCache=new Map();
const cap=32*1024*1024, traceCap=96*1024*1024;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(!!on));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const leaf=s=>s.split('/').pop();
const number=(n,p=4)=>!Number.isFinite(n)?'—':n===0?'0':Math.abs(n)<10**-p||Math.abs(n)>=10000?n.toExponential(2):String(+n.toFixed(p));
const copyBuffer=b=>b instanceof ArrayBuffer?b:new Uint8Array(b).buffer;
const fetchChecked=async(url,opt)=>{const r=await fetch(url,opt);if(!r.ok)throw Error('HTTP '+r.status);return r};
function mesh(key,member){
  if(!/^[1-4]-\d{1,2}$/.test(key))return Promise.reject(Error('Unbekanntes Gitter.'));
  const [a,r]=key.split('-').map(Number), zipped=(a===2&&r>=10)||(a>=3&&r>=6);
  const url=member(key+'.mesh'+(zipped?'.gz':''));
  if(!meshCache.has(url))meshCache.set(url,fetchChecked(url).then(res=>zipped?new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():res.arrayBuffer()).then(TET.mesh).catch(e=>{meshCache.delete(url);throw e}));
  return meshCache.get(url);
}
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,action,title)=>{const b=node('button',text);b.type='button';b.onclick=action;if(title)b.title=title;return b};
export function mountRunner({mount,member,draft,onDraft,showField,compassHome}){
  const element=node('div');mount.append(element);
  const root=element.attachShadow({mode:'open'}), ctl=new AbortController(), options={signal:ctl.signal};
  const painter=createSiteField();
  let activeVisual=null, alive=true, worker=null, token=0, timer=null, cleanupURLs=new Set(), settings={probe:true,limit:240,stride:0,size:64,preserveHorizon:false,observeMedia:true};
  const release=url=>{URL.revokeObjectURL(url);cleanupURLs.delete(url)};
  const url=(data,mime)=>{const u=URL.createObjectURL(new Blob([data],{type:mime}));cleanupURLs.add(u);return u};
  const download=(name,data,mime='application/octet-stream')=>{const a=node('a');a.href=url(data,mime);a.download=leaf(name).replace(/[\\:*?"<>|]/g,'-');a.click();setTimeout(()=>release(a.href),20000)};
  let atlas=null, atlasJob=null, sourceName='neu.tet', tracks=[], current=null, selected=0, cursor=0, plane=0, level=1, ref=null, comparison='off', loop=true, vortex=false, mode='phase', faces=true, labels=true, step=0;
  let inputs=new Map(),outputs=new Map(), observer=null, down=null, watchdog=null;
  let resultPlan=null, tempo=null, vxMode='particles', axis='w', fitBox=null, readGrid=()=>1;
  const $=id=>root.getElementById(id);
  const all=s=>Array.from(root.querySelectorAll(s));
  const status=(s,error=false)=>{if(!alive)return;$('state').textContent=s;$('state').classList.toggle('error',error)};
  const fail=e=>status(e.message||String(e),true);
  const scale=()=>current?Math.max(1,current.last-current.first):1;
  const hide=(...ids)=>ids.forEach(id=>{$(id).hidden=true});
  const readAt=(t,tick)=>t?.values[TET.at(t.values,tick)];
  const setVisual=v=>{activeVisual=v;showField(v)};
  const tab=id=>all('[data-tab]').forEach(b=>{pressed(b,b.dataset.tab===id);$(b.dataset.tab).hidden=b.dataset.tab!==id});
  const pane=id=>{root.querySelector('main').dataset.pane=id;all('.mobile button').forEach(b=>pressed(b,b.dataset.pane===id));graph()};
  function highlight(){
    const src=$('src'),raw=src.value,caret=raw.slice(0,src.selectionStart).split('\n').length;
    const regex=/("[^"]*"|@{1,2}[-.\d]+|(?:^|\s)(?:[PEFTD]\d*(?:\.[\wäöüÄÖÜß]+)?|[wxyz*](?:\.[wxyz*])*)(?=[\s:@(]|$)|[⊤⊥°¡!^&¿?=~+;:<>/\\[\]{}_-])/gu;
    const lines=raw.split('\n'),marked=(!current||current.source!==raw)?0:current.slot?.line;
    $('syntax').innerHTML=lines.map((s,i)=>{
      let markup='',prev=0;
      for(const a of s.matchAll(regex)){const v=a[0], k=v.trim(),tag=k.startsWith('"')?'b':k.startsWith('@')?'u':/^[\w*]/.test(k)?'em':'i';markup+=esc(s.slice(prev,a.index))+'<'+tag+'>'+esc(v)+'</'+tag+'>';prev=a.index+v.length}
      return '<span class="'+(i+1===marked?'mark':i+1===caret?'caret':'')+'">'+markup+esc(s.slice(prev))+'</span>'
    }).join('');
    $('gutter').innerHTML=lines.map((_,i)=>'<span data-line="'+(i+1)+'">'+(i+1)+'</span>').join('');
    syncScroll();
  }
  function syncScroll(){const src=$('src');$('mirror').scrollTop=src.scrollTop;$('mirror').scrollLeft=src.scrollLeft;$('gutter').scrollTop=src.scrollTop}
  function remember(value){draft=value;onDraft(value)}
  function source(text,name,own=true){
    sourceName=name;$('fname').textContent=name;$('src').value=text;$('run').disabled=!text.trim();
    if(own){remember({text,name});$('example').value='user'}
    highlight();
  }
  function edited(){remember({text:$('src').value,name:sourceName});$('example').value='user';$('run').disabled=!worker&&!$('src').value.trim();highlight()}
  function insert(text){const e=$('src');e.setRangeText(text,e.selectionStart,e.selectionEnd,'end');e.focus();edited()}
  function pause(){clearInterval(timer);timer=null;if($('play')){$('play').innerHTML=icon('play');$('play').setAttribute('aria-label','Abspielen')}}
  function play(){
    if(timer){pause();return}
    if(!current||current.first===current.last)return;
    if(cursor>=current.last)seek(current.first);
    const ms=$('speed').value==='original'?tempo:1000/Number($('speed').value);
    $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Pausieren');
    timer=setInterval(()=>{if(cursor>=current.last){if(!loop){pause();return}seek(current.first)}else seek(cursor+1)},ms);
  }
  function chooseTrack(t,at=t.first){
    current=t;selected=Math.min(selected,t.mesh.sites-1);level=t.rank;
    $('track').value=t.key;
    $('scrub').min=$('pos').min=t.first;$('scrub').max=$('pos').max=t.last;
    $('lastTick').textContent='/ '+t.last;
    $('levels').replaceChildren(...Array.from({length:t.rank},(_,i)=>button(String(i+1),()=>{level=i+1;seek(cursor)},'Geometriestufe '+(i+1))));
    $('meshInfo').textContent='Rang '+t.rank+' · '+t.mesh.sites.toLocaleString('de-DE')+' Orte';
    $('params').textContent=t.params.map(x=>number(x)).join(' · ');
    for(const id of ['compare','fit','play','prev','next','pos','scrub','export','target','allSites','exact','series','vortex','track','labels','faces','palette','address','plane'])$(id).disabled=false;
    for(const b of $('bars').querySelectorAll('button'))pressed(b,b.dataset.key===t.key);
    if(ref?.mesh!==t.mesh){ref=null;comparison='off'}
    step=0;seek(at);highlight();
  }
  function dial(f){
    const c=$('dial').getContext('2d');c.clearRect(0,0,160,160);c.save();c.translate(80,80);c.strokeStyle='#344657';c.lineWidth=1.6;
    c.beginPath();c.arc(0,0,61,0,Math.PI*2);c.moveTo(-74,0);c.lineTo(74,0);c.moveTo(0,-74);c.lineTo(0,74);c.stroke();
    for(let i=0;i<36;i++){c.beginPath();c.moveTo(63,0);c.lineTo(i%3===0?71:66,0);c.stroke();c.rotate(Math.PI/18)}
    if(f.mag&&Number.isFinite(f.angle)){c.rotate(-f.angle*Math.PI/180);c.strokeStyle=c.fillStyle='#ff9586';c.lineWidth=3.5;c.beginPath();c.moveTo(0,0);c.lineTo(61,0);c.stroke();c.beginPath();c.arc(61,0,6,0,Math.PI*2);c.fill()}
    c.fillStyle='#d5efff';c.beginPath();c.arc(0,0,3.8,0,Math.PI*2);c.fill();c.restore();
  }
  function point(f,b){
    const m=current.mesh, a=selected, data=TET.polar(f,plane,a);
    $('index').textContent='#'+a;$('alias').textContent=m.title(a);$('coords').textContent='['+m.coords(a).join(' · ')+'] / '+m.n+' '+current.dim;
    if(root.activeElement!==$('address'))$('address').value=m.aliases[a][0]||'#'+a;
    $('traceName').textContent='|'+TET.abbr[plane]+'| · '+(m.aliases[a][0]||'#'+a);
    $('magnitude').textContent=number(data.mag,6);$('theta').textContent=data.mag?number(data.angle,3)+'°':'—';dial(data);
    for(const row of $('matrix').querySelectorAll('button')){
      const i=+row.dataset.plane,[re,im]=TET.pair(f,i,a);
      row.children[1].textContent=number(re);row.children[2].textContent=number(im);pressed(row,i===plane);
    }
    const compare=$('compValues');
    compare.hidden=comparison==='off';
    if(comparison!=='off'){
      const [x,y]=TET.pair(f,plane,a),[u,v]=TET.pair(b,plane,a);
      compare.textContent=b?'B '+number(u)+'  '+number(v)+'i\nΔ '+number(x-u)+'  '+number(y-v)+'i':'Kein gemeinsamer Messtick.';
    }
  }
  function graph(){
    if(!$('trace'))return;
    const el=$('trace'),dpr=Math.min(devicePixelRatio||1,2),b=el.getBoundingClientRect(),w=b.width,h=b.height;
    if(w<2||h<2)return;
    el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);
    const c=el.getContext('2d');c.scale(dpr,dpr);
    if(!current)return;
    const bottom=h-14,top=4,x=t=>8+(t-current.first)/scale()*(w-16);
    c.font='10px Consolas, monospace';c.textBaseline='bottom';
    const divisions=Math.max(2,Math.min(14,Math.floor(w/70),scale()));
    let previous;
    for(let i=0;i<=divisions;i++){
      const n=current.first+Math.round((current.last-current.first)*i/divisions);
      if(previous===n)continue;previous=n;
      c.beginPath();c.moveTo(x(n),0);c.lineTo(x(n),bottom);c.strokeStyle='#253240';c.stroke();
      c.fillStyle='#849ab0';c.textAlign=i===0?'left':i===divisions?'right':'center';c.fillText(String(n),x(n),h);
    }
    const series=current.values.map(f=>Math.hypot(...TET.pair(f,plane,selected))||0);
    const other=ref&&comparison!=='off'?ref.values.map(f=>Math.hypot(...TET.pair(f,plane,selected))||0):[];
    const peak=[series,other].reduce((p,a)=>a.reduce((m,v)=>Number.isFinite(v)?Math.max(m,v):m,p),1e-12);
    const y=v=>bottom-v/peak*(bottom-top);
    const path=new Path2D();current.values.forEach((f,i)=>i?path.lineTo(x(f.tick),y(series[i])):path.moveTo(x(f.tick),y(series[i])));
    c.strokeStyle='#76e0cc';c.lineWidth=1.45;c.stroke(path);
    const fill=new Path2D(path);fill.lineTo(x(current.last),bottom);fill.lineTo(x(current.first),bottom);fill.closePath();
    const g=c.createLinearGradient(0,0,0,bottom);g.addColorStop(0,'#52d4c35a');g.addColorStop(1,'#52d4c309');c.fillStyle=g;c.fill(fill);
    if(other.length){c.beginPath();c.setLineDash([5,3]);c.strokeStyle='#ffaf71';ref.values.forEach((f,i)=>{if(f.tick>=current.first&&f.tick<=current.last)c.lineTo(x(f.tick),y(other[i]))});c.stroke();c.setLineDash([])}
    c.strokeStyle='#efc99d';c.lineWidth=1.25;c.beginPath();c.moveTo(x(cursor),0);c.lineTo(x(cursor),bottom);c.stroke();
    const f=activeVisual?.original;if(f){const a=Math.hypot(...TET.pair(f,plane,selected));if(Number.isFinite(a)){c.fillStyle='#ffe0b0';c.beginPath();c.arc(x(cursor),y(a),3.7,0,Math.PI*2);c.fill()}}
  }
  function seek(t){
    if(!current||!Number.isFinite(t))return;
    const n=clamp(Math.round(t),current.first,current.last);if(n!==cursor)step=0;cursor=n;
    let last=TET.at(current.values,cursor), first=last;
    while(first>0&&current.values[first-1].tick===current.values[last].tick)first--;
    step=clamp(step,0,last-first);
    const f=current.values[last-step];
    $('occurrence').hidden=first===last;
    $('occurrence').textContent=(last-step-first+1)+'/'+(last-first+1);
    $('occurrence').onclick=()=>{step=(step+1)%(last-first+1);seek(cursor)};
    let b=readAt(ref,cursor);if(b?.tick!==f.tick||f.tick!==cursor)b=null;
    let visible=f;
    if(comparison==='b'&&b)visible=b;
    if(comparison==='delta'&&b){
      const size=f.fields[0].length;
      const fields=f.fields.map((a,i)=>Float64Array.from(a,(v,j)=>v-b.fields[i][j]));
      const symbols=new Map();
      for(let j=0;j<size/2;j++){
        const [re,im]=TET.pair(f,6,j),[r,i]=TET.pair(b,6,j),mag=Math.hypot(re-r,im-i);
        if(mag)symbols.set(j,[mag,Math.atan2(im-i,re-r)*180/Math.PI]);
      }
      visible={...f,fields,symbols};
    }
    setVisual({mesh:current.mesh,frame:visible,original:f,selected,plane,level,mode,vortex,vortexMode:vxMode,axis,grid:faces?readGrid():0,labels,tick:f.tick,body:current.label});
    mount.dataset.body=current.label;mount.dataset.tick=String(f.tick);mount.dataset.sites=String(current.mesh.sites);
    $('pos').value=cursor;$('scrub').value=cursor;
    $('measure').textContent=(f.tick!==cursor?'Halt · ':'')+'t '+f.tick+' · '+current.values.length+' Fr.\nmax '+number(TET.field(visible,plane,current.mesh.sites).hi,6);
    $('levels').querySelectorAll('button').forEach((el,i)=>pressed(el,level===i+1));point(f,b);graph();
  }
  function select(index){
    if(!current||index<0||index>=current.mesh.sites)return;
    selected=index;if(!current.mesh.cells[level-1].indices.includes(index))level=current.rank;
    seek(cursor);
  }
  function modal(title,content){$('modalTitle').textContent=title;$('modalBody').replaceChildren(content);$('modal').showModal()}
  function dataView(kind){
    if(!current||!activeVisual)return;
    const f=activeVisual.original, m=current.mesh;
    const rows=kind==='series'?current.values.map(v=>[v.tick,...TET.pair(v,plane,selected)]):kind==='exact'?TET.labels.map((v,k)=>[v,...TET.pair(f,k,selected)]):m.aliases.map((_,i)=>[m.title(i),...TET.pair(f,plane,i)]);
    const block=node('div'), listing=node('pre',rows.slice(0,300).map(row=>row.join('\t')).join('\n'));
    block.append(button('CSV speichern',()=>download(kind+'.csv',rows.map(row=>row.join(',')).join('\n'),'text/csv')),listing);modal(kind==='series'?'Verlauf':kind==='exact'?'Volle Genauigkeit':'Gitterorte',block);
  }
  function compareDialog(){
    if(!current)return;
    const block=node('div'), choose=node('select');
    choose.append(new Option('Vergleichsspur wählen',''),...tracks.filter(t=>t!==current&&t.mesh===current.mesh).map(t=>new Option(t.label,t.key)));
    if(ref)choose.value=ref.key;
    const apply=m=>{ref=tracks.find(t=>t.key===choose.value)||null;comparison=ref?m:'off';pressed($('compare'),!!ref);seek(cursor);$('modal').close()};
    block.append(node('p','Ein Körper, dieselbe Kamera: A, B oder komplexe Differenz am selben Tick.'),choose,button('A',()=>apply('a')),button('B',()=>apply('b')),button('A − B',()=>apply('delta')),button('Aus',()=>{ref=null;comparison='off';pressed($('compare'),false);seek(cursor);$('modal').close()}));
    modal('Spuren vergleichen',block);
  }
  async function traces(files,plan,g,src){
    const results=[];
    for(const [path,bytes] of files){
      if(!path.toLowerCase().endsWith('.tetra')||bytes.byteLength>traceCap)continue;
      try{
        const raw=copyBuffer(bytes), item=TET.file(raw), slot=plan?.slots?.[leaf(path)];
        const m=await mesh(item.mesh,member);
        if(m.sites!==item.sites)throw Error('Spur und Gitter unterscheiden sich.');
        results.push({...item,source:src,raw,mesh:m,slot,key:path,label:slot?.label||item.body||leaf(path),values:TET.ordered(item.values)});
      }catch(e){if(alive&&g===token)$('process').textContent+='\n'+path+': '+e.message}
    }
    if(!alive||g!==token)return;
    tracks=results.sort((a,b)=>Number(!a.slot)-Number(!b.slot)||a.key.localeCompare(b.key));
    $('track').replaceChildren(...tracks.map(t=>new Option(t.label,t.key)));
    $('bars').replaceChildren(...tracks.map(t=>{const b=button(t.label+' · '+t.first+'–'+t.last,()=>{pause();chooseTrack(t)});b.dataset.key=t.key;return b}));
    if(tracks.length){$('cover').hidden=true;chooseTrack(tracks[0]);pane('stage')}
    else{$('cover').hidden=false;$('coverTxt').textContent='Keine Messspur · Details im Log';setVisual(null)}
  }
  async function gif(frames,name,control,preview=false){
    control.disabled=true;const g=token;
    try{
      const data=await encodeGif(frames,{signal:ctl.signal});
      if(!alive||g!==token)return;
      if(preview){
        const pane=node('div'), im=node('img');im.alt='Native TET-Projektion';im.src=url(data.blob,'image/gif');
        pane.append(im,node('p',data.frames+' Frames · '+data.fps+' fps'+(data.quantized?' · Palette quantisiert':'')),button('GIF speichern',()=>download(name,data.blob,'image/gif')));
        modal('F-Projektion',pane);
        $('modal').addEventListener('close',()=>release(im.src),{once:true,signal:ctl.signal});
      }else download(name,data.blob,'image/gif');
      status('GIF · '+data.frames+' Frames'+(data.quantized?' · Palette quantisiert':''));
    }catch(e){if(alive&&g===token)fail(e)}finally{control.disabled=false}
  }
  function projectionFrames(line){
    if(!resultPlan||!outputs.has('media.live'))return false;
    const frames=observedRasterFrames(outputs.get('media.live'),resultPlan,line);
    if(!frames.length)return false;
    gif(frames,'projektion-'+line+'.gif',button('',()=>{}),true);
    return true;
  }
  function listFiles(){
    $('inputs').replaceChildren();$('artifacts').replaceChildren();$('nfiles').textContent=String(inputs.size+outputs.size||'');
    for(const [name,data] of inputs){
      const row=node('div',null,'file');row.append(node('span',name),node('small',Math.round(data.byteLength/1024)+' KiB'),button('×',()=>{inputs.delete(name);listFiles()}));$('inputs').append(row);
    }
    const rawFrames=nativePpmPaths(Object.fromEntries(outputs)), rawSet=new Set(rawFrames);
    if(rawFrames.length){
      const row=node('div',null,'file'), b=button('GIF',()=>gif(rawFrames.map(p=>outputs.get(p)),sourceName.replace(/\.tet$/i,'')+'.gif',b));
      const first=button('Vorschau',()=>{try{const {width,height,rgb}=readPpm(outputs.get(rawFrames[0])),view=node('canvas');view.width=width;view.height=height;const c=view.getContext('2d'),im=c.createImageData(width,height);for(let i=0;i<width*height;i++){im.data[i*4]=rgb[i*3];im.data[i*4+1]=rgb[i*3+1];im.data[i*4+2]=rgb[i*3+2];im.data[i*4+3]=255}c.putImageData(im,0,0);modal('Erster nativer RGB-Frame',view)}catch(e){fail(e)}});
      row.append(node('span',rawFrames.length+' native RGB-Frames'),first,b);$('artifacts').append(row);
    }
    const raw=node('details');raw.append(node('summary','PPM-Einzelframes'));
    for(const [name,data] of outputs){
      const t=tracks.find(t=>t.key===name);
      const display=resultPlan?.names?.[name]||(t?.slot?t.label+'.tetra':leaf(name));
      const row=node('div',null,'file');row.append(node('span',display),node('small',Math.round(data.byteLength/1024)+' KiB'),button('↓',()=>download(display,data)));
      if(/\.wav$/i.test(display))row.append(button('▶',()=>{const player=node('audio');player.controls=true;player.src=url(data,'audio/wav');modal(display,player);$('modal').addEventListener('close',()=>{player.pause();release(player.src)},{once:true,signal:ctl.signal})}));
      if(/\.tetra$/i.test(name)&&data.byteLength<=cap)row.append(button('＋',()=>{if(inputs.size>=32||Array.from(inputs.values()).reduce((s,b)=>s+b.byteLength,0)+data.byteLength>cap){fail(Error('Eingaben größer als 32 MiB.'));return}inputs.set(display,copyBuffer(data));listFiles()},'Als Eingabe für den nächsten Lauf'));
      (rawSet.has(name)?raw:$('artifacts')).append(row);
    }
    if(rawFrames.length)$('artifacts').append(raw);
    if(!inputs.size)$('inputs').append(node('p','Zusatzdateien für Pfadliterale hier ablegen.','empty'));
    if(!outputs.size)$('artifacts').append(node('p','Noch keine Ausgaben.','empty'));
  }
  function stop(){
    ++token;clearTimeout(watchdog);watchdog=null;worker?.terminate();worker=null;pause();$('run').innerHTML=icon('play')+'<span>Starten</span><kbd>Strg ↵</kbd>';$('run').classList.remove('abort');$('run').disabled=!$('src').value.trim();
  }
  function clear(){
    pause();current=null;tracks=[];ref=null;comparison='off';setVisual(null);
    if(letters)letters.hidden=true;
    delete mount.dataset.tick;delete mount.dataset.body;delete mount.dataset.sites;
    $('track').replaceChildren();$('bars').replaceChildren();$('levels').replaceChildren();$('meshInfo').textContent='';$('measure').textContent='';
    $('lastTick').textContent='/ —';$('pos').value=0;$('scrub').value=0;$('track').disabled=true;
    for(const id of ['play','prev','next','pos','scrub','export','allSites','exact','series','vortex','compare','address','plane'])$(id).disabled=true;
    for(const id of ['alias','index','coords','magnitude','theta','traceName'])$(id).textContent='—';
    $('dial').getContext('2d').clearRect(0,0,160,160);
    for(const row of $('matrix').querySelectorAll('button')){row.children[1].textContent='—';row.children[2].textContent='—';pressed(row,false)}
    $('compValues').hidden=true;pressed($('compare'),false);graph();
  }
  function run(){
    if(worker){stop();status('Angehalten');$('cover').hidden=true;return}
    const src=$('src').value;if(!src.trim())return;
    if(programBytes(src)>MAX_PROGRAM){fail(Error('Programm größer als 4 MiB.'));return}
    clear();outputs.clear();resultPlan=null;listFiles();
    $('cover').hidden=false;$('coverTxt').textContent='TET rechnet …';$('process').textContent='';$('actual').textContent='';
    const g=++token;
    try{
      const w=worker=new Worker(member('worker.js'),{type:'module'});
      $('run').innerHTML=icon('stop')+'<span>Stopp</span>';$('run').classList.add('abort');status('TET rechnet lokal im Browser …');
      watchdog=setTimeout(()=>{if(w===worker){stop();fail(Error('Abbruch nach 180 Sekunden.'));$('cover').hidden=true}},180000);
      const finish=()=>{clearTimeout(watchdog);if(w!==worker)return false;w.terminate();worker=null;$('run').innerHTML=icon('play')+'<span>Starten</span><kbd>Strg ↵</kbd>';$('run').classList.remove('abort');$('run').disabled=!$('src').value.trim();return true};
      w.onerror=e=>{if(finish()){fail(Error(e.message||'WASM-Worker konnte nicht starten.'));$('cover').hidden=true;tab('log')}};
      w.onmessage=async({data})=>{
        if(!finish()||!alive||token!==g)return;
        $('process').textContent=[...(data.plan?.notes||[]),...(data.plan?.caveats||[]),...(data.log||[]),...(data.errors||[])].join('\n');
        $('actual').textContent=data.plan?.prepared||src;
        resultPlan=data.plan;outputs=new Map(Object.entries(data.files||{}));listFiles();
        if(data.error||data.code!==0){fail(Error(data.error||'TET · Exit '+data.code));$('cover').hidden=true;tab('log');return}
        await traces(outputs,data.plan,g,src);
        if(alive&&token===g){listFiles();status('Fertig · '+tracks.reduce((n,t)=>n+t.values.length,0)+' Frames'+(data.errors?.length?' · Log prüfen':''));}
      };
      w.postMessage({source:src,inputs:Array.from(inputs,([name,data])=>({name,data})),...settings});
    }catch(e){stop();$('cover').hidden=true;fail(e)}
  }
  async function open(files,attach=false){
    if(worker)throw Error('Zuerst den Lauf stoppen.');
    ++token;editor();
    const list=Array.from(files), programs=list.filter(f=>/\.tet$/i.test(f.name));
    if(programs.length>1)throw Error('Bitte nur ein Programm gleichzeitig öffnen.');
    if(programs[0]?.size>MAX_PROGRAM)throw Error('Programm größer als 4 MiB.');
    const next=new Map(inputs), replay=new Map();
    for(const f of list){
      if(/\.tet$/i.test(f.name))continue;
      const trace=/\.tetra$/i.test(f.name);
      if(f.size>(trace&&!attach&&!programs.length?traceCap:cap))throw Error(f.name+' ist zu groß.');
      const bytes=await f.arrayBuffer();if(!alive)return;
      if(trace&&!attach&&!programs.length)replay.set(f.name,bytes);else next.set(f.name,bytes);
    }
    if(next.size>32||Array.from(next.values()).reduce((s,b)=>s+b.byteLength,0)>cap)throw Error('Eingaben größer als 32 MiB.');
    inputs=next;
    if(programs.length){const file=programs[0],raw=await file.arrayBuffer();if(!alive)return;source(new TextDecoder('utf-8',{fatal:true}).decode(raw),file.name);pane('code');tab('edit')}
    if(replay.size){clear();resultPlan=null;outputs=replay;$('process').textContent='';const g=++token;await traces(replay,null,g,null);if(alive&&g===token)status('Wiedergabe · gespeicherte Ticks')}
    if(alive)listFiles();
  }
  function settingsDialog(){
    const box=node('div'),steps=node('input');steps.type='number';steps.min=2;steps.max=3072;steps.value=settings.limit;
    const observe=node('input');observe.type='checkbox';observe.checked=settings.probe;
    const a=node('label','Native Messspur '),b=node('label','Max. Ticks je Körper ');a.append(observe);b.append(steps);
    box.append(a,node('br'),b,node('p','WASM im Browser. Keine Weitergabe der Programme. Native Rohmedien und Spuren können gespeichert werden.'),button('Übernehmen',()=>{settings.probe=observe.checked;settings.limit=clamp(+steps.value||240,2,3072);$('modal').close()}));
    modal('Messung und Ausgabe',box);
  }
  let letters;
  function paintLabels(args){
    if(!letters)return;
    const nav=globalThis.SSSDisplayNavigation,r=$('viewport').getBoundingClientRect();
    letters.hidden=!labels||!r.width||!r.height||!nav;
    if(letters.hidden)return;
    const mul=(v,m)=>v.map((_,i)=>v.reduce((sum,k,j)=>sum+k*m[i+j*4],0));
    for(const k of [...'wxyz']){
      const el=letters.querySelector('[data-gene='+k+']');
      const [x,y,z,w]=[args.model,args.view,args.proj].reduce(mul,[...nav.V0[nav.GENES.indexOf(k)],1]);
      const px=args.rect.left+(1+x/w)*args.rect.width/2-r.left+5,py=args.rect.top+(1-y/w)*args.rect.height/2-r.top-15;
      el.hidden=w<=0||Math.abs(z/w)>1||px<0||py<0||px>r.width-12||py>r.height-12;
      if(!el.hidden)el.style.transform='translate('+px+'px,'+py+'px)';
    }
  }
  function resetReadout(){
    selected=plane=0;$('plane').value='0';
    $('cover').hidden=false;$('coverTxt').textContent='Starten oder eine .tetra-Spur öffnen';
    $('process').textContent=$('actual').textContent='';
  }
  function ownEditor(){
    ++token;editor();
    if(draft&&(draft.text!==$('src').value||draft.name!==sourceName)){
      clear();outputs.clear();resultPlan=null;listFiles();
      resetReadout();source(draft.text,draft.name);status('Eigener Entwurf');
    }
    pane('code');tab('edit');
  }
  function editor(){
    atlas?.hide();
    root.querySelector('.runner').hidden=false;
    root.getElementById('waitCMRL')?.remove();
    setVisual(activeVisual);
    if(current)seek(cursor);
    else {delete mount.dataset.body;delete mount.dataset.tick;delete mount.dataset.sites}
  }
  async function exampleKairos(){
    if(worker){status('Zuerst den Lauf stoppen.');return}
    const g=++token;
    try{
      const text=await (await fetchChecked(member('Kairos.tet'),options)).text();
      if(!alive||g!==token)return;
      editor();clear();outputs.clear();listFiles();resultPlan=null;
      resetReadout();source(text,'Kairos.tet',false);$('example').value='Kairos.tet';tab('edit');pane('code');status('Kairos · bereit');
    }catch(e){if(alive&&g===token){editor();fail(e)}}
  }
  async function inspect({source:text,name,files,index,side,tick,plane:inputPlane}){
    const g=++token;
    editor();clear();resultPlan=null;outputs=files;
    $('example').value='record';source(text,name,false);tab('edit');listFiles();
    $('process').textContent='';$('actual').textContent=text;
    selected=index;plane=inputPlane;$('plane').value=String(plane);
    try{
      await traces(files,null,g,text);
      if(!alive||g!==token)return;
      if(!tracks[side])throw Error('Aufnahme fehlt.');
      chooseTrack(tracks[side],tick);listFiles();status('Wiedergabe · '+name+' · historisch; Start nutzt aktuelle Geburt auf 0');
    }catch(e){if(alive&&g===token)fail(e)}
  }
  async function openAtlas(){
    if(worker){status('Zuerst den Lauf stoppen.');return}
    const g=++token;
    pause();
    const runner=root.querySelector('.runner');
    if(!atlas){
      status('CMRL · Aufnahmen laden …');
      try{
        atlasJob??=Promise.all([mesh('4-4',member),mesh('4-2',member),
          fetchChecked(member('cmrl.json.gz'),options).then(readAtlas)]);
        const [large,small,data]=await atlasJob;
        if(!alive||g!==token)return;
        if(!runner.hidden)status('Bereit');
        atlas=mountAtlas({host:root,mesh:large,small,data,inspect,editor:ownEditor,kairos:exampleKairos,
          show:v=>{showField(v);mount.dataset.body='CMRL';mount.dataset.tick=String(v.tick);mount.dataset.sites=String(v.mesh.sites)},
          save:download});
      }catch(e){atlasJob=null;if(alive&&g===token){editor();fail(e)}return}
    }
    root.getElementById('waitCMRL')?.remove();runner.hidden=true;
    try{atlas.resume()}catch(e){editor();fail(e)}
  }
  function wire(){
    letters=node('div',null,'world-letters');letters.setAttribute('aria-hidden','true');letters.hidden=true;
    for(const k of [...'wxyz']){const el=node('span',k);el.dataset.gene=k;letters.append(el)}$('viewport').append(letters);
    const returnAtlas=button('CMRL',openAtlas,'Zum T₄ mit allen 256 Pfaden');
    returnAtlas.id='returnAtlas';root.querySelector('header .brand').replaceWith(returnAtlas);
    $('engine').textContent='WASM';$('path').title='Die TET-Laufzeit rechnet lokal im Browser';
    fetchChecked(member('VERSION.json'),options).then(r=>r.json()).then(v=>{if(alive){$('engine').textContent='WASM · '+String(v.source).slice(0,7);$('path').title='WASM '+v.version+' · '+v.sha256['tet.wasm']}}).catch(e=>{if(alive)$('path').title='WASM · Versionsdatei: '+e.message});
    $('coverTxt').textContent='Starten oder eine .tetra-Spur öffnen';
    // These desktop-only controls aren’t silently repurposed as different features.
    hide('openAnchors','spin','square','return','scope','impact','follow','auto','close','exitFocus','reveal','pairHUD','pairGap','target');
    $('palette').value='phase';$('plane').replaceChildren(...TET.labels.map((v,i)=>new Option(v,i)));
    const matrix=$('matrix'),head=node('div',null,'hdr');for(const s of ['Ebene','Re','Im'])head.append(node('span',s));matrix.append(head);
    for(const i of [1,2,0,4,5,3]){
      const row=button('',()=>{$('plane').value=i;plane=i;seek(cursor)},TET.labels[i]);row.dataset.plane=i;
      row.append(node('span',['ψ','Mat.','Fluss','^','Mat.','Fluss'][i]),node('span','—'),node('span','—'));
      if(i===4)row.classList.add('split');matrix.append(row);
    }
    $('tap').onclick=()=>{
      modal('Klopfzeichen',node('div'));
      TapScore.show({box:$('modalBody'),onAccept:record=>{
        $('modal').close();source(record.source,record.name);tempo=record.tickMs;
        $('speed').querySelector('[value=original]')?.remove();
        $('speed').append(new Option('Original · '+tempo+' ms','original'));$('speed').value='original';run();
      }});
    };
    $('src').oninput=edited;$('src').onscroll=syncScroll;$('src').onclick=highlight;$('src').onkeyup=highlight;
    $('gutter').onclick=e=>{const n=Number(e.target.dataset.line);if(!n)return;try{if(resultPlan?.source===$('src').value&&$('src').value.split('\n')[n-1].includes('/>F')&&projectionFrames(n))return}catch(e){fail(e);return}if(!current||current.source!==$('src').value)return;const t=tracks.filter(t=>t.slot?.line&&t.slot.line<=n).at(-1);if(t){pause();chooseTrack(t,cursor);const address=$('src').value.split('\n')[n-1].trim().split(/\s/)[0];select(t.mesh.resolve(address))}};
    for(const s of ['°','⊤','⊥','¡','^','¿','/>','\\<']){const b=button(s,()=>insert(s),'Einfügen');b.onmousedown=e=>e.preventDefault();$('tokens').append(b)}
    all('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));all('.mobile button').forEach(b=>b.onclick=()=>pane(b.dataset.pane));
    $('run').onclick=run;$('play').onclick=play;$('prev').onclick=()=>{pause();seek(cursor-1)};$('next').onclick=()=>{pause();seek(cursor+1)};
    $('pos').onchange=()=>{pause();seek($('pos').valueAsNumber)};$('scrub').oninput=()=>{pause();seek(+$('scrub').value)};
    $('repeat').onclick=()=>{loop=!loop;pressed($('repeat'),loop)};$('speed').onchange=()=>{if(timer){pause();play()}};
    $('plane').onchange=()=>{plane=+$('plane').value;seek(cursor)};$('track').onchange=()=>{pause();const t=tracks.find(t=>t.key===$('track').value);if(t)chooseTrack(t,cursor)};
    $('fit').onclick=compassHome;$('fit').title='Siteholon-Compass zurücksetzen';
    $('faces').onclick=()=>{faces=!faces;pressed($('faces'),faces);seek(cursor)};
    $('labels').onclick=()=>{labels=!labels;pressed($('labels'),labels);seek(cursor)};
    const controls=node('div',null,'vortex-controls');controls.hidden=true;
    const modes=node('select');modes.setAttribute('aria-label','Vortex-Modus');
    for(const [label,k] of [['Part.','particles'],['Band','band'],['Orbit','orbits'],['Feld','feld']])modes.append(new Option(label,k));
    const axes=node('select');axes.setAttribute('aria-label','Vortex-Achse');axes.append(...[...'wxyz'].map(k=>new Option(k,k)));axes.disabled=true;
    const grid=node('input');grid.type='range';grid.min='0';grid.max='100';grid.value='100';grid.setAttribute('aria-label','Gitterdeckung');
    let opacity=1;
    modes.onchange=()=>{vxMode=modes.value;axes.disabled=vxMode!=='orbits';seek(cursor)};
    axes.onchange=()=>{axis=axes.value;seek(cursor)};
    grid.oninput=()=>{opacity=Number(grid.value)/100;seek(cursor)};
    const value=()=>opacity;
    readGrid=value;
    controls.append(modes,axes,grid);$('viewport').append(controls);
    $('vortex').onclick=()=>{vortex=!vortex;controls.hidden=!vortex;pressed($('vortex'),vortex);seek(cursor)};
    $('palette').onchange=()=>{mode=$('palette').value;seek(cursor)};
    $('locate').onsubmit=e=>{e.preventDefault();if(!current)return;const i=current.mesh.resolve($('address').value);if(i<0){fail(Error('Unbekannte Gitteradresse.'));return}$('address').blur();select(i)};
    $('allSites').onclick=()=>dataView('sites');$('series').onclick=()=>dataView('series');$('exact').onclick=()=>dataView('exact');
    $('compare').onclick=compareDialog;$('dismiss').onclick=()=>$('modal').close();$('path').onclick=$('settings').onclick=settingsDialog;
    $('help').onclick=()=>modal('TET im Siteholon',node('p','Der Compass dreht denselben Körper, den du hier mit Programm, Spur und Tick steuerst. P schaltet den Phasenstrom um. Drag & Drop nimmt .tet, .tetra und Eingaben an.'));
    let attach=false;$('open').onclick=()=>{attach=false;$('files').click()};$('attach').onclick=()=>{attach=true;$('files').click()};
    $('files').onchange=e=>{open(e.target.files,attach).catch(fail);e.target.value=''};
    $('export').onclick=()=>{if(current)download(leaf(current.key),current.raw)};
    $('save').onclick=()=>download(sourceName,$('src').value,'text/plain;charset=utf-8');
    $('empty').onclick=()=>{source('','neu.tet');$('example').value='user';pane('code');tab('edit');$('src').focus()};
    $('example').replaceChildren(new Option('Eigenes Programm','user'),new Option('Aufnahme','record'),new Option('CMRL · T₄','CMRL'),new Option('Kairos','Kairos.tet'));
    $('example').options[1].disabled=true;
    $('example').onchange=()=>{
      if($('example').value==='Kairos.tet')exampleKairos();
      else if($('example').value==='CMRL'){$('example').value='user';openAtlas()}
      else if(draft)ownEditor();
      else $('empty').click();
    };
    root.addEventListener('keydown',e=>{
      if(e.defaultPrevented||atlas?.visible||$('modal').open)return;
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run();return}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();$('save').click();return}
      if(e.target===$('src')&&e.key==='Tab'&&!e.shiftKey){e.preventDefault();insert('  ');return}
      if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,textarea,select'))return;
      if(e.key.toLowerCase()==='k'&&!e.repeat){e.preventDefault();$('tap').click()}
      if(e.key.toLowerCase()==='p'&&activeVisual&&!e.repeat){e.preventDefault();$('vortex').click()}
    },options);
    root.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()},options);
    root.addEventListener('drop',e=>{if(e.dataTransfer?.files.length){e.preventDefault();open(e.dataTransfer.files).catch(fail)}},options);
    observer=new ResizeObserver(graph);observer.observe($('trace'));
    clear();listFiles();
    if(draft)source(draft.text,draft.name);
    else {
      $('run').disabled=true;root.querySelector('.runner').hidden=true;
      const wait=node('div','T₄ · CMRL 256 …');wait.id='waitCMRL';wait.setAttribute('role','status');
      root.append(wait);openAtlas();
    }
  }
  Promise.all(['runner-shell.html','runner-shell.css','runner-site.css'].map(name=>fetchChecked(member(name),options).then(r=>r.text()))).then(([html,base,css])=>{
    if(!alive)return;
    const style=node('style',base+'\n'+css), runner=node('div',null,'runner');runner.innerHTML=html;root.append(style,runner);wire();
  }).catch(e=>{if(alive)element.append(node('p',e.message))});
  return {
    draw(args){if(atlas?.visible)painter.draw(args,atlas.visual);else if(activeVisual){painter.draw(args,activeVisual);paintLabels(args)}},
    fieldBounds(){if(atlas?.visible)return atlas.fieldBounds();const r=$('viewport')?.getBoundingClientRect();if(r?.width>1&&r.height>20)fitBox=r;return fitBox},
    pointerDown(e){down=e.button===0&&e.isPrimary!==false?{x:e.clientX,y:e.clientY,id:e.pointerId}:null},
    pointerUp(e,canvas){
      if(!down)return;
      const start=down;down=null;if((!atlas?.visible&&!activeVisual)||e.pointerId!==start.id||Math.hypot(e.clientX-start.x,e.clientY-start.y)>4)return;
      const r=canvas.getBoundingClientRect(), i=painter.pick(e.clientX-r.left,e.clientY-r.top);
      if(atlas?.visible)atlas.pick(i,e.clientX-r.left,e.clientY-r.top,painter.dx(i,e.clientX-r.left));
      else if(i>=0)select(i);
    },
    dispose(){alive=false;atlas?.dispose();ctl.abort();clearTimeout(watchdog);worker?.terminate();observer?.disconnect();pause();painter.dispose();for(const u of cleanupURLs)URL.revokeObjectURL(u);cleanupURLs.clear();element.remove()}
  };
}
