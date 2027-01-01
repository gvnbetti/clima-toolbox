#!/usr/bin/env python3
"""Search benchmark, step 1: the inputs of the search as Room Clima's page sends them to its workers.

Opens the built app in Chromium, sets each case, starts a run, records the first "init" message (weather, use, comfort limits) and
the options of the search of each facade (daylight table, targets, allowed
levels, seed), which since release 0.30.0 runs on the page (FacadeSearch.searchSteps), and stops. Nothing is copied by hand, so the benchmark
runs the search a user gets. Writes WORK/search/<case>.json.
  python3 validation/search/capture.py            needs Playwright for Python with Chromium"""
import functools, http.server, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(os.environ.get("WORK", ROOT / "validation/_work")) / "search"; OUT.mkdir(parents=True, exist_ok=True)
# id: weather, use, room, orientation (0 north, 2 east, 4 south, 6 west)
CASES = {
    "mannheim_office_S": ("Mannheim", "office", "cellular", 4), "mannheim_dwelling_W": ("Mannheim", "dwelling", "cellular", 6),
    "mannheim_office_corner": ("Mannheim", "office", "corner", 4),
    "bologna_dwelling_S": ("Bologna", "dwelling", "cellular", 4), "san_francisco_office_W": ("San Francisco", "office", "cellular", 6),
    "phoenix_office_S": ("Phoenix", "office", "cellular", 4), "dubai_dwelling_W": ("Dubai", "dwelling", "cellular", 6),
    "ho_chi_minh_office_E": ("Ho Chi Minh City", "office", "cellular", 2),
}
HOOK = """(() => { const W = window.Worker; window.__init = null; window.__fac = [];
  window.Worker = class extends W { postMessage(m) { if (m && m.type === "init" && !window.__init) window.__init = JSON.stringify(m, (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v);
    super.postMessage(m); } }; })()"""


STEPS = """() => { const F = window.FacadeSearch, f = F.searchSteps; F.searchSteps = (ctx, o) => { const { pre, ahead, ...own } = o;
  window.__fac.push(JSON.stringify(own, (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v)); return f(ctx, o); }; }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
want = sys.argv[1:] or list(CASES)
with sync_playwright() as p:
    exe = next((c for c in ("/usr/bin/google-chrome", "/usr/bin/chromium") if pathlib.Path(c).exists()), None)
    b = p.chromium.launch(executable_path=exe, args=["--no-sandbox"])
    for cid in want:
        city, use, room, a = CASES[cid]
        g = b.new_page(viewport={"width": 1400, "height": 1000}); g.add_init_script(HOOK)
        g.goto(f"http://127.0.0.1:{srv.server_port}/room/build/index.html"); g.wait_for_timeout(1000); g.evaluate(STEPS)
        g.evaluate("(c) => { const s = document.querySelector('#wx'); const o = [...s.options].find((x) => x.text.startsWith(c)); s.value = o.value; s.dispatchEvent(new Event('change')); }", city)
        g.wait_for_timeout(300)
        g.evaluate("(u) => document.querySelector(`#useSeg button[data-v=${u}]`).click()", use)
        g.wait_for_timeout(300)
        keep = [a, (a + 2) % 8] if room == "corner" else [a]  # the plan of the building (release 0.29.0): sides first, since a corner needs both of its sides
        for box, ok in (("ori", [str(x) for x in keep]), ("types", ["cellular"] if room == "cellular" else []), ("corners", [str(a)] if room == "corner" else [])):
            g.evaluate("([b, ok]) => { document.querySelectorAll(`#${b} input`).forEach((x) => { x.checked = !x.disabled && ok.includes(x.value); }); document.getElementById(b).dispatchEvent(new Event('change')); }", [box, ok]); g.wait_for_timeout(100)
        g.evaluate("document.getElementById('run').click()"); g.wait_for_function("window.__fac.length > 0", timeout=600000)
        o = json.loads(g.evaluate("window.__fac[0]")); init = json.loads(g.evaluate("window.__init"))
        assert (o["scenario"], o["azimuth"]) == (room, a * 45), (o["scenario"], o["azimuth"])
        json.dump({"id": cid, "case": [city, use, room, a], "init": init, "o": o}, open(OUT / f"{cid}.json", "w"))
        lv = o["levels"]; n = 1
        for k, v in lv.items(): n *= len(v)
        print(cid, "limit", o["limit"], "levels", {k: len(v) for k, v in lv.items()}, n, flush=True); g.close()
    b.close()
