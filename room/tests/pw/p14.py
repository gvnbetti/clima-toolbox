import sys, time, http.server, threading, functools
from playwright.sync_api import sync_playwright
root = sys.argv[1]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8768), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(viewport={'width': 1400, 'height': 1100}); pg.set_default_timeout(8000)
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e) + ' ' + (e.stack or '')[:400]))
    pg.goto('http://127.0.0.1:8768/index.html'); pg.wait_for_timeout(1500)
    print('thr:', pg.inner_text('#blindthr'))
    pg.evaluate('''() => { document.querySelectorAll('#types input, #corners input').forEach((x) => { x.checked = x.value === 'cellular'; }); document.querySelector('#types').dispatchEvent(new Event('change', {bubbles:true})); }''')
    pg.click('#run'); t0 = time.time(); last = ''
    while time.time() - t0 < 400:
        pg.wait_for_timeout(5000); s = pg.inner_text('#status')
        if s != last: last = s
        if 'running' not in s.lower() and 'search' not in s.lower() and time.time() - t0 > 20 and not pg.is_disabled('#savres'): break  # 0.12.0: the facade panel sits in its own tab
    pg.wait_for_timeout(5000); print('RUN DONE', round(time.time()-t0), flush=True); pg.click('#rtabs button:nth-child(4)'); pg.wait_for_timeout(1500)
    def dsel():
        return [' '.join(b.inner_text().split()) for b in pg.locator('#v4fac .dsel button').all()]
    def energy():
        t=pg.inner_text('#v4fac'); k=t.find('Energy\n'); d=t.find('Delivered energy'); return ' '.join(t[k:k+40].split()), ' '.join(t[d:d+90].split())
    print('PRIO', pg.inner_text('#ptseg').replace('\n',' | '), flush=True)
    print('BUTTONS balanced', dsel(), flush=True); print('ENERGY', energy(), flush=True)
    for k in range(2, pg.locator('#rtabs button').count()):
        pg.click(f'#rtabs button:nth-child({k})'); pg.wait_for_timeout(1200); print('TAB', k, energy(), flush=True)
    pg.click('#rtabs button:nth-child(4)'); pg.wait_for_timeout(1200)
    pg.click('#ptseg button[data-k="carbon"]'); pg.wait_for_timeout(3000)
    print('NOTE', pg.inner_text('#ptnote'), flush=True); print('BUTTONS carbon', dsel(), flush=True)
    t=pg.inner_text('#v4fac'); k=t.find('Carbon, '); print('CARBON row', ' '.join(t[k:k+60].split()), flush=True)
    pg.click('#ptseg button[data-k="balanced"]'); pg.wait_for_timeout(3000); t=pg.inner_text('#v4fac'); k=t.find('Carbon, '); print('CARBON row balanced', ' '.join(t[k:k+60].split()), flush=True)
    print('ERRORS', errs); b.close()
