const words={
  de:{tag:'ANWENDUNG 01 · TET LIVE',title:'Svea gegen die Wand',intro:'Svea lernt, den Ball zu halten. Vertausch mitten im Spiel Hoch und Runter und schau, wie sie sich darauf einstellt.',start:'Starten',again:'Neuer Lauf',flip:'Steuerung umdrehen',pause:'Pause',resume:'Weiter',warm:'TET startet …',off:'Normal',on:'Umgedreht',ready:'Bereit',paused:'Pausiert',done:'Lauf beendet',hits:'Treffer',misses:'Daneben',court:'Pong-Feld mit Ball, Schläger und Wand',muscles:'Sveas Motoren',unsupported:'Dein Browser unterstützt den Live-Lauf noch nicht. Versuch es in aktuellem Chrome oder Firefox.',cause:'Umkehr bei Tick'},
  en:{tag:'APPLICATION 01 · TET LIVE',title:'Svea against the wall',intro:'Svea learns to return the ball. Swap up and down mid-game and watch her adapt.',start:'Start',again:'New run',flip:'Reverse controls',pause:'Pause',resume:'Resume',warm:'Starting TET …',off:'Normal',on:'Reversed',ready:'Ready',paused:'Paused',done:'Run finished',hits:'Hits',misses:'Misses',court:'Pong court with ball, paddle and wall',muscles:'Svea’s motors',unsupported:'This browser does not support a live run yet. Try a current Chrome or Firefox.',cause:'Reversed at tick'},
};
export function mountPong({mount,language,engine}){
 const w=words[language]||words.en;
 mount.innerHTML=`<article class="tet-pong" data-tick="-1" aria-labelledby="tet-pong-title">
   <header><span>${w.tag}</span><h2 id="tet-pong-title">${w.title}</h2><p>${w.intro}</p></header>
   <div class="tet-pong-screen"><svg viewBox="0 0 640 350" role="img" aria-label="${w.court}">
     <path class="court-lines" d="M35 21H605V329H35 M318 21V329" fill="none"/>
     <path class="court-wall" d="M605 21V329"/>
     <rect class="court-paddle" width="9" height="74" rx="4" x="30" y="138"/>
     <circle class="court-ball" r="7" cx="320" cy="175"/>
   </svg></div>
   <dl class="tet-pong-numbers"><div><dt>${w.hits}</dt><dd data-hits>0</dd></div><div><dt>${w.misses}</dt><dd data-misses>0</dd></div><div><dt>Tick</dt><dd data-counter>–</dd></div>
   <div><dt>${w.muscles}</dt><dd data-motors aria-label="${w.muscles}">↑ 0 · ↓ 0</dd></div></dl>
   <div class="tet-pong-actions"><button type="button" class="pong-start">${w.start}</button>
   <button type="button" class="pong-flip" aria-pressed="false" disabled>⇅ ${w.flip}</button>
   <button type="button" class="pong-pause" disabled>${w.pause}</button></div>
   <p class="tet-pong-mode" role="status">${w.ready} · ${w.off}</p>
 </article>`;
 const q=selector=>mount.querySelector(selector);
 const card=q('.tet-pong'),start=q('.pong-start'),flip=q('.pong-flip'),pause=q('.pong-pause');
 const ball=q('circle'),paddle=q('rect'),status=q('[role=status]'),hits=q('[data-hits]'),misses=q('[data-misses]'),counter=q('[data-counter]'),motors=q('[data-motors]');
 const guard=new AbortController(), options={signal:guard.signal};
 let worker=null,timer=null,pending=null,invert=false,running=false,held=false,lastFlip=null,applied=false;
 const support=typeof WebAssembly.Suspending==='function'&&typeof WebAssembly.promising==='function';
 function close(){
   if(timer!==null)clearTimeout(timer);
   timer=null;pending=null;worker?.terminate();worker=null;running=false;held=false;
 }
 function paint(x=.5,y=.5,p=.5,event=0){
   ball.setAttribute('cx',35+570*x);ball.setAttribute('cy',21+308*(1-y));
   paddle.setAttribute('y',21+308*(1-p)-37);
   card.dataset.event=event;
 }
 function label(base=null){
   status.textContent=[base|| (applied?w.on:w.off),lastFlip===null?'':w.cause+' '+lastFlip].filter(Boolean).join(' · ');
 }
 function finish(msg){
   close();flip.disabled=true;pause.disabled=true;start.disabled=!support;start.textContent=w.again;label(msg);
 }
 function schedule(){
   if(timer!==null||pending===null||held||!worker)return;
   timer=setTimeout(()=>{
     timer=null;if(held||!worker)return;
     const tick=pending;pending=null;worker.postMessage({type:'input',tick,invert});
   },1000/30);
 }
 start.addEventListener('click',()=>{
   close();invert=applied=false;lastFlip=null;hits.textContent=misses.textContent='0';motors.textContent='↑ 0 · ↓ 0';counter.textContent='–';card.dataset.tick=-1;paint();
   start.disabled=true;flip.disabled=true;pause.disabled=true;flip.setAttribute('aria-pressed','false');pause.textContent=w.pause;label(w.warm);
   try{worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});}
   catch(error){finish(String(error.message||error));return;}
   const owner=worker;
   worker.onerror=()=>{if(owner===worker)finish(w.unsupported);};
   worker.onmessage=({data:m})=>{
     if(owner!==worker)return;
     if(m.type==='need-input'){
       if(!running){running=true;flip.disabled=false;pause.disabled=false;label();}
       pending=m.tick;schedule();
     }else if(m.type==='frame'){
       const [tick,x,y,p,event,rev]=m.frame;
       paint(x,y,p,event);card.dataset.tick=tick;card.dataset.reversed=rev;
       hits.textContent=m.hits;misses.textContent=m.misses;counter.textContent=tick;
       motors.textContent='↑ '+m.motors[0].toFixed(3)+' · ↓ '+m.motors[1].toFixed(3);
       if(applied!==Boolean(rev)){applied=Boolean(rev);lastFlip=tick;label(held?w.paused:null);}
     }else if(m.type==='done'){finish(w.done);}
     else if(m.type==='error'){finish(m.message);}
   };
   worker.postMessage({type:'start',engine});
 },options);
 flip.addEventListener('click',()=>{
   invert=!invert;flip.setAttribute('aria-pressed',String(invert));
 },options);
 pause.addEventListener('click',()=>{
   held=!held;
   if(held&&timer!==null){clearTimeout(timer);timer=null;}
   pause.textContent=held?w.resume:w.pause;label(held?w.paused:null);
   if(!held)schedule();
 },options);
 if(!support){start.disabled=true;label(w.unsupported);}
 paint();
 return {dispose(){guard.abort();close();}};
}
