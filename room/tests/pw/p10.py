import sys, time, http.server, threading, functools
from playwright.sync_api import sync_playwright
root = sys.argv[1]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8768), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(viewport={'width': 1400, 'height': 1100})
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e) + ' ' + (e.stack or '')[:400]))
    pg.goto('http://127.0.0.1:8768/index.html'); pg.wait_for_timeout(1500)
    print('thr:', pg.inner_text('#blindthr'))
    pg.evaluate('''() => { document.querySelectorAll('#types input, #corners input').forEach((x) => { x.checked = x.value === 'cellular'; }); document.querySelector('#types').dispatchEvent(new Event('change', {bubbles:true})); }''')
    pg.click('#run'); t0 = time.time(); last = ''
    while time.time() - t0 < 560:
        pg.wait_for_timeout(5000); s = pg.inner_text('#status')
        if s != last: last = s
        if 'running' not in s.lower() and 'search' not in s.lower() and time.time() - t0 > 20 and not pg.is_disabled('#savres'): break  # 0.12.0: the facade panel sits in its own tab
    pg.wait_for_timeout(5000); n = pg.locator('#rtabs button').count()
    for k in range(2, n):
        pg.click(f'#rtabs button:nth-child({k})'); pg.wait_for_timeout(1500)
        t = pg.inner_text('body'); j = t.find('Cooling\n'); print('TAB', k, '|', pg.inner_text(f'#rtabs button:nth-child({k})'), '|', ' '.join(t[j:j+330].split()) if j >= 0 else '-')
    print('ERRORS', errs); b.close()
