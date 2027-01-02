// Checks of the shared core that need no outside tool: node validation/climate-reading/core_checks.js (weather/fetch.py not needed)
// 1 German annex: Macro Clima, Clima Compare and Room Clima give the same limits in every hour; hourly outdoor temperature.
// 2 Ventilation zones: humidity limits after Givoni (1992, figure 4); the zone counts follow them.
// 3 Sky radiation where the file has none: opaque cloud cover, then total cloud cover, then half cover; the source is named.
// 4 Heat island: highest value once a day, near zero 4 h after sunrise, no step at 08:00.
// 5 Weather files with several records per hour: Macro, Micro and Room Clima read the hourly means; incomplete years are refused.
// 6 Wind direction of several records per hour: a mean over the circle, by wind speed.
// 7 Files without relative humidity or without dew point: the missing one is calculated, and results stay close to the full file's;
//   Clima Morph writes no empty (NaN) cells from them.
// 8 Imperial units (macro/kit.js): temperatures, differences, ranges and minus signs in a text, and back.
// 9 Room Clima's register: every assumption says why it stays one.
// 10 Room Clima, Germany: energy takes the gains of DIN V 18599-10, everything else is unchanged.
// 12 The thermal engine is the released clima-thermal, unchanged (SHA-256 in room/vendor/clima-thermal.sha256), and its sun and irradiance are those of the shared core.
// 11 Room Clima: the coloured floor of the 3D room has the mean of the useful daylight figure beside it, with every kind of blind.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../.."), DIR = ROOT + "/macro/data/epw/";
const C = require(ROOT + "/macro/core.js"), M = require(ROOT + "/shared/climamods.js");
const page = { Clima: C, K: { fmt: String, esc: String } }; // the page's sections, without a page
new Function(fs.readFileSync(ROOT + "/macro/sections.js", "utf8")).call(page); const S = page.Sections;
const src = fs.readFileSync(ROOT + "/room/src/core.js", "utf8"), reg = fs.readFileSync(ROOT + "/room/src/register.js", "utf8");
const m = reg.match(/"na\.band": \{ v: (\{.*?\} \}|\{[^{}]*\{[^{}]*\} \})/), NAB = eval("(" + m[1] + ")");
const roomNa = (te) => (te <= NAB.below ? NAB.low : te >= NAB.above ? NAB.high : NAB.low - NAB.slope * NAB.below + NAB.slope * te);
const N8 = 8760; let bad = 0; const check = (n, ok, info) => { console.log((ok ? "ok    " : "FAIL  ") + n + (info ? ": " + info : "")); if (!ok) bad++; };
if (!/naComfort = \(te\) => te <= NAB\.below \? NAB\.low : te >= NAB\.above \? NAB\.high : NAB\.low - NAB\.slope \* NAB\.below \+ NAB\.slope \* te/.test(src)) check("Room Clima's formula as copied here", false);
const names = fs.readdirSync(DIR), vent = []; let dNa = 0, dBand = 0, step = 0, late = 0;
for (const f of names) {
  const W = C.parseEPW(fs.readFileSync(DIR + f, "latin1"), f), X = C.processWeather(W, {}), Z = X.zones, b = S.adaptiveBand(X, "na");
  for (let i = 0; i < 8760; i++) { const t = W.dbt[i], q = S.bandAt(b, "na", i, t); dNa = Math.max(dNa, Math.abs(C.naComfort(t) - roomNa(t)), Math.abs(M.naComfort(t) - roomNa(t))); dBand = Math.max(dBand, Math.abs(q[1] - roomNa(t) - NAB.tol.II), Math.abs(q[0] - roomNa(t) + NAB.tol.II)); }
  let over = 0; for (let i = 0; i < 8760; i++) if ((Z.S.natVent[i] || Z.S.fan[i]) && X.w[i] > Z.wVent) over++;
  vent.push([f.split("_").slice(2).join("_").split(".")[0], Z.wVent, Z.hours.natVent, Z.hours.fan, over]);
  const sun = C.solarArrays(W.meta.lat, W.meta.lon, W.meta.tz), u = C.urbanHeatIsland(W, sun, 0.4, 0.1).uhi;
  for (let i = 1; i < 8760; i++) step = Math.max(step, Math.abs(u[i] - u[i - 1]));
  for (let i = 0; i < 8760; i++) if (sun.alt[i] > 0 && sun.alt[(i + 8759) % 8760] <= 0) late = Math.max(late, u[(i + 4) % 8760]);
}
check("German annex, one formula in every app", dNa < 1e-9 && dBand < 1e-4, `largest difference ${Math.max(dNa, dBand).toExponential(1)} K`);
check("ventilation zones stay under their humidity limit", vent.every((v) => v[4] === 0));
for (const v of vent) console.log(`      ${v[0].padEnd(28)} ${(v[1] * 1000).toFixed(0)} g/kg   natural ventilation ${String(v[2]).padStart(5)} h   fans ${String(v[3]).padStart(5)} h`);
check("heat island near zero 4 to 5 h after sunrise", late < 0.6, `at most ${late.toFixed(2)} K`);
check("heat island without a step at 08:00", step < 2.2, `largest change within an hour ${step.toFixed(2)} K, during the decline after sunrise`);
{
  const f = names.find((x) => /Berlin/.test(x)), L = fs.readFileSync(DIR + f, "latin1").split("\n"), cut = (cols) => L.map((r, i) => { if (i < 8 || !r.trim()) return r; const q = r.split(","); for (const [k, v] of cols) q[k] = v; return q.join(","); }).join("\n");
  const run = (cols) => { const W = C.parseEPW(cut(cols), f), X = C.processWeather(W, {}); return { ir: C.skyIRFilled(W), src: X.irSource }; };
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, F = run([]), a = run([[12, 9999]]), b = run([[12, 9999], [23, 99]]), c = run([[12, 9999], [23, 99], [22, 99]]);
  check("fallback named", F.src === "" && /opaque/.test(a.src) && /total/.test(b.src) && /assumed/.test(c.src));
  const d = (x) => Math.sqrt(mean(Array.from(x.ir, (v, i) => (v - F.ir[i]) ** 2))).toFixed(1);
  check("total cloud cover better than an assumed half cover", +d(b) < +d(c), `Berlin, difference from the file's own infrared, root mean square: opaque cover ${d(a)}, total cover ${d(b)}, half cover ${d(c)} W/m²`);
}
{
  // Berlin with 2 and 4 records per hour: the values of each hour are spread around its own value, so their mean is known
  const f = names.find((x) => /Berlin/.test(x)), L = fs.readFileSync(DIR + f, "latin1").replace(/\r/g, "").trimEnd().split("\n"), head = L.slice(0, 8), rows = L.slice(8);
  const many = (n, rs) => [...head.map((l) => l.replace(/^(DATA PERIODS,\d+),\d+/, `$1,${n}`)), ...rs.flatMap((r) => Array.from({ length: n }, (_, j) => { const q = r.split(","); q[4] = String(60 * (j + 1) / n); for (const c of [6, 7]) q[c] = String(+q[c] + (j - (n - 1) / 2)); return q.join(","); }))].join("\n");
  const leap = (rs) => { const i = 59 * 24; return [...rs.slice(0, i), ...rs.slice(i - 24, i).map((r) => { const q = r.split(","); q[1] = "2"; q[2] = "29"; return q.join(","); }), ...rs.slice(i)]; };
  const cut = (file) => { const s = fs.readFileSync(ROOT + file, "utf8"), a = s.indexOf("function parseEPW"); return s.slice(a, s.indexOf("\n  }\n", a) + 4); };
  const Register = { val: () => +reg.match(/"wx\.maxGap": \{ v: ([\d.]+)/)[1] };
  const apps = { Macro: C.parseEPW, Micro: new Function("window", `return (${cut("/micro/app.js")})`)({ ClimaMods: M }), Room: new Function("CM", "Register", `return (${cut("/room/src/page.html")})`)(M, Register) };
  const KEYS = { Macro: ["dbt", "dpt", "hir", "dni", "dhi", "ws"], Micro: ["t", "td", "ir", "dni", "dhi", "ws"], Room: ["t", "td", "ir", "dni", "dhi", "ws"] };
  for (const [app, read] of Object.entries(apps)) {
    const ref = read(L.join("\n"), f), diff = (W) => Math.max(...KEYS[app].map((k) => ref[k].reduce((m, v, i) => Math.max(m, Math.abs(v - W[k][i])), 0)));
    const d = [many(2, rows), many(4, rows), many(1, leap(rows)), many(4, leap(rows))].map((t) => diff(read(t, f)));
    check(`${app} Clima reads 2 and 4 records per hour as hourly means, also in a leap year`, Math.max(...d) < 1e-4, `largest difference ${Math.max(...d).toExponential(1)}`);
    let refused = 0; for (const t of [[...head, ...rows.flatMap((r) => [r, r])].join("\n"), L.slice(0, -24).join("\n")]) try { read(t, f); } catch (e) { refused++; }
    check(`${app} Clima refuses a file whose rows do not make one year`, refused === 2);
  }
}
{
  const f = names.find((x) => /Berlin/.test(x)), L = fs.readFileSync(DIR + f, "latin1").replace(/\r/g, "").trimEnd().split("\n"), head = L.slice(0, 8), rows = L.slice(8);
  const wind = (recs) => C.parseEPW([...head.map((l) => l.replace(/^(DATA PERIODS,\d+),\d+/, `$1,${recs.length}`)), ...rows.flatMap((r) => recs.map(([d, v]) => { const q = r.split(","); q[20] = String(d); q[21] = String(v); return q.join(","); }))].join("\n"), f).wd[0];
  const cases = [[[[350, 3], [10, 3]], 0], [[[80, 2], [100, 2]], 90], [[[350, 3], [0, 0]], 350], [[[0, 1], [90, 100]], 89.427], [[[999, 999], [200, 3]], 200], [[[90, 2], [270, 2]], 90], [[[360, 2], [360, 2]], 0]];
  const got = cases.map(([r]) => wind(r)); check("wind direction averaged over the circle", cases.every(([, want], i) => Math.abs(got[i] - want) < 0.01), "350° and 10° give " + got[0].toFixed(0) + "°");
  const without = (c, miss) => C.parseEPW([...head, ...rows.map((r) => { const q = r.split(","); q[c] = miss; return q.join(","); })].join("\n"), f);
  const box = { window: {} }; box.window = box; // Clima Morph's writer, without a page
  for (const g of ["macro/future.js", "macro/regions.js", "morph/epwout.js"]) new Function("window", "globalThis", fs.readFileSync(ROOT + "/" + g, "utf8")).call(box, box, box);
  const morphed = (c, miss) => box.ClimaMorph.morph([...head, ...rows.map((r) => { const q = r.split(","); q[c] = miss; return q.join(","); })].join("\n"), f, { level: 2, uhi: { svf: 0.4, fveg: 0.1 }, version: "check" }, { Clima: C, Mods: M, future: box.CLIMA_FUTURE, regions: box.CLIMA_REGIONS }).text;
  check("Clima Morph writes no NaN from a file without humidity or dew point", ![morphed(8, "999"), morphed(7, "99.9")].some((t) => /NaN/.test(t)));
  const full = C.parseEPW(L.join("\n"), f), F = C.processWeather(full, {}), rms = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / N8);
  for (const [name, W] of [["relative humidity", without(8, "999")], ["dew point", without(7, "99.9")]]) {
    const X = C.processWeather(W, {}), u = Array.from(X.utci.sunWind), h = X.zones.hours, h0 = F.zones.hours, dz = Math.max(...Object.keys(h0).map((k) => Math.abs(h[k] - h0[k])));
    check(`a file without ${name} gives nearly the full file's results`, u.every(isFinite) && rms(u, F.utci.sunWind) < 0.1 && dz <= 20 && W.notes.some((t) => /calculated from/.test(t)),
      `UTCI ${rms(u, F.utci.sunWind).toFixed(3)} K RMS, strategy hours within ${dz} h, natural ventilation ${h.natVent} h (full file ${h0.natVent} h), fans ${h.fan} h (${h0.fan} h)`);
  }
}
{
  const w = { Clima: C }; new Function(fs.readFileSync(ROOT + "/macro/kit.js", "utf8")).call(w); const U = w.K.U;
  const T = [["12.5 °C", "54.5 °F"], ["-4.0 °C", "24.8 °F"], ["−4.0 °C", "24.8 °F"], ["−30 °C", "−22 °F"], ["3 K", "5 °F"], ["3.0 K", "5.4 °F"], ["−6.8 K", "−12.2 °F"], ["+2 °C", "+3.6 °F"], ["+1.5 °C around 2030", "+2.7 °F around 2030"],
    ["9 to 26 °C", "48 to 79 °F"], ["−13 to 0 °C", "9 to 32 °F"], ["10.0 to 24.5 °C", "50.0 to 76.1 °F"], ["1,084 kWh/m²", "344 kBtu/ft²"], ["2 to 4 m/s", "4 to 9 mph"], ["2,500 Kd", "4,500 °F·d"], ["dew point, °C", "dew point, °F"], ["warming, K", "warming, °F"], ["differences in K.", "differences in °F."], ["Pomerantz, K. (2005)", "Pomerantz, K. (2005)"], ["25.4 mm", "1.00 in"],
    ["52.56° N, 13.31° E", "52.56° N, 13.31° E"], ["1,063 kWh/kWp", "1,063 kWh/kWp"], ["1.51 W/mK", "0.87 Btu/h·ft·°F"], ["40 %, H/W 0.5", "40 %, H/W 0.5"]];
  const si = T.every(([a]) => U.text(a) === a); U.sys = "ip"; const off = T.filter(([a, b]) => U.text(a) !== b), twice = T.filter(([, b]) => U.text(b) !== b);
  const back = ["°C", "K", "m/s", "kWh/m²", "g/kg", "mm"].every((u) => [-40, 0, 3, 21.5].every((v) => Math.abs(U.inv(U.v(v, u), u) - v) < 1e-9));
  check("imperial units: temperatures, differences, ranges and minus signs", si && !off.length && !twice.length && back, off.concat(twice).map(([a]) => a + " gives " + U.text(a)).join("; "));
}
{
  const E = Object.entries(require(ROOT + "/room/src/register.js").REG), no = E.filter(([, r]) => r.status === "assumption" && !r.why).map(([k]) => k);
  check("every assumption in Room Clima's register gives its reason", E.length > 80 && !no.length, no.join(", "));
}
{
  const { S, wx } = require(ROOT + "/room/tests/h16.js"), W = wx("Mannheim"), c = { scenario: "cellular", azimuth: 180, wwr: 0.5, opaque: "u21", uglass: 0.8, gglass: 0.45, mass: "medium", fixed: "none", shading: 2, dayAch: 1, nightAch: 1, fans: 1, supply: "outdoor", roof: "standard" };
  let same = true, runs = true, more = true; const say = [];
  for (const [use, k] of [["office", 73 / 144], ["school", 120 / 144], ["dwelling", 0.9]]) {
    const a = S.runCombo(S.context(W, use, {}), c), g = S.runCombo(S.context(W, use, { enDe: true }), c), x = S.runCombo(Object.assign(S.context(W, use, {}), { gainK: k }), c, "cool").cool, { en, ...rest } = g.cool, e = S.energySide(g.cool);
    same = same && JSON.stringify([a.heat, a.cool]) === JSON.stringify([g.heat, rest]) && S.energySide(a.cool) === a.cool && S.coolClassK(e.cPeak) === S.coolClassK(a.cool.cPeak);
    runs = runs && ["qh", "qcs", "ql", "qc", "fanE"].every((q) => e[q] === x[q]); more = more && e.qh > a.cool.qh && e.qcs <= a.cool.qcs; say.push(`${use} heating ${a.cool.qh} to ${e.qh}, cooling ${a.cool.qc} to ${e.qc} kWh/m²a`);
  }
  check("Room Clima in Germany: comfort, peak load and class unchanged", same); check("Room Clima in Germany: energy equals a run with the gains of DIN V 18599-10", runs && more, say.join("; "));
}
{
  const { S, sb, wx } = require(ROOT + "/room/tests/h16.js"), DS = sb.DaySweep, W = wx("Mannheim"), tk = DS.tvKey(0.8, 0.3), ai = S.PARAMS.azimuth.indexOf(180), off = [];
  for (const use of ["office", "dwelling"]) { const ctx = S.context(W, use, {}), J = DS.job(ctx, { scenario: "cellular", wwr: 0.5, fixed: "oh10", azs: [ai] })[ai];
    for (const b of ["none", "interior", "exterior"]) { const u = DS.floorMap(ctx, "cellular", 0.5, "oh10", 180, tk, b).ua, m = 100 * u.reduce((x, y) => x + y, 0) / u.length, f = J[b === "none" ? tk : tk + "|" + b].udi; if (Math.abs(m - f) > 1.5) off.push(`${use}, ${b}: floor ${m.toFixed(1)} %, figure ${f} %`); } }
  check("Room Clima: the coloured floor agrees with the daylight figure", !off.length, off.join("; "));
}
{
  const R = require(ROOT + "/room/src/register.js"), T = R.REG["carbon.grid.cc"].v, g = (c) => (R.gridOf(c) || [])[1];
  const none = ["USA", "ARE", "VNM", "", null, undefined, "__proto__", "constructor"].filter((c) => R.gridOf(c) !== null);
  check("Room Clima: carbon of electricity by country, also from two-letter codes, and none where CRREM has none", Object.keys(T).length === 40 && Object.values(T).every(([n, v]) => n && v > 0 && v < 1) &&
    g("DEU") === 0.082 && g("de") === g("DEU") && g(" GB ") === g("GBR") && g("GR") === g("GRC") && g("JP") === g("JPN") && !none.length, none.join(", "));
}
{
  const V = ROOT + "/room/vendor/", [sha, file] = fs.readFileSync(V + "clima-thermal.sha256", "utf8").trim().split(/\s+/), t = fs.readFileSync(V + file), P = new Function(t + "; return ClimaThermal")().parts;
  check("the thermal engine is clima-thermal as released", require("crypto").createHash("sha256").update(t).digest("hex") === sha && fs.readFileSync(ROOT + "/room/build/worker.js", "utf8").includes(t.toString()), file);
  const W = require(ROOT + "/room/tests/h16.js").wx("Mannheim"), s = P.solarPosition(W.lat, W.lon, W.tz), m = M.solarArrays(W.lat, W.lon, W.tz), I = P.irradiance({ ...W, ...s, _irr: null }, 90, 250); let d = 0;
  for (let i = 0; i < 8760; i++) { const ghi = W.dhi[i] + (s.el[i] > 0 ? W.dni[i] * Math.sin(s.el[i] * Math.PI / 180) : 0), q = M.poa(90, 250, 90 - s.el[i], s.az[i], W.dni[i], W.dhi[i], ghi, M.T.doy[i], 0.2); d = Math.max(d, Math.abs(s.el[i] - m.alt[i]), Math.abs(s.az[i] - m.az[i]), Math.abs(I.tot[i] - Math.max(0, q.tot))); }
  check("its sun and irradiance are those of the shared core", d < 1e-3, `largest difference ${d.toExponential(1)}`);
}
console.log(bad ? bad + " FAILED" : "ALL PASS"); process.exit(bad ? 1 : 0);
