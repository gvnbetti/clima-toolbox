#!/usr/bin/env python3
"""The unit switch of Macro, Compare, Morph and Micro, in a browser.

  python3 shared/ui/units_test.py          needs Playwright for Python and Chromium or Chrome; about two minutes

Every sheet and drawing of the four tools is read in SI and in imperial units:
1. the choice made in one tool holds in the others;
2. in imperial units no SI unit is left in the texts, the hovers, the settings and the saved drawings;
3. no drawing is empty, and both readings hold the same number of drawings and texts;
4. every temperature written with its unit is the SI value converted: without 32 °F for differences;
5. CSV files are the same in both.
Guides quote standards and stay in SI; so does Morph's list of what is written into the weather file."""
import functools, glob, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; fails = []
def check(name, ok, info=""):
    print(("ok    " if ok else "FAIL  ") + name, info if not ok else "", flush=True)
    if not ok: fails.append(name)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_port}/"; EPW = {k: next((ROOT / "macro/data/epw").glob(f"*{k}*")).read_text(encoding="latin1") for k in ("Berlin", "Cairo")}
SI = re.compile(r"°C|(?<=\d) ?K\b|\bKd\b|W/m²|kWh/m²|(?<![\w/])m/s|(?<!in )km/h|(?<!k)g/kg|\bhPa\b|\bklx\b|(?<=\d) ?(?:mm|cm|km|m)\b(?!²)|l/m²|W/mK|MJ/m³K|\b(?:in|and) K\b|, K\b|kelvin|m³")
# visible texts, hovers (texts and functions, at a grid of points) and the text of every drawing as it would be saved
READ = """async (root) => { const out = [], skip = (e) => e.closest('#guide, .bar, script, style, [data-si]'); await new Promise((r) => setTimeout(r, 300));
  for (const el of document.querySelectorAll(root)) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) if (!skip(n.parentElement) && n.textContent.trim()) out.push(['text', n.textContent.trim()]);
    for (const e of el.querySelectorAll('[data-tip]')) if (!skip(e)) out.push(['data-tip', e.dataset.tip]);
    for (const e of el.querySelectorAll('[data-hov]')) { const f = window.K.hov[e.dataset.hov], v = (e.ownerSVGElement || e).viewBox.baseVal; if (f) for (const a of [.12, .33, .52, .77]) for (const b of [.3, .55]) { const t = f(v.x + a * v.width, v.y + b * v.height); if (t) out.push(['hover', t]); } } } return out; }"""
EMPTY = """(root) => [...document.querySelectorAll(root.split(',').map((r) => r + ' article.drawing').join(','))].filter((a) => a.offsetParent && !a.querySelector('.body svg, .body table, .body p, .body ul')).map((a) => a.id || a.dataset.sec)"""
num = lambda t: float(t.replace(",", "").replace("−", "-"))

def compare_reading(tool, sheet, si, ip):
    # bare numbers are axis figures, whose count depends on the unit; Micro and Morph convert a data-tip when it is shown
    keep = lambda r: [(k, t) for k, t in r if not re.fullmatch(r"[-−+±]?[\d.,]+", t) and not (tool == "Micro" and k == "data-tip")]; si, ip = keep(si), keep(ip)
    left = [t for k, t in ip if SI.search(re.sub(r"<[^>]+>", " ", t))]; check(f"{tool}, {sheet}: no SI unit left", not left, left[:4])
    check(f"{tool}, {sheet}: the same texts", len(si) == len(ip), f"{len(si)} and {len(ip)}")
    bad, n = [], 0
    for (_, a), (_, b) in zip(si, ip):
        for unit, off in (("°C", 32), ("K", 0)):
            x = [m for m in re.finditer(rf"(?<![\d.,+to] )(?<![\d.,+±−-])([-−]?\d[\d,]*(?:\.\d+)?) {unit}(?![\w/])", a)]
            if len(x) != 1 or len(re.findall(r"°C|(?<=\d) K\b", a)) != 1: continue
            y = re.findall(r"([-−]?\d[\d,]*(?:\.\d+)?) °F(?!·)", b)
            if len(y) != 1: continue
            n += 1; v = num(x[0][1]); d = len(x[0][1].split(".")[1]) if "." in x[0][1] else 0; e = 1.8 * v + off
            if abs(num(y[0]) - e) > 1.8 * 0.5 * 10 ** -d + 0.5 * 10 ** -d + 1e-6: bad.append((a, b))
    check(f"{tool}, {sheet}: {n} temperatures converted", not bad, bad[:3])

with sync_playwright() as p:
    exe = next((c for c in ("/usr/bin/google-chrome", "/usr/bin/chromium") if pathlib.Path(c).exists()), None)
    b = p.chromium.launch(executable_path=exe, args=["--no-sandbox"]); ctx = b.new_context(viewport={"width": 1400, "height": 1000}); errs = []
    def page(url):
        g = ctx.new_page(); g.on("pageerror", lambda e: errs.append(f"{url}: {e}")); g.goto(BASE + url); g.wait_for_timeout(600); return g
    def units(g, sys): g.evaluate("(s) => document.querySelector(`#unitSeg [data-v=${s}]`).click()", sys); g.wait_for_timeout(700)
    def both(g, tool, sheet, root):
        r = {}
        for s in ("si", "ip"): units(g, s); r[s] = g.evaluate(READ, root); check(f"{tool}, {sheet}, {s}: no empty drawing", not (e := g.evaluate(EMPTY, root)), e)
        compare_reading(tool, sheet, r["si"], r["ip"]); return r
    def saved(g, tool, sel):
        with g.expect_download() as d: g.evaluate("(s) => document.querySelector(s).click()", sel + ' [data-exp="svg"]')
        t = re.sub(r'(href|src)="data:[^"]*"|url\(data:[^)]*\)', "", pathlib.Path(d.value.path()).read_text()); t = " | ".join(re.findall(r">([^<>]+)<", t[t.rfind("</style>") + 1:])); check(f"{tool}: saved drawing in imperial units", "°F" in t and not SI.search(t), SI.findall(t)[:5] or t[:200])
    def csv(g, sel):
        with g.expect_download() as d: g.evaluate("(s) => document.querySelector(s).click()", sel + ' [data-exp="csv"]')
        return pathlib.Path(d.value.path()).read_text()
    def csv_same(g, tool, sel):
        units(g, "si"); a = csv(g, sel); units(g, "ip"); check(f"{tool}: CSV stays in SI", a == csv(g, sel) and "°F" not in a)

    g = page("morph/index.html"); g.evaluate("(t) => { const f = new File([t], 'DEU_BE_Berlin-Tegel.epw'), d = new DataTransfer(); d.items.add(f); const i = document.getElementById('file'); i.files = d.files; i.dispatchEvent(new Event('change')); }", EPW["Berlin"]); g.wait_for_timeout(1500)
    g.evaluate("document.querySelector('#futSeg [data-v=\"2\"]').click()"); g.evaluate("document.querySelector('#uhiSeg [data-v=dense]').click()"); g.evaluate("() => { const c = document.getElementById('can'); c.value = 70; c.oninput(); }"); g.wait_for_timeout(800)
    both(g, "Morph", "all drawings", "#aside, #main"); csv_same(g, "Morph", 'article[data-sec="table"]'); csv_same(g, "Morph", 'article[data-sec="air"]'); saved(g, "Morph", 'article[data-sec="table"]'); saved(g, "Morph", 'article[data-sec="air"]')

    g = page("compare/index.html"); g.wait_for_function("window.ClimaCompare"); check("the choice made in Morph holds in Compare", g.evaluate("window.K.U.sys") == "ip")
    g.evaluate("async ([a, b]) => { await window.ClimaCompare.setSource('A', a, 'Berlin.epw'); await window.ClimaCompare.setSource('B', b, 'Cairo.epw'); }", [EPW["Berlin"], EPW["Cairo"]])
    sheets = g.evaluate("[...document.querySelectorAll('#toc a')].map((a) => a.dataset.sheet)")
    for s in sheets:
        g.evaluate("(s) => document.querySelector(`#toc a[data-sheet=${s}]`).click()", s); CARDS = "() => { for (const e of document.querySelectorAll('.part:not([hidden]) .drawing')) window.ClimaCompare.renderCard(e.id); }"; r = {}
        for u in ("si", "ip"): units(g, u); g.evaluate(CARDS); r[u] = g.evaluate(READ, f"#aside, #settings, #{s}"); check(f"Compare, {s}, {u}: no empty drawing", not (e := g.evaluate(EMPTY, f"#{s}")), e)
        compare_reading("Compare", s, r["si"], r["ip"])
    g.evaluate("(s) => document.querySelector(`#toc a[data-sheet=${s}]`).click()", "temperature"); csv_same(g, "Compare", "#c-monthT"); saved(g, "Compare", "#c-monthT"); saved(g, "Compare", "#c-carpet")
    a = g.evaluate("() => { const e = document.getElementById('hdd'); const v = e.value; e.value = 60; e.onchange(); return [v, window.ClimaCompare.st.hdd]; }"); check("Compare: degree-day base entered in °F", a[0] == "59" and abs(a[1] - 15.5556) < 1e-3, a)

    g = page("macro/index.html#summary"); g.wait_for_selector(".drawing svg", timeout=60000); check("the choice holds in Macro", g.evaluate("window.K.U.sys") == "ip")
    for s in g.evaluate("[...document.querySelectorAll('#toc a')].map((a) => a.dataset.sheet)"):
        r = {}
        for u in ("si", "ip"):
            units(g, u); g.evaluate("(s) => { location.hash = s; }", s); g.wait_for_timeout(500); g.evaluate("async () => { for (const e of document.querySelectorAll('.part:not([hidden]) .drawing')) { e.scrollIntoView(); await new Promise((r) => setTimeout(r, 60)); } }"); g.wait_for_timeout(500); r[u] = g.evaluate(READ, f"#{s}"); check(f"Macro, {s}, {u}: no empty drawing", not (e := g.evaluate(EMPTY, f"#{s}")), e)
        compare_reading("Macro", s, r["si"], r["ip"])

    g = page("micro/index.html"); g.wait_for_function("window.MicroClima && window.MicroClima.analyse()", timeout=180000); check("the choice holds in Micro", g.evaluate("window.K.U.sys") == "ip")
    g.evaluate("(t) => { const f = new File([t], 'Berlin.epw'), d = new DataTransfer(); d.items.add(f); const i = document.getElementById('file'); i.files = d.files; i.onchange({ target: i }); }", EPW["Berlin"]); g.wait_for_timeout(1500)
    for s in ("measures", "matter", "year", "month", "all"):
        g.evaluate("(s) => document.querySelector(`#tabs [data-t=${s}]`).click()", s); r = {}
        HX = "() => 0"
        for u in ("si", "ip"): units(g, u); r[u] = g.evaluate(READ, f"#aside, #p-{s}, #notes"); check(f"Micro, {s}, {u}: no empty drawing", not (e := g.evaluate(EMPTY, f"#p-{s}")), e)
        compare_reading("Micro", s, r["si"], r["ip"])
        tips = g.evaluate("""async () => { const o = []; for (const e of [...document.querySelectorAll('.part:not([hidden]) [data-hx], #aside [data-tip], #aside [data-gl]')].filter((_, i) => i % 7 === 0).slice(0, 120)) { e.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 5, clientY: 5 })); o.push(document.getElementById('tip').innerText); } return o; }"""); check(f"Micro, {s}: {len(tips)} hovers in imperial units", tips and not [t for t in tips if SI.search(t)], [t for t in tips if SI.search(t)][:3])
        if s == "all": csv_same(g, "Micro", "#d-all")
        if s == "year": csv_same(g, "Micro", "#d-plate"); saved(g, "Micro", "#d-plate")
        if s == "month": saved(g, "Micro", "#d-day")
    check("no page errors", not errs, errs[:3]); b.close()
print(f"\n{len(fails)} FAILED" if fails else "\nALL PASS"); sys.exit(1 if fails else 0)
