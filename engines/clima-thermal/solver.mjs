// What the solution method is worth, with the library itself: the patch of validation/performance/solver.js (full matrix of all nodes set up and eliminated every hour) in a copy of dist/, on the
// 72 rooms of benchmark.mjs, and the standard as written with its fixed coefficients. WORK=... node engines/clima-thermal/solver.mjs   Output: WORK/performance/library_solver.json
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createRequire } from "node:module";
import { bench, rooms, weather } from "./benchmark.mjs"; import * as lib from "./dist/clima-thermal.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), { WORK } = createRequire(import.meta.url)("../../validation/lib/paths.js"), js = fs.readFileSync(HERE + "/../../validation/performance/solver.js", "utf8");
const END = js.match(/const END = '(.*)';/)[1], body = js.slice(js.indexOf("src.replace(END, `") + 18, js.indexOf("`);\nfs.writeFileSync")), src = fs.readFileSync(HERE + "/dist/clima-thermal.mjs", "utf8");
if (src.split(END).length !== 2) throw new Error("the engine has changed: adapt the patch"); const f = path.join(WORK, "performance/library_full.mjs"); fs.writeFileSync(f, src.replace(END, () => body));
const full = await import(pathToFileURL(f)), q = (a, p) => { a = a.slice().sort((x, y) => x - y); const k = (a.length - 1) * p, i = k | 0; return a[i] + (a[Math.min(i + 1, a.length - 1)] - a[i]) * (k - i); };
const std = { simulate: (z, w, o) => lib.simulate(z, w, { ...o, method: "standard" }) }, out = {};
for (const [n, l, r] of [["chains", lib, 6], ["standard", std, 6], ["full", full, 3]]) { const x = bench(l, rooms, weather, r); out[n] = { median: q(x.map((y) => y.again), 0.5), p10: q(x.map((y) => y.again), 0.1), p90: q(x.map((y) => y.again), 0.9), heat: x.reduce((s, y) => s + y.heat, 0) }; console.log(n, out[n]); }
fs.writeFileSync(path.join(WORK, "performance/library_solver.json"), JSON.stringify(out));
