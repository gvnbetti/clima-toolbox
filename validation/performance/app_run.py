"""A complete Room Clima run in the browser with the page's default inputs (headless Chrome through Playwright), to count
what one run computes: daylight variants, designs simulated (two years each), DIN 4108-2 checks and scenario runs, and
its wall time, as the page reports them. The page uses one worker less than the cores (one worker on two cores).
Usage: python3 app_run.py [chrome executable]   Output: WORK/performance/app_run.json"""
import sys, time, json, os, re, http.server, threading, functools
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from paths import WORK
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'room', 'build')
CHROME = sys.argv[1] if len(sys.argv) > 1 else '/usr/bin/google-chrome'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8769), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = b.new_page(viewport={'width': 1400, 'height': 1100})
    pg.goto('http://127.0.0.1:8769/index.html'); pg.wait_for_timeout(2000)
    inputs = pg.evaluate('''() => ({ climate: (document.querySelector('#wxsel') || {}).value || null, use: (document.querySelector('input[name=use]:checked') || {}).value || null,
        types: [...document.querySelectorAll('#types input:checked')].map((x) => x.value), facades: [...document.querySelectorAll('#ori input:checked')].map((x) => x.value),
        workers: navigator.hardwareConcurrency })''')
    pg.click('#run'); t0 = time.time(); txt = None
    while time.time() - t0 < 3600:
        pg.wait_for_timeout(5000); m = re.search(r'Run finished in [^<]*?workers?\.', pg.evaluate('document.body.textContent'))
        if m: txt = m.group(0); break
        if int(time.time() - t0) % 300 < 5: print(int(time.time() - t0), pg.inner_text('#status')[:160].replace('\n', ' '), flush=True)
    b.close()
srv.shutdown()
out = {'inputs': inputs, 'summary': txt, 'wall_s': time.time() - t0}
json.dump(out, open(os.path.join(WORK, 'performance', 'app_run.json'), 'w'), indent=1); print(json.dumps(out, indent=1))
