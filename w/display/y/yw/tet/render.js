(()=>{
'use strict';
const id='organism:tet';
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
const nav=()=>globalThis.SSSDisplayNavigation;
const corners=()=>Array.from('wxyz',g=>nav().V0[nav().GENES.indexOf(g)]);
const shader={id:'shader:organism:tet',clear:[.015,.022,.03,1],fragment:`#version 300 es
precision highp float;
in vec3 vN;in vec3 vW;out vec4 outColor;
uniform mat4 uModel;
uniform vec3 axes[4];
uniform vec2 psi[4];
uniform float peak;
uniform bool uInspector;
void main(){
 if(uInspector)discard;
 float edge=pow(1.-abs(normalize(vN).z),2.);
 if(peak<=0.){
   float wave=.5+.5*cos(68.*vW.x+14.*sin(vW.y*7.));
   outColor=vec4(vec3(.035,.07,.07)+vec3(.69,.31,.16)*(.15*wave+edge),1.);return;
 }
 vec3 p=(inverse(uModel)*vec4(vW,1.)).xyz;
 vec2 z=vec2(0.);
 float rim=0.;
 for(int i=0;i<4;i++){
   float b=clamp(.25+.75*dot(p,axes[i]),0.,1.);
   z+=b*psi[i];
   rim+=1.-smoothstep(.0,.009,b);
 }
 float m=length(z)/peak;
 vec3 tint=.54+.44*cos((m>0.?atan(z.y,z.x):0.)+vec3(0.,1.43,2.38));
 float d=abs(fract(m*12.+.5)-.5);
 float contour=1.-smoothstep(.012,.012+max(.012,fwidth(m)*15.),d);
 vec3 ink=vec3(.019,.046,.054)+tint*(sqrt(m)*.93+.26*contour*step(.002,m));
 outColor=vec4(ink+(.27*edge+.36*max(0.,rim-1.))*vec3(.88,.96,.91),1.);
}`,
focus(){return current?.frame?.psi&&!current.inspecting?{center:[0,0,0],scale:current.zoom,stiffness:12}:null},
beforeDraw({gl,program}){
  const loc=n=>gl.getUniformLocation(program,n);
  gl.uniform1i(loc('uInspector'),current?.inspecting?1:0);
  gl.uniform1f(loc('peak'),current?.frame?.psi&&!current.inspecting?current.peak:0);
  if(!current?.frame?.psi||current.inspecting)return;
  gl.uniform3fv(loc('axes[0]'),corners().flat());
  gl.uniform2fv(loc('psi[0]'),current.frame.psi.flat());
},
afterDraw({context2D:ctx,model,view,proj,rect}){
  if(!ctx||!current?.frame?.psi||current.inspecting)return;
  const mul=(v,m)=>v.map((_,i)=>v.reduce((s,x,j)=>s+x*m[i+j*4],0));
  const points=corners().map(p=>[model,view,proj].reduce(mul,[...p,1]));
  const faces=[[0,1,2],[0,1,3],[0,2,3],[1,2,3]];
  const depth=f=>f.reduce((s,i)=>s+points[i][3],0);
  const N=20;
  ctx.save();
  for(const f of faces.sort((a,b)=>depth(b)-depth(a))){
    function sample(i,j){
      const blend=values=>values[f[0]].map((x,k)=>(x*(N-i-j)+values[f[1]][k]*i+values[f[2]][k]*j)/N);
      const [x,y,,w]=blend(points);
      return [(1+x/w)*rect.width/2,(1-y/w)*rect.height/2,...blend(current.frame.psi)];
    }
    function triangle(a,b,c){
      const x=(a[2]+b[2]+c[2])/3,y=(a[3]+b[3]+c[3])/3;
      const mag=Math.sqrt(Math.hypot(x,y)/current.peak);
      const rgb=[0,1.43,2.38].map(t=>Math.round(10+230*mag*(.54+.44*Math.cos(Math.atan2(y,x)+t))));
      ctx.fillStyle=ctx.strokeStyle='rgb('+rgb.join(',')+')';
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.fill();ctx.stroke();
    }
    for(let i=0;i<N;i++)for(let j=0;j<N-i;j++){
      const b=sample(i+1,j),c=sample(i,j+1);
      triangle(sample(i,j),b,c);
      if(i+j<N-1)triangle(b,sample(i+1,j+1),c);
    }
    ctx.beginPath();
    for(const [x,y] of [sample(0,0),sample(N,0),sample(0,N)])ctx.lineTo(x,y);
    ctx.closePath();ctx.strokeStyle='rgba(220,248,235,.52)';ctx.stroke();
  }
  ctx.restore();
}};
let draft=null, current=null;
function unmount({host}){
  if(current){
    current.worker?.terminate();current.observer?.terminate();clearInterval(current.timer);
    current.inspector?.dispose();current.shortcut?.abort();
    current.urls.forEach(u=>URL.revokeObjectURL(u));
    current=null;
  }
  host.hidden=true;
}
function render({host,content,projection,language,dependency,ui}){
  host.hidden=false;
  if(current && current.language===language)return true;
  if(current)unmount({host});
  host.hidden=false;
  const s=current={language,urls:[],generation:0,vortex:false};
  const de=language==='de',member=name=>dependency(projection.package,name);
  content.innerHTML=`<section class="tet-lab" data-type-fold="off">
    <div class="tet-bar"><strong>TET</strong><small>WASM · 7cd9b27b</small>
    <button class="example">Kairos</button><label>${de?'Öffnen':'Open'}<input class="open-code" type="file" accept=".tet" hidden></label>
    <label>${de?'Spur ansehen':'View trace'}<input class="open-trace" type="file" accept=".tetra" hidden></label>
    <button class="save">${de?'Speichern':'Save'}</button>
    <button class="run" disabled>▶ Start</button></div>
    <div class="tet-vortex-stage" hidden>
      <canvas tabindex="0" aria-label="TET · ψ"></canvas><div class="tet-vortex-tip" hidden></div><output class="tet-vortex-site"></output>
    </div>
    <div class="tet-field" hidden>
      <div class="tet-readout"></div><div class="tet-values"></div>
      <div class="tet-controls">
        <button class="play" aria-label="Play / Pause">▶</button>
        <button class="step" aria-label="Step">›</button>
        <button class="wider" aria-label="Zoom −">−</button>
        <button class="closer" aria-label="Zoom +">+</button>
        <button class="vortex" aria-pressed="false" aria-keyshortcuts="P" title="Vortex (P)">Vortex</button>
        <button class="edit">Code</button>
      </div>
      <div class="tet-field-status" role="status"></div>
      <div class="tet-key">ψ · ${de?'Helligkeit = Betrag · Farbe = Phase':'brightness = magnitude · hue = phase'}</div>
    </div>
    <div class="tet-work"><textarea aria-label="TET" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
    <aside><output aria-live="polite"></output><canvas width="64" height="64" hidden></canvas><div class="exports"></div><pre></pre></aside></div>
    <div class="tet-note">64 px · ${de?'lokal im Browser · ohne FFmpeg':'local in browser · no FFmpeg'}</div>
  </section>`;
  const q=selector=>content.querySelector(selector);
  ui.bind(q('.tet-lab'),'studio');
  const src=q('textarea'),run=q('.run'),status=q('.tet-work output'),files=q('.exports'),canvas=q('.tet-work canvas'),log=q('pre');
  const lab=q('.tet-lab'),panel=q('.tet-field'),readout=q('.tet-readout'),play=q('.play');
  const stage=q('.tet-vortex-stage'),vx=q('.vortex'),fieldStatus=q('.tet-field-status');
  const getCodec=()=>{
    if(!s.codec)s.codec=import(member('vortex-view.mjs')).catch(e=>{s.codec=null;throw e});
    return s.codec;
  };
  function refreshInspector(){
    const visible=!!s.frame&&lab.classList.contains('observe');
    s.inspecting=visible&&(!s.frame.psi||s.vortex);
    vx.setAttribute('aria-pressed',String(s.vortex));
    if(!s.inspecting){s.inspector?.hide();return}
    const frame=s.frame;
    const generation=s.generation;
    getCodec().then(mod=>{
      if(current!==s||generation!==s.generation||s.frame!==frame||!s.inspecting)return;
      s.inspector??=mod.mountInspector(stage,member,{
        onUnavailable(){
          if(current!==s)return;
          s.vortex=false;refreshInspector();
          fieldStatus.textContent=de?'WebGL2 nicht verfügbar.':'WebGL2 unavailable.';
        },
        onError(e){if(current===s)fieldStatus.textContent=String(e)},
      });
      s.inspector.setPlaying(!!s.timer);
      s.inspector.show(frame,s.vortex);
    }).catch(e=>{if(current===s&&generation===s.generation)fieldStatus.textContent=String(e)});
  }
  function toggleVortex(){
    if(!s.frame||!lab.classList.contains('observe'))return;
    fieldStatus.textContent='';
    s.vortex=!s.vortex;refreshInspector();
  }
  vx.onclick=toggleVortex;
  s.shortcut=new AbortController();
  document.addEventListener('keydown',e=>{
    if(current!==s||!s.frame||!lab.classList.contains('observe')||e.defaultPrevented||
       e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.key.toLowerCase()!=='p'||
       e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
    e.preventDefault();toggleVortex();
  },{signal:s.shortcut.signal});
  const fit=()=>Math.min(.88,innerWidth/innerHeight*.83);
  const pause=()=>{clearInterval(s.timer);s.timer=null;play.textContent='▶';s.inspector?.setPlaying(false)};
  function clearField(){
    ++s.generation;pause();panel.hidden=true;lab.classList.remove('observe');
    fieldStatus.textContent='';s.vortex=false;s.inspecting=false;s.inspector?.hide();
    delete lab.dataset.body;delete lab.dataset.tick;
    s.frame=null;s.sequence=[];s.index=0;
    s.observer?.terminate();s.observer=null;
  }
  function show(index){
    s.index=index;
    const frame=s.frame=s.sequence[index];
    readout.textContent=frame.name+' · '+(frame.input?(de?'Eingang':'input'):(de?'Ausgang':'output'))+' · t '+frame.tick;
    q('.tet-values').textContent=frame.psi?frame.psi.map(([x,y],i)=>'WXYZ'[i]+' '+Number(x.toPrecision(4))+(y?(y>0?'+':'')+Number(y.toPrecision(4))+'i':'')).join('  '):'T' + frame.rank + ' · ' + frame.sites + (de?' Orte':' sites');
    refreshInspector();
    lab.dataset.body=frame.name;
    lab.dataset.tick=frame.tick;
  }
  function advance(){
    if(s.index+1<s.sequence.length)show(s.index+1);
    if(s.index+1===s.sequence.length)pause();
  }
  function replay(){
    if(s.timer)return pause();
    if(s.index===s.sequence.length-1)show(0);
    play.textContent='Ⅱ';s.timer=setInterval(advance,1450);s.inspector?.setPlaying(true);
  }
  q('.step').onclick=()=>{pause();show((s.index+1)%s.sequence.length)};
  play.onclick=replay;
  q('.edit').onclick=()=>{pause();lab.classList.toggle('observe');q('.edit').textContent=lab.classList.contains('observe')?'Code':(de?'Feld':'Field');refreshInspector()};
  q('.closer').onclick=()=>{if(s.inspecting)s.inspector?.zoom(1.18);else s.zoom=Math.min(1.38,s.zoom*1.18)};
  q('.wider').onclick=()=>{if(s.inspecting)s.inspector?.zoom(1/1.18);else s.zoom=Math.max(.16,s.zoom/1.18)};
  async function present(filesIn,inputs){
    const generation=s.generation;
    let decodeTrace;
    try{({decodeTrace}=await getCodec())}catch(e){if(current===s&&generation===s.generation)status.textContent=String(e);return}
    if(current!==s||generation!==s.generation)return;
    const bodies=new Map();
    for(const [path,bytes] of Object.entries(filesIn)){
      if(!path.endsWith('.tetra'))continue;
      try{
        const name=path.split('/').pop().slice(0,-6);
        bodies.set(name,decodeTrace(bytes,name));
      }catch(e){status.textContent+=' · '+name+': '+e.message}
    }
    const sequence=[];
    if(inputs&&bodies.has('nexta')&&bodies.has('nextb')){
      try{
        for(const name of ['a','b']){
          const file=Object.entries(inputs).find(([p])=>p.endsWith('/'+name+'.tetra'))[1];
          sequence.push({...decodeTrace(file,name)[0],name,input:true},...bodies.get('next'+name));
        }
      }catch{sequence.length=0}
    }
    s.sequence=sequence.length?sequence:[...bodies.values()].flat();
    if(!s.sequence.length)return;
    s.peak=0;
    for(const frame of s.sequence)for(const z of frame.psi||[])s.peak=Math.max(s.peak,Math.hypot(...z));
    s.peak=s.peak||1;s.zoom=fit();panel.hidden=false;lab.classList.add('observe');
    q('.edit').textContent='Code';
    play.hidden=q('.step').hidden=s.sequence.length===1;
    show(0);
    if(s.sequence.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)replay();
  }
  // An isolated readout of the bundled example's two input declarations.
  // Never edit or re-run a user's program. Only the original worker owns exports.
  function observe(source,outputs){
    if(source!==s.example)return present(outputs);
    const end=source.indexOf('\\<F.awxy');
    if(end<0)return present(outputs);
    const prefix=source.slice(0,end).replace(/^T\.([ab])@/gm,'⊤>[$1]\nT.$1@');
    let w;
    try{w=s.observer=new Worker(member('worker.js'),{type:'module'})}
    catch{return present(outputs)}
    function done(inputs){
      if(current!==s||s.observer!==w)return;
      w.terminate();s.observer=null;present(outputs,inputs);
    }
    w.onmessage=e=>done(e.data.files);
    w.onerror=()=>done(null);
    w.postMessage(prefix);
  }
  const set=text=>{clearField();src.value=draft=text;run.disabled=!text.trim()&&!s.worker};
  const fail=e=>{if(current===s)status.textContent=String(e)};
  async function example(force=false){
    try{
      const before=draft,res=await fetch(member('Kairos.tet'));
      if(!res.ok)throw Error('Kairos · '+res.status);
      const text=await res.text();s.example=text;
      if(current===s&&draft===before&&(before===null||force))set(text);
    }catch(e){fail(e)}
  }
  const link=(name,value)=>{
    const a=document.createElement('a');
    a.textContent=a.download=name;
    a.href=URL.createObjectURL(new Blob([value]));s.urls.push(a.href);return a;
  };
  src.oninput=()=>{clearField();draft=src.value;run.disabled=!draft.trim()&&!s.worker};
  q('.save').onclick=()=>link('Programm.tet',src.value).click();
  q('.example').onclick=example;
  q('.open-code').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    const text=await f.text();if(current===s)set(text);
  };
  q('.open-trace').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    clearField();
    const generation=s.generation;
    try{
      const {MAX_TRACE_BYTES}=await getCodec();
      if(f.size>MAX_TRACE_BYTES)throw Error('TETRA > 16 MiB');
      const buf=await f.arrayBuffer();
      if(current===s&&generation===s.generation){
        status.textContent='';
        present({[f.name]:buf});
      }
    }catch(err){if(current===s&&generation===s.generation)status.textContent=String(err)}
  };
  const stop=msg=>{
    s.worker?.terminate();s.worker=null;
    status.textContent=msg;run.textContent='▶ Start';run.disabled=!src.value.trim();
  };
  run.onclick=()=>{
    if(s.worker)return stop(de?'Angehalten':'Stopped');
    clearField();const source=src.value, generation=s.generation;
    files.replaceChildren();canvas.hidden=true;log.textContent='';
    s.urls.splice(0).forEach(u=>URL.revokeObjectURL(u));
    run.textContent='■ Stop';status.textContent=de?'Läuft …':'Running …';
    try{
      const w=s.worker=new Worker(member('worker.js'),{type:'module'});
      w.onerror=e=>stop(e.message||'Worker error');
      w.onmessage=({data})=>{
        if(w!==s.worker||s!==current)return;
        stop(data.error||'Exit '+data.code);
        log.textContent=data.log.join('\n');log.scrollTop=log.scrollHeight;
        for(const [path,bytes] of Object.entries(data.files)){
          files.append(link(path.split('/').pop(),bytes));
          if(!canvas.hidden||!path.endsWith('.ppm')||bytes.length<12288)continue;
          const ctx=canvas.getContext('2d'),img=ctx.createImageData(64,64);
          for(let i=0;i<4096;i++){
            const offset=bytes.length-12288+3*i;
            img.data.set([...bytes.subarray(offset,offset+3),255],4*i);
          }
          ctx.putImageData(img,0,0);canvas.hidden=false;
        }
        if(data.code===0&&generation===s.generation&&source===src.value)observe(source,data.files);
      };
      w.postMessage(source);
    }catch(e){stop(String(e))}
  };
  if(draft!==null)set(draft);example();
  return true;
}
modules.set(id,{id,shader,render,unmount});
})();
