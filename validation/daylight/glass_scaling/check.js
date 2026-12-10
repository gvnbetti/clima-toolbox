// Room Clima, light transmittance of the glass (release 0.20.1, 10 Dec 2026).
// The app simulates one glass (tau_v 0.70) and scales hourly illuminance by tau_v / 0.70 for each glazing type.
// This compares that scaling with the same rooms simulated with each glass's own tau_v (Radiance glass model, n = 1.52).
// Unshaded rooms, no blinds, same rays as the app's search (deterministic). Run: node check.js (from this folder,
// after room/build.py). Prints min / mean / max over 3 climates x 3 rooms x 4 orientations per glass type.
const H = require('../../../room/tests/h16.js'); const { S, DS, sb } = H; const DL = sb.Daylight;
const cities = ['Mannheim', 'Bologna', 'Dubai'], cases = [['office', 0.35, 'none'], ['office', 0.65, 'none'], ['dwelling', 0.5, 'none']];
const azs = [0, 2, 4, 6], RAYS = { raysSensor: 32, raysPatch: 16, patchSize: 0.4 }, rows = [];
for (const city of cities) for (const [use, wwr, fixed] of cases) {
  const ctx = S.context(H.wx(city), use, {}), tb = use === 'dwelling' ? 'day' : 'occ';
  const c0 = DS.room(ctx, 'cellular', wwr, fixed), nS = c0.sensors.length, sky = DL.skyPatches(1);
  const dc0 = DL.coefficients(c0, Object.assign({ sky }, RAYS)), dcs = {};
  for (const [k, tv] of Object.entries(DS.TV)) dcs[k] = DL.coefficients(Object.assign({}, c0, { tau: tv }), Object.assign({ sky }, RAYS));
  for (const a of azs) {
    const az = S.PARAMS.azimuth[a], sk = DS.skyFor(ctx, az, sky), Hs = DS.hourSets(sk, ctx), il0 = DL.illuminance(dc0, sk, Hs.all);
    for (const [k, tv] of Object.entries(DS.TV)) {
      const s = DS.readings(il0.E, il0.Es, nS, Hs, tv / DS.TAU0, tb), il = DL.illuminance(dcs[k], sk, Hs.all), d = DS.readings(il.E, il.Es, nS, Hs, 1, tb);
      let m0 = 0, m1 = 0; for (let i = 0; i < il.E.length; i++) { m0 += il0.E[i] * tv / DS.TAU0; m1 += il.E[i]; }
      rows.push({ k, dE: 100 * (m0 / m1 - 1), dS: 100 * (s.S - d.S), dUDA: s.UDA - d.UDA, dsDA: s.sDA - d.sDA, dASE: s.ASE - d.ASE, en: s.en === d.en });
    }
  }
  console.error(city, use, wwr, 'done');
}
const by = {}; for (const r of rows) (by[r.k] = by[r.k] || []).push(r);
const st = (a, f) => { const v = a.map(f); return [Math.min(...v), v.reduce((x, y) => x + y, 0) / v.length, Math.max(...v)].map((x) => x.toFixed(1)).join(' / '); };
console.log('scaled minus own tau_v; min / mean / max');
for (const [k, a] of Object.entries(by)) console.log(k, '| mean illuminance %', st(a, (r) => r.dE), '| useful daylight score, points', st(a, (r) => r.dS),
  '| UDA', st(a, (r) => r.dUDA), '| sDA', st(a, (r) => r.dsDA), '| ASE', st(a, (r) => r.dASE), '| same EN 17037 level', a.filter((r) => r.en).length + '/' + a.length);
