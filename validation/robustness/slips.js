// Robust choice, step 1. For each case of ../search (one facade, every design simulated by the app): every design near the best one is run with
// the three slips, and the most robust is compared with the one the app finds from the designs its search simulated and its shortlist of 60.
//   node slips.js <case> [...]     reads WORK/search/<case>.result.json, writes WORK/robustness/<case>.json and WORK/robustness/picks.json
const fs = require("fs"), path = require("path"), cp = require("child_process"), P = require("../lib/paths.js"), { S, FS, SC, setup } = require("../search/bench.js"), { sb } = require("../../room/tests/h16.js"), RB = sb.Robust;
const OUT = path.join(P.WORK, "robustness"), child = process.argv[2] === "child", TOL = [0.05, 0.1]; fs.mkdirSync(OUT, { recursive: true });
function load(id) {
  const R = JSON.parse(fs.readFileSync(path.join(P.WORK, "search", id + ".result.json"))), { ctx, o } = setup(id), rk = o.rk, o0 = { w: rk.pri[0], limit: o.limit, target: rk.target, upper: rk.upper, dlT: rk.dlT, maxOut: rk.maxOut, dinLim: rk.dinLim, noC: rk.noC };
  const found = new Set(R.found), all = R.all.map(([k, Sx, C, E, H, din, co2]) => ({ k, S: Sx, C, E, H, co2, q: SC.score({ A1: true, S: Sx, C, E, H, din }, o0).q, found: found.has(k) })).filter((x) => x.q >= 2);
  const plan = all.reduce((b, x) => (x.q > b.q ? x : b), all[0]); return { ctx, o, all, plan, near: (t) => all.filter((x) => RB.near(x.q, 2, plan.q, 2, t)) };
}
const dzOf = (k) => { const v = k.split("|"), dz = {}; FS.ALL.forEach((p, i) => { const t = v[i]; dz[p] = t !== "" && isFinite(+t) ? +t : t; }); return dz; };
if (child) {
  const id = process.argv[3], k = +process.argv[4], { ctx, o, near } = load(id), key = o.key + (o.fanOk ? "_fan" : ""), out = {}, cache = {};
  near(Math.max(...TOL)).forEach((x, i) => { if (i % 2 !== k) return; const r = RB.run(ctx, Object.assign({ scenario: o.scenario, azimuth: o.azimuth, supply: "outdoor" }, dzOf(x.k)), cache), v = {};
    for (const s in r) { const b = r[s][x.k.split("|")[9] === "1" && o.fanOk ? key : o.key]; v[s] = [b[0], 100 * b[3] / o.rk.nOcc]; } out[x.k] = v; });
  fs.writeFileSync(path.join(OUT, `${id}.${k}.part`), JSON.stringify(out));
} else (async () => {
  const PF = path.join(OUT, "picks.json"), picks = fs.existsSync(PF) ? JSON.parse(fs.readFileSync(PF)) : {}; // cases run earlier stay
  for (const id of process.argv.slice(2)) {
    let V; // ALL=keep: the cases simulated in the last run stand, only the designs the search found have changed
    if (process.env.ALL === "keep") V = JSON.parse(fs.readFileSync(path.join(OUT, id + ".json"))).slips; else {
      await Promise.all([0, 1].map((k) => new Promise((a) => cp.spawn(process.execPath, [__filename, "child", id, k], { stdio: "inherit" }).on("exit", a))));
      V = Object.assign({}, ...[0, 1].map((k) => { const f = path.join(OUT, `${id}.${k}.part`), v = JSON.parse(fs.readFileSync(f)); fs.unlinkSync(f); return v; }));
    }
    const { o, plan, near } = load(id), sev = (C, H) => RB.severity(C, H, o.limit, o.rk.maxOut), T = {};
    const item = (x) => { const c = Object.entries(V[x.k]).map(([s, [C, H]]) => [s, C, H, sev(C, H)]).concat([["plan", x.C, x.H, sev(x.C, x.H)]]).sort((a, b) => b[3] - a[3])[0]; return Object.assign({}, x, { worst: c[3], wk: c[0], wH: c[2], wC: c[1], plan: x.k === plan.k }); };
    for (const t of TOL) { const N = near(t).map(item), F = N.filter((x) => x.found || x.plan);
      const L = new Set(RB.shortlist(F.map((x) => { const v = x.k.split("|"); return { key: x.k, group: FS.SHARED.map((p) => v[FS.ALL.indexOf(p)]).join("|") + "|" + (v[FS.ALL.indexOf("nightAch")] !== "0" ? 1 : 0), sev: sev(x.C, x.H) }; }), [plan.k]));
      T[t] = { near: N.length, found: F.length, tested: L.size, best: RB.pick(N), app: RB.pick(F.filter((x) => L.has(x.k))), min: Math.min(...N.map((x) => x.worst)) }; }
    const all = near(Math.max(...TOL)).map(item), P0 = item(plan); fs.writeFileSync(path.join(OUT, id + ".json"), JSON.stringify({ id, plan: P0, T, slips: V, nOcc: o.rk.nOcc, limit: o.limit, maxOut: o.rk.maxOut }));
    // for EnergyPlus: the best design as planned, the app's robust choices, and others spread evenly over the range of worst cases
    const s = all.slice().sort((a, b) => a.worst - b.worst), K = [plan.k, T[0.05].app.k, T[0.1].app.k]; for (let i = 0; i < 7; i++) K.push(s[Math.round(i * (s.length - 1) / 6)].k); picks[id] = [...new Set(K)];
    console.log(id, JSON.stringify({ plan: [P0.k, P0.wk, P0.wH], T }, (k, v) => (typeof v === "number" ? +v.toFixed(2) : v)));
  }
  fs.writeFileSync(path.join(OUT, "picks.json"), JSON.stringify(picks));
})();
