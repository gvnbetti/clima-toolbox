// Outdoor comfort, SOLWEIG comparison step 1: the current Micro Clima engine on chosen scenarios, and the hourly weather
// as the engine sees it (air temperature and humidity after the neighbourhood heat island, sun position, radiation,
// pressure, wind), so that SOLWEIG (sv_run.py) is driven with exactly the same weather.
// Neighbourhood as in the Ladybug comparison: urban, sky view factor 0.6, vegetation 0.2, canopy 10 %.
// Usage: node sv_dump.js <city> [s,g,w,e ...]   scenario indices into SHADING, GROUND, WIND, ENCL (default 0,0,0,0, the
// hard plaza: no shade, aged asphalt, exposed, open field). Output: WORK/outdoor/sv_<tag>.json
const fs = require('fs'), path = require('path'), { WORK } = require('../lib/paths.js'), H = require('../lib/app.js');
const MC = require(path.join(WORK, 'micro_engine.js'));   // written by verify_dump.js
const name = process.argv[2], tag = name.replace(/\W/g, ''), OUT = path.join(WORK, 'outdoor'); fs.mkdirSync(OUT, { recursive: true });
const specs = (process.argv.length > 3 ? process.argv.slice(3) : ['0,0,0,0']).map((t) => { const [s, g, w, e] = t.split(',').map(Number); return { s, g, w, e }; });
const w = H.wx(name), wx = { name, lat: w.lat, lon: w.lon, tz: w.tz, t: w.t, td: w.td, ir: w.ir, dni: w.dni, dhi: w.dhi, ws: w.ws };
const ctx = { urban: true, svf: 0.6, fveg: 0.2, canopy: 10, leafFrom: 3, leafTo: 9 };
const c = MC.prepare(wx, ctx), leaf = MC.seasonMask(3, 9, wx.lat), opt = { leaf, screen: leaf.map((x) => 1 - x) };
const faces = MC.wallFacesFor([...new Set(specs.map((x) => x.e))]), Wl = MC.walls(c, faces);
const r = (a, d) => Array.from(a, (v) => +(+v).toFixed(d));
const out = {
  climate: name, lat: wx.lat, lon: wx.lon, tz: wx.tz, ctx,
  hourly: { ta: r(c.ta, 2), rh: r(c.rh, 2), p: r(w.p, 0), dni: r(Float64Array.from(c.dni, (v, i) => (c.el[i] > 0 ? v : 0)), 1), dhi: r(c.dhi, 1),
    ghi: r(c.ghi, 1), el: r(c.el, 3), az: r(c.az, 3), ws: r(c.ws, 2), lsky: r(c.lsky, 1) },
  scen: [],
};
for (const sc of specs) {
  const x = MC.scenario(c, Wl, sc, opt);
  out.scen.push({ ...sc, shading: MC.SHADING[sc.s].id, ground: MC.GROUND[sc.g].id, alb: MC.GROUND[sc.g].alb, eps: MC.GROUND[sc.g].eps,
    wind: MC.WIND[sc.w].id, encl: MC.ENCL[sc.e].id, svf: MC.ENCL[sc.e].svf,
    tmrt: Array.from(x.tmrt, (v) => v / 10), utci: Array.from(x.utci, (v) => v / 10), tg: Array.from(x.tg, (v) => v / 10), v10: Array.from(x.v, (v) => v / 10) });
}
fs.writeFileSync(path.join(OUT, `sv_${tag}.json`), JSON.stringify(out));
console.log(tag, out.scen.map((s) => `${s.shading}/${s.ground}/${s.wind}/${s.encl}`).join(' '));
