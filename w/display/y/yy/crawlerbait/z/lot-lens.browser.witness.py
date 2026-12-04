"""Read the static lot-lens.witness.cjs packets through a real browser over HTTP.

Usage: python lot-lens.browser.witness.py <packet-dir> [chromium-executable]
The full reference window used for the assertion stays outside the browser.
"""
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright


class PacketHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/':
            self.send_response(200)
            self.send_header('Content-Type', 'text/html')
            self.end_headers()
            self.wfile.write(b'<!doctype html><title>Crawlerbait lens transport witness</title>')
        else:
            super().do_GET()

    def log_message(self, *_):
        pass


READ = """async key => {
  const read = async suffix => {
    const response = await fetch('/' + key + '-' + suffix + '.bin');
    if (!response.ok) throw Error(response.statusText);
    return new Uint8Array(await response.arrayBuffer());
  };
  const entry = await read('entry');
  const detail = await read('w-detail');
  const slot = 9 * 8;
  const inner = new Uint8Array(21 * slot);
  // w is the first constituent. It and its four constituents are already here.
  inner.set(entry.subarray(slot, 2 * slot), 0);
  inner.set(entry.subarray(5 * slot, 9 * slot), slot);
  inner.set(detail, 5 * slot);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', inner));
  return {entry:entry.byteLength, detail:detail.byteLength,
          sha256:[...digest].map(x => x.toString(16).padStart(2, '0')).join('')};
}"""

if __name__ == '__main__':
    directory = Path(sys.argv[1]).resolve()
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(PacketHandler, directory=directory))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=sys.argv[2] if len(sys.argv) > 2 else None,
                                         args=['--no-sandbox'])
            for key in ('before', 'after', 'latest'):
                page = browser.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                requests = []
                page.on('request', lambda req: requests.append(req.url.rsplit('/', 1)[-1]))
                result = page.evaluate(READ, key)
                expected = sha256((directory / (key + '-w-check.bin')).read_bytes()).hexdigest()
                assert result['sha256'] == expected
                assert (result['entry'], result['detail']) == (1512, 1152)
                assert requests == [key + '-entry.bin', key + '-w-detail.bin']
                print(json.dumps({'frame': key, 'requests': requests, **result}))
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
