import {play} from './runtime.mjs';

let waiting=null,started=false;
self.onmessage=({data})=>{
  if(data?.type==='input'){
    if(waiting?.tick===data.tick&&typeof data.invert==='boolean'){
      const {resolve}=waiting;waiting=null;resolve(data.invert);
    }
    return;
  }
  if(data?.type!=='start'||started)return;
  started=true;
  const gate=tick=>new Promise(resolve=>{
    waiting={tick,resolve};self.postMessage({type:'need-input',tick});
  });
  play({gate,engine:data.engine,emit:frame=>self.postMessage(frame)})
    .then(summary=>self.postMessage(summary))
    .catch(error=>self.postMessage({type:'error',message:String(error.message||error)}));
};
