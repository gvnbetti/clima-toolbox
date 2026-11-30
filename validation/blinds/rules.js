// Blind control study, step 2: the rules of build_rules.py on the same rooms, in six climates and eight orientations.
// Rooms: cellular, window share 0.5, wall U 0.15, glazing 0.8 / 0.45, medium mass, tilt windows by day and at night, no
// fixed shading; office and dwelling; exterior and interior blinds. Climates: Mannheim, Bologna, Dubai, Ho Chi Minh City
// (bundled), Moscow and Berlin (Macro Clima's files; Moscow as the nearest available climate to Kyiv).
// Per room and rule: occupied hours with blinds down, the share of those with less than 10 W/m² of direct sun on the
// glass, occupied degree-hours above 26 °C (free-running), heating need; office useful daylight (DaySweep job).
// Usage: RDG_BUILD=<WORK>/blinds/src/room/build node rules.js [rule ...]   Output: WORK/blinds/rules.json
const path = require('path'), fs = require('fs');
const H = require('../lib/app.js'), { S, DS, wx, G } = H, { readEpw } = require('../lib/epw.js'), P = require('../lib/paths.js');
const MAC = path.join(__dirname, '..', '..', 'macro', 'data', 'epw') + '/';
const CL = { Mannheim: () => wx('Mannheim'), Bologna: () => wx('Bologna'), Dubai: () => wx('Dubai'), 'Ho Chi Minh City': () => wx('Ho Chi Minh City'),
  Moscow: () => readEpw(MAC + 'RUS_MOS_Moscow-Bibirevo.276120_TMYx.epw.txt', 'Moscow', G), Berlin: () => readEpw(MAC + 'DEU_BE_Berlin-Tegel.AP.103820_TMYx.epw.txt', 'Berlin', G) };
const ALL = { now: {}, beam: { blindTrig: 'beam' }, total: { blindTrig: 'total' }, din: { blindRule: 'din' }, hybrid: { blindTrig: 'hybrid' },
  air23: { blindTrig: 'air23' }, orient: { blindTrig: 'orient' }, orientLow: { blindTrig: 'orient', blindLow: true } };
const pick = process.argv.slice(2), RULES = pick.length ? Object.fromEntries(pick.map((k) => [k, ALL[k]])) : ALL;
const AZ = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 }, tk = DS.tvKey(1.3, 0.45);
const base = { scenario: 'cellular', wwr: 0.5, opaque: 'u15', uglass: 0.8, gglass: 0.45, mass: 'medium', fixed: 'none', dayAch: 1, nightAch: 1, fans: 0, supply: 'outdoor', roof: 'standard' };
const rows = [], OUT = path.join(P.WORK, 'blinds'); fs.mkdirSync(OUT, { recursive: true });
for (const [cn, f] of Object.entries(CL)) {
  const w = f();
  for (const use of ['office', 'dwelling']) for (const [rn, ro] of Object.entries(RULES)) {
    const ctx = S.context(w, use, ro), occ = ctx.occ;
    for (const [an, az] of Object.entries(AZ)) for (const [bn, lv] of [['exterior', 2], ['interior', 1]]) {
      const d = Object.assign({ azimuth: az, shading: lv }, base), fr = S.simulate(ctx, d, 'free', true), ht = S.simulate(ctx, d, 'heat', false);
      let oh = 0, dn = 0, dnDiff = 0, nOcc = 0;
      for (let i = 0; i < 8760; i++) { if (!(occ[i] > 0)) continue; nOcc++; if (fr.top[i] > 26) oh += fr.top[i] - 26; if (fr.bdown[i]) { dn++; if (fr.bglass[0][i] < 10) dnDiff++; } }
      rows.push({ climate: cn, use, rule: rn, facade: an, blind: bn, downShare: dn / nOcc, diffuseShareOfDown: dn ? dnDiff / dn : 0, ohKh: oh, heat: ht.heat });
    }
    if (use === 'office') for (const [an, az] of Object.entries(AZ)) {
      const a = S.PARAMS.azimuth.indexOf(az), j = DS.job(ctx, { scenario: 'cellular', wwr: 0.5, fixed: 'none', azs: [a] })[a];
      for (const bn of ['interior', 'exterior']) { const r = rows.find((x) => x.climate === cn && x.use === use && x.rule === rn && x.facade === an && x.blind === bn); r.udi = j[tk + '|' + bn].udi; r.udiNone = j[tk].udi; }
    }
    console.error(cn, use, rn);
  }
}
fs.writeFileSync(path.join(OUT, pick.length ? `rules_${pick.join('_')}.json` : 'rules.json'), JSON.stringify(rows));
