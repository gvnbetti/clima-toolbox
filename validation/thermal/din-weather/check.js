// The DIN 4108-2 check of Room Clima on the weather the standard names (test reference years 2, 4 and 12), against typical-year files; and
// what the internal gains of DIN V 18599-10 would change in the energy results. Writes results.md.
//   TRY_DIR=folder node check.js     the folder holds the three EPW files of the test reference years; they are not in the repository
const fs = require('fs'), path = require('path'), H = require('../../lib/app.js'), { S, R, sb } = H, ROOT = path.join(__dirname, '../../..'), DIR = process.env.TRY_DIR;
if (!DIR) { console.error('Set TRY_DIR to the folder with the three test reference years.'); process.exit(1); }
const page = fs.readFileSync(ROOT + '/room/src/page.html', 'utf8'), a0 = page.indexOf('function parseEPW'), parse = new Function('CM', 'Register', `return (${page.slice(a0, page.indexOf('\n  }\n', a0) + 4)})`)(sb.ClimaMods, R);
const load = (f) => { const w = parse(fs.readFileSync(f, 'latin1'), path.basename(f)); return Object.assign({ albedo: 0.2 }, w, sb.Geo.solarPosition(w.lat, w.lon, w.tz)); };
const pick = (dir, re) => { const f = fs.readdirSync(dir).find((x) => re.test(x)); if (!f) throw new Error('No file ' + re + ' in ' + dir); return load(path.join(dir, f)); };
const EPW = ROOT + '/macro/data/epw', W = { A: pick(DIR, /TRY2010_02/), B: pick(DIR, /TRY2010_04/), C: pick(DIR, /TRY2010_12/) }, T = { B: pick(EPW, /Berlin/), C: H.wx('Mannheim') };
const N = +(process.env.N || 160), LIM = R.val('din.limit'), REF = R.val('din.ref'), out = [], say = (s) => { out.push(s); console.log(s); }, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, pct = (n, d) => Math.round(100 * n / d) + ' %';
const designs = (seed) => S.designs(N, seed).map((d, i) => Object.assign({ scenario: 'cellular', azimuth: [0, 90, 180, 270][i % 4] }, d));
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], hrs = (w) => { let n = 0; for (const t of w.t) if (t > 26) n++; return n; };
say(`## DIN 4108-2 check on the weather of the standard\n\n${N} designs per use, balanced over all options and four orientations.\n`);
say('| Region (limit temperature) | Use | Designs that pass: test reference year | Designs that pass: typical-year file | Different verdict | Median degree-hours, test reference year | Median degree-hours, typical-year file |\n|---|---|---|---|---|---|---|');
const X = {};
for (const use of ['office', 'dwelling']) { const D = designs(use === 'office' ? 1 : 2), lim = use === 'dwelling' ? LIM.res : LIM.nonres;
  for (const g of ['A', 'B', 'C']) { const run = (w) => { const ctx = S.context(w, use, {}); return D.map((c) => S.runDin(ctx, c)['din_' + g]); }, x = run(W[g]), y = T[g] ? run(T[g]) : null; X[use + g] = [x, y];
    const p = (a) => a.filter((v) => v <= lim).length; say(`| ${g} (${REF[g]} °C) | ${use} | ${pct(p(x), N)} | ${y ? pct(p(y), N) : '–'} | ${y ? pct(x.filter((v, i) => (v <= lim) !== (y[i] <= lim)).length, N) : '–'} | ${Math.round(med(x))} K·h/a | ${y ? Math.round(med(y)) + ' K·h/a' : '–'} |`); } }
say(`\nHours above 26 °C outdoors: test reference years Rostock ${hrs(W.A)} h, Potsdam ${hrs(W.B)} h, Mannheim ${hrs(W.C)} h; typical-year files Berlin-Tegel ${hrs(T.B)} h, Mannheim ${hrs(T.C)} h.`);
say(`\n## Internal gains of DIN V 18599-10\n\nMannheim, typical-year file. The daily gains of the profile over the hours of DIN 4108-2; everything else as in the app. ${N} designs per use.\n`);
say('| Use | Gains now (DIN 4108-2) | Gains of DIN V 18599-10 | Heating demand, mean | Cooling demand, mean | Same design with the least heating and cooling |\n|---|---|---|---|---|---|');
const G = { office: [R.val('din.gain.nonres'), 73, 'single office: people 30, equipment 43'], school: [R.val('din.gain.nonres'), 120, 'classroom: people 100, equipment 20'], dwelling: [R.val('din.gain.res'), 90, 'multi-family house'] };
for (const [use, [now, din, what]] of Object.entries(G)) { const D = designs(3), run = (k) => { const ctx = Object.assign(S.context(T.C, use, {}), { gainK: k }); return D.map((c) => { const h = S.runCombo(ctx, c, 'heat').heat, q = S.runCombo(ctx, c, 'cool').cool; return [h.qh, q.qc]; }); }, a = run(1), b = run(din / now), m = (z, i) => mean(z.map((v) => v[i])).toFixed(1), best = (z) => z.reduce((k, v, i) => (v[0] + v[1] < z[k][0] + z[k][1] ? i : k), 0);
  const ra = a.map((v) => v[0] + v[1]), rb = b.map((v) => v[0] + v[1]), rank = (z) => { const o = z.map((_, i) => i).sort((i, j) => z[i] - z[j]), r = []; o.forEach((i, k) => (r[i] = k)); return r; }, qa = rank(ra), qb = rank(rb), rho = 1 - 6 * qa.reduce((s, v, i) => s + (v - qb[i]) ** 2, 0) / (N * (N * N - 1));
  say(`| ${use} | ${now} Wh/m² a day | ${din} Wh/m² a day (${what}) | ${m(a, 0)} to ${m(b, 0)} kWh/m²a | ${m(a, 1)} to ${m(b, 1)} kWh/m²a | ${best(a) === best(b) ? 'yes' : 'no'}; rank correlation ${rho.toFixed(3)} |`); }
fs.writeFileSync(path.join(__dirname, 'results.md'), out.join('\n') + '\n');
