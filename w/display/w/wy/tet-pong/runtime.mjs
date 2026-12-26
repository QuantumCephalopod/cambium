import {world} from './world.mjs';
const ok=(x,msg)=>{if(!x)throw Error(msg)};
const names=['netz0','netz1','bote','rausch'];
const le=true, stride=308;
function carrier(values){
 const b=new Uint8Array(68+stride),d=new DataView(b.buffer);
 b.set(new TextEncoder().encode('TETRA'));d.setUint8(5,1);d.setUint16(8,3,le);d.setUint8(10,3);d.setBigUint64(11,1n,le);d.setBigUint64(19,4n,le);
 d.setBigUint64(60,1n,le);let p=76;
 for(const v of [[0,0,0,0],values,[1,1,1,1],[0,0,0,0]]){d.setBigUint64(p,4n,le);p+=8;v.forEach(x=>{d.setFloat64(p,x,le);p+=16;});}
 d.setBigUint64(p,4n,le);return b;
}
function tail(bytes,t){
 ok(bytes?.length>=68,'missing bytes '+t);
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 ok(d.getUint16(8,le)===3&&d.getUint8(10)===3&&d.getBigUint64(11,le)===1n&&d.getBigUint64(19,le)===4n,'not T1');
 const h=bytes[59]?62+d.getUint16(60,le):60;
 const n=Number(d.getBigUint64(h,le));ok(n===t+1&&h+8+n*stride===bytes.length,'incomplete or stale '+t+': '+n);
 const start=h+8+t*stride;ok(Number(d.getBigInt64(start,le))===t,'tick');
 for(const off of [8,80,152,224,296])ok(d.getBigUint64(start+off,le)===4n,'T1 frame widths');
 const value=d.getFloat64(start+88,le);return Number.isFinite(value)?value:0;
}
const horizon=2400;
const decode=new TextDecoder();
const asset=async(name)=>{
  const response=await fetch(new URL(name,import.meta.url));
  if(!response.ok)throw Error('Pong · HTTP '+response.status);
  return response;
};
export function supported(){
  return typeof WebAssembly.Suspending==='function'&&typeof WebAssembly.promising==='function';
}
export async function play({gate,emit,source,draws,wasm,engine}){
  if(!supported())throw Error('Dieser Browser kann TET nicht zwischen Ticks anhalten.');
  const [{WASI,WASIProcExit,File,OpenFile,ConsoleStdout,PreopenDirectory},{planRun}]=await Promise.all([import(engine.wasi),import(engine.plan)]);
  const w=world(horizon,draws??await (await asset('./seed23.json')).json());
  source??=await (await asset('./Pong-Svea.tet')).text();
  const {plan,files}=await planRun({source,probe:false,size:16,inputs:names.map(name=>({name:name+'.tetra',data:carrier(w.first[2][name])}))});
  const aliases=new Map(Object.entries(plan.names).filter(([,v])=>names.includes(v.replace('.tetra',''))).map(([k,v])=>[k,v.replace('.tetra','')]));
  ok(aliases.size===4,'Pong · falsche Eingänge');
  const enc=new TextEncoder();
  const tree=new Map([['run.tet',new File(enc.encode(plan.prepared))],...Array.from(files,([name,data])=>[name,new File(data.slice())])]);
  const root=new PreopenDirectory('.',tree);let tick=0,seen=new Set(),hits=0,misses=0;const reversals=[];
  const stdout=ConsoleStdout.lineBuffered(()=>{});
  const wasi=new WASI(['tet','run.tet','out','16'],[],[new OpenFile(new File([])),stdout,stdout,root],{debug:false});
  const original=wasi.wasiImport.path_open;
  let instance,prior=false;
  async function advance(t){
    const invert=await gate(t);
    ok(typeof invert==='boolean','Pong · ungültige Steuerung');
    if(invert!==prior)reversals.push(t);
    prior=invert;
    const pair=['hoch','runter'].map(name=>tail(tree.get('out')?.contents.get('tetra')?.contents.get(name+'.tetra')?.data,t));
    const input=w.step(...pair,invert);
    const frame=w.motion[t],event=frame[4];
    if(event===1)hits++;if(event===-1)misses++;
    emit({type:'frame',frame,hits,misses,motors:pair});
    return input;
  }
  const imports={...wasi.wasiImport,path_open:new WebAssembly.Suspending((...args)=>{
    if(args[0]!==3)return original(...args);
    const mem=new Uint8Array(instance.exports.memory.buffer);
    const name=aliases.get(decode.decode(mem.subarray(args[2],args[2]+args[3])));
    if(!name)return original(...args);
    function opened(){ok(!seen.has(name),'Pong · doppelter Eingang bei '+tick);seen.add(name);return original(...args);}
    if(seen.size!==4)return opened();
    seen=new Set();
    return advance(tick++).then(input=>{
      for(const [alias,v] of aliases)tree.get(alias).data=carrier(input[2][v]);
      return opened();
    });
  })};
  instance=await WebAssembly.instantiate(wasm??await WebAssembly.compile(await (await asset(engine.wasm)).arrayBuffer()),{wasi_snapshot_preview1:imports});
  let code=0;
  wasi.inst=instance;
  try{await WebAssembly.promising(instance.exports._start)();}
  catch(e){if(e instanceof WASIProcExit)code=e.code;else throw e;}
  ok(!code&&tick===horizon&&seen.size===4,'Pong · nativer Lauf unvollständig ('+code+', '+tick+')');
  await advance(tick);
  return {type:'done',tick,hits,misses,reversals,instances:1};
}
