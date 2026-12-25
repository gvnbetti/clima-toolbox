/* Future climate and heat island: the same logic in every app.
   Since release 0.27.0 only Clima Morph changes a weather file. This study keeps the paths each app had until 0.26.1; it still shows
   that the copies of the shared core embedded in Micro and Room Clima are the same.
   For each file and case, the weather each app computes with is rebuilt the way that app's code does it, and compared hour
   by hour with the shared core (shared/climamods.js, prepWeather), which Clima Morph, Clima Compare and Room Clima call
   directly:
   - Macro Clima: macro/core.js (morphWeather, urbanHeatIsland, skyIRFilled), in the order of prepWeather in macro/app.js.
   - Micro Clima: the core embedded in micro/index.html; future climate as futureOf does (humidity from air and dew point),
     sky radiation from the air before the heat island, as prepare does.
   - Room Clima: the core in room/build/worker.js; missing sky radiation filled when the file is read (skyIR), then prepWeather.
   Compared: air temperature, dew point, relative humidity and the long-wave sky radiation each app uses (W/m²).
   Also checks that the embedded copies carry the shared core's fingerprint.
   Usage (repository root): node validation/future-climate/apps_same.js  -> writes validation/future-climate/apps_same.md */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "../..");
global.window = global;
require(ROOT + "/macro/future.js"); require(ROOT + "/macro/regions.js");
const F = global.CLIMA_FUTURE, R = global.CLIMA_REGIONS;
const C = require(ROOT + "/macro/core.js");
const Mods = require(ROOT + "/shared/climamods.js");

// embedded copies
const coreOf = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); return src.slice(i + a.length, j); };
const load = (code) => { const sb = { console, Math, Float32Array, Float64Array, Int16Array, Uint8Array, JSON, Object, Array, Number, String, Error, Set, Map, isFinite, isNaN }; sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb); return sb.ClimaMods; };
const microSrc = fs.readFileSync(ROOT + "/micro/index.html", "utf8");
const MicroCM = load(coreOf(microSrc, "/* <clima-core> */", "/* </clima-core> */").replace(/<\\\/script/g, "</script"));
const workerSrc = fs.readFileSync(ROOT + "/room/build/worker.js", "utf8");
const END = '})(typeof window !== "undefined" ? window : globalThis);', RoomCM = load(workerSrc.slice(0, workerSrc.indexOf(END) + END.length)); // the shared core opens the worker
const fp = { shared: Mods.FINGERPRINT, micro: MicroCM.FINGERPRINT, room: RoomCM.FINGERPRINT };

const WXD = path.join(ROOT, "validation", "weather", "files"), MD = path.join(ROOT, "macro", "data", "epw");
const FILES = [[MD, "DEU_BE_Berlin-Tegel.AP.103820_TMYx.epw.txt"], [WXD, "DEU_BW_Mannheim.107290_TMYx.2007-2021.epw"], [MD, "EGY_QH_Cairo.Intl.AP.623660_TMYx.epw.txt"],
  [MD, "RUS_MOS_Moscow-Bibirevo.276120_TMYx.epw.txt"], [WXD, "USA_FL_Miami.Intl.AP.722020_TMY3.epw"]];
const CASES = [{ id: "+2 °C", level: 2, uhi: null }, { id: "urban", level: 0, uhi: { svf: 0.6, fveg: 0.2 } }, { id: "+3 °C, dense", level: 3, uhi: { svf: 0.4, fveg: 0.1 } }];
const SIGMA = 5.6697e-8;
const skyUsed = (CM, hir, t, td, osc) => Float64Array.from(hir, (x, i) => 0.95 * SIGMA * (CM.skyTemperature(x, t[i], td[i], osc ? osc[i] : NaN) + 273.15) ** 4);
const maxd = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };

const rows = []; let worst = { t: 0, td: 0, rh: 0, ir: 0 };
for (const [dir, name] of FILES) for (const noIR of [false, true]) {
  let text = fs.readFileSync(path.join(dir, name), "utf8");
  if (noIR) text = text.split(/\r?\n/).map((l, k) => { if (k < 8 || !l.trim()) return l; const f = l.split(","); f[12] = "9999"; return f.join(","); }).join("\n");
  const W0 = C.parseEPW(text, name.replace(/\.txt$/, ""));
  if (!W0.osc) W0.osc = new Float64Array(8760).fill(NaN);
  const yr = Mods.fileYears(name, W0.meta.comments).year;
  for (const cs of CASES) {
    // reference: the shared core
    const P = Mods.prepWeather(W0, { level: cs.level, uhi: cs.uhi, year: yr, future: F, regions: R });
    const Q = Mods.prepWeather(W0, { level: cs.level, uhi: null, year: yr, future: F, regions: R }).W, refNoUhi = skyUsed(Mods, Q.hir, Q.dbt, Q.dpt, Q.osc);
    const ref = { t: P.W.dbt, td: P.W.dpt, rh: P.W.rh, ir: skyUsed(Mods, P.W.hir, P.W.dbt, P.W.dpt, P.W.osc) };
    // Macro Clima (macro/app.js prepWeather)
    let W = W0;
    if (cs.level) { const reg = C.regionOf(W0.meta.lat, W0.meta.lon, R), d = C.futureDelta(F, reg.id, cs.level, yr), m = C.morphWeather(W0, d); W = Object.assign({}, W0, { dbt: m.dbt, dpt: m.dpt, hir: m.hir, prec: m.prec }); }
    if (cs.uhi) { const u = C.urbanHeatIsland(W, C.solarArrays(W.meta.lat, W.meta.lon, W.meta.tz), cs.uhi.svf, cs.uhi.fveg); W = Object.assign({}, W, { dbt: u.dbt, rh: u.rh, hir: C.skyIRFilled(W) }); }
    const macro = { t: W.dbt, td: W.dpt, rh: W.rh, ir: skyUsed(C, W.hir, W.dbt, W.dpt, W.osc) };
    // Room Clima: sky radiation filled when read, then prepWeather; the engine uses wx.ir as it is
    const hirR = Float64Array.from(W0.hir, (x, i) => (x > 0 && x < 9999 ? x : RoomCM.skyIR(W0.dbt[i], W0.dpt[i], W0.osc[i])));
    const PR = RoomCM.prepWeather(Object.assign({}, W0, { hir: hirR }), { level: cs.level, uhi: cs.uhi, year: yr, future: F, regions: R });
    const room = { t: PR.W.dbt, td: PR.W.dpt, rh: PR.W.rh, ir: PR.W.hir };
    // Micro Clima: futureOf, then sky radiation from the air before the heat island (prepare); the heat island on the air only
    let w = { t: W0.dbt, td: W0.dpt, rh: W0.rh, ir: Float64Array.from(W0.hir, (x) => (x > 0 && x < 9999 ? x : 0)) };
    if (cs.level) {
      const reg = MicroCM.futRegion({ meta: { lat: W0.meta.lat, lon: W0.meta.lon } }, R), d = MicroCM.futureDelta(F, reg.id, cs.level, yr);
      const rh = Float64Array.from(w.t, (t, i) => (w.rh && w.rh[i] >= 0 && w.rh[i] <= 100 ? w.rh[i] : 100 * MicroCM.pws(Math.min(w.td[i], t)) / MicroCM.pws(t)));
      const m = MicroCM.morphWeather({ dbt: w.t, dpt: w.td, rh, hir: w.ir, prec: new Float64Array(8760) }, d); w = { t: m.dbt, td: m.dpt, ir: m.hir };
    }
    const micro = { ir: skyUsed(MicroCM, w.ir, w.t, w.td, W0.osc), t: w.t, td: w.td };
    const r = { file: name.replace(/(\.epw)?\.txt$|\.epw$/, ""), ir: noIR ? "removed" : "in file", cs: cs.id,
      macro: ["t", "td", "rh", "ir"].map((k) => maxd(macro[k], ref[k])), room: ["t", "td", "rh", "ir"].map((k) => maxd(room[k], ref[k])),
      micro: [cs.uhi ? null : maxd(micro.t, ref.t), cs.uhi ? null : maxd(micro.td, ref.td), null, maxd(micro.ir, refNoUhi)],
      // the heat island leaves sky radiation as before it: with and without the heat island the same
      uhiSky: cs.uhi ? maxd(ref.ir, refNoUhi) : null };
    rows.push(r);
    for (const a of [r.macro, r.room, r.micro]) a.forEach((v, j) => { if (v != null) { const k = ["t", "td", "rh", "ir"][j]; worst[k] = Math.max(worst[k], v); } });
    if (r.uhiSky != null) worst.ir = Math.max(worst.ir, r.uhiSky);
  }
}
const f = (v, d) => (v == null ? "n/a" : v.toFixed(d));
const md = ["# Future climate and heat island: the same in every app", "",
  "Largest hourly difference from the shared core (`shared/climamods.js`, `prepWeather`, as Clima Morph, Clima Compare and Room Clima call it), over 8,760 hours.",
  "Air temperature and dew point in K, relative humidity in percentage points, long-wave sky radiation used by the app in W/m².",
  "Micro Clima adds the heat island to the air inside its engine, checked in `../urban-heat-island/`; here only its future climate and sky radiation are compared.",
  "\"Sky unchanged by the heat island\": largest difference between the sky radiation with and without the heat island (should be 0).", "",
  `Core fingerprints: shared ${fp.shared}, Micro Clima ${fp.micro}, Room Clima ${fp.room}${fp.shared === fp.micro && fp.shared === fp.room ? " (identical)" : " (DIFFERENT)"}.`, "",
  "| File | Sky radiation | Case | Macro: air / dew point / RH / sky | Room: air / dew point / RH / sky | Micro: air / dew point / sky | Sky unchanged by the heat island |",
  "|---|---|---|---|---|---|---|"];
for (const r of rows) md.push(`| ${r.file} | ${r.ir} | ${r.cs} | ${r.macro.map((v, j) => f(v, j === 3 ? 2 : 3)).join(" / ")} | ${r.room.map((v, j) => f(v, j === 3 ? 2 : 3)).join(" / ")} | ${[r.micro[0], r.micro[1], r.micro[3]].map((v, j) => f(v, j === 2 ? 2 : 3)).join(" / ")} | ${f(r.uhiSky, 2)} |`);
md.push("", `Largest over all: air ${worst.t.toFixed(3)} K, dew point ${worst.td.toFixed(3)} K, RH ${worst.rh.toFixed(3)} points, sky radiation ${worst.ir.toFixed(3)} W/m².`);
fs.writeFileSync(path.join(__dirname, "apps_same.md"), md.join("\n") + "\n");
console.log(md.slice(6, 7).join(""), "\n" + md[md.length - 1]);
process.exit(fp.shared === fp.micro && fp.shared === fp.room && worst.t < 1e-9 && worst.td < 1e-9 && worst.rh < 1e-9 && worst.ir < 1e-6 ? 0 : 1);
