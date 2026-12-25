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
    def sw(p):
        return [ (b.inner_text().replace('\n',' / '), b.get_attribute('aria-pressed'), b.get_attribute('class')) for b in pg.locator(f'button[data-p="{p}"]').all()]
    print('MANUAL shading', sw('shading')); print('MANUAL fixed', sw('fixed'))
    for v in ['n0']:
        pg.click(f'button[data-p="shading"][data-v="{v}"]'); pg.wait_for_timeout(2000)
        t=pg.inner_text('#v4fac'); print('manual after shading none: undefined' in t, t.count('undefined')); print(' '.join(t[:1500].split()))
    pg.click('button[data-m="opt"]'); pg.wait_for_timeout(2000)
    t=pg.inner_text('#v4fac'); j=t.find('Cold window'); print('COLD', ' '.join(t[j:j+600].split()) if j>=0 else 'none shown', flush=True)
    print('GLAZING', sw('uglass'), flush=True)
    pg.click('button[data-p="fixed"][data-v="none"]'); pg.wait_for_timeout(2000); print('MANUAL fixed none', sw('fixed'), 'undefined', pg.inner_text('#v4fac').count('undefined'), flush=True)
    pg.click('#rtabs button:nth-child(1)'); pg.wait_for_timeout(1500); ov=pg.inner_text('body'); print('OV cold flags', ov.count('cold window in winter'), flush=True)
    pg.click('#rtabs button:nth-child(4)'); pg.wait_for_timeout(1500)
    print('OPT at', round(time.time()-t0), flush=True); print('OPT shading', sw('shading'), flush=True)
    for p,v in [('fixed','none'),('shading','n1')]:
        t1=time.time()
        try:
            pg.click(f'button[data-p="{p}"][data-v="{v}"]', timeout=5000)
        except Exception as e: print('CLICK FAIL', p, v, str(e)[:200], flush=True); continue
        for k in range(12):
            pg.wait_for_timeout(2500)
            try: t=pg.inner_text('#v4fac', timeout=3000)
            except Exception as e: print('READ FAIL', str(e)[:100], flush=True); continue
            if 'earching' not in t: break
        print('AFTER', p, v, round(time.time()-t1), 's undefined:', t.count('undefined'), flush=True)
        j=t.find('Suggest optimum'); print('  ', ' '.join(t[j:j+500].split()), flush=True)
        i2=t.find('undefined')
        if i2>=0: print('  CTX', ' '.join(t[max(0,i2-300):i2+150].split()), flush=True)
        print('  shading', sw('shading'), 'fixed', sw('fixed'), flush=True)
    print('ERRORS', errs); b.close()
