import {WASI,File,OpenFile,ConsoleStdout,PreopenDirectory} from './wasi/index.js';
import {MAX_BYTES,joinTracks,planRun} from './runner-plan.mjs';

const encode=new TextEncoder();
const equivalent=(a,b)=>a?.length===b?.length&&a.every((x,j)=>x===b[j]);
let moduleTask;
function engine(){
  if(!moduleTask)moduleTask=fetch('./tet.wasm').then(r=>{
    if(!r.ok)throw Error('TET WASM · HTTP '+r.status);
    return r.arrayBuffer();
  }).then(WebAssembly.compile).catch(err=>{moduleTask=null;throw err});
  return moduleTask;
}

export async function execute(source,staged,{size,media,program='run.tet',output='out',cascade=false},log){
  const tree=new Map([[program,new File(encode.encode(source))],
    ...Array.from(staged,([name,data])=>[name,new File(data.slice())])]);
  const root=new PreopenDirectory('.',tree);
  const stdout=prefix=>ConsoleStdout.lineBuffered(s=>{
    if(log.length<5000)log.push(prefix+s.slice(0,16384));
  });
  const argv=['tet',program,output,String(size)];
  if(media)argv.push('--media');
  if(cascade)argv.push('--cascade');
  const wasi=new WASI(argv,[],[new OpenFile(new File([])),stdout(''),stdout('! '),root]);
  const instance=await WebAssembly.instantiate(await engine(),{wasi_snapshot_preview1:wasi.wasiImport});
  const code=wasi.start(instance), files=Object.create(null);
  let used=0, count=0;
  function collect(dir,path='',depth=0){
    if(depth>32)throw Error('Ausgabe zu tief verschachtelt.');
    for(const [name,node] of dir.contents){
      if(node.contents){collect(node,path+name+'/',depth+1);continue;}
      if(!path&&(name===program||staged.has(name)))continue;
      used+=node.data.length;
      if(used>MAX_BYTES||++count>24000)throw Error('Browser-Ausgaben überschreiten das Budget (96 MiB).');
      files[path+name]=node.data;
    }
  }
  collect(root.dir);
  return {code,files};
}

export async function runRequest(request){
  const log=[], files=Object.create(null), errors=[];
  try{
    if(typeof request==='string')return {...await execute(request,new Map(),{size:64,media:true,program:'Kairos.tet',output:'output'},log),log,legacy:true};
    const started=performance.now();
    const {plan,files:staged,size}=await planRun(request);
    const primary=await execute(plan.prepared,staged,{size,media:false},log);
    const hidden=new Set(Object.values(plan.slots).flatMap(s=>s.parts));
    for(const [path,data] of Object.entries(primary.files))if(!hidden.has(path))files[path]=data;
    if(primary.code===0)for(const [path,slot] of Object.entries(plan.slots)){
      try{
        const track=joinTracks(slot.parts.map(name=>primary.files[name]).filter(Boolean));
        if(track)files[path]=track;
      }catch(err){errors.push(slot.label+': '+err.message)}
    }
    let captureCode=null, mediaVerified=false;
    if(primary.code===0&&request.observeMedia!==false&&/[\/⊥>]/.test(plan.source)){
      const observationLog=[];
      try{
        const observation=await execute(plan.prepared,staged,{size,media:true},observationLog);
        captureCode=observation.code;
        const authored=path=>path!=='media.live'&&path!=='media.map';
        const names=Object.keys(primary.files).filter(authored);
        mediaVerified=captureCode===0&&names.length===Object.keys(observation.files).filter(authored).length&&
          names.every(name=>equivalent(primary.files[name],observation.files[name]));
        if(mediaVerified){
          for(const name of ['media.live','media.map'])if(observation.files[name])files[name]=observation.files[name];
        }else errors.push('Einzelausgaben verworfen: Hauptlauf und Medienmessung weichen ab.');
      }catch(err){errors.push('Einzelausgaben nicht verfügbar: '+err.message)}
    }
    if(Object.keys(files).some(path=>path.endsWith('.ppm'))&&!Object.keys(files).some(path=>path.endsWith('.gif')))
      plan.notes.push('Native RGB-Frames (PPM); kein FFmpeg-GIF in diesem Browser.');
    return {code:primary.code,primaryCode:primary.code,captureCode,mediaVerified,elapsed:(performance.now()-started)/1000,plan,files,log,errors};
  }catch(err){return {code:1,log,files,errors,error:String(err.message||err)}}
}

globalThis.onmessage=async e=>{
  const result=await runRequest(e.data);
  const transfer=[...new Set(Object.values(result.files).map(v=>v.buffer))];
  postMessage(result,transfer);
};
