// Near-optimal designs, step 4: how much does the imposed operation exaggerate the overheating in EnergyPlus? The app's own engine runs the
// German cases again with 0.6 W/m² more heat in every hour (about +0.3 to +0.4 K in summer), once with the hourly windows and blinds of the
// first run, as EnergyPlus gets them, and once with its own control, which can react to the warmer room. Writes feedback.md.
const fs = require("fs"), path = require("path"), P = require("../../lib/paths.js"), { S, setup } = require("../../search/bench.js"), sb = require("../../../room/tests/h16.js").sb, G = sb.Geo;
const R = path.join(P.WORK, "near_optimal"), X = 0.6, cache = {}, T = {};
for (const c of JSON.parse(fs.readFileSync(R + "/cases.json")).filter((x) => x.wx === "mannheim")) {
  const j = JSON.parse(fs.readFileSync(`${R}/js/${c.id}.json`)).heat, ep = JSON.parse(fs.readFileSync(`${R}/runs/${c.id}_heat/res.json`)).top;
  const st = (top) => { let h = 0, k = 0; for (let i = 0; i < 8760; i++) if (j.occ[i] && top[i] > j.hi[i]) { h++; k += top[i] - j.hi[i]; } return [100 * h / c.o.nOcc, k]; };
  const { ctx } = cache[c.group] || (cache[c.group] = setup(c.group)), d = Object.assign({ scenario: c.scenario, azimuth: c.az, supply: "outdoor" }, c.design);
  const zone = sb.SweepZone.buildZone(S.zoneParams(ctx, d)), shd = S.shadeOf(ctx, d), e = G.Iso52016(zone, ctx.wx, { shade: shd.fc < 1 ? { tau: 0, rho: 0, ratio: shd.fc, dR: shd.dR } : null, wind: { terrain: "station" }, fw: "angle", solOnWindows: false, skySplit: true, skyShade: true });
  const fixed = new Float64Array(8760), step = (i, rec) => {
    const p = { hVe: ctx.rho[i] * 1006 / 3600 * zone.volume * j.ach[i], thSup: ctx.wx.t[i], qInt: (j.q[i] + X) * zone.floorArea, phiHC: 0, shadeMask: j.mask[i] }; let r = e.trial(i, p);
    if (r.thOp < ctx.use.tHeat) { p.phiHC = 1000; const r1 = e.trial(i, p); p.phiHC = 1000 * (ctx.use.tHeat - r.thOp) / (r1.thOp - r.thOp); r = e.trial(i, p); }
    e.commit(r); if (rec) fixed[i] = r.thOp; return [r.thAir, r.thOp]; };
  S.warmUp((i) => step(i, false)); for (let i = 0; i < 8760; i++) step(i, true);
  const u = ctx.use, g0 = ctx.gOcc, gu = u.gainUnocc; ctx.gOcc = (g0 != null ? g0 : u.gainOcc) + X; u.gainUnocc = gu + X; const own = S.simulate(ctx, d, "heat", true).top; ctx.gOcc = g0; u.gainUnocc = gu;
  (T[c.group] = T[c.group] || []).push([st(j.top), st(fixed), st(own), st(ep)]);
}
const f = (rows, k) => { const m = (q) => rows.reduce((s, r) => s + r[k][q], 0) / rows.length; return `${m(0).toFixed(1)} %, ${m(1).toFixed(0)} K·h/a`; };
const L = ["# Does the imposed operation exaggerate overheating?", "", "Share of occupied hours above the German band and degree-hours above it, mean of the ten best designs of each case. The app accepts up to 5 % of hours.", "",
  "| Case | App | App, 0.6 W/m² warmer, windows and blinds of the first run | App, 0.6 W/m² warmer, its own control | EnergyPlus, windows and blinds of the app |", "|---|---|---|---|---|"].concat(Object.entries(T).map(([g, r]) => `| ${g.replace(/_/g, " ")} | ${f(r, 0)} | ${f(r, 1)} | ${f(r, 2)} | ${f(r, 3)} |`));
fs.writeFileSync(path.join(__dirname, "feedback.md"), L.join("\n") + "\n"); console.log(L.join("\n"));
