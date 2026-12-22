// Cooling, step 1: the rooms of ../room-types (six designs, office and dwelling, three room positions, south and west, the six
// climates bundled in the app) with cooling, as the app runs them: ideal cooling in occupied hours to an operative temperature of
// 26 °C, windows shut while it runs. Writes the hourly operation for EnergyPlus and the app's cooling need, peak and class.
// Output: WORK/cooling/cases.json, WORK/cooling/js/<case>.json
const fs = require('fs'), path = require('path'), H = require('../../lib/app.js'), { S, wx } = H, P = require('../../lib/paths.js');
const OUT = path.join(P.WORK, 'cooling'); fs.mkdirSync(OUT + '/js', { recursive: true });
const SRC = JSON.parse(fs.readFileSync(path.join(P.WORK, 'room_types/cases.json'))), CITY = { mannheim: 'Mannheim', bologna: 'Bologna', san_francisco: 'San Francisco', phoenix: 'Phoenix', dubai: 'Dubai', ho_chi_minh_city: 'Ho Chi Minh City' };
const ctxs = {}, r2 = (a) => Array.from(a, (x) => +x.toFixed(3)), out = [];
for (const c of SRC) {
  const k = c.wx + c.use, ctx = ctxs[k] || (ctxs[k] = S.context(wx(CITY[c.wx]), c.use, {})), d = Object.assign({ scenario: c.scenario, azimuth: c.az }, c.design), lim = new Float32Array(8760).fill(26);
  const x = S.simulate(ctx, d, { cool: lim }, true);
  out.push(Object.assign({}, c, { occ: undefined, js: { qh: x.heat, qc: x.cool, peak: x.cPeak, max: x.cMax, cls: S.coolClassK(x.cPeak) } }));
  fs.writeFileSync(`${OUT}/js/${c.id}.json`, JSON.stringify({ cool: { ach: r2(x.achH), mask: Array.from(x.bmask), q: r2(x.qIntH), lim: Array.from(ctx.occ, (o) => (o ? 26 : 99)), top: r2(x.top) } }));
}
fs.writeFileSync(OUT + '/cases.json', JSON.stringify(out)); console.log(out.length, 'cases');
