/* node test-lens.cjs <served Display URL> [chromium executable]
 * Set TET_CANVAS_2D=1 to exercise the Canvas 2D path. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const address=process.argv[2]||'http://127.0.0.1:8769/';
const canvas2d=process.env.TET_CANVAS_2D==='1';
const prefix='organism:tet|cmrl|';

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.argv[3]||undefined,
    args:canvas2d?['--disable-webgl']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    // Short landscape viewport where the glass used to cross the atlas.
    const page=await browser.newPage({viewport:{width:1277,height:599},reducedMotion:'reduce'});
    page.setDefaultTimeout(45000);
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    const app=page.locator('.tet-runner-site');
    const field=page.locator('[data-interlocutor="organism:tet"] > canvas.interlocutor-background');
    const tick=n=>app.locator('#ticksCMRL button').nth(n).click();
    await page.goto(address+'#main:w@organism%3Atet',{waitUntil:'domcontentloaded'});
    await app.locator('#openCMRL').waitFor();
    assert.equal(await field.getAttribute('data-field-renderer'),canvas2d?'canvas2d':'webgl2');
    const offers=()=>page.waitForFunction(prefix=>{
      const ids=SSSDisplayLens.resolveTargets().filter(t=>t.id.startsWith(prefix)&&!t.pending).map(t=>t.id);
      return new Set(ids).size===256;
    },prefix);
    await offers();
    const fit=await app.locator('.cmrl').evaluate(el=>{
      const rect=selector=>el.querySelector(selector).getBoundingClientRect();
      const {top,pocket}=SSSDisplayMembraneGrid.snapshot();
      const compass=document.getElementById('mini-instrument').getBoundingClientRect();
      const bar=rect('.bar'),panel=rect('.infoCMRL'),buttons=rect('.actionsCMRL');
      const tolerance=1/devicePixelRatio;
      return {
        navigation:bar.top>=top.bottom-tolerance&&bar.right<=pocket.left+tolerance,
        compass:compass.width>0&&compass.top>=top.bottom-tolerance&&compass.bottom<=pocket.bottom+tolerance&&
          compass.right<=pocket.right+tolerance&&pocket.right-compass.right<compass.left-pocket.left,
        actions:buttons.height>0&&buttons.top>=panel.top-tolerance&&buttons.bottom<=panel.bottom+tolerance&&
          buttons.bottom<=rect('.transportCMRL').top+tolerance&&rect('.transportCMRL').bottom<=innerHeight+tolerance
      };
    });
    assert.deepEqual(fit,{navigation:true,compass:true,actions:true});
    await app.locator('#findCMRL').click();
    const query=app.locator('#cmrlDialog input');
    await query.fill('163');await query.press('Enter');
    await app.locator('#mini').click();
    await tick(4);
    const checkReading=async(path,t)=>{
      await page.waitForFunction(id=>SSSDisplayLens.snapshot()?.lens.lock?.id===id,prefix+path);
      assert.match(await app.locator('#findCMRL').innerText(),/163\s*\/\s*Ort #90/);
      assert.match(await app.locator('#branchesCMRL button[aria-pressed=true]').innerText(),/163/);
      assert.equal(await app.getAttribute('data-tick'),String(t));
    };
    for(const path of [163,172]){
      // Pull the actual droplet beyond its grab threshold, then target the projected molecule.
      const {x,y,hx}=await page.evaluate(()=>SSSDisplayLens.snapshot().lens);
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x-hx/2,y);
      await page.waitForFunction(()=>SSSDisplayLens.snapshot().lens.held);
      const {cx,cy}=await page.evaluate(id=>SSSDisplayLens.resolveTargets().find(t=>t.id===id),prefix+path);
      await page.mouse.move(cx,cy,{steps:4});
      await page.waitForFunction(({cx,cy})=>{
        const {x,y,held}=SSSDisplayLens.snapshot().lens;
        return held&&Math.hypot(x-cx,y-cy)<=1/devicePixelRatio;
      },{cx,cy});
      await page.mouse.up();
      await checkReading(path,4);
    }

    // Sample the central area inside the real lens before and after a clock step.
    const clip=await page.evaluate(()=>{
      const {x,y,hx,hy}=SSSDisplayLens.snapshot().lens;
      return {x:x-hx/2,y:y-hy/2,width:hx,height:hy};
    });
    if(process.env.TET_SCREENSHOT_DIR)await page.screenshot({
      path:process.env.TET_SCREENSHOT_DIR+'/tet-lens-'+(canvas2d?'canvas':'gl')+'.png'
    });
    const first=await page.screenshot({clip});
    await tick(5);
    await checkReading(172,5);
    const next=await page.screenshot({clip});
    assert.ok(!first.equals(next),'visible lens interior should change with the atlas clock');
    await app.locator('#places').click();
    await offers();
    // In Orte the two paths now occupy the left and right halves of the same circle.
    await page.waitForFunction(prefix=>{
      const targets=SSSDisplayLens.resolveTargets();
      const [left,right]=[163,172].map(n=>targets.find(t=>t.id===prefix+n));
      return left?.cx<right?.cx&&Math.abs(left.cy-right.cy)<1/devicePixelRatio;
    },prefix);
    await checkReading(172,5);
    const renderErrors=await field.evaluate(el=>['layerError','foregroundError','frameError'].map(k=>el.dataset[k]).filter(Boolean));
    assert.deepEqual(renderErrors,[]);
    await app.locator('#kairos').click();
    await app.locator('#run').waitFor();
    await page.waitForFunction(prefix=>!SSSDisplayLens.resolveTargets().some(t=>t.id.startsWith(prefix))&&
      !SSSDisplayLens.snapshot()?.lens.lock?.id.startsWith(prefix),prefix);
    assert.deepEqual(errors,[]);
    console.log('PASS',canvas2d?'Canvas 2D':'WebGL','TET glass and compass, separate contacts 163/172, clock, mode and release');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
