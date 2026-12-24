/* Micro Clima analysis: occupancy masks, indicators, main and single-change effects, recommendations.
   Works on stored hourly UTCI (x10, Int16) per scenario. No simulation here: everything is a filter or an average. */
(function (root) {
  "use strict";
  const MC = root.MC || (typeof require !== "undefined" ? require("./engine.js") : null);
  const TH = [-40, -27, -13, 0, 9, 26, 32, 38, 46];
  const CATS = ["Extreme cold stress", "Very strong cold stress", "Strong cold stress", "Moderate cold stress", "Slight cold stress", "No thermal stress",
    "Moderate heat stress", "Strong heat stress", "Very strong heat stress", "Extreme heat stress"];
  // classes share band edges with the acceptable band: 9 and 26 belong to "no thermal stress", heat classes start above 26
  const cat = (u) => u < 9 ? (u < -40 ? 0 : u < -27 ? 1 : u < -13 ? 2 : u < 0 ? 3 : 4) : u <= 26 ? 5 : u <= 32 ? 6 : u <= 38 ? 7 : u <= 46 ? 8 : 9;
  const dist = (u) => (u < 9 ? 9 - u : u > 26 ? u - 26 : 0); // K outside the no-thermal-stress band
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const SEASONS = [{ id: "djf", name: "Dec to Feb", m: [11, 0, 1] }, { id: "mam", name: "Mar to May", m: [2, 3, 4] }, { id: "jja", name: "Jun to Aug", m: [5, 6, 7] }, { id: "son", name: "Sep to Nov", m: [8, 9, 10] }];
  const USES = {
    cafe: { name: "Café or restaurant terrace", noun: "the terrace", h0: 11, h1: 22, weekdays: false, months: "all", seated: true },
    seat: { name: "Outdoor seating, residential", noun: "the seating area", h0: 8, h1: 21, weekdays: false, months: "all", seated: true },
    school: { name: "Schoolyard", noun: "the schoolyard", h0: 8, h1: 16, weekdays: true, months: "noaug", seated: false },
    plaza: { name: "Public square or plaza", noun: "the square", h0: 8, h1: 22, weekdays: false, months: "all", seated: false },
    route: { name: "Pedestrian route", noun: "the route", h0: 7, h1: 21, weekdays: false, months: "all", seated: false },
    garden: { name: "Garden or recreation", noun: "the garden", h0: 9, h1: 20, weekdays: false, months: "all", seated: true },
    work: { name: "Outdoor work or gathering", noun: "the space", h0: 9, h1: 18, weekdays: true, months: "all", seated: true },
    all: { name: "All hours, all year", noun: "the space", h0: 0, h1: 24, weekdays: false, months: "all", seated: false },
    custom: { name: "Custom", noun: "the space", h0: 8, h1: 20, weekdays: false, months: "all", seated: false }};
  const PARAMS = [{ key: "s", name: "Shading", list: () => MC.SHADING }, { key: "g", name: "Ground surface", list: () => MC.GROUND },
    { key: "w", name: "Wind exposure", list: () => MC.WIND }, { key: "e", name: "Enclosure", list: () => MC.ENCL }];
  const NEGLIGIBLE = 2; // percentage points of occupied hours (reading threshold, a choice)
  const gIdx = (id) => MC.GROUND.findIndex((g) => g.id === id);
  const baseOf = () => ({ s: 0, g: gIdx("asph"), w: 0, e: 0 }); // always the hard plaza
  const keyOf = (o) => o.s + "," + o.g + "," + o.w + "," + o.e;

  function hourMask(P) {
    const m = new Uint8Array(8760);
    for (let i = 0; i < 8760; i++) {
      const h = MC.HOUR[i], inH = P.h0 < P.h1 ? h >= P.h0 && h < P.h1 : h >= P.h0 || h < P.h1;
      m[i] = inH && (!P.weekdays || MC.DAY[i] % 7 < 5) ? 1 : 0;
    }
    return m;
  }
  function monthly(u, hm) {
    const o = { n: new Int32Array(12), acc: new Int32Array(12), heat: new Int32Array(12), cold: new Int32Array(12), h32: new Int32Array(12), h38: new Int32Array(12), c0: new Int32Array(12), sum: new Float64Array(12), cls: new Int32Array(120) };
    for (let i = 0; i < 8760; i++) {
      if (!hm[i]) continue;
      const m = MC.MONTH[i], x = u[i] / 10; o.n[m]++; o.sum[m] += x; o.cls[m * 10 + cat(x)]++;
      if (x > 26) { o.heat[m]++; if (x > 32) { o.h32[m]++; if (x > 38) o.h38[m]++; } } else if (x < 9) { o.cold[m]++; if (x < 0) o.c0[m]++; } else o.acc[m]++;
    }
    return o;
  }
  function sumM(mo, months) {
    const r = { n: 0, acc: 0, heat: 0, cold: 0, h32: 0, h38: 0, c0: 0, sum: 0 };
    for (let m = 0; m < 12; m++) if (months[m]) { r.n += mo.n[m]; r.acc += mo.acc[m]; r.heat += mo.heat[m]; r.cold += mo.cold[m]; r.h32 += mo.h32[m]; r.h38 += mo.h38[m]; r.c0 += mo.c0[m]; r.sum += mo.sum[m]; }
    r.share = r.n ? r.acc / r.n : 0; r.mean = r.n ? r.sum / r.n : NaN;
    return r;
  }
  const seasonMonths = (s) => { const a = new Array(12).fill(false); s.m.forEach((m) => { a[m] = true; }); return a; };

  // responsive shade: for every ground, wind and enclosure, take hour by hour whichever of no shade and deployed shade
  // (fixed canopy) is closer to the no-thermal-stress band. Post-processing of stored runs; ground temperature follows the chosen state.
  function responsive(R) {
    const out = [];
    R.vals.g.forEach((g) => R.vals.w.forEach((w) => R.vals.e.forEach((e) => {
      const a = R.scen[R.key.get(keyOf({ s: 0, g, w, e }))], b = R.scen[R.key.get(keyOf({ s: 1, g, w, e }))];
      if (!a || !b) return;
      const n = 8760, U = new Int16Array(n), US = new Int16Array(n), TM = new Int16Array(n), TMS = new Int16Array(n), TG = new Int16Array(n), on = new Uint8Array(n), onS = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const pick = (ua, ub) => { const da = dist(ua / 10), db = dist(ub / 10); return db < da - 0.05; };
        const p = pick(a.utci[i], b.utci[i]), ps = pick(a.utciS[i], b.utciS[i]);
        U[i] = p ? b.utci[i] : a.utci[i]; TM[i] = p ? b.tmrt[i] : a.tmrt[i]; TG[i] = p ? b.tg[i] : a.tg[i]; on[i] = p ? 1 : 0;
        US[i] = ps ? b.utciS[i] : a.utciS[i]; TMS[i] = ps ? b.tmrtS[i] : a.tmrtS[i]; onS[i] = ps ? 1 : 0;
      }
      out.push({ s: 5, g, w, e, utci: U, utciS: US, tmrt: TM, tmrtS: TMS, tg: TG, deployed: on, deployedS: onS, flags: 0, virtual: true });
    })));
    return out;
  }

  // the whole reading for one set of choices. R = {scen, key, vals}, P = {h0,h1,weekdays,months[12],baseline,seated}
  function analyse(R, P) {
    const hm = hourMask(P), sc = R.scen, F = P.seated ? "utciS" : "utci";
    const hmM = new Uint8Array(8760); for (let i = 0; i < 8760; i++) hmM[i] = hm[i] && P.months[MC.MONTH[i]] ? 1 : 0;
    const idx = (s, g, w, e) => { const k = R.key.get(keyOf({ s, g, w, e })); return k == null ? -1 : k; };
    const mo = sc.map((x) => monthly(x[F], hm));
    const tot = mo.map((m) => sumM(m, P.months));
    const seas = mo.map((m) => SEASONS.map((s) => sumM(m, seasonMonths(s))));
    const base = baseOf(P), bi = idx(base.s, base.g, base.w, base.e);
    const changes = (x) => (x.s !== base.s) + (x.g !== base.g) + (x.w !== base.w) + (x.e !== base.e);
    const order = sc.map((_, i) => i).sort((a, b) => tot[b].acc - tot[a].acc || changes(sc[a]) - changes(sc[b]) || tot[a].heat - tot[b].heat);
    const best = order[0];
    const params = PARAMS.filter((p) => R.vals[p.key].length > 1);
    const main = {};
    params.forEach((p) => {
      const vals = R.vals[p.key];
      const mean = (v, f) => { let s = 0, k = 0; sc.forEach((x, i) => { if (x[p.key] === v) { s += f(i); k++; } }); return k ? s / k : 0; };
      const r = base[p.key];
      main[p.key] = vals.map((v) => ({ v, year: 100 * (mean(v, (i) => tot[i].share) - mean(r, (i) => tot[i].share)),
        heat: mean(v, (i) => tot[i].heat) - mean(r, (i) => tot[i].heat), cold: mean(v, (i) => tot[i].cold) - mean(r, (i) => tot[i].cold),
        h32: mean(v, (i) => tot[i].h32) - mean(r, (i) => tot[i].h32),
        seasons: SEASONS.map((_, k) => 100 * (mean(v, (i) => seas[i][k].share) - mean(r, (i) => seas[i][k].share))) }));
    });
    const singles = [];
    const bsc = sc[best];
    params.forEach((p) => {
      R.vals[p.key].forEach((v) => {
        if (v === base[p.key]) return;
        const o = Object.assign({}, base); o[p.key] = v; const i = idx(o.s, o.g, o.w, o.e); if (i < 0) return;
        const ob = { s: bsc.s, g: bsc.g, w: bsc.w, e: bsc.e }, without = Object.assign({}, ob); without[p.key] = base[p.key];
        const wi = idx(without.s, without.g, without.w, without.e);
        const inBest = ob[p.key] === v && wi >= 0 ? tot[best].acc - tot[wi].acc : null;
        singles.push({ p: p.key, pname: p.name, v, item: p.list()[v], i, dAcc: tot[i].acc - tot[bi].acc, dPts: 100 * (tot[i].share - tot[bi].share),
          dHeat: tot[i].heat - tot[bi].heat, dH32: tot[i].h32 - tot[bi].h32, dCold: tot[i].cold - tot[bi].cold,
          seasons: SEASONS.map((_, k) => 100 * (seas[i][k].share - seas[bi][k].share)), seasonN: seas[bi].map((x) => x.n), inBest });
      });
    });
    const recs = params.map((p) => {
      const opts = singles.filter((x) => x.p === p.key).sort((a, b) => b.dAcc - a.dAcc);
      const top = opts[0];
      if (!top) return null;
      const alts = opts.slice(1).filter((x) => x.dPts > NEGLIGIBLE && top.dPts - x.dPts <= NEGLIGIBLE);
      const bySeason = SEASONS.map((s, k) => { const o = opts.slice().sort((a, b) => b.seasons[k] - a.seasons[k])[0]; return o && o.seasons[k] > NEGLIGIBLE ? o.v : null; });
      return Object.assign({}, top, { alts, bySeason, negligible: top.dPts < NEGLIGIBLE });
    }).filter(Boolean).sort((a, b) => b.dAcc - a.dAcc);
    return { F, hm, hmM, mo, tot, seas, order, best, base, bi, idx, main, singles, recs, params };
  }

  // month x hour grid of mean UTCI and acceptable share, for heat maps
  function grid(u, hm) { // hm: occupied mask, months already applied
    const sum = new Float64Array(288), acc = new Int32Array(288), occ = new Int32Array(288), all = new Int32Array(288);
    for (let i = 0; i < 8760; i++) {
      const k = MC.MONTH[i] * 24 + MC.HOUR[i], x = u[i] / 10; sum[k] += x; all[k]++;
      if (hm[i]) { occ[k]++; if (x >= 9 && x <= 26) acc[k]++; }
    }
    const mean = new Float32Array(288), share = new Float32Array(288);
    for (let k = 0; k < 288; k++) { mean[k] = sum[k] / all[k]; share[k] = occ[k] ? acc[k] / occ[k] : NaN; }
    return { mean, share, occ, acc };
  }
  // comfort-coded change of one hour: 2 became acceptable, 1 improved but still stressed, 0 unchanged, -1 worse, -2 became unacceptable
  function change(ub, us) {
    const d0 = dist(ub), d1 = dist(us);
    if (d0 > 0 && d1 === 0) return 2;
    if (d0 === 0 && d1 > 0) return -2;
    if (d0 === 0 && d1 === 0) return 0;
    return d1 < d0 - 0.5 ? 1 : d1 > d0 + 0.5 ? -1 : 0;
  }

  const A = { TH, CATS, cat, dist, MON, SEASONS, USES, PARAMS, NEGLIGIBLE, gIdx, baseOf, keyOf, hourMask, monthly, sumM, analyse, grid, change, responsive };
  if (typeof module !== "undefined" && module.exports) module.exports = A; else root.MA = A;
})(typeof self !== "undefined" ? self : this);
