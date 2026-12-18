import {WASI,File,OpenFile,ConsoleStdout,PreopenDirectory} from './wasi/index.js';
onmessage=async e=>{
 const log=[],files={};
 try{
 let root=new PreopenDirectory('.',new Map([['Kairos.tet',new File(new TextEncoder().encode(e.data))]]));
 let w=new WASI(['tet','Kairos.tet','output','64','--media'],[],[new OpenFile(new File([])),...['','! '].map(p=>ConsoleStdout.lineBuffered(s=>{if(log.length<5000)log.push(p+s)})),root]);
 let {instance}=await WebAssembly.instantiate(await (await fetch('./tet.wasm')).arrayBuffer(),{wasi_snapshot_preview1:w.wasiImport});
 let code=w.start(instance);
 function collect(dir,path=''){for(let [n,v] of dir.contents){if(v.contents)collect(v,path+n+'/');else if(n!='Kairos.tet') files[path+n]=v.data.slice()}}
 collect(root.dir);postMessage({code,log,files})
 }catch(err){postMessage({error:String(err),log,files})}
}
