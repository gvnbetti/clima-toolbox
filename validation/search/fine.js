// Finer window sizes: the refinement in steps of 5 % against the simulation of every design with the sizes it adds.
//   node validation/search/fine.js      reads WORK/search/fine_mannheim_office_S.zip (saved from the app: Mannheim, office, south, "Refine the window size in 5% steps") and the inputs of
//   capture.py; writes WORK/search/fine.json and prints the tables of README.md
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process"), { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const { S, FS, SC, setup, dlOf, designs } = require("./bench.js"), OUT = path.join(process.env.WORK || path.join(__dirname, "../_work"), "search"), id = "mannheim_office_S";
const st = JSON.parse(execFileSync("unzip", ["-p", path.join(OUT, "fine_" + id + ".zip")], { maxBuffer: 1e9 })).st, { ctx, o } = setup(id);
Object.assign(o.rk, { grid: 0.082, target: 12, upper: 27 }); // as in trace.js
for (const k in st.dl.cellular) o.tab[k] = st.dl.cellular[k][4];
o.levels = Object.assign({}, o.levels, { wwr: [0.2, 0.35, 0.5, 0.65, 0.8].concat(st.wwrFine).sort() });
const D = designs(ctx, o), sim = (dz) => { const c = Object.assign({ scenario: o.scenario, azimuth: o.azimuth, supply: "outdoor" }, dz), row = { dz, heat: S.runCombo(ctx, c, "heat").heat, cool: S.runCombo(ctx, c, "cool").cool, dl: dlOf(ctx, o, dz) };
  row.heat.lightE = row.cool.lightE = row.dl && row.dl.light ? row.dl.light : 0; return FS.metrics(row, o); };
if (!isMainThread) { const out = []; for (let i = workerData.k; i < D.length; i += workerData.n) out.push([FS.keyOf(D[i]), sim(D[i])]); parentPort.postMessage(out); }
else (async () => {
  const n = os.cpus().length, t0 = Date.now(), all = new Map([].concat(...await Promise.all(Array.from({ length: n }, (_, k) => new Promise((res, rej) => { const w = new Worker(__filename, { workerData: { k, n, fine: true } }); w.on("message", res); w.on("error", rej); })))));
  const found = new Set(st.fac.cellular[4].rows.map((x) => FS.keyOf(x.dz))), dz = new Map(D.map((d) => [FS.keyOf(d), d])), coarse = (k) => [0.2, 0.35, 0.5, 0.65, 0.8].includes(dz.get(k).wwr);
  const P = { balanced: [1, 1, 1], daylight: [4, 1, 1], comfort: [1, 4, 1], energy: [1, 1, 4], "daylight, comfort": [5, 5, 2], "daylight, energy": [5, 2, 5], "comfort, energy": [2, 5, 5] }, res = {};
  const best = (keys, w) => { const s = w.reduce((a, b) => a + b), o0 = { w: w.map((x) => x / s), limit: o.limit, target: o.rk.target, upper: o.rk.upper, dlT: o.rk.dlT, maxOut: o.rk.maxOut, dinLim: o.rk.dinLim, noC: o.rk.noC }; let b = null;
    for (const k of keys) { const q = SC.score(all.get(k), o0); if (!b || (q.t.all && !b.ok) || (q.t.all === b.ok && q.q > b.q)) b = { k, q: q.q, ok: q.t.all, m: all.get(k) }; } return b; };
  const K = [...all.keys()], miss = [...found].filter((k) => !all.has(k)).length, F = K.filter((k) => found.has(k));
  for (const p in P) { const a = best(K.filter(coarse), P[p]), f = best(F, P[p]), e = best(K, P[p]); res[p] = { coarse: a, fine: f, every: e }; const s = (x) => `${Math.round(100 * dz.get(x.k).wwr)} % ${dz.get(x.k).fixed} ${dz.get(x.k).shading}, score ${x.q.toFixed(4)}, daylight ${(100 * x.m.S).toFixed(0)}, C ${x.m.C.toFixed(0)}, E ${x.m.E.toFixed(1)}`; console.log(p, "\n  15 %:", s(a), "\n  5 %: ", s(f), "\n  every:", s(e)); }
  console.log(D.length, "designs in", ((Date.now() - t0) / 60000).toFixed(1), "min; simulated by the app", found.size, "not in the list", miss);
  const b = dz.get(best(F, P.balanced).k), sweep = o.levels.wwr.map((w) => { const d = Object.assign({}, b, { wwr: w }), t = dlOf(ctx, o, d), x = SC.daylight(t, o.dlm, o.floor), m = all.get(FS.keyOf(d)); return [Math.round(w * 100), +(100 * x.S).toFixed(1), !!x.A1, m ? [Math.round(m.C), +m.E.toFixed(1)] : null, t.udi, t.udiLo, t.udiHi]; });
  console.log("best design at every size", JSON.stringify(b)); sweep.forEach((x) => console.log("  ", JSON.stringify(x)));
  fs.writeFileSync(path.join(OUT, "fine.json"), JSON.stringify({ res, sweep, n: D.length, found: found.size }));
})();
