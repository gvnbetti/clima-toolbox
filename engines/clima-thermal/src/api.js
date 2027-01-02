// What the package adds to the engine: reading a weather file, and a year of simulation with a simple control. Everything else comes unchanged from the sources of Room Clima.
const DAY = 24, YEAR = 8760;
/** Options of the engine: "standard" is EN ISO 52016-1 as written, "calibrated" has the six changes validated against EnergyPlus. */
const METHODS = {
  standard: { wind: null, fw: 0.9, solOnWindows: true, skySplit: false, skyShade: false, hci: "iso" },
  calibrated: { wind: { terrain: "suburbs" }, fw: "angle", solOnWindows: false, skySplit: true, skyShade: true, hci: "alamdari" },
};
const READY = new WeakMap(); // the sun, the irradiance on each surface and the shading of each window are kept with the weather, so that the next variant finds them
function weather(w) {
  let r = READY.get(w); if (!r) { r = prepare(w); READY.set(w, r); READY.set(r, r); } return r;
}
function prepare(w) {
  for (const k of ["t", "p", "ir", "dni", "dhi", "ws"]) if (!w[k] || w[k].length !== YEAR) throw new Error(`weather.${k}: ${YEAR} hourly values needed`);
  if (![w.lat, w.lon, w.tz].every(Number.isFinite)) throw new Error("weather: lat, lon (degrees, east positive) and tz (hours from UTC) needed");
  return Object.assign({ albedo: 0.2 }, w, w.el && w.az ? null : Geo.solarPosition(w.lat, w.lon, w.tz));
}
/** Reads the text of an EPW file. Sub-hourly records are averaged, 29 February is left out, missing sky radiation is estimated from cloud cover and dew point. */
function readEpw(text) {
  const lines = text.split(/\r?\n/), head = lines[0].split(","), raw = lines.slice(8).filter((l) => l.trim()).map((l) => l.split(","));
  if (head[0].trim().toUpperCase() !== "LOCATION") throw new Error("not an EPW file: the first line must start with LOCATION");
  const { rows } = CM.hourlyYear(raw, lines[7]); // checks that the file holds a full year
  const col = (j) => Float64Array.from(rows, (r) => +r[j]), t = col(6), td = col(7), cover = col(23), ir = col(12);
  for (let i = 0; i < YEAR; i++) if (!(ir[i] > 0 && ir[i] < 9999)) { const c = cover[i] <= 10 ? cover[i] : NaN; ir[i] = Number.isFinite(c) ? CM.skyIR(t[i], td[i], c) : 0; }
  return weather({ name: head[1], lat: +head[6], lon: +head[7], tz: +head[8], t, td, p: col(9), ir, dni: col(14), dhi: col(15), ws: col(21) });
}
/** The engine itself, for an own control: each hour trial(i, p), as often as needed, then commit(r). */
function createEngine(zone, wx, options) {
  const o = options || {}, m = METHODS[o.method || "calibrated"]; if (!m) throw new Error("method: \"calibrated\" or \"standard\"");
  const e = Object.assign({}, m, o.terrain && m.wind ? { wind: { terrain: o.terrain } } : null, o.blind ? { shade: { tau: 0, rho: 0, ratio: o.blind.ratio, dR: o.blind.dR || 0 } } : null, o.engine);
  return Geo.Iso52016(zone, weather(wx), e);
}
const perHour = (v, name, none) => {
  if (v == null) return () => none;
  if (typeof v === "function") return v;
  if (typeof v === "number") return () => v;
  if (v.length === DAY) return (i) => v[i % DAY];
  if (v.length === YEAR) return (i) => v[i];
  throw new Error(`${name}: a number, 24 or 8760 values, or a function of the hour`);
};
/** One year. Without heating and cooling the room floats freely. */
function simulate(zone, wx0, options) {
  const o = options || {}, wx = weather(wx0), eng = createEngine(zone, wx, o), key = o.control === "air" ? "thAir" : "thOp", V = zone.volume, A = zone.floorArea;
  const heat = perHour(o.heating, "heating", -Infinity), cool = perHour(o.cooling, "cooling", Infinity), air = perHour(o.airChange, "airChange", 0), gains = perHour(o.gains, "gains", 0), down = perHour(o.blind && o.blind.down, "blind.down", 0), sup = perHour(o.supply, "supply", null);
  const operative = new Float32Array(YEAR), airT = new Float32Array(YEAR), load = new Float32Array(YEAR), all = (1 << eng.windows().length) - 1, R = 287.05, state = { air: 20, operative: 20 };
  const p = { hVe: 0, thSup: 0, qInt: 0, phiHC: 0, shadeMask: 0 };
  const step = (i, rec) => {
    const te = wx.t[i], rho = wx.p[i] / (R * (te + 273.15)), d = o.blind ? down(i, state, wx) : 0, s = sup(i, state, wx);
    p.hVe = rho * 1006 * V * Math.max(1e-9, air(i, state, wx)) / 3600; p.thSup = s == null ? te : s; p.qInt = gains(i, state, wx) * A; p.phiHC = 0; p.shadeMask = d === true ? all : d | 0;
    let r = eng.trial(i, p), q = 0; const lo = heat(i, state, wx), hi = cool(i, state, wx), tg = r[key] < lo ? lo : r[key] > hi ? hi : null;
    if (tg !== null) { p.phiHC = 1000; const r1 = eng.trial(i, p); q = p.phiHC = 1000 * (tg - r[key]) / (r1[key] - r[key]); r = eng.trial(i, p); }
    eng.commit(r); state.air = r.thAir; state.operative = r.thOp; if (rec) { operative[i] = r.thOp; airT[i] = r.thAir; load[i] = q; }
  };
  // run-up as EnergyPlus: 1 January repeated, 6 to 25 times, until the daily extremes of air and operative temperature change by 0.4 K at most
  for (let d = 0, last = null; d < 25; d++) {
    const now = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < DAY; i++) { step(i, false); now[0] = Math.min(now[0], state.air); now[1] = Math.max(now[1], state.air); now[2] = Math.min(now[2], state.operative); now[3] = Math.max(now[3], state.operative); }
    if (last && d >= 5 && now.every((x, k) => Math.abs(x - last[k]) <= 0.4)) break; last = now;
  }
  for (let i = 0; i < YEAR; i++) step(i, true);
  let h = 0, c = 0, ph = 0, pc = 0; for (const q of load) { if (q > 0) { h += q; if (q > ph) ph = q; } else { c -= q; if (-q > pc) pc = -q; } }
  return { operative, air: airT, load, heating: h / 1000, cooling: c / 1000, peakHeating: ph, peakCooling: pc, floorArea: A };
}
/** Degree-hours of a temperature series above a limit (number, 24 or 8760 values, or function); hours: only those for which it is true. */
function degreeHours(series, limit, hours) { const L = perHour(limit, "limit"); let s = 0; for (let i = 0; i < series.length; i++) if (!hours || hours(i)) s += Math.max(0, series[i] - L(i)); return s; }
/** A shoebox room: one or two facades, other surfaces adiabatic. See the README for the fields. */
function room(r) {
  const o = Object.assign({ width: 4, depth: 5, height: 3, azimuth: 180, windowShare: 0.5, uWall: 0.21, uRoof: null, uWindow: 1.3, g: 0.45, frame: 0.3, mass: "medium", corner: false, roof: false, wallDepth: 0.35, glassSetback: 0.25, shading: null, solarAbsorptance: 0.6 }, r);
  if (o.roof && !o.corner) throw new Error("roof: only for a corner room, as validated");
  const M = { light: "light", medium: "medium", heavy: "heavy", veryHeavy: "vheavy" }[o.mass]; if (!M) throw new Error("mass: light, medium, heavy or veryHeavy");
  return Zone.buildZone({ width: o.width, depth: o.depth, height: o.height, scenario: o.roof ? "corner_top" : o.corner ? "corner" : "cellular", azimuth: o.azimuth, wwr: o.windowShare, uWall: o.uWall, uRoof: o.uRoof == null ? o.uWall : o.uRoof, uWindow: o.uWindow, gWindow: o.g, frame: o.frame, mass: M, aSol: o.solarAbsorptance, wallDepth: o.wallDepth, glassSetback: o.glassSetback, fixedShade: o.shading });
}
