// Near-optimal designs, step 1: for each case of ../../search (one facade, every design simulated by the app), the ten best designs under
// the priority Balanced, run again with their hourly operation for EnergyPlus, without cooling and with cooling.
// Output: WORK/near_optimal/cases.json, WORK/near_optimal/js/<case>.json
const fs = require("fs"), path = require("path"), P = require("../../lib/paths.js"), { S, FS, SC, setup, dlOf } = require("../../search/bench.js"), sb = require("../../../room/tests/h16.js").sb;
// STUDY and PICKS (a JSON file: case -> list of design keys) let ../../robustness use the same step for its own designs
const PICKS = process.env.PICKS ? JSON.parse(fs.readFileSync(process.env.PICKS)) : null, OUT = path.join(P.WORK, process.env.STUDY || "near_optimal"), IN = path.join(P.WORK, "search"), N = +process.env.TOP || 10; fs.mkdirSync(OUT + "/js", { recursive: true });
const KEY = { Mannheim: "mannheim", Bologna: "bologna", "San Francisco": "san_francisco", Phoenix: "phoenix", Dubai: "dubai", "Ho Chi Minh City": "ho_chi_minh_city" };
const cases = [], r2 = (a) => Array.from(a, (x) => +x.toFixed(3));
for (const f of fs.readdirSync(IN).filter((x) => x.endsWith(".result.json") && (!PICKS || PICKS[x.slice(0, -12)])).sort()) {
  const R = JSON.parse(fs.readFileSync(path.join(IN, f))), { ctx, o } = setup(R.id), rk = o.rk, o0 = { w: rk.pri[0], limit: o.limit, target: rk.target, upper: rk.upper, dlT: rk.dlT, maxOut: rk.maxOut, dinLim: rk.dinLim, noC: rk.noC };
  const M = R.all.map(([k, Sx, C, E, H, din]) => ({ k, m: { A1: true, S: Sx, C, E, H, din } })); M.forEach((x) => { x.q = SC.score(x.m, o0).q; }); M.sort((a, b) => b.q - a.q);
  const uniq = PICKS ? PICKS[R.id].map((k) => M.find((x) => x.k === k)) : []; if (!PICKS) for (const x of M) { if (uniq.length >= N) break; if (!uniq.some((y) => Math.abs(y.q - x.q) < 1e-12)) uniq.push(x); } // designs with identical results (a measure without effect) count once
  uniq.forEach((x, j) => {
    const v = x.k.split("|"), dz = {}; FS.ALL.forEach((p, i) => { const t = v[i]; dz[p] = t !== "" && isFinite(+t) ? +t : t; });
    const d = Object.assign({ scenario: o.scenario, azimuth: o.azimuth, supply: "outdoor" }, dz), zp = S.zoneParams(ctx, d), zone = sb.SweepZone.buildZone(zp), shd = S.shadeOf(ctx, d);
    const he = S.simulate(ctx, d, "heat", true), lim = ctx.coolHi, limF = ctx.coolHiFan, co = S.simulate(ctx, d, { cool: lim, coolFan: limF }, true), sum = S.runCombo(ctx, d, "cool").cool, es = S.energySide(sum), id = `${R.id}__${j}`, L = d.fans && limF ? limF : lim, dl = dlOf(ctx, o, dz);
    const en = ctx.enK && ctx.enK !== 1 ? S.simulate(Object.assign({}, ctx, { gainK: ctx.enK }), d, { cool: lim, coolFan: limF }, true) : null; // Germany: the energy comes from a run of its own, with the gains of DIN V 18599-10
    const key = o.key + (dz.fans && o.fanOk ? "_fan" : ""), hi = Array.from(ctx.BN.B[o.key].hi, (h, i) => (dz.fans && o.fanOk && he.fanMask && he.fanMask[i] ? h + 1.8 : h));
    cases.push({ id, group: R.id, place: j, wx: KEY[R.case[0]], use: ctx.useKey, scenario: o.scenario, az: o.azimuth, design: dz, dims: [zp.width, zp.depth, zp.height], wall: ctx.wall, fixed: S.FIXED[dz.fixed], tHeat: ctx.use.tHeat, shade: { key: shd.key, fc: shd.fc, dR: shd.dR },
      elements: zone.elements.filter((e) => e.kind === "opaque").map((e) => ({ id: e.id, area: e.area, layers: e.layers, aSol: e.aSol, bc: e.bc, tilt: e.tilt })),
      windows: zone.elements.filter((e) => e.kind === "window").map((e) => ({ wall: e.id.slice(4), area: e.area, U: e.U, g: e.g, frame: e.frame, rect: sb.SweepZone.windowRect(e.id.endsWith("A") ? zp.width : zp.depth, zp.height, zp.wwr, e.frame) })), winBits: he.winBits,
      app: { m: x.m, q: x.q, qh: he.heat, qhc: (en || co).heat, qc: (en || co).cool, light: dl && dl.light ? dl.light : 0, fanE: he.fanE, fanEc: (en || co).fanE, ql: [es.ql30, es.ql50, es.ql] }, o: { rk: o0, copH: o.copH, coolOut: rk.coolOut, nOcc: rk.nOcc, key } });
    fs.writeFileSync(`${OUT}/js/${id}.json`, JSON.stringify({ heat: { ach: r2(he.achH), mask: Array.from(he.bmask), q: r2(he.qIntH), top: r2(he.top), hi: r2(hi), occ: Array.from(ctx.occ) }, cool: { ach: r2(co.achH), mask: Array.from(co.bmask), q: r2(co.qIntH), lim: Array.from(L, (h, i) => (ctx.occ[i] ? +h.toFixed(3) : 99)) },
      energy: en ? { ach: r2(en.achH), mask: Array.from(en.bmask), q: r2(en.qIntH), lim: Array.from(L, (h, i) => (ctx.occ[i] ? +h.toFixed(3) : 99)) } : undefined }));
  });
}
fs.writeFileSync(OUT + "/cases.json", JSON.stringify(cases)); console.log(cases.length, "designs");
