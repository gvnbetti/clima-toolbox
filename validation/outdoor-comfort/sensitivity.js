// Outdoor comfort, sensitivity study: how far each uncertain value of Micro Clima can move the recommended design.
// Every value is set to the low and high end of its range, one at a time, on the current engine (WORK/micro_engine.js, written
// by verify_dump.js). Six climates, three uses, 700 designs: five shadings, seven grounds, four wind exposures, five spaces.
// Space given: the best shading, ground and wind within each space (the usual task). Space free: the best of all 700.
// Loss: share of occupied hours without thermal stress given up by keeping the design found with the default values.
// Usage: node sensitivity.js [climate index] -> WORK/outdoor/sens_<i>.json;  node sensitivity.js report -> the tables of sensitivity.md
const fs = require('fs'), path = require('path'), { WORK } = require('../lib/paths.js'), H = require('../lib/app.js');
const MC = require(path.join(WORK, 'micro_engine.js')), OUT = path.join(WORK, 'outdoor'); fs.mkdirSync(OUT, { recursive: true });
const id = (L, x) => L.find((e) => e.id === x), S = (x) => id(MC.SHADING, x), G = (x) => id(MC.GROUND, x), W = (x) => id(MC.WIND, x);
const set = (o, k) => ({ get: () => o[k], put: (v) => { o[k] = v; } }), many = (list) => ({ get: () => list.map((q) => q.get()), put: (v) => list.forEach((q, i) => q.put(Array.isArray(v) ? v[i] : v)) });
const scale = (list, f) => list.map((q) => q.get() * f), P = MC.PAR;
const street = many(MC.ENCL.filter((e) => /^canyon/.test(e.kind)).map((e) => set(e, 'wf'))), court = many(MC.ENCL.filter((e) => e.kind === 'court').map((e) => set(e, 'wf'))), wall = many(MC.ENCL.filter((e) => e.kind === 'wall').map((e) => set(e, 'wf')));
const trees = (k) => many([set(S('decid'), k), set(S('ever'), k)]), built = (k) => many([set(S('canopy'), k), set(S('oper'), k)]);
const edge = many([set(P, 'canopyLo'), set(P, 'canopyHi')]);
// name, default (text), low (text), high (text), basis, handle, low value, high value
const V = [
  ['Partial wind shelter', '0.65', '0.5', '0.8', 'assumption', set(W('part'), 'f'), 0.5, 0.8],
  ['Full wind shelter and seasonal screen', '0.35', '0.2', '0.5', 'assumption', many([set(W('shel'), 'f'), set(W('screen'), 'fOn')]), 0.2, 0.5],
  ['Wind beside a single wall', '0.83', '0.65', '1', 'derived', wall, 0.65, 1],
  ['Wind in streets', '0.32 / 0.28 / 0.22', '× 0.7', '× 2.3', 'source', street, scale(street.get().map((v) => ({ get: () => v })), 0.7), scale(street.get().map((v) => ({ get: () => v })), 2.3)],
  ['Wind in courtyards', '0.32 / 0.28 / 0.22', '× 0.5', '× 1.6', 'assumption', court, scale(court.get().map((v) => ({ get: () => v })), 0.5), scale(court.get().map((v) => ({ get: () => v })), 1.6)],
  ['Moisture of permeable paving', '0.08', '0.04', '0.12', 'source', set(G('perm'), 'beta'), 0.04, 0.12],
  ['Moisture of gravel', '0.02', '0', '0.05', 'assumption', set(G('gravel'), 'beta'), 0, 0.05],
  ['Moisture of grass', '0.35', '0.2', '0.5', 'source', set(G('grass'), 'beta'), 0.2, 0.5],
  ['Sun through a tree in leaf', '12 %', '5 %', '20 %', 'source', trees('tb'), 0.05, 0.2],
  ['Sun through a bare tree', '50 %', '40 %', '65 %', 'source', set(S('decid'), 'tbOff'), 0.4, 0.65],
  ['Sky covered by a tree', '70 %', '55 %', '85 %', 'derived', trees('c'), 0.55, 0.85],
  ['Sun through a membrane', '10 %', '5 %', '20 %', 'source', built('tb'), 0.05, 0.2],
  ['Sun absorbed by a membrane', '15 %', '5 %', '30 %', 'source', set(P, 'canAbs'), 0.05, 0.3],
  ['Sky covered by a membrane', '60 %', '45 %', '75 %', 'derived', built('c'), 0.45, 0.75],
  ['Shade edge (sun altitude)', '25 to 45°', '15 to 35°', '35 to 55°', 'derived', edge, [15, 35], [35, 55]],
  ['Wind at body height', '0.7', '0.6', '0.8', 'derived', set(P, 'hcHeight'), 0.6, 0.8],
  ['Wall albedo', '0.3', '0.2', '0.5', 'source', set(MC.WALL, 'alb'), 0.2, 0.5],
  ['Leaf stomatal resistance', '200 s/m', '100 s/m', '400 s/m', 'source', set(MC.LEAF, 'rs'), 100, 400],
  ['Daytime canopy cooling at 80 % canopy *', '1 K', '0.5 K', '1.5 K', 'source', set(P, 'capCanopy'), 0.5, 1.5]];
const USES = { cafe: { h0: 11, h1: 22, k: 'utciS' }, plaza: { h0: 8, h1: 22, k: 'utci' }, all: { h0: 0, h1: 24, k: 'utci' } };
const E_IDX = ['open', 'wS', 'court1', 'canEW1', 'canNS1'].map((x) => MC.ENCL.findIndex((e) => e.id === x)), D = [];
for (const e of E_IDX) for (const s of [0, 1, 2, 3, 4]) for (const g of [0, 1, 2, 3, 4, 5, 6]) for (const w of [0, 1, 2, 3]) D.push({ s, g, w, e });
function run(wx, canopy) {
  const c = MC.prepare(wx, { urban: true, svf: 0.6, fveg: 0.2, canopy, leafFrom: 3, leafTo: 9 }), Wl = MC.walls(c, MC.wallFacesFor(E_IDX)), leaf = MC.seasonMask(3, 9, wx.lat), opt = { leaf, screen: leaf.map((x) => 1 - x) };
  const r = Object.fromEntries(Object.keys(USES).map((u) => [u, new Float64Array(D.length)]));
  D.forEach((d, k) => { const x = MC.scenario(c, Wl, d, opt);
    for (const u in USES) { const U = USES[u], a = x[U.k]; let n = 0, m = 0; for (let i = 0; i < 8760; i++) { const h = i % 24; if (h < U.h0 || h >= U.h1) continue; m++; if (a[i] >= 90 && a[i] <= 260) n++; } r[u][k] = 100 * n / m; } });
  return r;
}
const rank = (a) => { const o = Array.from(a, (_, i) => i).sort((i, j) => a[i] - a[j]), r = new Float64Array(a.length); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && a[o[j + 1]] === a[o[i]]) j++; for (let k = i; k <= j; k++) r[o[k]] = (i + j) / 2; i = j + 1; } return r; };
const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let s = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); p += (a[i] - ma) ** 2; q += (b[i] - mb) ** 2; } return s / Math.sqrt(p * q); };
const top = (a, idx) => idx.reduce((b, i) => (a[i] > a[b] ? i : b), idx[0]), ALL = D.map((_, i) => i), PER = E_IDX.map((e) => ALL.filter((i) => D[i].e === e));
const lab = (d) => [MC.SHADING[d.s].id, MC.GROUND[d.g].id, MC.WIND[d.w].id, MC.ENCL[d.e].id].join(' ');
if (process.argv[2] !== 'report') {
  const ci = +process.argv[2], rec = H.WX[ci], w = H.wx(rec.name), wx = { name: rec.name, lat: w.lat, lon: w.lon, tz: w.tz, t: w.t, td: w.td, ir: w.ir, dni: w.dni, dhi: w.dhi, ws: w.ws };
  const base = { 10: run(wx, 10), 80: run(wx, 80) }, out = { climate: rec.name, base: {}, rows: [] };
  for (const u in USES) out.base[u] = PER.map((idx) => { const b = top(base[10][u], idx); return [lab(D[b]), +base[10][u][b].toFixed(1)]; });
  const compare = (name, lv, b, r) => { for (const u in USES) { const f = top(b[u], ALL), n = top(r[u], ALL), per = PER.map((idx) => { const f1 = top(b[u], idx), n1 = top(r[u], idx); return [f1 === n1, r[u][n1] - r[u][f1], lab(D[f1]), lab(D[n1])]; });
    out.rows.push({ name, lv, use: u, same: f === n, loss: r[u][n] - r[u][f], from: lab(D[f]), to: lab(D[n]), rho: corr(rank(b[u]), rank(r[u])), space: D[f].e === D[n].e, per }); } };
  for (const v of V) { const can = v[0].includes('*') ? 80 : 10, d0 = v[5].get(); for (const [lv, x] of [['low', v[6]], ['high', v[7]]]) { v[5].put(x); const r = run(wx, can); v[5].put(d0); compare(v[0], lv, base[can], r); } }
  // the values of release 0.24.0: wind 0.8 / 0.65 / 0.5 in streets, 0.6 / 0.45 / 0.3 in courtyards, 0.85 beside a wall
  const o = { street: street.get(), court: court.get(), wall: wall.get() }; MC.ENCL.forEach((e) => { if (/^canyon/.test(e.kind)) e.wf = { 0.5: 0.8, 1: 0.65, 2: 0.5 }[e.hw]; if (e.kind === 'court') e.wf = { 0.5: 0.6, 1: 0.45, 2: 0.3 }[e.hw]; if (e.kind === 'wall') e.wf = 0.85; });
  const r = run(wx, 10); street.put(o.street); court.put(o.court); wall.put(o.wall); compare('_old', 'old', base[10], r);
  fs.writeFileSync(path.join(OUT, `sens_${ci}.json`), JSON.stringify(out)); console.log(rec.name, 'done');
} else {
  const R = H.WX.map((_, i) => JSON.parse(fs.readFileSync(path.join(OUT, `sens_${i}.json`)))), rows = R.flatMap((x) => x.rows.map((y) => Object.assign({ climate: x.climate }, y)));
  const st = (f) => { const q = rows.filter(f), per = q.flatMap((x) => x.per); return { n: q.length, same: q.filter((x) => x.same).length, loss: Math.max(...q.map((x) => x.loss)), rho: Math.min(...q.map((x) => x.rho)), np: per.length, sameP: per.filter((x) => x[0]).length, lossP: Math.max(...per.map((x) => x[1])), in1: per.filter((x) => x[1] <= 1).length }; };
  const T = V.map((v) => [v, st((x) => x.name === v[0])]).sort((a, b) => b[1].lossP - a[1].lossP), A = st((x) => x.name !== '_old'), O = st((x) => x.name === '_old');
  fs.writeFileSync(path.join(OUT, 'sens_summary.json'), JSON.stringify({ A, O, T: T.map(([v, s]) => [v[0], s]) }, null, 1));
  console.log(JSON.stringify({ A, O }, null, 1));
  console.log('| Value | Default | Low | High | Basis | Same design, space given | Largest loss, space given (points) | Same design, space free | Largest loss, space free (points) | Lowest rank correlation |\n|---|---|---|---|---|---|---|---|---|---|');
  for (const [v, s] of T) console.log(`| ${v[0]} | ${v[1]} | ${v[2]} | ${v[3]} | ${v[4]} | ${s.sameP} of ${s.np} | ${s.lossP.toFixed(1)} | ${s.same} of ${s.n} | ${s.loss.toFixed(1)} | ${s.rho.toFixed(3)} |`);
}
