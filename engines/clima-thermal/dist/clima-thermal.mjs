/*! clima-thermal 0.1.0: hourly room model of EN ISO 52016-1. MIT License, Copyright (c) 2026 Giovanni Betti. Built from https://github.com/gvnbetti/clima-toolbox, do not edit. */
const lib = (() => {
"use strict";
const window = {}, globalThis = window, module = undefined, require = () => { throw new Error("part missing"); };
/* Clima Toolbox calculation core, shared by Macro Clima, Micro Clima and Room Clima.
   Sun position (NOAA), sun on surfaces (Perez 1990), psychrometrics (Hyland-Wexler, as psychrolib), SolarCal (ASHRAE 55),
   sky longwave, UTCI (Broede et al. 2012), urban heat island (Theeuwes et al. 2017, Koopmans et al. 2020) and future climate (IPCC AR6 Atlas).
   The code below is copied verbatim from Macro Clima (core.js and app.js) by shared/mkmods.py;
   do not edit it here: change Macro Clima and regenerate. Source fingerprint 2c1799e401b7.
   Data: window.CLIMA_FUTURE (future.js) and window.CLIMA_REGIONS (regions.js), as in Macro Clima. */
(function (root) {
  "use strict";
  const N = 8760, D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const MSTART = MDAYS.reduce((a, d, i) => (a.push(i ? a[i - 1] + MDAYS[i - 1] : 0), a), []);
  // field index, key, missing code (value at or above which the field is missing), unit
  const FIELDS = [
    [6, "dbt", 99.9], [7, "dpt", 99.9], [8, "rh", 999], [9, "p", 999999], [10, "etrh", 9999], [11, "etrn", 9999],
    [12, "hir", 9999], [13, "ghi", 9999], [14, "dni", 9999], [15, "dhi", 9999], [16, "gil", 999900], [17, "dnil", 999900],
    [18, "dil", 999900], [19, "zl", 9999], [20, "wd", 999], [21, "ws", 999], [22, "tsc", 99], [23, "osc", 99],
    [24, "vis", 9999], [25, "ceil", 99999], [28, "pw", 999], [29, "aod", 0.999], [30, "snow", 999], [31, "dss", 99],
    [32, "alb", 999], [33, "prec", 999], [34, "precr", 99]];
  /* Mean wind direction of one hour, in degrees: records count by their wind speed, so calm ones drop out. Where they cancel
     out or all are calm, the first direction given. block: rows; 20 and 21: direction and speed. */
  function meanDirection(block) {
    let x = 0, y = 0, w = 0, first = NaN;
    for (const f of block) {
      const d = parseFloat(f[20]), v = parseFloat(f[21]); if (!(d < 999)) continue; if (!isFinite(first)) first = d;
      if (v > 0 && v < 999) { x += v * Math.cos(d * D2R); y += v * Math.sin(d * D2R); w += v; }
    }
    if (!(Math.hypot(x, y) > 1e-6 * w)) return first;
    return (Math.round(Math.atan2(y, x) * R2D * 1e6) / 1e6 + 360) % 360;
  }
  /* One year of data rows as 8,760 hourly rows, for every app that reads an EPW. The DATA PERIODS line gives the records per
     hour; several are averaged (precipitation summed, wind direction by wind speed), leaving out missing values. 29 February is taken out. */
  function hourlyYear(rows, dataPeriods) {
    const perHour = Math.max(1, parseInt((dataPeriods || "").split(",")[2], 10) || 1), expect = N * perHour, expectLeap = 8784 * perHour, leap = rows.length === expectLeap;
    if (rows.length !== expect && !leap) throw new Error(`The file has ${rows.length} data rows; a full year has ${expect} (or ${expectLeap} in a leap year).`);
    if (leap) rows = rows.filter((f) => !(+f[1] === 2 && +f[2] === 29));
    if (rows.length !== expect) throw new Error("The leap-year file could not be reduced to 365 days.");
    if (perHour > 1) rows = Array.from({ length: N }, (_, h) => {
      const block = rows.slice(h * perHour, (h + 1) * perHour), out = block[0].slice();
      for (const [idx, k, miss] of FIELDS) {
        let s = 0, n = 0;
        for (const f of block) { const v = parseFloat(f[idx]); if (isFinite(v) && v < miss) { s += v; n++; } }
        out[idx] = String(n ? (k === "prec" ? s : s / n) : miss);
      }
      const wd = meanDirection(block); if (isFinite(wd)) out[20] = String(wd);
      return out;
    });
    return { rows, perHour, leap };
  }
  const perHourNote = (n) => (n > 1 ? `The file holds ${n} records per hour. They were averaged to hourly values.` : "");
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
  function pws(t) { // saturation vapour pressure, Pa (Hyland-Wexler)
    const T = t + 273.15;
    if (t > 0.01) return Math.exp(-5.8002206e3 / T + 1.3914993 - 4.8640239e-2 * T + 4.1764768e-5 * T * T - 1.4452093e-8 * T * T * T + 6.5459673 * Math.log(T));
    return Math.exp(-5.6745359e3 / T + 6.3925247 - 9.677843e-3 * T + 6.2215701e-7 * T * T + 2.0747825e-9 * T ** 3 - 9.484024e-13 * T ** 4 + 4.1635019 * Math.log(T));
  }
  const humRatio = (pw, p) => 0.621945 * pw / (p - pw);
  const pwFromW = (w, p) => p * w / (0.621945 + w);
  function dewFromPw(pw) { // inverse of pws by Newton
    let t = 237.3 * Math.log(pw / 610.78) / (17.27 - Math.log(pw / 610.78));
    for (let k = 0; k < 8; k++) { const f = pws(t) - pw, d = (pws(t + 0.01) - pws(t - 0.01)) / 0.02; t -= f / d; }
    return t;
  }
  const dewFromRh = (t, rh) => Math.min(t, dewFromPw(Math.max(1, Math.min(100, rh)) / 100 * pws(t))); // rh in %, held at 1 % or more
  const enthalpy = (t, w) => 1.006 * t + w * (2501 + 1.86 * t); // kJ/kg
  function wetBulb(t, w, p) { // psychrometric wet bulb, bisection between dew point and dry bulb (as psychrolib)
    let lo = Math.min(t, dewFromPw(Math.max(1e-3, pwFromW(w, p)))), hi = t;
    for (let k = 0; k < 40; k++) {
      const tw = (lo + hi) / 2, wsw = humRatio(pws(tw), p);
      const wc = tw >= 0 ? ((2501 - 2.326 * tw) * wsw - 1.006 * (t - tw)) / (2501 + 1.86 * t - 4.186 * tw) : ((2830 - 0.24 * tw) * wsw - 1.006 * (t - tw)) / (2830 + 1.86 * t - 2.1 * tw);
      if (wc > w) hi = tw; else lo = tw;
    }
    return (lo + hi) / 2;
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
  /* ---------------- SolarCal (ASHRAE 55 Appendix C), outdoor, with measured diffuse and reflected ---------------- */
  const ALT_RANGE = [0, 15, 30, 45, 60, 75, 90];
  const AZ_RANGE = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180];
  const FP_STANDING = [[0.35, 0.35, 0.314, 0.258, 0.206, 0.144, 0.082], [0.342, 0.342, 0.31, 0.252, 0.2, 0.14, 0.082], [0.33, 0.33, 0.3, 0.244, 0.19, 0.132, 0.082], [0.31, 0.31, 0.275, 0.228, 0.175, 0.124, 0.082], [0.283, 0.283, 0.251, 0.208, 0.16, 0.114, 0.082], [0.252, 0.252, 0.228, 0.188, 0.15, 0.108, 0.082], [0.23, 0.23, 0.214, 0.18, 0.148, 0.108, 0.082], [0.242, 0.242, 0.222, 0.18, 0.153, 0.112, 0.082], [0.274, 0.274, 0.245, 0.203, 0.165, 0.116, 0.082], [0.304, 0.304, 0.27, 0.22, 0.174, 0.121, 0.082], [0.328, 0.328, 0.29, 0.234, 0.183, 0.125, 0.082], [0.344, 0.344, 0.304, 0.244, 0.19, 0.128, 0.082], [0.347, 0.347, 0.308, 0.246, 0.191, 0.128, 0.082]];
  function span(arr, x) { for (let i = 0; i < arr.length - 1; i++) if (arr[i + 1] >= x && x >= arr[i]) return i; return -1; }
  function fpStanding(alt, sharp) {
    alt = Math.max(0, Math.min(90, alt)); sharp = Math.max(0, Math.min(180, sharp));
    const ai = span(ALT_RANGE, alt), zi = span(AZ_RANGE, sharp);
    const a1 = ALT_RANGE[ai], a2 = ALT_RANGE[ai + 1], z1 = AZ_RANGE[zi], z2 = AZ_RANGE[zi + 1], t = FP_STANDING;
    return (t[zi][ai] * (z2 - sharp) * (a2 - alt) + t[zi + 1][ai] * (sharp - z1) * (a2 - alt) + t[zi][ai + 1] * (z2 - sharp) * (alt - a1) + t[zi + 1][ai + 1] * (sharp - z1) * (alt - a1)) / ((z2 - z1) * (a2 - a1));
  }
  // returns delta MRT (K). diffuse and global horizontal are the measured values (the CBE Clima version used 0.2 x DNI).
  function solarCalDeltaMrt(alt, dni, dhi, ghi, o) {
    o = o || {};
    const fEff = 0.725, hr = 6.012, asw = o.asw != null ? o.asw : 0.7, lw = 0.95, fsvv = o.fsvv != null ? o.fsvv : 1, fbes = o.fbes != null ? o.fbes : 1, rf = o.rFloor != null ? o.rFloor : 0.2, sharp = o.sharp != null ? o.sharp : 45;
    const a = Math.max(0, alt);
    const iDir = alt > 0 ? Math.max(0, dni) : 0, iDiff = Math.max(0, dhi || 0), iTH = Math.max(0, ghi || 0);
    const fp = fpStanding(a, sharp);
    const eDiff = fEff * fsvv * 0.5 * iDiff;
    const eDir = fEff * fp * fbes * iDir;
    const eRef = fEff * fsvv * 0.5 * iTH * rf;
    const erf = (eDiff + eDir + eRef) * (asw / lw);
    return erf / (hr * fEff);
  }
  /* ---------------- longwave exchange with the sky (as Ladybug Tools' outdoor SolarCal) ---------------- */
  const SIGMA = 5.6697e-8;
  // sky temperature from the file's horizontal infrared radiation; where that is missing, from dew point and opaque sky cover (Clark and Allen, as EnergyPlus)
  // Clark and Allen (1978), as EnergyPlus: clear-sky emissivity from the dew point, times a factor for opaque sky cover (tenths)
  // cloud cover for that estimate: opaque sky cover, else total sky cover (thin cloud then counts in full, so the sky can come out
  // slightly warmer), else half cover
  const skyCover = (W, i) => (W.osc && isFinite(W.osc[i]) ? W.osc[i] : W.tsc && isFinite(W.tsc[i]) ? W.tsc[i] : NaN);
  function skyCoverSource(W) { // what the hours without infrared data are estimated from
    let o = 0, t = 0, z = 0; for (let i = 0; i < N; i++) if (!(W.hir[i] > 0 && W.hir[i] < 9999)) { if (W.osc && isFinite(W.osc[i])) o++; else if (W.tsc && isFinite(W.tsc[i])) t++; else z++; }
    return !(o + t + z) ? "" : z >= o && z >= t ? "dew point and an assumed half cloud cover, since the file has no cloud data" : t > o ? "dew point and total cloud cover" : "dew point and opaque cloud cover";
  }
  const skyGuessHours = (W) => { let n = 0; for (let i = 0; i < N; i++) if (!(W.hir[i] > 0 && W.hir[i] < 9999) && !isFinite(skyCover(W, i))) n++; return n; }; // neither infrared nor cloud data
  const skyWarning = (h) => (h ? `Sky infrared radiation and sky cover are missing in ${h === N ? "this weather file" : h.toLocaleString("en-GB") + " hours of this weather file"}. Half cover is assumed there, so the sky temperature is a guess.` : "");
  const clearSkyEmissivity = (tdp) => 0.787 + 0.764 * Math.log((tdp + 273.15) / 273);
  function skyIR(tdb, tdp, osc) {
    const n = isFinite(osc) ? Math.max(0, Math.min(10, osc)) : 5;
    return clearSkyEmissivity(tdp) * (1 + 0.0224 * n - 0.0035 * n * n + 0.00028 * n * n * n) * SIGMA * (tdb + 273.15) ** 4;
  }
  function skyTemperature(hir, tdb, tdp, osc) {
    const ir = hir > 0 && hir < 9999 ? hir : skyIR(tdb, tdp, osc);
    return (ir / (0.95 * SIGMA)) ** 0.25 - 273.15;
  }
  // change of MRT from the upper half of the view being sky rather than surfaces at air temperature
  const longwaveDeltaMrt = (tSky, tSurf, fsvv) => 0.5 * (fsvv == null ? 1 : fsvv) * (tSky - tSurf);

  /* ---------------- UTCI (Broede et al. 2012 polynomial, as pythermalcomfort) ---------------- */
  function utciPoly(tdb, v, delta_t_tr, pa) { return (tdb + 0.607562052 + (-0.0227712343) * tdb + (8.06470249e-4) * tdb * tdb + (-1.54271372e-4) * tdb * tdb * tdb + (-3.24651735e-6) * tdb * tdb * tdb * tdb + (7.32602852e-8) * tdb * tdb * tdb * tdb * tdb + (1.35959073e-9) * tdb * tdb * tdb * tdb * tdb * tdb + (-2.25836520) * v + 0.0880326035 * tdb * v + 0.00216844454 * tdb * tdb * v + (-1.53347087e-5) * tdb * tdb * tdb * v + (-5.72983704e-7) * tdb * tdb * tdb * tdb * v + (-2.55090145e-9) * tdb * tdb * tdb * tdb * tdb * v + (-0.751269505) * v * v + (-0.00408350271) * tdb * v * v + (-5.21670675e-5) * tdb * tdb * v * v + (1.94544667e-6) * tdb * tdb * tdb * v * v + (1.14099531e-8) * tdb * tdb * tdb * tdb * v * v + 0.158137256 * v * v * v + (-6.57263143e-5) * tdb * v * v * v + (2.22697524e-7) * tdb * tdb * v * v * v + (-4.16117031e-8) * tdb * tdb * tdb * v * v * v + (-0.0127762753) * v * v * v * v + (9.66891875e-6) * tdb * v * v * v * v + (2.52785852e-9) * tdb * tdb * v * v * v * v + (4.56306672e-4) * v * v * v * v * v + (-1.74202546e-7) * tdb * v * v * v * v * v + (-5.91491269e-6) * v * v * v * v * v * v + 0.398374029 * delta_t_tr + (1.83945314e-4) * tdb * delta_t_tr + (-1.73754510e-4) * tdb * tdb * delta_t_tr + (-7.60781159e-7) * tdb * tdb * tdb * delta_t_tr + (3.77830287e-8) * tdb * tdb * tdb * tdb * delta_t_tr + (5.43079673e-10) * tdb * tdb * tdb * tdb * tdb * delta_t_tr + (-0.0200518269) * v * delta_t_tr + (8.92859837e-4) * tdb * v * delta_t_tr + (3.45433048e-6) * tdb * tdb * v * delta_t_tr + (-3.77925774e-7) * tdb * tdb * tdb * v * delta_t_tr + (-1.69699377e-9) * tdb * tdb * tdb * tdb * v * delta_t_tr + (1.69992415e-4) * v * v * delta_t_tr + (-4.99204314e-5) * tdb * v * v * delta_t_tr + (2.47417178e-7) * tdb * tdb * v * v * delta_t_tr + (1.07596466e-8) * tdb * tdb * tdb * v * v * delta_t_tr + (8.49242932e-5) * v * v * v * delta_t_tr + (1.35191328e-6) * tdb * v * v * v * delta_t_tr + (-6.21531254e-9) * tdb * tdb * v * v * v * delta_t_tr + (-4.99410301e-6) * v * v * v * v * delta_t_tr + (-1.89489258e-8) * tdb * v * v * v * v * delta_t_tr + (8.15300114e-8) * v * v * v * v * v * delta_t_tr + (7.55043090e-4) * delta_t_tr * delta_t_tr + (-5.65095215e-5) * tdb * delta_t_tr * delta_t_tr + (-4.52166564e-7) * tdb * tdb * delta_t_tr * delta_t_tr + (2.46688878e-8) * tdb * tdb * tdb * delta_t_tr * delta_t_tr + (2.42674348e-10) * tdb * tdb * tdb * tdb * delta_t_tr * delta_t_tr + (1.54547250e-4) * v * delta_t_tr * delta_t_tr + (5.24110970e-6) * tdb * v * delta_t_tr * delta_t_tr + (-8.75874982e-8) * tdb * tdb * v * delta_t_tr * delta_t_tr + (-1.50743064e-9) * tdb * tdb * tdb * v * delta_t_tr * delta_t_tr + (-1.56236307e-5) * v * v * delta_t_tr * delta_t_tr + (-1.33895614e-7) * tdb * v * v * delta_t_tr * delta_t_tr + (2.49709824e-9) * tdb * tdb * v * v * delta_t_tr * delta_t_tr + (6.51711721e-7) * v * v * v * delta_t_tr * delta_t_tr + (1.94960053e-9) * tdb * v * v * v * delta_t_tr * delta_t_tr + (-1.00361113e-8) * v * v * v * v * delta_t_tr * delta_t_tr + (-1.21206673e-5) * delta_t_tr * delta_t_tr * delta_t_tr + (-2.18203660e-7) * tdb * delta_t_tr * delta_t_tr * delta_t_tr + (7.51269482e-9) * tdb * tdb * delta_t_tr * delta_t_tr * delta_t_tr + (9.79063848e-11) * tdb * tdb * tdb * delta_t_tr * delta_t_tr * delta_t_tr + (1.25006734e-6) * v * delta_t_tr * delta_t_tr * delta_t_tr + (-1.81584736e-9) * tdb * v * delta_t_tr * delta_t_tr * delta_t_tr + (-3.52197671e-10) * tdb * tdb * v * delta_t_tr * delta_t_tr * delta_t_tr + (-3.36514630e-8) * v * v * delta_t_tr * delta_t_tr * delta_t_tr + (1.35908359e-10) * tdb * v * v * delta_t_tr * delta_t_tr * delta_t_tr + (4.17032620e-10) * v * v * v * delta_t_tr * delta_t_tr * delta_t_tr + (-1.30369025e-9) * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (4.13908461e-10) * tdb * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (9.22652254e-12) * tdb * tdb * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (-5.08220384e-9) * v * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (-2.24730961e-11) * tdb * v * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (1.17139133e-10) * v * v * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (6.62154879e-10) * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (4.03863260e-13) * tdb * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (1.95087203e-12) * v * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + (-4.73602469e-12) * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr + 5.12733497 * pa + (-0.312788561) * tdb * pa + (-0.0196701861) * tdb * tdb * pa + (9.99690870e-4) * tdb * tdb * tdb * pa + (9.51738512e-6) * tdb * tdb * tdb * tdb * pa + (-4.66426341e-7) * tdb * tdb * tdb * tdb * tdb * pa + 0.548050612 * v * pa + (-0.00330552823) * tdb * v * pa + (-0.00164119440) * tdb * tdb * v * pa + (-5.16670694e-6) * tdb * tdb * tdb * v * pa + (9.52692432e-7) * tdb * tdb * tdb * tdb * v * pa + (-0.0429223622) * v * v * pa + 0.00500845667 * tdb * v * v * pa + (1.00601257e-6) * tdb * tdb * v * v * pa + (-1.81748644e-6) * tdb * tdb * tdb * v * v * pa + (-1.25813502e-3) * v * v * v * pa + (-1.79330391e-4) * tdb * v * v * v * pa + (2.34994441e-6) * tdb * tdb * v * v * v * pa + (1.29735808e-4) * v * v * v * v * pa + (1.29064870e-6) * tdb * v * v * v * v * pa + (-2.28558686e-6) * v * v * v * v * v * pa + (-0.0369476348) * delta_t_tr * pa + 0.00162325322 * tdb * delta_t_tr * pa + (-3.14279680e-5) * tdb * tdb * delta_t_tr * pa + (2.59835559e-6) * tdb * tdb * tdb * delta_t_tr * pa + (-4.77136523e-8) * tdb * tdb * tdb * tdb * delta_t_tr * pa + (8.64203390e-3) * v * delta_t_tr * pa + (-6.87405181e-4) * tdb * v * delta_t_tr * pa + (-9.13863872e-6) * tdb * tdb * v * delta_t_tr * pa + (5.15916806e-7) * tdb * tdb * tdb * v * delta_t_tr * pa + (-3.59217476e-5) * v * v * delta_t_tr * pa + (3.28696511e-5) * tdb * v * v * delta_t_tr * pa + (-7.10542454e-7) * tdb * tdb * v * v * delta_t_tr * pa + (-1.24382300e-5) * v * v * v * delta_t_tr * pa + (-7.38584400e-9) * tdb * v * v * v * delta_t_tr * pa + (2.20609296e-7) * v * v * v * v * delta_t_tr * pa + (-7.32469180e-4) * delta_t_tr * delta_t_tr * pa + (-1.87381964e-5) * tdb * delta_t_tr * delta_t_tr * pa + (4.80925239e-6) * tdb * tdb * delta_t_tr * delta_t_tr * pa + (-8.75492040e-8) * tdb * tdb * tdb * delta_t_tr * delta_t_tr * pa + (2.77862930e-5) * v * delta_t_tr * delta_t_tr * pa + (-5.06004592e-6) * tdb * v * delta_t_tr * delta_t_tr * pa + (1.14325367e-7) * tdb * tdb * v * delta_t_tr * delta_t_tr * pa + (2.53016723e-6) * v * v * delta_t_tr * delta_t_tr * pa + (-1.72857035e-8) * tdb * v * v * delta_t_tr * delta_t_tr * pa + (-3.95079398e-8) * v * v * v * delta_t_tr * delta_t_tr * pa + (-3.59413173e-7) * delta_t_tr * delta_t_tr * delta_t_tr * pa + (7.04388046e-7) * tdb * delta_t_tr * delta_t_tr * delta_t_tr * pa + (-1.89309167e-8) * tdb * tdb * delta_t_tr * delta_t_tr * delta_t_tr * pa + (-4.79768731e-7) * v * delta_t_tr * delta_t_tr * delta_t_tr * pa + (7.96079978e-9) * tdb * v * delta_t_tr * delta_t_tr * delta_t_tr * pa + (1.62897058e-9) * v * v * delta_t_tr * delta_t_tr * delta_t_tr * pa + (3.94367674e-8) * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * pa + (-1.18566247e-9) * tdb * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * pa + (3.34678041e-10) * v * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * pa + (-1.15606447e-10) * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * pa + (-2.80626406) * pa * pa + 0.548712484 * tdb * pa * pa + (-0.00399428410) * tdb * tdb * pa * pa + (-9.54009191e-4) * tdb * tdb * tdb * pa * pa + (1.93090978e-5) * tdb * tdb * tdb * tdb * pa * pa + (-0.308806365) * v * pa * pa + 0.0116952364 * tdb * v * pa * pa + (4.95271903e-4) * tdb * tdb * v * pa * pa + (-1.90710882e-5) * tdb * tdb * tdb * v * pa * pa + 0.00210787756 * v * v * pa * pa + (-6.98445738e-4) * tdb * v * v * pa * pa + (2.30109073e-5) * tdb * tdb * v * v * pa * pa + (4.17856590e-4) * v * v * v * pa * pa + (-1.27043871e-5) * tdb * v * v * v * pa * pa + (-3.04620472e-6) * v * v * v * v * pa * pa + 0.0514507424 * delta_t_tr * pa * pa + (-0.00432510997) * tdb * delta_t_tr * pa * pa + (8.99281156e-5) * tdb * tdb * delta_t_tr * pa * pa + (-7.14663943e-7) * tdb * tdb * tdb * delta_t_tr * pa * pa + (-2.66016305e-4) * v * delta_t_tr * pa * pa + (2.63789586e-4) * tdb * v * delta_t_tr * pa * pa + (-7.01199003e-6) * tdb * tdb * v * delta_t_tr * pa * pa + (-1.06823306e-4) * v * v * delta_t_tr * pa * pa + (3.61341136e-6) * tdb * v * v * delta_t_tr * pa * pa + (2.29748967e-7) * v * v * v * delta_t_tr * pa * pa + (3.04788893e-4) * delta_t_tr * delta_t_tr * pa * pa + (-6.42070836e-5) * tdb * delta_t_tr * delta_t_tr * pa * pa + (1.16257971e-6) * tdb * tdb * delta_t_tr * delta_t_tr * pa * pa + (7.68023384e-6) * v * delta_t_tr * delta_t_tr * pa * pa + (-5.47446896e-7) * tdb * v * delta_t_tr * delta_t_tr * pa * pa + (-3.59937910e-8) * v * v * delta_t_tr * delta_t_tr * pa * pa + (-4.36497725e-6) * delta_t_tr * delta_t_tr * delta_t_tr * pa * pa + (1.68737969e-7) * tdb * delta_t_tr * delta_t_tr * delta_t_tr * pa * pa + (2.67489271e-8) * v * delta_t_tr * delta_t_tr * delta_t_tr * pa * pa + (3.23926897e-9) * delta_t_tr * delta_t_tr * delta_t_tr * delta_t_tr * pa * pa + (-0.0353874123) * pa * pa * pa + (-0.221201190) * tdb * pa * pa * pa + 0.0155126038 * tdb * tdb * pa * pa * pa + (-2.63917279e-4) * tdb * tdb * tdb * pa * pa * pa + 0.0453433455 * v * pa * pa * pa + (-0.00432943862) * tdb * v * pa * pa * pa + (1.45389826e-4) * tdb * tdb * v * pa * pa * pa + (2.17508610e-4) * v * v * pa * pa * pa + (-6.66724702e-5) * tdb * v * v * pa * pa * pa + (3.33217140e-5) * v * v * v * pa * pa * pa + (-0.00226921615) * delta_t_tr * pa * pa * pa + (3.80261982e-4) * tdb * delta_t_tr * pa * pa * pa + (-5.45314314e-9) * tdb * tdb * delta_t_tr * pa * pa * pa + (-7.96355448e-4) * v * delta_t_tr * pa * pa * pa + (2.53458034e-5) * tdb * v * delta_t_tr * pa * pa * pa + (-6.31223658e-6) * v * v * delta_t_tr * pa * pa * pa + (3.02122035e-4) * delta_t_tr * delta_t_tr * pa * pa * pa + (-4.77403547e-6) * tdb * delta_t_tr * delta_t_tr * pa * pa * pa + (1.73825715e-6) * v * delta_t_tr * delta_t_tr * pa * pa * pa + (-4.09087898e-7) * delta_t_tr * delta_t_tr * delta_t_tr * pa * pa * pa + 0.614155345 * pa * pa * pa * pa + (-0.0616755931) * tdb * pa * pa * pa * pa + 0.00133374846 * tdb * tdb * pa * pa * pa * pa + 0.00355375387 * v * pa * pa * pa * pa + (-5.13027851e-4) * tdb * v * pa * pa * pa * pa + (1.02449757e-4) * v * v * pa * pa * pa * pa + (-0.00148526421) * delta_t_tr * pa * pa * pa * pa + (-4.11469183e-5) * tdb * delta_t_tr * pa * pa * pa * pa + (-6.80434415e-6) * v * delta_t_tr * pa * pa * pa * pa + (-9.77675906e-6) * delta_t_tr * delta_t_tr * pa * pa * pa * pa + 0.0882773108 * pa * pa * pa * pa * pa + (-0.00301859306) * tdb * pa * pa * pa * pa * pa + 0.00104452989 * v * pa * pa * pa * pa * pa + (2.47090539e-4) * delta_t_tr * pa * pa * pa * pa * pa + 0.00148348065 * pa * pa * pa * pa * pa * pa); }

  function utciPvap(tdb) { // hPa
    const g = [-2836.5744, -6028.076559, 19.54263612, -0.02737830188, 0.000016261698, 7.0229056e-10, -1.8680009e-13];
    const tk = tdb + 273.15; let es = 2.7150305 * Math.log(tk);
    for (let c = 0; c < 7; c++) es += g[c] * tk ** (c - 2);
    return Math.exp(es) * 0.01;
  }
  function utci(tdb, tr, v, rh) {
    if (!(tdb >= -50 && tdb <= 50) || !(tr - tdb >= -30 && tr - tdb <= 70)) return NaN;
    const vv = Math.max(0.5, Math.min(17, v));
    const pa = utciPvap(tdb) * rh / 100 / 10;
    return utciPoly(tdb, vv, tr - tdb, pa);
  }
  /* UTCI for every hour, as used by Macro, Micro and Room Clima: inputs outside the polynomial's range (air -50 to 50 °C,
     radiant minus air -30 to 70 K, wind 0.5 to 17 m/s) are held at its edge, so extreme hours keep their stress class
     instead of dropping out of the counts. fl = 1 when air, the radiant difference or a wind above 17 m/s was held
     (wind below 0.5 m/s is the polynomial's own floor and is not flagged). */
  function utciLimited(tdb, tr, v, rh) {
    let fl = 0;
    if (!(v >= 0.5)) v = 0.5; else if (v > 17) { v = 17; fl = 1; }
    let d = tr - tdb; if (d < -30) { d = -30; fl = 1; } else if (d > 70) { d = 70; fl = 1; }
    if (tdb < -50 || tdb > 50) fl = 1;
    const t = Math.max(-50, Math.min(50, tdb));
    return { u: utciPoly(t, v, d, utciPvap(t) * rh / 100 / 10), fl };
  }
  const UTCI_CLASSES = [
    [-Infinity, -40, "extreme cold stress"], [-40, -27, "very strong cold stress"], [-27, -13, "strong cold stress"], [-13, 0, "moderate cold stress"],
    [0, 9, "slight cold stress"], [9, 26, "no thermal stress"], [26, 32, "moderate heat stress"], [32, 38, "strong heat stress"], [38, 46, "very strong heat stress"], [46, Infinity, "extreme heat stress"]];
  // German annex (DIN EN 16798-1/NA, NA.4.1 and figure NA.2): comfort temperature against the HOURLY mean outdoor air temperature, not a running mean
  const naComfort = (te) => (te <= 16 ? 22 : te >= 32 ? 26 : 18 + 0.25 * te);
  /* ---------- future climate: morphing to a global warming level ----------
     Regional monthly change of mean temperature and precipitation from CMIP6 (IPCC AR6 Atlas regional means), at a global warming
     level, measured from the file's own years: change(level, from 1995-2014) minus change(file mid-year, from 1995-2014).
     Temperature is shifted (Belcher et al. 2005), interpolated day by day between mid-month values; relative humidity is held, so
     dew point rises; longwave sky radiation from the file is scaled by the change of Clark-Allen sky radiation, (eps(Td') T'^4) /
     (eps(Td) T^4): the cloud factor cancels, so the file's cloud information is kept and the moister air counts (as EnergyPlus
     and pyepwmorph); precipitation is scaled by its monthly change. Missing values stay missing. */
  function pointInRings(lon, lat, rings) {
    let inside = false;
    for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function regionOf(lat, lon, regions) {
    const hits = regions.filter((r) => pointInRings(lon, lat, r.rings));
    return hits.find((r) => r.type !== "Ocean") || hits[0] || null;
  }
  const MIDDAY = [15.5, 45, 74.5, 105, 135.5, 166, 196.5, 227.5, 258, 288.5, 319, 349.5];
  function dailyFromMonthly(v) { // 365 values, linear between mid-month points, cyclic
    const out = new Float64Array(365);
    for (let d = 0; d < 365; d++) {
      const x = d + 0.5; let k = MIDDAY.findIndex((m) => m > x); if (k < 0) k = 12;
      const a = (k + 11) % 12, b = k % 12, xa = k === 0 ? MIDDAY[11] - 365 : MIDDAY[k - 1], xb = k === 12 ? MIDDAY[0] + 365 : MIDDAY[k];
      out[d] = v[a] + (v[b] - v[a]) * (x - xa) / (xb - xa);
    }
    return out;
  }
  function futureDelta(F, reg, level, midYear) {
    const L = F.gwl[level.toFixed(1)], ys = F.trendYears, y = Math.max(ys[0], Math.min(ys[ys.length - 1], midYear));
    const k = Math.min(ys.length - 2, Math.floor((y - ys[0]) / 5)), f = (y - ys[k]) / 5;
    const dT = [], lo = [], hi = [], dP = [];
    for (let m = 0; m < 12; m++) {
      const tr = F.trend[reg][m], off = tr[k] == null ? 0 : tr[k] + (tr[k + 1] - tr[k]) * f;
      const t = L.dT[reg][m]; if (!t || t[0] == null) return null;
      dT.push(t[0] - off); lo.push(t[1] - off); hi.push(t[2] - off);
      const p = L.dP[reg] && L.dP[reg][m]; dP.push(p && p[0] != null ? p[0] : 0);
    }
    const gk = F.gtrend[k] + (F.gtrend[k + 1] - F.gtrend[k]) * f;
    return { dT, lo, hi, dP, fileWarming: gk, level };
  }
  function morphWeather(W, delta) {
    const dd = dailyFromMonthly(delta.dT), n = N, dbt = new Float64Array(n), dpt = new Float64Array(n), hir = new Float64Array(n), prec = new Float64Array(n), dh = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const d = Math.floor(i / 24), m = T.month[i] - 1, t = W.dbt[i], t2 = t + dd[d]; dh[i] = dd[d];
      dbt[i] = t2;
      const r = Math.max(1, Math.min(100, W.rh[i])) / 100; dpt[i] = Math.min(t2, dewFromPw(r * pws(t2)));
      const td = W.dpt && W.dpt[i] < 99 ? Math.min(t, W.dpt[i]) : Math.min(t, dewFromPw(r * pws(t))); // dew point before: as recorded (else from the humidity)
      hir[i] = W.hir[i] > 0 && W.hir[i] < 9999 ? W.hir[i] * (clearSkyEmissivity(dpt[i]) / clearSkyEmissivity(td)) * Math.pow((t2 + 273.15) / (t + 273.15), 4) : W.hir[i];
      prec[i] = W.prec[i] > 0 ? Math.max(0, W.prec[i] * (1 + delta.dP[m] / 100)) : W.prec[i];
    }
    return { dbt, dpt, hir, prec, dh };
  }
  // the heat island leaves the sky radiation as recorded; hours the file lacks are estimated (Clark-Allen) from the air before
  // the heat island is added, as Micro Clima and Room Clima do, so the warmer urban air does not raise the sky radiation
  const skyIRFilled = (W) => Float64Array.from(W.hir, (x, i) => (x > 0 && x < 9999 ? x : skyIR(W.dbt[i], W.dpt[i], skyCover(W, i))));
  /* ---------- urban heat island (same model and code path as Micro Clima) ----------
     Theeuwes et al. 2017: UHImax = (2 - SVF - Fveg) * (S * DTR^3 / U)^(1/4); S = daily mean global radiation / (rho cp) [K m/s],
     DTR = station daily temperature range [K], U = daily mean 10 m wind [m/s] (at least 0.5). S over 01:00 to 00:00; DTR and U over
     08:00 to 07:00 the next day (Table 2). Daily profile: Koopmans et al. 2020 (supplement, tables S.3 and S.4), made for this equation:
     lowest (about zero) 4 h after sunrise, highest 4 h after sunset. Their hourly factors for seven day lengths fall on one curve when
     time is counted as the share of the rise (as long as the day) and of the decay (as long as the night); UHI_RISE and UHI_DECAY hold
     that curve in tenths (validation/urban-heat-island/profile.py). A day's maximum applies from its own minimum to the next day's,
     so the change of day falls where the heat island is near zero.
     Vapour pressure is held, so dew point and humidity ratio stay as recorded and relative humidity is recomputed. Calibrated on
     14 cities in north-western Europe, for SVF 0.2 to 0.9 and Fveg up to 0.4. Global radiation is rebuilt from DNI and DHI, as Micro Clima does. */
  const UHI_RISE = [-0.02, 0, 0.04, 0.07, 0.14, 0.26, 0.44, 0.69, 0.9, 0.97, 1], UHI_DECAY = [1, 0.91, 0.78, 0.68, 0.59, 0.5, 0.32, 0.1, 0.04, -0.01, -0.02];
  // sunrise and sunset of a day, in hours of the year on the scale of the hourly sun altitudes; day length held to 4 to 20 h (polar day and night)
  function sunTimes(alt, d) {
    const at = (i) => alt[((i % N) + N) % N]; let k = d * 24;
    for (let h = 1; h < 24; h++) if (alt[d * 24 + h] > alt[k]) k = d * 24 + h;
    const cross = (dir) => { for (let h = 0; h < 13; h++) { const a = at(k + dir * h), b = at(k + dir * (h + 1)); if (a > 0 && b <= 0) return h + a / (a - b); } return at(k) > 0 ? 12 : 0; };
    const r = cross(-1), q = cross(1), mid = k + (q - r) / 2, half = Math.max(2, Math.min(10, (r + q) / 2)); return { rise: mid - half, set: mid + half };
  }
  function urbanHeatIsland(W, S, svf, fveg) {
    const n = N, uhi = new Float32Array(n), dbt = new Float64Array(n), rh = new Float64Array(n), ghi = new Float64Array(n);
    for (let i = 0; i < n; i++) { const el = S.alt[i]; ghi[i] = Math.max(0, W.dhi[i]) + (el > 0 ? Math.max(0, W.dni[i]) * Math.sin(el * D2R) : 0); }
    const fac = Math.max(0, 2 - svf - fveg), uday = new Float64Array(365);
    for (let d = 0; d < 365; d++) {
      let sg = 0, u = 0, tmax = -99, tmin = 99;
      for (let h = 0; h < 24; h++) sg += ghi[d * 24 + h];
      for (let k = 0; k < 24; k++) { const i = (d * 24 + 8 + k) % n; tmax = Math.max(tmax, W.dbt[i]); tmin = Math.min(tmin, W.dbt[i]); u += Math.max(0, W.ws[i]); }
      const Sk = (sg / 24) / (1.2 * 1005), U = Math.max(0.5, u / 24), dtr = Math.max(0, tmax - tmin);
      uday[d] = fac * Math.pow(Sk * dtr * dtr * dtr / U, 0.25);
    }
    const curve = (c, x) => { const k = Math.max(0, Math.min(9, Math.floor(x * 10))), f = x * 10 - k; return c[k] + (c[k + 1] - c[k]) * f; };
    const sun = Array.from({ length: 365 }, (_, d) => sunTimes(S.alt, d));
    for (let d = 0; d < 365; d++) {
      const lo = sun[d].rise + 4, hi = sun[d].set + 4, nx = d < 364 ? sun[d + 1].rise + 4 : sun[0].rise + 4 + n;
      for (let i = Math.ceil(lo); i < nx; i++) uhi[i % n] = uday[d] * (i <= hi ? curve(UHI_RISE, (i - lo) / (hi - lo)) : curve(UHI_DECAY, (i - hi) / (nx - hi)));
    }
    let sum = 0, sn = 0, nn = 0, mx = 0;
    for (let i = 0; i < n; i++) {
      if (uhi[i] < 0) uhi[i] = Math.max(uhi[i], Math.min(0, W.dpt[i] - W.dbt[i])); // the small dip after sunrise does not take the air below its dew point
      sum += uhi[i]; if (S.alt[i] <= 0) { sn += uhi[i]; nn++; } if (uhi[i] > mx) mx = uhi[i];
      dbt[i] = W.dbt[i] + uhi[i];
      const e = pws(Math.min(W.dpt[i], W.dbt[i]));
      rh[i] = Math.max(1, Math.min(100, 100 * e / pws(dbt[i])));
    }
    return { uhi, dbt, rh, factor: fac, mean: sum / n, nightMean: nn ? sn / nn : 0, max: mx, dayMax: uday };
  }
  // neighbourhoods of Clima Morph: typical values. The tree canopies (%) lie below the 40 % where trees start to cool the air
  const UHI_PRESETS = { suburban: { svf: 0.8, fveg: 0.35, canopy: 20 }, urban: { svf: 0.6, fveg: 0.2, canopy: 10 }, dense: { svf: 0.4, fveg: 0.1, canopy: 5 } };
  // months from onFrom to onTo (0 to 11), April to October for leaves; shifted by 6 months south of the equator
  function seasonMask(onFrom, onTo, lat) {
    const m = new Uint8Array(12), sh = lat < 0 ? 6 : 0;
    for (let k = 0; k < 12; k++) { const a = (onFrom + sh) % 12, b = (onTo + sh) % 12; m[k] = a <= b ? (k >= a && k <= b ? 1 : 0) : (k >= a || k <= b ? 1 : 0); }
    return m;
  }
  /* Daytime cooling by the trees of the surrounding blocks (after Ziter et al. 2019): none below 40 % canopy cover, rising in a
     straight line to CAP_CANOPY at 80 %; by day and in the leaf-on months only, following the height of the sun over the day.
     canopy in %; o: { from, to: leaf-on months (0 to 11), cap }. Values are zero or negative, in K. */
  const CAP_CANOPY = 1.0;
  function canopyCooling(alt, lat, canopy, o) {
    o = Object.assign({ from: 3, to: 9, cap: CAP_CANOPY }, o);
    const cool = new Float32Array(N); if (!(canopy >= 40)) return { on: false, max: 0, cool };
    const top = new Float32Array(365), leaf = seasonMask(o.from, o.to, lat), amp = o.cap * Math.min(1, (canopy - 40) / 40);
    for (let i = 0; i < N; i++) { const d = Math.floor(i / 24); if (alt[i] > top[d]) top[d] = alt[i]; }
    for (let i = 0; i < N; i++) if (alt[i] > 0 && leaf[T.month[i] - 1]) cool[i] = -amp * Math.sqrt(Math.sin(alt[i] * D2R) / Math.max(0.05, Math.sin(top[Math.floor(i / 24)] * D2R)));
    return { on: true, max: amp, cool };
  }
  /* Changes Clima Morph has already written into a file, read from the note in its COMMENTS lines (morph/epwout.js). Every app
     uses this to avoid applying the same change twice. null for any other file. A marked file whose settings cannot be read
     counts as changed in both ways. */
  function morphedInfo(comments) {
    const t = (comments || []).join(" ");
    if (!/Morphed by Clima Morph/i.test(t)) return null;
    const f = t.match(/Future climate: ([\d.]+) C global warming/i), u = t.match(/Urban heat island after Theeuwes[^:]*: sky view factor ([\d.]+); vegetation fraction ([\d.]+)/i), tc = t.match(/Tree canopy ([\d.]+) %/i);
    const fut = !!f || !u, heat = !!u || !f, what = [];
    if (fut) what.push(f ? `+${+f[1]} °C of global warming` : "a future climate");
    if (heat) what.push(u ? `an urban heat island (sky view factor ${u[1]}, vegetation fraction ${u[2]}${tc ? `, tree canopy ${tc[1]} %` : ""})` : "an urban heat island");
    return { fut, heat, level: f ? +f[1] : null, svf: u ? +u[1] : null, fveg: u ? +u[2] : null, canopy: tc ? +tc[1] : null, short: what.join(" and "),
      note: `Clima Morph has already changed this file: ${what.join(" and ")}. ${fut && heat ? "Both are" : "This is"} in the data and not applied again. For another setting, load the original file.` };
  }
  const isNWEurope = (lat, lon) => lat >= 45 && lat <= 62 && lon >= -11 && lon <= 20;
  /* ---------- from Macro Clima app.js ---------- */
  const FUT_LEVELS = [[1.5, "+1.5 °C", "around 2030"], [2, "+2 °C", "around 2050"], [3, "+3 °C", "around 2080 to 2100"]];
  const futLab = (L) => { const x = FUT_LEVELS.find((f) => f[0] === L); return x ? `${x[1]} global warming, ${x[2]}` : ""; };
  const futRegion = (W, regions) => (regions ? regionOf(W.meta.lat, W.meta.lon, regions) : null);
  const REG_NAMES = { GIC: "Greenland and Iceland", NWN: "North-West North America", NEN: "North-East North America", WNA: "Western North America", CNA: "Central North America", ENA: "Eastern North America", NCA: "Northern Central America", SCA: "Southern Central America", CAR: "Caribbean", NWS: "North-West South America", NSA: "Northern South America", NES: "North-East South America", SAM: "South American Monsoon", SWS: "South-West South America", SES: "South-East South America", SSA: "Southern South America", NEU: "Northern Europe", WCE: "Western and Central Europe", EEU: "Eastern Europe", MED: "Mediterranean", SAH: "Sahara", WAF: "Western Africa", CAF: "Central Africa", NEAF: "North Eastern Africa", SEAF: "South Eastern Africa", WSAF: "West Southern Africa", ESAF: "East Southern Africa", MDG: "Madagascar", RAR: "Russian Arctic", WSB: "Western Siberia", ESB: "Eastern Siberia", RFE: "Russian Far East", WCA: "West Central Asia", ECA: "East Central Asia", TIB: "Tibetan Plateau", EAS: "East Asia", ARP: "Arabian Peninsula", SAS: "South Asia", SEA: "South-East Asia", NAU: "Northern Australia", CAU: "Central Australia", EAU: "Eastern Australia", SAU: "Southern Australia", NZ: "New Zealand", EAN: "East Antarctica", WAN: "West Antarctica" };
  const regName = (r) => (r ? REG_NAMES[r.id] || r.name.replace(/[.-]/g, " ") : "");
  // the file's years, from its name and comment lines (as futMid in Macro Clima, which reads the same two sources)
  function fileYears(name, comments) {
    const t = (name || "") + " " + (comments || []).join(" ");
    const per = (t.match(/Period of Record\s*=?\s*(\d{4})\s*-\s*(\d{4})/i) || t.match(/TMYx\.?(\d{4})-(\d{4})/i));
    if (per) return { year: (+per[1] + +per[2]) / 2, from: +per[1], to: +per[2], known: true };
    return { year: 2010, known: false };
  }
  const AIRPORT = /(\bAP\b|\.AP\.|Intl|Airport|Airfield|AFB|Aero|Flughafen|Aeroporto|Aeropuerto|Aéroport|RAF)/i;
  /* prepWeather as in Macro Clima: morph to the warming level first, then the heat island on top.
     W0 in Macro Clima's fields: dbt, dpt, rh, hir, prec, dni, dhi, ws, meta { lat, lon, tz }.
     opt: { level: 0 | 1.5 | 2 | 3, uhi: null | { svf, fveg, canopy }, year: mid-year of the file, future, regions } */
  function prepWeather(W0, opt) {
    let W = W0, fut = null;
    if (opt.level) { const reg = futRegion(W0, opt.regions), d = reg ? futureDelta(opt.future, reg.id, opt.level, opt.year) : null; if (d) { const m = morphWeather(W0, d); W = Object.assign({}, W0, { dbt: m.dbt, dpt: m.dpt, hir: m.hir, prec: m.prec }); fut = Object.assign(d, { region: reg, dh: m.dh }); } }
    if (!opt.uhi) return { W, uhi: null, fut };
    const S0 = solarArrays(W.meta.lat, W.meta.lon, W.meta.tz), u = urbanHeatIsland(W, S0, opt.uhi.svf, opt.uhi.fveg);
    // trees of the surrounding blocks (Clima Morph): cooler air by day, vapour pressure held as for the heat island
    const k = canopyCooling(S0.alt, W.meta.lat, opt.uhi.svf + opt.uhi.fveg < 2 ? opt.uhi.canopy || 0 : 0);
    if (k.on) for (let i = 0; i < N; i++) { u.dbt[i] += k.cool[i]; u.rh[i] = Math.max(1, Math.min(100, 100 * pws(Math.min(W.dpt[i], W.dbt[i])) / pws(u.dbt[i]))); }
    return { W: Object.assign({}, W, { dbt: u.dbt, rh: u.rh, hir: skyIRFilled(W) }, k.on ? { dpt: Float64Array.from(W.dpt, (t, i) => Math.min(t, u.dbt[i])) } : null), uhi: u, canopy: k.on ? k : null, fut };
  }
  const api = { FINGERPRINT: "2c1799e401b7", hourlyYear, perHourNote, prepWeather, futureDelta, morphWeather, urbanHeatIsland, seasonMask, canopyCooling, CAP_CANOPY, skyCover, skyCoverSource, skyGuessHours, skyWarning, naComfort, morphedInfo, regionOf, futRegion, regName, fileYears, isNWEurope, AIRPORT, FUT_LEVELS, futLab, UHI_PRESETS, REG_NAMES, pws, dewFromPw, dewFromRh, humRatio, pwFromW, enthalpy, wetBulb, solarArrays, sunPosition, T, poa, dniExtra, airmassKY, perezSkyClearness, fpStanding, solarCalDeltaMrt, FP_STANDING, ALT_RANGE, AZ_RANGE, SIGMA, skyTemperature, skyIR, clearSkyEmissivity, skyIRFilled, longwaveDeltaMrt, utci, utciLimited, utciPoly, utciPvap, UTCI_CLASSES };
  root.ClimaMods = api; // also global in Node, so code that embeds this core (Micro Clima's engine) finds it there too
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

const CM = window.ClimaMods;
/* Climate-based daylight for a box room, in the browser.
   Daylight coefficients from a radiosity solution of the six room surfaces: sky and ground split into
   Reinhart patches (MF:2, 577 + ground, as Radiance), first arrival by stratified cosine-weighted rays from
   each sensor and surface patch, interreflection solved once per room (diffuse surfaces).
   Sky per hour: Perez all-weather model with Perez 1990 luminous efficacy, replicated from Radiance gendaymtx.
   Direct sun: exact ray test from each sensor through the glazing; its interreflected part enters through the
   sky patches nearest the sun, as gendaymtx does. Glazing: Radiance glass model (n = 1.52). */
(function (root) {
  "use strict";
  const PI = Math.PI, D2R = PI / 180;

  // ------------------------------------------------------------------ sky patches (Radiance rh_init)
  function skyPatches(mf) {
    const tnaz = [30, 30, 24, 24, 18, 12, 6], NROW = 7, nrow = NROW * mf, alpha = (PI / 2) / (nrow + 0.5);
    const alt = [-PI / 2], azi = [0], dom = [2 * PI], rowStart = [], rowN = [];
    for (let i = 0; i < nrow; i++) {
      const ralt = alpha * (i + 0.5), n = tnaz[Math.floor(i / mf)] * mf, d = 2 * PI * (Math.sin(alpha * (i + 1)) - Math.sin(alpha * i)) / n;
      rowStart.push(alt.length); rowN.push(n);
      for (let j = 0; j < n; j++) { alt.push(ralt); azi.push(2 * PI * j / n); dom.push(d); }
    }
    alt.push(PI / 2); azi.push(0); dom.push(2 * PI * (1 - Math.cos(alpha * 0.5)));
    const n = alt.length, vx = new Float64Array(n), vy = new Float64Array(n), vz = new Float64Array(n);
    for (let p = 0; p < n; p++) { const c = Math.cos(alt[p]); vx[p] = c * Math.sin(azi[p]); vy[p] = c * Math.cos(azi[p]); vz[p] = Math.sin(alt[p]); }
    return { mf, alpha, nrow, rowStart, rowN, alt, azi, dom, n, vx, vy, vz };
  }
  function patchOf(S, x, y, z) { // world direction: x east, y north, z up
    if (z <= 0) return 0;
    const a = Math.asin(Math.min(1, z)), r = Math.floor(a / S.alpha);
    if (r >= S.nrow) return S.n - 1;
    const n = S.rowN[r]; let A = Math.atan2(x, y); if (A < 0) A += 2 * PI;
    return S.rowStart[r] + (Math.round(A / (2 * PI) * n) % n);
  }

  // ------------------------------------------------------------------ glazing (Radiance glass.c)
  function tnOf(T) { return (Math.sqrt(0.8402528435 + 0.0072522239 * T * T) - 0.9166530661) / 0.0036261119 / T; }
  function glassT(tau) {
    const n = 1.52, tn = tnOf(tau);
    return (c) => {
      if (c <= 1e-6) return 0;
      const cos2 = Math.sqrt((1 - 1 / (n * n)) + c * c / (n * n)), d = Math.pow(tn, 1 / cos2);
      let re = (c - n * cos2) / (c + n * cos2); re *= re;
      let rm = (1 / c - n / cos2) / (1 / c + n / cos2); rm *= rm;
      return 0.5 * (1 - re) * (1 - re) * d / (1 - re * re * d * d) + 0.5 * (1 - rm) * (1 - rm) * d / (1 - rm * rm * d * d);
    };
  }

  // ------------------------------------------------------------------ room, wall depth, reveals, outdoor shading
  /* Local frame: x along facade A, y into the room, z up. Facade A: inner face y = 0, outward -y. Facade B: inner face
     x = 0, outward -x. The room box [0,W]x[0,D]x[0,H] is the clear interior. Walls with windows are c.wall.t deep
     (default 0); the glass sits c.wall.glass from the outer face. Openings get four reveal faces inside the glass
     (room surfaces, wall reflectance) and four outside it (exterior reflectance). Outdoor shading per window:
     w.overhang {depth, ext} at the head of the opening, w.fins {depth} at its jambs, both on the outer face.
     The outer facade is a large plane (100 m beyond the room) whose luminance is that of an unobstructed facade.
     Everything is a list of one-sided rectangles; glass is two-sided and transmits. */
  const add = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  const neg = (a) => [-a[0], -a[1], -a[2]];
  function geometry(c) {
    const W = c.W, D = c.D, H = c.H, rf = c.refl, t = c.wall ? c.wall.t : 0, gp = c.wall ? Math.min(c.wall.glass, t) : 0, di = t - gp;
    const rhoExt = rf.ext != null ? rf.ext : 0.3, rhoIn = rf.revealIn != null ? rf.revealIn : rf.wall, BIG = 100;
    const R = [];
    const rect = (o, u, Lu, v, Lv, n, kind, rho, twin) => { if (Lu > 1e-9 && Lv > 1e-9) R.push({ o, u, v, Lu, Lv, n, kind, rho, twin: !!twin }); };
    // a rectangle in wall coordinates with an optional hole, split into up to four pieces
    const split = (P, ea, ez, a0, a1, z0, z1, hole, n, kind, rho) => {
      const pcs = !hole ? [[a0, a1, z0, z1]] : [[a0, hole.x0, z0, z1], [hole.x1, a1, z0, z1], [hole.x0, hole.x1, z0, hole.z0], [hole.x0, hole.x1, hole.z1, z1]];
      for (const [b0, b1, c0, c1] of pcs) rect(P(b0, c0, 0), ea, b1 - b0, ez, c1 - c0, n, kind, rho);
    };
    const walls = {
      A: { L: W, ea: [1, 0, 0], ez: [0, 0, 1], en: [0, -1, 0], o: [0, 0, 0] },
      B: { L: D, ea: [0, 1, 0], ez: [0, 0, 1], en: [-1, 0, 0], o: [0, 0, 0] } };
    const ext = new Set(c.windows.map((w) => w.wall).concat(c.facades || []));
    // room surfaces
    rect([0, 0, 0], [1, 0, 0], W, [0, 1, 0], D, [0, 0, 1], "room", rf.floor);
    rect([0, 0, H], [1, 0, 0], W, [0, 1, 0], D, [0, 0, -1], "room", rf.ceiling);
    rect([0, D, 0], [1, 0, 0], W, [0, 0, 1], H, [0, -1, 0], "room", rf.wall);
    rect([W, 0, 0], [0, 1, 0], D, [0, 0, 1], H, [-1, 0, 0], "room", rf.wall);
    for (const k of ["A", "B"]) {
      const g = walls[k], w = c.windows.find((x) => x.wall === k);
      const P = (a, z, d) => add(add(add(g.o, g.ea, a), g.ez, z), g.en, d);
      split(P, g.ea, g.ez, 0, g.L, 0, H, w, neg(g.en), "room", rf.wall);
      if (!ext.has(k)) continue;
      // outer facade (cellular room: open both ways; corner room: stops at the corner)
      const a0 = ext.has(k === "A" ? "B" : "A") ? -t : -BIG;
      const Pf = (a, z) => P(a, z, t);
      split(Pf, g.ea, g.ez, a0, g.L + BIG, -BIG, BIG, w, g.en, "facade", rhoExt);
      if (!w) continue;
      const bw = w.x1 - w.x0, bh = w.z1 - w.z0;
      const reveal = (d0, dd, kind, rho) => {
        rect(P(w.x0, w.z0, d0), g.ea, bw, g.en, dd, g.ez, kind, rho);           // sill
        rect(P(w.x0, w.z1, d0), g.ea, bw, g.en, dd, neg(g.ez), kind, rho);      // head
        rect(P(w.x0, w.z0, d0), g.ez, bh, g.en, dd, g.ea, kind, rho);           // jamb at x0
        rect(P(w.x1, w.z0, d0), g.ez, bh, g.en, dd, neg(g.ea), kind, rho);      // jamb at x1
      };
      reveal(0, di, "revIn", rhoIn);
      R.push({ o: P(w.x0, w.z0, di), u: g.ea, v: g.ez, Lu: bw, Lv: bh, n: g.en, kind: "glass", rho: 0, tf: w.tf != null ? w.tf : 1 });
      reveal(di, gp, "revOut", rhoExt);
      if (w.overhang && w.overhang.depth > 0) {
        const e = w.overhang.ext || 0, o = P(w.x0 - e, w.z1, t);
        rect(o, g.ea, bw + 2 * e, g.en, w.overhang.depth, g.ez, "dev", rhoExt);
        rect(o, g.ea, bw + 2 * e, g.en, w.overhang.depth, neg(g.ez), "dev", rhoExt, true);
      }
      if (w.fins && w.fins.depth > 0) for (const x of [w.x0, w.x1]) {
        const o = P(x, w.z0, t);
        rect(o, g.ez, bh, g.en, w.fins.depth, g.ea, "dev", rhoExt);
        rect(o, g.ez, bh, g.en, w.fins.depth, neg(g.ea), "dev", rhoExt, true);
      }
    }
    return R;
  }
  function makeRoom(c, patchSize) {
    const ps = patchSize || 0.4, G = geometry(c), P = [], FAC = [];
    G.forEach((r, ri) => {
      if (r.kind === "facade") { r.fac = FAC.length; FAC.push(r.n); return; }
      if (r.kind === "glass") return;
      r.nu = Math.max(1, Math.round(r.Lu / ps)); r.nv = Math.max(1, Math.round(r.Lv / ps)); r.base = P.length;
      for (let i = 0; i < r.nu; i++) for (let j = 0; j < r.nv; j++) {
        const a = (i + 0.5) * r.Lu / r.nu, b = (j + 0.5) * r.Lv / r.nv;
        P.push({ f: ri, a, b, area: r.Lu * r.Lv / (r.nu * r.nv), rho: r.rho, kind: r.kind, n: r.n, p: add(add(r.o, r.u, a), r.v, b) });
      }
    });
    // facades share one luminance per facade orientation; merge identical normals (pieces of one facade)
    const key = (n) => n.map((x) => Math.round(x * 1e6)).join(","), uniq = [], idx = {};
    G.forEach((r) => { if (r.kind !== "facade") return; const k = key(r.n); if (!(k in idx)) { idx[k] = uniq.length; uniq.push(r.n); } r.fac = idx[k]; });
    return { W: c.W, D: c.D, H: c.H, G, P, facN: uniq };
  }
  /* Trace a ray. Returns {sky: true, w, d} (escaped; w = product of glass transmittances), {patch, w} or {facade, w}.
     T: glass transmittance as a function of incidence cosine. */
  function trace(R, px, py, pz, dx, dy, dz, T) {
    let w = 1, skip = -1, g0 = -1; // g0: index (in R.G) of the first glass the ray crosses from inside to outside
    for (let guard = 0; guard < 6; guard++) {
      let best = Infinity, bi = -1, ba = 0, bb = 0, bc = 0;
      for (let i = 0; i < R.G.length; i++) {
        if (i === skip) continue;
        const r = R.G[i], n = r.n, den = dx * n[0] + dy * n[1] + dz * n[2];
        if (r.kind === "glass" ? Math.abs(den) < 1e-12 : den > -1e-12) continue;
        const s = ((r.o[0] - px) * n[0] + (r.o[1] - py) * n[1] + (r.o[2] - pz) * n[2]) / den;
        if (s <= 1e-9 || s >= best) continue;
        const hx = px + s * dx - r.o[0], hy = py + s * dy - r.o[1], hz = pz + s * dz - r.o[2];
        const a = hx * r.u[0] + hy * r.u[1] + hz * r.u[2]; if (a < 0 || a > r.Lu) continue;
        const b = hx * r.v[0] + hy * r.v[1] + hz * r.v[2]; if (b < 0 || b > r.Lv) continue;
        best = s; bi = i; ba = a; bb = b; bc = Math.abs(den);
      }
      if (bi < 0) return { sky: true, w, g0 };
      const r = R.G[bi];
      if (r.kind === "glass") { if (g0 < 0 && dx * r.n[0] + dy * r.n[1] + dz * r.n[2] > 0) g0 = bi;
        w *= T(bc) * r.tf; if (!(w > 0)) return { patch: -1, w: 0, g0 }; px += best * dx; py += best * dy; pz += best * dz; skip = bi; continue; }
      if (r.kind === "facade") return { facade: r.fac, w, g0 };
      const i = Math.min(r.nu - 1, Math.max(0, Math.floor(ba / r.Lu * r.nu))), j = Math.min(r.nv - 1, Math.max(0, Math.floor(bb / r.Lv * r.nv)));
      return { patch: r.base + i * r.nv + j, w, g0 };
    }
    return { patch: -1, w: 0 };
  }
  function frame(n) { // orthonormal tangents
    const a = Math.abs(n[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], l = Math.hypot(...t);
    const u = t.map((x) => x / l), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    return [u, v];
  }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  /* Daylight coefficients for a room. c: {W, D, H, az, tau, windows, refl, sensors:[[x,y,z]]}
     Returns DCs (sensors x patches: direct sky through glass plus interreflected), DCi (interreflected only). */
  function coefficients(c, opt) {
    opt = opt || {};
    const S = opt.sky || skyPatches(2), R = makeRoom(c, opt.patchSize), T = glassT(c.tau);
    const nP = R.P.length, nS = c.sensors.length, NP = S.n, nF = R.facN.length;
    const rot = (c.az - 180) * D2R, cr = Math.cos(rot), sr = Math.sin(rot); // local -> world: rotate clockwise by az-180
    const toWorld = (x, y, z) => [x * cr + y * sr, -x * sr + y * cr, z];
    // luminance of an unobstructed facade per unit sky patch luminance (exterior reflectance / pi x irradiance coefficient)
    const rhoExt = c.refl.ext != null ? c.refl.ext : 0.3;
    const facL = R.facN.map((n) => { const [X, Y, Z] = toWorld(n[0], n[1], n[2]), v = new Float64Array(NP);
      v[0] = rhoExt / PI * PI * (1 - Z) / 2; // ground, view factor (1 - cos tilt) / 2
      for (let q = 1; q < NP; q++) { const cs = X * S.vx[q] + Y * S.vy[q] + Z * S.vz[q]; if (cs > 0) v[q] = rhoExt / PI * S.dom[q] * cs; }
      return v; });
    const nsS = opt.raysSensor || 64, nsP = opt.raysPatch || 32; // strata per side
    const Fs = new Float64Array(nS * nP), DCd = new Float64Array(nS * NP), Gs = new Float64Array(nS * nF);
    const Fp = new Float64Array(nP * nP), Ep = new Float64Array(nP * NP), Gp = new Float64Array(nP * nF);
    // v16 blinds as diffusing layers: each glass also acts as a uniform diffuse source; Ws, Wp: light at sensors and patches
    // per unit exitance of each glass (rays leaving the room through it, cosine-weighted, so each counts 1/N)
    const GL = []; R.G.forEach((r, i) => { if (r.kind === "glass") GL.push(i); }); const nG = GL.length, gIdx = {}; GL.forEach((gi, k) => { gIdx[gi] = k; });
    const Ws = new Float64Array(nS * nG), Wp = new Float64Array(nP * nG);
    const shoot = (p, n, ns, seed, onSky, onPatch, onFac, onGlass) => {
      const [u, v] = frame(n), r = rng(seed), N = ns * ns, w = PI / N;
      for (let i = 0; i < ns; i++) for (let j = 0; j < ns; j++) {
        const u1 = (i + r()) / ns, u2 = (j + r()) / ns, st = Math.sqrt(u1), ct = Math.sqrt(1 - u1), ph = 2 * PI * u2;
        const cx = st * Math.cos(ph), cy = st * Math.sin(ph);
        const dx = u[0] * cx + v[0] * cy + n[0] * ct, dy = u[1] * cx + v[1] * cy + n[1] * ct, dz = u[2] * cx + v[2] * cy + n[2] * ct;
        const h = trace(R, p[0], p[1], p[2], dx, dy, dz, T);
        if (onGlass && h.g0 >= 0) onGlass(gIdx[h.g0], 1 / N);
        if (h.sky) { const [X, Y, Z] = toWorld(dx, dy, dz); onSky(patchOf(S, X, Y, Z), w * h.w); }
        else if (h.facade != null) onFac(h.facade, w * h.w);
        else if (h.patch >= 0) onPatch(h.patch, h.w / N);
      }
    };
    c.sensors.forEach((s, k) => shoot(s, [0, 0, 1], nsS, 7919 * (k + 1), (q, x) => { DCd[k * NP + q] += x; }, (j, x) => { Fs[k * nP + j] += x; }, (f, x) => { Gs[k * nF + f] += x; }, (g, x) => { Ws[k * nG + g] += x; }));
    R.P.forEach((P, k) => {
      const e = 1e-6, p = add(P.p, P.n, e);
      shoot(p, P.n, nsP, 104729 * (k + 1), (q, x) => { Ep[k * NP + q] += x; }, (j, x) => { Fp[k * nP + j] += x; }, (f, x) => { Gp[k * nF + f] += x; }, P.kind === "room" ? (g, x) => { Wp[k * nG + g] += x; } : null);
    });
    // light arriving at each glass, facing outward: just inside it (through the glass: on an interior blind) and just outside
    // it (on an exterior blind); 3 x 3 points per glass, sky and ground patches plus the facade, sun added per hour
    const nsW = opt.raysWindow || 24, WP = [], DWin = new Float64Array(nG * NP), DWout = new Float64Array(nG * NP), FWin = new Float64Array(nG * NP), FWout = new Float64Array(nG * NP);
    GL.forEach((gi, g) => {
      const r = R.G[gi]; WP.push([]);
      for (const side of [-1, 1]) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const p = add(add(add(r.o, r.u, (a + 0.5) * r.Lu / 3), r.v, (b + 0.5) * r.Lv / 3), r.n, side * 1e-4), D = side < 0 ? DWin : DWout, Fa = side < 0 ? FWin : FWout;
        WP[g].push({ p, side });
        shoot(p, r.n, nsW, 7907 * (gi + 1) + 31 * (3 * a + b) + (side > 0 ? 17 : 0), (q, x) => { D[g * NP + q] += x / 9; }, () => {}, (f, x) => { for (let q = 0; q < NP; q++) Fa[g * NP + q] += x / 9 * facL[f][q]; });
      }
    });
    for (let k = 0; k < nP; k++) for (let f = 0; f < nF; f++) { const g = Gp[k * nF + f]; if (g) for (let q = 0; q < NP; q++) Ep[k * NP + q] += g * facL[f][q]; }
    // K = Fs (I - diag(rho) F)^-1 : solve A^T K^T = Fs^T with A = I - diag(rho) F
    const A = new Float64Array(nP * nP);
    for (let i = 0; i < nP; i++) { const rho = R.P[i].rho; for (let j = 0; j < nP; j++) A[j * nP + i] = (i === j ? 1 : 0) - rho * Fp[i * nP + j]; } // A^T stored
    const X = new Float64Array(nP * nS); for (let k = 0; k < nS; k++) for (let j = 0; j < nP; j++) X[j * nS + k] = Fs[k * nP + j];
    solve(A, X, nP, nS);
    // DCi = K diag(rho) Ep + facade seen directly
    const DCi = new Float64Array(nS * NP);
    for (let j = 0; j < nP; j++) { const rho = R.P[j].rho; if (!rho) continue;
      for (let k = 0; k < nS; k++) { const g = X[j * nS + k] * rho; if (!g) continue; const o = k * NP, e = j * NP; for (let q = 0; q < NP; q++) DCi[o + q] += g * Ep[e + q]; } }
    for (let k = 0; k < nS; k++) for (let f = 0; f < nF; f++) { const g = Gs[k * nF + f]; if (g) for (let q = 0; q < NP; q++) DCi[k * NP + q] += g * facL[f][q]; }
    const DCs = new Float64Array(nS * NP); for (let i = 0; i < DCs.length; i++) DCs[i] = DCd[i] + DCi[i];
    // a glass as a diffuse source: seen directly from the sensors, plus interreflected through the room surfaces
    const WD = new Float64Array(nS * nG);
    for (let k = 0; k < nS; k++) for (let g = 0; g < nG; g++) { let v = Ws[k * nG + g]; for (let j = 0; j < nP; j++) { const rho = R.P[j].rho; if (rho) v += X[j * nS + k] * rho * Wp[j * nG + g]; } WD[k * nG + g] = v; }
    const glass = GL.map((gi, g) => ({ n: R.G[gi].n, pts: WP[g] }));
    for (let i = 0; i < DWin.length; i++) { DWin[i] += FWin[i]; DWout[i] += FWout[i]; }
    return { S, R, T, nS, NP, nP, DCs, DCi, rot, toWorld, sensors: c.sensors, room: c, nG, WD, glass, DWin, DWout, FWin, FWout };
  }
  function solve(A, B, n, m) { // Gaussian elimination with partial pivoting, A n x n (row-major), B n x m, in place
    for (let c = 0; c < n; c++) {
      let p = c, mx = Math.abs(A[c * n + c]);
      for (let r = c + 1; r < n; r++) { const v = Math.abs(A[r * n + c]); if (v > mx) { mx = v; p = r; } }
      if (p !== c) { for (let k = 0; k < n; k++) { const t = A[c * n + k]; A[c * n + k] = A[p * n + k]; A[p * n + k] = t; } for (let k = 0; k < m; k++) { const t = B[c * m + k]; B[c * m + k] = B[p * m + k]; B[p * m + k] = t; } }
      const d = A[c * n + c];
      for (let r = c + 1; r < n; r++) { const f = A[r * n + c] / d; if (!f) continue; for (let k = c; k < n; k++) A[r * n + k] -= f * A[c * n + k]; for (let k = 0; k < m; k++) B[r * m + k] -= f * B[c * m + k]; }
    }
    for (let c = n - 1; c >= 0; c--) { const d = A[c * n + c]; for (let k = 0; k < m; k++) { let s = B[c * m + k]; for (let j = c + 1; j < n; j++) s -= A[c * n + j] * B[j * m + k]; B[c * m + k] = s / d; } }
  }

  // ------------------------------------------------------------------ sky per hour (Radiance gendaymtx, irradiance input)
  const PEREZ = [[1.3525, -0.2576, -0.2690, -1.4366, -0.7670, 0.0007, 1.2734, -0.1233, 2.8000, 0.6004, 1.2375, 1.0000, 1.8734, 0.6297, 0.9738, 0.2809, 0.0356, -0.1246, -0.5718, 0.9938],
    [-1.2219, -0.7730, 1.4148, 1.1016, -0.2054, 0.0367, -3.9128, 0.9156, 6.9750, 0.1774, 6.4477, -0.1239, -1.5798, -0.5081, -1.7812, 0.1080, 0.2624, 0.0672, -0.2190, -0.4285],
    [-1.1000, -0.2515, 0.8952, 0.0156, 0.2782, -0.1812, -4.5000, 1.1766, 24.7219, -13.0812, -37.7000, 34.8438, -5.0000, 1.5218, 3.9229, -2.6204, -0.0156, 0.1597, 0.4199, -0.5562],
    [-0.5484, -0.6654, -0.2672, 0.7117, 0.7234, -0.6219, -5.6812, 2.6297, 33.3389, -18.3000, -62.2500, 52.0781, -3.5000, 0.0016, 1.1477, 0.1062, 0.4659, -0.3296, -0.0876, -0.0329],
    [-0.6000, -0.3566, -2.5000, 2.3250, 0.2937, 0.0496, -5.6812, 1.8415, 21.0000, -4.7656, -21.5906, 7.2492, -3.5000, -0.1554, 1.4062, 0.3988, 0.0032, 0.0766, -0.0656, -0.1294],
    [-1.0156, -0.3670, 1.0078, 1.4051, 0.2875, -0.5328, -3.8500, 3.3750, 14.0000, -0.9999, -7.1406, 7.5469, -3.4000, -0.1078, -1.0750, 1.5702, -0.0672, 0.4016, 0.3017, -0.4844],
    [-1.0000, 0.0211, 0.5025, -0.5119, -0.3000, 0.1922, 0.7023, -1.6317, 19.0000, -5.0000, 1.2438, -1.9094, -4.0000, 0.0250, 0.3844, 0.2656, 1.0468, -0.3788, -2.4517, 1.4656],
    [-1.0500, 0.0289, 0.4260, 0.3590, -0.3250, 0.1156, 0.7781, 0.0025, 31.0625, -14.5000, -46.1148, 55.3750, -7.2312, 0.4050, 13.3500, 0.6234, 1.5000, -0.6426, 1.8564, 0.5636]];
  const CAT = [1.065, 1.230, 1.500, 1.950, 2.800, 4.500, 6.200, 12.01];
  const KD = [[97.24, -0.46, 12.00, -8.91], [107.22, 1.15, 0.59, -3.95], [104.97, 2.96, -5.53, -8.77], [102.39, 5.59, -13.95, -13.90], [100.71, 5.94, -22.75, -23.74], [106.42, 3.83, -36.15, -28.83], [141.88, 1.90, -53.24, -14.03], [152.23, 0.35, -45.27, -7.98]];
  const KB = [[57.20, -4.55, -2.98, 117.12], [98.99, -3.46, -1.21, 12.38], [109.83, -4.90, -1.71, -8.81], [110.34, -5.84, -1.99, -4.56], [106.36, -3.97, -1.75, -6.16], [107.19, -1.25, -1.51, -26.73], [105.75, 0.77, -1.26, -34.44], [101.18, 1.58, -1.10, -8.29]];
  const MDA = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334], MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  /* Hourly sky for a year. wx: {lat, lon (east +), tz (h), dni[8760], dhi[8760]}. Returns per hour: patch luminance (cd/m2),
     sun direction (world), direct normal illuminance (lux), and the four sun patches with weights for the interreflected path. */
  function skies(wx, S, rotDeg) {
    const rotS = (rotDeg || 0) * D2R; // sky in the frame of a room turned by rotDeg (azimuth of facade A minus 180)
    const apwc = Math.exp(0.07 * 11 - 0.075), CMx = root.ClimaMods || globalThis.ClimaMods, SUN = CMx.solarArrays(wx.lat, wx.lon, wx.tz);
    const out = { L: new Float32Array(8760 * S.n), sun: new Float32Array(8760 * 3), Edn: new Float32Array(8760), Edh: new Float32Array(8760), sunP: new Int32Array(8760 * 4), sunW: new Float32Array(8760 * 4) };
    let i = 0;
    for (let mo = 0; mo < 12; mo++) for (let da = 1; da <= MDAYS[mo]; da++) for (let h = 1; h <= 24; h++, i++) {
      const jd = MDA[mo] + da, hr = h - 0.5;
      // sun from the shared Clima Toolbox core (as the thermal model and the other apps), azimuth from north, clockwise
      const alt = SUN.alt[i] * D2R, azi = SUN.az[i] * D2R - rotS;
      const sx = Math.cos(alt) * Math.sin(azi), sy = Math.cos(alt) * Math.cos(azi), sz = Math.sin(alt);
      out.sun[3 * i] = sx; out.sun[3 * i + 1] = sy; out.sun[3 * i + 2] = sz;
      const dir = wx.dni[i], dif = wx.dhi[i];
      if (dir + dif <= 1e-4) continue;
      const szn = alt <= 0 ? PI / 2 : alt >= 87 * D2R ? 3 * D2R : PI / 2 - alt;
      const ecc = (() => { const a = (jd - 1) * 2 * PI / 365; return 1.00011 + 0.034221 * Math.cos(a) + 0.00128 * Math.sin(a) + 0.000719 * Math.cos(2 * a) + 0.000077 * Math.sin(2 * a); })();
      const am = 1 / (Math.cos(szn) + 0.15 * Math.pow(93.885 - szn / D2R, -1.253));
      let br = dif * am / (1367 * ecc), z3 = szn * szn * szn, cl = ((dif + dir) / dif + 1.041 * z3) / (1 + 1.041 * z3);
      if (!(dif > 0)) cl = 11.9;
      cl = Math.min(11.9, Math.max(1, cl)); br = Math.min(0.6, Math.max(0.01, br));
      let k = 0; while (k < 7 && !(cl < CAT[k])) k++;
      const dIll = dif * (KD[k][0] + KD[k][1] * apwc + KD[k][2] * Math.cos(szn) + KD[k][3] * Math.log(br));
      const bIll = dir * Math.max(0, KB[k][0] + KB[k][1] * apwc + KB[k][2] * Math.exp(5.73 * szn - 5) + KB[k][3] * br);
      out.Edn[i] = alt > 0 ? bIll : 0; out.Edh[i] = dIll;
      const o = i * S.n;
      out.L[o] = 0.2 * (dIll + (alt > 0 ? bIll * Math.sin(alt) : 0)) / PI; // ground
      // Perez parameters
      let delta = br; if (cl > 1.065 && cl < 2.8 && delta < 0.2) delta = 0.2;
      const x = PEREZ[k], pp = [0, 0, 0, 0, 0];
      if (k !== 0) for (let m = 0; m < 5; m++) pp[m] = x[4 * m] + x[4 * m + 1] * szn + delta * (x[4 * m + 2] + x[4 * m + 3] * szn);
      else { pp[0] = x[0] + x[1] * szn + delta * (x[2] + x[3] * szn); pp[1] = x[4] + x[5] * szn + delta * (x[6] + x[7] * szn); pp[4] = x[16] + x[17] * szn + delta * (x[18] + x[19] * szn);
        pp[2] = Math.exp(Math.pow(delta * (x[8] + x[9] * szn), x[10])) - x[11]; pp[3] = -Math.exp(delta * (x[12] + x[13] * szn)) + x[14] + delta * x[15]; }
      let rel = 0;
      for (let p = 1; p < S.n; p++) {
        const zsa = PI / 2 - S.alt[p], aas = Math.abs(S.azi[p] - azi);
        const g = Math.acos(Math.max(-1, Math.min(1, Math.cos(szn) * Math.cos(zsa) + Math.sin(szn) * Math.sin(zsa) * Math.cos(aas))));
        let l = (1 + pp[0] * Math.exp(pp[1] / Math.cos(zsa))) * (1 + pp[2] * Math.exp(pp[3] * g) + pp[4] * Math.cos(g) * Math.cos(g));
        if (!(l > 0)) l = 0;
        out.L[o + p] = l; rel += l * Math.sin(S.alt[p]) * S.dom[p];
      }
      const norm = rel > 1e-9 ? dIll / rel : 0;
      for (let p = 1; p < S.n; p++) out.L[o + p] *= norm;
      // sun into its four nearest patches (gendaymtx AddDirect), used only for the interreflected path
      if (out.Edn[i] > 1e-4) {
        const best = [-1, -1, -1, -1], bp = [0, 0, 0, 0];
        for (let p = 1; p < S.n; p++) { const dp = S.vx[p] * sx + S.vy[p] * sy + S.vz[p] * sz;
          for (let q = 0; q < 4; q++) if (dp > best[q]) { for (let r = 3; r > q; r--) { best[r] = best[r - 1]; bp[r] = bp[r - 1]; } best[q] = dp; bp[q] = p; break; } }
        let wt = 0; const wa = best.map((d) => 1 / (1.002 - d)); wa.forEach((w) => { wt += w; });
        for (let q = 0; q < 4; q++) { out.sunP[4 * i + q] = bp[q]; out.sunW[4 * i + q] = wa[q] / wt * out.Edn[i] / S.dom[bp[q]]; }
      }
    }
    return out;
  }

  /* Hourly illuminance at the sensors (lux) for a set of hours.
     Returns {E: Float32Array(nS * nH) total, Es: direct sun only}. fGlass (optional per hour) scales all light through
     the glazing, e.g. a blind's visible transmittance in the hours it is down. */
  function illuminance(dc, sk, hours, fGlass) {
    const { nS, NP, DCs, DCi, S } = dc, nH = hours.length, E = new Float32Array(nS * nH), Es = new Float32Array(nS * nH);
    const W = dc.room, rot = dc.rot, cr = Math.cos(rot), sr = Math.sin(rot);
    const R = dc.R;
    for (let t = 0; t < nH; t++) {
      const i = hours[t], o = i * NP, f = fGlass ? fGlass[t] : 1;
      if (!(sk.L[o] > 0) && !(sk.Edn[i] > 0)) continue;
      // world sun -> local: inverse of toWorld
      const X = sk.sun[3 * i], Y = sk.sun[3 * i + 1], Z = sk.sun[3 * i + 2];
      const lx = X * cr - Y * sr, ly = X * sr + Y * cr, lz = Z;
      for (let k = 0; k < nS; k++) {
        let e = 0; const r = k * NP;
        for (let p = 0; p < NP; p++) e += DCs[r + p] * sk.L[o + p];
        for (let q = 0; q < 4; q++) { const w = sk.sunW[4 * i + q]; if (w) e += DCi[r + sk.sunP[4 * i + q]] * w; }
        let es = 0;
        if (sk.Edn[i] > 0 && lz > 0) {
          const s = dc.sensors[k], h = trace(R, s[0], s[1], s[2], lx, ly, lz, dc.T);
          if (h.sky) es = sk.Edn[i] * h.w * lz;
        }
        E[k * nH + t] = (e + es) * f; Es[k * nH + t] = es * f;
      }
    }
    return { E, Es, nH };
  }

  /* Light arriving at each glass of the room per hour (lux on the plane of the glass, facing out): Ein just inside the glass
     (what reaches an interior blind), Eout just outside it (what reaches an exterior blind). Sky and ground from the
     patches, facade light from the facade luminance, sun traced from each of the 3 x 3 points of the glass. */
  function windowLight(dc, sk, hours) {
    const { NP, nG, DWin, DWout, FWin, FWout, glass, R } = dc, nH = hours.length, Ein = new Float32Array(nG * nH), Eout = new Float32Array(nG * nH);
    const rot = dc.rot, cr = Math.cos(rot), sr = Math.sin(rot);
    for (let t = 0; t < nH; t++) {
      const i = hours[t], o = i * NP;
      if (!(sk.L[o] > 0) && !(sk.Edn[i] > 0)) continue;
      const X = sk.sun[3 * i], Y = sk.sun[3 * i + 1], Z = sk.sun[3 * i + 2], lx = X * cr - Y * sr, ly = X * sr + Y * cr, lz = Z;
      for (let g = 0; g < nG; g++) {
        let ei = 0, eo = 0; const r = g * NP;
        for (let p = 0; p < NP; p++) { const L = sk.L[o + p]; ei += DWin[r + p] * L; eo += DWout[r + p] * L; }
        for (let q = 0; q < 4; q++) { const w = sk.sunW[4 * i + q]; if (w) { const pq = sk.sunP[4 * i + q]; ei += FWin[r + pq] * w; eo += FWout[r + pq] * w; } }
        const n = glass[g].n, ci = lx * n[0] + ly * n[1] + lz * n[2];
        if (sk.Edn[i] > 0 && lz > 0 && ci > 0) for (const P of glass[g].pts) {
          const h = trace(R, P.p[0], P.p[1], P.p[2], lx, ly, lz, dc.T);
          if (h.sky) { const e = sk.Edn[i] * h.w * ci / 9; if (P.side < 0) ei += e; else eo += e; }
        }
        Ein[g * nH + t] = ei; Eout[g * nH + t] = eo;
      }
    }
    return { Ein, Eout, nH };
  }
  // hemispherical (diffuse) transmittance of the glass: 2 x integral of T(cos) cos sin over the incidence angle
  function glassDiffuse(tau) { const T = glassT(tau); let s = 0; const n = 900; for (let k = 0; k < n; k++) { const th = (k + 0.5) / n * PI / 2; s += T(Math.cos(th)) * Math.cos(th) * Math.sin(th); } return 2 * s * (PI / 2) / n; }

  // ------------------------------------------------------------------ metrics (IES LM-83, UDI, EN 17037)
  function metrics(il, nS, opt) {
    opt = opt || {};
    const { E, Es, nH } = il, lim = opt.sda || 300, frac = 0.5;
    let sda = 0, ase = 0, udi = 0, udiLow = 0, udiHigh = 0, mean = 0;
    for (let k = 0; k < nS; k++) {
      let n300 = 0, nsun = 0, nu = 0, nl = 0, nh = 0, s = 0;
      for (let t = 0; t < nH; t++) { const e = E[k * nH + t]; s += e; if (e >= lim) n300++; if (Es[k * nH + t] >= 1000) nsun++; if (e < 100) nl++; else if (e > 3000) nh++; else nu++; }
      if (n300 >= frac * nH) sda++; if (nsun > 250) ase++;
      udi += nu / nH; udiLow += nl / nH; udiHigh += nh / nH; mean += s / nH;
    }
    return { sDA: 100 * sda / nS, ASE: 100 * ase / nS, UDI: 100 * udi / nS, UDIlow: 100 * udiLow / nS, UDIhigh: 100 * udiHigh / nS, Emean: mean / nS };
  }
  // EN 17037 climate-based route: share of floor reaching E for at least half of the daylight hours
  function en17037(il, nS) {
    const { E, nH } = il, area = (lux) => { let n = 0; for (let k = 0; k < nS; k++) { let c = 0; for (let t = 0; t < nH; t++) if (E[k * nH + t] >= lux) c++; if (c >= 0.5 * nH) n++; } return 100 * n / nS; };
    const a300 = area(300), a100 = area(100), a500 = area(500), a750 = area(750);
    return { a300, a100, a500, a750, minimum: a300 >= 50 && a100 >= 95, medium: a500 >= 50 && a300 >= 95, high: a750 >= 50 && a500 >= 95 };
  }
  function occupiedHours() { const h = []; for (let i = 0; i < 8760; i++) { const k = i % 24; if (k >= 8 && k < 18) h.push(i); } return h; }

  const api = { skyPatches, patchOf, glassT, tnOf, glassDiffuse, geometry, makeRoom, trace, coefficients, skies, illuminance, windowLight, metrics, en17037, occupiedHours };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Daylight = api;
})(typeof window !== "undefined" ? window : globalThis);


const Daylight = window.Daylight;
/* Shading of a recessed window by its outer reveal, an overhang and side fins, from the same geometry as the
   daylight model (Daylight.geometry). Per hour: sunlit share of the glass for beam and circumsolar light. Constant:
   share of the isotropic sky, of the horizon band and of the ground that the glass still sees, relative to an
   unobstructed vertical window. Reflections from the reveal and shading devices are neglected, as in EnergyPlus
   without its reflection option. */
(function (root) {
  "use strict";
  const DL = typeof module !== "undefined" && module.exports ? require("./daylight.js") : root.Daylight;
  const PI = Math.PI, D2R = PI / 180;
  // win: {w, h, t (wall depth), glass (glass distance from outer face), overhang: {depth, ext}, fins: {depth}}
  function windowShade(win, surfAz, sun, opt) {
    opt = opt || {};
    const x0 = 0.5, z0 = 0.5, W = { x0, x1: x0 + win.w, z0, z1: z0 + win.h, wall: "A", overhang: win.overhang, fins: win.fins };
    const c = { W: win.w + 1, D: 1, H: win.h + 1, windows: [W], wall: { t: win.t || 0, glass: win.glass || 0 }, refl: { floor: 0, wall: 0, ceiling: 0, ext: 0 } };
    const R = { G: DL.geometry(c) }, yg = -((win.t || 0) - (win.glass || 0)) - 1e-6;
    const ng = opt.grid || 12, pts = [];
    for (let i = 0; i < ng; i++) for (let j = 0; j < ng; j++) pts.push([x0 + (i + 0.5) * win.w / ng, yg, z0 + (j + 0.5) * win.h / ng]);
    // A ray that leaves the glass outwards can only meet the outer reveal and the shading devices. Testing those alone, until the first hit, gives the
    // same answer as DL.trace over the whole room, several times faster (2 January 2027; engines/clima-thermal/test checks it against DL.trace).
    const S = R.G.filter((r) => r.kind === "revOut" || r.kind === "dev"), open = (p, d) => {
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
  const api = { windowShade };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Shade = api;
})(typeof window !== "undefined" ? window : globalThis);


const Shade = window.Shade;
/* Geometry-based zone engines for Climate Brief.
   - Solar position and irradiance on any surface from the shared Clima Toolbox core (NOAA sun, Perez 1990).
   - EN ISO 13790:2008 simple hourly method (5R1C), complete: opaque solar gains, sky radiation, F_w.
   - EN ISO 52016-1:2017 hourly method: 5 nodes per opaque element, 2 per window, one air node,
     area-weighted internal radiation, solved implicitly each hour.
   Both engines share one interface so any driver (Standard 140 tests, the app's controls) can use them:
     eng.trial(i, {hVe, thSup, qInt, fShade, phiHC}) -> {thAir, mrt, thOp, ...}   (W, W/K, °C)
     eng.commit(r)
   Option flags let each simplification be switched on or off for testing. */
(function (root) {
  "use strict";
  const D2R = Math.PI / 180, SIGMA = 5.67e-8;

  // ------------------------------------------------------------------ solar position: the shared Clima Toolbox core
  // (NOAA solar calculator, as Macro and Micro Clima; shared/climamods.js), at the middle of each hour, with refraction.
  const CM = () => root.ClimaMods || globalThis.ClimaMods;
  function solarPosition(lat, lon, tz) {
    const S = CM().solarArrays(lat, lon, tz), el = new Float64Array(8760), az = new Float64Array(8760);
    for (let i = 0; i < 8760; i++) { el[i] = S.alt[i]; az[i] = S.az[i]; }
    return { el, az };
  }

  // ------------------------------------------------------------------ irradiance on a surface: Perez 1990 from the shared core
  // (as Macro Clima and pvlib). Global horizontal is rebuilt from direct and diffuse, as the weather data carry no GHI.
  function irradiance(wx, tilt, surfAz) {
    const key = tilt + "|" + surfAz;
    if (wx._irr && wx._irr[key]) return wx._irr[key];
    const res = irradianceRaw(wx, tilt, surfAz);
    try { (wx._irr = wx._irr || {})[key] = res; } catch (e) {}
    return res;
  }
  function irradianceRaw(wx, tilt, surfAz) {
    const n = 8760, alb = wx.albedo == null ? 0.2 : wx.albedo, P = CM().poa, doy = CM().T.doy;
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

  // ------------------------------------------------------------------ windows: optics and overhangs
  // Angle dependence for clear double glazing: ASHRAE Handbook, Fundamentals (2017), chapter 15, glazing 5a (two panes of 3 mm clear glass),
  // SHGC 0.76 / 0.74 / 0.71 / 0.64 / 0.50 / 0.26 at 0 / 40 / 50 / 60 / 70 / 80 degrees, 0.66 hemispherical. One curve for every glazing:
  // EnergyPlus's own curve of each glazing follows the temperatures of EnergyPlus no better (validation/thermal/choices/).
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
    if (!c[key]) { const SH = typeof Shade !== "undefined" ? Shade : require("./shade.js"); c[key] = SH.windowShade(g, e.azimuth, wx, { grid: 12 }); }
    return c[key];
  }
  // results that depend on the weather and a few dimensions only, kept with the weather: most designs of a search share them
  function kept(wx, name, key, make) { let c; try { c = wx[name] || (wx[name] = new Map()); } catch (err) { return make(); } let v = c.get(key); if (!v) { if (c.size >= 160) c.clear(); c.set(key, v = make()); } return v; }
  function windowTransmitted(wx, e, opt) {
    const g = e.geo, o = e.overhang; return kept(wx, "_trans", [e.tilt, e.azimuth, e.g, e.frame || 0, e.area, e.height, opt.fw, g ? [g.w, g.h, g.t, g.glass, g.overhang ? [g.overhang.depth, g.overhang.ext] : 0, g.fins ? g.fins.depth : 0].join() : 0, o ? [o.dep, o.gap].join() : 0].join("|"), () => transmittedRaw(wx, e, opt));
  }
  function transmittedRaw(wx, e, opt) {
    const I = irradiance(wx, e.tilt, e.azimuth), n = 8760, out = new Float32Array(n), dir = new Float32Array(n);
    // recessed glass with reveals and outdoor shading (shade.js, same geometry as the daylight model), else the old overhang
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

  // ------------------------------------------------------------------ constructions
  const rLayers = (layers) => layers.reduce((s, [d, k]) => s + d / k, 0);
  const capLayers = (layers) => layers.reduce((s, [d, , rho, c]) => s + d * rho * c, 0);
  // EN ISO 13786 Annex A thickness method: inner layers up to the first insulating layer, 0.10 m, or half the element.
  function kappa13786(layers) {
    // from the inside: accumulate rho*c*d until an insulating layer (k < 0.1 W/mK, or no mass) or 0.10 m is reached
    let d = 0, k = 0;
    for (let j = layers.length - 1; j >= 0; j--) {
      const [dd, kk, rho, c] = layers[j];
      if (kk < 0.1 || rho * c === 0) break;
      const take = Math.min(dd, 0.10 - d);
      k += take * rho * c; d += take;
      if (d >= 0.10 - 1e-9) break;
    }
    return k;
  }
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

  // ------------------------------------------------------------------ EN ISO 13790 5R1C
  function Iso13790(zone, wx, opt) {
    opt = Object.assign({ opaqueSolar: true, sky: true, fw: 0.9, at: 4.5 }, opt || {});
    const Af = zone.floorArea, At = opt.at * Af, hr = 5 * 0.9;
    let hTrW = 0, hOp = 0, C = 0, C2 = 0;
    const solOpq = new Float64Array(8760), solWin = new Float64Array(8760), skyWin = new Float64Array(8760);
    zone.elements.forEach((e) => {
      if (e.kind === "window") {
        hTrW += e.U * e.area;
        solWin.set(windowTransmitted(wx, e, opt).tr.map((x, i) => x + solWin[i]));
        const Fr = e.tilt < 45 ? 1 : e.tilt > 135 ? 0 : 0.5;
        if (opt.sky) for (let i = 0; i < 8760; i++) skyWin[i] += Fr * 0.04 * e.U * e.area * hr * skyDelta(wx, i);
        return;
      }
      const kap = kappa13786(e.layers);
      C += kap * e.area; C2 += kap * kap * e.area;
      if (e.bc === "adiabatic") return;
      const rsi = e.tilt < 45 ? 0.10 : e.tilt > 135 ? 0.17 : 0.13, Uc = 1 / (rsi + rLayers(e.layers) + 0.04);
      hOp += Uc * e.area;
      if (e.bc !== "outdoor") return;
      const Fr = e.tilt < 45 ? 1 : e.tilt > 135 ? 0 : 0.5;
      const I = opt.opaqueSolar ? irradiance(wx, e.tilt, e.azimuth).tot : null;
      for (let i = 0; i < 8760; i++) {
        if (opt.opaqueSolar) solOpq[i] += e.aSol * 0.04 * Uc * e.area * I[i];
        if (opt.sky) solOpq[i] -= Fr * 0.04 * Uc * e.area * hr * skyDelta(wx, i);
      }
    });
    for (let i = 0; i < 8760; i++) solOpq[i] -= skyWin[i];
    const Am = C2 > 0 ? C * C / C2 : 2.5 * Af, Cm = C;
    const z = { hTrIs: 3.45 * At, hTrMs: 9.1 * Am, hTrW, hOp, hTrEm: 1 / (1 / hOp - 1 / (9.1 * Am)), cm: Cm, fM: Am / At, fSt: 1 - Am / At - hTrW / (9.1 * At) };
    let thM = 20;
    const eng = {
      kind: "iso13790", z, Cm, Am,
      reset(th) { thM = th == null ? 20 : th; },
      trial(i, p) {
        const thE = wx.t[i], phiSol = solOpq[i] + (p.fShade == null ? 1 : p.fShade) * solWin[i];
        const phiIa = 0.5 * p.qInt, base = 0.5 * p.qInt + phiSol, hVe = Math.max(1e-6, p.hVe);
        const h1 = 1 / (1 / hVe + 1 / z.hTrIs), h2 = h1 + z.hTrW, h3 = 1 / (1 / h2 + 1 / z.hTrMs);
        const phiSt = z.fSt * base, phiM = z.fM * base, phiHC = p.phiHC || 0;
        const tot = phiM + z.hTrEm * thE + h3 * (phiSt + z.hTrW * thE + h1 * ((phiIa + phiHC) / hVe + p.thSup)) / h2;
        const cmH = z.cm / 3600;
        const thMt = (thM * (cmH - 0.5 * (h3 + z.hTrEm)) + tot) / (cmH + 0.5 * (h3 + z.hTrEm));
        const thMm = (thMt + thM) / 2;
        const thS = (z.hTrMs * thMm + phiSt + z.hTrW * thE + h1 * (p.thSup + (phiIa + phiHC) / hVe)) / (z.hTrMs + z.hTrW + h1);
        const thAir = (z.hTrIs * thS + hVe * p.thSup + phiIa + phiHC) / (z.hTrIs + hVe);
        return { thAir, thS, mrt: thS, thOp: 0.3 * thAir + 0.7 * thS, thMt };
      },
      commit(r) { thM = r.thMt; },
    };
    return eng;
  }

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
    /* Solution without a full matrix (1 January 2027). Each element is a chain of nodes from outside (0) to its inner surface (m); the chains meet only in two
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
    // left is the one used for diffuse sunlight (shade.js), as EnergyPlus does; opt.skyShade false counts the open sky.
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


  // ------------------------------------------------------------------ the app's box, from the presets
  // Same geometry as the EnergyPlus model: 10 x 10 m, four walls and roof outdoors, adiabatic floor;
  // walls and roof without mass, U·A matched to the preset; mass as a concrete floor plus internal mass sized to the class.
  const MASS = { very_light: [80e3, 2.5], light: [110e3, 2.5], medium: [165e3, 2.5], heavy: [260e3, 3.0], very_heavy: [370e3, 3.5] };
  function zoneFromPresets(b, massKey, eqFactor, eqSide) {
    const AF = 100, S = 10, h = b.storey_h, win = { N: b.wfr / 4 * AF, E: b.wfr / 4 * AF, S: b.wfr / 4 * AF, W: b.wfr / 4 * AF };
    win[eqSide] *= eqFactor;
    const aWin = win.N + win.E + win.S + win.W, aEnv = b.a_v * h * AF, aOpqT = Math.max(0, aEnv - aWin);
    const walls = { N: S * h - win.N, E: S * h - win.E, S: S * h - win.S, W: S * h - win.W };
    const aGeo = walls.N + walls.E + walls.S + walls.W + AF, uEff = b.u_opaque * aOpqT / aGeo;
    const R = Math.max(0.01, 1 / uEff - 0.17);
    const [cm, am] = MASS[massKey], rc = 2240 * 900, t = cm / (am * rc);
    const conc = [[t, 1.95, 2240, 900]];
    const AZ = { N: 0, E: 90, S: 180, W: 270 }, el = [];
    Object.keys(AZ).forEach((k) => el.push({ id: "wall_" + k, kind: "opaque", area: walls[k], tilt: 90, azimuth: AZ[k], layers: [[R * 0.04, 0.04, 0, 0]], aSol: b.a_sol_opaque == null ? 0.6 : b.a_sol_opaque, eps: 0.9, bc: "outdoor" }));
    el.push({ id: "roof", kind: "opaque", area: AF, tilt: 0, azimuth: 0, layers: [[R * 0.04, 0.04, 0, 0]], aSol: b.a_sol_opaque == null ? 0.6 : b.a_sol_opaque, eps: 0.9, bc: "outdoor" });
    el.push({ id: "floor", kind: "opaque", area: AF, tilt: 180, azimuth: 0, layers: conc, aSol: 0, eps: 0.9, bc: "adiabatic", massClass: "D", kappa: t * rc });
    el.push({ id: "mass", kind: "opaque", area: Math.max(0.01, am * AF - AF), tilt: 90, azimuth: 0, layers: conc, aSol: 0, eps: 0.9, bc: "adiabatic", massClass: "D", kappa: t * rc });
    Object.keys(AZ).forEach((k) => { if (win[k] > 0) el.push({ id: "win_" + k, kind: "window", area: win[k], tilt: 90, azimuth: AZ[k], U: b.u_window, g: b.g_value, frame: 1 - b.frame_shade, height: Math.min(h - 0.4, 2) }); });
    return { floorArea: AF, volume: AF * h, elements: el, gains: { radFrac: 0.5 } };
  }

  const api = { kept, localWind, hDoe2, solarPosition, irradiance, iam, overhang, windowTransmitted, kappa13786, massClass, Iso13790, Iso52016, zoneFromPresets };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Geo = api;
})(typeof window !== "undefined" ? window : globalThis);


const Geo = window.Geo;
/* Thermal zone taken out of a building, for the sweep app.
   Builds the element list of engine_geo2.Iso52016 from: use dimensions, scenario, orientation,
   window-to-wall ratio, opaque U, glazing, mass level. Layers run outside -> inside.
   Shared constructions (floor, ceiling, partitions) are cut at their mid-plane, which is adiabatic
   for a room between identical rooms, so each slab or partition is counted once per room. */
(function (root) {
  "use strict";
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
    /* v10 (27 October 2026): heavy recalibrated to about DIN V 18599 "schwer": exposed slab, lightweight partitions;
       very heavy is the former heavy (masonry partitions). In both, 70% of the slab soffit (ceiling, or roof slab on the top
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
  /* v10: a floor on an impact sound layer: only the layers above it (screed) are coupled to the room. EN ISO 52016-1 class IE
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
  /* Glass rectangle as in the daylight model: glass area = wwr x facade x (1 - frame), head 0.2 m below the ceiling,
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

  // areal heat capacity seen from the room, EN ISO 13786 10 cm rule, per m2 of floor (for reporting)
  function capacityPerFloor(zone, kappa13786) {
    return zone.elements.filter((e) => e.kind !== "window").reduce((s, e) => s + kappa13786(e.layers) * e.area, 0) / zone.floorArea;
  }
  // U-value of an opaque element as built (check)
  function uOf(layers, rsi) { return 1 / (rsi + rOf(layers) + RSE); }

  const api = { buildZone, windowRect, windowGeo, capacityPerFloor, uOf, MASS, SCEN, MAT: M };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SweepZone = api;
})(window);


const Zone = window.SweepZone;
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

return { readEpw, simulate, createEngine, room, degreeHours, METHODS };
})();
export const { readEpw, simulate, createEngine, room, degreeHours, METHODS } = lib;
