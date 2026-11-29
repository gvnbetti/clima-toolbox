// Run time of Room Clima's daylight calculation, single thread (Node), on the rooms and climates of the daylight study.
// Stages: (1) daylight coefficients of a room (geometry and interreflections; independent of orientation and climate),
// (2) annual hourly illuminance at the sensors for one climate and orientation, clear glass, (3) the whole daylight job
// of one orientation as the app runs it (every glass type, without and with both blinds, all readings), less the two
// thermal runs of the reference room that give the blind hours. Median of REP repeats after a warm-up.
// Output: WORK/performance/daylight_app.json (OUTNAME sets another file name)
const fs = require('fs'), path = require('path'), H = require('../lib/app.js'), { S, DS, wx } = H, DL = H.sb.Daylight, P = require('../lib/paths.js');
const OUT = path.join(P.WORK, 'performance'); fs.mkdirSync(OUT, { recursive: true });
const ROOMS = [['S35', 180, 0.35, 'none'], ['S65', 180, 0.65, 'none'], ['W50', 270, 0.5, 'none'], ['N50', 0, 0.5, 'none'], ['S50-overhang', 180, 0.5, 'oh10'], ['E50-frame', 90, 0.5, 'box05']];
const CITIES = ['Mannheim', 'Bologna', 'San Francisco', 'Phoenix', 'Dubai', 'Ho Chi Minh City'];
const FAST = { raysSensor: 32, raysPatch: 16, patchSize: 0.4 };   // the app's settings (DaySweep FAST)
const REP = +(process.env.REP || 5), now = () => Number(process.hrtime.bigint()) / 1e6;
const med = (a) => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
function time(f) { f(); const t = []; for (let r = 0; r < REP; r++) { const t0 = now(); f(); t.push(now() - t0); } return med(t); }
const SKY = DL.skyPatches(1), rows = [], ctxs = {};
const sim0 = S.simulate; let simT = 0; S.simulate = function () { const t0 = now(); const r = sim0.apply(this, arguments); simT += now() - t0; return r; };
for (const city of CITIES) ctxs[city] = S.context(wx(city), 'office', {});
for (const [id, az, wwr, fixed] of ROOMS) {
  const c = DS.room(ctxs.Mannheim, 'cellular', wwr, fixed), a = S.PARAMS.azimuth.indexOf(az);
  const tDC = time(() => DL.coefficients(c, Object.assign({ sky: SKY }, FAST))), dc = DL.coefficients(c, Object.assign({ sky: SKY }, FAST));
  for (const city of CITIES) {
    const ctx = ctxs[city];
    const tIl = time(() => { const sk = DS.skyFor(ctx, az, SKY), Hs = DS.hourSets(sk, ctx); DL.illuminance(dc, sk, Hs.all); });
    const tJob = time(() => { simT = 0; DS.job(ctx, { scenario: 'cellular', wwr, fixed, azs: [a] }); });
    simT = 0; const t0 = now(); DS.job(ctx, { scenario: 'cellular', wwr, fixed, azs: [a] }); const tot = now() - t0, ref = simT;
    rows.push({ room: id, city, sensors: c.sensors.length, dc_ms: tDC, illum_ms: tIl, job_ms: tJob - ref * tJob / tot, job_with_ref_ms: tJob });
  }
  console.error(id);
}
fs.writeFileSync(path.join(OUT, process.env.OUTNAME || 'daylight_app.json'), JSON.stringify({ node: process.version, cpu: require('os').cpus()[0].model, rep: REP, settings: FAST, rows }, null, 1));
for (const k of ['dc_ms', 'illum_ms', 'job_ms', 'job_with_ref_ms']) console.log(k, med(rows.map((r) => r[k])).toFixed(1));
