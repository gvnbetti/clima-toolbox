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

/* Room Clima parameter register (v16). Every value the engine, the page and the method text use is defined here,
   once, with its source. status: "standard" = taken from the text of the standard named; "secondary" = from a
   secondary source, to be replaced by the standard text; "decision" = a modelling choice of this app, dated;
   "assumption" = a typical value without a binding source; "why" says why it stays one. The page lists every entry under Method and limits. */
(function (root) {
  "use strict";
  const DIN = "DIN 4108-2:2013-02";
  const D17 = "Decision of 17 November 2026";
  const REG = {
    // ---------------------------------------------------------------- DIN 4108-2, clause 8.4.2: the summer protection check
    "din.schedule.nonres": { v: [7, 18], unit: "h, Monday to Friday", status: "standard", src: DIN + ", 8.4.2 b", text: "Non-residential use: Monday to Friday, 7:00 to 18:00" },
    "din.schedule.res": { v: [0, 24], unit: "h, every day", status: "standard", src: DIN + ", 8.4.2 b", text: "Residential use: every day, all hours" },
    "din.yearStart": { v: "Monday", status: "standard", src: DIN + ", 8.4.2 d", text: "The year starts on Monday 1 January; no public holidays or school breaks" },
    "din.gain.res": { v: 100, unit: "Wh/(m² d)", status: "standard", src: DIN + ", 8.4.2 e", text: "Internal gains, residential: 100 Wh per m² of floor a day, constant over all hours" },
    "din.gain.nonres": { v: 144, unit: "Wh/(m² d)", status: "standard", src: DIN + ", 8.4.2 e", text: "Internal gains, non-residential: 144 Wh per m² of floor a day, constant over the 11 use hours" },
    "din.gain.convective": { v: 1, unit: "share", status: "standard", src: DIN + ", 8.4.2 e", text: "Internal gains are 100 % convective" },
    "din.tHeat": { v: { res: 20, nonres: 21 }, unit: "°C", status: "standard", src: DIN + ", 8.4.2 f", text: "Heating setpoint without night setback: 20 °C residential, 21 °C non-residential" },
    "din.air.res": { v: 0.5, unit: "1/h", status: "standard", src: DIN + ", 8.4.2 g", text: "Base air change, residential: 0.5 1/h" },
    "din.air.nonres.use": { v: 4, unit: "m³/(h m²) of floor", status: "standard", src: DIN + ", 8.4.2 g, eq. (5)", text: "Base air change, non-residential, in use hours: n = 4 · A_G / V" },
    "din.air.nonres.off": { v: 0.24, unit: "1/h", status: "standard", src: DIN + ", 8.4.2 g, eq. (6)", text: "Base air change, non-residential, outside use hours: 0.24 1/h" },
    "din.day.ach": { v: 3, unit: "1/h", status: "standard", src: DIN + ", 8.4.2 h", text: "Raised day ventilation: up to 3 1/h in presence hours when the room air is above 23 °C and above the outdoor air" },
    "din.day.tAir": { v: 23, unit: "°C", status: "standard", src: DIN + ", 8.4.2 h", text: "Room air temperature above which day ventilation may be raised" },
    "din.presence.res": { v: [6, 23], unit: "h", status: "standard", src: DIN + ", 8.4.2 h and i", text: "Presence hours for ventilation, residential: 6:00 to 23:00" },
    "din.night.raised": { v: 2, unit: "1/h", status: "standard", src: DIN + ", 8.4.2 i", text: "Raised night ventilation: 2 1/h where windows can be opened at night" },
    "din.night.high": { v: 5, unit: "1/h", status: "standard", src: DIN + ", 8.4.2 i", text: "High night ventilation: 5 1/h only with ventilation across storeys (atrium, stair) or a system sized for it" },
    "din.night.rule": { v: "air > heating setpoint and air > outdoor", status: "standard", src: DIN + ", 8.4.2 i, eq. (7)", text: "Night ventilation runs when the room air is above the heating setpoint and above the outdoor air" },
    "din.night.gtot": { v: 0.4, unit: "g_tot", status: "standard", src: DIN + ", 8.4.2 i", text: "Night ventilation counts only with sun protection reaching g_tot = g · F_C of 0.4 or less" },
    "din.blind.irr": { v: { res: [200, 300], nonres: [150, 200] }, unit: "W/m² on the window, [north, other]", status: "standard", src: DIN + ", 8.4.2 j", text: "Blinds by irradiance on the window: 200 (north) and 300 W/m² residential; 150 (north) and 200 W/m² non-residential. North means north, north-east and north-west" },
    "din.blind.weekend": { v: true, status: "standard", src: DIN + ", 8.4.2 j", text: "Blinds operated by hand are not used at weekends in non-residential use" },
    "din.ref": { v: { A: 25, B: 26, C: 27 }, unit: "°C", status: "standard", src: DIN + ", Table 9", text: "Reference operative temperature by summer climate region: A 25 °C, B 26 °C, C 27 °C" },
    "din.limit": { v: { res: 1200, nonres: 500 }, unit: "K·h/a", status: "standard", src: DIN + ", Table 9", text: "Limit of overheating degree-hours: 1,200 K·h/a residential, 500 K·h/a non-residential" },
    "din.weather": { v: { A: "TRY 2011 zone 2", B: "TRY 2011 zone 4", C: "TRY 2011 zone 12" }, status: "standard", src: DIN + ", 8.4.2 c", text: "The proof uses the 2011 test reference year (normal year) of the region. On any other weather file the result is an indication" },
    "din.region": { v: "from figure 1", status: "standard", src: DIN + ", 8.1, figure 1", text: "Summer climate region from the map of figure 1; between two regions the warmer one" },
    "din.fc": { v: { venetian: { sc: 0.30, double: 0.25, triple: 0.25 }, shutter: { sc: 0.35, double: 0.30, triple: 0.30 }, interior: { sc: 0.65, double: 0.70, triple: 0.65 } }, unit: "F_C", status: "standard", src: DIN + ", Table 7, rows 3.2.1, 3.1.1, 2.1", text: "Shading factors F_C: exterior venetian blind at 45° 0.25 (0.30 with solar control glass); roller shutter three quarters closed 0.30 (0.35); interior white blind 0.70 double, 0.65 triple and solar control" },
    "din.fc.scGlass": { v: 0.4, unit: "g", status: "standard", src: DIN + ", Table 7", text: "Solar control glass column of Table 7: g of 0.40 or less" },

    // ---------------------------------------------------------------- design runs (comfort, energy): controls of this app
    "run.gains": { v: "DIN 4108-2", status: "decision", src: "Decision of 11 November 2026", text: "Comfort, the need for cooling and the design cooling load use the gains and schedules of DIN 4108-2, everywhere. So does energy outside Germany" },
    "run.gains.de": { v: { office: 73, school: 120, dwelling: 90 }, unit: "Wh/(m² d)", status: "decision", src: "DIN V 18599-10:2018-09: table 5, single office (people 30, equipment 43) and classroom (100, 20); table 4, multi-family house. Decision of 31 December 2026", text: "Projects in Germany: energy for heating and cooling comes from a run of its own with these gains, spread over the hours and days of DIN 4108-2. The heat of the lights is not added. Holidays are not counted" },
    "run.day.levels": { v: [0, 1, 2], unit: "code", status: "decision", src: "Decision of 17 November 2026", text: "Day window ventilation: 0 none, 1 tilt windows, 2 side-hung windows open. Air flow from the opening by EN 16798-7; in the DIN 4108-2 check any day opening counts as 3 1/h" },
    "run.night.levels": { v: [0, 1, 5], unit: "code", status: "decision", src: "Decision of 17 November 2026", text: "Night ventilation: 0 none, 1 tilt windows secured at night (air flow by EN 16798-7; 2 1/h in the DIN 4108-2 check), 5 air across storeys (atrium, stair) or a fan system, 5 1/h as DIN 4108-2 (off by default)" },
    "vent.method": { v: { cst: 0.0035, cwnd: 0.001, k: 1800 }, unit: "q = k · A · √(C_st · h · ΔT), m³/h", status: "secondary", src: "EN 16798-7:2017, single-sided airing (coefficients as quoted by REHVA and AIVC, 2022); wind term off by decision of 17 November 2026", text: "Window air flow each hour from the effective opening area A, the sash height h and the indoor-outdoor temperature difference; wind is not credited, since site wind is unknown at concept stage. The method is built to underestimate. Openings on two facades are added as two single-sided openings, without cross ventilation" },
    "vent.sash": { v: { w: 0.6, h: 1.5, facade: 2.7 }, unit: "m", status: "decision", src: "Decision of 27 November 2026 (replaces half the window area, decision of 17 November 2026)", text: "Openable sash: 0.6 m wide and 1.5 m tall for a facade 2.7 m wide, its area scaled by the facade width (4.05 m: 1.35 m²), or the window area where the window is smaller. Opening height 1.5 m, or the window height where lower. The same sash for tilt and fully open windows, by day and at night. A larger window no longer means a larger opening" },
    "vent.tilt": { v: { angle: 10, ck: 0.174 }, unit: "°, factor", status: "secondary", src: "EN 16798-7 opening-angle factor C_k(α) = 2.6·10⁻⁷ α³ − 1.19·10⁻⁴ α² + 1.86·10⁻² α (from EN 15242)", text: "Tilt windows at 10°: effective area 17 % of the sash area. Side-hung windows fully open: the whole sash area" },
    "vent.depthMax": { v: 2.5, unit: "× room height", status: "standard", src: "ASR A3.6, Table 3", text: "Workplaces: a room ventilated from one side may be at most 2.5 times its clear height deep" },
    "asr.tilt": { v: 0.35, unit: "m² per person present", status: "standard", src: "ASR A3.6, Table 3 (single-sided, continuous ventilation)", text: "Workplaces: effective opening for continuous ventilation by tilt windows, single-sided" },
    "asr.purge": { v: 1.05, unit: "m² per 10 m² of floor", status: "standard", src: "ASR A3.6, Table 3 (single-sided, purge ventilation)", text: "Workplaces: opening for purge ventilation by fully opened windows, single-sided" },
    "asr.persons": { v: { office: 2, school: 28 }, unit: "persons", status: "decision", src: "Room presets of the spec of 23 October 2026", text: "Persons present for the ASR A3.6 check: two-person office, classroom for 28 pupils. Dwellings: no check" },
    "run.day.tAir": { v: 23, unit: "°C", status: "standard", src: DIN + ", 8.4.2 h", text: "Windows open by day when the room air is above 23 °C" },
    "run.day.margin": { v: 1, unit: "K", status: "decision", src: "Decision of 12 November 2026", text: "and the outdoor air is at least 1 K cooler than the room air" },
    "run.day.tOutMin": { v: 12, unit: "°C", status: "decision", src: "Spec of 23 October 2026", text: "and the outdoor air is at least 12 °C (draught)" },
    "run.night.margin": { v: 2, unit: "K", status: "decision", src: "Spec of 23 October 2026", text: "Windows open at night when the room air is above the heating setpoint and at least 2 K warmer than outside" },
    "run.night.arm": { v: 24, unit: "°C operative", status: "decision", src: "Decision of 12 November 2026", text: "Night ventilation runs only after a warm day: when the operative temperature in the last presence period exceeded 24 °C" },
    "run.vent.floor": { v: 2, unit: "K above the heating setpoint", status: "decision", src: "Decision of 12 November 2026, after tests in three climates", text: "Window air flow is reduced in the hour so that the operative temperature does not fall below the heating setpoint plus 2 K (23 °C non-residential, 22 °C residential); windows never open while heating runs" },
    "run.blinds": { v: "thresholds by orientation (default) or DIN 4108-2 exactly", status: "decision", src: "Decisions of 17 and 27 November 2026; decision of 29 November 2026", text: "Every design run, exterior and interior blinds alike, follows the blind control chosen in the inputs: thresholds by orientation with the room air above 23 °C (default everywhere), or DIN 4108-2 exactly (8.4.2 j: the standard's thresholds alone). The same hours apply to daylight. The DIN 4108-2 check always uses the standard's thresholds" },
    "run.blind.orient": { v: { nonres: [100, 100, 150], res: [100, 150, 200] }, unit: "W/m² on the window: [low-sun facade, diagonals beside it, other facades]", status: "decision", src: "Decision of 29 November 2026, after tests in six climates on eight orientations (validation/blinds/)", text: "Default blind control: blinds down when the room air is above 23 °C and the total sun on the window exceeds the threshold of its facade. Non-residential 100 W/m² facing north, 100 on north-east and north-west, 150 elsewhere; residential 100, 150 and 200. South of the Tropic of Capricorn the same with south in place of north. Between the tropics north and south both take the first value, the four diagonals the second, east and west the third. Below the DIN 4108-2 thresholds (150 and 200 non-residential, 200 and 300 residential), so that north facades are shaded too" },
    "run.wind": { v: "suburbs", unit: "terrain", status: "assumption", why: "The surroundings and the storey are not known at concept stage. A suburb and a room near the ground are the usual case; little wind also means that the facade loses less heat in summer, which is the cautious side", src: "Power law and terrain classes of EnergyPlus (U.S. Department of Energy, 2025); decision of 1 January 2027 after a test against EnergyPlus (validation/thermal/choices/)", text: "Wind on the facade: the wind of the weather station reduced to a suburb and to the height of the room, about half of the recorded wind on a wall, with the coefficients of the DOE-2 correlation for the wind at the surface (3.26 and 3.55; Booten et al., 2012). It sets how fast the outer surfaces lose heat; it is not used for the air through windows" },
    "run.hci": { v: "alamdari", unit: "correlation", status: "decision", src: "Alamdari & Hammond (1983); decision of 2 January 2027 after a test against EnergyPlus in the six calibration climates (validation/thermal/choices/)", text: "Convection inside the room: calculated every hour for each surface from the temperature difference between surface and air, for walls and windows with the height of the room, for floor and ceiling with the size of the floor. EN ISO 52016-1 uses fixed values of 2.5 W/(m²K) on walls and 5.0 or 0.7 on floors and ceilings, which Room used until release 0.31.0" },
    "run.warmup": { v: { min: 6, max: 25, tol: 0.4 }, unit: "days, K", status: "decision", src: "Decision of 29 November 2026; EnergyPlus Building object (U.S. Department of Energy, 2025)", text: "Run-up before the year: 1 January repeated at least 6 and at most 25 times, until the daily maximum and minimum of air and operative temperature change by no more than 0.4 K between repetitions, as EnergyPlus warms up. Before: four weeks of December" },
    "run.blind.heatHold": { v: 23, unit: "°C", status: "decision", src: "Decision of 17 November 2026", text: "Design runs with the default blind control: blinds stay up while the room air is at or below 23 °C, to keep winter sun; above it they follow the thresholds by orientation (run.blind.orient). DIN 4108-2 exactly and the DIN 4108-2 check use the standard's thresholds alone" },
    "dl.blindRef": { v: { mass: "medium", uglass: 0.8, gglass: 0.45, opaque: "u21", dayAch: 1, nightAch: 0 }, unit: "design", status: "decision", src: "Decision of 17 November 2026 (daylight with the blind hours of the thermal runs)", text: "Daylight with blinds: the hours with blinds down come from a heated run of a reference room with the same window size, fixed shading, orientation and blind type (medium mass, triple glazing g 0.45, tilt windows by day). Daylight is computed once per window size and orientation, not per design" },
    "score.shape": { v: "d = 1 / (1 + x)", unit: "score 0 to 1", status: "decision", src: D17 + " (absolute scales, brief section 6)", text: "Scores on fixed scales, never against the run: daylight is the useful daylight share; comfort 1 with no overheating, 0.5 at the limit, 1/3 at twice the limit; energy 1 at or below the target, 0.5 at the limit. Scores never reach 0, so designs that miss a target are still ranked; whether a design meets the targets is decided separately" },
    "score.dl": { v: { nonres: [40, 60, 70], res: [60, 70, 80], overlit: 10 }, unit: "% of floor and hours", status: "decision", src: "Decision of 23 December 2026, from a comparison with EN 17037 in 32,400 rooms (validation/targets): in offices and schools rooms at its minimum, medium and high level have medians of about 44, 60 and 70 %; in dwellings about 80 % at every level and 59 % below the minimum. Until release 0.24.0: 40, 60, 80 % for every use", text: "Daylight answer from the useful daylight share. Offices and schools: below 40 % not enough, from 40 % sufficient, from 60 % good, from 70 % very good. Dwellings, where the useful range is wider: 60, 70 and 80 %. The target is met where daylight is sufficient (EN 17037 rating: from the minimum level, with its levels as words). Other daylight measures use the scale of offices. Flag: over-lit when more than 10 % of floor and hours are above the useful range" },
    "score.energy.de": { v: { office: [12, 27] }, unit: "kWh/m²a delivered: target, limit", status: "decision", src: "Decision of 1 January 2027. In Germany the energy is computed with the lower internal gains of DIN V 18599-10 (run.gains.de), which raises it by about 1 to 2 kWh/m²a in offices in Mannheim. 12 and 27 are about as strict as 10 and 25 were before (validation/targets)", text: "Energy scale of offices in Germany, in place of score.energy. Schools and dwellings keep the common values" },
    "score.energy": { v: { office: [10, 25], school: [10, 25], dwelling: [6, 15] }, unit: "kWh/m²a delivered: target, limit", status: "decision", src: D17 + " (absolute scales). Own proposal for temperate climates, no published source, confirmed 23 December 2026; for comparison, 15 kWh/m²a of heating demand (Passive House) is 5 kWh/m²a at COP 3 (validation/targets). To be set per project", text: "Energy scale per use: score 1 at or below the target, 0.5 at the limit; the energy target is met at or below the limit. Delivered energy of the room: heating and cooling through the heat pump efficiencies, fans and, for offices and schools, lighting. In hot climates cooling alone can exceed the limit: set project values. Editable in the reading panel" },
    "rec.rule": { v: "best as planned: targets first, then score", status: "decision", src: D17 + " (brief section 6, when nothing meets the targets)", text: "Ties: among designs within 0.01 in score and in the same tier, the one with less whole-life carbon (decision of 17 November 2026). Best design as planned at each facade, recommended if it passes every case of rob.slips in every room (decision of 1 January 2027), else the start of the robust choice (rob.*): among the designs that meet every target (the daylight minimum, useful daylight, the comfort limit and, except for the DIN 4108-2 model, at most the allowed share of occupied hours above the band (comfort.maxOut), the energy limit and, in Germany, DIN 4108-2: from the check with the standard's conditions where it has run, else estimated from the design run; the recommended design is always checked, and a failing one is replaced), the one with the highest score. When none meets them all: the closest design, with the smallest largest shortfall; each shortfall is a share of its target, weighted by the priorities. The daylight minimum and DIN 4108-2 are not traded: a design that meets them comes before one that does not" },
    "rec.packages": { v: { minDiff: 2, n: 5, closeWs: 0.1 }, unit: "measures, designs, shortfall", status: "decision", src: D17 + " (score band dropped the same evening)", text: "Other packages at each facade: every design that also meets every target and differs from the recommended one in at least two measures, best score first, with the score gap shown. Near twins are thinned (each shown design differs from the others in two or more measures too); up to five shown. When nothing meets the targets: designs whose largest shortfall is at most 0.1 above the closest design's" },
    "search.prune": { v: 1, unit: "largest shortfall, share of its target", status: "decision", src: D17 + " (run time; a search only around the designs of the result was tested and rejected: it missed the best design in Mannheim and Dubai)", text: "Pareto local search: designs on the front of daylight, overheating and energy are extended by every single change only while their largest shortfall against the targets is at most 100% (overheating up to twice the limit, energy up to twice the limit, hours above the band up to twice the allowed share); when no design comes that close, up to twice the smallest largest shortfall found. Then a local search around the design with the least whole-life carbon among those that meet every target" },
    "rob.tol": { v: 5, unit: "% of the best score", status: "decision", src: "Decision of 23 December 2026", text: "Robust choice: designs of the same target status whose score lies at most this far below the best design as planned are candidates (priority Lowest overall carbon: whose carbon is at most this far above it). Editable under Reading; 0 recommends the best design as planned" },
    "rob.slips": { v: { night: 0, blind: 0, gain: 1.3 }, unit: "night ventilation, blinds, factor on internal heat", status: "decision", src: "Decision of 23 December 2026, docs/methods/room-clima-decisions.md. 30 % is an assumption", text: "The room used differently from the plan, one case at a time: no night ventilation; blinds never lowered; 30 % more internal heat. Everything else as designed" },
    "rob.cap": { v: 60, unit: "designs per facade", status: "decision", src: "Decision of 23 December 2026; validation/robustness", text: "Candidates tested at each facade: grouped by the building-wide measures and by night ventilation, from each group in turn the design with the least overheating as planned" },
    "rob.tie": { v: { abs: 0.1, rel: 0.1 }, unit: "share of the comfort target; share of the worst case", status: "assumption", why: "Differences this small should not overturn the design that is best as planned", src: "0.5 percentage points of the occupied hours at 5 % allowed; 10 % of the worst case", text: "Worst cases closer than the larger of the two count as equal; then the best design as planned is kept if it is among them, else the least whole-life carbon decides" },
    "scen.climate": { v: 2, unit: "°C global warming level", status: "decision", src: "Brief section 6 (scenarios); morph as the Future climate control (IPCC AR6 Atlas, Belcher et al. 2005)", text: "Climate scenario: +2 °C. When the run already uses +2 °C, +3 °C; when it uses +3 °C, no climate scenario. The urban heat island of the run is kept" },
    "scen.poor": { v: { blinds: 0.5, night: 0 }, unit: "share of blind hours, night ventilation", status: "decision", src: "Brief section 6 (scenarios)", text: "Poor operation, only where the robust choice (rob.*) is off or not made: blinds come down only on every other day (half the blind hours) and windows stay shut at night. Day ventilation and everything else as designed" },
    "scen.rule": { v: "recommended and packages", status: "decision", src: D17, text: "The recommended design and the other packages of each facade are rerun in each scenario (daylight unchanged). The page states whether the recommended design still meets the comfort limit and stays the best of the shortlist. For information: the scenarios do not change the recommendation; robustness to use is rob.*" },
    "carbon.years": { v: 50, unit: "years", status: "standard", src: "BNB and DGNB reference study period", text: "Period for replacements and operational carbon" },
    "carbon.start": { v: 2030, unit: "year of completion", status: "decision", src: "Decision of 1 January 2027: three years after the present year, the default of Clima Budget as well. Moved on once a year with room/mkgrid.py", text: "First of the 50 years of operational carbon. Fixed for everyone: means for several start years would give away the yearly values of CRREM, which are not published here. Another year means another factor, which can be typed in the app" },
    "carbon.grid.cc": { v: { AUS: ["Australia", 0.203], AUT: ["Austria", 0.037], BEL: ["Belgium", 0.098], BGR: ["Bulgaria", 0.082], CHE: ["Switzerland", 0.006], CHN: ["China", 0.299], CYP: ["Cyprus", 0.198], CZE: ["Czech Republic", 0.165], DEU: ["Germany", 0.082], DNK: ["Denmark", 0.028], ESP: ["Spain", 0.026], EST: ["Estonia", 0.063], FIN: ["Finland", 0.018], FRA: ["France", 0.024], GBR: ["United Kingdom", 0.012], GRC: ["Greece", 0.093], HKG: ["Hong Kong", 0.015], HRV: ["Croatia", 0.027], HUN: ["Hungary", 0.05], IND: ["India", 0.503], IRL: ["Ireland", 0.093], ITA: ["Italy", 0.07], JPN: ["Japan", 0.235], KOR: ["South Korea", 0.306], LTU: ["Lithuania", 0.051], LUX: ["Luxembourg", 0.003], LVA: ["Latvia", 0.035], MLT: ["Malta", 0.299], MYS: ["Malaysia", 0.524], NLD: ["Netherlands", 0.079], NOR: ["Norway", 0.001], NZL: ["New Zealand", 0.101], PHL: ["Philippines", 0.265], POL: ["Poland", 0.13], PRT: ["Portugal", 0.007], ROU: ["Romania", 0.045], SGP: ["Singapore", 0.308], SVK: ["Slovakia", 0.036], SVN: ["Slovenia", 0.141], SWE: ["Sweden", 0.003] }, unit: "kg CO₂e per kWh of electricity, mean over 2030 to 2079", status: "secondary", src: "Own means of the yearly emission factors by country of CRREM v2.05 (CRREM 2026), used with permission for non-commercial use, with attribution; not official CRREM values. See budget/DATA-NOTICE.md", text: "Carbon of electricity by the country of the weather file: mean of the factors that fall from year to year; the years after 2050 take the value of 2050, as in Clima Budget. The same source as Clima Budget. Can be changed in the app" },
    "carbon.grid": { v: 0.25, unit: "kg CO₂e per kWh of electricity", status: "assumption", why: "CRREM gives no factor for these countries, and divides the United States and Canada into regions that a weather file does not name", src: "An assumed mean over 50 years, between the German mix of 2024 (0.41 kg CO₂e/kWh with upstream emissions, UBA, Icha & Lauf 2026) and a grid without emissions", text: "Carbon of electricity where carbon.grid.cc has no value for the country. Operational carbon: delivered energy (all electric, heat pump) times the factor times 50 years. Can be changed in the app" },
    "carbon.window": { v: { double: 55, triple: 75, coat: 3, life: 40 }, unit: "kg CO₂e per m² of window (A1 to A3), years", status: "assumption", why: "Stays until values from project LCA data replace it", src: "Generic values in the range of ÖKOBAUDAT records for timber-aluminium windows; replace with the Build-up LCA dataset", text: "Window with frame: double or triple glazing; solar control coating added for g 0.3 or less; one replacement within 50 years (BNB service life 40 years)" },
    "wall.levels": { v: { wall: [0.28, 0.21, 0.15], roof: [0.20, 0.17, 0.15] }, unit: "W/m²K", status: "decision", src: "0.28 and roof 0.20: GModG (until July 2026 GEG) Annex 1, reference building; Annex 3, highest mean U of opaque parts in new non-residential buildings, 0.28. 0.15: Passive House Institute, limit for opaque parts in the cool temperate climate. Decision of 22 December 2026", text: "Wall and roof insulation levels searched: the German legal level for new buildings, the Passive House limit and the middle between them. For homes 0.28 is the value of the reference building, not a limit for each wall. Used in every climate" },
    "carbon.wall": { v: { base: 45, perCm: 0.42, cm: { u28: 12, u21: 16, ph15: 23, u24: 14, u15: 24, u10: 36 } }, unit: "kg CO₂e per m² of wall, per cm of insulation", status: "assumption", why: "Stays until values from project LCA data replace it", src: "Generic values: masonry or concrete wall without insulation; mineral wool 35 kg/m³ at about 1.2 kg CO₂e/kg", text: "Opaque wall replaced by window: wall structure plus insulation thickness for the U-value level (12, 16 and 23 cm for 0.28, 0.21 and 0.15 W/m²K: 0.035 W/mK × (1/U − 0.17 m²K/W)); 14, 24 and 36 cm belong to the levels until release 0.22.0" },
    "carbon.blind": { v: { exterior: [40, 25], interior: [6, 15] }, unit: "kg CO₂e per m² of window, service life in years", status: "assumption", why: "The product is not chosen at concept stage, so a generic quantity of material stands for it", src: "Generic values: aluminium venetian blind with motor about 3.5 kg aluminium per m²; textile interior blind; BNB service lives", text: "Blinds with replacements over 50 years" },
    "carbon.fixed": { v: 90, unit: "kg CO₂e per m² of projected element", status: "assumption", why: "The product is not chosen at concept stage, so a generic quantity of material stands for it", src: "Generic value: aluminium sections about 10 kg/m²", text: "Overhangs, fins and frames: depth times length (overhang over the facade width, two fins over the window height)" },
    "carbon.mass": { v: { light: 0, medium: 15, heavy: 45, vheavy: 60 }, unit: "kg CO₂e per m² of floor, against light construction", status: "assumption", why: "Stays until values from project LCA data replace it. The least certain carbon value", src: "Rough generic values: masonry walls; concrete slab exposed instead of a timber slab with a suspended ceiling. The least certain factor", text: "Thermal mass class: extra material against a light construction" },
    "carbon.fan": { v: { unit: 35, area: 12, life: 15 }, unit: "kg CO₂e per fan, m² of floor per fan, years", status: "assumption", why: "The product is not chosen at concept stage", src: "Generic value for a ceiling fan with motor", text: "Ceiling fans with replacements over 50 years" },
    "carbon.night": { v: { window: 15, storey: 5, life: 20 }, unit: "kg CO₂e per facade (tilt restrictor and actuator), per m² floor (vents across storeys), years", status: "assumption", why: "The product is not chosen at concept stage", src: "Generic values", text: "Night ventilation hardware with replacements over 50 years" },
    "blind.ext": { v: { fc: "DIN 4108-2 Table 7", tau: 0.10, direct: 0.01 }, unit: "F_C, light transmittance (total, of which straight through)", status: "decision", src: "F_C: DIN 4108-2 Table 7 row 3.2.1 (0.25; 0.30 with solar control glass). Light: decision of 20 November 2026 (blind as a diffusing layer with a faint direct part; the angle dependence of the slats is not modelled)", text: "Exterior blind (venetian blind at 45°): solar factor, and the daylight it lets through when down: 0.10 in all, 0.01 of it straight through (the sun keeps its direction), the rest scattered evenly. Both editable" },
    "blind.int": { v: { fc: "DIN 4108-2 Table 7", tau: 0.25, direct: 0.03, rho: 0.6 }, unit: "F_C, light transmittance (total, of which straight through), reflectance", status: "decision", src: "F_C: DIN 4108-2 Table 7 row 2.1 (0.70 double, 0.65 triple and solar control glass). Light: decision of 20 November 2026 (white fabric with about 3 % open area)", text: "Interior blind (white fabric): solar factor, and the daylight it lets through when down: 0.25 in all, 0.03 of it straight through the open weave, the rest scattered evenly; reflectance 0.6. Both editable" },
    "dl.udi": { v: { nonres: [300, 3000], res: [100, 2000] }, unit: "lx", status: "decision", src: "Decision of 17 November 2026; 100 to 2,000 lx after Nabil and Mardaljevic 2005", text: "Daylight score: share of the floor and of the hours with useful daylight, 300 to 3,000 lx for offices and schools over their occupied hours, 100 to 2,000 lx for dwellings over daylight hours, with blinds as operated" },
    "dl.light": { v: { lpd: 6, target: { office: 500, school: 300 } }, unit: "W/m², lx", status: "assumption", why: "No luminaire is chosen at concept stage; 6 W/m² is typical of LED lighting", src: "Targets as DIN V 18599-10:2018-09, tables 5, A.1 and A.8 (office 500 lx, classroom 300 lx); LED power density an assumption", text: "Lighting electricity, offices and schools only: continuous dimming against the daylight at each point of the floor, in occupied hours. Not counted for dwellings, as in DIN V 18599" },
    "run.fan.power": { v: 1.5, unit: "W/m² of floor", status: "assumption", why: "No fan is chosen at concept stage; 1.5 W/m² is typical of fans with DC motors", src: "DC ceiling fans at about 0.9 m/s (v12)", text: "Ceiling fan power while running" },
    "run.fan.start": { v: 25, unit: "°C operative", status: "decision", src: "v11", text: "Fans run in occupied hours when the operative temperature of the previous hour was 25 °C or more" },
    "run.fan.credit": { v: 1.8, unit: "K", status: "secondary", src: "EN 16798-1 air speed allowance at 0.9 m/s, as used since v11", text: "Fans raise the upper comfort limit by 1.8 K, in the hours in which they run" },
    "run.peak": { v: 0.99, unit: "percentile of occupied cooling hours", status: "decision", src: "Decision of 12 November 2026", text: "Cooling peaks are the 99th percentile of the occupied hours with cooling, so a Monday restart after a hot weekend does not set the size" },

    // ---------------------------------------------------------------- comfort bands
    "na.band": { v: { below: 16, above: 32, low: 22, high: 26, slope: 0.25, tol: { I: 1, II: 2, III: 3 } }, unit: "°C", status: "secondary", src: "National annex of DIN EN 16798-1:2022-03, which took in the draft of June 2021 (NA.4.1, figure NA.2); hourly mean outdoor air temperature. The band of category II as shown for the 2022 edition in UBA Climate Change 14/2023, and the same formula in AMEV RLT-Anlagenbau 2023; formula and tolerances from tab 11/2022 and DGUV IFA report 2013, chapter 9", text: "German annex: comfort temperature 22 °C up to 16 °C hourly mean outdoor temperature, then 18 + 0.25 θe, 26 °C from 32 °C; band ±1, ±2, ±3 K for categories I, II, III" },
    "en.band": { v: { a: 0.33, b: 18.8, up: { I: 2, II: 3, III: 4 }, dn: { I: 3, II: 4, III: 5 }, alpha: 0.8 }, unit: "°C", status: "secondary", src: "EN 16798-1:2019, adaptive model, as in pythermalcomfort", text: "EN 16798-1 adaptive: θc = 0.33 θrm + 18.8 on the exponentially weighted running mean (α 0.8)" },
    "ash.band": { v: { a: 0.31, b: 17.8, half: { 80: 3.5, 90: 2.5 }, days: 7 }, unit: "°C", status: "secondary", src: "ASHRAE 55-2020, adaptive model, as in pythermalcomfort", text: "ASHRAE 55 adaptive: t_cmf = 0.31 t_pma + 17.8 on the mean of the previous 7 days" },
    "comfort.coldWin": { v: { rsi: 0.13, dT: 4.2, pct: 0.4 }, unit: "m²K/W, K, % of hours", status: "assumption", why: "The criterion comes from the Passive House standard and does not bind other buildings. It is noted on the result, not scored", src: "Passive House comfort criterion for windows (Passive House Institute, n.d.), based on the local comfort limits of ISO 7730 and ASHRAE 55; a cautious screen, since PHPP 10 refines it by the size of the window; Rsi 0.13 m²K/W from EN ISO 6946", text: "Cold window: at the winter design temperature (the coldest 0.4% of hours of the weather file) the inner surface of the window should be at most 4.2 K below the room's heating setpoint, or occupants near it may feel the cold surface and a downdraught. Surface drop = U × Rsi × (setpoint − outdoor). Noted on the result, not counted in the score" },
    "comfort.maxOut": { v: 5, unit: "% of occupied hours", status: "assumption", why: "The figure in the standard is informative, not a requirement. It can be changed in the app", src: "Informative figure of EN 15251", text: "Share of occupied hours above the band that is accepted without cooling" },

    // ---------------------------------------------------------------- cooling verdict and daylight inputs
    "cool.fix.en": { v: { I: 25.5, II: 26, III: 27 }, unit: "°C operative", status: "secondary", src: "EN 16798-1:2019, design values for cooled buildings (summer), as quoted in pythermalcomfort and REHVA guidebooks", text: "Cooling limit for a cooled room under EN 16798-1, by category" },
    "cool.fix.ash": { v: { 80: 26, 90: 25.5 }, unit: "°C operative", status: "decision", src: "Decision of 27 October 2026; equal to categories II and I of EN 16798-1", text: "Cooling limit for a cooled room under ASHRAE 55, by acceptability" },
    "ceil.cap": { v: 50, unit: "W/m² of floor at 10 K", status: "assumption", why: "The product is not chosen at concept stage. The capacity can be changed in the app", src: "Product data for capillary-tube ceilings: argillatherm clay ceiling 71 W/m², BEKA plaster ceiling 76 W/m² of ceiling at 10 K (EN 14240), less the inactive parts", text: "Default rated capacity of a chilled ceiling (editable)" },
    "cool.class": { v: { lims: [30, 50, 100], cop: [6, 5, 4, 3], water: [18, 16], dewMargin: 1 }, unit: "W/m² of floor; seasonal COP; °C", status: "decision", src: "Decision of 28 November 2026. Warmer chilled water (16 to 20 °C) raises chiller efficiency and allows free cooling (IPCC, 2007, 6.4.5.2); chiller COP 9 to 10 at high temperature against 5 to 6 at 7 °C (Jiang, IEA). System values lower for pumps, fans and heat rejection", text: "Cooling classes by the design cooling load: up to 30 W/m² (cooled slab, water about 18 °C), up to 50 (chilled ceiling, 16 °C), up to 100 (chilled beams, fan coils), above 100 (air conditioning). Seasonal COP per class for cooling and moisture removal. Radiant classes: room dew point at most the water temperature minus 1 K" },
    "carbon.cool": { v: [14, 21, 87, 170], unit: "kg CO₂e per m² of floor over 50 years", status: "assumption", why: "The system values of CIBSE TM65.4 are not available to this project (checked 30 December 2026)", src: "Quantity estimates, 28 November 2026, method of CIBSE TM65 (refrigerant leakage) with generic factors; to be replaced by TM65.4 system values. Plant at 100 kg CO₂e per kW of cooling, 20-year life (3 sets in 50 years)", text: "Cooling equipment per class, counted when the room needs cooling. Up to 30: PE-X pipes in the slab 5.3 m/m² (1.5), manifolds and distribution (3), plant 0.03 kW/m² (9). Up to 50: capillary mats (1.2), connections and distribution (5), plant 0.05 kW/m² (15). Up to 100: fan coils or chilled beams, 175 kg per 10 m², 20-year life (52), pipes and insulation (5), plant (30). Above 100: split or VRF units 0.15 kW/m² at 200 kg/kW, 3 sets (90), refrigerant R32 0.3 kg/kW, GWP 675, 5% leakage a year (77), pipes (3)" },
    "ceil.max": { v: 75, unit: "W/m² of floor at 10 K", status: "assumption", why: "The product is not chosen at concept stage; the upper end of the product data is used", src: "Same product data, nearly the whole ceiling active", text: "Largest capacity accepted for a chilled ceiling" },
    "ceil.model": { v: { exp: 1.1, tWater: 16, dewMargin: 1 }, status: "assumption", why: "The exponent differs slightly between products; 1.1 is the usual value", src: "EN 14240 rating form q = q10 (ΔT/10)^n, n about 1.1 for radiant ceilings; ΔT from the room operative temperature", text: "Ceiling output q10 (ΔT / 10)^1.1, mean water at least 16 °C and at least 1 K above the room dew point" },
    "dl.tv": { v: { d60: 0.80, d45: 0.70, d30: 0.55, t60: 0.74, t45: 0.66, t30: 0.50 }, unit: "τ_v", status: "assumption", why: "It differs between products with the same g value, and the glazing product is not chosen at concept stage", src: "Typical product values for double (d) and triple (t) glazing at g 0.60, 0.45, 0.30", text: "Light transmittance of the glazing by type and g value" },

    // ---------------------------------------------------------------- weather modifiers, shared with Macro Clima and Micro Clima
    "mods.future": { v: [0, 1.5, 2, 3], unit: "°C global warming since 1850-1900", status: "secondary", src: "IPCC AR6 WGI Atlas regional CMIP6 means (Iturbide et al. 2021, CC BY 4.0); morphing after Belcher et al. 2005; code shared with Macro Clima", text: "Future climate: the file is shifted to a global warming level by the monthly change of its IPCC region, measured from the file's own years; relative humidity held, long-wave sky radiation scaled with the warmer and moister air (Clark and Allen 1978: emissivity from dew point times T^4); the monthly changes written by atlas.py from the Atlas data" },
    "mods.uhi": { v: { suburban: [0.8, 0.35], urban: [0.6, 0.2], dense: [0.4, 0.1] }, unit: "[sky view factor, vegetation fraction]", status: "secondary", src: "Theeuwes et al. 2017, calibrated on 14 cities in north-western Europe; daily profile Koopmans et al. 2020; presets as in Micro Clima (assumption); code shared with Macro Clima", text: "Urban heat island added to the air temperature, vapour pressure held; near zero 4 h after sunrise, highest 4 h after sunset" },
    "mods.fileYears": { v: 2010, unit: "mid-year", status: "assumption", why: "Used only when a file does not state its years", src: "As Macro Clima", text: "Middle of the file's years when the file does not state them" },

    // ---------------------------------------------------------------- weather import
    "wx.maxGap": { v: 0.02, unit: "share of hours", status: "decision", src: "Decision of 12 November 2026", text: "A weather file with more than 2 % of hours missing in air temperature, dew point or radiation is refused; shorter gaps are filled by linear interpolation in time and listed" },
  };
  const val = (k) => { if (!(k in REG)) throw new Error("Register has no entry " + k); return REG[k].v; };
  /* carbon of electricity by the country code of the weather file (three letters, or the two-letter code some files carry):
     [country, mean factor], or null where there is none */
  const CC2 = { AT: "AUT", BE: "BEL", BG: "BGR", HR: "HRV", CY: "CYP", CZ: "CZE", DK: "DNK", EE: "EST", FI: "FIN", FR: "FRA", DE: "DEU", GER: "DEU", GR: "GRC", EL: "GRC", HU: "HUN", IE: "IRL", IT: "ITA", LV: "LVA", LT: "LTU",
    LU: "LUX", MT: "MLT", NL: "NLD", PL: "POL", PT: "PRT", RO: "ROU", ROM: "ROU", SK: "SVK", SI: "SVN", ES: "ESP", SE: "SWE", CH: "CHE", NO: "NOR", GB: "GBR", UK: "GBR", JP: "JPN", HK: "HKG", CN: "CHN", SG: "SGP", KR: "KOR", AU: "AUS", IN: "IND", MY: "MYS", PH: "PHL", NZ: "NZL" };
  const gridOf = (cc) => { const c = String(cc || "").trim().toUpperCase(), T = REG["carbon.grid.cc"].v, k = Object.prototype.hasOwnProperty.call(CC2, c) ? CC2[c] : c; return Object.prototype.hasOwnProperty.call(T, k) ? T[k] : null; };
  const api = { REG, val, gridOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Register = api;
})(typeof window !== "undefined" ? window : globalThis);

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

/* The thermal engine: clima-thermal (https://github.com/gvnbetti/clima-thermal), the copy in room/vendor/, put in front of this file by room/build.py.
   Geo: sun, irradiance, windows and the hourly engine. SweepZone: the room as a list of surfaces. Nothing of the engine is written here any more. */
(function (root) {
  "use strict";
  const P = (typeof ClimaThermal !== "undefined" ? ClimaThermal : root.ClimaThermal).parts;
  root.Geo = P; root.Shade = P; root.SweepZone = P;
})(typeof window !== "undefined" ? window : globalThis);

/* Comfort evaluations (v16): EN 16798-1 adaptive (I, II, III), ASHRAE 55 adaptive (80, 90), German annex
   DIN EN 16798-1/NA on the hourly mean outdoor temperature (I, II, III), DIN 4108-2 overheating degree-hours
   (regions A, B, C). Fans raise the upper limit by the register's credit in the hours in which they run.
   All constants come from the register. Scores count the hours given by the occupancy mask. */
(function (root) {
  "use strict";
  const RG = root.Register || require("./register.js"), RV = RG.val;
  function dailyMeans(t) {
    const d = new Float64Array(365);
    for (let k = 0; k < 365; k++) { let s = 0; for (let h = 0; h < 24; h++) s += t[k * 24 + h]; d[k] = s / 24; }
    return d;
  }
  function runningMeanEN(dm, alpha) {
    const a = alpha == null ? 0.8 : alpha, out = new Float64Array(365);
    let rm = dm.reduce((s, x) => s + x, 0) / 365;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 365; k++) { rm = (1 - a) * dm[(k + 364) % 365] + a * rm; out[k] = rm; }
    return out;
  }
  function prevailingMean(dm, n) {
    const days = n || 7, out = new Float64Array(365);
    for (let k = 0; k < 365; k++) { let s = 0; for (let j = 1; j <= days; j++) s += dm[(k - j + 730) % 365]; out[k] = s / days; }
    return out;
  }
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const ENB = RV("en.band"), ASB = RV("ash.band"), NAB = RV("na.band");
  const EN_BAND = { I: [ENB.up.I, ENB.dn.I], II: [ENB.up.II, ENB.dn.II], III: [ENB.up.III, ENB.dn.III] };
  const ASH_BAND = { 80: ASB.half[80], 90: ASB.half[90] };
  // German national annex: comfort temperature against the HOURLY mean outdoor air temperature (v16; v15 used the
  // running mean, which roughly doubled the degree-hours above the band)
  const NA_BAND = Object.assign({}, NAB.tol);
  const naComfort = (te) => te <= NAB.below ? NAB.low : te >= NAB.above ? NAB.high : NAB.low - NAB.slope * NAB.below + NAB.slope * te;
  const DIN_REF = Object.assign({}, RV("din.ref"));
  const FAN_DT = RV("run.fan.credit");

  // hourly limits for every model and category, computed once per weather file
  function bands(t, opt) {
    opt = opt || {};
    const dm = dailyMeans(t), rmEN = runningMeanEN(dm, ENB.alpha), rmA = prevailingMean(dm, opt.ashraeDays || ASB.days);
    const B = {}, oorEN = new Uint8Array(8760), oorA = new Uint8Array(8760);
    for (const c of Object.keys(EN_BAND)) { const [up, dn] = EN_BAND[c], lo = new Float32Array(8760), hi = new Float32Array(8760);
      for (let i = 0; i < 8760; i++) { const r = rmEN[(i / 24) | 0]; hi[i] = ENB.a * clamp(r, 10, 30) + ENB.b + up; lo[i] = ENB.a * clamp(r, 15, 30) + ENB.b - dn; }
      B["en_" + c] = { lo, hi, fans: true }; }
    for (const c of Object.keys(ASH_BAND)) { const b = ASH_BAND[c], lo = new Float32Array(8760), hi = new Float32Array(8760);
      for (let i = 0; i < 8760; i++) { const cm = ASB.a * clamp(rmA[(i / 24) | 0], 10, 33.5) + ASB.b; hi[i] = cm + b; lo[i] = cm - b; }
      B["ash_" + c] = { lo, hi, fans: true }; }
    for (const c of Object.keys(NA_BAND)) { const b = NA_BAND[c], lo = new Float32Array(8760), hi = new Float32Array(8760);
      for (let i = 0; i < 8760; i++) { const cm = naComfort(t[i]); hi[i] = cm + b; lo[i] = cm - b; }
      B["na_" + c] = { lo, hi, fans: true }; } // v11: the fan variant is computed; the page applies it only when chosen
    for (let i = 0; i < 8760; i++) { const r = rmEN[(i / 24) | 0], a = rmA[(i / 24) | 0]; oorEN[i] = r < 10 || r > 30 ? 2 : r < 15 ? 1 : 0; oorA[i] = a < 10 || a > 33.5 ? 2 : 0; }
    return { B, rmEN, rmA, oorEN, oorA };
  }
  // one band: [degree-hours above, degree-hours below, hours in band, hours above]. fan: hourly mask of the hours in
  // which the fans ran (v16; v15 credited every hour at 25 °C or more, also hours in which no fan ran)
  function scoreBand(top, occ, lo, hi, fan) {
    let a = 0, b = 0, n = 0, na = 0;
    for (let i = 0; i < 8760; i++) {
      if (!occ[i]) continue;
      const x = top[i], h = fan && fan[i] ? hi[i] + FAN_DT : hi[i];
      if (x > h) { a += x - h; na++; } else if (x < lo[i]) b += lo[i] - x; else n++;
    }
    return [Math.round(a * 10) / 10, Math.round(b * 10) / 10, n, na];
  }
  // all evaluations for one simulated year
  function scoreAll(top, occ, dinMask, BN, fanMask) {
    const out = {};
    for (const k of Object.keys(BN.B)) {
      const b = BN.B[k];
      out[k] = scoreBand(top, occ, b.lo, b.hi, null);
      if (b.fans) out[k + "_fan"] = fanMask ? scoreBand(top, occ, b.lo, b.hi, fanMask) : out[k];
    }
    for (const r of Object.keys(DIN_REF)) { let s = 0, nh = 0; const ref = DIN_REF[r]; for (let i = 0; i < 8760; i++) if (dinMask[i] && top[i] > ref) { s += top[i] - ref; nh++; } out["din_" + r] = Math.round(s * 10) / 10; out["dinh_" + r] = nh; }
    return out;
  }
  function dinLimit(useKey) { const L = RV("din.limit"); return useKey === "dwelling" ? L.res : L.nonres; }
  // Outside Germany only: a summer region estimated from the warmest monthly mean (A up to 16.5 C, B up to 18 C, C
  // above), for reference. In Germany the region is chosen from figure 1 of DIN 4108-2.
  function dinRegion(t) {
    const md = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; let i = 0, mx = -99;
    for (const n of md) { let s = 0; for (let k = 0; k < n * 24; k++) s += t[i + k]; i += n * 24; mx = Math.max(mx, s / (n * 24)); }
    return { region: mx <= 16.5 ? "A" : mx <= 18 ? "B" : "C", maxMonth: mx };
  }
  const api = { dailyMeans, runningMeanEN, prevailingMean, bands, scoreBand, scoreAll, dinLimit, dinRegion, naComfort, NA_BAND, DIN_REF, EN_BAND, ASH_BAND, FAN_DT };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Comfort = api;
})(this);

/* Sweep driver (v16): DIN 4108-2 boundary conditions for schedules, gains, base air and heating, from the register.
   simulate(ctx, combo, mode) runs one year; mode "free" | "heat" | { cool } | "din" (the summer protection check with
   the conditions of DIN 4108-2, 8.4.2, only). Works in Node, in the page and in web workers. */
(function (root) {
  "use strict";
  const G = root.Geo, Z = root.SweepZone, C = root.Comfort || require("./comfort2.js");
  const RG = root.Register || require("./register.js"), RV = RG.val;

  // DIN 4108-2 presets (8.4.2 b, e, f, g, h); room sizes and moisture gains from the spec of 23 October 2026.
  // achOcc of non-residential uses follows eq. (5), n = 4 A_G / V = 4 / H, and is recomputed from the room height.
  const SN = RV("din.schedule.nonres"), PR = RV("din.presence.res"), TH = RV("din.tHeat");
  const G_RES = RV("din.gain.res") / 24, G_NONRES = RV("din.gain.nonres") / (SN[1] - SN[0]);
  const USE = {
    dwelling: { label: "Dwelling", dims: [4.0, 5.0, 2.6], occ: RV("din.schedule.res"), weekdays: false, pres: PR, gainOcc: G_RES, gainUnocc: G_RES,
      achOcc: RV("din.air.res"), achUnocc: RV("din.air.res"), tHeat: TH.res, moist: 1.5, din: "residential" },
    office: { label: "Office", dims: [4.05, 5.0, 3.0], occ: SN, weekdays: true, pres: SN, gainOcc: G_NONRES, gainUnocc: 0,
      achOcc: RV("din.air.nonres.use") / 3.0, achUnocc: RV("din.air.nonres.off"), tHeat: TH.nonres, moist: 4.5, din: "non-residential" },
    school: { label: "School", dims: [8.0, 7.5, 3.2], occ: SN, weekdays: true, pres: SN, gainOcc: G_NONRES, gainUnocc: 0,
      achOcc: RV("din.air.nonres.use") / 3.2, achUnocc: RV("din.air.nonres.off"), tHeat: TH.nonres, moist: 12, din: "non-residential" },
  };
  const achOccOf = (u, H) => u.din === "residential" ? u.achOcc : RV("din.air.nonres.use") / H;
  // opaque envelope (wall and roof U, W/m²K) and window (Uw incl. frame; total solar energy transmittance g) as
  // separate measures (decision of 24 October 2026). Unrenovated is not simulated.
  const OPAQUE = {
    // decision of 22 December 2026 (issue #40): from the German legal level for new buildings (GModG, Annexes 1 and 3) to the
    // Passive House limit of 0.15 for walls and roofs, and the middle between them
    u28: { label: "Legal level, new building", uWall: 0.28, uRoof: 0.20 },
    u21: { label: "In between", uWall: 0.21, uRoof: 0.17 },
    ph15: { label: "Passive House", uWall: 0.15, uRoof: 0.15 },
    // until release 0.22.0: no longer offered, kept so that saved results open and the validation studies can be rerun
    u24: { label: "Retrofit requirement", uWall: 0.24, uRoof: 0.20 },
    u15: { label: "High performance", uWall: 0.15, uRoof: 0.12 },
    u10: { label: "Passive house", uWall: 0.10, uRoof: 0.08 },
  };
  const panes = (u) => u >= 1 ? "double" : "triple";
  const colOf = (u, g) => g <= RV("din.fc.scGlass") ? "sc" : panes(u);
  // F_C by glass column (solar control / double / triple), DIN 4108-2 Table 7 rows 3.2.1, 3.1.1 and 2.1 (register)
  const FC = RV("din.fc");
  // v16 phase 2: two blind types, exterior and interior; F_C and light transmittance editable through ctx.blinds
  const SHADES = {
    none: { label: "No blinds", fc: { double: 1, triple: 1, sc: 1 }, dR: 0, tau: 1 },
    exterior: { label: "Exterior blind", fc: FC.venetian, dR: 0.10, tau: RV("blind.ext").tau, direct: RV("blind.ext").direct / RV("blind.ext").tau, outside: true },
    interior: { label: "Interior blind", fc: FC.interior, dR: 0, tau: RV("blind.int").tau, direct: RV("blind.int").direct / RV("blind.int").tau, outside: false },
  };
  // fixed outdoor shading on the outer face of the wall (glass 10 cm behind the inner face); overhang at the window head, fins at the jambs
  const FIXED = {
    none: { label: "No added shading" }, // the wall reveal is part of every option
    oh05: { label: "Overhang 0.5 m", overhang: { depth: 0.5, ext: 0.3 } },
    oh10: { label: "Overhang 1.0 m", overhang: { depth: 1.0, ext: 0.3 } },
    fin05: { label: "Side fins 0.5 m", fins: { depth: 0.5 } },
    box05: { label: "Frame 0.5 m", overhang: { depth: 0.5, ext: 0 }, fins: { depth: 0.5 } },
  };
  // Room Clima's six changes to EN ISO 52016-1, set here and in the call to Geo.Iso52016 below: wind-driven exterior
// convection (wind), angle-dependent glazing transmission (fw: "angle"), transmitted sun on opaque surfaces only
// (solOnWindows: false, chosen after the EnergyPlus check of the room types, 24 October 2026), and sky long-wave exchange
// over the square root of the sky view factor (skySplit, as EnergyPlus), with the sky view of a window reduced by its reveal and
// outdoor shading (skyShade, as EnergyPlus; 22 December 2026, #16), and convection on the inner surfaces from the temperature
// difference (hci, register run.hci, Alamdari & Hammond 1983; 2 January 2027, #131). validation/thermal/ tests each one.
const ENGINE = { solOnWindows: false, skySplit: true, skyShade: true };
  const WALL = { depth: 0.35, glass: 0.25 }; // default; glass 10 cm behind the inner face. Override per run with ctx.wall
  const SHADE_LEVELS = { dwelling: ["none", "interior", "exterior"], office: ["none", "interior", "exterior"], school: ["none", "interior", "exterior"] };
  const W_COIL = 0.0093; // kg/kg: saturation at 13 °C, the coil leaving temperature of the cooling air
  const FAN_W = RV("run.fan.power"); // W/m² floor while running (register; editable through ctx.fanW)
  const CM = RV("ceil.model"), T_WATER = CM.tWater; // °C: lowest mean water temperature of a chilled ceiling (rating point)
  const W_DEHUM = 0.012; // kg/kg: humidity ratio above which the cooled room is dehumidified in occupied hours (as the humid-hours limit)
  const WU = RV("run.warmup"); // run-up: repetitions of 1 January and the temperature tolerance, as EnergyPlus
  const BI = RV("din.blind.irr"), SHADE_IRR = { dwelling: BI.res, office: BI.nonres, school: BI.nonres }; // [north, other], W/m2
  const PARAMS = {
    azimuth: [0, 45, 90, 135, 180, 225, 270, 315],
    wwr: [0.2, 0.35, 0.5, 0.65, 0.8],
    opaque: ["u28", "u21", "ph15"],
    uglass: [1.3, 0.8], // window U, W/m²K: double (1.3) or triple (0.8) glazing
    gglass: [0.6, 0.45, 0.3], // g value
    mass: ["light", "medium", "heavy", "vheavy"], // v10: heavy recalibrated, very heavy = former heavy
    fixed: ["none", "oh05", "oh10", "fin05", "box05"],
    shading: [0, 1, 2], // index into SHADE_LEVELS[use]
    dayAch: RV("run.day.levels").slice(), // v16: DIN 4108-2 allows at most 3 1/h by day
    nightAch: RV("run.night.levels").slice(), // 5 1/h only across storeys or by a system (off by default in the page)
    fans: [0, 1], // v11: ceiling fans, 0.9 m/s, on in occupied hours when the room is at 25 °C or more
    supply: ["outdoor"], // earth-tempered and evaporative supply set aside until their models are checked (24 October 2026)
    roof: ["standard", "cool"],
  };
  // supply air for the base (hygienic) air change: outdoor air, through an earth-air heat exchanger, or through a direct
  // evaporative cooler. Window ventilation (day and night) always brings outdoor air.
  const SUPPLY = {
    outdoor: { label: "Outdoor air" },
    earth: { label: "Earth-tempered supply air", eff: 0.7 },   // effectiveness towards the ground temperature
    evap: { label: "Evaporative supply air", eff: 0.8, on: 20 }, // direct evaporative cooler above 20 C outdoor
  };
  const ROOF = { standard: { label: "Standard roof", aSol: 0.6 }, cool: { label: "Cool roof", aSol: 0.25 } };
  const SCENARIOS = ["cellular", "corner", "corner_top"];
  const VR = { dayT: RV("run.day.tAir"), dayM: RV("run.day.margin"), dayOut: RV("run.day.tOutMin"), nightM: RV("run.night.margin"), floor: RV("run.vent.floor"),
    dinDayT: RV("din.day.tAir"), dinDay: RV("din.day.ach"), gtot: RV("din.night.gtot"), peak: RV("run.peak"), fanT: RV("run.fan.start"), arm: RV("run.night.arm") };
  const isNorth = (az) => { const a = ((az % 360) + 360) % 360; return a >= 315 || a <= 45; };
  // the facade that gets little direct sun (lower blind threshold of DIN 4108-2): north above the Tropic of Cancer,
  // south below the Tropic of Capricorn, none in between, where the sun reaches every facade in some months
  /* default blind thresholds by facade (register run.blind.orient): tier 0 the low-sun facade (north above the Tropic of
     Cancer, south below the Tropic of Capricorn, both between them), tier 1 the diagonals beside it, tier 2 the rest */
  function orientThr(lat, az, useKey) {
    const T = useKey === "dwelling" ? BORI.res : BORI.nonres, k = Math.round((((az % 360) + 360) % 360) / 45) % 8;
    const tier = lat >= 23.44 ? [0, 1, 2, 2, 2, 2, 2, 1][k] : lat <= -23.44 ? [2, 2, 2, 1, 0, 1, 2, 2][k] : [0, 1, 2, 1, 0, 1, 2, 1][k];
    return T[tier];
  }
  const shadeSide = (lat, az) => { const a = ((az % 360) + 360) % 360; return lat >= 23.44 ? (a >= 315 || a <= 45) : lat <= -23.44 ? (a >= 135 && a <= 225) : false; };

  function schedules(u) {
    const occ = new Uint8Array(8760), pres = new Uint8Array(8760);
    for (let i = 0; i < 8760; i++) {
      const hr = (i % 24) + 0.5, d = (i / 24) | 0, wd = (d % 7) < 5; // 1 January a Monday (DIN 4108-2, 8.4.2 d)
      const day = u.weekdays ? wd : true;
      occ[i] = day && hr > u.occ[0] && hr < u.occ[1] ? 1 : 0;
      pres[i] = day && hr > u.pres[0] && hr < u.pres[1] ? 1 : 0;
    }
    return { occ, pres };
  }
  // outdoor humidity ratio (kg/kg) from dew point and pressure, with the shared core's psychrometrics (as Macro Clima)
  // 0.13.0: cooling classes (register cool.class): humidity ratio at a dew point, the dew-point limits, class and energy
  const CCL = RV("cool.class"), DP30 = CCL.water[0] - CCL.dewMargin, DP50 = CCL.water[1] - CCL.dewMargin, DP_WIN = DP50;
  const wSat = (td, p) => { const pv = 611.2 * Math.exp(17.62 * td / (243.12 + td)); return 0.622 * pv / Math.max(pv + 1000, p - pv); };
  const coolClassK = (pk) => pk == null ? -1 : pk <= CCL.lims[0] ? 0 : pk <= CCL.lims[1] ? 1 : pk <= CCL.lims[2] ? 2 : 3;
  // the energy side of a cooled run: projects in Germany have a run of its own for it (ctx.enK, register run.gains.de); peak load and class stay those of the comfort gains
  const energySide = (c) => (c && c.en ? Object.assign({}, c, c.en) : c);
  const EN_KEYS = ["qh", "qc", "qcs", "ql", "ql30", "ql50", "fanE", "fanH"];
  function coolParts(c) { c = energySide(c); // delivered electricity for cooling and moisture removal at the class's efficiency and dew-point limit
    if (!c) return { k: -1, cop: CCL.cop[3], qs: 0, ql: 0, es: 0, el: 0, e: 0 };
    const k = coolClassK(c.cPeak), cop = k < 0 ? CCL.cop[3] : CCL.cop[k], qs = c.qcs != null ? c.qcs : Math.max(0, (c.qc || 0) - (c.ql || 0));
    const ql = k === 0 && c.ql30 != null ? c.ql30 : k === 1 && c.ql50 != null ? c.ql50 : (c.ql || 0);
    return { k, cop, qs, ql, es: qs / cop, el: ql / cop, e: (qs + ql) / cop };
  }
  function humidityRatio(td, p) {
    const w = new Float32Array(8760), M = root.ClimaMods || globalThis.ClimaMods;
    for (let i = 0; i < 8760; i++) { const pv = M.pws(td[i]); w[i] = M.humRatio(pv, Math.max(pv + 1000, p[i])); }
    return w;
  }
  function context(wx, useKey, opt) {
    opt = opt || {};
    const u = USE[useKey], s = schedules(u);
    const rho = new Float64Array(8760); for (let i = 0; i < 8760; i++) rho[i] = wx.p[i] / (287.05 * (wx.t[i] + 273.15));
    if (!wx.w) wx.w = humidityRatio(wx.td, wx.p);
    if (!wx._bands) wx._bands = C.bands(wx.t);
    const dinMask = useKey === "dwelling" ? new Uint8Array(8760).fill(1) : s.occ;
    if (!wx._supply) wx._supply = supplyAir(wx);
    const enK = opt.enDe ? RV("run.gains.de")[useKey] / (useKey === "dwelling" ? RV("din.gain.res") : RV("din.gain.nonres")) : null;
    const wall = opt.wallDepth != null ? { depth: opt.wallDepth, glass: Math.max(0, opt.wallDepth - 0.1) } : WALL;
    return { wx, use: u, useKey, enK, occ: s.occ, pres: s.pres, rho, dinMask, BN: wx._bands, wall, dims: opt.dims || null, coolSet: opt.coolSet || 26, coolHi: opt.coolHi ? Float32Array.from(opt.coolHi) : null, coolHiFan: opt.coolHiFan ? Float32Array.from(opt.coolHiFan) : null, fanW: opt.fanW != null ? opt.fanW : null, gOcc: opt.gainOcc != null ? opt.gainOcc : null, blindCtl: opt.blindCtl || "auto", blindRule: opt.blindRule === "din" ? "din" : "orient", blinds: opt.blinds || null };
  }
  // ground temperature at about 2 m: annual mean plus a damped, delayed 30-day mean (used only by the earth-tempered
  // supply, which is set aside; not part of any run)
  function supplyAir(wx) {
    const n = 8760, t = wx.t, mean = t.reduce((a, b) => a + b, 0) / n, m30 = new Float32Array(n);
    let acc = 0; for (let i = n - 720; i < n; i++) acc += t[i];
    for (let i = 0; i < n; i++) { acc += t[i] - t[(i - 720 + n) % n]; m30[i] = acc / 720; }
    const earth = new Float32Array(n), evap = new Float32Array(n), dw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const tg = mean + 0.35 * (m30[(i - 720 + n) % n] - mean);
      earth[i] = t[i] + SUPPLY.earth.eff * (tg - t[i]);
      const T = t[i], td = wx.td ? wx.td[i] : T - 5;
      const rh = Math.min(100, Math.max(5, 100 * Math.exp(17.62 * td / (243.12 + td)) / Math.exp(17.62 * T / (243.12 + T))));
      const tw = T * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(T + rh) - Math.atan(rh - 1.676331) + 0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) - 4.686035;
      if (T > SUPPLY.evap.on) { evap[i] = T - SUPPLY.evap.eff * (T - Math.min(T, tw)); dw[i] = 1006 * (T - evap[i]) / 2.45e6; } else evap[i] = T;
    }
    return { earth, evap, dw };
  }
  function zoneParams(ctx, c) {
    const u = ctx.use, op = OPAQUE[c.opaque];
    const dims = c.dims || ctx.dims || u.dims;
    return { width: dims[0], depth: dims[1], height: dims[2], scenario: c.scenario, azimuth: c.azimuth, wwr: c.wwr,
      uWall: op.uWall, uRoof: op.uRoof, uWindow: c.uglass, gWindow: c.gglass, mass: c.mass,
      wallDepth: (ctx.wall || WALL).depth, glassSetback: (ctx.wall || WALL).glass, fixedShade: FIXED[c.fixed || "none"],
      aSolRoof: ROOF[c.roof || "standard"].aSol };
  }
  function shadeOf(ctx, c) {
    const key = SHADE_LEVELS[ctx.useKey][c.shading], sh = SHADES[key];
    const col = colOf(c.uglass, c.gglass), ov = ctx.blinds && ctx.blinds[key];
    const tau = ov && ov.tau != null ? ov.tau : sh.tau; // light through a lowered blind: a share straight through, the rest diffuse
    return { key, label: sh.label, fc: ov && ov.fc != null ? ov.fc : sh.fc[col], dR: sh.dR, tau, tauDir: tau * (sh.direct || 0), tauDif: tau * (1 - (sh.direct || 0)), outside: !!sh.outside };
  }
  /* window openings for ventilation: per window of the room, the openable sash and its height; effective area for tilt
     (C_k at 10°) or fully open side-hung windows. v16 phase 3.5 (decision of 27 November 2026): a standard sash of
     0.6 x 1.5 m per 2.7 m of facade, scaled by the facade width, or the window where smaller; height 1.5 m or the window
     height where lower. Before: half the window area, so a larger window meant a larger opening. */
  const HOLD = RV("run.blind.heatHold"), VM = RV("vent.method"), V_SASH = RV("vent.sash"), V_CK = RV("vent.tilt").ck, BORI = RV("run.blind.orient");
  function openings(ctx, c) {
    const dims = c.dims || ctx.dims || ctx.use.dims, W = dims[0], D = dims[1], H = dims[2];
    const walls = c.scenario === "cellular" ? [W] : [W, D];
    return walls.map((L) => { const r = Z.windowRect(L, H, c.wwr, 0.3), std = V_SASH.w * V_SASH.h * L / V_SASH.facade; return { sash: Math.min(std, c.wwr * L * H), h: Math.min(V_SASH.h, r.z1 - r.z0) }; });
  }
  /* embodied carbon of the elements the options change, per m² of floor, over the study period with replacements
     (v16 phase 3, register carbon.*). dims [W, D, H]; scenario "cellular" (one facade) or corner (two). */
  function carbonOf(dims, scenario, dz) {
    const W = dims[0], D = dims[1], H = dims[2], Af = W * D, Y = RV("carbon.years"), rep = (life) => Math.ceil(Y / life);
    const fw = RV("carbon.window"), fl = RV("carbon.wall"), fb = RV("carbon.blind"), ff = RV("carbon.fixed"), fm = RV("carbon.mass"), fn = RV("carbon.fan"), fo = RV("carbon.night");
    const walls = scenario === "cellular" ? [W] : [W, D], out = { window: 0, wall: 0, blinds: 0, fixed: 0, mass: 0, fans: 0, night: 0 };
    const key = SHADE_LEVELS.office[dz.shading] || "none";
    walls.forEach((L) => {
      const Aw = dz.wwr * L * H, Ao = (1 - dz.wwr) * L * H, r = Z.windowRect(L, H, dz.wwr, 0.3), hw = r.z1 - r.z0;
      out.window += Aw * ((dz.uglass >= 1 ? fw.double : fw.triple) + (dz.gglass <= 0.3 ? fw.coat : 0)) * rep(fw.life);
      out.wall += Ao * (fl.base + fl.perCm * (fl.cm[dz.opaque] || 0));
      if (key !== "none") out.blinds += Aw * fb[key][0] * rep(fb[key][1]);
      const dep = { none: [0, 0], oh05: [0.5, 0], oh10: [1, 0], fin05: [0, 0.5], box05: [0.5, 0.5] }[dz.fixed] || [0, 0];
      out.fixed += ff * (dep[0] * L + 2 * dep[1] * hw);
      if (dz.nightAch === 1) out.night += fo.window * rep(fo.life);
    });
    if (dz.nightAch === 5) out.night += fo.storey * Af * rep(fo.life);
    out.mass = (fm[dz.mass] || 0) * Af;
    if (dz.fans) out.fans = fn.unit * Math.ceil(Af / fn.area) * rep(fn.life);
    const per = {}; let tot = 0; for (const k in out) { per[k] = out[k] / Af; tot += per[k]; }
    return { per, total: tot };
  }
  /* Robust choice: ctx.gainK scales the internal gains; design runs only */
  const effArea = (ops, kind) => ops.reduce((s, o) => s + o.sash * (kind === 2 ? 1 : V_CK), 0); // m², kind 1 tilt, 2 open
  // EN 16798-7 single-sided airing without wind: m³/h through all openings of the kind, at a temperature difference dT
  const ventFlow = (ops, kind, dT) => dT <= 0 ? 0 : ops.reduce((s, o) => s + VM.k * o.sash * (kind === 2 ? 1 : V_CK) * Math.sqrt(VM.cst * o.h * dT), 0);
  // blinds down per hour for a facade azimuth: irradiance on the facade above the use's threshold (same rule as simulate)
  function blindsDown(ctx, az) {
    const thr = SHADE_IRR[ctx.useKey], lim = shadeSide(ctx.wx.lat, az) ? thr[0] : thr[1], I = G.irradiance(ctx.wx, 90, az).tot, out = new Uint8Array(8760);
    for (let i = 0; i < 8760; i++) out[i] = I[i] > lim ? 1 : 0;
    return out;
  }
  // percentile of a list of values (q = 0.99: the value exceeded in 1 % of the entries); the largest when fewer than 100
  function pctl(a, q) { if (!a.length) return 0; const s = Float64Array.from(a).sort(); return s.length < 100 ? s[s.length - 1] : s[Math.min(s.length - 1, Math.floor(q * s.length))]; }
  // mode: "free" | "heat" | { cool: Float32Array upper limit } | "din" (DIN 4108-2 check: the standard's controls only)
  /* Run-up as EnergyPlus (decision of 29 November 2026): the first day of the year is repeated, at least WU.min and at most
     WU.max times, until the daily maximum and minimum of air and operative temperature change by no more than WU.tol from
     one repetition to the next (EnergyPlus Building object: warm-up days 6 to 25, temperature tolerance 0.4 K; EnergyPlus
     also checks the loads, within 4 %). Before: four weeks of December. step(i) runs hour i and returns [air, operative]. */
  function warmUp(step) {
    const W = WU; let prev = null, d = 0;
    for (; d < W.max; d++) {
      const lo = [1e9, 1e9], hi = [-1e9, -1e9];
      for (let i = 0; i < 24; i++) { const t = step(i); for (let k = 0; k < 2; k++) { if (t[k] < lo[k]) lo[k] = t[k]; if (t[k] > hi[k]) hi[k] = t[k]; } }
      const ok = prev && [0, 1].every((k) => Math.abs(hi[k] - prev.hi[k]) <= W.tol && Math.abs(lo[k] - prev.lo[k]) <= W.tol);
      prev = { lo, hi }; if (ok && d + 1 >= W.min) break;
    }
    return d + 1;
  }
  const TOL = 1e-6; // K: a room held at a limit by heating or cooling is at the limit, not above it; without this, rounding in the last digit decided (1 January 2027)
  function simulate(ctx, c, mode, keepHourly) {
    const { wx, use: u, occ, pres, rho } = ctx, din = mode === "din";
    const zone = Z.buildZone(zoneParams(ctx, c)), shd = shadeOf(ctx, c);
    const eng = G.Iso52016(zone, wx, Object.assign({ wind: { terrain: RV("run.wind") }, fw: "angle", hci: RV("run.hci"), shade: shd.fc < 1 ? { tau: 0, rho: 0, ratio: shd.fc, dR: shd.dR } : null }, ENGINE, ctx.engineOpt || {}));
    const wins = eng.windows(), thr = SHADE_IRR[ctx.useKey];
    const irr = wins.map((w) => G.irradiance(wx, 90, w.azimuth).tot), wthr = wins.map((w) => (shadeSide(wx.lat, w.azimuth) ? thr[0] : thr[1]));
    const othr = wins.map((w) => orientThr(wx.lat, w.azimuth, ctx.useKey)); // default blind control, by facade
    const V = zone.volume, Af = zone.floorArea, gK = !din && ctx.gainK != null ? ctx.gainK : 1, heat = mode !== "free", coolHi = mode && mode.cool ? (c.fans && mode.coolFan ? mode.coolFan : mode.cool) : null;
    let fanH = 0, topPrev = 20; const fanW = ctx.fanW != null ? ctx.fanW : FAN_W, fanT = ctx.fanT != null ? ctx.fanT : VR.fanT; // ceiling fans: hours on, power, start temperature
    const fanMask = c.fans && !din ? new Uint8Array(8760) : null; // hours in which the fans ran (the comfort credit applies only there)
    const achOcc = achOccOf(u, zone.height || zone.volume / zone.floorArea), nonres = u.din !== "residential";
    const hand = ctx.blindCtl === "hand" && nonres; // DIN 4108-2, 8.4.2 j: blinds operated by hand are not used at weekends
    const gtotOk = (c.gglass || 1) * shd.fc <= VR.gtot + 1e-9; // DIN 4108-2, 8.4.2 i: night ventilation counts only with g_tot <= 0.4
    const vFloor = u.tHeat + (ctx.ventFloor != null ? ctx.ventFloor : VR.floor), ops = openings(ctx, c); // design runs: window air is reduced so that the room stays above this operative temperature
    const cL = [], eL = [], eLA = [];
    const arm = ctx.nightArm != null ? ctx.nightArm : VR.arm; let curMax = -99, lastMax = -99, wasPres = 0; // night ventilation armed after a warm day
    const top = new Float32Array(8760), tair = new Float32Array(8760), bdown = keepHourly ? new Uint8Array(8760) : null, achH = keepHourly ? new Float32Array(8760) : null, bmask = keepHourly ? new Uint8Array(8760) : null, qIntH = keepHourly ? new Float32Array(8760) : null, gOcc = ctx.gOcc != null ? ctx.gOcc : u.gainOcc;
    const eHist = coolHi ? new Int16Array(CBINS) : null, eHistA = coolHi ? new Int16Array(CBINS) : null; let ePeak = 0, ePeakA = 0, cPeakVent = 0; // ceiling: load at its rating (10 K), fresh-air share at the peak
    let qL30 = 0, qL50 = 0;
    let qHsum = 0, qCsum = 0, qLsum = 0, humid = 0, tmax = -99, cPeak = 0, latH = 0, cMax = 0, vHours = 0, ventHeat = 0;
    const cHist = coolHi ? new Int16Array(CBINS) : null; // hours of sensible cooling by load, CBIN W/m² floor per bin
    const p = { hVe: 0, thSup: 0, qInt: 0, phiHC: 0, shadeMask: 0 };
    let tAir = 20, dayOpen = 0, nightOpen = 0;
    const satP = (td) => G.kept(wx, "_wSat", td, () => Float64Array.from(wx.p, (q) => wSat(td, q))), wWin = coolHi ? satP(DP_WIN) : null, w30 = coolHi ? satP(DP30) : null, w50 = coolHi ? satP(DP50) : null; // humidity ratio at the dew-point limits, by hour
    const wLim = 0.012, SA = wx._supply || supplyAir(wx);
    const run = (i, rec) => {
      const te = wx.t[i], cp = rho[i] * 1006 / 3600;
      let mask = 0;
      const weekend = (((i / 24) | 0) % 7) >= 5; // 1 January a Monday
      /* blinds down when the sun on the window is above the DIN 4108-2 threshold of the use (8.4.2 j), both blind types. Design
         runs keep them up while the room air is at or below 23 °C (winter sun); the DIN check uses the threshold alone
         (decision of 17 November 2026). Blinds operated by hand stay up at weekends in non-residential use. */
      /* 0.16.0 (decision of 29 November 2026): the default control lowers the blinds when the room air is above 23 °C and
         the sun on the window exceeds the threshold of its facade (othr, register run.blind.orient), below DIN 4108-2's so
         that north facades are shaded too. "DIN 4108-2 exactly" and the DIN 4108-2 check use the standard's thresholds
         alone. Before: comfort-driven (operative above 26 °C, 100 W/m²), and DIN thresholds with the 23 °C hold. */
      const bOK = shd.fc < 1 && !(hand && weekend) && !(ctx.blindHalf && ((i / 24) | 0) % 2);
      if (bOK && !din && ctx.blindRule !== "din") { if (HOLD == null || tAir > HOLD) for (let w = 0; w < wins.length; w++) if (irr[w][i] > othr[w]) mask |= wins[w].bit; }
      else if (bOK) for (let w = 0; w < wins.length; w++) if (irr[w][i] > wthr[w]) mask |= wins[w].bit;
      const base = occ[i] ? achOcc : u.achUnocc;
      let want = base, isDay = false;
      /* window ventilation. DIN check (8.4.2 h, i): by day up to 3 1/h when the room air is above 23 °C and above the outdoor
         air; at night the design's level (2 or 5 1/h) when the room air is above the heating setpoint and above the outdoor
         air, and only with g_tot of 0.4 or less. Design runs (v16): by day when the room air is above 23 °C, the outdoor air
         at least 1 K cooler and at least 12 °C; at night when the room air is above the heating setpoint and at least 2 K
         warmer than outside; in both cases the air flow is reduced so that the room does not fall below the heating setpoint
         + 1 K. In the cooled run windows stay shut while cooling runs (v12): by day they open only when the outdoor air is at
         least 2 K below the cooling limit and not humid; at night only when the outdoor air is not humid. */
      if (din) { // DIN 4108-2, 8.4.2 h and i: any day opening counts as 3 1/h; tilt windows at night as 2 1/h; across storeys 5 1/h
        if (pres[i]) { if (c.dayAch > 0 && tAir > VR.dinDayT && tAir > te) { want = Math.max(base, VR.dinDay); isDay = true; } }
        else if (c.nightAch > 0 && gtotOk && tAir > u.tHeat && tAir > te) want = Math.max(base, c.nightAch === 5 ? 5 : 2);
      } else { // v16 phase 2: air flow of the opening (EN 16798-7, single-sided, no wind); across storeys: 5 1/h
        /* 0.13.0: in the cooled run a window opens only when the room dew point, with the air it lets in and the moisture
           gains, stays below the chilled-ceiling water temperature minus 1 K (register cool.class) */
        const coolOk = !coolHi || !occ[i] || te <= coolHi[i] - 2, wRad = coolHi ? wWin[i] : 0, G0w = u.moist * Af / 1000;
        const dryAt = (a) => !coolHi || wx.w[i] + G0w / Math.max(1e-6, rho[i] * V * a) <= wRad;
        if (pres[i]) { if (c.dayAch > 0 && tAir > VR.dayT && te <= tAir - VR.dayM && te >= VR.dayOut && coolOk) { const a = ventFlow(ops, c.dayAch, tAir - te) / V; if (dryAt(a)) { want = Math.max(base, a); isDay = true; } } }
        else if (c.nightAch > 0 && lastMax > arm + TOL && tAir > u.tHeat && te <= tAir - VR.nightM) { const a = c.nightAch === 5 ? 5 : ventFlow(ops, 1, tAir - te) / V; if (dryAt(a)) want = Math.max(base, a); }
      }
      const sup = c.supply || "outdoor", tb = sup === "earth" ? SA.earth[i] : sup === "evap" ? SA.evap[i] : te;
      const fanOn = c.fans && !din && occ[i] && topPrev >= fanT; p.qInt = gK * (occ[i] ? gOcc : u.gainUnocc) * Af + (fanOn ? fanW * Af : 0); p.phiHC = 0; p.shadeMask = mask;
      const setAir = (a) => { p.hVe = cp * V * a; p.thSup = (base * tb + (a - base) * te) / a; };
      let ach = want; setAir(ach);
      let r = eng.trial(i, p), q = 0;
      if (!din && want > base && r.thOp < vFloor) { // reduce the window air flow so that the room stays at vFloor
        setAir(base); const r0 = eng.trial(i, p);
        if (r0.thOp <= vFloor) { ach = base; r = r0; }
        else { let lo = base, hi = want, tLo = r0.thOp, tHi = r.thOp; // secant on the air change, two steps
          for (let k = 0; k < 2; k++) { const a = lo + (hi - lo) * (tLo - vFloor) / Math.max(1e-9, tLo - tHi); setAir(a); const ra = eng.trial(i, p); if (ra.thOp >= vFloor) { lo = a; tLo = ra.thOp; r = ra; ach = a; } else { hi = a; tHi = ra.thOp; } }
          if (ach === want) { setAir(lo); r = eng.trial(i, p); ach = lo; } }
      }
      // 0.13.0: windows or cooling, not both: when the room still needs cooling with the window open, the window is shut
      if (coolHi && occ[i] && ach > base + 1e-6 && r.thOp > coolHi[i] + TOL) { setAir(base); ach = base; r = eng.trial(i, p); isDay = false; }
      if (rec && ach > base + 1e-6) { if (isDay) dayOpen++; else nightOpen++; vHours++; }
      if (heat) {
        const tC = coolHi && occ[i] ? coolHi[i] : Infinity;
        const tg = r.thOp < u.tHeat - TOL ? u.tHeat : r.thOp > tC + TOL ? tC : null;
        if (tg !== null) { p.phiHC = 1000; const r1 = eng.trial(i, p); q = 1000 * (tg - r.thOp) / (r1.thOp - r.thOp); p.phiHC = q; r = eng.trial(i, p); }
      }
      eng.commit(r); tAir = r.thAir; topPrev = r.thOp; if (rec && fanOn) { fanH++; fanMask[i] = 1; }
      if (pres[i]) { if (!wasPres) curMax = -99; if (r.thOp > curMax) curMax = r.thOp; } else if (wasPres) lastMax = curMax; wasPres = pres[i];
      if (rec) {
        top[i] = r.thOp; tair[i] = r.thAir; if (r.thOp > tmax) tmax = r.thOp; if (bdown) { let m = mask, n = 0; while (m) { n += m & 1; m >>= 1; } bdown[i] = n; achH[i] = ach; bmask[i] = mask; qIntH[i] = p.qInt / Af; } // hourly record (validation)
        if (q > 0) { qHsum += q; if (ach > base + 1e-6 && !din) ventHeat++; } else qCsum -= q;
        if (cHist && q < 0) { const wm = -q / Af; cL.push([wm, Math.max(0, p.hVe * (p.thSup - r.thAir) / Af)]); if (wm > cMax) cMax = wm; cHist[Math.min(CBINS - 1, Math.floor(wm / CBIN))]++;
          /* chilled ceiling (register ceil.model): output q = cap10 * (dT / 10)^1.1, dT = room operative temperature minus mean water temperature; the water may not run
             below 16 °C (rating point: room 26 °C, 10 K) nor below the room dew point + 1 K. Room humidity: what ventilation and
             moisture gains give, held at most at W_DEHUM by dehumidified supply air where needed. The equivalent load at the
             rating, wm / f, is what the ceiling must deliver at 10 K. */
          if (occ[i]) { const m = rho[i] * V * ach, wSup = wx.w[i] + (c.supply === "evap" ? SA.dw[i] * base / ach : 0), w0 = (m * wSup + u.moist * Af / 1000) / m;
            const eqOf = (wr) => { const pv = wr * wx.p[i] / (0.622 + wr), al = Math.log(Math.max(1, pv) / 611.2), tdp = 243.12 * al / (17.62 - al);
              const dT = r.thOp - Math.max(T_WATER, tdp + CM.dewMargin); return wm / (dT > 0.5 ? Math.pow(dT / 10, CM.exp) : 0.05); };
            const eq = eqOf(Math.min(W_DEHUM, w0)), eqA = eqOf(w0); // with dehumidified supply air where needed; ceiling alone
            eL.push(eq); eHist[Math.min(CBINS - 1, Math.floor(eq / CBIN))]++;
            eLA.push(eqA); eHistA[Math.min(CBINS - 1, Math.floor(eqA / CBIN))]++; } }
        if (occ[i]) { const m = rho[i] * V * ach, wSup = wx.w[i] + (c.supply === "evap" ? SA.dw[i] * base / ach : 0), wi = (m * wSup + u.moist * Af / 1000) / m; if (wi > wLim) humid++;
          /* cooled run, occupied hours: moisture removed (latent cooling). The cooling air leaves the coil at 13 °C and can
             carry at most W_COIL, so sensible cooling dries the room as a side effect; the room humidity settles where
             ventilation, moisture gains and the coil balance, and anything still above W_DEHUM is removed on top.
             Checked against EnergyPlus ideal loads with a humidistat (25 October 2026). Wh over the hour. */
          if (coolHi) {
            const G0 = u.moist * Af / 1000, mc = q < 0 && r.thAir > 13.5 ? -q * 3.6 / (1.006 * (r.thAir - 13)) : 0; // kg/h
            let w = wi; if (mc > 0) { const we = (m * wSup + G0 + mc * W_COIL) / (m + mc); if (we < wi && wi > W_COIL) w = we; }
            const wf = Math.min(w, W_DEHUM), L = m * (wSup - wf) + G0; // kg/h removed to hold the room at wf
            if (L > 0) { qLsum += L * 2.45e6 / 3600; if (L * 2.45e6 / 3600 > 0.5 * Af) latH++; }
            // 0.13.0: moisture removal at the dew-point limits of the radiant classes (cooled slab, chilled ceiling)
            const L30 = m * (wSup - Math.min(w, w30[i])) + G0, L50 = m * (wSup - Math.min(w, w50[i])) + G0;
            if (L30 > 0) qL30 += L30 * 2.45e6 / 3600; if (L50 > 0) qL50 += L50 * 2.45e6 / 3600; } } // latH: hours with moisture removal above 0.5 W/m² floor
      }
    };
    warmUp((i) => { run(i, false); return [tAir, topPrev]; }); // run-up as EnergyPlus: 1 January repeated until settled
    for (let i = 0; i < 8760; i++) run(i, true);
    // design peaks (v16): the 99th percentile of the occupied cooling hours, so that a Monday restart does not set the size
    if (cL.length) { cL.sort((a, b) => a[0] - b[0]); const k = cL.length < 100 ? cL.length - 1 : Math.min(cL.length - 1, Math.floor(VR.peak * cL.length)); cPeak = cL[k][0]; cPeakVent = cL[k][1]; }
    ePeak = pctl(eL, VR.peak); ePeakA = pctl(eLA, VR.peak);
    return { top, tair: keepHourly ? tair : null, bdown, achH, bmask, qIntH, winBits: wins.map((x) => [x.id, x.bit]), nWin: wins.length, heat: qHsum / 1000 / Af, cool: qCsum / 1000 / Af, fanH, fanE: fanH * fanW / 1000, fanMask, coolLat: qLsum / 1000 / Af, coolLat30: qL30 / 1000 / Af, coolLat50: qL50 / 1000 / Af, cHist, cPeak, cMax, latH, eHist, ePeak, ePeakMax: eL.length ? Math.max.apply(null, eL) : 0, eHistA, ePeakA, cPeakVent, humid, tmax, zone, shade: shd, dayOpen, nightOpen, gtotOk, ventHeat, vHours };
  }
  // free-running and heating-on, scored under every evaluation
  // ideal cooling in occupied hours to an hourly upper limit set by the page from the comfort model (ctx.coolHi; v6, 27 October
  // 2026: the upper edge of the German annex band, fixed limits for EN 16798-1 and ASHRAE 55, the DIN reference temperature),
  // or to a fixed operative temperature when none is given
  const CBIN = 5, CBINS = 40; // load bins for the cooling-load histogram: 5 W/m² floor wide, the last one open
  const coolArr = (ctx) => ctx.coolHi || ctx._coolArr || (ctx._coolArr = new Float32Array(8760).fill(ctx.coolSet || 26));
  function summary(ctx, x, energy) {
    const o = Object.assign(C.scoreAll(x.top, ctx.occ, ctx.dinMask, ctx.BN, x.fanMask), { humid: x.humid, tmax: Math.round(x.tmax * 10) / 10, dayOpen: x.dayOpen, nightOpen: x.nightOpen, ventHeat: x.ventHeat });
    if (energy) { o.qh = Math.round(x.heat * 10) / 10; o.fanE = Math.round(x.fanE * 100) / 100; o.fanH = x.fanH; o.qcs = Math.round(x.cool * 10) / 10; o.ql = Math.round(x.coolLat * 10) / 10; o.qc = Math.round((x.cool + x.coolLat) * 10) / 10; if (x.coolLat30 != null) { o.ql30 = Math.round(x.coolLat30 * 10) / 10; o.ql50 = Math.round(x.coolLat50 * 10) / 10; }
      if (x.cHist) { o.cHist = Array.from(x.cHist); o.cPeak = Math.round(x.cPeak * 10) / 10; o.latH = x.latH; o.eHist = Array.from(x.eHist); o.ePeak = Math.round(x.ePeak * 10) / 10; o.eHistA = Array.from(x.eHistA); o.ePeakA = Math.round(x.ePeakA * 10) / 10; o.cPeakVent = Math.round(x.cPeakVent * 10) / 10; o.cMax = Math.round(x.cMax * 10) / 10; } } // qc: sensible + latent; cHist: hours of sensible cooling by load
    return o;
  }
  // free-running, heating without cooling, heating and ideal cooling; scored under every evaluation
  function runCombo(ctx, c, only) {
    const out = {};
    if (!only || only === "free") out.free = summary(ctx, simulate(ctx, c, "free"), false);
    if (!only || only === "heat") out.heat = summary(ctx, simulate(ctx, c, "heat"), true);
    if (!only || only === "cool") out.cool = summary(ctx, simulate(ctx, c, { cool: coolArr(ctx), coolFan: ctx.coolHiFan }), true);
    if (out.cool && ctx.enK && !(ctx.enK === 1)) { const e = summary(ctx, simulate(Object.assign({}, ctx, { gainK: ctx.enK }), c, { cool: coolArr(ctx), coolFan: ctx.coolHiFan }), true); out.cool.en = {}; for (const k of EN_KEYS) if (e[k] != null) out.cool.en[k] = e[k]; }
    return out;
  }
  /* DIN 4108-2 summer protection check (v16), with the conditions of clause 8.4.2 only: the standard's gains (100 %
     convective), schedules, base air, heating setpoint, day ventilation up to 3 1/h, night ventilation as designed (2 or
     5 1/h) only with g_tot <= 0.4, blinds by irradiance alone, no fans, no cooling. On the project's weather file the
     result is an indication: the proof uses the 2011 test reference year of the region (8.4.2 c). */
  function runDin(ctx, c) {
    const dctx = Object.assign({}, ctx, { gOcc: null, engineOpt: Object.assign({}, ctx.engineOpt || {}, { fIntC: RV("din.gain.convective") }) });
    const x = simulate(dctx, Object.assign({}, c, { fans: 0 }), "din"), o = { nightCounted: !!(c.nightAch > 0 && x.gtotOk) }, sc = C.scoreAll(x.top, ctx.occ, ctx.dinMask, ctx.BN);
    Object.keys(sc).forEach((k) => { if (k.startsWith("din")) o[k] = sc[k]; }); return o;
  }
  // balanced random designs: each level of each parameter appears about equally often
  function designs(k, seed, levels) {
    let s = seed || 1; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const keys = ["wwr", "opaque", "uglass", "gglass", "mass", "fixed", "shading", "dayAch", "nightAch", "fans", "supply", "roof"], cols = {};
    keys.forEach((key) => { const lv = (levels && levels[key]) || PARAMS[key], arr = []; for (let i = 0; i < k; i++) arr.push(lv[i % lv.length]);
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } cols[key] = arr; });
    const out = []; for (let i = 0; i < k; i++) { const d = {}; keys.forEach((key) => { d[key] = cols[key][i]; }); out.push(d); }
    return out;
  }
  const api = { warmUp, orientThr, energySide, coolParts, coolClassK, DP30, DP50, CBIN, CBINS, USE, OPAQUE, panes, colOf, FIXED, WALL, SUPPLY, ROOF, supplyAir, blindsDown, SHADES, SHADE_LEVELS, SHADE_IRR, PARAMS, SCENARIOS, schedules, context, simulate, runCombo, runDin, T_WATER, FAN_W, designs, shadeOf, zoneParams, humidityRatio, isNorth, shadeSide, achOccOf, pctl, VR, openings, effArea, ventFlow, carbonOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Sweep = api;
})(this);

/* Daylight inside the sweep, by the app's Daylight Assessment Criteria (24 October 2026).
   One job per room type, window-to-wall ratio and outdoor shading: daylight coefficients once (facade A due south,
   sky turned for each orientation), glass computed at visible transmittance 0.70 and scaled to each glass type.
   Unshaded: fixed shading and reveals are geometry, movable blinds are not modelled. Reference plane 0.85 m,
   analysis area = floor minus a 0.5 m band.
   Reading A (EN 17037+): A1 = EN 17037 minimum level on daylight hours; A2 UDA = share of area with 300 to 3000 lx
   for at least 50% of the time base; A3 EXA = share of area above 3000 lx for more than 10% of the time base;
   pass = A1 and A2 and A3; score S (300 lx ramp, 0 above 3000 lx). Time base: daylight hours for dwellings,
   8:00 to 18:00 for office and school. Practice preset: 200 to 2000 lx, 60% of hours over 60% of the area.
   Reading B: EN 17037 levels on daylight hours. Reading C: LEED v4.1 sDA 300/50 and ASE 1000,250 on 8:00 to 18:00. */
(function (root) {
  "use strict";
  const DL = root.Daylight || require("./daylight.js"), Z = root.SweepZone, S = root.Sweep || require("./sweep2.js");
  const TAU0 = 0.70;
  // visible transmittance by window U (double or triple glazing) and g value (register dl.tv)
  const TV = Object.assign({}, (root.Register || require("./register.js")).val("dl.tv"));
  const tvKey = (u, g) => (u >= 1 ? "d" : "t") + Math.round(g * 100);
  const REFL = { floor: 0.2, wall: 0.5, ceiling: 0.7, ext: 0.3, revealIn: 0.5 };
  const FAST = { raysSensor: 32, raysPatch: 16, patchSize: 0.4 };
  function sensors(W, D, spacing, border, z) {
    spacing = spacing || 0.5; border = border == null ? 0.5 : border; z = z || 0.85;
    const nx = Math.max(2, Math.round((W - 2 * border) / spacing) + 1), ny = Math.max(2, Math.round((D - 2 * border) / spacing) + 1), out = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push([border + (W - 2 * border) * i / (nx - 1), border + (D - 2 * border) * j / (ny - 1), z]);
    return out;
  }
  function room(ctx, scenario, wwr, fixedKey) {
    const dims = ctx.dims || ctx.use.dims, W = dims[0], D = dims[1], H = dims[2], fx = S.FIXED[fixedKey], wall = ctx.wall || S.WALL;
    const walls = scenario === "cellular" ? ["A"] : ["A", "B"];
    const windows = walls.map((k) => { const r = Z.windowRect(k === "A" ? W : D, H, wwr, 0.3); return Object.assign(r, { wall: k, overhang: fx.overhang, fins: fx.fins }); });
    return { W, D, H, az: 180, tau: TAU0, windows, wall: { t: wall.depth, glass: wall.glass }, refl: REFL, sensors: sensors(W, D) };
  }
  const skyCache = {};
  function skyFor(ctx, az, S1) {
    const k = ctx.wx.name + "|" + az;
    if (!skyCache[k]) skyCache[k] = DL.skies(ctx.wx, S1, az - 180);
    return skyCache[k];
  }
  let SKY1 = null;
  const RG = root.Register || require("./register.js"), UDI = RG.val("dl.udi"), LIT = RG.val("dl.light"), BREF = RG.val("dl.blindRef");
  /* hours: daylight (sun above the horizon, from the sky) and the occupied hours of the use, as the thermal runs: DIN 4108-2
     schedule, Monday 1 January (v16 phase 2; until v16 phase 1 daylight used 8:00 to 18:00 on every day). Evaluated once
     on their union. */
  function hourSets(sk, ctx) {
    const u = ctx && ctx.use, o0 = u ? u.occ[0] : 8, o1 = u ? u.occ[1] : 18, wdOnly = u ? u.weekdays : false;
    const all = [], day = [], occ = [];
    for (let i = 0; i < 8760; i++) { const h = i % 24, d = sk.sun[3 * i + 2] > 0, o = h >= o0 && h < o1 && (!wdOnly || ((i / 24) | 0) % 7 < 5) && !(o0 === 0 && o1 === 24); if (d || o) { all.push(i); day.push(d ? 1 : 0); occ.push(o ? 1 : 0); } }
    return { all, day, occ };
  }
  /* metrics from per-sensor hourly illuminance on the union of hours; tb: "day" | "occ" time base for Reading A.
     v16 phase 2: fac (optional) = daylight factor of each hour for blinds as operated; band = useful daylight range of the
     use; light = { lpd, target } for lighting electricity with continuous dimming (offices and schools). */
  function readings(E, Es, nS, H, sc, tb, fac, band, light) {
    band = band || UDI.nonres; let udiN = 0, uLo = 0, uHi = 0, litSum = 0;
    const nH = H.all.length, nDay = H.day.reduce((a, b) => a + b, 0), nOcc = H.occ.reduce((a, b) => a + b, 0);
    const A = tb === "day" ? H.day : H.occ, nA = tb === "day" ? nDay : nOcc;
    let a100 = 0, a300 = 0, a500 = 0, a750 = 0, uda = 0, exa = 0, Ssum = 0, udaP = 0, exaP = 0, sda = 0, ase = 0, f1 = 0, f2 = 0, f3 = 0, f4 = 0;
    for (let s = 0; s < nS; s++) {
      let d100 = 0, d300 = 0, d500 = 0, d750 = 0, ua = 0, ue = 0, sc_ = 0, uaP = 0, ueP = 0, o300 = 0, sun = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0;
      for (let t = 0; t < nH; t++) {
        const e = E[s * nH + t] * sc * (fac ? fac[t] : 1);
        if (light && H.occ[t]) litSum += e >= light.target ? 0 : 1 - e / light.target;
        if (H.day[t]) { if (e >= 100) d100++; if (e >= 300) d300++; if (e >= 500) d500++; if (e >= 750) d750++; }
        if (A[t]) {
          if (e < 100) b1++; else if (e < 300) b2++; else if (e <= 3000) b3++; else b4++;
          if (e < band[0]) uLo++; else if (e <= band[1]) udiN++; else uHi++;
          if (e >= 300 && e <= 3000) ua++; if (e > 3000) ue++;
          sc_ += e < 300 ? e / 300 : e <= 3000 ? 1 : 0;
          if (e >= 200 && e <= 2000) uaP++; if (e > 2000) ueP++;
        }
        if (H.occ[t]) { if (e >= 300) o300++; if (Es[s * nH + t] * sc > 1000) sun++; }
      }
      if (d100 >= 0.5 * nDay) a100++; if (d300 >= 0.5 * nDay) a300++; if (d500 >= 0.5 * nDay) a500++; if (d750 >= 0.5 * nDay) a750++;
      if (ua >= 0.5 * nA) uda++; if (ue > 0.1 * nA) exa++; Ssum += sc_ / nA;
      if (uaP >= 0.6 * nA) udaP++; if (ueP > 0.1 * nA) exaP++;
      if (o300 >= 0.5 * nOcc) sda++; if (sun > 250) ase++;
      f1 += b1 / nA; f2 += b2 / nA; f3 += b3 / nA; f4 += b4 / nA;
    }
    const udi = 100 * udiN / (nS * nA), udiLo = 100 * uLo / (nS * nA), udiHi = 100 * uHi / (nS * nA);
    const lightE = light ? light.lpd * litSum / nS / 1000 : 0; // kWh/m²a
    const p = (x) => Math.round(1000 * x / nS) / 10;
    const r = { a100: p(a100), a300: p(a300), a500: p(a500), a750: p(a750), UDA: p(uda), EXA: p(exa), S: Math.round(1000 * Ssum / nS) / 1000,
      UDAp: p(udaP), EXAp: p(exaP), sDA: p(sda), ASE: p(ase), bins: [p(f1), p(f2), p(f3), p(f4)],
      udi: Math.round(10 * udi) / 10, udiLo: Math.round(10 * udiLo) / 10, udiHi: Math.round(10 * udiHi) / 10, band: band.slice(), light: Math.round(100 * lightE) / 100 };
    r.en = r.a750 >= 50 && r.a500 >= 95 ? "high" : r.a500 >= 50 && r.a300 >= 95 ? "medium" : r.a300 >= 50 && r.a100 >= 95 ? "minimum" : "none";
    r.A1 = r.en !== "none"; r.A2 = r.UDA >= 50; r.A3 = r.EXA <= 10; r.passA = r.A1 && r.A2 && r.A3;
    r.grade = r.A1 && r.A3 ? (r.UDA >= 80 ? "A" : r.UDA >= 65 ? "B" : r.UDA >= 50 ? "C" : "fail") : "fail";
    r.passP = r.A1 && r.UDAp >= 60 && r.EXAp <= 10;
    r.leed = r.ASE > 10 ? 0 : r.sDA >= 75 ? 3 : r.sDA >= 55 ? 2 : r.sDA >= 40 ? 1 : 0;
    return r;
  }
  // job: {scenario: "cellular"|"corner", wwr, fixed, rot: the building turned from true north, degrees}; returns per orientation index: {tvKey: readings}
  /* job: {scenario: "cellular"|"corner", wwr, fixed}; returns per orientation index: {tvKey: readings without blinds,
     tvKey|interior, tvKey|exterior: readings with blinds as operated}. The hours with blinds down come from a heated run of a
     reference room (register dl.blindRef), so daylight and the thermal runs use the same rule; when down, the blind lets a
     small share through straight and scatters the rest evenly (withBlind). The EN 17037
     minimum (A1) is always read without blinds. */
  const KEEP = ["a100", "a300", "a500", "a750", "en", "A1"];
  /* daylight with blinds lowered for a share f of the windows each hour (decision of 20 November 2026): the light of the
     clear windows times (1 - f (1 - tauDir)), plus f times the blind's diffuse transmittance times the light arriving at
     the blind, re-emitted evenly from the glass (DL coefficient WD). Exterior blind: light just outside the glass, then
     the glass's diffuse transmittance; interior blind: light just inside the glass. A corner room counts both windows
     half when one is down. */
  function withBlind(dc, il, wl, fx, nS, nH) {
    const sh = fx.sh, f = fx.down, E = new Float32Array(nS * nH), Es = new Float32Array(nS * nH), src = sh.outside ? wl.Eout : wl.Ein;
    const tgd = sh.outside ? DL.glassDiffuse(TAU0) : 1, nG = dc.nG;
    for (let t = 0; t < nH; t++) {
      const ft = f[t], keep = 1 - ft * (1 - sh.tauDir);
      for (let k = 0; k < nS; k++) {
        let ed = 0; if (ft > 0) for (let g = 0; g < nG; g++) ed += dc.WD[k * nG + g] * src[g * nH + t];
        E[k * nH + t] = il.E[k * nH + t] * keep + ft * sh.tauDif * tgd * ed; Es[k * nH + t] = il.Es[k * nH + t] * keep;
      }
    }
    return { E, Es };
  }
  // blind hours from a heated run of the reference room with this window, orientation and blind type (same rule as the design runs)
  function blindUse(ctx, scenario, az, wwr, fixed, lv, H) {
    const d = Object.assign({ scenario: scenario === "corner_top" ? "corner" : scenario, azimuth: az, wwr, fixed, shading: lv, fans: 0, supply: "outdoor", roof: "standard" }, BREF);
    const sim = S.simulate(ctx, d, "heat", true), sh = S.shadeOf(ctx, d);
    return { down: Float32Array.from(H.all, (i) => sim.bdown[i] / sim.nWin), sh };
  }
  function job(ctx, j, opt) {
    opt = opt || FAST;
    SKY1 = SKY1 || DL.skyPatches(1);
    const c = room(ctx, j.scenario, j.wwr, j.fixed), nS = c.sensors.length, tb = ctx.useKey === "dwelling" ? "day" : "occ";
    const band = ctx.useKey === "dwelling" ? UDI.res : UDI.nonres, light = ctx.useKey === "dwelling" ? null : { lpd: LIT.lpd, target: LIT.target[ctx.useKey] || 500 };
    const dc = DL.coefficients(c, Object.assign({ sky: SKY1 }, opt)), out = [], nW = c.windows.length;
    for (let a = 0; a < 8; a++) {
      if (j.azs && !j.azs.includes(a)) { out.push(null); continue; } // v16 phase 3.2: only the orientations of the run
      const az = (S.PARAMS.azimuth[a] + (j.rot || 0) + 360) % 360, sk = skyFor(ctx, az, SKY1), H = hourSets(sk, ctx), il = DL.illuminance(dc, sk, H.all), res = {};
      const facOf = (lv) => blindUse(ctx, j.scenario, az, j.wwr, j.fixed, lv, H);
      const fx = { interior: facOf(1), exterior: facOf(2) }, wl = DL.windowLight(dc, sk, H.all), nH = H.all.length;
      for (const tk of Object.keys(TV)) {
        const r0 = readings(il.E, il.Es, nS, H, TV[tk] / TAU0, tb, null, band, light); res[tk] = r0;
        for (const k of ["interior", "exterior"]) { const b = withBlind(dc, il, wl, fx[k], nS, nH); const r = readings(b.E, b.Es, nS, H, TV[tk] / TAU0, tb, null, band, light); KEEP.forEach((x) => { r[x] = r0[x]; }); r.passA = r.A1 && r.A2 && r.A3; res[tk + "|" + k] = r; }
      }
      out.push(res);
    }
    return out;
  }
  // key of the daylight readings for a design: glass, and the blind type of its shading level
  const dlKey = (ctx, dz) => { const t = tvKey(dz.uglass, dz.gglass), k = dz.shading != null ? S.SHADE_LEVELS[ctx.useKey][dz.shading] : "none"; return k && k !== "none" ? t + "|" + k : t; };
  /* per-sensor map for one option at full resolution: share of the hours with useful daylight, in the range of the use and with
     the blinds as operated (blind: "interior", "exterior" or none), so its mean is the useful daylight of the design */
  function floorMap(ctx, scenario, wwr, fixedKey, az, tvk, blind) {
    SKY1 = SKY1 || DL.skyPatches(1);
    const res = ctx.useKey === "dwelling", c = room(ctx, scenario, wwr, fixedKey), nS = c.sensors.length, sk = skyFor(ctx, az, SKY1), H = hourSets(sk, ctx), tb = res ? "day" : "occ", band = res ? UDI.res : UDI.nonres;
    const dc = DL.coefficients(c, { sky: SKY1 }), sc = TV[tvk] / TAU0, nH = H.all.length, A = tb === "day" ? H.day : H.occ, nA = A.reduce((x, y) => x + y, 0); let il = DL.illuminance(dc, sk, H.all);
    if (blind && blind !== "none") il = withBlind(dc, il, DL.windowLight(dc, sk, H.all), blindUse(ctx, scenario, az, wwr, fixedKey, S.SHADE_LEVELS[ctx.useKey].indexOf(blind), H), nS, nH);
    const ua = new Float32Array(nS);
    for (let s = 0; s < nS; s++) { let n = 0; for (let t = 0; t < nH; t++) if (A[t]) { const e = il.E[s * nH + t] * sc; if (e >= band[0] && e <= band[1]) n++; } ua[s] = n / nA; }
    return { room: c, ua, tb };
  }
  const api = { job, floorMap, room, sensors, readings, TV, tvKey, TAU0, dlKey, hourSets, skyFor };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DaySweep = api;
})(typeof window !== "undefined" ? window : globalThis);

/* Scoring of room options by desirability (decision of 24 October 2026).
   Each option has three metrics: daylight score S (0..1, Reading A), passive comfort C (K·h/a or h/a outside the band,
   heated without cooling) and delivered energy E (kWh/m²a, heated and cooled: need ÷ COP for each).
   Desirability per metric, 0..1:
     dS = the chosen daylight measure (0..1) when the chosen minimum is met, else 0
     dC = 1 − C / (2 × limit), clipped to 0..1; options above the limit are marked as falling short
     dE = 1 at or below the target, 0 at or above the upper value, linear between
   Overall D = dS^wS · dC^wC · dE^wE with wS + wC + wE = 1 (weighted geometric mean).
   Also: the Pareto front on (S up, C down, E down), corner picks by the Chebyshev distance to the ideal,
   the ten best and what they share, and the regret of each measure. */
(function (root) {
  "use strict";
  const RG = root.Register || require("./register.js");
  const clip = (x) => Math.max(0, Math.min(1, x));
  function dS(m) { return m.A1 ? clip(m.S) : 0; }
  // comfort: 1 at 0 and 0 at twice the limit; or, when no option of the room type meets the limit, relative to the run:
  // 1 at the lowest overheating found (o.cBest) and 0 at o.cZero (decision of 25 October 2026)
  /* v16 phase 3: absolute scales (register score.shape). Comfort 1 at 0, 0.5 at the limit; energy 1 at or below the target,
     0.5 at the limit. Neither reaches 0, so designs that miss a target are still ranked. */
  function dC(m, o) { return 1 / (1 + Math.max(0, m.C) / Math.max(1e-9, o.limit)); }
  function dE(m, o) { return m.E <= o.target ? 1 : 1 / (1 + (m.E - o.target) / Math.max(1e-9, o.upper - o.target)); }
  /* targets (register rec.rule): o.dlT daylight share 0..1, o.limit comfort, o.upper energy limit, o.dinLim with m.din in
     Germany. Shortfalls as shares of the target; ws the largest, weighted by the priorities (largest weight = 1). */
  function meets(m, o) {
    const req = !!m.A1 && (m.din == null || o.dinLim == null || m.din <= o.dinLim);
    const hOk = m.H == null || o.maxOut == null || m.H <= o.maxOut; // share of occupied hours above the band, where the model has one
    // o.noC: a climate where every design needs cooling; comfort without cooling is then a resilience figure, not a target
    const t = { A1: !!m.A1, din: m.din == null || o.dinLim == null || m.din <= o.dinLim, S: m.S >= o.dlT - 1e-9, C: o.noC ? true : m.C <= o.limit && hOk, E: m.E <= o.upper };
    return Object.assign(t, { req, all: req && t.S && t.C && t.E });
  }
  function shortfall(m, o) {
    const sH = m.H == null || o.maxOut == null ? 0 : Math.max(0, (m.H - o.maxOut) / Math.max(1e-9, o.maxOut));
    const s = [m.A1 ? Math.max(0, (o.dlT - m.S) / Math.max(1e-9, o.dlT)) : 1, o.noC ? 0 : Math.max(0, (m.C - o.limit) / Math.max(1e-9, o.limit), sH), Math.max(0, (m.E - o.upper) / Math.max(1e-9, o.upper))];
    const wm = Math.max(...o.w); return { s, ws: Math.max(...s.map((x, i) => x * o.w[i] / wm)) };
  }
  /* one number to rank by: designs meeting every target in (2, 3] by their score; the others by closeness, in (1, 2] when
     they meet the daylight minimum and DIN 4108-2, in (0, 1] when not */
  function rank(m, o, D) { const t = meets(m, o); if (t.all) return { q: 2 + D, t, ws: 0, s: [0, 0, 0] }; const f = shortfall(m, o); return { q: (t.req ? 1 : 0) + 1 / (1 + f.ws), t, ws: f.ws, s: f.s }; }
  // o: {w:[wS,wC,wE], limit, target, upper}
  function score(m, o) {
    const d = [dS(m), dC(m, o), dE(m, o)], w = o.w;
    let D = 1;
    for (let i = 0; i < 3; i++) { if (w[i] <= 0) continue; if (d[i] <= 0) { D = 0; break; } D *= Math.pow(d[i], w[i]); }
    const k = o.dlT != null ? rank(m, o, D) : null;
    return { d, D, short: m.C > o.limit, q: k ? k.q : D, t: k ? k.t : null, ws: k ? k.ws : 0, s: k ? k.s : null };
  }
  // non-dominated options among those meeting A1: no other option is at least as good on all three and better on one
  function pareto(ms) {
    const c = ms.filter((m) => m.A1), out = [];
    for (const a of c) {
      let dom = false;
      for (const b of c) {
        if (b === a) continue;
        if (b.S >= a.S && b.C <= a.C && b.E <= a.E && (b.S > a.S || b.C < a.C || b.E < a.E)) { dom = true; break; }
      }
      if (!dom) out.push(a);
    }
    return out;
  }
  // corner pick for metric k: smallest largest weighted shortfall (1 − d), weight 0.6 on k and 0.2 on the others
  function corner(rows, k) {
    const w = [0.2, 0.2, 0.2]; w[k] = 0.6;
    let best = null, bv = Infinity;
    for (const r of rows) {
      if (!(r.D > 0)) continue;
      const v = Math.max(w[0] * (1 - r.d[0]), w[1] * (1 - r.d[1]), w[2] * (1 - r.d[2]));
      if (v < bv - 1e-12 || (Math.abs(v - bv) <= 1e-12 && r.D > best.D)) { bv = v; best = r; }
    }
    return best;
  }
  // rows: [{dz, D, ...}] scored. Ten best, and per measure: levels among the ten, and the regret:
  // D of the best option minus the best D reachable with that measure at any other level (from the options evaluated)
  function analyse(rows, measures, n) {
    const ok = rows.filter((r) => r.D > 0).sort((a, b) => b.D - a.D), top = ok.slice(0, n || 10), best = top[0] || null;
    const out = { top, best, measures: [] };
    if (!best) return out;
    for (const p of measures) {
      const levels = [...new Set(top.map((r) => r.dz[p]))];
      const alt = {};
      for (const r of ok) { const lv = r.dz[p]; if (lv === best.dz[p]) continue; if (!alt[lv] || r.D > alt[lv].D) alt[lv] = r; }
      const alts = Object.keys(alt).map((k) => ({ level: alt[k].dz[p], row: alt[k], loss: best.D - alt[k].D })).sort((a, b) => a.loss - b.loss);
      out.measures.push({ p, levels, constant: levels.length === 1, regret: alts.length ? alts[0].loss : null, nextBest: alts[0] || null, alts });
    }
    return out;
  }
  // daylight measures, each 0..1, and minimum levels (decision of 24 October 2026)
  const DLM = {
    UDI: (d) => (d.udi != null ? d.udi : 0) / 100, // v16 phase 2 default: useful daylight share with blinds as operated
    S: (d) => d.S, // useful daylight score of Reading A
    UDA: (d) => d.UDA / 100, // share of floor with 300 to 3,000 lx for at least half the hours
    LEED: (d) => (d.sDA / 100) * (d.ASE > 10 ? 10 / d.ASE : 1), // sDA, reduced in proportion when ASE is above 10%
    EN: (d) => ({ none: 0, minimum: 1 / 3, medium: 2 / 3, high: 1 })[d.en], // EN 17037 level as steps
  };
  const FLOOR = { en: (d) => !!d.A1, enx: (d) => !!(d.A1 && d.A3), none: () => true };
  function daylight(d, measure, floor) { if (!d) return { A1: false, S: 0 }; return { A1: FLOOR[floor || "en"](d), S: DLM[measure || "UDI"](d) }; }
  // daylight answer in words (register score.dl), from the share 0..1
  const DLW = RG.val("score.dl"), dlScale = (use, dlm) => (use === "dwelling" && (dlm || "UDI") === "UDI" ? DLW.res : DLW.nonres);
  const dlWord = (S, use, dlm) => { const p = 100 * S + 1e-9, w = dlm === "EN" ? [33, 66, 99] : dlScale(use, dlm); return p < w[0] ? "not enough" : p < w[1] ? "sufficient" : p < w[2] ? "good" : "very good"; };
  const api = { dS, dC, dE, score, meets, shortfall, rank, dlWord, dlScale, DLW, pareto, corner, analyse, daylight, DLM, FLOOR };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Score = api;
})(typeof window !== "undefined" ? window : globalThis);

/* Search per facade (room type × orientation), run in a worker.
   1. Daylight first: window ratio, outdoor shading and glazing (U and g, which set the light transmittance) are drawn only
      from variants that meet the EN 17037 minimum at this facade; the other measures are balanced at random.
   2. Refinement: rounds of variations (one or two measures changed) of options on the current Pareto front of
      daylight, passive comfort and delivered energy, so that the front fills in whatever the priorities.
   Each option runs two years: heated without cooling (passive comfort) and heated and cooled (energy).
   Also the two steps of the whole-building combination: shared measures fixed, the facade measures searched. */
(function (root) {
  "use strict";
  const S = root.Sweep || require("./sweep2.js"), DS = root.DaySweep || require("./dlsweep.js"), SC = root.Score || require("./score.js");
  const ALL = ["wwr", "fixed", "uglass", "gglass", "opaque", "mass", "shading", "dayAch", "nightAch", "fans", "roof"];
  const GEO = { wwr: 1, fixed: 1, uglass: 1, gglass: 1 };
  const SHARED = ["opaque", "uglass", "gglass", "mass", "roof"], OWN = ["wwr", "fixed", "shading", "dayAch", "nightAch", "fans"];
  // levels allowed for a measure: the strategies chosen in the inputs (all when not given)
  const LV = (o, p) => (o.levels && o.levels[p]) || S.PARAMS[p];
  const keyOf = (dz) => ALL.map((p) => p === "fans" ? dz[p] || 0 : dz[p]).join("|");
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const comfortOf = (heat, key) => { const x = heat[key]; return Array.isArray(x) ? x[0] : x; };
  // metrics of an evaluated option
  function metrics(row, o) {
    const dl = SC.daylight(row.dl, o.dlm, o.floor);
    // v11: ceiling fans raise the upper comfort limit where the standard allows it (o.fanOk); their electricity is added
    const fk = row.dz.fans && o.fanOk ? "_fan" : "";
    // v16 phase 3.2: with o.rk (ranking options from the page) also the share of hours above the band and the DIN estimate
    const rk = o.rk, hx = row.heat[o.key + fk], H = rk && rk.model !== "din" && Array.isArray(hx) ? 100 * hx[3] / rk.nOcc : null, din = rk && rk.dinLim != null ? row.heat["din_" + rk.region] : null;
    // 0.15.0: cooling energy only where the room needs cooling (same rule as the page: DIN 4108-2, or the share above the band)
    const needC = !rk || rk.coolOut == null ? true : rk.dinLim != null ? !(din != null && din <= rk.dinLim)
      : rk.model === "din" ? !(row.heat["dinh_" + rk.region] != null && 100 * row.heat["dinh_" + rk.region] / rk.nOcc <= rk.coolOut) : !(H == null || H <= rk.coolOut);
    return { H, din, A1: dl.A1, S: dl.S, C: comfortOf(row.heat, o.key + fk), E: (o.mode === "heat" ? (row.cool && row.cool.en || row.heat).qh / o.copH + (row.heat.fanE || 0) : S.energySide(row.cool).qh / o.copH + (needC ? S.coolParts(row.cool).e : 0) + (S.energySide(row.cool).fanE || 0)) + (row.heat.lightE || 0) };
  }
  // lighting electricity, kWh/m²a, from the daylight of the design; also for designs simulated before their daylight was known
  const lightIn = (row) => { row.heat.lightE = row.cool.lightE = row.dl && row.dl.light ? row.dl.light : 0; return row; };
  /* The search in steps (1 January 2027). searchSteps and topUpSteps stop before each group of designs and hand out the list of those not simulated yet. The page lets
     all its workers simulate them and puts the results in o.pre; the search then goes on and finds them there. What is simulated and in which order the search
     takes it does not depend on the number of workers, so the result is the same as in one go (search, topUp: used by the tests and the validation). */
  const simRow = (ctx, c) => ({ heat: S.runCombo(ctx, c, "heat").heat, cool: S.runCombo(ctx, c, "cool").cool });
  const drive = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };
  function search(ctx, o) { return drive(searchSteps(ctx, o)); }
  function topUp(ctx, o) { return drive(topUpSteps(ctx, o)); }
  function evaluator(ctx, o) {
    const seen = new Map(), arch = [];
    const dlOf = (dz) => { const t = o.tab[dz.wwr + "|" + dz.fixed]; return t ? t[DS.dlKey(ctx, dz)] || t[DS.tvKey(dz.uglass, dz.gglass)] || null : null; };
    const ev = (dz) => {
      const k = keyOf(dz); if (seen.has(k)) return seen.get(k);
      const c = Object.assign({ scenario: o.scenario, azimuth: o.azimuth, supply: "outdoor" }, dz);
      const x = o.pre && o.pre.get(k) || simRow(ctx, c), row = { dz: Object.assign({}, dz), heat: x.heat, cool: x.cool, dl: dlOf(dz) };
      lightIn(row);
      row.m = metrics(row, o); seen.set(k, row); arch.push(row);
      if (o.onProgress && arch.length % 10 === 0) o.onProgress(arch.length);
      return row;
    };
    return { ev, dlOf, arch, seen };
  }
  // o: {scenario, azimuth, tab, key, limit, copH, copC, nRandom, rounds, perRound, seed, onProgress}
  function* searchSteps(ctx, o) {
    const R = rng(o.seed), E = evaluator(ctx, o), top = o.scenario === "corner_top";
    const meas = ALL.filter((p) => p !== "roof" || top);
    const geos = [];
    for (const w of LV(o, "wwr")) for (const f of LV(o, "fixed")) for (const u of LV(o, "uglass")) for (const g of LV(o, "gglass")) {
      const d = E.dlOf({ wwr: w, fixed: f, uglass: u, gglass: g }); if (d) { const x = SC.daylight(d, o.dlm, o.floor); geos.push({ wwr: w, fixed: f, uglass: u, gglass: g, A1: x.A1, S: x.S }); }
    }
    let pool = geos.filter((x) => x.A1); const noneA1 = !pool.length;
    if (noneA1) pool = geos.slice().sort((a, b) => b.S - a.S).slice(0, 10);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const rest = S.designs(o.nRandom, o.seed, o.levels), first = [];
    for (let i = 0; i < o.nRandom; i++) {
      const g = pool[i % pool.length], r = rest[i];
      first.push({ wwr: g.wwr, fixed: g.fixed, uglass: g.uglass, gglass: g.gglass, opaque: r.opaque, mass: r.mass, shading: r.shading, dayAch: r.dayAch, nightAch: r.nightAch, fans: r.fans || 0, roof: top ? r.roof : "standard" });
    }
    yield first; first.forEach(E.ev);
    const okGeo = (dz) => { const d = E.dlOf(dz); if (!d) return false; if (noneA1) return true; return SC.daylight(d, o.dlm, o.floor).A1; };
    for (let round = 0; round < o.rounds; round++) {
      let front = SC.pareto(E.arch.map((r) => Object.assign({ row: r }, r.m))).map((m) => m.row);
      const inLim = front.filter((r) => r.m.C <= 2 * o.limit); if (inLim.length) front = inLim;
      if (!front.length) front = E.arch.slice();
      const L = [], have = new Set(); let tries = 0;
      while (L.length < o.perRound && tries < o.perRound * 40) {
        tries++;
        const par = front[Math.floor(R() * front.length)], dz = Object.assign({}, par.dz), nCh = R() < 0.7 ? 1 : 2;
        for (let k = 0; k < nCh; k++) { const p = meas[Math.floor(R() * meas.length)], lv = LV(o, p).filter((x) => x !== dz[p]); if (!lv.length) continue; dz[p] = lv[Math.floor(R() * lv.length)]; }
        const k = keyOf(dz); if (E.seen.has(k) || have.has(k) || !okGeo(dz)) continue;
        L.push(dz); have.add(k);
      }
      yield L; L.forEach(E.ev);
    }
    /* Pareto local search (decision of 25 October 2026, after the brute-force benchmark): every single change of every
       design on the front of daylight, overheating and energy is simulated, until the front stops changing; stops at
       o.cap designs (default 5,000) and reports whether the front is complete. */
    const complete = o.pls === false ? true : yield* paretoLocal(E, o, meas, okGeo);
    if (o.rk && o.pls !== false) yield* lowCarbonLocal(E, o, meas, okGeo);
    return { rows: E.arch.map((r) => ({ dz: r.dz, heat: r.heat, cool: r.cool })), noneA1, complete };
  }
  /* v16 phase 3.2: after the front is complete, a local search around the design with the least whole-life carbon among
     those that meet every target, until it stops improving (carbon is not on the front, so the front alone may miss it).
     Every single change is tried, then every pair of changes: with single changes alone the search stopped at 64 instead of 47 kg CO2e/m2 in
     a dwelling in Bologna (validation/search, 1 January 2027). A pair is simulated only if its embodied carbon, known without a simulation, plus
     the operation at the lowest energy found so far stays below the best; the pairs with the least embodied carbon go first. */
  function* lowCarbonLocal(E, o, meas, okGeo) {
    const rk = o.rk, cap = o.cap || 5000, done = new Set(), o0 = { w: rk.pri[0], limit: o.limit, target: rk.target, upper: rk.upper, dlT: rk.dlT, maxOut: rk.maxOut, dinLim: rk.dinLim, noC: rk.noC };
    const emb = (dz) => S.carbonOf(rk.dims, rk.cscen, dz).total, use = (e) => e * rk.grid * rk.years, carb = (r) => r._k != null ? r._k : (r._k = emb(r.dz) + use(r.m.E));
    const isNew = (dz) => !E.seen.has(keyOf(dz)) && okGeo(dz), meets = (r) => SC.meets(r.m, o0).all;
    for (;;) {
      const meet = E.arch.filter(meets); if (!meet.length) return;
      const lo = meet.reduce((b, r) => carb(r) < carb(b) ? r : b, meet[0]), k = keyOf(lo.dz); if (done.has(k)) return; done.add(k);
      let best = carb(lo), eMin = Infinity; for (const r of E.arch) if (r.m.E < eMin) eMin = r.m.E;
      const run = (dz) => { const r = E.ev(dz); if (r.m.E < eMin) eMin = r.m.E; if (meets(r) && carb(r) < best) best = carb(r); }, one = [], two = [];
      for (const p of meas) for (const lv of LV(o, p)) if (lv !== lo.dz[p]) one.push([p, lv]);
      yield one.map(([p, lv]) => Object.assign({}, lo.dz, { [p]: lv })).filter(isNew);
      for (const [p, lv] of one) { const dz = Object.assign({}, lo.dz, { [p]: lv }); if (!isNew(dz)) continue; if (E.arch.length >= cap) return; run(dz); }
      one.forEach(([p, a], i) => { for (let j = i + 1; j < one.length; j++) { const [q, b] = one[j]; if (q === p) continue; const dz = Object.assign({}, lo.dz, { [p]: a, [q]: b }); if (isNew(dz)) two.push({ dz, e: emb(dz) }); } });
      two.sort((x, y) => x.e - y.e);
      const ahead = o.ahead || 1; // the page asks for a few pairs at once; a pair that turns out not to be needed is not used
      for (let i = 0; i < two.length; i++) { const x = two[i]; if (x.e + use(eMin) >= best) break; if (E.arch.length >= cap) return; if (i % ahead === 0) yield two.slice(i, i + ahead).filter((y) => y.e + use(eMin) < best).map((y) => y.dz); run(x.dz); }
    }
  }
  function* paretoLocal(E, o, meas, okGeo) {
    const cap = o.cap || 5000, done = new Set();
    for (;;) {
      let front = SC.pareto(E.arch.map((r) => Object.assign({ row: r }, r.m))).map((m) => m.row).filter((r) => !done.has(keyOf(r.dz)));
      /* v16 phase 3.2: front members far from every target (largest shortfall above rk.prune, register search.prune) are not
         expanded; the front still fills in wherever designs come within reach of the targets */
      if (o.rk && o.rk.prune != null) { const rk = o.rk, o0 = { w: rk.pri[0], limit: o.limit, target: rk.target, upper: rk.upper, dlT: rk.dlT, maxOut: rk.maxOut, dinLim: rk.dinLim, noC: rk.noC };
        // when nothing comes within reach, the bar is relative: twice the smallest largest shortfall found so far
        let m0 = Infinity; for (const r of E.arch) { const x = SC.shortfall(r.m, o0).ws; if (x < m0) m0 = x; }
        const thr = Math.max(rk.prune, 2 * m0); front = front.filter((r) => SC.shortfall(r.m, o0).ws <= thr); }
      if (!front.length) return true;
      const L = [], have = new Set(); // every single change of this round, not simulated yet
      for (const r of front) for (const p of meas) for (const lv of LV(o, p)) { if (lv === r.dz[p] || E.arch.length + L.length >= cap) continue; const dz = Object.assign({}, r.dz, { [p]: lv }), k = keyOf(dz); if (E.seen.has(k) || have.has(k) || !okGeo(dz)) continue; L.push(dz); have.add(k); }
      yield L;
      for (const r of front) {
        done.add(keyOf(r.dz));
        for (const p of meas) for (const lv of LV(o, p)) {
          if (lv === r.dz[p]) continue;
          const dz = Object.assign({}, r.dz, { [p]: lv });
          if (E.seen.has(keyOf(dz)) || !okGeo(dz)) continue;
          if (E.arch.length >= cap) return false;
          E.ev(dz);
        }
      }
    }
  }
  /* Top-up after the daylight measure, minimum or comfort model changed: the designs already simulated are loaded
     (no new runs for them) and Pareto local search completes the front for the new choice. Returns the new designs. */
  function* topUpSteps(ctx, o) {
    const E = evaluator(ctx, o), top = o.scenario === "corner_top"; // v16 phase 3.4: progress reported (refinement)
    const meas = (o.meas || ALL).filter((p) => p !== "roof" || top); // o.meas: only these measures are varied (window refinement)
    o.rows.forEach((x) => { const row = { dz: Object.assign({}, x.dz), heat: x.heat, cool: x.cool, dl: E.dlOf(x.dz) }; if (row.dl) lightIn(row); row.m = metrics(row, o); E.seen.set(keyOf(x.dz), row); E.arch.push(row); });
    const n0 = E.arch.length, anyA1 = E.arch.some((r) => r.m.A1);
    const okGeo = (dz) => { if (!anyA1) return true; return SC.daylight(E.dlOf(dz), o.dlm, o.floor).A1; };
    const complete = yield* paretoLocal(E, Object.assign({}, o, { cap: (o.cap || 5000) + n0 }), meas, okGeo);
    return { rows: E.arch.slice(n0).map((r) => ({ dz: r.dz, heat: r.heat, cool: r.cool })), complete };
  }
  // building step 1: one set of shared measures; each facade's seed designs taken over to it; best per facade
  // o: {scenario, shared:{opaque, uglass, gglass, mass, roof}, facades:[{a, azimuth, tab, seeds:[dz]}], key, limit, copH, copC, w, target, upper}
  function combineSeed(ctx, o) {
    return o.facades.map((f) => {
      const E = evaluator(ctx, Object.assign({}, o, { azimuth: f.azimuth, tab: f.tab, onProgress: null }));
      let best = null;
      f.seeds.forEach((sd) => { const r = E.ev(Object.assign({}, sd, o.shared)); r.s = SC.score(r.m, o); if (!best || r.s.D > best.s.D) best = r; });
      return { a: f.a, best: best ? best.dz : null, D: best ? best.s.D : 0, rows: E.arch.map((r) => ({ dz: r.dz, heat: r.heat, cool: r.cool })) };
    });
  }
  // building step 2: from a start design, change one facade measure at a time while the score improves (two passes)
  function combineRefine(ctx, o) {
    const E = evaluator(ctx, Object.assign({}, o, { onProgress: null }));
    const sc = (dz) => { const r = E.ev(dz); r.s = SC.score(r.m, o); return r; };
    let cur = sc(o.start);
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const p of OWN) for (const lv of LV(o, p)) {
        if (lv === cur.dz[p]) continue;
        const r = sc(Object.assign({}, cur.dz, { [p]: lv }));
        if (r.s.D > cur.s.D + 1e-9) { cur = r; moved = true; }
      }
      if (!moved) break;
    }
    return { a: o.a, best: cur.dz, D: cur.s.D, rows: E.arch.map((r) => ({ dz: r.dz, heat: r.heat, cool: r.cool })) };
  }
  // every single change of one design: each measure at each of its other levels (for like-for-like effects)
  function swaps(ctx, o) {
    const E = evaluator(ctx, Object.assign({}, o, { onProgress: null }));
    ALL.filter((p) => p !== "roof" || o.scenario === "corner_top").forEach((p) => LV(o, p).forEach((lv) => { if (lv !== o.dz[p]) E.ev(Object.assign({}, o.dz, { [p]: lv })); }));
    // measures that stand in for each other: both removed together
    [["dayAch", 0, "nightAch", 0], ["shading", 0, "fixed", "none"], ["mass", "medium", "nightAch", 0]].forEach(([p, po, q, qo]) => {
      if (LV(o, p).includes(po) && LV(o, q).includes(qo) && (o.dz[p] !== po || o.dz[q] !== qo)) E.ev(Object.assign({}, o.dz, { [p]: po, [q]: qo })); });
    return { rows: E.arch.map((r) => ({ dz: r.dz, heat: r.heat, cool: r.cool })) };
  }
  const api = { LV, search, topUp, searchSteps, topUpSteps, simRow, combineSeed, combineRefine, swaps, metrics, comfortOf, ALL, SHARED, OWN, GEO, keyOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.FacadeSearch = api;
})(typeof window !== "undefined" ? window : globalThis);

/* Robust choice (decision of 23 December 2026, release 0.24.0): the near-best designs are simulated again with the room used differently
   from the plan, one slip at a time (register rob.slips), and the design whose worst case is mildest is recommended. A case is measured as
   its share of the comfort target: the larger of degree-hours against their limit and hours above the band against the share allowed.
   Used by the page, its workers and validation/robustness. */
(function (root) {
  "use strict";
  const S = root.Sweep, RV = root.Register.val, SL = RV("rob.slips"), TIE = RV("rob.tie"), CAP = RV("rob.cap");
  const KEYS = Object.keys(SL);
  // the slips that can change a design: without night ventilation or blinds there is nothing to leave out, the plan's own result stands
  function applies(dz, k) {
    if (k === "night") return dz.nightAch > 0;
    if (k === "blind") return dz.shading > 0;
    return true;
  }
  const slipsOf = (dz) => KEYS.filter((k) => applies(dz, k));
  // without night ventilation or without blinds a design is another design of the search: its result can be reused. null: a run of its own
  const twin = (dz, k) => (k === "night" ? Object.assign({}, dz, { nightAch: SL.night }) : k === "blind" ? Object.assign({}, dz, { shading: SL.blind }) : null);
  // the heated year of a design under each slip that applies, or under those in only; cache: the context with more heat, kept by the caller
  function run(ctx, c, cache, only) {
    const out = {}; cache = cache || {};
    slipsOf(c).filter((k) => !only || only.includes(k)).forEach((k) => { const t = twin(c, k), cx = t ? ctx : cache.gain || (cache.gain = Object.assign({}, ctx, { _coolArr: null, gainK: SL.gain })); out[k] = S.runCombo(cx, t || c, "heat").heat; });
    return out;
  }
  const severity = (C, H, limit, maxOut) => Math.max(C / Math.max(1, limit), H == null ? 0 : H / Math.max(0.5, maxOut));
  /* up to CAP designs to test: grouped by the building-wide measures and by night ventilation, from each group in turn the one with the
     least overheating as planned. items: { key, group, sev }; first: keys always tested */
  function shortlist(items, first, cap) {
    const n = cap || CAP, out = [], seen = new Set(), G = new Map(), add = (x) => { if (!seen.has(x.key) && out.length < n) { seen.add(x.key); out.push(x.key); } };
    items.filter((x) => (first || []).includes(x.key)).forEach(add);
    items.slice().sort((a, b) => a.sev - b.sev).forEach((x) => { if (!G.has(x.group)) G.set(x.group, []); G.get(x.group).push(x); });
    for (let i = 0; out.length < n; i++) { let any = false; G.forEach((g) => { if (g[i]) { any = true; add(g[i]); } }); if (!any) break; }
    return out;
  }
  const same = (w, m) => w <= m + Math.max(TIE.abs, TIE.rel * m) + 1e-9;
  /* decision of 1 January 2027: the best design as planned is kept when it passes every case (worst 1 or below). Otherwise the mildest worst case; cases about as mild (register rob.tie) count as equal: then the plan's best design if it is among them, else the least whole-life carbon.
     list: { worst, co2, plan } */
  function pick(list) {
    if (!list.length) return null; const p = list.find((x) => x.plan && x.pass !== false && x.worst <= 1 + 1e-9); if (p) return p; // pass: false where worst is a mean over rooms
    const m = Math.min(...list.map((x) => x.worst)), t = list.filter((x) => same(x.worst, m));
    return t.find((x) => x.plan) || t.reduce((b, x) => (x.co2 < b.co2 - 1e-9 ? x : b), t[0]);
  }
  // near the best: same tier (meets every target / the requirements / neither) and at most tol below in score within the tier
  const near = (q, tier, q0, tier0, tol) => tier === tier0 && q - tier >= (1 - tol) * (q0 - tier0) - 1e-9;
  const api = { KEYS, applies, slipsOf, twin, run, severity, shortlist, pick, near, same };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Robust = api;
})(this);


let ctx=null,M0=null,ctxF=null,ctxP=null,ctxS={};
/* v16 phase 3: scenario contexts. clim: the run's weather at the scenario's warming level (sent as wxF), comfort band and
   cooling limit recomputed on it; poor: half the blind hours (night ventilation is switched off in the design itself) */
const mkF=()=>{const m=M0,w=m.wxF;Object.assign(w,Geo.solarPosition(w.lat,w.lon,w.tz));const c=Sweep.context(w,m.use,{dims:m.dims,wallDepth:m.wall,coolSet:m.coolSet,coolHi:m.coolHi,coolHiFan:m.coolHiFan,gainOcc:m.gainOcc,enDe:m.enDe,fanW:m.fanW,blindCtl:m.blindCtl,blindRule:m.blindRule,blinds:m.blinds});
 if(m.coolNa){c.coolHi=Float32Array.from(c.BN.B['na_'+m.coolNa].hi);c._coolArr=null;if(m.coolHiFan){const o=new Float32Array(8760);for(let i=0;i<8760;i++)o[i]=c.coolHi[i]+Comfort.FAN_DT>=25?c.coolHi[i]+Comfort.FAN_DT:c.coolHi[i];c.coolHiFan=o;}}return c;};
const two=(c)=>({heat:Sweep.runCombo(ctx,c,'heat').heat,cool:Sweep.runCombo(ctx,c,'cool').cool});
self.onmessage=(e)=>{const m=e.data;
 if(m.type==='init'){const wx=m.wx;Object.assign(wx,Geo.solarPosition(wx.lat,wx.lon,wx.tz));ctx=Sweep.context(wx,m.use,{dims:m.dims,wallDepth:m.wall,coolSet:m.coolSet,coolHi:m.coolHi,coolHiFan:m.coolHiFan,gainOcc:m.gainOcc,enDe:m.enDe,fanW:m.fanW,blindCtl:m.blindCtl,blindRule:m.blindRule,blinds:m.blinds});M0=m;ctxF=null;ctxP=null;ctxS={};postMessage({type:'ready'});}
 else if(m.type==='run'){const out=m.tasks.map(t=>{let r;
   if(t.kind==='dl') r=DaySweep.job(ctx,t.job);
   else if(t.kind==='sims') r=t.list.map((dz)=>FacadeSearch.simRow(ctx,Object.assign({scenario:t.scenario,azimuth:t.azimuth,supply:'outdoor'},dz)));
   else if(t.kind==='swap') r=FacadeSearch.swaps(ctx,t.o);
   else if(t.kind==='din') r=Sweep.runDin(ctx,Object.assign({scenario:t.scenario,azimuth:t.azimuth,supply:'outdoor'},t.dz));
   else if(t.kind==='fmap') r=DaySweep.floorMap(ctx,t.scenario,t.wwr,t.fixed,t.az,t.tvk,t.blind);
   else if(t.kind==='one') r=two(Object.assign({scenario:t.scenario,azimuth:t.azimuth,supply:'outdoor'},t.dz));
   else if(t.kind==='slip') r=Robust.run(ctx,Object.assign({scenario:t.scenario,azimuth:t.azimuth,supply:'outdoor'},t.dz),ctxS,t.ks);
   else if(t.kind==='scen'){const c0=t.sk==='clim'?(ctxF||(ctxF=mkF())):(ctxP||(ctxP=Object.assign({},ctx,{blindHalf:true,_coolArr:null})));const d=Object.assign({scenario:t.scenario,azimuth:t.azimuth,supply:'outdoor'},t.dz);if(t.sk==='poor')d.nightAch=0;r={heat:Sweep.runCombo(c0,d,'heat').heat,cool:Sweep.runCombo(c0,d,'cool').cool};}
   return {id:t.id,kind:t.kind,r};});postMessage({type:'done',out});}
};