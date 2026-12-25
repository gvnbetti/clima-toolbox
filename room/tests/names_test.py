#!/usr/bin/env python3
"""Room Clima: text from a user's file is shown as text, never run as markup.

  python3 room/tests/names_test.py          needs Playwright for Python with Chromium; about two minutes

1. a weather file whose station name holds markup: load, run one facade, save;
2. the saved results load again and give the same figures;
3. a results file with markup in its names loads without running it;
4. a results file with an id that is not a plain id is refused.
"""
import functools, http.server, json, pathlib, re, sys, tempfile, threading, zipfile
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
BAD = "<img src=x onerror=window.__ran=1>"
fails = []


def check(name, ok, info=""):
    print(("ok    " if ok else "FAIL  ") + name, info)
    if not ok:
        fails.append(name)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/room/build/index.html"
tmp = pathlib.Path(tempfile.mkdtemp())
src = (ROOT / "macro/data/epw/DEU_BE_Berlin-Tegel.AP.103820_TMYx.epw.txt").read_text(encoding="latin1")
head, rest = src.split("\n", 1)
cells = head.split(",")
cells[1] = "Town" + BAD
(tmp / "name.epw").write_text(",".join(cells) + "\n" + rest, encoding="latin1")

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1440, "height": 1000})

    def page():
        g = ctx.new_page()
        g.errors = []
        g.on("pageerror", lambda e: g.errors.append(str(e)[:200]))
        g.goto(URL)
        g.wait_for_timeout(1000)
        return g

    def load(path):
        g = page()
        g.set_input_files("#loadfile", str(path))
        g.wait_for_timeout(5000)
        for i in range(g.locator("#rtabs button").count()):  # open every results tab
            t = g.locator("#rtabs button").nth(i)
            if t.is_visible():
                t.click()
                g.wait_for_timeout(1200)
        return g

    ran = lambda g: g.evaluate("window.__ran")
    g = page()
    g.set_input_files("#file", str(tmp / "name.epw"))
    g.wait_for_timeout(1000)
    check("station name shown as text", BAD in g.evaluate("document.querySelector('#wx').selectedOptions[0].text"))
    g.click("#s_build summary")  # the groups of inputs are closed at first
    for sel, keep in (("#ori input", "4"), ("#corners input", "none"), ("#types input", "cellular")):
        for i in range(g.locator(sel).count()):
            x = g.locator(sel).nth(i)
            if x.is_checked() != (x.get_attribute("value") == keep):
                x.click()
    g.click("#run")
    g.wait_for_function("!document.querySelector('#savres').disabled", timeout=900000)
    with g.expect_download() as d:
        g.evaluate("document.querySelector('#savres').click()")
    d.value.save_as(tmp / "res.zip")
    check("run and save, nothing ran", ran(g) is None and not g.errors, g.errors)
    cards = g.evaluate("document.querySelector('#ovcards').innerText")

    h = load(tmp / "res.zip")
    check("saved file loads", not h.inner_text("#loaderr") and not h.errors, (h.evaluate("document.querySelector('#loaderr').textContent"), h.errors))
    figs = lambda t: re.search(r"Daylight.*?kWh/m²a", re.sub(r"\s+", "", t)).group(0) + re.search(r"\d+kgCO₂e/m²", re.sub(r"\s+", "", t)).group(0)
    got = figs(h.evaluate("document.querySelector('#ovcards').innerText"))
    check("same figures after loading", got == figs(cards), got)
    check("nothing ran after loading", ran(h) is None)

    doc = json.loads(zipfile.ZipFile(tmp / "res.zip").read("results.json"))

    def write(name):
        with zipfile.ZipFile(tmp / name, "w") as z:
            z.writestr("results.json", json.dumps(doc))
        return tmp / name

    doc["weather"].update(name=BAD, koppen=BAD, country=BAD, file=BAD)
    h = load(write("names.zip"))
    check("markup in a results file does not run", ran(h) is None and h.evaluate("document.querySelectorAll('img[src=x]').length") == 0, h.errors)

    doc["st"]["states"] = {"cellular|4": [{"id": 'x" onmouseover="window.__ran=1', "name": "A", "kind": "man", "dz": {}}]}
    h = load(write("id.zip"))
    check("an id that is not a plain id is refused", bool(h.evaluate("document.querySelector('#loaderr').textContent")) and ran(h) is None)
    b.close()

print("ALL PASS" if not fails else f"{len(fails)} FAILED")
sys.exit(bool(fails))
