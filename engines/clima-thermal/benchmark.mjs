// Run time of the library on the 72 rooms that validation/performance/thermal_ep.py times in EnergyPlus: same rooms, same hourly air change, blinds and gains, one year free-running
// and one heated. In Node and in headless Chrome. "First": a window of a size and direction not seen before, so its shading is calculated; "again": the shading is known, as for most variants of
// a search. Needs WORK of the room study (validation/thermal/room-types/dump.js) and thermal_ep.json. WORK=... node engines/clima-thermal/benchmark.mjs [chrome]   Output: WORK/performance/library.json
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
import * as node from "./dist/clima-thermal.mjs";
const req = createRequire(import.meta.url), app = req("../../validation/lib/app.js"), { WORK } = req("../../validation/lib/paths.js"), HERE = path.dirname(fileURLToPath(import.meta.url));
const CITY = { mannheim: "Mannheim", bologna: "Bologna", san_francisco: "San Francisco", phoenix: "Phoenix", dubai: "Dubai", ho_chi_minh_city: "Ho Chi Minh City" };
const EP = JSON.parse(fs.readFileSync(path.join(WORK, "performance/thermal_ep.json"))), ids = new Set(EP.rows.map((r) => r.id)), plain = (w) => Object.fromEntries(["name", "lat", "lon", "tz", "t", "p", "ir", "dni", "dhi", "ws"].map((k) => [k, typeof w[k] === "object" ? Array.from(w[k]) : w[k]]));
export const weather = {};
const cases = JSON.parse(fs.readFileSync(path.join(WORK, "room_types/cases.json"))).filter((c) => ids.has(c.id)), ctx = {};
export const rooms = cases.map((c) => {
  weather[c.wx] ||= plain(app.wx(CITY[c.wx])); const k = c.wx + c.use, x = (ctx[k] ||= app.S.context(app.wx(CITY[c.wx]), c.use, {})), d = { scenario: c.scenario, azimuth: c.az, ...c.design }, shd = app.S.shadeOf(x, d), h = JSON.parse(fs.readFileSync(path.join(WORK, "room_types/js", c.id + ".json")));
  return { id: c.id, wx: c.wx, tHeat: x.use.tHeat, zone: JSON.parse(JSON.stringify(app.sb.SweepZone.buildZone(app.S.zoneParams(x, d)))), blind: shd.fc < 1 ? { ratio: shd.fc, dR: shd.dR } : null, free: h.free, heat: h.heat }; });
export function bench(lib, rooms, weather, REP) { // runs in both engines: only what it is given
  const med = (a) => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; }, out = [], W = {}; for (const k in weather) { W[k] = {}; for (const f in weather[k]) W[k][f] = Array.isArray(weather[k][f]) ? Float64Array.from(weather[k][f]) : weather[k][f]; }
  const go = (r, m, w) => { const h = r[m], z = JSON.parse(JSON.stringify(r.zone)); return lib.simulate(z, w, { airChange: h.ach, gains: h.q, heating: m === "heat" ? r.tHeat : null, blind: r.blind ? { ...r.blind, down: h.mask } : null }); };
  for (let k = 0; k < 20; k++) go(rooms[k % rooms.length], "heat", { ...W[rooms[k % rooms.length].wx] }); // warm-up of the compiler, with weather objects of their own
  const now = () => performance.now();
  for (const r of rooms) { const w = { ...W[r.wx] }; go({ ...r, zone: { ...r.zone, elements: r.zone.elements.filter((e) => e.kind !== "window") } }, "free", w); // reads the climate: the sun and the sky are known, no window yet
    for (const m of ["free", "heat"]) { const t = []; let first; for (let k = 0; k < REP; k++) { const a = now(), x = go(r, m, w); const ms = now() - a; if (k === 0) first = ms; else t.push(ms); if (!k) r.sum = x.heating; } out.push({ id: r.id, mode: m, first: m === "free" ? first : null, again: med(t), heat: r.sum }); } }
  return out; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
const res = { node: process.version, cpu: req("os").cpus()[0].model, rows: bench(node, rooms, weather, 6) };
if (process.argv[2] === "chrome") { const http = await import("node:http"), { execFileSync } = req("child_process"), dir = fs.mkdtempSync("/tmp/iso-"); fs.writeFileSync(dir + "/data.json", JSON.stringify({ rooms, weather }));
  fs.writeFileSync(dir + "/b.html", `<script type=module>import * as lib from "./lib.mjs"; const bench = ${bench}; const { rooms, weather } = await (await fetch("data.json")).json(); document.title = JSON.stringify(bench(lib, rooms, weather, 6));</script>`); fs.copyFileSync(HERE + "/dist/clima-thermal.mjs", dir + "/lib.mjs");
  const s = http.createServer((q, a) => { const f = dir + q.url; if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": f.endsWith("html") ? "text/html" : f.endsWith("json") ? "application/json" : "text/javascript", "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" }); a.end(fs.readFileSync(f)); }).listen(0);
  await new Promise((r) => s.once("listening", r)); fs.writeFileSync(dir + "/c.py", `import sys,time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); g=b.new_page(); g.goto(sys.argv[1]); g.wait_for_function("document.title.length>10",timeout=500000); print(b.version); print(g.title()); b.close()
`); const { spawn } = req("child_process"), out = await new Promise((ok) => { let t = ""; const c = spawn("python3", [dir + "/c.py", `http://127.0.0.1:${s.address().port}/b.html`]); c.stdout.on("data", (x) => (t += x)); c.stderr.on("data", (x) => process.stderr.write(x)); c.on("close", () => ok(t)); }); s.close();
  const i = out.indexOf("\n"); res.chrome = { version: out.slice(0, i), rows: JSON.parse(out.slice(i + 1)) }; }
fs.writeFileSync(path.join(WORK, "performance/library.json"), JSON.stringify(res));
const q = (a, p) => { a = a.slice().sort((x, y) => x - y); const k = (a.length - 1) * p, i = k | 0; return a[i] + (a[Math.min(i + 1, a.length - 1)] - a[i]) * (k - i); }, show = (a) => `${q(a, 0.5).toFixed(1)} ms (${q(a, 0.1).toFixed(1)} to ${q(a, 0.9).toFixed(1)})`;
for (const [n, rows] of [["Node " + res.node, res.rows], ...(res.chrome ? [["Chrome " + res.chrome.version, res.chrome.rows]] : [])]) { console.log(n, "| again", show(rows.map((r) => r.again)), "| first", show(rows.filter((r) => r.first != null).map((r) => r.first)));
  for (const ts of [6, 1]) { const e = EP.rows.filter((r) => r.ts === ts && r.ok), by = Object.fromEntries(rows.map((r) => [r.id + r.mode, r])), f = (sub) => e.map((r) => ((r.ep_s - sub) * 1000) / by[r.id + r.mode].again), f1 = e.filter((r) => by[r.id + r.mode].first).map((r) => (r.ep_s * 1000) / by[r.id + r.mode].first);
    console.log("  EnergyPlus,", 60 / ts, "min step:", q(e.map((r) => r.ep_s), 0.5).toFixed(2), "s; ratio again", q(f(0), 0.5).toFixed(0), `(${q(f(0), 0.1).toFixed(0)} to ${q(f(0), 0.9).toFixed(0)}), less start-up`, q(f(0.21), 0.5).toFixed(0), "; ratio first", q(f1, 0.5).toFixed(0)); } }
}
