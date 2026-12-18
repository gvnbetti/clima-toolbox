// Writes budget/preview.json for the landing page (shared/mklanding.py): a German office, sector pathway budget by
// component and allocated budget, for each completion year 2026 to 2050, at the app's defaults.
// Usage (from the repository root): node budget/mkpreview.js
const fs = require('node:fs'), path = require('node:path');
const C = require('./core.js'), w = {};
new Function('window', fs.readFileSync(path.join(__dirname, 'data', 'reference.js'), 'utf8'))(w);
const D = w.BUDGET_DATA, sh = D.discipline_sets.referenced_v0.shares, out = [];
for (let y = 2026; y <= 2050; y++) {
  const p = { release: 'v2.1', country: 'de', year: y, areas: { office: 1 } }, r = C.projectBudget(D, p), s = C.subBudgets(r, sh), f = C.fairShareBudget(D, p, {});
  out.push({ year: y, op: +r.perM2.op.toFixed(1), structure: +s.structure.toFixed(1), envelope: +s.envelope.toFixed(1), mep: +s.mep.toFixed(1), interiors: +s.interiors.toFixed(1), allocated: +f.perM2.total.toFixed(1) });
}
fs.writeFileSync(path.join(__dirname, 'preview.json'), JSON.stringify(out) + '\n');
console.log('budget/preview.json', out.length, 'years');
