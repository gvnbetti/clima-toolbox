"""Lighting electricity is in the delivered energy of every design, whichever way it was simulated: by the search, as a single change
asked for while the finer window sizes start, or set by hand. A short run: Mannheim, office, cellular room facing south, 5% steps.
Usage: python3 light.py [build folder] [chrome executable]"""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
CHROME = sys.argv[2] if len(sys.argv) > 2 else '/usr/bin/google-chrome'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
CHECK = '''() => { const st = App.state, bad = [], sizes = new Set(); let n = 0;
  App.audit.facList('cellular').forEach((a) => App.audit.facade('cellular', a).rows.forEach((r) => { n++; sizes.add(r.dz.wwr);
    const light = r.dl ? r.dl.light : null, rest = r.m.E - r.r.cool.qh / st.copH;
    if (!(light > 0) || rest < light - 0.01) bad.push([r.dz.wwr, r.dz.fixed, r.dz.shading, light, +rest.toFixed(2)]); }));
  return { n, sizes: [...sizes].sort(), bad }; }'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = b.new_page(viewport={'width': 1400, 'height': 1100}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/room/build/index.html'); pg.wait_for_timeout(1500)
    pg.evaluate('''() => { const only = (sel, keep) => document.querySelectorAll(sel).forEach((x) => { if (x.checked !== keep.includes(x.value)) x.click(); });
        only('#ori input', ['4']); only('#types input, #corners input', ['cellular']); only('#refwin', ['on']); document.querySelector('#run').click(); }''')
    done = '() => !App.state.running && App.state.refine && App.state.refine.phase === "done" && !App.audit.busy() && !App.audit.queueLen()'
    for _ in range(3): pg.wait_for_function(done, timeout=1500000); pg.wait_for_timeout(4000)
    r = pg.evaluate(CHECK); b.close()
srv.shutdown()
print(r['n'], 'designs, window sizes', r['sizes'], '; without lighting:', len(r['bad']), r['bad'][:8], '; page errors:', errs)
sys.exit(1 if r['bad'] or errs or len(r['sizes']) < 6 else 0)
