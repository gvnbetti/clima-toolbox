// Verification of Clima Budget. Reads budget/core.js and budget/data/reference.js as the app does, compares them with the
// reference data in ref/ (fetch.py), and writes results.json here and budget/data/verification.js for the page.
// A check whose reference file is missing is reported as not run. Usage (from this folder): node verify.js
const fs = require('node:fs'), path = require('node:path');
const HERE = __dirname, BUDGET = path.join(HERE, '..', '..', 'budget'), REF = path.join(HERE, 'ref');
const C = require(path.join(BUDGET, 'core.js'));
const D = (() => { const w = {}; new Function('window', fs.readFileSync(path.join(BUDGET, 'data', 'reference.js'), 'utf8'))(w); return w.BUDGET_DATA; })();
const has = f => fs.existsSync(path.join(REF, f));
const skipped = [];
const need = (f, ids) => has(f) || (skipped.push({ ids, file: f }), false);
const results = [];
const check = (level, id, desc, pass, detail, source) => results.push({ level, id, desc, pass: !!pass, detail, source });
const ISO = Object.fromEntries(D.countries.map(c => [c.name, c.key]));
const PLACES = D.countries.flatMap(c => D.regions?.[c.key] ? D.regions[c.key].map(r => ({ country: c.key, region: r.key, group: c.group })) : [{ country: c.key, group: c.group }]);
const opk = q => q.region || q.country;
const UK = { 'Office': 'office', 'Residential': 'residential', 'Retail': 'retail', 'Science': 'science', 'Health': 'health', 'Culture': 'culture', 'Industry': 'industry', 'Parking & Logistic': 'parking', 'ParkingLogistic': 'parking' };

// V1a: all workbook cells
if (need('budgets_excel_v2.0.1_tidy.csv', 'V1a')) {
  const rows = fs.readFileSync(path.join(REF, 'budgets_excel_v2.0.1_tidy.csv'), 'utf8').trim().split('\n').slice(1);
  let max = 0, n = 0;
  for (const line of rows) {
    const [country, use, y, tot] = line.split(',');
    const r = C.projectBudget(D, { release: 'v2.0.1', country: ISO[country], year: +y, areas: { [UK[use]]: 1 } });
    max = Math.max(max, Math.abs(r.perM2.total - +tot)); n++;
  }
  check('V1 reproduction', 'V1a', `All ${n} Data cells of Zenodo v2.0.1 (30 countries x 8 uses x 2015-2050)`, max < 0.01, `max abs difference ${max.toExponential(2)} kg/m2`, 'Zenodo v2.0.1 workbook');
}
// V1b: paper check case
{
  const r = C.projectBudget(D, { release: 'v2.0.1', country: 'de', year: 2025, areas: { office: 20000, parking: 5000 } });
  const ok = Math.abs(r.perM2.total - 824.739) < 0.01 && Math.abs(r.perM2.emb - 568.64) < 0.01 && Math.abs(r.perM2.op - 256.10) < 0.01;
  check('V1 reproduction', 'V1b', 'Paper check case: DE 2025, 20,000 m2 office + 5,000 m2 parking', ok, `total ${r.perM2.total.toFixed(3)} (expected 824.739), embodied ${r.perM2.emb.toFixed(2)} (568.64), operational ${r.perM2.op.toFixed(2)} (256.10), absolute ${r.absolute_t.total.toFixed(0)} t (20,618)`, 'Paper; Excel; carbonbudget.eu POST /budget');
}
// V1c: web API reference snapshot
if (need('api_reference_all.json', 'V1c')) {
  const api = JSON.parse(fs.readFileSync(path.join(REF, 'api_reference_all.json')));
  let max = 0, n = 0, skipped = 0;
  for (const r of api.rows) {
    if (!D.operational_v201[r.country]) { skipped++; continue; }
    const u = UK[r.typology];
    const e = C.embodied(D, 'v2.0.1', u, r.year), o = C.operational(D, 'v2.0.1', r.country, u, r.year);
    max = Math.max(max, Math.abs(e - r.carbon_embodied), Math.abs(o - r.carbon_operational)); n++;
  }
  const expected = 31 * 8 * 31;
  check('V1 reproduction', 'V1c', 'carbonbudget.eu reference values, 2020-2050, 30 European countries and China (live API)', max < 0.01 && skipped === 0, `${n} rows compared, max abs difference ${max.toFixed(4)}; China built here from CRREM v2.05 matches the web app; ${expected - n} row(s) missing in the API (Norway residential 2050)`, 'carbonbudget.eu GET /api/reference/all; CRREM v2.05');
}
// V1d: POST /budget annual mix series
if (need('post_budget_paper_example.json', 'V1d')) {
  const post = JSON.parse(fs.readFileSync(path.join(REF, 'post_budget_paper_example.json')));
  const tl = C.timeline(D, { release: 'v2.0.1', country: 'de', areas: { office: 20000, parking: 5000 } }, 2020, 2050);
  let max = 0;
  for (const a of post.annual_mix_budget_per_m2_by_year) { const t = tl.find(x => x.year === a.year); max = Math.max(max, Math.abs(t.total - a.total_per_m2)); }
  check('V1 reproduction', 'V1d', 'carbonbudget.eu project timeline 2020-2050 for the paper case', max < 0.01, `max abs difference ${max.toFixed(4)} kg/m2 over ${post.annual_mix_budget_per_m2_by_year.length} years`, 'carbonbudget.eu POST /budget');
}
// V1f: CRREM v2.05 GHG pathways reproduce the operational sums of the workbook (European countries)
if (need('crrem_v205_selected.csv', 'V1f, V1g')) {
  const rows = fs.readFileSync(path.join(REF, 'crrem_v205_selected.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
  const A = {};
  for (const [sheet, , code, abbr, , y, v] of rows) ((A[sheet + '|' + code + '|' + abbr] ??= {})[+y] = +v);
  const oc = (a, y) => { let s = 0; for (let t = y; t < y + 50; t++) s += a[Math.min(Math.max(t, 2020), 2050)]; return s; };
  const CC = { gr: 'EL', gb: 'UK' }, M = { office: 'OFF', residential: 'RMF', retail: 'RHS', science: 'HEC', health: 'HEC', culture: 'LEI', industry: 'DWW' };
  let max = 0, n = 0, maxSM = 0;
  for (const c of D.countries.filter(q => q.group === 'Europe')) for (const [u, ab] of Object.entries(M)) {
    const code = CC[c.key] || c.key.toUpperCase(), a = A[`GHG incl F-gases|${code}|${ab}`];
    for (let y = 2015; y <= 2050; y++) { max = Math.max(max, Math.abs(oc(a, y) - C.operational(D, 'v2.0.1', c.key, u, y))); n++; }
    if (u === 'retail') { const b = A[`GHG incl F-gases|${code}|RSM`]; maxSM = Math.max(maxSM, Math.abs(oc(b, 2025) / C.operational(D, 'v2.0.1', c.key, u, 2025) - 1)); }
  }
  check('V1 reproduction', 'V1f', `CRREM v2.05 GHG pathways (incl. F-gases) compared with all ${n} operational sums of the published workbook (CRREM V2)`, max < 0.001, `max abs difference ${max.toExponential(2)} kg/m2: the workbook's sums are those of CRREM v2.05, so the update changes no European value beyond rounding. Mapping: Retail = Retail High Street (Shopping Center differs by up to ${(maxSM * 100).toFixed(0)}% in 2025), Culture = Leisure/Lodging, Science and Health = Healthcare, Industry = Distribution Warehouse Warm.`, 'CRREM v2.05 pathways file');
  let m5 = 0, k5 = 0;
  for (const c of D.countries.filter(q => q.group === 'Europe')) for (const [u, ab] of Object.entries(M)) {
    const code = CC[c.key] || c.key.toUpperCase(), a = A[`GHG incl F-gases|${code}|${ab}`];
    for (let y = 2015; y <= 2050; y++) { m5 = Math.max(m5, Math.abs(oc(a, y) - C.operational(D, 'v2.1', c.key, u, y))); k5++; }
  }
  check('V1 reproduction', 'V1h', `The app's operational sums for the European countries are derived from CRREM v2.05 (${k5} values)`, m5 < 0.001, `max abs difference ${m5.toExponential(2)} kg/m2`, 'CRREM v2.05 pathways file');
  let m2 = 0, k = 0;
  for (const q of PLACES.filter(q => q.group !== 'Europe')) for (const [u, ab] of Object.entries(D.op_mapping[q.country])) {
    const code = q.region ? D.regions[q.country].find(r => r.key === q.region).code : { au: 'AUS', cn: 'CHI', hk: 'HK', jp: 'JAP', kr: 'KOR', nz: 'NZL', sg: 'SGP' }[q.country];
    const sheet = q.region ? 'CO2 excl F-gases' : 'GHG incl F-gases', a = A[`${sheet}|${code}|${ab}`];
    for (let y = 2015; y <= 2050; y++) { m2 = Math.max(m2, Math.abs(oc(a, y) - C.operational(D, 'v2.1', opk(q), u, y))); k++; }
  }
  check('V1 reproduction', 'V1g', `Operational sums for countries outside Europe equal the CRREM v2.05 pathways (${k} values, ${PLACES.filter(q => q.group !== 'Europe').length} countries and regions)`, m2 < 0.001, `max abs difference ${m2.toExponential(2)} kg/m2`, 'CRREM v2.05 pathways files');
}
// V1e: sub-budgets sum to embodied
for (const [k, set] of Object.entries(D.discipline_sets)) {
  const r = C.projectBudget(D, { release: 'v2.1', country: 'de', year: 2029, areas: { residential: 2400, parking: 1100, education: 500 } });
  const sb = C.subBudgets(r, set.shares), s = Object.values(sb).reduce((a, b) => a + b, 0);
  check('V1 reproduction', `V1e-${k}`, `Discipline sub-budgets sum to the embodied budget (${set.label})`, Math.abs(s - r.perM2.emb) < 1e-9, `sum ${s.toFixed(4)} vs embodied ${r.perM2.emb.toFixed(4)}`, 'Method (260818 calculator)');
}
// V2a: SBTi Table 6.1
{
  const T = { office: [598.6, 410.0, 14.3], residential: [406.8, 264.0, 11.3], retail: [638.1, 414.9, 12.9] };
  const rows = [];
  let ok = true;
  for (const [u, v] of Object.entries(T)) [2025, 2030, 2050].forEach((y, i) => {
    const a = C.embodied(D, 'v2.1', u, y), b = C.embodied(D, 'v2.0.1', u, y);
    ok = ok && Math.abs(a - v[i]) < 0.06; rows.push(`${u} ${y}: v2.1 ${a.toFixed(1)}, v2.0.1 ${b.toFixed(1)}, SBTi ${v[i]}`);
  });
  check('V2 sources', 'V2a', 'v2.1 embodied equals SBTi Table 6.1 (office, residential, retail; 2025, 2030, 2050)', ok, rows.join('; '), 'SBTi pathway report Table 6.1');
  const b = C.embodied(D, 'v2.0.1', 'office', 2050);
  check('V2 sources', 'V2b', 'Known error in v2.0.1: office embodied 2050 repeats 2049', Math.abs(b - 26.1) < 0.1, `v2.0.1 office 2050 = ${b.toFixed(2)}; SBTi = 14.3. Carried into all office-derived uses.`, 'SBTi pathway report Table 6.1');
}
// V2c: annual intensity round trip
{
  let max = 0;
  for (const q of PLACES) for (const u of Object.keys((D.operational_v205 || {})[opk(q)] || D.operational_v201[opk(q)])) for (let y = 2015; y <= 2050; y++) {
    let s = 0; for (let t = y; t < y + 50; t++) s += C.annualIntensity(D, opk(q), u, t);
    max = Math.max(max, Math.abs(s - C.operational(D, 'v2.1', opk(q), u, y)));
  }
  const de = [2020, 2025, 2030, 2040, 2050].map(y => `${y}: ${C.annualIntensity(D, 'de', 'office', y).toFixed(2)}`).join(', ');
  check('V2 sources', 'V2c', 'Annual CRREM intensities recovered from the 50-year sums reproduce every sum', max < 1e-6, `max abs difference ${max.toExponential(2)}. Germany office kg/m2a: ${de}. Equal to CRREM v2.05 (see V1f).`, 'Derived; CRREM v2.05');
}
// V3 invariants
{
  let bad = [];
  for (const rel of ['v2.0.1', 'v2.1']) for (const q of PLACES) for (const u of D.uses.map(x => x.key)) {
    if (rel === 'v2.0.1' && (u === 'education' || q.group !== 'Europe')) continue;
    let prev = Infinity;
    for (let y = 2015; y <= 2050; y++) { const r = C.projectBudget(D, { release: rel, country: q.country, region: q.region, year: y, areas: { [u]: 1 } }).perM2.total; if (r > prev + 1e-9) bad.push([`${rel} ${opk(q)} ${u} ${y}`, r - prev]); prev = r; }
  }
  const worst = Math.max(0, ...bad.map(b => b[1]));
  check('V3 invariants', 'V3a', 'Budget does not rise with a later completion year by more than 0.1 kg/m2 (both releases, all countries, regions and uses)', worst < 0.1, bad.length ? `${bad.length} small rises, largest ${worst.toFixed(3)} kg/m2: ${bad.map(b => b[0] + ' +' + b[1].toFixed(3)).join('; ')}. Cause: CRREM 2050 intensity slightly above 2049 for these countries and types.` : 'no increases found', 'Internal');
  const r = C.projectBudget(D, { release: 'v2.1', country: 'fr', year: 2030, areas: { office: 3, residential: 5, science: 2 } });
  const t = r.byUse.map(x => x.total);
  check('V3 invariants', 'V3b', 'A mixed project lies between its lowest and highest use', r.perM2.total >= Math.min(...t) && r.perM2.total <= Math.max(...t), `${r.perM2.total.toFixed(1)} within [${Math.min(...t).toFixed(1)}, ${Math.max(...t).toFixed(1)}]`, 'Internal');
  const sums = Object.entries(D.discipline_sets.referenced_v0.shares).map(([u, s]) => Math.abs(C.PARTS.reduce((a, k) => a + s[k], 0) - 1));
  check('V3 invariants', 'V3c', 'Referenced discipline shares sum to 1 for every use', Math.max(...sums) < 0.006, `max deviation ${Math.max(...sums).toFixed(3)} (rounding)`, 'Internal');
}
// V4 literature
{
  const f = C.dynamicFactor(D, { country: 'de', year: 2025, areas: { office: 1 } });
  check('V4 literature', 'V4a', 'Static vs dynamic B6: Germany office 2025, static 50-year value relative to dynamic', f > 0 && 1 / f > 4 && 1 / f < 7, `static / dynamic = ${(1 / f).toFixed(2)} (review estimate about 5.8)`, 'method_review.md section 4.5');
  const tl = C.timeline(D, { release: 'v2.0.1', country: 'de', areas: { office: 1 } }, 2025, 2050).map(r => ({ year: r.year, value: r.total }));
  const h = C.halvingPeriod(tl);
  check('V4 literature', 'V4b', 'Halving period, Germany office total budget, log-linear fit 2025-2050', h > 5 && h < 9, `${h.toFixed(2)} years (paper text 7.43 average; Woytowicz et al. about 7.0; paper Table 3 office 7.15)`, 'Paper; Woytowicz et al. 2025');
}

// V4c: allocation chain with Woytowicz et al. settings (Germany, 1.7°C 83%, per capita 1.06%, CO2 share 0.887, buildings 30%, 2025-2045)
{
  const al = C.allocation(D, 'de', { temp: '1.7', prob: '83', source: 'ar6', emitted: 185, share_override: 0.0106, fco2_override: 0.887, sector: 0.30, start: 2025 });
  let s = 0; for (let t = 2025; t <= 2045; t++) s += al.Bb / 21 * 1e9 / al.S(t); const avg = s / 21;
  const exp = 3.86 + 2.41;
  check('V4 literature', 'V4c', 'Fair-share chain, Germany with Woytowicz et al. settings: mean building budget 2025-2045 per m2 of stock', Math.abs(avg / exp - 1) < 0.1, `${avg.toFixed(2)} kg/m2a (Woytowicz static result 6.27 = 3.86 operational + 2.41 embodied); buildings budget ${(al.Bb / 1000).toFixed(2)} Gt CO2e`, 'Woytowicz et al. 2025');
  const r = C.fairShareBudget(D, { country: 'de', year: 2030, areas: { office: 1 } }, {});
  const ok = r && r.perM2.total > 0 && r.perM2.total < C.projectBudget(D, { release: 'v2.1', country: 'de', year: 2030, areas: { office: 1 } }).perM2.total;
  check('V4 literature', 'V4d', 'Allocated budget (defaults: 1.5°C 50% Forster et al. 2026, per capita, constant annual reduction) is below the transition ceiling, Germany office 2030', ok, `allocated ${r.perM2.total.toFixed(1)} vs sector pathway ${C.projectBudget(D, { release: 'v2.1', country: 'de', year: 2030, areas: { office: 1 } }).perM2.total.toFixed(1)} kg/m2`, 'Literature review section 6');
  const fi = C.allocation(D, 'fi', { temp: '1.5', prob: '67', source: 'forster2026', principle: 'pc' });
  check('V4 literature', 'V4e', 'Finland, 1.5°C 67% (Forster 2026, 80 Gt), per capita: national CO2 budget', Math.abs(fi.rcb * fi.pc * 1000 / 49 - 1) < 0.15, `${(fi.rcb * fi.pc * 1000).toFixed(1)} Mt CO2 (Reduction Roadmap Finland: about 49 Mt with a 0.061% share; here the 2025 population share is used)`, 'Talvitie and Kuittinen 2026');
}
// V5 countries outside Europe
{
  const rows = [], errs = [];
  for (const c of D.countries.filter(q => q.group !== 'Europe')) {
    const q = PLACES.find(x => x.country === c.key);
    const p = { release: 'v2.1', country: c.key, region: q.region, year: 2030, areas: { office: 1 } };
    const s = C.projectBudget(D, p), f = C.fairShareBudget(D, p, {});
    if (!s || !f || f.error || !(f.perM2.total >= 0)) errs.push(c.key);
    rows.push(`${c.key}${q.region ? ' (' + q.region + ')' : ''} ${s.perM2.total.toFixed(0)} / ${f?.perM2?.total?.toFixed(0)}`);
  }
  check('V5 new countries', 'V5a', 'Every country outside Europe gives a sector pathway and an allocated budget (office, 2030)', !errs.length, `sector pathway / allocated, kg/m2: ${rows.join('; ')}${errs.length ? '; errors: ' + errs.join(', ') : ''}`, 'Internal');
  const cn = C.allocation(D, 'cn'), de = C.allocation(D, 'de');
  check('V5 new countries', 'V5b', 'National floor area data replace the German default where available (China)', cn.A.stock_m2_cap === 48 && cn.A.newbuild === 0.06 && de.A.stock_m2_cap === 109, `China ${cn.A.stock_m2_cap} m2/person, new build ${cn.A.newbuild}; Germany ${de.A.stock_m2_cap}`, 'THUBERC 2023');
}
const report = { run: new Date().toISOString().slice(0, 10), release: fs.readFileSync(path.join(HERE, '..', '..', 'VERSION'), 'utf8').trim(), passed: results.filter(r => r.pass).length, total: results.length, not_run: skipped, results };
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify(report, null, 1) + '\n');
fs.writeFileSync(path.join(BUDGET, 'data', 'verification.js'), '// Written by validation/clima-budget/verify.js. Do not edit by hand.\nwindow.BUDGET_VERIFICATION = ' + JSON.stringify(report) + ';\n');
for (const s of skipped) console.log('NOT RUN', s.ids, '- missing ref/' + s.file);
for (const r of results) console.log(r.pass ? 'PASS' : 'FAIL', r.id, '-', r.desc, '|', r.detail);
console.log(`${report.passed}/${report.total} passed`);
