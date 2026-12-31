#!/usr/bin/env python3
"""Chromium SwiftShader WebGL2 witness for mobile ink beside docked glass.

Real browser layout and touch input are exercised; this does not establish
physical-device performance or offscreen GLES equivalence.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import json
import threading

from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--artifact',type=Path,required=True)
parser.add_argument('--out',type=Path,required=True)
args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(args.artifact.resolve())))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/index.html'
cases=[]
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for width,height in [(320,568),(390,844)]:
            for language in ('de','en'):
                page=browser.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=1,reduced_motion='reduce')
                errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
                stem=f'docked-{language}-{width}x{height}'
                try:
                    page.goto(base+f'?lang={language}#main:overview',wait_until='domcontentloaded')
                    page.wait_for_function('window.SSSDisplayRuntime?.state.activeIds.includes("organism:philosophy") && document.getElementById("tetra-fold").dataset.fold==="open"',timeout=180000)
                    page.evaluate('document.fonts.ready')
                    page.wait_for_function('''()=>{const d=SSSDisplayLens.snapshot()?.lens,c=document.querySelector('[data-interlocutor="organism:philosophy"] .interlocutor-background');return d?.docked&&d.attached&&!d.lock&&c?.dataset.fieldRenderer==='webgl2'&&Number(c.dataset.glass)>0&&document.querySelectorAll('[data-interlocutor="organism:philosophy"] .field-body-label:not([hidden])').length===8}''',timeout=180000)
                    # Allow resize-observed labels to be placed with the
                    # same actual lens geometry used by the optical pass.
                    page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
                    labels=page.locator('[data-interlocutor="organism:philosophy"] .field-body-label:not([hidden])')
                    assert labels.count()==8
                    assert labels.evaluate_all("els=>els.every(e=>getComputedStyle(e).pointerEvents==='none')")
                    paper=labels.filter(has_text='Papers').first
                    paper.focus()
                    page.wait_for_function("getComputedStyle(document.activeElement).opacity==='1'")
                    box=paper.bounding_box()
                    assert box and box['height']>=43
                    assert labels.evaluate_all("els=>els.filter(e=>getComputedStyle(e).pointerEvents==='auto').length===1")
                    drop=page.evaluate('SSSDisplayLens.snapshot()?.lens')
                    if drop and drop['docked']:
                        assert abs(box['x']+box['width']/2-drop['x'])>drop['boundX'] or abs(box['y']+box['height']/2-drop['y'])>drop['boundY']
                    paper.tap()
                    page.wait_for_function('SSSDisplayRuntime.state.activeAddress==="w" && document.getElementById("tetra-fold").dataset.fold==="open"',timeout=180000)
                    slot=page.locator('#display-ascent').bounding_box();page.touchscreen.tap(slot['x']+slot['width']/2,slot['y']+slot['height']/2)
                    page.wait_for_function('SSSDisplayRuntime.state.activeAddress==="" && document.getElementById("tetra-fold").dataset.fold==="open"',timeout=180000)
                    assert not errors,(stem,errors)
                    cases.append({'viewport':[width,height],'language':language,'backend':'webgl2','drop':drop})
                    print('PASS',stem,flush=True)
                except Exception:
                    page.screenshot(path=str(args.out/(stem+'-FAILED.png')))
                    raise
                finally:page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
    (args.out/'docked-glass.json').write_text(json.dumps({'scope':__doc__,'cases':cases},indent=2)+'\n')
print(json.dumps({'status':'PASS','cases':len(cases)}))
