"""Clima Compare verification (spec section 11). Runs both apps in headless Chrome against the repository served at
http://localhost:8765 (python3 -m http.server 8765 from the repository root) and writes results.json.
Usage: python3 validation/clima-compare/verify.py [chrome executable]"""
import sys, subprocess, json, asyncio, csv, io, pathlib, hashlib, urllib.request
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = "http://localhost:8765/"
CHROME = sys.argv[1] if len(sys.argv) > 1 else "/usr/bin/google-chrome"
EPW = ROOT / "macro/data/epw"
# the changed file as Clima Morph writes it: the only tool that changes a weather file since release 0.27.0
MORPH = """const C = require('./macro/core.js'); global.window = global; require('./macro/future.js'); require('./macro/regions.js');
const M = require('./shared/climamods.js'), X = require('./morph/epwout.js'), fs = require('fs'), [f, L, k] = process.argv.slice(1), p = M.UHI_PRESETS[k];
const r = X.morph(fs.readFileSync('macro/data/epw/' + f + '.txt', 'latin1'), f, { level: +L, uhi: p ? { svf: p.svf, fveg: p.fveg, canopy: p.canopy, key: k } : null, version: 'check' }, { Clima: C, Mods: M, future: CLIMA_FUTURE, regions: CLIMA_REGIONS });
process.stdout.write(JSON.stringify([r.text, r.fileName]))"""
def morphed(f, level, ctx): return json.loads(subprocess.run(["node", "-e", MORPH, f, str(level), ctx or ""], cwd=ROOT, capture_output=True, check=True, text=True).stdout)
BERLIN, CAIRO = "DEU_BE_Berlin-Tegel.AP.103820_TMYx.epw", "EGY_QH_Cairo.Intl.AP.623660_TMYx.epw"
# a real southern file, not bundled: Sydney, IWEC (ASHRAE), from a public repository at a fixed commit
SYDNEY, SYD_SHA = "AUS_NSW.Sydney.947670_IWEC.epw", "3d21f139673996c60241a93dbfb7013a5b259d6763b91d42ca5323846e4b3f63"
def sydney():
    p = ROOT / "validation/_work" / SYDNEY; p.parent.mkdir(exist_ok=True)
    if not p.exists(): urllib.request.urlretrieve("https://raw.githubusercontent.com/ugr-sail/sinergym/56744b4d2055d6d73cef856605b57728f9b1f5c5/sinergym/data/weather/" + SYDNEY, p)
    assert hashlib.sha256(p.read_bytes()).hexdigest() == SYD_SHA, "Sydney file changed"
    return p.read_text(encoding="latin-1")
OUT = {}

def recount(text, shift, flt):
    """Filtered figures of one file, from its text alone: solar time from pvlib's equation of time. shift: days the file is shown later."""
    import numpy as np, pandas as pd, pvlib
    L = text.replace("\r", "").splitlines(); h = L[0].split(","); lon, tz = float(h[7]), float(h[8]); X = np.array([[float(x) for x in r.split(",")[6:22]] for r in L[8:8 + 8760]])
    t, td, wd, ws = X[:, 0], X[:, 1], X[:, 14], X[:, 15]; days = pd.date_range("2019-01-01 12:00", periods=365, freq="D")
    eot = pvlib.solarposition.get_solarposition(days.tz_localize("UTC") - pd.Timedelta(hours=tz), float(h[6]), lon)["equation_of_time"].to_numpy()
    i = np.arange(8760); d = i // 24; sol = np.floor(i % 24 + 0.5 + (eot[d] + 4 * lon - 60 * tz) / 60).astype(int); shown = (d + shift + sol // 24) % 365; month = days.month.to_numpy()[shown]; hour = sol % 24
    w = lambda x, a, b: (x >= a) & (x <= b) if a <= b else (x >= a) | (x <= b)
    m = w(month, flt[0], flt[1]) & w(hour, flt[2], flt[3])
    return {"hours": int(m.sum()), "dp18": int((td[m] > 18).sum()), "wind": float(ws[m].mean()), "nv": int(((t >= 10) & (t <= 24) & (td <= 16))[m].sum()), "calm": int((ws[m] < 0.5).sum())}

FIGS = """() => { const CC = window.ClimaCompare, C = window.Clima, S = window.Sections, o = {}; for (const k of ["A", "B"]) { const f = CC.F[k], m = CC.fileMask(f) || new Uint8Array(8760).fill(1), n = (g) => { let c = 0; for (let i = 0; i < 8760; i++) if (m[i] && g(i)) c++; return c; }, r = C.windRose(f.W, m);
  o[k] = { hours: n(() => true), dp18: n((i) => f.W.dpt[i] > 18), wind: r.mean, nv: n((i) => f.R.nvMask[i]), calm: r.calm }; } return o; }"""
SHOWN = """(ids) => Object.fromEntries(ids.map((id) => [id, [...document.querySelectorAll(`#${id} table tr`)].map((tr) => [...tr.cells].map((c) => c.textContent.trim()))]))"""
async def set_filter(pg, f):
    await pg.evaluate("(f) => { const s = window.ClimaCompare.st; s.filter = { m1: f[0], m2: f[1], h1: f[2], h2: f[3] }; window.ClimaCompare.refresh(); }", list(f)); await render_all(pg)

async def compare_page(br):
    pg = await br.new_page(viewport={"width": 1400, "height": 1000})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE + "compare/index.html"); await pg.wait_for_function("window.ClimaCompare")
    pg.errs = errs
    return pg

async def load(pg, side, name, text=None):
    if text is None: text = (EPW / (name + ".txt")).read_text(encoding="latin-1")
    await pg.evaluate("async ([k, t, n]) => { await window.ClimaCompare.setSource(k, t, n); }", [side, text, name])

async def render_all(pg):
    await pg.evaluate("async () => { const CC = window.ClimaCompare; for (const id in CC.CARD) CC.renderCard(id); }")

async def diffs(pg):
    """Every B − A cell of every card, by card, in order."""
    return await pg.evaluate("() => Object.fromEntries([...document.querySelectorAll('.drawing')].map(c => [c.id, [...c.querySelectorAll('td.d')].map(td => td.textContent.trim())]))")

def num(t):
    t = t.replace("−", "-").replace("±", "").replace(",", "").split()[0]
    return float(t)

async def macro_csv(br, fname, fut, uhi, cards):
    """Macro Clima's own CSV downloads for the given file and settings."""
    pg = await br.new_page(viewport={"width": 1400, "height": 1000}, accept_downloads=True)
    await pg.goto(BASE + "macro/index.html#summary"); await pg.wait_for_selector(".drawing svg", timeout=60000)
    opts = await pg.eval_on_selector_all("#bundled option", "os => os.map(o => o.textContent)")
    city = fname.split("_")[2].split(".")[0].split("-")[0]
    idx = [i for i, v in enumerate(opts) if v.startswith(city)][0]
    await pg.click("#settingsBtn"); await pg.wait_for_timeout(400); await pg.select_option("#bundled", index=idx); await pg.wait_for_timeout(3000)
    if fut or uhi: await pg.evaluate("async ([t, n]) => { await window.__clima.loadText(t, n); }", morphed(fname, fut, uhi)); await pg.wait_for_timeout(1500)
    await pg.click("#settingsClose"); out = {}
    for c in cards:
        await pg.evaluate("c => { location.hash = c }", c); await pg.wait_for_timeout(600)   # opens the sheet that holds the drawing
        async with pg.expect_download() as d: await pg.click(f'#{c} [data-exp="csv"]')
        dl = await d.value; out[c] = list(csv.reader(io.StringIO(pathlib.Path(await dl.path()).read_text(encoding="utf-8-sig"))))
    await pg.close(); return out

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])

        # 1. identity with Macro Clima: each file's figures equal Macro Clima's for the same settings
        cases = [(BERLIN, 0, None), (CAIRO, 2, "urban")]
        pg = await compare_page(br)
        await load(pg, "A", BERLIN); text, name = morphed(*cases[1]); await load(pg, "B", name, text=text)
        res = []
        for side, (fname, fut, uhi) in zip("AB", cases):
            mc = await macro_csv(br, fname, fut, uhi, ["c-glance", "c-zones", "c-monthT"])
            ours = await pg.evaluate("""(k) => { const f = window.ClimaCompare.F[k], R = f.R; return { p01: R.p01, p99: R.p99, mean: R.mean, swing: R.ex.meanSwing, ghi: R.ghi, diff: R.diffShare, hdd: R.hdd.annual, cdd: R.cdd.annual, pv: f.X.pv.map.best.annual, gtz: R.gtz.annual, zones: f.X.zones.hours, mMean: R.mMean, mMax: R.mMax, mMin: R.mMin }; }""", side)
            keys = ["p01", "p99", "mean", "swing", "ghi", "diff", "hdd", "cdd", "pv", "gtz"]
            worst = 0.0; n = 0
            for row, key in zip(mc["c-glance"][1:], keys):
                worst = max(worst, abs(float(row[1]) - ours[key])); n += 1
            # zone rows are in the order of Clima.CC_KEYS
            zl = [float(r[-2]) for r in mc["c-zones"][1:]]
            zk = await pg.evaluate("() => window.Clima.CC_KEYS.map(k => k[0])")
            for v, k in zip(zl, zk): worst = max(worst, abs(v - ours["zones"][k])); n += 1
            for r, m in zip(mc["c-monthT"][1:], range(12)):
                for j, key in ((1, "mMax"), (2, "mMean"), (3, "mMin")):
                    if j < len(r) and r[j] != "": worst = max(worst, abs(float(r[j]) - ours[key][m])); n += 1
            res.append({"file": fname, "future": fut, "context": uhi, "values_compared": n, "largest_difference": round(worst, 4)})
        OUT["identity_with_macro"] = {"cases": res, "pass": all(r["largest_difference"] <= 0.005 for r in res), "rule": "Macro Clima's CSV values (2 decimals or more) against Clima Compare's, |difference| <= 0.005"}

        # 2. self comparison: a file against itself gives zero in every difference
        pg2 = await compare_page(br)
        await load(pg2, "A", BERLIN); await load(pg2, "B", BERLIN); await render_all(pg2)
        d = await diffs(pg2); vals = [num(x) for c in d.values() for x in c]
        reading = await pg2.evaluate("document.querySelector('.reading').innerText")
        OUT["self_comparison"] = {"cells": len(vals), "nonzero": sum(1 for v in vals if v != 0), "reading": reading[:120], "pass": len(vals) > 50 and all(v == 0 for v in vals) and "same weather" in reading}

        # 3. swap: every difference changes sign and nothing else
        await render_all(pg)
        d1 = await diffs(pg)
        await pg.click("#swapBtn"); await pg.wait_for_timeout(1500); await render_all(pg)
        d2 = await diffs(pg)
        bad = []; cnt = 0
        for c in d1:
            for x, y in zip(d1[c], d2[c]):
                cnt += 1
                if abs(num(x) + num(y)) > 1e-9: bad.append([c, x, y])
            if len(d1[c]) != len(d2[c]): bad.append([c, "cells", len(d1[c]), len(d2[c])])
        OUT["swap"] = {"cells": cnt, "mismatches": bad[:10], "pass": cnt > 50 and not bad}

        # 4. solar time: the file's extraterrestrial horizontal radiation (geometry only, written by the file's producer) and
        #    the shared sun position both centre on 12:00 solar time; global radiation is reported for information
        pg4 = await compare_page(br); sol = []
        for fn in ["ESP_MD_Madrid.WS.082200_TMYx.epw", "IND_MH_Mumbai-Shivaji.Intl.AP.430030_TMYx.epw", "CHN_SH_Shanghai-Hongqiao.Intl.AP.583670_TMYx.epw", BERLIN, "MEX_CMX_Ciudad.Mexico.Central.766800_TMYx.epw", "SGP_SG_Singapore-Changi.Intl.AP.486980_Custom.epw"]:
            await load(pg4, "A", fn)
            r = await pg4.evaluate("""() => { const CC = window.ClimaCompare, f = CC.F.A, W = f.W, v = CC.view(f), prof = (a) => { const o = new Array(24).fill(0); for (let i = 0; i < 8760; i++) o[i % 24] += Math.max(0, a[i]) / 365; return o; };
              const cen = (a) => a.reduce((x, y, h) => x + y * (h + 0.5), 0) / a.reduce((x, y) => x + y, 0), up = Float32Array.from(f.X.alt, (x) => Math.max(0, Math.sin(x * Math.PI / 180)));
              const tot = (a) => a.reduce((x, y) => x + y, 0);
              return { lon: W.meta.lon, tz: W.meta.tz,
                etrClock: cen(prof(W.etrh)), etrSolar: cen(prof(v.sol(W.etrh, 'etrh'))), sunClock: cen(prof(up)), sunSolar: cen(prof(v.sol(up, 'sinalt'))),
                ghiClock: cen(prof(W.ghi)), ghiSolar: cen(prof(v.sol(W.ghi, 'ghi'))), annualChange: (tot(v.sol(W.ghi, 'ghi')) - tot(W.ghi)) / tot(W.ghi) }; }""")
            r["file"] = fn; sol.append(r)
        OUT["solar_time"] = {"cases": sol, "rule": "in solar time the centroid of the mean daily course of the sun's height (shared sun position, at the middle of each file hour) lies within 0.05 h of 12:00; annual totals unchanged within 0.1 %. The file's own extraterrestrial and global radiation are listed for information.",
                             "pass": all(abs(x["sunSolar"] - 12) <= 0.05 and abs(x["annualChange"]) <= 0.001 for x in sol)}

        # 5. season shift: a synthetic southern twin of Berlin (data rolled by 182 days, latitude negated) lines up with Berlin exactly
        lines = (EPW / (BERLIN + ".txt")).read_text(encoding="latin-1").splitlines()
        head, rows = lines[:8], lines[8:8 + 8760]
        h0 = head[0].split(","); h0[6] = str(-float(h0[6])); head[0] = ",".join(h0)
        S = 182 * 24
        twin = [",".join(r.split(",")[:6] + rows[(i + S) % 8760].split(",")[6:]) for i, r in enumerate(rows)]
        text = "\r\n".join(head + twin) + "\r\n"
        pg5 = await compare_page(br)
        await load(pg5, "A", BERLIN); await load(pg5, "B", "SOUTH_Berlin-twin_test.epw", text=text)
        off = await pg5.evaluate("""() => { const CC = window.ClimaCompare, ma = CC.view(CC.F.A), mb = CC.view(CC.F.B), a = window.Sections.monthlyMean(ma.h(CC.F.A.W.dbt)), b = window.Sections.monthlyMean(mb.h(CC.F.B.W.dbt)); return { shifted: CC.shifted(), maxMonthlyDiff: Math.max(...a.map((x, k) => Math.abs(b[k] - x))), warmA: a.indexOf(Math.max(...a)), warmB: b.indexOf(Math.max(...b)), meanB: CC.F.B.R.mean }; }""")
        await pg5.click("#settingsBtn"); await pg5.wait_for_timeout(500); await pg5.click("#season"); await pg5.wait_for_timeout(800)
        on = await pg5.evaluate("""() => { const CC = window.ClimaCompare, ma = CC.view(CC.F.A), mb = CC.view(CC.F.B), a = window.Sections.monthlyMean(ma.h(CC.F.A.W.dbt)), b = window.Sections.monthlyMean(mb.h(CC.F.B.W.dbt)); let h = 0; const v = mb.h(CC.F.B.W.dbt); for (let i = 0; i < 8760; i++) if (v[i] !== CC.F.A.W.dbt[i]) h++; return { shifted: CC.shifted(), maxMonthlyDiff: Math.max(...a.map((x, k) => Math.abs(b[k] - x))), hoursDiffering: h, warmA: a.indexOf(Math.max(...a)), warmB: b.indexOf(Math.max(...b)), meanB: CC.F.B.R.mean, note: document.getElementById('seasonnote').innerText }; }""")
        OUT["season_shift"] = {"off": off, "on": on, "pass": off["shifted"] is None and on["shifted"] == "B" and on["hoursDiffering"] == 0 and on["warmA"] == on["warmB"] and abs(on["meanB"] - off["meanB"]) < 1e-9,
                               "note": "No southern-hemisphere file is bundled; the test uses Berlin's data rolled by 182 days with the latitude negated, so after the shift both files must match hour by hour."}

        # 5b. a real pair: Berlin and Sydney
        text = sydney(); pgs = await compare_page(br); await load(pgs, "A", BERLIN); await load(pgs, "B", SYDNEY, text=text)
        MON = """() => { const CC = window.ClimaCompare, m = (k) => window.Sections.monthlyMean(CC.view(CC.F[k]).h(CC.F[k].W.dbt)), a = m("A"), b = m("B"), top = (x) => x.indexOf(Math.max(...x)), low = (x) => x.indexOf(Math.min(...x)), R = CC.F.B.R;
          return { shifted: CC.shifted(), warmest: [top(a) + 1, top(b) + 1], coldest: [low(a) + 1, low(b) + 1], B: { mean: R.mean, ghi: R.ghi, hdd: R.hdd.annual, cdd: R.cdd.annual, nv: R.nv, zones: Object.values(R && CC.F.B.X.zones.hours), sumMax: R.sumMax, winMin: R.winMin }, note: document.getElementById("seasonnote").textContent, states: document.querySelector("#c-monthT .states").innerText }; }"""
        await render_all(pgs); off = await pgs.evaluate(MON)
        await pgs.evaluate("() => { const e = document.getElementById('season'); e.checked = true; e.onchange({ target: e }); }"); await render_all(pgs); on = await pgs.evaluate(MON)
        near = lambda x: min((x[0] - x[1]) % 12, (x[1] - x[0]) % 12)
        OUT["real_pair"] = {"pair": [BERLIN, SYDNEY], "off": off, "on": on, "pass": off["shifted"] is None and on["shifted"] == "B" and near(off["warmest"]) >= 5 and near(on["warmest"]) <= 1 and near(on["coldest"]) <= 1 and off["B"] == on["B"] and "half a year later" in on["states"],
                            "rule": "with the shift the warmest and the coldest month of both files lie at most one month apart (without it five or six); every annual and seasonal figure of Sydney stays the same; the drawings say which file was shifted"}

        # 7. months and hours filter: figures recounted from the files; two halves add up to the whole; swap changes signs only
        cases = [("Berlin, Sydney shifted", pgs, BERLIN, text, 182), ]
        pgf = await compare_page(br); MADRID, SHANGHAI = "ESP_MD_Madrid.WS.082200_TMYx.epw", "CHN_SH_Shanghai-Hongqiao.Intl.AP.583670_TMYx.epw"; await load(pgf, "A", MADRID); await load(pgf, "B", SHANGHAI)
        cases.append(("Madrid, Shanghai", pgf, MADRID, (EPW / (SHANGHAI + ".txt")).read_text(encoding="latin-1"), 0))
        rows, worst, halves, sign, whole = [], 0.0, True, True, True
        for label, page, a, btext, shift in cases:
            atext = (EPW / (a + ".txt")).read_text(encoding="latin-1"); await render_all(page); full = await page.evaluate(FIGS); base = await diffs(page)
            for flt in [(6, 8, 10, 15), (11, 2, 0, 23), (1, 12, 22, 5), (4, 4, 12, 12)]:
                await set_filter(page, flt); got = await page.evaluate(FIGS)
                for k, t, sh in (("A", atext, 0), ("B", btext, shift)):
                    ref = recount(t, sh, flt); dif = {x: abs(got[k][x] - ref[x]) for x in ref}; worst = max(worst, *dif.values()); rows.append({"files": label, "file": k, "filter": flt, **got[k], "largest_difference": round(max(dif.values()), 5)})
                d1 = await diffs(page); await page.click("#swapBtn"); await page.wait_for_timeout(300); await render_all(page); d2 = await diffs(page); await page.click("#swapBtn"); await page.wait_for_timeout(300)
                if shift == 0: sign = sign and all(abs(num(x) + num(y)) < 1e-9 for c in d1 for x, y in zip(d1[c], d2[c]) if "–" not in x)
            ids = ["c-zones", "c-nv", "c-adapt", "c-utci"]; await set_filter(page, (1, 12, 0, 11)); h1 = await page.evaluate(SHOWN, ids); await set_filter(page, (1, 12, 12, 23)); h2 = await page.evaluate(SHOWN, ids); await set_filter(page, (1, 12, 0, 23)); al = await page.evaluate(SHOWN, ids)
            val = lambda c: num(c[1]) if len(c) > 1 and c[1][:1].isdigit() else None
            for c in ids:
                for x, y, z in zip(h1[c], h2[c], al[c]):
                    if val(z) is not None: halves = halves and abs(val(x) + val(y) - val(z)) < 1e-9
            whole = whole and await page.evaluate(FIGS) == full and await diffs(page) == base
        OUT["filter"] = {"cases": rows, "largest_difference": round(worst, 5), "halves_add_up": halves, "swap_changes_sign_only": sign, "removed_filter_restores": whole, "pass": worst < 0.001 and halves and sign and whole,
                         "rule": "hours in the filter, hours with a dew point above 18 °C, natural ventilation hours, calm hours and mean wind speed equal a recount from the weather files with pvlib's equation of time; morning and afternoon add up to the year; without the filter everything is as before"}

        # 6. readings: every number links to an existing card; numbers linked to the glance table appear in it
        await pg.click("#swapBtn"); await pg.wait_for_timeout(1500); await render_all(pg)
        chk = await pg.evaluate("""() => { const CC = window.ClimaCompare, ns = [...document.querySelectorAll('.reading .n')], bad = [], miss = []; const g = document.querySelector('#c-glance').innerText;
          for (const s of ns) { if (!CC.CARD[s.dataset.card]) bad.push(s.dataset.card); if (s.dataset.card === 'c-glance') { const t = s.textContent.replace(/\\s(°C|K|h|%|kWh\\/m²)$/, '').replace('−', '-'); if (!g.replace(/−/g, '-').includes(t)) miss.push(s.textContent); } } return { numbers: ns.length, badLinks: bad, notInGlance: miss }; }""")
        OUT["readings"] = dict(chk, **{"pass": chk["numbers"] > 20 and not chk["badLinks"] and not chk["notInGlance"]})

        OUT["page_errors"] = pg.errs + pg2.errs + pg4.errs + pg5.errs + pgs.errs + pgf.errs
        await br.close()
    OUT["all_pass"] = all(v.get("pass") for k, v in OUT.items() if isinstance(v, dict)) and not OUT["page_errors"]
    (pathlib.Path(__file__).parent / "results.json").write_text(json.dumps(OUT, indent=1))
    print(json.dumps({k: (v.get("pass") if isinstance(v, dict) else v) for k, v in OUT.items()}, indent=1))

asyncio.run(main())
