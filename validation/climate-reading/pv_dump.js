// PV potential (Macro Clima), step 1: yields of macro/core.js for comparison in pv_verify.py. Weather files: weather/fetch.py.
const fs = require('fs'), path = require('path'), { WORK, WX } = require('../lib/paths.js'), C = require(path.join(__dirname, '..', '..', 'macro', 'core.js'));
const OUT = path.join(WORK, 'macro'); fs.mkdirSync(OUT, { recursive: true });
const PLANES = [[0, 180], [15, 180], [35, 180], [60, 180], [30, 90], [30, 270], [35, 45], [90, 0], [90, 90], [90, 180], [90, 270]]; // tilt, orientation from north
const ROWS = [[10, 180, 0.8], [25, 180, 0.5], [35, 180, 0.7], [10, 90, 0.45]];                                                    // and slant length / row pitch
const res = { PV: C.PV, planes: PLANES, rows: ROWS, files: {} };
const pick = (r) => ({ annual: r.annual, monthly: Array.from(r.monthly), st: r.st });
for (const f of fs.readdirSync(WX).filter((x) => x.endsWith('.epw') && !x.startsWith('app_')).sort()) {
  const W = C.parseEPW(fs.readFileSync(path.join(WX, f), 'latin1'), f), S = C.solarArrays(W.meta.lat, W.meta.lon, W.meta.tz), pv = C.pvPotential(W, S), P = C.pvPrep(W, S), a = (x) => Array.from(x);
  res.files[f] = { lat: W.meta.lat, lon: W.meta.lon, tz: W.meta.tz, dbt: a(W.dbt), ws: a(W.ws), dni: a(W.dni), dhi: a(W.dhi), ghi: a(W.ghi), alb: a(W.alb), best: pv.map.best,
    planes: PLANES.map(([t, z]) => pick(C.pvRun(P, t, z))), rows: ROWS.map(([t, z, g]) => pick(C.pvRun(P, t, z, false, g))), bestRun: pick(pv.planes.best), hourly: a(C.pvRun(P, 35, 180, true).hourly) };
}
fs.writeFileSync(path.join(OUT, 'pv.json'), JSON.stringify(res)); console.log('written');
