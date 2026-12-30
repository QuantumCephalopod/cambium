/* Run against a served Display artifact; needs Playwright available to Node. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const address=process.argv[2]||'http://127.0.0.1:8769/';
const chrome=process.argv[3]||undefined;
const screenshot=process.env.TET_SCREENSHOT_DIR;
const capture='T.Ruf@0.235:\n  T:\n    T:\n*.*.* ^1°0!\n'
  +[[0,'x'],[13,'y'],[41,'z'],[47,'z'],[67,'y'],[84,'x'],[128,'w'],[139,'w'],[155,'x'],[185,'w'],[211,'y']]
   .map(([t,g])=>g+' 1°0@'+t+'.'+t).join('\n')+'\n';
(async()=>{
 const browser=await chromium.launch({executablePath:chrome,args:['--no-proxy-server','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const [width,height] of [[1280,800],[390,844]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}), errors=[], assets=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const relevant=url=>/runner-site|runner-shell|site-field|worker\.js|tet\.wasm|\.mesh(?:\.gz)?$/.test(url);
  page.on('requestfailed',r=>{if(relevant(r.url())&&r.failure()?.errorText!=='net::ERR_ABORTED')assets.push(r.url()+' '+r.failure()?.errorText)});
  page.on('response',r=>{if(relevant(r.url())&&r.status()>=400)assets.push(r.url()+' '+r.status())});
  page.setDefaultTimeout(30000);
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype, draw=gl.drawArrays,upload=gl.bufferData,uni=gl.uniform1i;
    window.wit={}; const owners=new WeakMap();
    gl.uniform1i=function(l,v){
      const r=uni.call(this,l,v);
      const p=this.getParameter(this.CURRENT_PROGRAM); if(p&&!owners.has(p))owners.set(p,!!this.getUniformLocation(p,'runnerOwnsBody')); if(l&&owners.get(p)){
        window.wit.siteCanvas=this.canvas;window.wit.ownsBody=v===1;
      }
      return r;
    };
    gl.bufferData=function(target,data,...rest){
      if(this.canvas===window.wit.siteCanvas&&data?.constructor===Float32Array&&data.length>=36)window.wit.buffer=Array.from(data.slice(0,200));
      return upload.call(this,target,data,...rest);
    };
    gl.drawArrays=function(type,first,count){
      if(this.canvas===window.wit.siteCanvas&&type===this.POINTS&&count===34){
        window.wit.points=count;window.wit.ink=window.wit.buffer;window.wit.draws=(window.wit.draws||0)+1;
      }
      return draw.call(this,type,first,count);
    };
  });
  const app=page.locator('.tet-runner-site');
  const source=async (name,text)=>app.locator('#files').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(text)});
  const seek=async n=>app.locator('#pos').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('change',{bubbles:true}))},n);
  await page.goto(address+'#main:w@organism%3Atet',{waitUntil:"domcontentloaded"});
  // First arrival reads the recorded atlas without starting an interpreter.
  await app.locator('#openCMRL').waitFor();
  const field=()=>app.getAttribute('data-sites');
  assert.equal(await field(),'130');
  assert.equal(await app.getAttribute('data-body'),'CMRL');
  const pair=app.locator('#branchesCMRL button');
  assert.equal(await pair.count(),2);
  assert.match(await pair.first().innerText(),/w\.x\.x\.x/);
  assert.match(await pair.last().innerText(),/x\.w\.w\.w/);
  assert.equal(await app.locator('canvas').count(),2);
  assert.ok(await app.locator('.cmrl').evaluate(e=>e.scrollWidth<=e.clientWidth));
  if(screenshot)await page.screenshot({path:screenshot+'/tet-cmrl-'+width+'.png'});
  await app.locator('#findCMRL').click();
  const query=app.locator('#cmrlDialog input');
  await query.fill('#4');assert.equal(await app.locator('.resultsCMRL button').count(),2);
  await query.fill('064');await query.press('Enter');
  assert.equal(await pair.last().getAttribute('aria-pressed'),'true');
  await app.locator('#mini').click();
  await app.locator('#sideCMRL').selectOption({index:1});
  await app.locator('#ticksCMRL button').nth(8).click();
  await app.locator('#openCMRL').click();
  const waitReplay=()=>page.waitForFunction(()=>document.querySelector('.tet-runner-site')?.querySelector('.tet-app-panel').firstElementChild.shadowRoot.getElementById('state').textContent.startsWith('Wiedergabe'));
  await waitReplay();
  assert.equal(await field(),'10');
  assert.equal(await app.getAttribute('data-tick'),'8');
  assert.equal(await app.locator('#track').inputValue(),'out/tetra/n.tetra');
  assert.match(await app.locator('#fname').textContent(),/CMRL-064/);
  await app.locator('#returnAtlas').click();
  await app.locator('#probeCMRL').click();await waitReplay();
  assert.equal(await field(),'130');
  assert.match(await app.locator('#src').inputValue(),/x\.w\.w\.w 1°0!/);
  await app.locator('#returnAtlas').click();
  await app.locator('#kairos').click();
  await app.locator('#run').waitFor();
  assert.equal(await app.locator('#fname').textContent(),'Kairos.tet');
  await app.locator('#run').click();
  await page.waitForFunction(()=>document.querySelector('.tet-runner-site')?.querySelector('.tet-app-panel').firstElementChild.shadowRoot.getElementById('state').textContent.startsWith('Fertig'));
  console.log('PASS',width,'CMRL T4, site 4, path search, T2 n, T4 marker, Kairos');

  await source('klopfzeichen.tet',capture);
  await app.locator('#run').click();
  await page.waitForFunction(()=>document.querySelector('.tet-runner-site')?.dataset.sites==='34'&&window.wit.ownsBody&&window.wit.points===34);
  assert.equal(await app.locator('#lastTick').textContent(),'/ 235');
  assert.equal(await app.locator('#fname').textContent(),'klopfzeichen.tet');
  assert.equal(await app.locator('canvas').count(),2,'Runner owns only phasor and timeline 2D canvases');
  await seek(127);await page.waitForFunction(()=>document.querySelector('.tet-runner-site')?.dataset.tick==='127');
  // Wait for the shared focus spring to settle; then the same camera must paint a different field at tick 151.
  await page.waitForTimeout(1000);
  const oldInk=await page.evaluate(()=>JSON.stringify(window.wit.ink));
  await seek(151);await page.waitForFunction(before=>JSON.stringify(window.wit.ink)!==before,oldInk);
  assert.equal(await app.locator('#magnitude').textContent(),'0.216447');
  if(screenshot)await page.screenshot({path:screenshot+'/tet-compass-'+width+'.png'});
  const before=await page.evaluate(()=>({ink:JSON.stringify(window.wit.ink),quat:JSON.stringify(SSSWorldView.orientation)}));
  const rail=await page.locator('#axis-x').boundingBox();
  assert(rail?.width>8,'existing Compass axis is present');
  const y=rail.y+rail.height/2;
  await page.mouse.move(rail.x+rail.width*.69,y);await page.mouse.down();
  await page.mouse.move(rail.x+rail.width*.84,y,{steps:1});
  await page.waitForFunction(({ink,quat})=>JSON.stringify(SSSWorldView.orientation)!==quat&&JSON.stringify(window.wit.ink)!==ink,before);
  await page.mouse.up();
  assert.equal(await app.getAttribute('data-tick'),'151');
  assert.equal(await app.locator('#magnitude').textContent(),'0.216447');
  const saved=page.waitForEvent('download');await app.locator('#export').click();
  const file=await saved;
  // Playwright's temporary filename has no extension: open equivalent original bytes with their proper file type.
  const bytes=require('node:fs').readFileSync(await file.path());
  await app.locator('#files').setInputFiles({name:'T.Ruf.tetra',mimeType:'application/octet-stream',buffer:bytes});
  await page.waitForFunction(()=>document.querySelector('.tet-runner-site')?.querySelector('.tet-app-panel').firstElementChild.shadowRoot.getElementById('state').textContent.startsWith('Wiedergabe'));
  await seek(151);assert.equal(await app.locator('#magnitude').textContent(),'0.216447');
  await app.locator('#vortex').click();
  for(const mode of ['particles','band','orbits','feld']){
    const select=app.getByRole('combobox',{name:'Vortex-Modus'});await select.selectOption(mode);
    if(mode==='orbits')for(const axis of ['w','x','y','z'])await app.getByRole('combobox',{name:'Vortex-Achse'}).selectOption(axis);
    assert.equal(await app.getAttribute('data-tick'),'151');
  }
  await app.getByRole('slider',{name:'Gitterdeckung'}).evaluate(el=>{el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}))});
  assert.equal(await app.locator('canvas').count(),2);
  assert.equal(await page.evaluate(()=>window.wit.siteCanvas.dataset.layerError??null),null);
  await source('film.tet','T.A@0.2:\nw 1°0!\n/>F@0.2\n/>E@0.2\n');await app.locator('#run').click();
  await page.waitForFunction(()=>document.querySelector('.tet-runner-site')?.dataset.sites==='4');
  if(width<900)await app.getByRole('button',{name:'Code',exact:true}).click();
  await app.locator('[data-tab=outputs]').click();
  const gif=page.waitForEvent('download');await app.getByRole('button',{name:'GIF',exact:true}).click();
  const g=await gif, gifBytes=require('node:fs').readFileSync(await g.path());
  assert.equal(g.suggestedFilename(),'film.gif');assert.equal(gifBytes.subarray(0,6).toString(),'GIF89a');
  assert.equal(gifBytes.readUInt16LE(6),64);
  await app.locator('#returnAtlas').click();
  await app.locator('#openCMRL').click();await waitReplay();
  await app.locator('#returnAtlas').click();await app.locator('#editorCMRL').click();
  assert.equal(await app.locator('#fname').textContent(),'film.tet');
  assert.match(await app.locator('#src').inputValue(),/\/>F/);
  await page.evaluate(()=>{location.hash='main:w'});await app.waitFor({state:'hidden'});
  await page.evaluate(()=>{location.hash='main:w@organism%3Atet'});await app.locator('#src').waitFor({state:'attached'});
  assert.match(await app.locator('#src').inputValue(),/\/>F/); // Draft has not been replaced by example.
  assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
  console.log('PASS',width,'tick 151 + exact magnitude, one Siteholon canvas, physical Compass drag, trace reopen, Vortex, GIF, route/draft lifecycle');
  await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
