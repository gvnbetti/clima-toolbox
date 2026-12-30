"""The report of a full run (#26): loads the example, makes the PDF report and the HTML report, and checks both.
Usage: python3 report.py [folder for report.pdf]      needs Playwright for Python and Chrome or Chromium; one to three minutes"""
import functools, http.server, pathlib, re, sys, threading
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
    for w in ('Inputs', 'Weather file', 'Targets', 'Priority', 'kg CO₂e/kWh', 'recommended design', 'Verdict', 'Carbon, 50 years', 'Clima Toolbox'): check(f'the report holds "{w}"', w in text)
    bad = re.findall(r'.{20}(?:undefined|NaN|\[object|running…|testing…|Checking).{20}', text); check('no unfinished or missing values', not bad, bad[:4])
    n = html.count('<img '); check(f'{n} pictures, none empty', n > 0 and not re.search(r'<img src="(data:,)?"', html))
    r = b.new_page(); r.set_content(html); r.wait_for_timeout(500); r.pdf(path=str(OUT / 'report.pdf'), format='A4', margin={k: '12mm' for k in ('top', 'bottom', 'left', 'right')}); check('PDF written', (OUT / 'report.pdf').stat().st_size > 20000)
    check('no page errors', not errs, errs[:3]); check('nothing sent to a server', not sent, sent[:3]); b.close()
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
