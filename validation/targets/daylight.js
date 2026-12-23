// Targets, daylight: the app's useful daylight share against the EN 17037 levels, in rooms of the app.
// Cellular room, five window sizes, five fixed shadings, four orientations, six glazings, three blinds; 6 climates, 3 uses.
// Usage: node daylight.js <use>  -> WORK/targets/dl_<use>.json ;  node daylight.js report
const fs = require('fs'), path = require('path'), H = require('../lib/app.js'), { S, DS } = H;
const OUT = path.join(require('../lib/paths.js').WORK, 'targets'); fs.mkdirSync(OUT, { recursive: true });
const USES = ['office', 'school', 'dwelling'], LV = ['none', 'minimum', 'medium', 'high'];
if (process.argv[2] !== 'report') {
  const use = process.argv[2], rows = [];
  for (const rec of H.WX) { const ctx = S.context(H.wx(rec.name), use, {});
    for (const wwr of S.PARAMS.wwr) for (const fixed of S.PARAMS.fixed) DS.job(ctx, { scenario: 'cellular', wwr, fixed, azs: [0, 2, 4, 6] }).forEach((r, a) => { if (r) for (const k in r) rows.push([rec.name, wwr, fixed, S.PARAMS.azimuth[a], k, r[k].en, r[k].udi, r[k].sDA, r[k].udiHi]); });
    console.error(use, rec.name); }
  fs.writeFileSync(path.join(OUT, `dl_${use}.json`), JSON.stringify(rows));
} else {
  const q = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(0) : '-', SC = H.R.val('score.dl'), word = (x, u) => { const w = u === 'dwelling' ? SC.res : SC.nonres; return x < w[0] ? 0 : x < w[1] ? 1 : x < w[2] ? 2 : 3; }, pc = (n, d) => (d ? Math.round(100 * n / d) + ' %' : '-');
  console.log('| Use | EN 17037 level | Cases | Useful daylight share: median (10th to 90th percentile) | not enough | sufficient | good | very good |\n|---|---|---|---|---|---|---|---|');
  for (const u of USES) { const R = JSON.parse(fs.readFileSync(path.join(OUT, `dl_${u}.json`)));
    for (const l of LV) { const x = R.filter((r) => r[5] === l).map((r) => r[6]).sort((a, b) => a - b), n = [0, 0, 0, 0]; x.forEach((v) => n[word(v, u)]++); console.log(`| ${u} | ${l === 'none' ? 'below minimum' : l} | ${x.length} | ${q(x, 0.5)} % (${q(x, 0.1)} to ${q(x, 0.9)}) | ${n.map((v) => pc(v, x.length)).join(' | ')} |`); } }
}
