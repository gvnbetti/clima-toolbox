// Targets, energy: where the app's target and limit fall among all designs of a facade that meet the daylight minimum.
// Reads the exhaustive simulations of the search study (validation/search, WORK/search/*.result.json). Usage: node energy.js
const fs = require('fs'), path = require('path'), R = require('../lib/app.js').R, D = path.join(require('../lib/paths.js').WORK, 'search');
const T = R.val('score.energy'), q = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(1) : '-', pc = (n, d) => (d ? Math.round(100 * n / d) + ' %' : '-');
console.log('| Facade | Target / limit | Designs | Energy: lowest, 10th percentile, median, 90th percentile | At or below the target | At or below the limit |\n|---|---|---|---|---|---|');
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.result.json')).sort()) {
  const J = JSON.parse(fs.readFileSync(path.join(D, f))), use = J.case[1], [t, l] = J.case[0] === 'Mannheim' && R.val('score.energy.de')[use] || T[use], e = J.all.map((r) => r[3]).sort((a, b) => a - b);
  console.log(`| ${J.id.replace(/_/g, ' ')} | ${t} / ${l} | ${e.length} | ${e[0].toFixed(1)}, ${q(e, 0.1)}, ${q(e, 0.5)}, ${q(e, 0.9)} | ${pc(e.filter((x) => x <= t).length, e.length)} | ${pc(e.filter((x) => x <= l).length, e.length)} |`);
}
