"""The report of a full run (#26): loads the example, makes the PDF report and the HTML report, and checks both.
and follows the link with the settings, for a bundled and for an own weather file.
Usage: python3 report.py [folder for report.pdf] [rerun]      needs Playwright for Python and Chrome or Chromium; one to three minutes
rerun: also runs the simulation again from the link and compares the results; about seven minutes more"""
import base64, functools, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[3]; OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(name, ok, info=''):
    print(('ok    ' if ok else 'FAIL  ') + name, '' if ok else info, flush=True); ok or fails.append(name)
with sync_playwright() as p:
    exe = next((c for c in ('/usr/bin/google-chrome', '/usr/bin/chromium') if pathlib.Path(c).exists()), None)
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox']); pg = b.new_page(viewport={'width': 1400, 'height': 1000}); errs, sent = [], []
    base = f'http://127.0.0.1:{srv.server_port}/'; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('request', lambda r: sent.append(r.url) if not r.url.startswith((base, 'data:', 'blob:')) else None)
    pg.goto(base + 'room/build/index.html'); pg.wait_for_timeout(1500); pg.click('#exrun'); pg.wait_for_function("!document.getElementById('savres').disabled", timeout=120000); pg.wait_for_timeout(2000)
    before = pg.evaluate("document.getElementById('ptop').innerText + document.getElementById('sideplace').innerText"); sent.clear()
    pg.evaluate("document.getElementById('ptpdf').click()"); pg.wait_for_function("document.getElementById('repframe') && !document.getElementById('ptpdf').disabled", timeout=600000)
    html = pg.evaluate("document.getElementById('repframe').srcdoc"); check('the page is as before the report', before == pg.evaluate("document.getElementById('ptop').innerText + document.getElementById('sideplace').innerText"))
    with pg.expect_download(timeout=600000) as d: pg.evaluate("document.getElementById('ptrep').click()")
    saved = pathlib.Path(d.value.path()).read_text(); strip = lambda h: re.sub(r'src="data:[^"]*"', '', h); check('HTML and PDF report say the same', strip(html) == strip(saved))
    text = re.sub(r'<[^>]+>', ' ', re.sub(r'<style>.*?</style>', '', strip(html), flags=re.S))
    for w in ('Inputs', 'Weather file', 'Targets', 'Priority', 'kg CO₂e/kWh', 'recommended design', 'Verdict', 'Carbon, 50 years', 'Clima Toolbox', 'Room Clima', 'This is an automatically generated report', 'Contents', 'Under other conditions', 'Other priorities', '(this report)'): check(f'the report holds "{w}"', w in text)
    bad = re.findall(r'.{20}(?:undefined|NaN|\[object|running…|testing…|Checking).{20}', text); check('no unfinished or missing values', not bad, bad[:4])
    n = html.count('<img '); check(f'{n} pictures, none empty', n > 0 and not re.search(r'<img src="(data:,)?"', html))
    r = b.new_page(); r.set_content(html); r.wait_for_timeout(500); r.pdf(path=str(OUT / 'report.pdf'), format='A4', margin={k: '12mm' for k in ('top', 'bottom', 'left', 'right')}); check('PDF written', (OUT / 'report.pdf').stat().st_size > 20000)
    # the table of priorities against the buttons of the page, facade by facade
    secs = re.findall(r'<section id="f-(\w+)-(\d)">(.*?)</section>', strip(html), flags=re.S); shown = {}
    for sc, a, t in secs:
        T = re.search(r'<table class="prio".*?</table>', t, flags=re.S)[0]; rows = {re.sub(r'<small>.*', '', h): re.findall(r'<td>(.*?)</td>', c, flags=re.S) for h, c in re.findall(r'<tr><th scope="row">(.*?)</th>(.*?)</tr>', T, flags=re.S)}
        check(f'{sc} {a}: every design has its room in 3D, no two alike', all(x.count('<svg') == 1 and len(x) > 1500 and 'NaN' not in x for x in rows['Room']) and len(set(rows['Room'])) > 1)
        for n, labs in enumerate(rows['Priority']):
            for lab in re.sub(r'</?b>| \(this report\)', '', labs).split('<br>'): shown[(lab, sc, a)] = [rows[k][n].replace(',', '') for k in ('Daylight', 'Overheating', 'Energy')]
    want, early = {}, {}; ALL = "App.state.types.flatMap((sc) => { const B = App.audit.buildResult(sc); return B.A.map((a) => { const r = B.best.per[a]; return [sc, String(a), r.m.S, r.m.C, r.m.E]; }); })"
    f = b.new_page(viewport={'width': 1400, 'height': 1000}); f.goto(base + 'room/build/index.html'); f.wait_for_timeout(1500); f.click('#exrun'); f.wait_for_function("!document.getElementById('savres').disabled", timeout=120000); f.wait_for_timeout(2000) # a page of its own, where nothing is calculated yet
    for i, lab in enumerate(f.evaluate("[...document.querySelectorAll('#ptseg button')].map((x) => x.textContent.trim())")):
        f.evaluate("(i) => document.querySelectorAll('#ptseg button')[i].click()", i); f.wait_for_timeout(400)
        for sc, a, S, C, E in f.evaluate(ALL): early[(lab, sc, a)] = [S, C, E]
        f.wait_for_function("App.state.types.every((sc) => { const B = App.audit.buildResult(sc); return B && !(B.rob && B.rob.wait); })", timeout=120000, polling=300); f.wait_for_timeout(500)
        for sc, a, S, C, E in f.evaluate(ALL): want[(lab, sc, a)] = [S, C, E]
    num = lambda t: float(re.search(r'[\d.]+', t)[0]); print(f'      {sum(early[k] != want[k] for k in want)} of {len(want)} designs change while the page tests how robust they are')
    off = [(k, want[k], shown.get(k)) for k in want if k not in shown or abs(num(shown[k][0]) - 100 * want[k][0]) > .51 or abs(num(shown[k][1]) - want[k][1]) > .51 or abs(num(shown[k][2]) - want[k][2]) > .051]; check(f'{len(want)} designs of the priorities as the buttons give them', want and not off, off[:4])
    check('every entry of the contents leads somewhere', all(f'id="{x}"' in html for x in re.findall(r'href="#([^"]+)"', html)) and html.count('href="#') > 3)
    # the link: same settings, no old names, nothing taken over that the app does not offer
    KEYS = ['use', 'region', 'model', 'cat', 'dims', 'wall', 'coolSet', 'fanW', 'blindCtl', 'blindRule', 'blinds', 'ori', 'corners', 'rot', 'types', 'allow', 'mode', 'refineWin', 'dlm', 'floor', 'copH', 'w', 'ceilCap', 'maxOut', 'limit', 'target', 'upper', 'dlT', 'grid', 'prio', 'robTol']
    READ = "(k) => JSON.stringify(k.map((x) => [x, App.state[x] == null || App.state[x] === false ? null : App.state[x]]))"; note = "document.getElementById('loadnote').hidden ? '' : document.getElementById('loadnote').textContent"
    link = re.search(r'href="(https://climatoolbox.org/room/build/#run=[^"]+)"', html)[1]; frag = link.split('#')[1]; print(f'      link of {len(link)} characters')
    def opened(f):
        q = b.new_page(viewport={'width': 1400, 'height': 1000}); q.on('pageerror', lambda e: errs.append(str(e))); q.goto(base + 'room/build/index.html#' + f); q.wait_for_timeout(1500); return q
    dec = lambda f: json.loads(base64.urlsafe_b64decode(f[4:] + '=' * (-len(f[4:]) % 4))); enc = lambda d: 'run=' + base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
    q = opened(frag); check('link: the same settings', q.evaluate(READ, KEYS) == pg.evaluate(READ, KEYS)); check('link: a note says what to do', 'Press Run to repeat it' in q.evaluate(note) and 'changed' not in q.evaluate(note), q.evaluate(note)); check('link: the plan shows the facades of the run', q.evaluate('JSON.stringify(App.state.plan.ori)') == pg.evaluate('JSON.stringify(App.state.ori)'))
    d = dec(frag); d['s'].update(use='school', dims=[7.2, 8.1, 3.2], prio='carbon', upper=30, rot=20, robTol=10, allow={'wwr': [0.35, 0.5]}, wall=0.4); s2 = opened(enc(d)); check('link: changed settings arrive', s2.evaluate("(({ use, dims, prio, upper, rot, robTol, allow, wall }) => JSON.stringify([use, dims, prio, upper, rot, robTol, allow, wall]))(App.state)") == '["school",[7.2,8.1,3.2],"carbon",30,20,10,{"wwr":[0.35,0.5]},0.4]' and s2.evaluate("document.getElementById('rw').value") == '7.2')
    for k, v in (('use', '<img src=x onerror=alert(1)>'), ('dims', [1e9, 5, 3]), ('types', ['x']), ('allow', {'wwr': ['a']}), ('__proto__x', 1)):
        d = dec(frag); d['s'][k] = v; t = opened(enc(d)); check(f'link: refuses a wrong value for {k}', 'could not be read' in t.evaluate(note)); t.close()
    epws = {k: next((ROOT / 'macro/data/epw').glob(f'*{k}*')) for k in ('Berlin', 'Cairo')}
    o = b.new_page(); o.goto(base + 'room/build/index.html'); o.wait_for_timeout(800); o.set_input_files('#file', str(epws['Berlin'])); o.wait_for_function("App.state.wxIdx > 0 && /Berlin/.test(App.state.wx.name)"); d = dec(frag); d['wx'] = [o.evaluate('App.state.wx.name'), o.evaluate('App.wxSum(App.state.wx)'), 0, 'my.epw']; d['s']['region'] = 'A'
    u = opened(enc(d)); check('own weather file: the app asks for it', 'open the same file (my.epw)' in u.evaluate(note)); u.set_input_files('#file', str(epws['Cairo'])); u.wait_for_timeout(1500); check('own weather file: another one is noticed', 'not the weather file' in u.evaluate(note), u.evaluate(note))
    u.set_input_files('#file', str(epws['Berlin'])); u.wait_for_timeout(1500); check('own weather file: the right one is recognised', 'This is the weather file' in u.evaluate(note) and u.evaluate(READ, ['region', 'model', 'dims']) == '[["region","A"],["model","na"],["dims",[4.05,5,3]]]', u.evaluate(note) + u.evaluate(READ, ['region', 'model', 'dims']))
    if 'rerun' in sys.argv:
        REC = """() => JSON.stringify(App.state.types.map((sc) => { const B = App.audit.buildResult(sc); return B.A.map((a) => [sc, a, B.best.per[a].dz, B.best.per[a].m.S, B.best.per[a].m.C, B.best.per[a].m.E]); }))"""
        q.click('#run'); q.wait_for_timeout(8000); done = "!document.getElementById('savres').disabled"; q.wait_for_function(done, timeout=1500000); q.wait_for_timeout(6000); q.wait_for_function(done, timeout=300000); check('rerun from the link: identical designs and results', q.evaluate(REC) == pg.evaluate(REC), q.evaluate(REC)[:900] + '\n' + pg.evaluate(REC)[:900])
    check('no page errors', not errs, errs[:3]); check('nothing sent to a server', not sent, sent[:3]); b.close()
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
