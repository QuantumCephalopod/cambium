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
    browser = pw.chromium.launch(executable_path=args.chromium,args=flags)
    for width,height in [(1250,800),(390,844)]:
        page = browser.new_page(viewport=dict(width=width,height=height),reduced_motion="reduce")
        errors = []
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.set_default_timeout(40000)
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
        page.wait_for_selector(".exports a")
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
