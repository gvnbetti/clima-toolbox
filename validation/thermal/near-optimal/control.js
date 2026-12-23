// Near-optimal designs, step 4: what EnergyPlus needs to run the app's control rules on its own temperatures: per hour the occupancy, whether the sun on each
// window is above the blind threshold of its facade, the air flow of the window at 1 K, the cooling limit and the smallest air change that keeps the room dry
// (cooled run). The rules themselves are in ep_control.py. Also checks that these inputs, with the app's own temperatures, give back the app's own operation.
// Output: WORK/near_optimal/ctl/<case>.json
const fs = require("fs"), path = require("path"), P = require("../../lib/paths.js"), { S, setup } = require("../../search/bench.js"), sb = require("../../../room/tests/h16.js").sb, G = sb.Geo, RV = sb.Register.val;
const R = path.join(P.WORK, process.env.STUDY || "near_optimal"), cache = {}; fs.mkdirSync(R + "/ctl", { recursive: true });
const wSat = (td, p) => { const pv = 611.2 * Math.exp(17.62 * td / (243.12 + td)); return 0.622 * pv / Math.max(pv + 1000, p - pv); }; // as core.js
const VR = S.VR, HOLD = RV("run.blind.heatHold"), CC = RV("cool.class"), DPW = CC.water[1] - CC.dewMargin; let nB = 0, dB = 0, nA = 0, dA = 0, nT = 0;
for (const c of JSON.parse(fs.readFileSync(R + "/cases.json"))) {
  const { ctx } = cache[c.group] || (cache[c.group] = setup(c.group)), wx = ctx.wx, u = ctx.use, d = Object.assign({ scenario: c.scenario, azimuth: c.az, supply: "outdoor" }, c.design);
  if (ctx.blindRule === "din" || ctx.blindCtl === "hand" || ctx.blindHalf) throw new Error("blind control not covered: " + c.id);
  const [W, D, H] = c.dims, Af = W * D, V = Af * H, ops = S.openings(ctx, d), he = S.simulate(ctx, d, "heat", true), lim = d.fans && ctx.coolHiFan ? ctx.coolHiFan : ctx.coolHi;
  const sun = {}; c.windows.forEach((w) => { const az = w.wall === "A" ? c.az : (c.az + 90) % 360, bit = Object.fromEntries(c.winBits)["win_" + w.wall]; sun[w.wall] = { az, bit }; });
  const zone = sb.SweepZone.buildZone(S.zoneParams(ctx, d)); zone.elements.filter((e) => e.kind === "window").forEach((e) => { sun[e.id.slice(4)].az = e.azimuth; });
  for (const k in sun) { const I = G.irradiance(wx, 90, sun[k].az).tot, t = S.orientThr(wx.lat, sun[k].az, ctx.useKey); sun[k] = { bit: sun[k].bit, on: Array.from(I, (x) => (c.shade.fc < 1 && x > t ? 1 : 0)) }; }
  const n5 = (a) => Array.from(a, (x) => +x.toFixed(5)), base = Array.from(ctx.occ, (o) => (o ? S.achOccOf(u, H) : u.achUnocc)), G0 = u.moist * Af / 1000;
  const ctl = { te: n5(wx.t), occ: Array.from(ctx.occ, Number), pres: Array.from(ctx.pres, Number), base: n5(base), sunA: sun.A.on, sunB: sun.B ? sun.B.on : null,
    kDay: d.dayAch > 0 ? S.ventFlow(ops, d.dayAch, 1) / V : 0, kNight: d.nightAch === 1 ? S.ventFlow(ops, 1, 1) / V : 0, nightFix: d.nightAch === 5 ? 5 : 0,
    lim: Array.from(lim, (x) => +x.toFixed(3)), dry: Array.from(wx.w, (w, i) => { const g = wSat(DPW, wx.p[i]) - w; return g > 0 ? +(G0 / (ctx.rho[i] * V * g)).toFixed(4) : 1e6; }), // smallest air change that keeps the dew point below the limit
    hold: HOLD, dayT: VR.dayT, dayM: VR.dayM, dayOut: VR.dayOut, nightM: VR.nightM, arm: ctx.nightArm != null ? ctx.nightArm : VR.arm, tHeat: u.tHeat, floor: u.tHeat + VR.floor };
  fs.writeFileSync(`${R}/ctl/${c.id}.json`, JSON.stringify(ctl));
  let last = -99, cur = -99, was = 0; // the same rules with the app's own temperatures of the hour before
  for (let i = 0; i < 8760; i++) {
    if (i >= 48) { const ta = he.tair[i - 1], down = ta > ctl.hold; let m = 0; for (const k in sun) if (down && sun[k].on[i]) m |= sun[k].bit; nB++; if (m !== he.bmask[i]) dB++;
      let a = ctl.base[i]; const dT = ta - ctl.te[i];
      if (ctl.pres[i]) { if (ctl.kDay && ta > ctl.dayT && dT >= ctl.dayM && ctl.te[i] >= ctl.dayOut) a = Math.max(a, ctl.kDay * Math.sqrt(dT)); }
      else if ((ctl.kNight || ctl.nightFix) && last > ctl.arm && ta > ctl.tHeat && dT >= ctl.nightM) a = Math.max(a, ctl.nightFix || ctl.kNight * Math.sqrt(dT));
      nA++; if (Math.abs(a - he.achH[i]) > 0.01) { if (he.achH[i] < a) nT++; else dA++; } }
    if (ctl.pres[i]) { if (!was) cur = -99; cur = Math.max(cur, he.top[i]); } else if (was) last = cur; was = ctl.pres[i];
  }
}
console.log(`Rules checked with the app's temperatures: blinds differ in ${dB} of ${nB} hours, air change in ${dA} of ${nA}; ${nT} hours with less air, held above the lower limit`);
