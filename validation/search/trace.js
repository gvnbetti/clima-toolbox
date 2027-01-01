// Records one search step by step, for the figures of docs/methods/room-clima-search.md.
//   node validation/search/trace.js      reads WORK/search/mannheim_office_S.json and .result.json, writes WORK/search/trace.json
const fs = require("fs"), path = require("path"), { S, FS, SC, setup, dlOf } = require("./bench.js");
const OUT = path.join(process.env.WORK || path.join(__dirname, "../_work"), "search"), id = "mannheim_office_S", { ctx, o } = setup(id);
Object.assign(o.rk, { grid: 0.082, target: 12, upper: 27 }); o.ahead = 1; // the carbon factor and the energy scale since 1 January 2027; the inputs are older
const it = FS.searchSteps(ctx, o), steps = []; let r; while (!(r = it.next()).done) steps.push(r.value.length);
const all = JSON.parse(fs.readFileSync(path.join(OUT, id + ".result.json"))).all, o0 = { w: [1, 1, 1].map((x) => x / 3), limit: o.limit, target: o.rk.target, upper: o.rk.upper, dlT: o.rk.dlT, maxOut: o.rk.maxOut, dinLim: o.rk.dinLim, noC: o.rk.noC };
const rows = r.value.rows.map((x) => { const m = FS.metrics({ dz: x.dz, heat: x.heat, cool: x.cool, dl: dlOf(ctx, o, x.dz) }, o), q = SC.score(m, o0); return { k: FS.keyOf(x.dz), S: m.S, C: m.C, E: m.E, H: m.H, K: S.carbonOf(o.rk.dims, o.rk.cscen, x.dz).total + m.E * o.rk.grid * o.rk.years, q: q.q, ok: q.t.all }; });
fs.writeFileSync(path.join(OUT, "trace.json"), JSON.stringify({ id, steps, rows, all: all.map((a) => [a[2], a[3]]), limit: o.limit, upper: o.rk.upper }));
console.log(rows.length, "designs in", steps.length, "steps:", steps.slice(0, 12).join(" "));
