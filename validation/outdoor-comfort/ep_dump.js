// Outdoor comfort, EnergyPlus comparison step 1: Micro Clima's surface temperatures (three dry pavings, four walls) and sun on the
// centre point of its 13 enclosures, with the weather EnergyPlus needs. Usage: node ep_dump.js -> WORK/outdoor/ep_<tag>.json
const fs = require('fs'), path = require('path'), { WORK } = require('../lib/paths.js'), H = require('../lib/app.js');
const MC = require(path.join(WORK, 'micro_engine.js')), OUT = path.join(WORK, 'outdoor'); fs.mkdirSync(OUT, { recursive: true });
const r2 = (a) => Array.from(a, (x) => +x.toFixed(2));
for (const rec of H.WX) {
  const w = H.wx(rec.name), wx = { name: rec.name, lat: w.lat, lon: w.lon, tz: w.tz, t: w.t, td: w.td, ir: w.ir, dni: w.dni, dhi: w.dhi, ws: w.ws };
  const c = MC.prepare(wx, { urban: false }), Wl = MC.walls(c, [0, 90, 180, 270]), leaf = MC.seasonMask(3, 9, wx.lat), opt = { leaf, screen: leaf.map((x) => 1 - x) };
  const g = {}; for (const id of ['asph', 'light', 'white']) { const k = MC.GROUND.findIndex((q) => q.id === id), x = MC.scenario(c, Wl, { s: 0, g: k, w: 0, e: 0 }, opt), G = MC.GROUND[k]; g[id] = { ts: Array.from(x.tg, (v) => v / 10), alb: G.alb, eps: G.eps, k: G.k, rc: G.rc, soil: MC.SOIL[G.sub] }; }
  const walls = {}; for (const f of [0, 90, 180, 270]) walls[f] = r2(Wl[f].ts);
  const sun = {}; MC.ENCL.forEach((e) => { sun[e.id] = { kind: e.kind, hw: e.hw || 1, side: e.side, lit: Array.from(c.el, (el, i) => (MC.sunlitEnc(e, el, c.az[i]) ? 1 : 0)) }; });
  fs.writeFileSync(path.join(OUT, 'ep_' + rec.name.replace(/\W/g, '') + '.json'), JSON.stringify({ name: rec.name, lat: wx.lat, lon: wx.lon, tz: wx.tz, taMean: c.taMean, t: r2(wx.t), td: r2(wx.td), rh: r2(c.rh), ir: r2(c.lsky), dni: r2(wx.dni), dhi: r2(wx.dhi), ghi: r2(c.ghi), ws: r2(wx.ws), el: r2(c.el),
    hcG: r2(Float64Array.from(wx.ws, (v) => 5.7 + 3.8 * MC.PAR.hcHeight * v)), hcW: r2(Float64Array.from(wx.ws, (v) => 5.7 + 3.8 * 0.5 * v)), WALL: MC.WALL, DZ: MC.DZ, g, walls, sun }));
  console.log(rec.name);
}
