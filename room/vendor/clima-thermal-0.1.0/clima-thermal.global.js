/*! clima-thermal 0.1.0: fast hourly model of a single room, based on EN ISO 52016-1 but not an implementation of it. MIT License, Copyright (c) 2026 Giovanni Betti. Built by build.mjs from src/, do not edit. */
var ClimaThermal = (() => {
"use strict";
/* src/sun.js */
const sun_ = (() => {
// Position of the sun (NOAA solar calculator) and irradiance on a surface (Perez et al., 1990), for the 8,760 hours of a year without 29 February.
const N = 8760, D2R = Math.PI / 180, R2D = 180 / Math.PI;
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MSTART = MDAYS.reduce((a, d, i) => (a.push(i ? a[i - 1] + MDAYS[i - 1] : 0), a), []);

function timeArrays() {
  const month = new Uint8Array(N), day = new Uint8Array(N), hour = new Uint8Array(N), doy = new Uint16Array(N);
  for (let d = 0; d < 365; d++) {
    let m = 0; while (m < 11 && d >= MSTART[m + 1]) m++;
    for (let h = 0; h < 24; h++) { const i = d * 24 + h; month[i] = m + 1; day[i] = d - MSTART[m] + 1; hour[i] = h; doy[i] = d + 1; }
  }
  return { month, day, hour, doy };
}
const T = timeArrays();
function julianDay(y, m, d) { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; }
function sunPosition(lat, lon, tz, doy, hourLST, year) {
  year = year || 2019;
  let m = 0; while (m < 11 && doy - 1 >= MSTART[m + 1]) m++;
  const dom = doy - MSTART[m];
  const jd = julianDay(year, m + 1, dom) + (hourLST - tz) / 24;
  const t = (jd - 2451545) / 36525;
  const L0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const Mr = M * D2R;
  const C = Math.sin(Mr) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * t) + Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * t;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * D2R);
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const epsC = eps0 + 0.00256 * Math.cos(omega * D2R);
  const decl = Math.asin(Math.sin(epsC * D2R) * Math.sin(lambda * D2R));
  const y2 = Math.tan(epsC * D2R / 2) ** 2;
  const L0r = L0 * D2R;
  const eqTime = 4 * R2D * (y2 * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y2 * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y2 * y2 * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr)); // minutes
  const tst = (hourLST * 60 + eqTime + 4 * lon - 60 * tz) % 1440;
  let ha = tst / 4 < 0 ? tst / 4 + 180 : tst / 4 - 180;
  const latr = lat * D2R, har = ha * D2R;
  let cz = Math.sin(latr) * Math.sin(decl) + Math.cos(latr) * Math.cos(decl) * Math.cos(har);
  cz = Math.max(-1, Math.min(1, cz));
  const zen = Math.acos(cz) * R2D, elev = 90 - zen;
  // refraction (NOAA)
  let ref = 0;
  if (elev <= 85) { const te = Math.tan(elev * D2R); if (elev > 5) ref = 58.1 / te - 0.07 / te ** 3 + 0.000086 / te ** 5; else if (elev > -0.575) ref = 1735 + elev * (-518.2 + elev * (103.4 + elev * (-12.79 + elev * 0.711))); else ref = -20.772 / te; ref /= 3600; }
  const appElev = elev + ref;
  let az;
  const sz = Math.sin(zen * D2R);
  if (sz > 1e-9) {
    let ca = ((Math.sin(latr) * cz) - Math.sin(decl)) / (Math.cos(latr) * sz);
    ca = Math.max(-1, Math.min(1, ca));
    az = ha > 0 ? (Math.acos(ca) * R2D + 180) % 360 : (540 - Math.acos(ca) * R2D) % 360;
  } else az = lat > 0 ? 180 : 0;
  return { alt: appElev, az, zen: 90 - appElev, trueZen: zen, decl: decl * R2D, eqTime };
}
function solarArrays(lat, lon, tz) {
  const alt = new Float32Array(N), az = new Float32Array(N), zen = new Float32Array(N);
  for (let i = 0; i < N; i++) { const s = sunPosition(lat, lon, tz, T.doy[i], T.hour[i] + 0.5); alt[i] = s.alt; az[i] = s.az; zen[i] = s.zen; }
  return { alt, az, zen };
}
/* ---------------- irradiation on surfaces (Perez 1990, as pvlib) ---------------- */
const F1C = [[-0.008, 0.588, -0.062], [0.13, 0.683, -0.151], [0.33, 0.487, -0.221], [0.568, 0.187, -0.295], [0.873, -0.392, -0.362], [1.132, -1.237, -0.412], [1.06, -1.6, -0.359], [0.678, -0.327, -0.25]];
const F2C = [[-0.06, 0.072, -0.022], [-0.019, 0.066, -0.029], [0.055, -0.064, -0.026], [0.109, -0.152, -0.014], [0.226, -0.462, 0.001], [0.288, -0.823, 0.056], [0.264, -1.127, 0.131], [0.156, -1.377, 0.251]];
const EBIN = [1.065, 1.23, 1.5, 1.95, 2.8, 4.5, 6.2];
function dniExtra(doy) { const B = 2 * Math.PI * (doy - 1) / 365; return 1366.1 * (1.00011 + 0.034221 * Math.cos(B) + 0.00128 * Math.sin(B) + 0.000719 * Math.cos(2 * B) + 0.000077 * Math.sin(2 * B)); }
function airmassKY(zen) { if (zen > 90) return NaN; return 1 / (Math.cos(zen * D2R) + 0.50572 * (96.07995 - zen) ** -1.6364); }
function perezSkyClearness(dhi, dni, zen) { if (!(dhi > 0)) return NaN; const z = zen * D2R, k = 1.041 * z ** 3; return ((dhi + dni) / dhi + k) / (1 + k); }
// plane-of-array irradiance for one hour: tilt, surface azimuth (deg from north, clockwise)
function poa(tilt, sAz, zen, az, dni, dhi, ghi, doy, albedo) {
  if (!(ghi > 0) && !(dhi > 0)) return { tot: 0, beam: 0, sky: 0, gnd: 0 };
  const zr = zen * D2R, tr = tilt * D2R;
  let cosAoi = Math.cos(zr) * Math.cos(tr) + Math.sin(zr) * Math.sin(tr) * Math.cos((az - sAz) * D2R);
  const A = Math.max(cosAoi, 0);
  const beam = zen < 90 ? Math.max(0, dni * A) : 0;
  let sky = 0, iso = 0, circ = 0, hor = 0;
  const am = airmassKY(zen);
  if (dhi > 0 && isFinite(am)) {
    const eps = perezSkyClearness(dhi, dni, zen);
    let b = 0; while (b < 7 && eps >= EBIN[b]) b++;
    const delta = dhi * am / dniExtra(doy);
    const F1 = Math.max(0, F1C[b][0] + F1C[b][1] * delta + F1C[b][2] * zr), F2 = F2C[b][0] + F2C[b][1] * delta + F2C[b][2] * zr;
    const B = Math.max(Math.cos(zr), Math.cos(85 * D2R));
    iso = dhi * 0.5 * (1 - F1) * (1 + Math.cos(tr)); circ = dhi * F1 * A / B; hor = dhi * F2 * Math.sin(tr);
    sky = Math.max(0, iso + circ + hor);
  } else if (dhi > 0) sky = iso = dhi * 0.5 * (1 + Math.cos(tr));
  const gnd = ghi * albedo * (1 - Math.cos(tr)) * 0.5;
  // iso, circ (circumsolar) and hor (horizon band) are the parts of sky; cosAoi the cosine of the angle of incidence
  return { tot: beam + sky + gnd, beam, sky, gnd, iso, circ, hor, cosAoi };
}
// Sun at the middle of each hour, with refraction. Elevation and azimuth (from north, clockwise) in degrees.
function solarPosition(lat, lon, tz) {
  const S = solarArrays(lat, lon, tz), el = new Float64Array(8760), az = new Float64Array(8760);
  for (let i = 0; i < 8760; i++) { el[i] = S.alt[i]; az[i] = S.az[i]; }
  return { el, az };
}

// Irradiance on a surface for every hour, with its parts. Global horizontal is rebuilt from direct and diffuse. Kept with the weather object.
function irradiance(wx, tilt, surfAz) {
  const key = tilt + "|" + surfAz;
  if (wx._irr && wx._irr[key]) return wx._irr[key];
  const res = irradianceRaw(wx, tilt, surfAz);
  try { (wx._irr = wx._irr || {})[key] = res; } catch (e) {}
  return res;
}
function irradianceRaw(wx, tilt, surfAz) {
  const n = 8760, alb = wx.albedo == null ? 0.2 : wx.albedo, P = poa, doy = T.doy;
  const o = { beam: new Float32Array(n), circ: new Float32Array(n), iso: new Float32Array(n), hor: new Float32Array(n), grd: new Float32Array(n),
    cosT: new Float32Array(n), tot: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    const a = wx.el[i], zen = 90 - a, dni = wx.dni[i], dhi = wx.dhi[i], ghi = dhi + (a > 0 ? dni * Math.sin(a * D2R) : 0);
    const r = P(tilt, surfAz, zen, wx.az[i], dni, dhi, ghi, doy[i], alb);
    o.cosT[i] = Math.cos(zen * D2R) * Math.cos(tilt * D2R) + Math.sin(zen * D2R) * Math.sin(tilt * D2R) * Math.cos((wx.az[i] - surfAz) * D2R);
    o.beam[i] = r.beam; o.circ[i] = r.circ || 0; o.iso[i] = r.iso || 0; o.hor[i] = r.hor || 0; o.grd[i] = r.gnd;
    o.tot[i] = Math.max(0, r.tot);
  }
  return o;
}
return { solarPosition, irradiance };
})();
/* src/shading.js */
const shading_ = (() => {
// Shading of a recessed window by its outer reveal, an overhang and side fins. Per hour: sunlit share of the glass for beam and circumsolar light. Constant: the share of the
// isotropic sky, of the horizon band and of the ground that the glass still sees, relative to an unobstructed vertical window. Reflections from reveal and devices are neglected.
const PI = Math.PI, D2R = PI / 180;
// The faces a ray can meet on its way out: four of the outer reveal, two of an overhang, two of each fin. One-sided rectangles: origin o, directions u and v with their lengths, normal n.
// x runs along the facade, z upwards, the outside is at negative y. The window stands at x0, z0 in the inner face of the wall (y = 0).
function obstacles(win, x0, z0) {
  const t = win.t || 0, gp = Math.min(win.glass || 0, t), di = t - gp, x1 = x0 + win.w, z1 = z0 + win.h, R = [];
  const ea = [1, 0, 0], ez = [0, 0, 1], en = [0, -1, 0], neg = (a) => [-a[0], -a[1], -a[2]];
  const rect = (o, u, Lu, v, Lv, n) => { if (Lu > 1e-9 && Lv > 1e-9) R.push({ o, u, v, Lu, Lv, n }); };
  rect([x0, -di, z0], ea, win.w, en, gp, ez);        // sill
  rect([x0, -di, z1], ea, win.w, en, gp, neg(ez));   // head
  rect([x0, -di, z0], ez, win.h, en, gp, ea);        // jambs
  rect([x1, -di, z0], ez, win.h, en, gp, neg(ea));
  if (win.overhang && win.overhang.depth > 0) { const e = win.overhang.ext || 0, o = [x0 - e, -t, z1]; for (const n of [ez, neg(ez)]) rect(o, ea, win.w + 2 * e, en, win.overhang.depth, n); }
  if (win.fins && win.fins.depth > 0) for (const x of [x0, x1]) for (const n of [ea, neg(ea)]) rect([x, -t, z0], ez, win.h, en, win.fins.depth, n);
  return R;
}
// win: {w, h, t (wall depth), glass (glass distance from outer face), overhang: {depth, ext}, fins: {depth}}
function windowShade(win, surfAz, sun, opt) {
  opt = opt || {};
  const x0 = 0.5, z0 = 0.5, yg = -((win.t || 0) - (win.glass || 0)) - 1e-6, S = obstacles(win, x0, z0);
  const ng = opt.grid || 12, pts = [];
  for (let i = 0; i < ng; i++) for (let j = 0; j < ng; j++) pts.push([x0 + (i + 0.5) * win.w / ng, yg, z0 + (j + 0.5) * win.h / ng]);
  // A ray that leaves the glass outwards can only meet the outer reveal and the shading devices. Tested until the first hit.
  const open = (p, d) => {
    for (let i = 0; i < S.length; i++) {
      const r = S[i], n = r.n, den = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (den > -1e-12) continue;
      const s = ((r.o[0] - p[0]) * n[0] + (r.o[1] - p[1]) * n[1] + (r.o[2] - p[2]) * n[2]) / den; if (s <= 1e-9) continue;
      const x = p[0] + s * d[0] - r.o[0], y = p[1] + s * d[1] - r.o[1], z = p[2] + s * d[2] - r.o[2], a = x * r.u[0] + y * r.u[1] + z * r.u[2]; if (a < 0 || a > r.Lu) continue;
      const b = x * r.v[0] + y * r.v[1] + z * r.v[2]; if (b >= 0 && b <= r.Lv) return false;
    }
    return true;
  };
  const rot = (surfAz - 180) * D2R, cr = Math.cos(rot), sr = Math.sin(rot);
  const local = (X, Y, Z) => [X * cr - Y * sr, X * sr + Y * cr, Z];
  // beam: sun.az, sun.el in degrees (azimuth from north, clockwise)
  const n = sun.el.length, beam = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const el = sun.el[i] * D2R, az = sun.az[i] * D2R;
    const d = local(Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el));
    if (el <= 0 || d[1] >= -1e-9) { beam[i] = 1; continue; }
    let k = 0; for (const p of pts) if (open(p, d)) k++;
    beam[i] = k / pts.length;
  }
  // diffuse: cosine-weighted rays about the outward normal (0,-1,0)
  const ns = opt.strata || 24, sub = [];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) sub.push([x0 + (i + 0.5) * win.w / 8, yg, z0 + (j + 0.5) * win.h / 8]);
  let sky = 0, gnd = 0, N = 0;
  for (const p of sub) for (let a = 0; a < ns; a++) for (let b = 0; b < ns; b++) {
    const u1 = (a + 0.5) / ns, u2 = (b + 0.5) / ns, st = Math.sqrt(u1), ct = Math.sqrt(1 - u1), ph = 2 * PI * u2;
    const d = [st * Math.cos(ph), -ct, st * Math.sin(ph)]; N++;
    if (Math.abs(d[2]) < 1e-9) continue;
    if (open(p, d)) { if (d[2] > 0) sky++; else gnd++; }
  }
  // horizon band: directions just above the horizon, weighted by the cosine to the normal
  let hor = 0, hw = 0;
  for (const p of sub) for (let a = 0; a < 90; a++) {
    const ph = (-90 + (a + 0.5) * 2) * D2R, e = 1 * D2R, d = [Math.cos(e) * Math.sin(ph), -Math.cos(e) * Math.cos(ph), Math.sin(e)], w = Math.cos(ph);
    hw += w; if (open(p, d)) hor += w;
  }
  return { beam, sky: 2 * sky / N, gnd: 2 * gnd / N, hor: hor / hw };
}
return { windowShade };
})();
/* src/glazing.js */
const glazing_ = (() => {
// Sun through a window: angle of incidence, shading, and what is kept with the weather. Also the temperature difference to the sky.
const { irradiance } = sun_;
const { windowShade } = shading_;

const D2R = Math.PI / 180, SIGMA = 5.67e-8;
// ------------------------------------------------------------------ windows: optics and overhangs
// Angle dependence for clear double glazing: ASHRAE Handbook, Fundamentals (2017), chapter 15, glazing 5a (two panes of 3 mm clear glass),
// SHGC 0.76 / 0.74 / 0.71 / 0.64 / 0.50 / 0.26 at 0 / 40 / 50 / 60 / 70 / 80 degrees, 0.66 hemispherical. One curve for every glazing:
// EnergyPlus's own curve of each glazing follows the temperatures of EnergyPlus no better.
const IAM = [[0, 1], [40, 0.974], [50, 0.934], [60, 0.842], [70, 0.658], [80, 0.342], [90, 0]];
const IAM_DIF = 0.868;
function iam(cosT) {
  if (cosT <= 0) return 0;
  const th = Math.acos(Math.min(1, cosT)) / D2R;
  for (let k = 1; k < IAM.length; k++) if (th <= IAM[k][0]) { const [a0, v0] = IAM[k - 1], [a1, v1] = IAM[k]; return v0 + (v1 - v0) * (th - a0) / (a1 - a0); }
  return 0;
}
// Horizontal overhang over a vertical window, treated as infinitely long: sunlit share of beam light
// from the shadow line, and the sky view left by the overhang for isotropic diffuse light.
function overhang(wx, surfAz, o, hWin) {
  const n = 8760, beam = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const dAz = (wx.az[i] - surfAz) * D2R, a = wx.el[i];
    if (a <= 0 || Math.cos(dAz) <= 0) { beam[i] = 1; continue; }
    const tanP = Math.tan(a * D2R) / Math.cos(dAz), s = o.dep * tanP;
    beam[i] = 1 - Math.min(hWin, Math.max(0, s - o.gap)) / hWin;
  }
  const sky = (Math.hypot(o.gap + hWin, o.dep) - Math.hypot(o.gap, o.dep)) / hWin;
  return { beam, sky };
}
function recess(wx, e) {
  const g = e.geo, key = [e.azimuth, g.w, g.h, g.t, g.glass, g.overhang ? g.overhang.depth + "/" + g.overhang.ext : 0, g.fins ? g.fins.depth : 0].map((x) => typeof x === "number" ? x.toFixed(3) : x).join("|");
  let c; try { c = wx._recess || (wx._recess = {}); } catch (err) { c = {}; }
  if (!c[key]) { c[key] = windowShade(g, e.azimuth, wx, { grid: 12 }); }
  return c[key];
}
// results that depend on the weather and a few dimensions only, kept with the weather: most designs of a search share them
function kept(wx, name, key, make) { let c; try { c = wx[name] || (wx[name] = new Map()); } catch (err) { return make(); } let v = c.get(key); if (!v) { if (c.size >= 160) c.clear(); c.set(key, v = make()); } return v; }
function windowTransmitted(wx, e, opt) {
  const g = e.geo, o = e.overhang; return kept(wx, "_trans", [e.tilt, e.azimuth, e.g, e.frame || 0, e.area, e.height, opt.fw, g ? [g.w, g.h, g.t, g.glass, g.overhang ? [g.overhang.depth, g.overhang.ext] : 0, g.fins ? g.fins.depth : 0].join() : 0, o ? [o.dep, o.gap].join() : 0].join("|"), () => transmittedRaw(wx, e, opt));
}
function transmittedRaw(wx, e, opt) {
  const I = irradiance(wx, e.tilt, e.azimuth), n = 8760, out = new Float32Array(n), dir = new Float32Array(n);
  // recessed glass with reveals and outdoor shading (shading.js), else the simple overhang
  const sh = e.geo ? recess(wx, e) : e.overhang ? overhang(wx, e.azimuth, e.overhang, e.height) : null;
  const fr = 1 - (e.frame || 0);
  for (let i = 0; i < n; i++) {
    const fb = sh ? sh.beam[i] : 1, fs = sh ? sh.sky : 1, fh = sh && sh.hor != null ? sh.hor : 1, fg = sh && sh.gnd != null ? sh.gnd : 1;
    const direct = (I.beam[i] + I.circ[i]) * fb, diffuse = I.iso[i] * fs + I.hor[i] * fh + I.grd[i] * fg;
    const gd = opt.fw === "angle" ? e.g * iam(I.cosT[i]) * direct : e.g * (opt.fw || 0.9) * direct;
    const g = opt.fw === "angle" ? gd + e.g * IAM_DIF * diffuse : e.g * (opt.fw || 0.9) * (direct + diffuse);
    out[i] = Math.max(0, g) * fr * e.area; dir[i] = Math.max(0, gd) * fr * e.area;
  }
  return { tr: out, dir, I };
}
function skyDelta(wx, i) {
  if (wx.ir && wx.ir[i] > 0) { const tsky = Math.pow(wx.ir[i] / SIGMA, 0.25) - 273.15; return wx.t[i] - tsky; }
  return 11;
}
return { iam, overhang, recess, kept, windowTransmitted, skyDelta };
})();
/* src/weather.js */
const weather_ = (() => {
// Weather: the object every function takes, and a reader of EPW files.
const { solarPosition } = sun_;

const N = 8760;
// columns of an EPW row that are used: index, name, value at or above which the field is missing
const FIELDS = [[6, "air temperature", 99.9], [7, "dew point", 99.9], [9, "air pressure", 999999], [12, "infrared radiation", 9999], [14, "direct radiation", 9999], [15, "diffuse radiation", 9999], [21, "wind speed", 999], [23, "opaque sky cover", 99]];
/* The data rows as 8,760 hourly rows. The DATA PERIODS line gives the records per hour; several are averaged, leaving out missing values. 29 February is taken out. */
function hourlyYear(rows, dataPeriods) {
  const perHour = Math.max(1, parseInt((dataPeriods || "").split(",")[2], 10) || 1), expect = N * perHour, expectLeap = 8784 * perHour, leap = rows.length === expectLeap;
  if (rows.length !== expect && !leap) throw new Error(`The file has ${rows.length} data rows; a full year has ${expect} (or ${expectLeap} in a leap year).`);
  if (leap) rows = rows.filter((f) => !(+f[1] === 2 && +f[2] === 29));
  if (rows.length !== expect) throw new Error("The leap-year file could not be reduced to 365 days.");
  if (perHour > 1) rows = Array.from({ length: N }, (_, h) => {
    const block = rows.slice(h * perHour, (h + 1) * perHour), out = block[0].slice();
    for (const [idx, , miss] of FIELDS) {
      let s = 0, n = 0;
      for (const f of block) { const v = parseFloat(f[idx]); if (isFinite(v) && v < miss) { s += v; n++; } }
      out[idx] = String(n ? s / n : miss);
    }
    return out;
  });
  return rows;
}
// long-wave radiation of the sky from dew point and cloud cover (Clark and Allen, 1978, as EnergyPlus), where the file has none
const SIGMA = 5.6697e-8;
const clearSkyEmissivity = (tdp) => 0.787 + 0.764 * Math.log((tdp + 273.15) / 273);
function skyIR(tdb, tdp, osc) {
  const n = isFinite(osc) ? Math.max(0, Math.min(10, osc)) : 5;
  return clearSkyEmissivity(tdp) * (1 + 0.0224 * n - 0.0035 * n * n + 0.00028 * n * n * n) * SIGMA * (tdb + 273.15) ** 4;
}

const READY = new WeakMap(); // the sun, the irradiance on each surface and the shading of each window are kept with the weather, so that the next variant finds them
function weather(w) {
  let r = READY.get(w); if (!r) { r = prepare(w); READY.set(w, r); READY.set(r, r); } return r;
}
function prepare(w) {
  for (const k of ["t", "p", "ir", "dni", "dhi", "ws"]) if (!w[k] || w[k].length !== N) throw new Error(`weather.${k}: ${N} hourly values needed`);
  if (![w.lat, w.lon, w.tz].every(Number.isFinite)) throw new Error("weather: lat, lon (degrees, east positive) and tz (hours from UTC) needed");
  return Object.assign({ albedo: 0.2 }, w, w.el && w.az ? null : solarPosition(w.lat, w.lon, w.tz));
}
/** Reads the text of an EPW file. Sub-hourly records are averaged, 29 February is left out, missing sky radiation is estimated from cloud cover and dew point. Other gaps are refused. */
function readEpw(text) {
  const lines = text.split(/\r?\n/), head = lines[0].split(","), raw = lines.slice(8).filter((l) => l.trim()).map((l) => l.split(","));
  if (head[0].trim().toUpperCase() !== "LOCATION") throw new Error("not an EPW file: the first line must start with LOCATION");
  const rows = hourlyYear(raw, lines[7]); // checks that the file holds a full year
  const col = (j) => Float64Array.from(rows, (r) => +r[j]), t = col(6), td = col(7), cover = col(23), ir = col(12);
  for (const [j, name, miss] of FIELDS) if ([6, 9, 14, 15, 21].includes(j)) { const n = rows.reduce((k, r) => k + !(parseFloat(r[j]) < miss), 0); if (n) throw new Error(`The file has no ${name} in ${n} hours.`); }
  for (let i = 0; i < N; i++) if (!(ir[i] > 0 && ir[i] < 9999)) { const c = cover[i] <= 10 && td[i] < 99 ? cover[i] : NaN; ir[i] = Number.isFinite(c) ? skyIR(t[i], td[i], c) : 0; }
  return weather({ name: head[1], lat: +head[6], lon: +head[7], tz: +head[8], t, td, p: col(9), ir, dni: col(14), dhi: col(15), ws: col(21) });
}
return { weather, readEpw };
})();
/* src/engine.js */
const engine_ = (() => {
// The engine, based on the hourly method of EN ISO 52016-1 and changed where the options say so: five nodes per opaque element, two per window, one air node, one implicit step per hour.
//   const eng = Iso52016(zone, weather, options);   each hour: r = eng.trial(hour, { hVe, thSup, qInt, phiHC, shadeMask }) as often as needed, then eng.commit(r)
// hVe W/K, thSup °C, qInt and phiHC W. Every simplification of the standard is an option, so that each can be tested on its own; METHODS in api.js names the two sets in use.
const { irradiance } = sun_;
const { kept, recess, skyDelta, windowTransmitted } = glazing_;

const D2R = Math.PI / 180;
// ------------------------------------------------------------------ constructions
const rLayers = (layers) => layers.reduce((s, [d, k]) => s + d / k, 0);
const capLayers = (layers) => layers.reduce((s, [d, , rho, c]) => s + d * rho * c, 0);
// EN ISO 52016-1 mass distribution class from the position of the main insulation layer.
function massClass(layers) {
  const kap = capLayers(layers);
  if (kap === 0) return { kap: 0, cls: "none" };
  if (layers.length === 1) return { kap, cls: "D" };
  let ins = 0, best = -1; layers.forEach((l, j) => { const r = l[0] / l[1]; if (r > best) { best = r; ins = j; } });
  const out = capLayers(layers.slice(0, ins)), inn = capLayers(layers.slice(ins + 1));
  if (out <= 0.1 * kap) return { kap, cls: "I" };
  if (inn <= 0.1 * kap) return { kap, cls: "E" };
  return { kap, cls: "IE" };
}
const DIST = { I: [0, 0, 0, 0, 1], E: [1, 0, 0, 0, 0], IE: [0.5, 0, 0, 0, 0.5], D: [1 / 8, 1 / 4, 1 / 4, 1 / 4, 1 / 8], M: [0, 0, 1, 0, 0], none: [0, 0, 0, 0, 0] };


// ------------------------------------------------------------------ exterior convection from wind (correction)
// DOE-2 correlation (as in EnergyPlus): h = hn + Rf (sqrt(hn^2 + (a V^b)^2) - hn), b = 0.89 windward, 0.617 leeward. The factor a
// goes with the wind it is used with: 3.26 and 3.55 for the wind at the surface (Booten et al., 2012; EnergyPlus since 7.2), 2.38 and
// 2.86 for the wind of the weather station (Yazdanian & Klems, 1994). Station wind (10 m, open terrain) is converted to the surface
// height and site terrain with the ASHRAE power law. Walls take the mean of windward and leeward; roofs windward.
const TERRAIN = { country: [0.14, 270], suburbs: [0.22, 370], city: [0.33, 460] };
function localWind(v, z, terrain) {
  if (terrain === "station") return v;
  const [a, d] = TERRAIN[terrain || "country"];
  return v * Math.pow(270 / 10, 0.14) * Math.pow(Math.max(0.5, z) / d, a);
}
function hDoe2(V, Rf, hn, side, station) { // station: V is the wind of the weather station, not that at the surface
  const aw = station ? 2.38 : 3.26, al = station ? 2.86 : 3.55;
  const f = (a, b) => hn + Rf * (Math.sqrt(hn * hn + Math.pow(a * Math.pow(Math.max(0, V), b), 2)) - hn);
  return side === "windward" ? f(aw, 0.89) : side === "leeward" ? f(al, 0.617) : 0.5 * (f(aw, 0.89) + f(al, 0.617));
}

// ------------------------------------------------------------------ EN ISO 52016-1 hourly method
function Iso52016(zone, wx, opt) {
  opt = Object.assign({ fw: 0.9, hci: "iso", hciDynamic: true, kappaInt: 10000, fSolC: 0.1, fIntC: null, hce: 20, hre: 4.14, hri: 5.13, wind: null, beamFloor: false, shade: null, skySplit: true }, opt || {});
  const H = zone.height || (zone.volume / zone.floorArea);
  const fIntC = opt.fIntC != null ? opt.fIntC : zone.gains && zone.gains.radFrac != null ? 1 - zone.gains.radFrac : 0.4;
  const els = [], dt = 3600;
  let N = 0;
  zone.elements.forEach((e) => {
    const isWin = e.kind === "window";
    const horiz = e.tilt < 45 ? "ceil" : e.tilt > 135 ? "floor" : "wall";
    const rsi = 1 / ((horiz === "wall" ? 2.5 : horiz === "ceil" ? 5.0 : 0.7) + opt.hri), rse = 1 / (opt.hce + opt.hre);
    let n, h, kap;
    if (isWin) { const Uw = e.U * (opt.winUf || 1); n = 2; h = [1 / Math.max(0.01, opt.wind ? 1 / Uw - 0.13 - 0.04 : 1 / Uw - rsi - rse)]; kap = [0, 0];
      // EN ISO 52022-1 simplified method: total solar energy transmittance of glazing with an external blind,
      // as a ratio to the glazing alone; EN ISO 10077-1: additional resistance of the closed blind.
      if (opt.shade) { const sh = opt.shade, G = 1 / (1 / e.U + 1 / 5 + 1 / 10);
        const gt = sh.tau * e.g + (1 - sh.tau - sh.rho) * G / 10 + sh.tau * (1 - e.g) * G / 5;
        e._gShRatio = sh.ratio != null ? sh.ratio : gt / e.g; e._hShaded = 1 / (1 / h[0] + (sh.dR || 0)); } }
    else {
      n = 5; const Rc = Math.max(1e-4, e.R != null ? e.R : rLayers(e.layers));
      h = [6 / Rc, 3 / Rc, 3 / Rc, 6 / Rc];
      const mc = e.massClass ? { kap: e.kappa, cls: e.massClass } : massClass(e.layers);
      kap = DIST[mc.cls].map((f) => f * mc.kap);
    }
    const bc = e.bc || "outdoor";
    const Rf = e.rough != null ? e.rough : isWin ? 1.0 : 1.67, zc = horiz === "ceil" ? H : horiz === "floor" ? 0.5 : H / 2;
    els.push({ e, n, h, kap, base: N, horiz, bc, area: e.area, Fsky: bc === "outdoor" ? (1 + Math.cos(e.tilt * D2R)) / 2 : 0,
      he: bc === "adiabatic" ? 0 : opt.hce + (bc === "outdoor" || bc === "outdoor_nosun" ? opt.hre : 0), isWin, Rf, zc });
    N += n;
  });
  const ia = N; N += 1;
  const Atot = els.reduce((s, x) => s + x.area, 0);
  const Cint = opt.kappaInt * zone.floorArea;
  // solar inputs per hour
  const trWin = new Float64Array(8760), extSrc = els.map(() => null);
  els.forEach((x, j) => {
    if (x.isWin) { const w = windowTransmitted(wx, x.e, opt); x.tr = w.tr; for (let i = 0; i < 8760; i++) trWin[i] += w.tr[i]; }
    else if (x.bc === "outdoor" && x.e.aSol > 0) extSrc[j] = irradiance(wx, x.e.tilt, x.e.azimuth).tot;
  });
  const dTsky = kept(wx, "_dTsky", "", () => { const a = new Float64Array(8760); for (let i = 0; i < 8760; i++) a[i] = skyDelta(wx, i); return a; });
  // matrix for one combination of convective coefficients
  const BIN = 0.5, heOf = (x, bin) => {
    if (x.bc === "adiabatic") return 0;
    if (!opt.wind) return x.he;
    const hn = x.horiz === "ceil" ? 2.0 : 2.2;
    if (x.bc === "outdoor_nosun") return hn + opt.hre;
    const V = localWind(bin * BIN, x.zc, opt.wind.terrain);
    return hDoe2(V, x.Rf, hn, x.horiz === "ceil" ? "windward" : "mean", opt.wind.terrain === "station") + opt.hre;
  };
  const hciOf = (x, combo) => x.horiz === "wall" ? 2.5 : x.horiz === "floor" ? (combo & 1 ? 5.0 : 0.7) : (combo & 2 ? 5.0 : 0.7);
  // opt.hci "iso": the fixed values of EN ISO 52016-1. "tarp": natural convection from the temperature difference between surface and air of the
  // hour before (Walton, 1983; the default of EnergyPlus). "alamdari": the same after Alamdari & Hammond (1983).
  const natural = opt.hci !== "iso";
  const combos = opt.hciDynamic ? [0, 1, 2, 3] : [opt.hciFixed || 1];
  // unit responses, cached per convection combination and wind bin
  const ea = new Float64Array(N); ea[ia] = 1;
  const bInt = new Float64Array(N); bInt[ia] = fIntC; els.forEach((x) => { bInt[x.base + x.n - 1] += (1 - fIntC) * x.area / Atot; });
  // transmitted sun spread by area over the inner surfaces; opt.solOnWindows false leaves the glass out (light that
  // reaches the inside of a window mostly passes back out rather than heating it)
  const solEls = opt.solOnWindows === false ? els.filter((x) => !x.isWin) : els, AsolT = solEls.reduce((s, x) => s + x.area, 0);
  const bSol = new Float64Array(N); bSol[ia] = opt.fSolC; solEls.forEach((x) => { bSol[x.base + x.n - 1] += (1 - opt.fSolC) * x.area / AsolT; });
  // beam on the floor: absorbed share on the floor surface, the reflected rest spread like diffuse light
  const fl = els.filter((x) => x.horiz === "floor" && !x.isWin), aFl = fl.reduce((s, x) => s + x.area, 0), alphaFl = 0.6;
  const bBeam = new Float64Array(N);
  if (fl.length) { fl.forEach((x) => { bBeam[x.base + x.n - 1] += alphaFl * x.area / aFl; }); for (let k = 0; k < N; k++) bBeam[k] += (1 - alphaFl) * bSol[k]; }
  /* Solution without a full matrix. Each element is a chain of nodes from outside (0) to its inner surface (m); the chains meet only in two
     unknowns, the air temperature Ta and the area-weighted mean surface temperature R. So each hour runs once along each chain (forward elimination), solves
     two equations for Ta and R, and runs back. The result is that of the inverse matrix used before, up to rounding in the last digits. */
  const wins = els.filter((x) => x.isWin), nW = wins.length, allMask = (1 << nW) - 1, nE = els.length;
  wins.forEach((x, w) => { x.wBit = 1 << w; });
  const b0 = Int32Array.from(els.map((x) => x.base)), bm = Int32Array.from(els.map((x) => x.base + x.n - 1)), wA = Float64Array.from(els.map((x) => x.area / Atot));
  const sysArr = new Array((41 * 4) << nW).fill(null); // one entry per wind bin, convection case and blinds lowered
  function sysFor(combo, bin, mask) {
    if (natural) return naturalSys(bin, mask);
    const key = ((bin * 4 + combo) << nW) + mask; let S = sysArr[key]; if (S) return S;
    // lo[k]: conductance between node k - 1 and k; iv[k]: 1 / diagonal after elimination
    const lo = new Float64Array(N), iv = new Float64Array(N), hA = new Float64Array(nE), hR = new Float64Array(nE), he = heRow(bin);
    let aa = Cint / dt, ar = 0, ra = 0, rr = 1;
    for (let j = 0; j < nE; j++) {
      const x = els[j], a = x.area, b = b0[j], m = bm[j]; hA[j] = a * hciOf(x, combo); hR[j] = opt.hri * a;
      for (let k = b + 1, q = 0; k <= m; k++, q++) lo[k] = a * (q === 0 && x.isWin && (mask & x.wBit) && x.e._hShaded ? x.e._hShaded : x.h[q]);
      for (let k = b; k <= m; k++) { let d = capD[k] + (k > b ? lo[k] : he[j]) + (k < m ? lo[k + 1] : hA[j] + hR[j]); if (k > b) d -= lo[k] * lo[k] * iv[k - 1]; iv[k] = 1 / d; }
      const c = iv[m]; aa += hA[j] * (1 - c * hA[j]); ar -= hA[j] * c * hR[j]; ra -= wA[j] * c * hA[j]; rr -= wA[j] * c * hR[j];
    }
    const det = 1 / (aa * rr - ar * ra);
    S = sysArr[key] = { lo, iv, hA, hR, iaa: rr * det, iar: -ar * det, ira: -ra * det, irr: aa * det, d: new Float64Array(N), hour: -1, yA: 0, yR: 0 };
    // responses of Ta and R to a unit of heat put on the air, of internal gains, of sun and of beam on the floor
    const to = (v) => { let qa = v[ia], qr = 0; for (let j = 0; j < nE; j++) { const y = v[bm[j]] * iv[bm[j]]; qa += hA[j] * y; qr += wA[j] * y; } return [S.iaa * qa + S.iar * qr, S.ira * qa + S.irr * qr]; };
    [S.uA, S.uR] = to(ea); [S.iA, S.iR] = to(bInt); [S.sA, S.sR] = to(bSol); [S.bA, S.bR] = to(bBeam);
    return S;
  }
  /* With natural convection only the last node of each chain and the two equations change from hour to hour. The elimination up to that node is
     kept per wind bin and blinds (dg: diagonal of the inner surface without convection), the rest is done once per hour. */
  // The correlations are tabulated once over the fourth root of the temperature difference, in which they are almost straight, and read by interpolation.
  const binOf = opt.wind ? kept(wx, "_windBin", "", () => Uint8Array.from({ length: 8760 }, (_, i) => Math.min(40, Math.round((wx.ws ? wx.ws[i] : 4) / BIN)))) : null; // wind bin of each hour
  const sqrt = Math.sqrt, areaIn = Float64Array.from(els.map((x) => x.area));
  const hcA = new Float64Array(nE), HCN = 320, hcTab = natural ? [0, 1, 2].map((kind) => Float64Array.from({ length: HCN + 2 }, (_, k) => {
    const D = Math.pow(k / 100, 4), blend = (a, b) => Math.pow(Math.pow(a, 6) + Math.pow(b, 6), 1 / 6), c = Math.cbrt(D), L = Math.sqrt(zone.floorArea);
    if (opt.hci === "tarp") return Math.max(0.1, [1.31, 1.509, 0.76][kind] * c);
    return Math.max(0.1, kind === 0 ? blend(1.5 * Math.pow(D / H, 0.25), 1.23 * c) : kind === 1 ? blend(1.4 * Math.pow(D / L, 0.25), 1.63 * c) : 0.6 * Math.pow(D / (L * L), 0.2));
  })) : null;
  const hcKind = Int8Array.from(els.map((x) => x.horiz === "wall" ? 0 : x.horiz === "floor" ? 1 : 2));
  function hcNow() { // 0 wall or window; 1 floor, 2 ceiling: heat flowing up (table 1) or down (table 2)
    const ta = X[ia];
    for (let j = 0; j < nE; j++) {
      const dT = X[bm[j]] - ta, q = hcKind[j], s0 = 100 * sqrt(sqrt(dT < 0 ? -dT : dT)), s = s0 < HCN ? s0 : HCN, k = s | 0, t = hcTab[q === 0 ? 0 : (q === 1) === (dT > 0) ? 1 : 2];
      hcA[j] = areaIn[j] * (t[k] + (s - k) * (t[k + 1] - t[k]));
    }
  }
  function naturalSys(bin, mask) {
    const key = (bin << nW) + mask; let S = sysArr[key];
    if (!S) {
      const lo = new Float64Array(N), iv = new Float64Array(N), hR = new Float64Array(nE), dg = new Float64Array(nE), he = heRow(bin);
      for (let j = 0; j < nE; j++) {
        const x = els[j], a = x.area, b = b0[j], m = bm[j]; hR[j] = opt.hri * a;
        for (let k = b + 1, q = 0; k <= m; k++, q++) lo[k] = a * (q === 0 && x.isWin && (mask & x.wBit) && x.e._hShaded ? x.e._hShaded : x.h[q]);
        for (let k = b; k <= m; k++) { let d = capD[k] + (k > b ? lo[k] : he[j]) + (k < m ? lo[k + 1] : hR[j]); if (k > b) d -= lo[k] * lo[k] * iv[k - 1]; if (k < m) iv[k] = 1 / d; else dg[j] = d; }
      }
      S = sysArr[key] = { lo, iv, hA: hcA, hR, dg, done: -1, d: new Float64Array(N), hour: -1, yA: 0, yR: 0 };
    }
    if (S.done !== tick) {
      S.done = tick; const { iv, hR, dg } = S; let aa = Cint / dt, ar = 0, ra = 0, rr = 1, ga = 0, gr = 0, sa = 0, sr = 0, ba = 0, br = 0;
      for (let j = 0; j < nE; j++) {
        const m = bm[j], h = hcA[j], c = iv[m] = 1 / (dg[j] + h), hc = h * c, wc = wA[j] * c;
        aa += h * (1 - hc); ar -= hc * hR[j]; ra -= wc * h; rr -= wc * hR[j];
        ga += hc * bInt[m]; gr += wc * bInt[m]; sa += hc * bSol[m]; sr += wc * bSol[m]; ba += hc * bBeam[m]; br += wc * bBeam[m];
      }
      const det = 1 / (aa * rr - ar * ra), p = S.iaa = rr * det, q = S.iar = -ar * det, r = S.ira = -ra * det, s = S.irr = aa * det;
      ga += bInt[ia]; sa += bSol[ia]; ba += bBeam[ia];
      S.uA = p; S.uR = r; S.iA = p * ga + q * gr; S.iR = r * ga + s * gr; S.sA = p * sa + q * sr; S.sR = r * sa + s * sr; S.bA = p * ba + q * br; S.bR = r * ba + s * br;
    }
    return S;
  }
  const bFix = new Float64Array(N);
  function forward(S, n) { // the hour's fixed terms along each chain; gives Ta and R without gains, sun and ventilation
    if (S.hour === n) return; S.hour = n; const { lo, iv, hA, d } = S; let qa = bFix[ia], qr = 0;
    for (let j = 0; j < nE; j++) { const b = b0[j], m = bm[j]; d[b] = bFix[b]; for (let k = b + 1; k <= m; k++) d[k] = bFix[k] + lo[k] * iv[k - 1] * d[k - 1]; const y = d[m] * iv[m]; qa += hA[j] * y; qr += wA[j] * y; }
    S.yA = S.iaa * qa + S.iar * qr; S.yR = S.ira * qa + S.irr * qr;
  }
  let X = new Float64Array(N).fill(20);
  let prepared = -1, tick = 0, combo = combos[0], sys = null, bin = 0;
  const gRatio = opt.shade ? els.filter((x) => x.isWin).reduce((s, x) => s + x.e._gShRatio * x.area, 0) / Math.max(1e-9, els.filter((x) => x.isWin).reduce((s, x) => s + x.area, 0)) : null;
  // window solar: total and direct parts
  const dirWin = new Float64Array(8760);
  if (opt.beamFloor) els.forEach((x) => { if (x.isWin) { const w = windowTransmitted(wx, x.e, opt); for (let i = 0; i < 8760; i++) dirWin[i] += w.dir[i]; } });
  // fast paths: exterior coefficients per wind bin, element index arrays, buffer ring for trials
  const heTab = new Array(41).fill(null), flIdx = [], ceIdx = [];
  els.forEach((x) => { if (x.horiz === "floor") flIdx.push(x.base + x.n - 1); if (x.horiz === "ceil") ceIdx.push(x.base + x.n - 1); });
  const capD = new Float64Array(N); els.forEach((x) => { for (let p = 0; p < x.n; p++) capD[x.base + p] = x.area * x.kap[p] / dt; }); capD[ia] = Cint / dt;
  // long-wave exchange with the sky: the part of the sky view near the horizon radiates at about air temperature;
  // EnergyPlus (Walton) counts sqrt(Fsky) of the sky view as cold sky. ISO 52016-1 counts all of it (opt.skySplit false).
  // A recessed window sees less of the sky: the reveal, overhang and fins in front of it are at about air temperature. The share
  // left is the one used for diffuse sunlight (shading.js), as EnergyPlus does; opt.skyShade false counts the open sky.
  const skyOpen = (x) => (x.isWin && x.e.geo && opt.skyShade !== false ? Math.min(1, recess(wx, x.e).sky) : 1);
  const skyF = Float64Array.from(els.map((x) => x.bc === "outdoor" ? x.area * x.Fsky * skyOpen(x) * (opt.skySplit === false ? 1 : Math.sqrt(x.Fsky)) * opt.hre : 0));
  const solF = Float64Array.from(els.map((x) => x.area * (x.e.aSol || 0)));
  function heRow(b) { if (!heTab[b]) heTab[b] = Float64Array.from(els.map((x) => x.area * heOf(x, b))); return heTab[b]; }
  function prepare(i) {
    tick++;
    if (natural) hcNow();
    else if (opt.hciDynamic) {
      let c = 0, ta = X[ia];
      for (let k = 0; k < flIdx.length; k++) if (X[flIdx[k]] > ta) { c |= 1; break; }
      for (let k = 0; k < ceIdx.length; k++) if (X[ceIdx[k]] < ta) { c |= 2; break; }
      combo = c;
    } else combo = combos[0];
    bin = binOf ? binOf[i] : 0;
    sys = sysFor(combo, bin, 0);
    const thE = wx.t[i], dS = dTsky[i], he = heRow(bin);
    for (let k = 0; k < N; k++) bFix[k] = capD[k] * X[k];
    for (let j = 0; j < nE; j++) {
      const b = b0[j];
      if (he[j] > 0) { bFix[b] += he[j] * thE - skyF[j] * dS; }
      const src = extSrc[j]; if (src) bFix[b] += solF[j] * src[i];
    }
    forward(sys, tick);
    prepared = i;
  }
  const eng = {
    kind: "iso52016", N, els, ia, windows: () => wins.map((x) => ({ id: x.e.id, azimuth: x.e.azimuth, bit: x.wBit })),
    reset(th) { X = new Float64Array(N).fill(th == null ? 20 : th); prepared = -1; },
    trial(i, p) {
      if (prepared !== i) prepare(i);
      // shading: p.shadeMask (bit per window, in element order) or p.fShade < 1 for all windows
      let mask = 0;
      if (opt.shade) mask = p.shadeMask != null ? p.shadeMask & allMask : (p.fShade != null && p.fShade < 1 ? allMask : 0);
      let S = sys, solTr, solDir = 0;
      if (mask) {
        S = sysFor(combo, bin, mask); forward(S, tick);
        solTr = 0; for (let w = 0; w < nW; w++) { const x = wins[w]; solTr += x.tr[i] * ((mask & x.wBit) ? x.e._gShRatio : 1); }
      } else {
        const fS = opt.shade ? 1 : p.fShade == null ? 1 : p.fShade;
        solDir = opt.beamFloor ? fS * dirWin[i] : 0; solTr = fS * trWin[i] - solDir;
      }
      const qI = p.qInt, c = p.hVe * p.thSup + (p.phiHC || 0);
      let ta = S.yA + qI * S.iA + solTr * S.sA + solDir * S.bA + c * S.uA, mrt = S.yR + qI * S.iR + solTr * S.sR + solDir * S.bR + c * S.uR;
      const f = p.hVe * ta / (1 + p.hVe * S.uA); ta -= f * S.uA; mrt -= f * S.uR;
      return { thAir: ta, mrt, thS: mrt, thOp: 0.5 * (ta + mrt), S, qI, solTr, solDir };
    },
    commit(r) { // the temperatures of all nodes, from the surfaces back to the outside
      const { S, qI, solTr, solDir } = r, { lo, iv, hA, hR, d } = S;
      for (let j = 0; j < nE; j++) { const b = b0[j], m = bm[j]; let x = X[m] = (d[m] + qI * bInt[m] + solTr * bSol[m] + solDir * bBeam[m] + hA[j] * r.thAir + hR[j] * r.mrt) * iv[m]; for (let k = m - 1; k >= b; k--) x = X[k] = (d[k] + lo[k + 1] * x) * iv[k]; }
      X[ia] = r.thAir; prepared = -1;
    },
  };
  return eng;
}
return { massClass, localWind, hDoe2, Iso52016 };
})();
/* src/room.js */
const room_ = (() => {
// A shoebox room as a list of surfaces with their layers, outside to inside. Floor, ceiling and partitions are cut at their middle, which is adiabatic for a room between
// identical rooms, so each is counted once per room.
// [thickness m, conductivity W/mK, density kg/m3, specific heat J/kgK]; density 0 = no mass
const M = {
  plaster: (d) => [d, 0.70, 1400, 1000],
  gypsum: (d) => [d, 0.25, 900, 1000],
  sandlime: (d) => [d, 0.99, 1800, 1000],
  concrete: (d) => [d, 2.00, 2400, 1000],
  screed: (d) => [d, 1.40, 2000, 1000],
  dryscreed: (d) => [d, 0.32, 1150, 1100],
  mineralwool: (d) => [d, 0.035, 30, 1030],
  impact: (d) => [d, 0.040, 100, 1030],
  timber: (d) => [d, 0.13, 500, 1600],
  airgap: (R) => [R * 0.1, 0.1, 0, 0], // massless resistance R
};
const RSI_WALL = 0.13, RSE = 0.04, RSI_UP = 0.10;
const rOf = (layers) => layers.reduce((s, [d, k]) => s + d / k, 0);

// inner part of the exterior wall and roof, and the shared constructions, by mass level
const MASS = {
  light: {
    wallIn: [M.gypsum(0.0125), M.gypsum(0.0125)],
    roofIn: [M.airgap(0.16), M.gypsum(0.0125)],
    ceiling: [M.timber(0.011), M.mineralwool(0.05), M.airgap(0.10), M.gypsum(0.0125)],
    floor: [M.timber(0.011), M.impact(0.03), M.dryscreed(0.025)],
    partition: [M.mineralwool(0.03), M.gypsum(0.0125), M.gypsum(0.0125)],
  },
  medium: {
    wallIn: [M.sandlime(0.175), M.plaster(0.015)],
    roofIn: [M.concrete(0.20), M.airgap(0.16), M.gypsum(0.0125)],
    ceiling: [M.concrete(0.10), M.airgap(0.16), M.gypsum(0.0125)],
    floor: [M.concrete(0.10), M.impact(0.03), M.screed(0.05)],
    partition: [M.mineralwool(0.03), M.gypsum(0.0125), M.gypsum(0.0125)],
  },
  /* heavy: about DIN V 18599 "schwer": exposed slab, lightweight partitions;
     very heavy has masonry partitions. In both, 70% of the slab soffit (ceiling, or roof slab on the top
     floor) is exposed; the rest sits behind acoustic panels and lights, modelled like a suspended ceiling. */
  heavy: {
    wallIn: [M.sandlime(0.175), M.plaster(0.015)],
    roofIn: [M.concrete(0.20)],
    roofInCov: [M.concrete(0.20), M.airgap(0.10), M.gypsum(0.0125)],
    ceiling: [M.concrete(0.10)],
    ceilingCov: [M.concrete(0.10), M.airgap(0.10), M.gypsum(0.0125)],
    exposed: 0.7,
    floor: [M.concrete(0.10), M.impact(0.03), M.screed(0.05)],
    partition: [M.mineralwool(0.03), M.gypsum(0.0125), M.gypsum(0.0125)],
  },
  vheavy: {
    wallIn: [M.sandlime(0.175), M.plaster(0.015)],
    roofIn: [M.concrete(0.20)],
    roofInCov: [M.concrete(0.20), M.airgap(0.10), M.gypsum(0.0125)],
    ceiling: [M.concrete(0.10)],
    ceilingCov: [M.concrete(0.10), M.airgap(0.10), M.gypsum(0.0125)],
    exposed: 0.7,
    floor: [M.concrete(0.10), M.impact(0.03), M.screed(0.05)],
    partition: [M.sandlime(0.0875), M.plaster(0.015)],
  },
};
/* A floor on an impact sound layer: only the layers above it (screed) are coupled to the room. EN ISO 52016-1 class IE
   puts half the element's capacity at each surface node, so the capacity is set to twice that of the room-side layers. */
function floorEl(layers, Af) {
  const j = layers.findIndex((l) => l[1] < 0.1 && l[2] > 0); // first insulating layer from outside
  const el = { id: "floor", kind: "opaque", area: Af, tilt: 180, azimuth: 0, layers, aSol: 0, eps: 0.9, bc: "adiabatic" };
  if (j >= 0 && j < layers.length - 1) { const cap = layers.slice(j + 1).reduce((s, [d, , rho, c]) => s + d * rho * c, 0); el.massClass = "IE"; el.kappa = 2 * cap; }
  return el;
}

// insulation thickness so that the element meets the target U (exterior facing)
function insulated(inner, U, rsi, outer) {
  const rest = 1 / U - rsi - RSE - rOf(inner) - rOf(outer || []);
  if (rest <= 0) throw new Error("U-value " + U + " not reachable with this construction");
  return (outer || []).concat([M.mineralwool(rest * 0.035)], inner);
}

const SCEN = {
  cellular: { facades: ["A"], roof: false },
  corner: { facades: ["A", "B"], roof: false },
  corner_top: { facades: ["A", "B"], roof: true },
};
/* p: { width, depth, height, scenario, azimuth (facade A, degrees from north, clockwise),
        wwr, uOpaque, uWindow, gWindow, frame (0.3), mass, aSol (0.6), rough (1.52) } */
/* Glass rectangle: glass area = wwr x facade x (1 - frame), head 0.2 m below the ceiling,
   sill 0.85 m, widened down to the floor if the facade is too short. t: wall depth, glass: glass distance from the
   outer face. fixed: {overhang: {depth, ext}, fins: {depth}} or null. */
function windowRect(L, H, wwr, frame) {
  const area = wwr * L * H * (1 - frame), head = H - 0.2; let sill = 0.85, h = head - sill, w = area / h;
  if (w > L - 0.2) { w = L - 0.2; h = area / w; sill = Math.max(0.05, head - h); h = head - sill; }
  return { x0: (L - w) / 2, x1: (L + w) / 2, z0: sill, z1: head };
}
function windowGeo(L, H, wwr, frame, t, glass, fixed) {
  const r = windowRect(L, H, wwr, frame), g = { w: r.x1 - r.x0, h: r.z1 - r.z0, t, glass: Math.min(glass, t) };
  if (fixed && fixed.overhang) g.overhang = fixed.overhang;
  if (fixed && fixed.fins) g.fins = fixed.fins;
  return g;
}
function buildZone(p) {
  const W = p.width, D = p.depth, H = p.height, Af = W * D, sc = SCEN[p.scenario];
  if (!sc) throw new Error("unknown scenario " + p.scenario);
  const ml = MASS[p.mass]; if (!ml) throw new Error("unknown mass level " + p.mass);
  const frame = p.frame == null ? 0.3 : p.frame, aSol = p.aSol == null ? 0.6 : p.aSol, rough = p.rough == null ? 1.52 : p.rough;
  const azA = ((p.azimuth % 360) + 360) % 360, azB = (azA + 90) % 360;
  // walls: A (width) and its opposite (back), B (depth, clockwise of A) and its opposite
  const walls = [
    { id: "A", len: W, az: azA, exposed: sc.facades.includes("A") },
    { id: "B", len: D, az: azB, exposed: sc.facades.includes("B") },
    { id: "back", len: W, az: (azA + 180) % 360, exposed: false },
    { id: "side", len: D, az: (azB + 180) % 360, exposed: false },
  ];
  const uWall = p.uWall != null ? p.uWall : p.uOpaque, uRoof = p.uRoof != null ? p.uRoof : p.uOpaque;
  const wallExt = insulated(ml.wallIn, uWall, RSI_WALL, [M.plaster(0.01)]);
  const el = [];
  walls.forEach((w) => {
    const gross = w.len * H;
    if (w.exposed) {
      const aWin = p.wwr * gross;
      el.push({ id: "wall_" + w.id, kind: "opaque", area: gross - aWin, tilt: 90, azimuth: w.az, layers: wallExt, aSol, eps: 0.9, bc: "outdoor", rough });
      if (aWin > 0) el.push({ id: "win_" + w.id, kind: "window", area: aWin, tilt: 90, azimuth: w.az, U: p.uWindow, g: p.gWindow, frame, height: Math.min(H - 0.3, Math.max(1, p.wwr * H)),
        geo: p.wallDepth === 0 ? null : windowGeo(w.len, H, p.wwr, frame, p.wallDepth == null ? 0.4 : p.wallDepth, p.glassSetback == null ? 0.3 : p.glassSetback, p.fixedShade) });
    } else {
      el.push({ id: "wall_" + w.id, kind: "opaque", area: gross, tilt: 90, azimuth: w.az, layers: ml.partition, aSol: 0, eps: 0.9, bc: "adiabatic" });
    }
  });
  const ex = ml.exposed == null ? 1 : ml.exposed;
  if (sc.roof) { const ra = { kind: "opaque", tilt: 0, azimuth: 0, aSol: p.aSolRoof != null ? p.aSolRoof : aSol, eps: 0.9, bc: "outdoor", rough };
    el.push(Object.assign({ id: "roof", area: Af * ex, layers: insulated(ml.roofIn, uRoof, RSI_UP, []) }, ra));
    if (ex < 1) el.push(Object.assign({ id: "roof_cov", area: Af * (1 - ex), layers: insulated(ml.roofInCov, uRoof, RSI_UP, []) }, ra)); }
  else { el.push({ id: "ceiling", kind: "opaque", area: Af * ex, tilt: 0, azimuth: 0, layers: ml.ceiling, aSol: 0, eps: 0.9, bc: "adiabatic" });
    if (ex < 1) el.push({ id: "ceiling_cov", kind: "opaque", area: Af * (1 - ex), tilt: 0, azimuth: 0, layers: ml.ceilingCov, aSol: 0, eps: 0.9, bc: "adiabatic" }); }
  el.push(floorEl(ml.floor, Af));
  return { floorArea: Af, volume: Af * H, height: H, elements: el, gains: { radFrac: 0.5 } };
}

/** A shoebox room: one or two facades, other surfaces adiabatic. See the README for the fields. */
function room(r) {
  const o = Object.assign({ width: 4, depth: 5, height: 3, azimuth: 180, windowShare: 0.5, uWall: 0.21, uRoof: null, uWindow: 1.3, g: 0.45, frame: 0.3, mass: "medium", corner: false, roof: false, wallDepth: 0.35, glassSetback: 0.25, shading: null, solarAbsorptance: 0.6 }, r);
  if (o.roof && !o.corner) throw new Error("roof: only for a corner room, as validated");
  const M = { light: "light", medium: "medium", heavy: "heavy", veryHeavy: "vheavy" }[o.mass]; if (!M) throw new Error("mass: light, medium, heavy or veryHeavy");
  return buildZone({ width: o.width, depth: o.depth, height: o.height, scenario: o.roof ? "corner_top" : o.corner ? "corner" : "cellular", azimuth: o.azimuth, wwr: o.windowShare, uWall: o.uWall, uRoof: o.uRoof == null ? o.uWall : o.uRoof, uWindow: o.uWindow, gWindow: o.g, frame: o.frame, mass: M, aSol: o.solarAbsorptance, wallDepth: o.wallDepth, glassSetback: o.glassSetback, fixedShade: o.shading });
}
return { windowRect, windowGeo, buildZone, room };
})();
/* src/api.js */
const api_ = (() => {
// A year of simulation with a simple control, and the engine for a control of your own.
const { Iso52016 } = engine_;
const { weather } = weather_;

const DAY = 24, YEAR = 8760;
/** Options of the engine: "standard" is without the changes, for comparison, "adapted" has the six changes validated against EnergyPlus. */
const METHODS = {
  standard: { wind: null, fw: 0.9, solOnWindows: true, skySplit: false, skyShade: false, hci: "iso" },
  adapted: { wind: { terrain: "suburbs" }, fw: "angle", solOnWindows: false, skySplit: true, skyShade: true, hci: "alamdari" },
};
/** The engine itself, for an own control: each hour trial(i, p), as often as needed, then commit(r). */
function createEngine(zone, wx, options) {
  const o = options || {}, m = METHODS[o.method || "adapted"]; if (!m) throw new Error("method: \"adapted\" or \"standard\"");
  const e = Object.assign({}, m, o.terrain && m.wind ? { wind: { terrain: o.terrain } } : null, o.blind ? { shade: { tau: 0, rho: 0, ratio: o.blind.ratio, dR: o.blind.dR || 0 } } : null, o.engine);
  return Iso52016(zone, weather(wx), e);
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
return { METHODS, createEngine, simulate, degreeHours };
})();
/* src/parts.js */
const parts_ = (() => {
// The pieces of the library one by one, for apps that build their own rooms, control or search on them, as Room Clima does.
const { irradiance, solarPosition } = sun_;
const { windowShade } = shading_;
const { kept, windowTransmitted } = glazing_;
const { Iso52016 } = engine_;
const { buildZone, windowGeo, windowRect } = room_;

const parts = { solarPosition, irradiance, windowShade, windowTransmitted, kept, Iso52016, buildZone, windowRect, windowGeo };
return { parts };
})();
const { readEpw } = weather_;
const { room } = room_;
const { simulate, createEngine, degreeHours, METHODS } = api_;
const { parts } = parts_;
return { readEpw, room, simulate, createEngine, degreeHours, METHODS, parts };
})();
