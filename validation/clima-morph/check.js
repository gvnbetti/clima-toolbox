/* Clima Morph checks. Usage: node validation/clima-morph/check.js [out dir]
   1 identity: present climate, as recorded: the file is returned unchanged.
   2 round trip: morph, read the download back with Macro Clima's reader, and compare it hour by hour with the shared core's
     own morphed weather (what Macro, Micro and Room Clima compute internally). Pass: within the file's rounding.
   3 format: header lines, row count, 35 fields per row, dew point not above dry bulb, unchanged fields byte for byte.
   4 physics: future only holds relative humidity; heat island only holds dew point.
   5 monthly means: morphed minus source against the Atlas value of each month.
   6 the note in COMMENTS 2 is complete, and a change already in a file is not applied again.
   Writes results.json and the morphed files used by the EnergyPlus and Ladybug checks. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../..");
const C = require(ROOT + "/macro/core.js");
global.window = global; // the data files assign window.CLIMA_*
require(ROOT + "/macro/future.js"); require(ROOT + "/macro/regions.js");
const Mods = require(ROOT + "/shared/climamods.js"), X = require(ROOT + "/morph/epwout.js");
const OUT = path.resolve(process.argv[2] || path.join(__dirname, "out")); fs.mkdirSync(OUT, { recursive: true });
const deps = { Clima: C, Mods, future: global.CLIMA_FUTURE, regions: global.CLIMA_REGIONS };
const FILES = ["DEU_BE_Berlin-Tegel.AP.103820_TMYx.epw", "EGY_QH_Cairo.Intl.AP.623660_TMYx.epw", "SGP_SG_Singapore-Changi.Intl.AP.486980_Custom.epw", "RUS_MOS_Moscow-Bibirevo.276120_TMYx.epw"];
const CASES = [{ id: "fut2", level: 2, uhi: null }, { id: "urban", level: 0, uhi: { svf: 0.6, fveg: 0.2, key: "urban" } }, { id: "urban_can60", level: 0, uhi: { svf: 0.6, fveg: 0.2, canopy: 60, key: "urban" } }, { id: "fut3_dense", level: 3, uhi: { svf: 0.4, fveg: 0.1, key: "dense" } }];
const VER = fs.readFileSync(ROOT + "/VERSION", "utf8").trim() + " beta";
const res = { files: {}, pass: true };
const fail = (m) => { res.pass = false; console.log("FAIL", m); return m; };
const rows = (t) => t.replace(/\r/g, "").split("\n").filter((L) => /^\s*-?\d{4},/.test(L)).map((L) => L.split(","));
const headLines = (t) => t.replace(/\r/g, "").split("\n").filter((L) => L.trim() && !/^\s*-?\d{4},/.test(L));

/* 7 Micro Clima: until release 0.26.1 it set the neighbourhood itself, inside its engine. The file from Clima Morph, read by the
   engine as it is, against the engine's own neighbourhood step on the source file (morphed to the same warming first). */
const vm = require("vm");
const MC = (() => { const h = fs.readFileSync(ROOT + "/micro/index.html", "utf8"), code = h.match(/<script id="engine">([\s\S]*?)<\/script>/)[1].replace(/<\\\/script/g, "</script"), sb = { console, Math }; sb.globalThis = sb; sb.self = sb; vm.createContext(sb); vm.runInContext(code + "\n;globalThis.__MC = MC", sb); return sb.__MC; })();
function micro(W0, Wb, cs) {
  const wx = (W) => ({ name: "", lat: W.meta.lat, lon: W.meta.lon, tz: W.meta.tz, t: W.dbt, td: W.dpt, ir: W.hir, osc: W.osc, tsc: W.tsc, dni: W.dni, dhi: W.dhi, ws: W.ws }), leaf = { leafFrom: 3, leafTo: 9 };
  const F0 = cs.level ? Mods.prepWeather(W0, { level: cs.level, uhi: null, year: Mods.fileYears("", W0.meta.comments).year, future: global.CLIMA_FUTURE, regions: global.CLIMA_REGIONS }).W : W0;
  const own = MC.prepare(wx(F0), Object.assign({ urban: true, svf: cs.uhi.svf, fveg: cs.uhi.fveg, canopy: cs.uhi.canopy || 0 }, leaf)), file = MC.prepare(wx(Wb), leaf);
  let ta = 0, rh = 0; for (let i = 0; i < 8760; i++) { ta = Math.max(ta, Math.abs(own.ta[i] - file.ta[i])); rh = Math.max(rh, Math.abs(own.rh[i] - file.rh[i])); }
  return { ta: +ta.toFixed(3), rh: +rh.toFixed(2) };
}
for (const fn of FILES) {
  const text = fs.readFileSync(`${ROOT}/macro/data/epw/${fn}.txt`, "latin1");
  const r0 = X.morph(text, fn, { level: 0, uhi: null, version: VER }, deps);
  const F = (res.files[fn] = { identity: r0.text === text && !r0.changed, cases: {} });
  if (!F.identity) fail(`${fn}: identity`);
  const src = rows(text);
  for (const cs of CASES) {
    const r = X.morph(text, fn, { level: cs.level, uhi: cs.uhi, version: VER }, deps);
    fs.writeFileSync(path.join(OUT, r.fileName), Buffer.from(X.encode1252(r.text)));
    const out = rows(r.text), H = headLines(r.text), c = (F.cases[cs.id] = { file: r.fileName, errors: [] });
    // format
    if (H.length !== 8) c.errors.push(fail(`${fn} ${cs.id}: ${H.length} header lines`));
    const order = ["LOCATION", "DESIGN CONDITIONS", "TYPICAL/EXTREME PERIODS", "GROUND TEMPERATURES", "HOLIDAYS/DAYLIGHT SAVINGS", "COMMENTS 1", "COMMENTS 2", "DATA PERIODS"];
    H.forEach((L, i) => { if (L.split(",")[0].trim().toUpperCase() !== order[i]) c.errors.push(fail(`${fn} ${cs.id}: header line ${i + 1} is ${L.slice(0, 20)}`)); });
    if (H[1] !== "DESIGN CONDITIONS,0") c.errors.push(fail(`${fn}: design conditions`));
    if (H[0] !== headLines(text)[0]) c.errors.push(fail(`${fn}: LOCATION changed`));
    if (H[6].slice(11).includes(",") && !/Original comments 2/.test(H[6])) c.errors.push(fail(`${fn}: comma in provenance`));
    if (out.length !== src.length) c.errors.push(fail(`${fn}: rows ${out.length}`));
    const changedCols = new Set([6, 7, 8, 12, 33]); let other = 0, dewAbove = 0;
    out.forEach((f, i) => { if (f.length !== src[i].length) other++; f.forEach((v, j) => { if (!changedCols.has(j) && v !== src[i][j]) other++; }); if (+f[7] > +f[6] && +f[7] < 99) dewAbove++; });
    if (other) c.errors.push(fail(`${fn} ${cs.id}: ${other} unchanged fields differ`));
    if (dewAbove) c.errors.push(fail(`${fn} ${cs.id}: dew point above dry bulb in ${dewAbove} hours`));
    // round trip against the core
    const Wb = C.parseEPW(r.text, r.fileName), W = r.W, W0 = r.W0;
    const md = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
    c.maxDiff = { dbt: md(Wb.dbt, W.dbt), dpt: md(Wb.dpt, W.dpt), rh: md(Wb.rh, W.rh), hir: md(Wb.hir, W.hir) };
    const tol = { dbt: 0.0501, dpt: 0.1001, rh: 0.5001, hir: 0.5001 }; // dpt: rounding, plus the dew point clamp after rounding
    for (const k in tol) if (c.maxDiff[k] > tol[k]) c.errors.push(fail(`${fn} ${cs.id}: round trip ${k} ${c.maxDiff[k].toFixed(3)}`));
    // physics
    if (cs.level && !cs.uhi) { const d = md(Wb.rh, W0.rh); c.rhHeldMax = d; if (d > 0) c.errors.push(fail(`${fn}: RH not held (${d})`)); }
    if (!cs.level && cs.uhi) { let d = 0; for (let i = 0; i < 8760; i++) d = Math.max(d, Math.abs(Wb.dpt[i] - Math.min(W0.dpt[i], Wb.dbt[i]))); c.dptHeldMax = d; if (d > 0) // held; where trees cool saturated air, it stops at the dry bulb
      c.errors.push(fail(`${fn}: dew point not held (${d})`)); }
    // monthly means against the Atlas value
    if (r.fut) {
      const MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; let i = 0; c.monthly = [];
      for (let m = 0; m < 12; m++) { let s = 0; const n = MD[m] * 24; for (let k = 0; k < n; k++, i++) s += r.fut.dh[i]; c.monthly.push({ month: m + 1, applied: +(s / n).toFixed(3), atlas: +r.fut.dT[m].toFixed(3), diff: +(s / n - r.fut.dT[m]).toFixed(3) }); }
      c.monthlyMaxDiff = Math.max(...c.monthly.map((x) => Math.abs(x.diff)));
      c.annualChange = +r.dAnn.toFixed(3);
    }
    if (cs.uhi) { c.micro = micro(r.W0, Wb, cs); if (c.micro.ta > 0.0501 || c.micro.rh > 1.2) c.errors.push(fail(`${fn} ${cs.id}: Micro ${JSON.stringify(c.micro)}`)); }
    if (r.canopy) c.canopy = { max: r.canopy.max, hours: r.canopy.cool.filter((x) => x < 0).length };
    if (r.uhi) c.uhi = { mean: +r.uhi.mean.toFixed(3), nightMean: +r.uhi.nightMean.toFixed(3), max: +r.uhi.max.toFixed(3) };
    console.log(fn, cs.id, c.errors.length ? "errors " + c.errors.length : "ok", JSON.stringify(c.maxDiff), c.monthlyMaxDiff != null ? "monthly max diff " + c.monthlyMaxDiff : "");
  }
}
/* 6 the note in COMMENTS 2: release, sky infrared method, address; and no change applied twice. */
{
  const fn = FILES[0], text = fs.readFileSync(`${ROOT}/macro/data/epw/${fn}.txt`, "latin1");
  const U = { svf: 0.4, fveg: 0.1, key: "dense" }, go = (t, level, uhi) => X.morph(t, fn, { level, uhi, version: VER }, deps);
  const info = (t) => Mods.morphedInfo(C.parseEPW(t, fn).meta.comments), refused = (f) => { try { f(); return false; } catch (e) { return /already changed/.test(e.message); } };
  const both = go(text, 2, U), fut = go(text, 2, null), heat = go(text, 0, U), i = info(both.text);
  const page = fs.readFileSync(ROOT + "/morph/index.html", "utf8"), app = fs.readFileSync(ROOT + "/morph/app.js", "utf8");
  // a note as written before this check existed (release 0.21.0: no version, older wording)
  const old = "Morphed by Clima Morph (Clima Toolbox  - gvnbetti.github.io/clima-toolbox/morph). Future climate: 2 C global warming since 1850-1900; IPCC AR6 region WCE; sky infrared scaled with air temperature. Urban heat island after Theeuwes et al. (2017): sky view factor 0.40; vegetation fraction 0.10; mean 1.84 K.";
  const oi = Mods.morphedInfo([old]);
  const t = (res.note = {
    release: both.provenance.includes(`Clima Toolbox ${VER} - climatoolbox.org/morph`),
    pageShowsRelease: page.includes(`data-release="${VER}"`) && app.includes("dataset.release") && fs.readFileSync(ROOT + "/index.html", "utf8").includes(`Release ${VER}`),
    noReleaseRefused: (() => { try { X.morph(text, fn, { level: 2, uhi: null, version: "" }, deps); return false; } catch (e) { return true; } })(),
    skyInfrared: /clear-sky emissivity \(Clark and Allen 1978\)/.test(fut.provenance) && !/Clark/.test(heat.provenance),
    unmarkedFile: info(text) === null,
    recognised: i.fut && i.heat && i.level === 2 && i.svf === 0.4 && i.fveg === 0.1,
    olderNoteRecognised: oi.fut && oi.heat && oi.level === 2 && oi.svf === 0.4,
    canopy: (() => { const r = go(text, 0, { svf: 0.6, fveg: 0.2, canopy: 60, key: "urban" }), k = info(r.text); return k.canopy === 60 && k.svf === 0.6 && /_urban_canopy60\.epw$/.test(r.fileName) && !/,/.test(r.provenance); })(),
    canopyBelow40: go(text, 0, { svf: 0.6, fveg: 0.2, canopy: 35, key: "urban" }).text === go(text, 0, { svf: 0.6, fveg: 0.2, key: "urban" }).text,
    twiceRefused: refused(() => go(both.text, 2, null)) && refused(() => go(both.text, 0, U)) && refused(() => go(fut.text, 3, null)) && refused(() => go(heat.text, 0, U)),
    otherChangeAllowed: (() => { const a = info(go(fut.text, 0, U).text), b = info(go(heat.text, 2, null).text); return a.fut && a.heat && b.fut && b.heat; })(),
  });
  for (const k in t) if (!t[k]) fail(`note: ${k}`);
  console.log("note", JSON.stringify(t));
}
fs.writeFileSync(path.join(__dirname, "results.json"), JSON.stringify(res, null, 1));
console.log(res.pass ? "ALL PASS" : "SOME CHECKS FAILED");
process.exit(res.pass ? 0 : 1);
