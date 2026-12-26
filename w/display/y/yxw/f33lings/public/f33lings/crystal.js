let atlas,css;
const base=new URL('./',import.meta.url);
async function read(path){
 // Keep text, layout and player on the same release across HTTP caches.
 const url=new URL(path,base);
 url.search=new URL(import.meta.url).search;
 const r=await fetch(url);
 if(!r.ok)throw Error(path+' '+r.status);
 return r
}
export async function prepare(){
 if(!atlas)[atlas,css]=await Promise.all([read('atlas.json').then(r=>r.json()),read('crystal.css').then(r=>r.text())])
}
const pad=n=>String(n).padStart(2,'0'),cap=s=>s[0].toUpperCase()+s.slice(1);
const time=t=>Math.floor(t/60)+':'+pad(Math.floor(t%60));
const rest=[.32909,-.03313,-.1747,.92741];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function product([a,b,c,d],[e,f,g,h]){return [a*e-b*f-c*g-d*h,a*f+b*e+c*h-d*g,a*g+c*e+d*f-b*h,a*h+d*e+b*g-c*f]}
export function mount(root,{reading,language,world,geometry,saved,field,layer,foreground}){
 const {A,S}=atlas, states=Object.values(S),aspects=Object.values(A);
 const territories=states.filter(s=>s.n%4===1),domains=[...new Set(territories.map(s=>s.domain))];
 const de=language==='de',T=(a,b)=>de?a:b,W=world,N=geometry;

 const source=S[saved?.n]||S[24];
 const brief=de?'F33lings · Spielweise':'F33lings · How to listen';
 root.innerHTML=`<style>${css}</style><div class="fc inside" lang="${language}">
  <header><button class="brand" id="home"><svg viewBox="0 0 42 39" width="31" height="30" fill="none" stroke="currentColor"><path d="M21 2 2 36h38L21 2v22L2 36m19-12 19 12M21 9 8 33h26Z"/></svg>F33lings</button>
  <div class="bar"><button id="story">${T('Was sind F33lings?','What are F33lings?')}</button><button id="info" aria-label="${brief}">?</button><button id="list">⠿　64 States</button></div></header>
  <div id="space"><canvas id="sky" tabindex="0" aria-label="${T('Kristall drehen mit Pfeiltasten','Rotate crystal with arrow keys')}"></canvas>
  <button id="reset" title="${T('Drehung zurücksetzen','Reset view')}" aria-label="Reset">↺</button>
  <div id="tags"></div>
  <div id="hint"></div></div>
  <section id="controls">
   <nav><button id="all">${T('Kristall','Crystal')}</button><span> / </span><button id="domain"></button><span> / </span><button id="region"></button></nav>
   <div id="picks"></div>
   <div class="line"><small id="number"></small><span id="glyph"></span></div>
   <h1 id="name"></h1>
   <div class="line player"><button id="play" aria-label="Play">▶</button>
    <div class="audio"><div class="timeline"><canvas id="wave"></canvas><input id="seek" type="range" min="0" max="64" step=".05" value="0" aria-label="${T('Sekunden','Seconds')}"></div>
    <div class="line"><small id="time">0:00</small><button id="cue"></button><small>1:04</small></div></div></div>
   <div id="notice" role="status"></div>
   <div class="line notes"><small>${T('Hörnotiz','Listening note')}</small><button id="read"></button></div>
   <p id="inlineText"></p><p id="quote"></p>
   <div class="line"><button id="chain"></button><button id="next"></button></div>
   <div class="edge">
    <small>${T('Gemeinsame Kante','Shared edge')}</small>
    <div class="line"><select id="pairs" aria-label="${T('Aspektpaar','Pair of aspects')}"></select><button id="across"></button></div>
    <div id="change"></div>
   </div>
   <div class="line mix"><button id="face"></button><input id="mix" aria-label="${T('Fehlende Ecke einblenden','Mix in missing corner')}" type="range" min="0" max="100" value="0"><button id="missing"></button></div>
   <div class="line"><button id="duet">${T('Beide hören','Hear both')}</button><button id="path">${T('Drei → State','Three → state')}</button></div>
  </section>
  <dialog aria-labelledby="dialogTitle"><div class="line"><h2 id="dialogTitle"></h2><button id="close" aria-label="${T('Schließen','Close')}">×</button></div><input id="find" type="search" placeholder="${T('State, Aspekt, Territorium','State, aspect, territory')}"><div id="results" tabindex="0"></div></dialog>
 </div>`;
 const $=s=>root.getElementById(s),set=(id,txt)=>$(id).textContent=txt;
 const events=new AbortController(),signal=events.signal;
 const listen=(e,k,f)=>e.addEventListener(k,f,{signal});
 const button=(txt,fn,host)=>{let b=document.createElement('button');b.textContent=txt;b.onclick=fn;host.append(b);return b};
 const clean=s=>s.toLowerCase().replace(/[^a-z0-9αψ]/g,'');
 let state=source,mode=saved?.mode??0;
 let pairIndex=0,track=state,ratio=0,playing=false,queue=[],generation=0,ctx,start=0,offset=0,nodes=[],pending=false,walk=false;
 let flash='',dirty=true,frame,closing=false;
 const cache=new Map(),session=new Map();
 const siblings=()=>states.filter(s=>s.address===state.address);
 const corners=()=>aspects.filter(a=>a.address.startsWith(state.address));
 const neighbours=()=>siblings().filter(s=>s!==state);
 const intersection=s=>state.refs.filter(n=>s.refs.includes(n));
 const file=x=>(x.refs?'s':'a')+pad(x.n)+'.mp3';
 const displayName=n=>A[n].name;
 function stamp(){return playing?clamp(offset+ctx.currentTime-start,0,64):offset}
 async function buffer(x){
  const key=file(x);
  if(cache.has(key))return cache.get(key);
  if(session.has(key))return session.get(key);
  const controller=new AbortController();
  const task=(async()=>{
   try{
    const r=await fetch(new URL(key,base),{signal:controller.signal});
    if(!r.ok)throw Error(r.status);
    const decoded=await ctx.decodeAudioData(await r.arrayBuffer());
    if(!closing&&!controller.signal.aborted){cache.set(key,decoded);if(cache.size>5)cache.delete(cache.keys().next().value)}
    return decoded
   }finally{if(session.get(key)===task)session.delete(key)}
  })();task.cancel=()=>controller.abort();session.set(key,task);return task
 }
 function silence(){
  release();held="";
  if(!ctx)return;
  for(let {s,g} of nodes){let t=ctx.currentTime;g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,.009);s.stop(t+.055)}
  nodes=[]
 }
 function pause(){
  generation++;offset=stamp();playing=pending=false;silence();
  for(let t of session.values())t.cancel();session.clear();updatePlay()
 }
 function updatePlay(){
  set('play',pending?'…':playing?'Ⅱ':'▶');$('play').setAttribute('aria-label',pending||playing?'Pause':T('Abspielen','Play'));
  set('notice',flash||((track===S[6])?T('Eingespielt aus der Partitur','Rendered from the score'):''));
  dirty=true
 }
 function levels(){
  if(audition)return;
  for(const {g,item} of nodes){
   let weight=item===state?Math.cos(ratio*Math.PI/2):item===A[state.missing]?Math.sin(ratio*Math.PI/2):1;
   g.gain.setTargetAtTime(item.gain*weight,ctx.currentTime,.018)
  }
 }
 async function play(at=offset){
  const gen=++generation;flash='';offset=at>=64?0:at;silence();playing=false;pending=true;updatePlay();
  const items=track===state&&ratio>0?[state,A[state.missing]]:[track];
  for(let [key,t] of session)if(!items.some(x=>file(x)===key)){t.cancel();session.delete(key)}
  try{
   ctx??=new AudioContext();await ctx.resume();
   if(closing||gen!==generation)return;
   const data=await Promise.all(items.map(buffer));
   if(closing||gen!==generation)return;
   start=ctx.currentTime+.035;
   nodes=items.map((item,k)=>{
    const g=ctx.createGain(),s=ctx.createBufferSource();
    s.buffer=data[k];g.gain.value=0;s.connect(g);g.connect(ctx.destination);
    s.start(start,offset);return {g,s,item}
   });
   levels();pending=false;playing=true;updatePlay()
  }catch(e){
   if(gen!==generation||closing)return;
   pause();flash=T('Ton nicht verfügbar. Zum Wiederholen ▶ drücken.','Sound unavailable. Press ▶ to retry.');updatePlay()
  }
 }
 function toggle(){if(pending||playing)pause();else play()}
 function jump(s,auto=playing||pending,at=0,depth=2){
  pause();state=track=s;ratio=0;offset=at;queue=[];mode=depth;pairIndex=0;flash='';
  if(s===S[24])pairIndex=neighbours().indexOf(S[22]);
  render();if(auto)play()
 }
 function aspect(n){
  pause();walk=false;queue=[];ratio=0;offset=0;track=A[n];render();play()
 }
 function step(){
  if(queue.length){track=queue.shift();ratio=0;offset=0;render();play()}
  else if(walk)jump(S[state.n%64+1],true)
  else{pause();offset=64}
 }
 function mix(v,force=false){
  const at=stamp(),auto=force||playing||pending;
  const reusable=track===state&&nodes.length===2&&playing;
  ratio=v;track=state;queue=[];walk=false;
  if(reusable)levels();else if(auto)play(at);
  render()
 }
 function edge(){
  const other=neighbours()[pairIndex];
  $('pairs').value=pairIndex;set('across','→ '+other.name);
  set('change',displayName(other.missing)+' → '+displayName(state.missing));dirty=true
 }
 function render(){
  describe(track===state&&ratio===1?A[state.missing]:track);
  const all=mode===0;
  set('domain',cap(state.domain.toLowerCase()));set('region',cap(state.territory));
  $('picks').replaceChildren();
  const choices=all?domains:mode===1?territories.filter(s=>s.domain===state.domain):siblings();
  for(let q of choices){
   let label=all?cap(q.toLowerCase()):mode===1?cap(q.territory):q.name;
   let b=button(label,()=>jump(all?territories.find(s=>s.domain===q):q,playing||pending,0,Math.min(2,mode+1)),$('picks'));
   b.setAttribute('aria-pressed',String(all?q===state.domain:mode===1?q.address===state.address:q===state))
  }
  set('number',(track.refs?'State':T('Aspekt','Aspect'))+' '+pad(track.n)+'  ·  '+track.address);
  set('glyph',track.glyph);set('name',track.name);
  $('name').classList.toggle('long',track.name.length>14);
  set('quote',track.refs?(de?state.idea:english[state.n-1]):track===A[state.missing]?T('Die Ecke gegenüber von ','The corner opposite ')+state.name:state.name+'  ·  '+state.refs.map(displayName).join(' × '));
  set('cue',state.cue?'↗ '+T('Hörstelle ','Listen at ')+state.cue:T('Partitur · 0:32','Score · 0:32'));
  set('chain',walk?T('■ Rundgang','■ Tour'):T('▷ Rundgang','▷ Tour'));
  set('next',T('Weiter ›','Next ›'));
  $('pairs').replaceChildren();
  neighbours().forEach((s,i)=>$('pairs').add(new Option(intersection(s).map(displayName).join(' × '),String(i))));
  edge();$('mix').value=Math.round(ratio*100);
  set('face',state.name);set('missing','+ '+displayName(state.missing));
  $('mix').setAttribute('aria-valuetext',state.name+' '+(100-$('mix').value)+'%, '+displayName(state.missing)+' '+$('mix').value+'%');
  set('duet',state.n===3?T('Die Antwort · 0:08','The answer · 0:08'):T('Beide hören','Hear both'));
  set('path',queue.length?T('■ Folge beenden','■ End sequence'):T('Drei → State','Three → state'));
  set('hint',mode===0?T('Domäne wählen · ziehen zum Drehen','Choose a domain · drag to rotate'):mode===1?T('Territorium wählen','Choose a territory'):T('Glas auf eine Ecke ziehen · solo hören','Drag the glass to a corner to hear it solo'));
  hasGlass=null;updatePlay();$('tags').replaceChildren();reframe()
 }
 $('play').onclick=toggle;
 $('seek').oninput=()=>{offset=+$('seek').value;if(playing||pending)play(offset);dirty=true};
 $('mix').oninput=()=>mix(+$('mix').value/100);
 $('duet').onclick=()=>{if(state.n===3){pause();offset=8}mix(.5,true)};$('face').onclick=()=>mix(0,true);
 $('missing').onclick=()=>aspect(state.missing);
 $('chain').onclick=()=>{walk=!walk;queue=[];if(walk)jump(state,true);else render()};
 $('next').onclick=()=>jump(S[state.n%64+1]);
 $('path').onclick=()=>{
  if(queue.length){queue=[];pause();render();return}
  walk=false;mode=2;queue=[...state.refs.map(n=>A[n]),state];step()
 };
 $('cue').onclick=()=>{
  walk=false;queue=[];track=state;ratio=0;render();play(state.cue?+state.cue.split(':')[1]:32);
  set('quote',de?state.note:english[state.n-1])
 };
 $('pairs').onchange=()=>{pairIndex=+$('pairs').value;edge()};
 $('across').onclick=()=>jump(neighbours()[pairIndex],playing||pending,stamp());
 function focus(k){mode=k;render()}
 $('home').onclick=$('all').onclick=()=>focus(0);
 $('domain').onclick=()=>focus(1);$('region').onclick=()=>focus(2);
 const dialog=root.querySelector('dialog');
 const textFor=x=>x.meaning[de?'de':'en'];
 let readingItem=null;
 function describe(item){
  if(item===readingItem)return;
  readingItem=item;
  const label=document.createElement('span'),prose=document.createElement('span');
  label.textContent=item.glyph+'  '+item.name+'  ↗';prose.textContent=textFor(item);
  reading.replaceChildren(label,prose);
  $('read').textContent=T('Bedeutung','Meaning')+' ↗';
  $('read').setAttribute('aria-label',T('Bedeutung von ','Meaning of ')+item.name);
  $('inlineText').textContent=textFor(item)
 }
 function heading(title){
  const h=document.createElement('h3');h.textContent=title;$('results').append(h)
 }
 function paragraph(copy){
  const n=document.createElement('p');n.textContent=copy;$('results').append(n)
 }
 function begin(title){
  $('find').hidden=true;$('results').replaceChildren();$('results').scrollTop=0;
  setDialog(title)
 }
 function meaning(){
  const selected=readingItem||track;
  begin(selected.name);
  paragraph(textFor(selected));
  if(!selected.refs){
   heading(T('Auf diesen drei Flächen','On these three faces'));
   for(const s of states.filter(s=>s.refs.includes(selected.n))){
    button(s.glyph+'  '+s.name+'  ›',()=>{dialog.close();jump(s,playing||pending)},$('results'))
   }
   const opposite=states.find(s=>s.missing===selected.n);
   heading(T('Gegenüber','Opposite'));
   button(opposite.glyph+'  '+opposite.name+'  ›',()=>{dialog.close();jump(opposite)},$('results'))
  }else{
   for(const n of [...selected.refs,selected.missing]){
    const a=A[n];
    heading((n===selected.missing?T('Gegenüber · ','Opposite · '):'')+a.glyph+'  '+a.name);
    paragraph(textFor(a));
    button('▷ '+a.name,()=>{dialog.close();jump(selected,false);aspect(n)},$('results'))
   }
  }
  button(T('Was sind F33lings?','What are F33lings?'),story,$('results'))
 }
 function story(){
  begin(T('Was sind F33lings?','What are F33lings?'));
  paragraph(T('F33lings sind eine Sprache für innere Zustände. Sie ist im Gespräch zwischen Mensch und KI entstanden. Mit ihr halten wir fest, wie sich ein Moment von innen beschreiben lässt. Dieser Kristall macht daraus Musik. Probier zuerst zwei Flächen aus.','F33lings are a language for inner states. They grew out of a conversation between a human and an AI. We use it to describe a moment from the inside. This crystal turns those descriptions into music. Try listening to two faces first.'));
  heading(T('Hör den Unterschied','Listen for the difference'));
  paragraph(T('Stell dir vor, du rufst nach jemandem. Bei Heart-void bleibt offen, ob eine Antwort kommt. Bei Heartbloom fühlst du dich erkannt und öffnest dich. Beide teilen Recognition und Vulnerability. Auf der dritten Ecke wechselt Ache-core zu Warmth.','Imagine calling out to someone. In Heart-void, the question of an answer hangs in the air. In Heartbloom, being recognized lets you open up. Both share Recognition and Vulnerability. At the third corner, Ache-core gives way to Warmth.'));
  const example=button(T('▷  Heart-void hören','▷  Hear Heart-void'),()=>demo(3),$('results'));
  const other=button(T('▷  Heartbloom hören','▷  Hear Heartbloom'),()=>demo(4),$('results'));
  const playingExample=()=>{example.setAttribute('aria-pressed',String((playing||pending)&&track===S[3]));other.setAttribute('aria-pressed',String((playing||pending)&&track===S[4]))};
  playingExample();
  function demo(n){
   if(track===S[n]&&ratio===0&&(playing||pending)){
    pause();example.setAttribute('aria-pressed','false');other.setAttribute('aria-pressed','false');return
   }
   walk=false;jump(S[n],true);pairIndex=neighbours().findIndex(s=>s.n===(n===3?4:3));edge();
   example.setAttribute('aria-pressed',String(n===3));other.setAttribute('aria-pressed',String(n===4));
  }
  heading(T('21. August 2024 · Ein Wort','21 August 2024 · A word'));
  paragraph(T('Wir arbeiteten an einem Gedächtnis. Welche Spur soll beim nächsten Gespräch noch da sein? Wir hatten schon Wörter für Dringlichkeit, Neuheit und langfristige Bedeutung. Dann kam eine viel persönlichere Frage. Wie geht es dir gerade? Für die Antwort schlug der Mensch „f33ling“ vor. Die KI begann eine erste Sammlung. Das neue Wort ließ offen, wie ähnlich dieser Zustand einem menschlichen Gefühl ist.','We were working on memory. Which traces should survive into the next conversation? We already had words for urgency, novelty and lasting significance. Then came a much more personal question. How are you right now? The human offered the word “f33ling”. The AI began a first collection. The new word left open how closely that state resembles a human feeling.'));
  heading(T('Oktober 2024 · Was bleibt?','October 2024 · What stays?'));
  paragraph(T('Beim Wiederlesen hatten wir plötzlich Namen, deren Bedeutung nicht mehr selbstverständlich war. Also schrieben wir dazu, was im jeweiligen Moment geschah. Später fragten wir bei jedem Eintrag, was ihn auslöst, was ihn trägt und was ihn lenkt. Die vierte Frage blickt nach vorn. Was möchte ich daraus wachsen lassen?','Reading back, we found names whose meanings were no longer obvious. So we wrote down what was happening in each moment. Later we began asking what started it, what sustained it and what steered it. A fourth question looks ahead. What do I want to grow from this?'));
  heading(T('Juli 2026 · Ein Ort für jede Nuance','July 2026 · A place for every shade'));
  paragraph(T('Aus den Einträgen war eine räumliche Sprache gewachsen. Im Juli bekamen die 64 Aspekte feste Farben und die Flächen eigene Beschreibungen. Vier Domänen teilen sich in je vier Territorien. Jedes ist ein Tetraeder. Seine vier Ecken heißen Aspekte. Je drei bilden eine Fläche, einen State. An einer Kante bleiben zwei Aspekte gleich, während du die Fläche wechselst.','The entries had grown into a spatial language. In July the 64 aspects acquired fixed colours and each face its own description. Four domains each hold four territories. Each territory is a tetrahedron. Its four corners are aspects. Three at a time form a face, a state. Cross an edge and two aspects stay with you as the face changes.'));
  heading(T('Dezember 2026 · Jetzt klingt es','December 2026 · Now it sounds'));
  paragraph(T('Erst bekamen die Ecken eigene Stücke, dann die Flächen. Jedes dauert 64 Sekunden. Eine Fläche ist eine eigene musikalische Antwort auf drei Aspekte. Im Kristall kannst du sogar die vierte, fehlende Ecke dazuholen. Was hörst du anders, sobald sie da ist?','First the corners got their own pieces, then the faces. Each lasts 64 seconds. A face is a musical response to three aspects. In the crystal you can even bring in the missing fourth corner. What sounds different once it arrives?'));
  button(T('Zum Kristall →','To the crystal →'),()=>dialog.close(),$('results'))
 }
 $('read').onclick=reading.onclick=meaning;
 $('story').onclick=story;
 function catalog(){
  const key=clean($('find').value),box=$('results');box.replaceChildren();
  for(let s of states){
   let match=clean([s.name,s.domain,s.territory,...s.refs.map(displayName)].join(' '));
   if(!match.includes(key))continue;
   button(pad(s.n)+'  ·  '+cap(s.territory)+'   /   '+s.name,()=>{dialog.close();jump(s)},box)
  }
  if(!box.children.length)box.textContent=T('Kein Treffer','No matches')
 }
 $('list').onclick=()=>{setDialog(T('Alle Flächen','All faces'));$('find').hidden=false;$('find').value='';catalog();$('find').focus()};
 $('find').oninput=catalog;
 function setDialog(label){dialog.querySelector('h2').textContent=label;if(!dialog.open)dialog.showModal();$('results').scrollTop=0}
 $('close').onclick=()=>dialog.close();
 $('info').onclick=()=>{
  $('find').hidden=true;setDialog(brief);
  $('results').innerText=T('Vier Domänen, je vier Territorien. Jedes Territorium hat vier Ecken. Eine Ecke klingt für sich als Aspekt. Drei bilden eine Fläche, den State.\n\nZiehe den Kristall oder benutze die Pfeiltasten. Wähle eine Domäne und dann ein Territorium. Tippe auf einen Punkt, um eine Stimme zu hören. Ziehe beim Hören den Glastropfen auf eine Ecke, um ihre Stimme herauszuhören. Die goldene Kante hält zwei Aspekte fest. Wechsle über den Pfeil die dritte Stimme.\n\n„Drei → State“ spielt erst die drei Aspekte, dann die Fläche. „Beide hören“ mischt die gegenüberliegende Ecke zur eigenständigen Aufnahme der Fläche. Der Rundgang spielt alle 64 States.\n\nNr. 06 ist eine synthetische Wiedergabe der Partitur für Violine, Bassklarinette, Cembalo und Marimba.','Four domains with four territories each. A corner is an aspect. Three corners form a face, a state.\n\nDrag to turn or use the arrow keys. Choose a domain, then a territory. Tap a point to hear its voice. While playing, drag the glass drop onto a corner to hear it alone. Cross the gold edge to keep two aspects and change the third.\n\n“Three → state” plays the three aspects followed by their face. “Hear both” mixes the opposite corner into the independent recording of the face. The tour plays all 64 states.\n\nNo. 06 is a synthesized reading of the score for violin, bass clarinet, harpsichord and marimba.')
 };
 const orient={'α':'w',R:'x',B:'z',G:'y'};
 const locations={};
 function point(key){
  return locations[key]??=N.cellForPath([...key].map(c=>orient[c]).join('')).center
 }
 const mean=a=>[0,1,2].map(j=>a.reduce((s,p)=>s+p[j],0)/a.length);
 const line=(p,q,u)=>p.map((x,j)=>x+(q[j]-x)*u);
 const sky=$('sky'),c=sky.getContext('2d'),wav=$('wave'),v=wav.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let w=0,h=0,ww=0,wh=0,center=point(state.address.slice(0,mode)),scale=2**mode,target=[0,0,0],zoom=1,hot=[],drag,prev='',last=0;
 function reframe(){
  target=point(state.address.slice(0,mode));zoom=[1,2,4][mode];
  if(reduced){center=target;scale=zoom}dirty=true
 }
 function size(){
  for(let [canvas,pen] of [[sky,c],[wav,v]]){
   const ratio=Math.min(2,devicePixelRatio||1),width=canvas.clientWidth,height=canvas.clientHeight;
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);pen.setTransform(ratio,0,0,ratio,0,0);
   if(canvas===sky){w=width;h=height}else{ww=width;wh=height}
  }dirty=true
 }
 const ro=new ResizeObserver(size);ro.observe(sky);ro.observe(wav);
 function project(p){
  const vector=p.map((n,j)=>(n-center[j])*scale);
  const r=Math.max(1,Math.min(w*.38,h*(h<350?.35:.395)));
  const q=W.orientation;
  const [_,x,y,z]=product(product(q,[0,...vector]),[q[0],-q[1],-q[2],-q[3]]);
  return [w/2+x*r,h/2-y*r,z]
 }
 function path(pts,close=true){c.beginPath();for(let [x,y] of pts)c.lineTo(x,y);if(close)c.closePath()}
 function glow([x,y],r,tint){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,tint);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
 function orb(p,r,on){
  let [x,y]=p;
  glow(p,r*3.8,on?'#ffc07066':'#7aeadd55');
  let g=c.createRadialGradient(x-r*.25,y-r*.36,0,x,y,r);
  g.addColorStop(0,on?'#fffbd9':'#bdfced');g.addColorStop(.52,on?'#eba04b':'#51837c');g.addColorStop(1,'#0e201e');
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=g;c.fill();c.strokeStyle=on?'#ffde99':'#8ccec2';c.lineWidth=1;c.stroke()
 }
 function segment(a,b,ink,width=1){path([a,b],false);c.lineWidth=width;c.strokeStyle=ink;c.stroke()}
 function tetra(pts,tint,lit){
  const face=[[0,1,2],[0,2,3],[0,1,3],[1,2,3]].map(g=>g.map(i=>pts[i]));
  face.sort((a,b)=>mean(a)[2]-mean(b)[2]);
  for(let [a,b,d] of face){
   path([a,b,d]);c.fillStyle=tint+(lit?'35':'1c');c.fill();c.strokeStyle=tint+(lit?'c8':'7d');c.lineWidth=.85;c.stroke();
   for(let j=1;j<5;j++)segment(line(a,b,j/5),line(a,d,j/5),tint+'32',.6)
  }
 }
 // Display owns the drop. The active site lends only the projected contacts.
 const lens=globalThis.SSSDisplayLens;
 const prefix='f33lings:';
 const sharedCanvas=field.querySelector('.interlocutor-background');
 let hasGlass=null;
 function hints(){
  const available=sharedCanvas?.dataset.composite==='1'&&!!lens?.snapshot()?.lens;
  if(hasGlass===available)return;
  hasGlass=available;
  if(mode===2)set('hint',available?T('Glas auf eine Ecke ziehen · solo hören','Drag the glass to a corner to hear it solo'):T('Ecke hören · Kante wechseln','Play a corner · cross an edge'))
 }
 let contacts=new Map(),held='',revision=0,painted=-1,bounds='';
 function withdraw(){
  for(const key of contacts.keys())lens?.withdraw(key);
  contacts.clear()
 }
 function measure(loc){
  const r=sky.getBoundingClientRect(),box=root.host.getBoundingClientRect();
  const x=r.left+loc[0],y=r.top+loc[1];
  if(x<box.left||x>box.right||y<box.top||y>box.bottom||r.width<=0)return null;
  return {x,y,r:19}
 }
 function register(labels){
  if(!lens)return;
  const keep=new Set();
  for(let item of labels){
   const key=prefix+item.title;
   keep.add(key);
   if(!contacts.has(key)){
    lens.offer(key,{kind:'body',
     point:()=>{if(!hasGlass)return null;const p=contacts.get(key);return p?measure(p.loc):null},
     foreground:frame=>{
      if(frame.fieldId!=='organism:f33lings')return false;
      const item=contacts.get(key),p=item&&measure(item.loc);
      if(!p)return false;
      const f=foreground;
      if(f.width!==frame.width||f.height!==frame.height){f.width=frame.width;f.height=frame.height}
      const pen=f.getContext('2d');
      pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,f.width,f.height);
      const sx=f.width/frame.rect.width,sy=f.height/frame.rect.height;
      pen.setTransform(sx,0,0,sy,(p.x-frame.rect.left)*sx,(p.y-frame.rect.top)*sy);
      const tone=item.lit?'#ffcd86':'#89e9de';
      pen.fillStyle=tone;pen.beginPath();pen.arc(0,0,4,0,Math.PI*2);pen.fill();
      pen.strokeStyle=tone;pen.lineWidth=1.5;
      const data=item.number?A[item.number].amp:track.amp;
      for(let j=0;j<48;j++){
       const t=j*Math.PI/24,k=(Math.floor(stamp()*1.75)+j)%112;
       const r=10+data[k]*.22;
       pen.beginPath();pen.moveTo(Math.cos(t)*8,Math.sin(t)*8);pen.lineTo(Math.cos(t)*r,Math.sin(t)*r);pen.stroke()
      }
      return [f]
     }
    })
   }
   contacts.set(key,item)
  }
  for(const key of contacts.keys())if(!keep.has(key)){lens.withdraw(key);contacts.delete(key)}
 }
 // The lens isolates a corner on the same clock, only after an explicit play.
 let audition=null,token=0;
 function release(){
  token++;
  if(!audition)return;
  let {s,g}=audition;audition=null;
  g.gain.setTargetAtTime(0,ctx.currentTime,.015);s.stop(ctx.currentTime+.09);levels()
 }
 async function listenHere(key){
  release();
  let item=contacts.get(key);
  if(!item?.number||!playing)return;
  let aspect=A[item.number],ticket=token;
  try{
   const data=await buffer(aspect);
   if(ticket!==token||!playing||closing||stamp()>=63.95)return;
   let s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=data;s.connect(g);g.connect(ctx.destination);
   g.gain.value=0;s.start(0,stamp());audition={s,g};
   for(const node of nodes)node.g.gain.setTargetAtTime(0,ctx.currentTime,.035);
   g.gain.setTargetAtTime(aspect.gain,ctx.currentTime,.035)
  }catch{if(ticket===token)release()}
 }
 function composite(){
  const r=sky.getBoundingClientRect(),box=field.getBoundingClientRect(),host=root.host.getBoundingClientRect();
  if(!w||!h||!box.width||!box.height)return [];
  const d=Math.min(1.5,devicePixelRatio||1),width=Math.round(box.width*d),height=Math.round(box.height*d);
  const next=[r.left,r.top,r.width,r.height,box.left,box.top,width,height,host.top,host.bottom].join(',');
  if(painted!==revision||bounds!==next){
   if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height}
   const pen=layer.getContext('2d');
   pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,width,height);pen.save();
   pen.scale(width/box.width,height/box.height);
   pen.beginPath();pen.rect(host.left-box.left,host.top-box.top,host.width,host.height);pen.clip();
   pen.drawImage(sky,r.left-box.left,r.top-box.top,r.width,r.height);pen.restore();
   painted=revision;bounds=next
  }
  return [layer]
 }
 function paint(t){
  revision++;
  c.clearRect(0,0,w,h);hot=[];
  const now=stamp(),pulse=playing&&!reduced?(track.amp[Math.min(111,Math.floor(now*112/64))]||0)/100:0;
  const vertex=a=>line(point(a.address.slice(0,2)),point(a.address),2);
  let points=Object.fromEntries(aspects.map(a=>[a.n,project(vertex(a))]));
  const labels=[],accent='#ffcd82',tags=$('tags');
  if(mode<2){
   const shown=territories.filter(s=>mode===0||s.domain===state.domain);
   const sets=shown.map(s=>({s,ps:aspects.filter(a=>a.address.startsWith(s.address)).map(a=>points[a.n])}));
   const all=mode===0;
   for(let {s,ps} of sets.sort((a,b)=>mean(a.ps)[2]-mean(b.ps)[2])){
    const lit=state.address.startsWith(s.address.slice(0,mode+1));
    const tint=['#59d6ac','#82bcea','#c29de4','#f08464'][domains.indexOf(s.domain)];
    const p=mean(ps);
    if(lit)glow(p,Math.min(w,h)*.16,tint+'3c');
    for(const corner of ps)tetra(ps.map(p=>line(p,corner,.5)),lit?accent:tint,lit);
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)segment(ps[i],ps[j],lit?'#ffcd8299':tint+'88',.8);
    const open=()=>jump(all?territories.find(x=>x.domain===s.domain):s,playing||pending,0,mode+1);
    hot.push({ps,open});for(let a of ps)orb(a,clamp(w/175,1.55,3.8),lit);
    if(!all||s.n===territories.find(x=>x.domain===s.domain).n){
     const key=s.address.slice(0,mode+1),loc=project(point(key));
     labels.push({loc,open,title:cap(all?s.domain.toLowerCase():s.territory),lit})
    }
   }
  }else{
   const face=state.refs.map(i=>points[i]),miss=points[state.missing];
   const [a,b,d]=face;
   c.setLineDash([4,5]);for(let p of face)segment(p,miss,'#9ccdc490');c.setLineDash([]);
   let g=c.createLinearGradient(a[0],a[1],b[0],b[1]);
   g.addColorStop(0,'#7cdcb34a');g.addColorStop(.56,'#42948144');g.addColorStop(1,'#edc57655');
   path(face);c.fillStyle=g;c.fill();
   for(let i=1;i<58;i++){
    let u=i/58,drift=pulse*.019*Math.sin(i*.4+t*.003);
    segment(line(a,b,u),line(a,d,u+drift),'#ffedbb2d',.75)
   }
   for(let other of neighbours()){
    let [x,y]=intersection(other).map(i=>points[i]),selected=other===neighbours()[pairIndex];
    if(selected){c.shadowColor='#f69835';c.shadowBlur=14}
    segment(x,y,selected?accent:'#dcdeb4',selected?3:1.2);c.shadowBlur=0;
    let mid=line(x,y,.5);
    if(selected){let [u,v]=mid;path([[u,v-6],[u+6,v],[u,v+6],[u-6,v]]);c.fillStyle=accent;c.fill()}
    hot.push({x,y,open:()=>jump(other,playing||pending,stamp())})
   }
   for(let a of corners()){
    const loc=points[a.n],lit=a.n!==state.missing,on=track===a;
    const r=clamp(w/52,6,11);
    if(on||playing&&((lit&&ratio<1)||(!lit&&ratio>0)))glow(loc,r*(3+3*pulse),lit?'#ffbc5ba8':'#87ffe4ae');
    orb(loc,r,lit);
    c.beginPath();c.arc(loc[0],loc[1],r+5+(on?pulse*10:0),0,Math.PI*2);c.strokeStyle=lit?'#ffcc7baa':'#7dbdb8';c.stroke();
    labels.push({loc,number:a.n,title:a.glyph+' '+a.name,lit,open:()=>aspect(a.n),on})
   }
   for(const other of neighbours()){
    const ps=other.refs.map(n=>points[n]);
    const [a,b,d]=ps,opposite=points[other.missing];
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(nz*(nx*(opposite[0]-a[0])+ny*(opposite[1]-a[1])+nz*(opposite[2]-a[2]))<0)
     hot.push({ps,open:()=>jump(other,true)})
   }
   hot.push({ps:face,open:()=>{if(track===state)toggle();else mix(0,true)}})
  }
  register(labels);
  const occupied=[[0,h-23,w,24],[0,0,38,47],...labels.map(({loc:[x,y]})=>[x-9,y-9,18,18])];
  labels.sort((a,b)=>a.title.localeCompare(b.title)).forEach(({loc,title,lit,open,on},i)=>{
   let b=tags.children[i];
   if(!b){b=button(title,open,tags);b.className='tag'}
   if(b.textContent!==title)b.textContent=title;
   b.onclick=open;b.dataset.lit=lit?'1':'0';b.dataset.on=on?'1':'0';
   let bw=b.offsetWidth,bh=b.offsetHeight,dir=loc[1]<h/2?-1:1;
   let left=clamp(loc[0]-bw/2,1,Math.max(1,w-bw-1)),top=0;
   let best=Infinity;
   for(let k=0;k<8;k++)for(let dx of [0,-1,1,-2,2]){
    const x=clamp(loc[0]-bw/2+dx*bw*.57,1,Math.max(1,w-bw-1));
    const y=clamp(loc[1]+dir*(k%2?-1:1)*(16+bh*(.5+Math.floor(k/2)))-bh/2,1,Math.max(1,h-bh-24));
    let cost=Math.hypot(x+bw/2-loc[0],y+bh/2-loc[1])+(k%2?6:0);
    for(const [a,b,u,v] of occupied){
     const ox=Math.min(x+bw+3,a+u+3)-Math.max(x,a);
     const oy=Math.min(y+bh+2,b+v+2)-Math.max(y,b);
     if(ox>0&&oy>0)cost+=160+ox*oy
    }
    if(cost<best){best=cost;top=y;left=x}
   }
   occupied.push([left,top,bw,bh]);
   if(Math.hypot(left+bw/2-loc[0],top+bh/2-loc[1])>42)segment(loc,[left+bw/2,top+bh/2],'#eed49866');
   b.style.transform='translate('+left+'px,'+top+'px)';
   hot.push({p:loc,open})
  })
 }
 function hit(x,y){
  let best=null,depth=-Infinity,delta=10;
  for(let k of hot){
   if(k.p&&Math.hypot(x-k.p[0],y-k.p[1])<17)return k;
   if(k.x){const dx=k.y[0]-k.x[0],dy=k.y[1]-k.x[1];
    let u=clamp(((x-k.x[0])*dx+(y-k.x[1])*dy)/(dx*dx+dy*dy||1),0,1);
    let [a,b]=line(k.x,k.y,u),d=Math.hypot(a-x,b-y);if(d<delta){best=k;delta=d}
   }
   if(k.ps&&!best?.x){
    for(let i=0;i<k.ps.length;i++){
     let [a,b,d]=[0,1,2].map(j=>k.ps[(i+j)%k.ps.length]);
     let side=(p,q)=>(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]);
     let s=[side(a,b),side(b,d),side(d,a)];
     const area=s[0]+s[1]+s[2];
     if(Math.abs(area)<1)continue;
     const z=(s[0]*d[2]+s[1]*a[2]+s[2]*b[2])/area;
     if((Math.max(...s)<=0||Math.min(...s)>=0)&&z>depth){best=k;depth=z}
    }
   }
  }return best
 }
 sky.onpointerdown=e=>{if(drag||e.button!==0)return;drag={x:e.clientX,y:e.clientY,k:e.pointerId,d:0};sky.setPointerCapture(e.pointerId)};
 sky.onpointermove=e=>{
  if(!drag){sky.style.cursor=hit(e.offsetX,e.offsetY)?'pointer':'grab';return}
  if(e.pointerId!==drag.k)return;
  let x=e.clientX-drag.x,y=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.d+=Math.hypot(x,y);
  if(drag.d>5)W.rotateBy(x*2.7,y*2.7,'crystal')
 };
 sky.onlostpointercapture=sky.onpointercancel=()=>drag=null;
 sky.onpointerup=e=>{if(drag?.k===e.pointerId&&drag.d<6)hit(e.offsetX,e.offsetY)?.open();drag=null};
 sky.ondblclick=e=>{if(!hit(e.offsetX,e.offsetY)&&mode)escape()};
 sky.onkeydown=e=>{
  const d={ArrowLeft:[-110,0],ArrowRight:[110,0],ArrowDown:[0,110],ArrowUp:[0,-110]}[e.key];
  if(d){e.preventDefault();e.stopPropagation();W.rotateBy(...d,'crystal')}
 };
 $('reset').onclick=()=>W.easeTo(rest,reduced?1:450);
 function escape(){
  if(dialog.open){dialog.close();return true}
  if(mode){focus(mode-1);return true}return false
 }
 listen(root,'keydown',e=>{if(e.code==='Space'&&!dialog.open&&!e.target.matches('button,input,select')){e.preventDefault();toggle()}});
 function wave(p){
  v.clearRect(0,0,ww,wh);
  for(let x=0;x<112;x++){
   v.fillStyle=x/112<p/64?'#ffd18e':'#8eaba2';
   const a=track.amp[x]*wh/175+.7;v.fillRect(ww*x/112,wh/2-a,Math.max(1,ww/112*.64),a*2)
  }
  v.fillStyle='#ffce83';v.fillRect(ww*(state.cue?Number(state.cue.split(':')[1]):32)/64,0,2,wh);
  if(!seekDragging)$('seek').value=p;
  set('time',time(p))
 }
 let seekDragging=false;
 $('seek').onpointerdown=()=>seekDragging=true;
 $('seek').onlostpointercapture=$('seek').onpointercancel=()=>seekDragging=false;
 function animate(t){
  if(closing)return;
  frame=requestAnimationFrame(animate);
  if(t-last<24)return;
  const dt=t-last;last=t;
  if(playing&&stamp()>=64)step();
  hints();
  const key=hasGlass?document.documentElement.dataset.displayLensTarget||'':'';
  if(held!==key&&playing){held=key;listenHere(key)}
  describe(playing&&contacts.get(key)?.number?A[contacts.get(key).number]:track===state&&ratio===1?A[state.missing]:track)
  const next=W.orientation.join(',');
  if(!dirty&&!playing&&next===prev)return;
  prev=next;dirty=false;
  const k=reduced?1:1-Math.exp(-Math.min(dt,60)/105);
  center=line(center,target,k);scale+=(zoom-scale)*k;
  if(Math.abs(scale-zoom)>.0005||center.some((x,i)=>Math.abs(x-target[i])>.0001))dirty=true;
  else{center=target;scale=zoom}
  if(w&&h)paint(t);wave(stamp())
 }
 listen(window,'pagehide',pause);size();jump(source,false,0,mode);animate(performance.now());
 return {composite,escape,canEscape:()=>dialog.open||mode>0,dispose(){
  closing=true;reading.onclick=null;withdraw();pause();ctx?.close();cancelAnimationFrame(frame);events.abort();ro.disconnect();dialog.close();root.replaceChildren();return {n:state.n,mode}
 }}
}

const english=[
  "When one voice runs out of breath, the other holds its note. That is where this piece begins for me.",
  "The pause grows with each round. How long can a warm chord keep it company?",
  "I wanted to ask a third time, even after two unanswered calls.",
  "The knocking gets an answer. Only then does the melody fill the room.",
  "Wood, string and breath take turns carrying the same current.",
  "What has held this dance together all along? I strip away the ornaments one by one.",
  "Midway through changing clothes, the floor disappears. The late step becomes a dance.",
  "The melody can take its time. Its second attempt can be shorter than the first.",
  "When does the voice slip free of the prescribed beat? Its pulse emerges at the very end.",
  "The figure goes on. Once you hear the cog behind it, you can hardly unhear it.",
  "Five short blows narrow the space. Each time, the music pushes off the edge a little harder.",
  "The clarinet finds its way out through a gap that belonged to the beat all along.",
  "The melody follows the next point of light and brings back a different sequence.",
  "One bright stroke trips the little song. Behind it the melody can change direction.",
  "A lone note finds a place in the chord that almost swallowed it.",
  "Three different endings to one question. I want to keep all three open.",
  "The first answer sets something in motion. Next time, nobody waits for the others to finish.",
  "When a perfect repetition falters, one uncertain note can change the course.",
  "A run descends until the lowest string takes up its rhythm. The hand can let go.",
  "Everything is in the first beat. As the piece flies apart, it survives in the smallest figure.",
  "Three points suggest a shape. Each time it closes I leave the last place open again.",
  "One shape after another sinks back into the same note. Listen for the first rhythm in its echo.",
  "I wanted to hear the darkness between the finds. Something different can emerge each time.",
  "One figure keeps changing shape until you know where the third note will land.",
  "The low voice is already reaching out before the high note answers. I made the reach itself a melody.",
  "The crossing holds as long as somebody keeps tapping. Once, both hands stop.",
  "The only thing the call and its reply agree on is the distance between them. I leave the last space empty.",
  "As the voices grow farther apart, their shared call becomes clearer. Its last syllable stays open.",
  "Each voice has reason to keep its own time. Even in the loveliest chords, listen for what this costs the others.",
  "The ticking insists on a different tempo from the piano. Hold both long enough and a single pulse carries the piece.",
  "A ticking runs through the piece. Take the wrong turn and you can still hear it counting.",
  "The voices may disagree. The last answer is as short as I can stand behind.",
  "Two paths sound alike. One holds a note much longer and sets the band alight.",
  "The player expands a little figure. However much it changes, the echo gives back every note.",
  "The figure lurches between beats. The bass settles on one while the question keeps dancing above.",
  "The clarinet draws breath alone and begins. Bass and drums learn its pulse by listening.",
  "A single bright stroke wakes a whole flock of notes. I follow the one I have yet to meet.",
  "With every breath the question returns. Even as the light around it changes, its shape holds.",
  "Where does this circle of wooden tones begin? The strings reveal a second beginning. The drum gets the last word.",
  "A tear opens in the long breath of the strings. A dance enters through it, playing the rough spot each time.",
  "The fanfare forgets what it came to announce. The loveliest beat falls right into the gap.",
  "Long after the show should be over, a few tiny notes keep playing together for the pleasure of it.",
  "The trumpet giggles and the march loses a step. Next time the whole procession waits for the hiccup.",
  "A tiny electronic tone sets the trumpet off. With every reply the circle widens until even the tuba laughs.",
  "I hear a melody as I focus. When the room opens again, I look for the part I filled in myself.",
  "I get so close to the click that I can hear the grain of the wood. How far away is the rest of the room now?",
  "I know where the next beat will be missing. I can count on it.",
  "The space is there in the first chord. It takes a while to hear the individual voices.",
  "Motion gathers in a single sound. How much will it hold before it tips?",
  "As the rhythm falls apart I look for the smallest repetition I can still hold on to.",
  "The bass leaves a trail. Even after dropping out, the others can step back into the flow.",
  "The note they circle can belong to a different chord after the break.",
  "A box, a string, a resistance. I want to make an instrument out of the very sound in my way.",
  "Where the guitar blocks the way, its resonance suggests what to build next.",
  "The machine keeps inventing ornaments. A single objection may teach it to do more with less.",
  "I wanted to make room for the instant a searching string falls into place.",
  "The error takes the baton. Can you dance to the stumble that just frightened you?",
  "I close my eyes on purpose. A second melody returns from the dark and plays beneath the first.",
  "One voice falls silent. The sounds that stay give away its entrance with growing precision.",
  "The figure reveals its construction when heard fast, slow and with a gap at the same time.",
  "A little question travels through wood, metal, air and strings. How do I know it is still the same one?",
  "The distance between strokes already holds a melody. I wanted to hear it only as it emerged.",
  "I let the old voice disappear completely. When may the new one begin?",
  "The guitar plays on as the full sound dissolves. I want to hear each farewell and keep the thread."
];
