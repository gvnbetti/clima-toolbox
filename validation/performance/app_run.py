"""A complete Room Clima run in the browser with the page's default inputs (headless Chrome through Playwright), to count
what one run computes: daylight variants, designs simulated (two years each), DIN 4108-2 checks and scenario runs, and
its wall time, as the page reports them. The page uses one worker less than the cores (one worker on two cores).
Usage: python3 app_run.py [chrome executable]   Output: WORK/performance/app_run.json
ORI=4 (0 north, 2 east, 4 south, 6 west; several separated by commas) and TYPES=cellular limit the run to these facades and rooms,
without corner rooms: app_run_4_cellular.json"""
import sys, time, json, os, re, http.server, threading, functools
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from paths import WORK
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CHROME = sys.argv[1] if len(sys.argv) > 1 else '/usr/bin/google-chrome'
ORI, TYPES = os.environ.get('ORI', ''), os.environ.get('TYPES', '')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = b.new_page(viewport={'width': 1400, 'height': 1100})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/room/build/index.html'); pg.wait_for_timeout(2000)
    if ORI or TYPES:
        for box, ok in (('ori', ORI or '0,2,4,6'), ('types', TYPES or 'cellular'), ('corners', '')):
            pg.evaluate("([b, ok]) => { document.querySelectorAll(`#${b} input`).forEach((x) => { x.checked = !x.disabled && ok.includes(x.value); }); document.getElementById(b).dispatchEvent(new Event('change')); }", [box, ok.split(',')]); pg.wait_for_timeout(200)
    inputs = pg.evaluate('''() => ({ climate: (document.querySelector('#wx option:checked') || {}).textContent || null, use: (document.querySelector('#useSeg button.on, #useSeg button[aria-pressed=true]') || {}).textContent || null,
        types: [...document.querySelectorAll('#types input:checked')].map((x) => x.value), facades: [...document.querySelectorAll('#ori input:checked')].map((x) => x.value), corners: [...document.querySelectorAll('#corners input:checked')].map((x) => x.value),
        workers: navigator.hardwareConcurrency })''')
    pg.evaluate("document.querySelector('#run').click()"); t0 = time.time(); txt = None
    while time.time() - t0 < 3600:
        pg.wait_for_timeout(1000); m = re.search(r'Run finished in \d.*?workers?\.', pg.evaluate("[...document.querySelectorAll('p.small')].map((x) => x.textContent).join(' | ')"))
        if m: txt = m.group(0); break
        if int(time.time() - t0) % 60 < 1: print(int(time.time() - t0), pg.evaluate("(document.querySelector('#status') || document.body).textContent")[:160].replace('\n', ' '), flush=True)
    b.close()
srv.shutdown()
out = {'inputs': inputs, 'summary': txt, 'wall_s': time.time() - t0}
json.dump(out, open(os.path.join(WORK, 'performance', 'app_run' + (f'_{ORI}' if ORI else '') + (f'_{TYPES}' if TYPES else '') + '.json'), 'w'), indent=1); print(json.dumps(out, indent=1))
