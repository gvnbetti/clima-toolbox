// What the two approximations of the solution cost in temperature: wind in steps of 0.5 m/s and the table of the interior convection, each against a copy of dist/ with much finer steps
// (0.02 m/s, a hundred times finer table), on the 72 rooms of benchmark.mjs, free-running. WORK=... node engines/clima-thermal/approximations.mjs   Output: WORK/performance/library_approximations.json
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createRequire } from "node:module";
import { rooms, weather } from "./benchmark.mjs"; import * as lib from "./dist/clima-thermal.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), { WORK } = createRequire(import.meta.url)("../../validation/lib/paths.js"), src = fs.readFileSync(HERE + "/dist/clima-thermal.mjs", "utf8");
const WIND = [["const BIN = 0.5", "const BIN = 0.02"], ["Uint8Array.from({ length: 8760 }, (_, i) => Math.min(40,", "Uint16Array.from({ length: 8760 }, (_, i) => Math.min(1200,"], ["new Array(41).fill(null)", "new Array(1201).fill(null)"], ["new Array((41 * 4) << nW)", "new Array((1201 * 4) << nW)"]];
const TABLE = [["HCN = 320", "HCN = 32000"], ["Math.pow(k / 100, 4)", "Math.pow(k / 10000, 4)"], ["s0 = 100 * sqrt", "s0 = 10000 * sqrt"]];
const patch = (rules) => rules.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error("the engine has changed: adapt the patch: " + a); return s.split(a).join(b); }, src);
const out = {};
for (const [name, rules] of [["wind", WIND], ["table", TABLE], ["both", [...WIND, ...TABLE]]]) {
  const f = path.join(WORK, `performance/library_fine_${name}.mjs`); fs.writeFileSync(f, patch(rules)); const fine = await import(pathToFileURL(f));
  let max = 0, rmse = 0, dh = 0, all = 0;
  for (const q of rooms) {
    const h = q.free, run = (l) => l.simulate(q.zone, weather[q.wx], { airChange: h.ach, gains: h.q, heating: null, blind: q.blind ? { ...q.blind, down: h.mask } : null }).operative;
    const a = run(lib), b = run(fine); let e = 0; for (let i = 0; i < 8760; i++) { const d = a[i] - b[i]; max = Math.max(max, Math.abs(d)); e += d * d; }
    rmse = Math.max(rmse, Math.sqrt(e / 8760)); dh += lib.degreeHours(a, 26) - lib.degreeHours(b, 26); all += lib.degreeHours(b, 26);
  }
  out[name] = { maxHourlyK: max, largestRmseK: rmse, degreeHoursPercent: (100 * dh) / all }; console.log(name, out[name]);
}
fs.writeFileSync(path.join(WORK, "performance/library_approximations.json"), JSON.stringify(out));
