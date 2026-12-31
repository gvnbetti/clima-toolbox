"""Which actions would be counted (#109): serves the repository under https://climatoolbox.org inside a test browser, presses the buttons
and lists what the counter script would send. Nothing reaches GoatCounter: the sending function is replaced and its address blocked.
Usage: python3 shared/count_test.py [run]      needs Playwright for Python and Chrome or Chromium; one to three minutes
run: also runs a simulation in Room; some minutes more"""
import mimetypes, pathlib, sys
from urllib.parse import parse_qs, unquote, urlparse
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]; fails = []
def check(name, ok, info=''):
    print(('ok    ' if ok else 'FAIL  ') + name, '' if ok else info, flush=True); ok or fails.append(name)
def serve(route):
    f = (ROOT / unquote(urlparse(route.request.url).path).lstrip('/')).resolve(); f = f / 'index.html' if f.is_dir() else f
    if f.is_file() and f.is_relative_to(ROOT): route.fulfill(status=200, body=f.read_bytes(), content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
    else: route.fulfill(status=404, body='')
ALLOWED = {'p', 'r', 't', 'e', 's', 'b', 'rnd'}
with sync_playwright() as p:
    exe = next((c for c in ('/usr/bin/google-chrome', '/usr/bin/chromium') if pathlib.Path(c).exists()), None)
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    def page(path, block=False):
        c = b.new_context(viewport={'width': 1400, 'height': 1000}, accept_downloads=True); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
        c.route('**/*', lambda r: serve(r) if r.request.url.startswith('https://climatoolbox.org/') and not (block and 'goatcounter' in r.request.url) else r.continue_() if r.request.url.startswith(('data:', 'blob:')) else r.abort())
        g.add_init_script("window.__sent = []; navigator.sendBeacon = (u) => { window.__sent.push(String(u)); return true; }; window.print = () => {};")
        g.goto('https://climatoolbox.org/' + path); g.wait_for_timeout(2500); return g
    def events(g):
        q = [parse_qs(urlparse(u).query) for u in g.evaluate('window.__sent')]
        check('only the fields of a page view are sent', all(set(x) <= ALLOWED for x in q), q)
        return [x['p'][0] for x in q if x.get('e') == ['true']]
    def expect(app, g, want):
        got = events(g); check(f'{app}: {", ".join(want)}', got == want, got); check(f'{app}: one page view', sum('e=true' not in u for u in g.evaluate('window.__sent')) == 1); check(f'{app}: no script errors', not g.errs, g.errs[:3])
    def export(g, kinds=('svg', 'csv')):
        for k in kinds:
            with g.expect_download(timeout=60000): g.evaluate("(k) => [...document.querySelectorAll(`[data-exp=${k}]`)].find((x) => x.getClientRects().length || x.closest('details')).click()", k)
            g.wait_for_timeout(500)
    g = page('map/index.html'); g.evaluate("document.addEventListener('click', (e) => e.preventDefault())")
    for a in g.query_selector_all('#open a'): a.evaluate('(x) => x.click()')
    expect('Map', g, ['map-open-' + x for x in ('morph', 'compare', 'macro', 'micro', 'room')])
    epw = str(next((ROOT / 'macro/data/epw').glob('*Berlin*')))
    for app, path in (('Macro', 'macro/index.html'), ('Micro', 'micro/index.html'), ('Compare', 'compare/index.html'), ('Budget', 'budget/index.html')):
        g = page(path)
        if not g.evaluate("!!document.querySelector('[data-exp=svg]')"):
            if app == 'Compare':
                for k in 'AB': g.evaluate("(k) => [...document.querySelectorAll(`[data-pick=${k}]`)].at(k === 'A' ? 0 : -1).click()", k); g.wait_for_timeout(2500)
                g.evaluate("[...document.querySelectorAll('button')].find((x) => /^Compare .+ and /.test(x.textContent.trim())).click()")
            else: g.query_selector('input[type=file]').set_input_files(epw)
            g.wait_for_function("!!document.querySelector('[data-exp=svg]')", timeout=60000); g.wait_for_timeout(2500)
        export(g); expect(app, g, [f'{app.lower()}-export-{k}' for k in ('svg', 'csv')])
    g = page('morph/index.html'); g.query_selector('input[type=file]').set_input_files(epw); g.wait_for_timeout(2500); g.evaluate("document.querySelector('#futSeg button[data-v=\"2\"]').click()"); g.wait_for_timeout(2500)
    with g.expect_download(timeout=60000): g.evaluate("document.getElementById('dlBtn').click()")
    expect('Morph', g, ['morph-file-saved'])
    g = page('room/build/index.html'); g.click('#exrun'); g.wait_for_function("!document.getElementById('savres').disabled", timeout=120000); g.wait_for_timeout(2000)
    with g.expect_download(timeout=60000): g.evaluate("document.getElementById('savres').click()")
    g.wait_for_timeout(800); g.evaluate("document.getElementById('ptrep').click()"); g.wait_for_function("document.getElementById('repframe') && !document.getElementById('ptrep').disabled", timeout=600000)
    want = ['room-example-opened', 'room-results-saved', 'room-report-pdf']
    if 'run' in sys.argv:
        g.evaluate("document.getElementById('run').click()"); g.wait_for_timeout(8000); g.wait_for_function("!document.getElementById('savres').disabled", timeout=2400000); g.wait_for_timeout(3000); want += ['room-run-started', 'room-run-finished']
    expect('Room', g, want)
    g = page('budget/index.html', block=True); export(g, ('svg',)); check('with the counter blocked the apps work as before', not g.errs and not g.evaluate('window.__sent'), g.errs[:3])
    b.close()
print('ALL PASS' if not fails else f'{len(fails)} FAILED'); sys.exit(bool(fails))
