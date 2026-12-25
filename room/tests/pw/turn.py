"""The building turned from true north. In the browser: the plan and its field, sides and corners; a run at 45° whose north side must give the
same rooms as a facade at azimuth 45° in the engine; labels; a saved file loaded again, and files from before the plan could be turned.
Usage: python3 turn.py [folder of the repository] [chrome executable]"""
import functools, http.server, io, json, os, sys, tempfile, threading, zipfile
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
CHROME = sys.argv[2] if len(sys.argv) > 2 else '/usr/bin/google-chrome'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def check(what, ok, more=''):
    print('ok  ' if ok else 'FAIL', what, more if not ok else ''); (ok or bad.append(what))
with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); errs = []
    def page():
        g = b.new_page(viewport={'width': 1400, 'height': 1600}); g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto(f'http://127.0.0.1:{srv.server_port}/room/build/index.html'); g.wait_for_timeout(1200); return g
    plan = lambda g: g.evaluate('App.state.plan')
    note = lambda g: g.inner_text('#orinote')
    g = page(); g.click('#s_build summary')
    check('starts as before: four sides, four corners, not turned', plan(g) == {'rot': 0, 'ori': [0, 2, 4, 6], 'corners': [0, 2, 4, 6], 'one': True, 'top': False} and note(g).startswith('8 rooms'), plan(g))
    g.fill('#brot', '80'); g.press('#brot', 'Tab'); check('an angle out of range is refused', plan(g)['rot'] == 0 and g.inner_text('#broterr') != '')
    g.fill('#brot', '44'); g.press('#brot', 'Tab'); g.click('#brotp'); check('field and + button', plan(g)['rot'] == 45, plan(g))
    g.click('#ori input[value="2"]'); check('a side left out takes its two corners along', note(g).startswith('5 rooms') and g.is_disabled('#corners input[value="0"]'), note(g))
    g.click('#ori input[value="2"]'); check('and brings them back', note(g).startswith('8 rooms'), note(g))
    for a in ('2', '4', '6'): g.click(f'#ori input[value="{a}"]')
    check('one side: one room', note(g).startswith('1 room '), note(g))
    done = '() => !App.state.running && !App.audit.busy() && !App.audit.queueLen()'
    g.evaluate("document.querySelector('#run').click()")
    for _ in range(3): g.wait_for_function(done, timeout=1500000); g.wait_for_timeout(4000)
    R = g.evaluate('''() => { const F = App.audit.facade('cellular', 0), D = [...document.querySelectorAll('#ovcards b')].map((x) => x.textContent);
      let n = 0, off = 0; F.rows.slice(0, 40).forEach((r) => { const e = Sweep.runCombo(App.state.ctx, Object.assign({ scenario: 'cellular', azimuth: 45, supply: 'outdoor' }, r.dz), 'heat').heat; n++; if (Math.abs(e.qh - r.r.heat.qh) > 0.051) off++; });
      return { n, off, names: D, label: App.audit.orientLabel('cellular', 0), best: F.best.dz, light: F.best.dl.light }; }''')
    check('the rooms were simulated at azimuth 45°', R['n'] == 40 and R['off'] == 0, R)
    check('names carry the angle', R['label'] == 'N 45°' and any('North, 45°' in x for x in R['names']), R['names'])
    g.evaluate("document.querySelectorAll('details.set').forEach((d) => { d.open = true; })"); g.evaluate("App.state.inFold && document.querySelector('#ptin').click()")
    g.fill('#brot', '10'); g.press('#brot', 'Tab')
    check('turning the plan after a run leaves the results as they are', g.evaluate("App.audit.orientLabel('cellular', 0)") == 'N 45°' and plan(g)['rot'] == 10)
    g.wait_for_function("!document.querySelector('#savres').disabled", timeout=60000)
    with g.expect_download() as d: g.evaluate("document.querySelector('#savres').click()")
    f = os.path.join(tmp, 'r.zip'); d.value.save_as(f); doc = json.loads(zipfile.ZipFile(f).read('results.json'))
    check('the file keeps the angle of the run', doc['st']['rot'] == 45 and 'plan' not in doc['st'], doc['st'].get('rot'))
    def load(change):
        o = json.loads(json.dumps(doc)); change(o['st']); q = os.path.join(tmp, 'o.zip')
        with zipfile.ZipFile(q, 'w') as z: z.writestr('results.json', json.dumps(o))
        h = page(); h.set_input_files('#loadfile', q); h.wait_for_timeout(5000); return h
    h = load(lambda s: None); check('loaded again', h.evaluate("App.audit.orientLabel('cellular', 0)") == 'N 45°' and plan(h)['rot'] == 45, plan(h))
    def old(s): [s.pop(k) for k in ('rot', 'corners')]
    h = load(old); check('a file from before: not turned', h.evaluate("App.audit.orientLabel('cellular', 0)") == 'N' and plan(h)['rot'] == 0, plan(h))
    def diag(s): old(s); s['ori'] = [1]; s['fac']['cellular'] = [None, s['fac']['cellular'][0]]; [v.__setitem__(slice(None), [None, v[0]]) for v in s['dl']['cellular'].values()]
    h = load(diag); check('a file with a diagonal facade: shown as NE, inputs turned by 45°', h.evaluate("App.audit.orientLabel('cellular', 1)") == 'NE' and plan(h)['rot'] == 45 and plan(h)['ori'] == [0] and h.evaluate("!!App.audit.facade('cellular', 1)"), plan(h))
    check('no page errors', not errs, errs); b.close()
srv.shutdown(); sys.exit(1 if bad else 0)
