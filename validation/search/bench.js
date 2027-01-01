// Search benchmark, step 2: Room Clima's search against the simulation of every design.
//   node validation/search/bench.js <case> [...]     inputs from capture.py; writes WORK/search/<case>.result.json
// Per case (one facade): the search as the page starts it (FacadeSearch.search), and every combination of the allowed levels that
// meets the daylight minimum, each simulated twice (heated; heated and cooled) with the same engine and scored with the same rules.
// The enumeration runs in worker threads.
const fs = require("fs"), path = require("path"), os = require("os"), { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const ROOT = path.join(__dirname, "../.."), OUT = path.join(process.env.WORK || path.join(__dirname, "../_work"), "search");
const H = require(ROOT + "/room/tests/h16.js"), { S, FS, SC, DS, sb } = H;
function setup(id) {
  const J = JSON.parse(fs.readFileSync(path.join(OUT, id + ".json"), "utf8")), m = J.init, w = m.wx;
  for (const k of ["t", "td", "p", "ir", "dni", "dhi", "ws"]) w[k] = Float64Array.from(w[k]);
  Object.assign(w, sb.Geo.solarPosition(w.lat, w.lon, w.tz));
  const ctx = S.context(w, m.use, { dims: m.dims, wallDepth: m.wall, coolSet: m.coolSet, coolHi: m.coolHi, coolHiFan: m.coolHiFan, gainOcc: m.gainOcc, enDe: m.enDe, fanW: m.fanW, blindCtl: m.blindCtl, blindRule: m.blindRule, blinds: m.blinds });
  // NOFANS=case,case: ceiling fans left out of both the search and the enumeration, to halve the run time
  if ((process.env.NOFANS || "").split(",").includes(id)) J.o.levels.fans = [0];
  return { ctx, o: J.o, J };
}
const dlOf = (ctx, o, dz) => { const t = o.tab[dz.wwr + "|" + dz.fixed]; return t ? t[DS.dlKey(ctx, dz)] || t[DS.tvKey(dz.uglass, dz.gglass)] || null : null; };
function designs(ctx, o) { // every combination of the allowed levels
  const top = o.scenario === "corner_top", M = FS.ALL.filter((p) => p !== "roof" || top); let L = [{ roof: "standard" }];
  for (const p of M) L = [].concat(...L.map((d) => FS.LV(o, p).map((v) => Object.assign({}, d, { [p]: v }))));
  return L.filter((dz) => { const d = dlOf(ctx, o, dz); return d && SC.daylight(d, o.dlm, o.floor).A1; }); // the daylight minimum, as the search
}
const carbon = (o, dz, E) => S.carbonOf(o.rk.dims, o.rk.cscen, dz).total + E * o.rk.grid * o.rk.years;
if (isMainThread ? require.main !== module : workerData.fine) module.exports = { S, FS, SC, setup, dlOf, designs }; // used by ../thermal/near-optimal
else if (!isMainThread) {
  // results are kept as they come (WORK/search/<case>.<worker>of<n>.part), so an interrupted run goes on where it stopped
  const { id, k, n } = workerData, { ctx, o } = setup(id), D = designs(ctx, o), part = path.join(OUT, `${id}.${k}of${n}.part`), out = fs.existsSync(part) ? fs.readFileSync(part, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  let buf = "";
  for (let i = k + n * out.length; i < D.length; i += n) {
    const dz = D[i], c = Object.assign({ scenario: o.scenario, azimuth: o.azimuth, supply: "outdoor" }, dz), row = { dz, heat: S.runCombo(ctx, c, "heat").heat, cool: S.runCombo(ctx, c, "cool").cool, dl: dlOf(ctx, o, dz) };
    row.heat.lightE = row.cool.lightE = row.dl && row.dl.light ? row.dl.light : 0; const x = FS.metrics(row, o);
    out.push([FS.keyOf(dz), x.S, x.C, x.E, x.H, x.din, carbon(o, dz, x.E)]);
    buf += JSON.stringify(out[out.length - 1]) + "\n"; if (out.length % 100 === 0) { fs.appendFileSync(part, buf); buf = ""; }
  }
  fs.appendFileSync(part, buf);
  parentPort.postMessage({ out });
} else (async () => {
  for (const id of process.argv.slice(2)) {
    const { ctx, o, J } = setup(id), t0 = Date.now(), sr = FS.search(ctx, Object.assign({}, o)), tS = (Date.now() - t0) / 1000;
    const found = sr.rows.map((r) => FS.keyOf(r.dz)), D = designs(ctx, o), dzOf = new Map(D.map((d) => [FS.keyOf(d), d]));
    console.log(id, "search", found.length, "designs in", tS.toFixed(0), "s; all", D.length);
    if (process.env.ALL === "keep") { // only the search has changed: the enumeration of the last run stands
      const f = path.join(OUT, id + ".result.json"), R = JSON.parse(fs.readFileSync(f)); fs.writeFileSync(f, JSON.stringify(Object.assign(R, { tSearch: tS, complete: sr.complete, noneA1: sr.noneA1, found }))); continue;
    }
    const n = Math.max(1, +process.env.NW || os.cpus().length), t1 = Date.now(), parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((res, rej) => { const w = new Worker(__filename, { workerData: { id, k, n } }); w.on("message", (m) => m.out && res(m.out)); w.on("error", rej); })));
    const all = [].concat(...parts), tE = n * (Date.now() - t1) / 1000;
    fs.writeFileSync(path.join(OUT, id + ".result.json"), JSON.stringify({ id, case: J.case, tSearch: tS, tAll: tE, complete: sr.complete, noneA1: sr.noneA1, levels: o.levels, rk: o.rk, limit: o.limit, found, all }));
    for (let k = 0; k < n; k++) fs.rmSync(path.join(OUT, `${id}.${k}of${n}.part`), { force: true });
    console.log(id, "enumerated", all.length, "in", (tE / 60).toFixed(0), "core minutes"); void dzOf;
  }
})();
