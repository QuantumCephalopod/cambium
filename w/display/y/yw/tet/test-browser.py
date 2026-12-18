"""Run against the built site. Supply its local URL and optional Chromium executable."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("url")
parser.add_argument("--chromium")
parser.add_argument("--software",action="store_true")
args = parser.parse_args()
owner = Path(__file__).parent
lock = json.loads((owner/"witness.lock.json").read_text())
with sync_playwright() as pw:
    flags = ["--no-proxy-server"]
    if args.software:
        flags.extend(["--disable-gpu","--disable-software-rasterizer"])
    else:
        flags.extend(["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    browser = pw.chromium.launch(executable_path=args.chromium,args=flags)
    for width,height in [(1250,800),(390,844)]:
        page = browser.new_page(viewport=dict(width=width,height=height),reduced_motion="reduce")
        errors = []
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.set_default_timeout(40000)
        # Observe the actual material uniforms before draw, independently of DOM readouts.
        page.add_init_script("""
        const proto=WebGL2RenderingContext.prototype, send=proto.uniform2fv;
        proto.uniform2fv=function(loc,values,...rest){
          const result=send.call(this,loc,values,...rest);
          if(values.length===8 && loc){
            const prog=this.getParameter(this.CURRENT_PROGRAM);
            const psi=this.getUniformLocation(prog,'psi[0]');
            if(psi){
              const data=n=>this.getUniform(prog,this.getUniformLocation(prog,n));
              const m=data('uModel');
              window.fieldWitness={psi:[0,1,2,3].flatMap(i=>Array.from(data('psi['+i+']'))),
                axes:[0,1,2,3].map(i=>Array.from(data('axes['+i+']')).map(Math.sign)),
                scale:Math.hypot(m[0],m[1],m[2])};
            }
          }
          return result;
        };
        """)
        page.goto(args.url+"#main:w")
        papers = '[data-resident="organism:papers"]'
        tet = '[data-resident="organism:tet"]'
        page.locator(papers+'[aria-current]').wait_for()
        page.wait_for_timeout(1000)
        page.locator(tet).click()
        page.wait_for_selector(".tet-lab textarea")
        assert page.url.endswith("#main:w@organism%3Atet")
        page.reload()
        page.locator(".tet-lab .run").click()
        page.wait_for_selector(".exports a",state="attached")
        panel=page.locator('.tet-field')
        panel.wait_for(timeout=9000)
        read=page.locator('.tet-readout')
        assert read.inner_text().startswith('a ·'),read.inner_text()
        assert 'W 1' in page.locator('.tet-values').inner_text()
        assert page.evaluate("SSSDisplayNavigation.GENES.join('')")=='wxzy'
        for name,value in [('nexta','Z 7'),('b','X -2'),('nextb','Z 14')]:
            page.locator('.step').click()
            assert read.inner_text().startswith(name+' ·')
            assert value in page.locator('.tet-values').inner_text()
        page.wait_for_timeout(800)
        canvas=page.locator('canvas[data-field-renderer]:visible').last
        assert not canvas.get_attribute('data-layer-error')
        print(width,canvas.get_attribute('data-field-renderer'),read.inner_text(),flush=True)
        gpu=canvas.get_attribute('data-field-renderer')=='webgl2'
        if not args.software:
            assert gpu, "WebGL2 required for shader witness"
        if gpu:
            before=page.evaluate("window.fieldWitness")
            # Native phase 180° has a tiny nonzero sine. Preserve it through f32 conversion.
            expected=page.evaluate('''async () => {
                const link=document.querySelector('[download="nextb.tetra"]');
                const v=new DataView(await (await fetch(link.href)).arrayBuffer());
                const start=62+v.getUint16(60,true)+24;
                return Array.from({length:8},(_,i)=>Math.fround(v.getFloat64(start+8*i,true)));
            }''')
            assert before['psi']==expected,before
            assert before['axes']==[[1,1,1],[-1,-1,1],[1,-1,-1],[-1,1,-1]]
        old=page.evaluate("JSON.stringify(SSSWorldView.orientation)")
        page.mouse.move(width*.5,height*.5)
        page.mouse.down()
        page.mouse.move(width*.62,height*.56,steps=6)
        page.mouse.up()
        page.wait_for_timeout(300)
        assert old!=page.evaluate("JSON.stringify(SSSWorldView.orientation)"),"background drag"
        page.locator('.closer').click()
        page.wait_for_timeout(600)
        assert read.inner_text().startswith('nextb ·')
        if gpu:
            page.wait_for_function('s=>window.fieldWitness.scale>s*1.08',arg=before['scale'])
            assert before['psi']==page.evaluate("window.fieldWitness.psi")
        page.locator('.wider').click()
        page.locator('.play').click()
        page.wait_for_function("document.querySelector('.tet-readout').textContent.startsWith('nextb ·')", timeout=12000)
        page.locator('.edit').click()
        files = page.locator(".exports a").evaluate_all("""async nodes=>{
            const entries=await Promise.all(nodes.map(async a=>{
                const data=await (await fetch(a.href)).arrayBuffer();
                const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
                return [a.download,Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')];
            }));
            return Object.fromEntries(entries);
        }""")
        assert files == lock["native_reference"],files
        version = page.evaluate("""async pkg=>await (await fetch(SSSDisplayRuntime.dependency(pkg,'VERSION.json'))).json()""",lock['package'])
        assert version['version']==lock['version']==json.loads((owner/'projection.json').read_text())['version']
        assert lock['source'].endswith('@'+version['source'])
        page.locator(".tet-lab textarea").fill("T@0.0:\nw 1°0!")
        page.wait_for_timeout(850)
        page.locator(papers).click()
        page.locator(papers+'[aria-current]').wait_for()
        assert page.url.endswith('#main:w')
        page.wait_for_timeout(900)
        page.go_back()
        page.wait_for_selector(".tet-lab textarea")
        assert page.locator(".tet-lab textarea").input_value()=="T@0.0:\nw 1°0!"
        page.go_forward()
        page.locator(papers+'[aria-current]').wait_for()
        assert not errors,errors
        print(width,'PASS shared w, direct arrival, five native outputs, draft and history',flush=True)
        page.close()
    browser.close()
