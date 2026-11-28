// Run time of Room Clima's thermal engine, single thread (Node, same V8 engine as the browser), on the rooms of the
// room-types study (thermal/room-types/dump.js must have run). For each room: one year free-running and one year heated,
// as in the EnergyPlus comparison; and one design option as the app's search evaluates it (runCombo heat + cool).
// Median of REP repeats after a warm-up. Output: WORK/performance/thermal_app.json
const fs = require('fs'), path = require('path'), H = require('../lib/app.js'), { S, wx } = H, P = require('../lib/paths.js');
const OUT = path.join(P.WORK, 'performance'); fs.mkdirSync(OUT, { recursive: true });
const CASES = JSON.parse(fs.readFileSync(path.join(P.WORK, 'room_types', 'cases.json')));
const CITY = { mannheim: 'Mannheim', bologna: 'Bologna', san_francisco: 'San Francisco', phoenix: 'Phoenix', dubai: 'Dubai', ho_chi_minh_city: 'Ho Chi Minh City' };
const REP = +(process.env.REP || 5), now = () => Number(process.hrtime.bigint()) / 1e6;
const med = (a) => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
function time(f) { f(); const t = []; for (let r = 0; r < REP; r++) { const t0 = now(); f(); t.push(now() - t0); } return med(t); }
const ctxT = {}, ctxs = {}, rows = [];
for (const c of CASES) {
  const k = c.wx + '|' + c.use;
  if (!ctxs[k]) { const w = wx(CITY[c.wx]); const t0 = now(); ctxs[k] = S.context(w, c.use, {}); ctxT[k] = now() - t0; }
  const ctx = ctxs[k], d = Object.assign({ scenario: c.scenario, azimuth: c.az }, c.design);
  rows.push({ id: c.id, wx: c.wx, use: c.use, scenario: c.scenario,
    free: time(() => S.simulate(ctx, d, 'free', false)), heat: time(() => S.simulate(ctx, d, 'heat', false)),
    option: time(() => { S.runCombo(ctx, d, 'heat'); S.runCombo(ctx, d, 'cool'); }) });
  if (rows.length % 72 === 0) console.error(rows.length, CASES.length);
}
fs.writeFileSync(path.join(OUT, 'thermal_app.json'), JSON.stringify({ node: process.version, cpu: require('os').cpus()[0].model, rep: REP, context: ctxT, rows }, null, 1));
console.log('median ms free', med(rows.map((r) => r.free)).toFixed(1), 'heat', med(rows.map((r) => r.heat)).toFixed(1), 'option', med(rows.map((r) => r.option)).toFixed(1));
