// Checks of the shared core that need no outside tool: node validation/climate-reading/core_checks.js (weather/fetch.py not needed)
// 1 German annex: Macro Clima, Clima Compare and Room Clima give the same limits in every hour; hourly outdoor temperature.
// 2 Ventilation zones: humidity limits after Givoni (1992, figure 4); the zone counts follow them.
// 3 Sky radiation where the file has none: opaque cloud cover, then total cloud cover, then half cover; the source is named.
// 4 Heat island: highest value once a day, near zero 4 h after sunrise, no step at 08:00.
// 5 Weather files with several records per hour: Macro, Micro and Room Clima read the hourly means; incomplete years are refused.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../.."), DIR = ROOT + "/macro/data/epw/";
const C = require(ROOT + "/macro/core.js"), M = require(ROOT + "/shared/climamods.js");
const page = { Clima: C, K: { fmt: String, esc: String } }; // the page's sections, without a page
new Function(fs.readFileSync(ROOT + "/macro/sections.js", "utf8")).call(page); const S = page.Sections;
const src = fs.readFileSync(ROOT + "/room/src/core.js", "utf8"), reg = fs.readFileSync(ROOT + "/room/src/register.js", "utf8");
const m = reg.match(/"na\.band": \{ v: (\{.*?\} \}|\{[^{}]*\{[^{}]*\} \})/), NAB = eval("(" + m[1] + ")");
const roomNa = (te) => (te <= NAB.below ? NAB.low : te >= NAB.above ? NAB.high : NAB.low - NAB.slope * NAB.below + NAB.slope * te);
let bad = 0; const check = (n, ok, info) => { console.log((ok ? "ok    " : "FAIL  ") + n + (info ? ": " + info : "")); if (!ok) bad++; };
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
console.log(bad ? bad + " FAILED" : "ALL PASS"); process.exit(bad ? 1 : 0);
