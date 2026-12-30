const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.argv[3]||undefined,args:process.env.TET_CANVAS_2D==='1'?['--no-sandbox','--no-proxy-server','--disable-webgl']:['--no-sandbox','--no-proxy-server','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const [width,height] of [[1280,800],[390,844]]){
   const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'}), errors=[],failed=[],wasm=[];
   p.on('response', r=>{if(r.url().includes('/sss-tet-web/tet.wasm'))wasm.push(r)});
   await p.addInitScript(()=>{const W=Worker;window.pongWitness={count:0,post:[],frames:[]};window.Worker=class extends W{
     constructor(url,options){super(url,options);if(String(url).includes('/sss-tet-web/worker.js')){window.tetWorkerURL=new URL(String(url),location.href).href;this.addEventListener('message',e=>{window.tetLast=e.data})}if(String(url).includes('/sss-tet-pong/worker.mjs')) {
       const id=++pongWitness.count;
       const post=this.postMessage.bind(this);
       this.postMessage=(m,...args)=>{pongWitness.post.push([id,m.type,m.tick,m.invert]);return post(m,...args);};
       this.addEventListener('message',({data:m})=>{if(m.type==='frame')pongWitness.frames.push([id,m.frame[0],m.frame[5]]);});
     }}
   };});
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('response',r=>{if(r.status()>=400&&/sss-tet-|runner-module/.test(r.url()))failed.push(r.url()+' '+r.status());});
   await p.goto((process.argv[2]||'http://127.0.0.1:8769/')+'#main:w@organism%3Atet',{waitUntil:'domcontentloaded'});
   p.setDefaultTimeout(45000);
   const site=p.locator('.tet-runner-site');
   await site.locator('#openCMRL').waitFor({timeout:35000});
   await site.locator('#kairos').click();
   await site.locator('#settings').click();
   await site.locator('#modal').getByRole('checkbox').uncheck();
   await site.locator('#modal').getByRole('button',{name:'Übernehmen'}).click();
   const src=site.locator('#files');
   for(const open of [false,true]){
     const text='⊤>[probe]@0.0\nT.p@0.0:\n'+(open?'* ^1°0!\n':'')+'w 1°0\n';
     await src.setInputFiles({name:'birth-'+Number(open)+'.tet',mimeType:'text/plain',buffer:Buffer.from(text)});
     await p.evaluate(()=>{window.tetLast=null});await site.locator('#run').click();
     await p.waitForFunction(()=>window.tetLast?.files?.['out/tetra/probe.tetra'],{}, {timeout:30000});
     const witness=await p.evaluate(async()=>{
       const {TET}=await import(new URL('runner-format.mjs',tetWorkerURL).href),v=tetLast.files['out/tetra/probe.tetra'];
       const f=TET.file(v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength)).values[0];
       return {prepared:tetLast.plan.prepared, frames:Array.from({length:4},(_,i)=>[TET.pair(f,0,i),TET.pair(f,4,i)])};
     });
     assert.equal(witness.prepared,text);const result=witness.frames;
     for(let i=0;i<4;i++){
       assert.deepEqual(result[i][1],[Number(open),0]);
       const re=(open?[.7575,.0808333333333333,.0808333333333333,.0808333333333333]:[.58,0,0,0])[i];
       assert.ok(Math.abs(result[i][0][0]-re)<1e-12);
     }
     await p.waitForFunction(()=>!document.querySelector('.tet-app-panel div').shadowRoot.getElementById('run').classList.contains('abort'));
   }
   await p.getByRole('button',{name:'Pong',exact:true}).click();
   const card=p.locator('.tet-pong');
   await card.waitFor();
   const begin=card.locator('.pong-start'),flip=card.locator('.pong-flip'),pause=card.locator('.pong-pause');
   await begin.click();
   async function state(){return card.evaluate(c=>({t:+c.dataset.tick,reverse:+c.dataset.reversed,hit:+c.querySelector('[data-hits]').textContent,miss:+c.querySelector('[data-misses]').textContent,p:+c.querySelector('rect').getAttribute('y')}));}
   await p.waitForFunction(()=>+document.querySelector('.tet-pong')?.dataset.tick>=26,{}, {timeout:30000});
   const before=await state();assert.equal(before.reverse,0);
   await flip.evaluate(btn=>btn.addEventListener('click',()=>{btn.dataset.at=btn.closest('.tet-pong').dataset.tick},{once:true}));
   await flip.click();
   await p.waitForFunction(()=>document.querySelector('.tet-pong')?.dataset.reversed==='1');
   const after=await state();
   const clicked=Number(await flip.getAttribute('data-at')); const applied=Number((await card.locator('[role=status]').textContent()).match(/Tick (\d+)/i)?.[1]);assert(applied>clicked&&applied-clicked<=2,JSON.stringify({clicked,applied,before,after}));
   const witness=await p.evaluate(()=>window.pongWitness);
   assert.equal(witness.count,1);assert.equal(witness.post.filter(x=>x[1]==='start').length,1);
   const request=witness.post.find(x=>x[1]==='input'&&x[3]===true);assert.equal(request[2],applied);
   assert.deepEqual(witness.frames.find(x=>x[2]===1),[1,applied,1]);
   assert(witness.frames.every(([owner,tick],i,a)=>owner===1&&(!i||tick===a[i-1][1]+1)));
   assert(wasm.length);const served=await p.request.get(wasm[0].url(),{headers:{'Cache-Control':'no-cache'}});assert.equal(served.status(),200);const payload=await served.body();
   assert.equal(crypto.createHash('sha256').update(payload).digest('hex'),'93268aa624de871d55b5e8881853826f2bb4d72c7b4e066cce5fafd8f3209bf9');
   await pause.click();await p.waitForTimeout(100);
   const idle=await state();await p.waitForTimeout(225);assert.deepEqual(await state(),idle);
   await flip.click();assert.equal((await state()).reverse,1);
   await pause.click();
   await p.waitForFunction(()=>document.querySelector('.tet-pong')?.dataset.reversed==='0');
   const again=await state();assert(again.t>idle.t&&again.t-idle.t<100);assert(again.hit>=before.hit&&again.miss>=before.miss);
   const rects=await p.evaluate(()=>{
     const r=s=>{const x=document.querySelector(s).getBoundingClientRect();return [x.left,x.top,x.right,x.bottom]};
     return {card:r('.tet-pong'),selector:r('.tet-app-switch'),button:r('.tet-pong .pong-flip'),compass:r('#axis-x'),viewport:[innerWidth,innerHeight],document:document.documentElement.scrollWidth};
   });
   assert(rects.card[0]>=0&&rects.card[2]<=width,'court not contained '+JSON.stringify(rects));
   assert(rects.selector[3]<=rects.card[1],'selector overlaps card '+JSON.stringify(rects));
   assert(rects.button[0]>=0&&rects.button[2]<=width&&rects.button[3]<=height,'flip outside viewport '+JSON.stringify(rects));
   assert(rects.card[2]<=rects.compass[0]||rects.card[1]>=rects.compass[3]||rects.card[3]<=rects.compass[1],'court overlaps Compass '+JSON.stringify(rects));
   
   await p.getByRole('button',{name:'Runner',exact:true}).click();await site.locator('#src').waitFor({state:'attached'});
   await p.getByRole('button',{name:'Pong',exact:true}).click();await begin.waitFor();assert.equal((await state()).t,-1);
   assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
   console.log(JSON.stringify({width,clicked,applied,before,after,idle,again,rects,workerStarts:witness.count,wasm:wasm[0].url()}));
   await p.close();
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
