(()=>{
'use strict';
const id='organism:tet';
const modules=globalThis.SSSInterlocutorModules||(globalThis.SSSInterlocutorModules=new Map());
const shader={id:'shader:organism:tet',clear:[.015,.022,.03,1],fragment:`#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; out vec4 outColor;
void main(){
 float edge=pow(1.-abs(normalize(vN).z),2.);
 float wave=.5+.5*cos(68.*vW.x+14.*sin(vW.y*7.));
 outColor=vec4(vec3(.035,.07,.07)+vec3(.69,.31,.16)*(.15*wave+edge),1.);
}`};
let draft=null, current=null;
function unmount({host}){
  if(current){
    current.worker?.terminate();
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
  const s=current={language,urls:[]};
  const de=language==='de',member=name=>dependency(projection.package,name);
  content.innerHTML=`<section class="tet-lab" data-type-fold="off">
    <div class="tet-bar"><strong>TET</strong><small>WASM · ab466203</small>
    <button class="example">Kairos</button><label>${de?'Öffnen':'Open'}<input type="file" accept=".tet" hidden></label>
    <button class="save">${de?'Speichern':'Save'}</button>
    <button class="run" disabled>▶ Start</button></div>
    <div class="tet-work"><textarea aria-label="TET" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
    <aside><output aria-live="polite"></output><canvas width="64" height="64" hidden></canvas><div class="exports"></div><pre></pre></aside></div>
    <div class="tet-note">64 px · ${de?'lokal im Browser · ohne FFmpeg':'local in browser · no FFmpeg'}</div>
  </section>`;
  const q=selector=>content.querySelector(selector);
  ui.bind(q('.tet-lab'),'studio');
  const src=q('textarea'),run=q('.run'),status=q('output'),files=q('.exports'),canvas=q('canvas'),log=q('pre');
  const set=text=>{src.value=draft=text;run.disabled=!text.trim()&&!s.worker};
  const fail=e=>{if(current===s)status.textContent=String(e)};
  async function example(){
    try{
      const before=draft,res=await fetch(member('Kairos.tet'));
      if(!res.ok)throw Error('Kairos · '+res.status);
      const text=await res.text();
      if(current===s&&draft===before)set(text);
    }catch(e){fail(e)}
  }
  const link=(name,value)=>{
    const a=document.createElement('a');
    a.textContent=a.download=name;
    a.href=URL.createObjectURL(new Blob([value]));s.urls.push(a.href);return a;
  };
  src.oninput=()=>{draft=src.value;run.disabled=!draft.trim()&&!s.worker};
  q('.save').onclick=()=>link('Programm.tet',src.value).click();
  q('.example').onclick=example;
  q('input').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    const text=await f.text();if(current===s)set(text);
  };
  const stop=msg=>{
    s.worker?.terminate();s.worker=null;
    status.textContent=msg;run.textContent='▶ Start';run.disabled=!src.value.trim();
  };
  run.onclick=()=>{
    if(s.worker)return stop(de?'Angehalten':'Stopped');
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
      };
      w.postMessage(src.value);
    }catch(e){stop(String(e))}
  };
  if(draft===null)example();else set(draft);
  return true;
}
modules.set(id,{id,shader,render,unmount});
})();
