"""Measure first use of a published Reef in a fresh Chromium process per sample.

Serve either public artifact with the same shared throughput, gzip level and
per-request delay. A real pointer enters the Reef and pauses a populated scene.
The optional historical seek asserts facts specific to the December 4, 2026
archive. On another publication use --full-seeks none to compare cold entry.
"""
import argparse, gzip, json, mimetypes, os, shutil, threading, time, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser()
args.add_argument('artifact',type=Path)
args.add_argument('output',type=Path)
args.add_argument('--runs',type=int,default=3)
args.add_argument('--mode',choices=['both','overview','direct'],default='both')
args.add_argument('--webgl',action='store_true')
args.add_argument('--chromium',default=os.getenv('CHROMIUM') or shutil.which('chromium'))
args.add_argument('--full-seeks',choices=['all','first','none'],default='first')
args.add_argument('--round-start',type=int,default=1)
args.add_argument('--mbps',type=float,default=12.0)
args.add_argument('--rtt-ms',type=float,default=50.0)
args.add_argument('--reduced-motion',action='store_true')
a=args.parse_args()
a.artifact=a.artifact.resolve()
a.output.mkdir(exist_ok=True,parents=True)

class Link:
    def __init__(self):
        self.cursor=0
        self.lock=threading.Lock()
        self.requests=[]
        self.entries={}
    def preload(self,file):
        relative='/'+file.relative_to(a.artifact).as_posix()
        if relative in self.entries: return
        data=file.read_bytes()
        mtype=mimetypes.guess_type(str(file))[0] or 'application/octet-stream'
        encoded=relative.endswith(('.html','.js','.mjs','.json','.css','.svg','.txt'))
        self.entries[relative]=(gzip.compress(data,compresslevel=6,mtime=0) if encoded else data,len(data),encoded,mtype)
    def tx(self,size):
        with self.lock:
            self.cursor=max(time.monotonic(),self.cursor)+size/(a.mbps*1e6/8)
            deadline=self.cursor
        delay=deadline-time.monotonic()
        if delay>0: time.sleep(delay)

link=Link()
for file in [a.artifact/'index.html',*(a.artifact/'assets').rglob('*')]:
    if file.is_file(): link.preload(file)
releases=sorted(d.name for d in (a.artifact/'assets').iterdir() if d.is_dir())
class Handler(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def do_GET(self):
        path=urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if path=='/': path='/index.html'
        if path not in link.entries:
            f=(a.artifact/path[1:]).resolve()
            if f.is_relative_to(a.artifact) and f.is_file(): link.preload(f)
            else:
                self.send_error(404)
                return
        data,raw,encoded,mtype=link.entries[path]
        event={'path':path,'start':time.monotonic(),'sent':0,'raw':raw,'body':len(data)}
        link.requests.append(event)
        time.sleep(a.rtt_ms/1000)
        self.send_response(200);self.send_header('Content-type',mtype)
        self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(data)))
        if encoded:self.send_header('Content-Encoding','gzip')
        self.end_headers()
        try:
            for i in range(0,len(data),32768):
                end=min(i+32768,len(data));link.tx(end-i)
                self.wfile.write(data[i:end])
                event['sent']=end
        except (BrokenPipeError,ConnectionResetError):
            event['aborted']=True
        event['end']=time.monotonic()
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/?lang=de#main:'
INIT="""window.cbCold={click:null,ready:null,paused:null,foldEvents:[]};new MutationObserver(records=>{for(const r of records){if(r.attributeName==='data-fold'&&r.target.id==='tetra-fold')cbCold.foldEvents.push([r.target.dataset.fold,performance.now()]);}}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-fold']});document.addEventListener('click',e=>{
if(e.target.closest('.field-body-label')?.textContent==='Crawlerbait'&&cbCold.click===null)cbCold.click=performance.now();
if(e.target.closest('button')?.textContent==='Pause')cbCold.paused=performance.now();
},true);
function cbPoll(t){
 const field=window.SSSDisplayRuntime?.fields.get('organism:crawlerbait');
 const optics=field?.canvas.dataset.opticalBodies;
 if(cbCold.ready===null && window.SSSDisplayRuntime?.state.activeIds.includes('organism:crawlerbait') &&
 document.querySelector('#tetra-fold')?.dataset.fold==='open' && +field?.canvas.dataset.visibleCells>0 &&
 optics && JSON.parse(optics).alive>0 && JSON.parse(optics).represented>0 &&
 document.querySelector('.crawlerbait-scrub')?.getBoundingClientRect().width>0 &&
 document.querySelector('.crawlerbait-clock')?.textContent?.includes('UTC')){
  requestAnimationFrame(()=>{cbCold.ready??=performance.now()}) // first form survives a paint.
 }
 if(cbCold.ready===null)requestAnimationFrame(cbPoll)
}requestAnimationFrame(cbPoll);"""
def field(p):
    return p.evaluate("""()=>{let f=SSSDisplayRuntime.fields.get('organism:crawlerbait');return {canvas:{...f.canvas.dataset},clock:document.querySelector('.crawlerbait-clock')?.textContent,scrub:document.querySelector('.crawlerbait-scrub')?.value,marks:{...cbCold}}}""")
def network(after):
    events=link.requests[after:]
    return {'request_count':len(events),'all_gzip_or_identity_body_bytes_sent':sum(e['sent'] for e in events),'nonzero':sum(e['sent']>0 for e in events),
        'owner_requests':[{'file':e['path'].split('/')[-1],'sent':e['sent'],'raw':e['raw'],'body':e['body']} for e in events if 'crawlerbait' in e['path']]}
def test(pw,route,run,seek):
    opts=['--no-sandbox','--disable-dev-shm-usage']
    if not a.webgl:opts+=['--disable-webgl']
    else: opts+=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
    browser=pw.chromium.launch(executable_path=a.chromium,args=opts)
    ctx=browser.new_context(viewport={'width':1280,'height':800},device_scale_factor=1,locale='de-DE',service_workers='block',reduced_motion='reduce' if a.reduced_motion else 'no-preference')
    p=ctx.new_page(); p.set_default_timeout(60000)
    cdp=ctx.new_cdp_session(p);cdp.send('Network.enable');cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
    p.add_init_script(INIT)
    errors=[]; p.on('pageerror',lambda e: errors.append(str(e)))
    origin=len(link.requests)
    measured=origin
    record={'run':run,'route':route,'browser':browser.version,'asset_releases':releases,'webgl':a.webgl,'reduced_motion':a.reduced_motion,'mbps':a.mbps,'server_delay_ms':a.rtt_ms}
    try:
        if route=='overview':
            p.goto(base+'overview',wait_until='commit')
            target=p.locator('.field-body-label').filter(has_text='Crawlerbait')
            target.wait_for(state='visible')
            p.wait_for_function("document.querySelector('#tetra-fold')?.dataset.fold==='open'")
            # A real pointer hits the visible face label. Verify the topmost element before
            # sending input because the world label drifts with its projected body.
            contact=target.evaluate('''el=>{const r=el.getBoundingClientRect();
                for (const [u,v] of [[.5,.5],[.25,.25],[.75,.75],[.75,.25],[.25,.75]]){
                 const x=r.x+r.width*u,y=r.y+r.height*v;
                 if(el.contains(document.elementFromPoint(x,y)))return [x,y]}
                return null}''')
            assert contact is not None, 'Opening body has no reachable screen contact'
            measured=len(link.requests)
            p.mouse.click(*contact)
            p.wait_for_function('cbCold.click!==null',timeout=8000)
            record['native_click_at']=contact
        else:p.goto(base+'y',wait_until='commit')
        p.wait_for_function('cbCold.ready!==null',polling=20)
        ready=field(p)
        record['network_at_ready']=network(measured)
        pause=p.get_by_role('button',name='Pause',exact=True)
        pause.click()
        p.get_by_role('button',name='Weiter',exact=True).wait_for(state='visible')
        frozen=field(p)
        pauseTime=frozen['marks']['paused']
        assert pauseTime is not None
        record['network_at_pause']=network(measured)
        record['whole_visit_at_pause']=network(origin)
        offset=frozen['marks']['click'] if route=='overview' else 0
        record.update(ready_ms=round(ready['marks']['ready']-offset,1),
            successful_pause_ms=round(pauseTime-offset,1),entry_state=ready['canvas'],entry_clock=ready['clock'])
        record['nav_to_ready_ms']=round(ready['marks']['ready'],1)
        record['nav_to_pause_ms']=round(pauseTime,1)
        record['nav_to_crawler_click_ms']=round(offset,1)
        p.wait_for_timeout(350)
        paused=field(p)
        assert abs(float(paused['canvas']['replayTime'])-float(frozen['canvas']['replayTime']))<1.1,(frozen,paused)
        record['paused_replay_time']=paused['canvas']['replayTime']
        record['fold_events_ms']=[[v,round(t-offset,1)] for v,t in frozen['marks']['foldEvents'] if t>=offset]
        record['server_readiness']=[{'file':e['path'].split('/')[-1],'body':e['body']} for e in link.requests[measured:]]

        if seek:
            scrub=p.locator('.crawlerbait-scrub')
            # Normal input event; binary slider range 0..1000. November is well beyond entry.
            t=time.perf_counter();sw=len(link.requests);scrub.fill('900')
            p.wait_for_function("""()=>{const f=SSSDisplayRuntime.fields.get('organism:crawlerbait');
                return document.querySelector('.crawlerbait-clock')?.textContent?.includes('2026-11-26') &&
                    JSON.parse(f.canvas.dataset.opticalBodies).alive===149 && JSON.parse(f.canvas.dataset.opticalBodies).represented===149}""")
            record['seek_ms']=round((time.perf_counter()-t)*1000,1)
            later=field(p)
            record['seek_clock']=later['clock'];record['seek_optics']=later['canvas'].get('opticalBodies');record['seek_network']=network(sw)
            p.get_by_role('button',name='Weiter',exact=True).wait_for(state='visible')
            sw2=len(link.requests);scrub.fill('950')
            p.wait_for_function("""prev=>!document.querySelector('.crawlerbait-clock').textContent.includes(prev)
                && +SSSDisplayRuntime.fields.get('organism:crawlerbait').canvas.dataset.replayTime>0""",arg=later['clock'])
            p.wait_for_timeout(200)
            record['second_seek_clock']=field(p)['clock'];record['second_seek_network']=network(sw2)
        record['page_errors']=errors;assert not errors,errors
    except Exception as e:
        try: record.update(failure=str(e),extra=p.evaluate("()=>({location:location.href,marks:window.cbCold,buttonNames:[...document.querySelectorAll('button')].map(e=>e.textContent).slice(-35),fold:document.querySelector('#tetra-fold')?.dataset.fold,active:window.SSSDisplayRuntime?.state.activeIds,canvas:window.SSSDisplayRuntime?.fields.get('organism:crawlerbait')?.canvas.dataset})"),network=network(measured))
        except:record.update(failure=str(e))
        raise
    finally:
        (a.output/f'{route}-{run}.json').write_text(json.dumps(record,indent=2))
        print(json.dumps({k:record.get(k) for k in ['route','run','ready_ms','successful_pause_ms','seek_ms','failure']},ensure_ascii=False),flush=True)
        ctx.close();browser.close()
try:
 with sync_playwright() as pw:
    for r in range(a.round_start,a.round_start+a.runs):
        for route in (['overview','direct'] if a.mode=='both' else [a.mode]):
            test(pw,route,r,a.full_seeks=='all' or (a.full_seeks=='first' and r==a.round_start))
finally:
 server.shutdown();server.server_close()
