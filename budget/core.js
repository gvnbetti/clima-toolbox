// Clima Budget: calculation core. Pure functions, no DOM. Loaded as a plain script in the browser (window.BudgetCore)
// and with require() in Node (validation/clima-budget/verify.js).
// Method: Betti et al. 2025 (doi 10.5334/bc.664), with the v2.1 corrections; fair-share budget after Woytowicz et al. 2025.
(function (root) {
'use strict';

const N = 50; // reference study period, years
const Y0 = 2015, Y1 = 2050;
const idx = y => Math.min(Math.max(y, Y0), Y1) - Y0;

const DERIVED = ['education', 'science', 'health', 'culture', 'industry', 'parking'];

/** Embodied (upfront A1-A5) budget per m2 for a use and completion year. */
function embodied(D, rel, use, year, ratios) {
  const e = D.embodied_v201;
  if (rel === 'v2.0.1') {
    if (!e[use]) throw new Error(`Use "${use}" is not in release v2.0.1`);
    return e[use][idx(year)];
  }
  const R = D.releases['v2.1'];
  const office = year >= Y1 ? R.office_2050 : e.office[idx(year)];
  if (use === 'office') return office;
  if (use === 'residential' || use === 'retail') return e[use][idx(year)];
  const r = (ratios && ratios[use] != null) ? ratios[use] : R.ratios[use];
  if (r == null) throw new Error(`No ratio for use "${use}"`);
  return office * r;
}

/** 50-year operational sum (B6.1) per m2 for a country, use and completion year. */
function operational(D, rel, country, use, year, opt = {}) {
  const c = (rel !== 'v2.0.1' && D.operational_v205?.[country]) || D.operational_v201[country]; // v2.1: CRREM v2.05 for every country
  if (!c) throw new Error(`Unknown country "${country}"`);
  if (use === 'education') {
    if (rel === 'v2.0.1') throw new Error('Education is not in release v2.0.1');
    const k = opt.eduOpRatio ?? D.releases['v2.1'].education_op_ratio;
    return c.office[idx(year)] * k;
  }
  return c[use][idx(year)];
}

/** Annual CRREM intensity recovered from the 50-year sums: I(y) = OC(y) - OC(y+1) + OC(2050)/50. */
function annualIntensity(D, country, use, t, opt = {}) {
  const u = use === 'education' ? 'office' : use;
  const k = use === 'education' ? (opt.eduOpRatio ?? D.releases['v2.1'].education_op_ratio) : 1;
  const oc = (D.operational_v205?.[country] || D.operational_v201[country])[u];
  const last = oc[Y1 - Y0] / N;
  if (t >= Y1) return last * k;
  const y = Math.max(t, Y0);
  return (oc[idx(y)] - oc[idx(y + 1)] + last) * k;
}

/** Project budget: area-weighted sum over uses. areas = {use: NFA m2}. */
/** Key of the operational series: a sub-national region (US grid region, Canadian province) or the country. */
const opKey = p => p.region || p.country;

function projectBudget(D, p) {
  const rel = p.release || 'v2.1';
  const uses = Object.entries(p.areas || {}).filter(([, a]) => a > 0);
  const A = uses.reduce((s, [, a]) => s + a, 0);
  if (!A) return null;
  const byUse = uses.map(([u, a]) => {
    const emb = embodied(D, rel, u, p.year, p.ratios);
    const op = operational(D, rel, opKey(p), u, p.year, p);
    return { use: u, area: a, w: a / A, emb, op, total: emb + op };
  });
  const sum = f => byUse.reduce((s, r) => s + r.w * r[f], 0);
  const emb = sum('emb'), op = sum('op'), total = emb + op;
  return {
    release: rel, country: p.country, region: p.region || null, year: p.year, area: A, byUse,
    perM2: { emb, op, total },
    absolute_t: { emb: emb * A / 1000, op: op * A / 1000, total: total * A / 1000 },
    perOccupant_t: p.occupants > 0 ? total * A / 1000 / p.occupants : null,
    split: { emb: emb / total, op: op / total },
    flags: p.year < 2025 ? ['Embodied values before 2025 are not SBTi baseline values; origin unconfirmed.'] : []
  };
}

/** Budget for each completion year in [from, to], same brief. */
function timeline(D, p, from = 2020, to = 2050) {
  const out = [];
  for (let y = from; y <= to; y++) { const r = projectBudget(D, { ...p, year: y }); out.push({ year: y, ...r.perM2 }); }
  return out;
}

/** Relative change of the total budget per year of delay, around the completion year. */
function delayPerYear(D, p) {
  const a = projectBudget(D, p).perM2.total, b = projectBudget(D, { ...p, year: p.year + 1 }).perM2.total;
  return b / a - 1;
}

/** Discipline sub-budgets of the embodied budget. shares = {use: {structure, envelope, mep, interiors}}. */
const PARTS = ['structure', 'envelope', 'mep', 'interiors'];
function subBudgets(res, shares) {
  const out = Object.fromEntries(PARTS.map(k => [k, 0]));
  for (const r of res.byUse) {
    const s = shares[r.use];
    if (!s) throw new Error(`No discipline shares for "${r.use}"`);
    const t = PARTS.reduce((a, k) => a + s[k], 0);
    for (const k of PARTS) out[k] += r.w * r.emb * s[k] / t;
  }
  return out;
}

/** Ratio of a dynamic 50-year B6.1 sum to a static one (annual value at completion x 50),
 *  for a building whose emissions fall like the CRREM curve of its use mix. */
function dynamicFactor(D, p) {
  const ws = Object.entries(p.areas).filter(([, a]) => a > 0);
  const A = ws.reduce((s, [, a]) => s + a, 0);
  const I = t => ws.reduce((s, [u, a]) => s + (u === 'parking' ? 0 : a / A * annualIntensity(D, opKey(p), u, t, p)), 0);
  const i0 = I(p.year);
  if (!(i0 > 0)) return null;
  let s = 0; for (let t = p.year; t < p.year + N; t++) s += I(t);
  return s / (N * i0);
}

/** Like-for-like check of a project LCA against the budget.
 *  lca: { area_basis:'NFA'|'GFA', gfa_nfa, a1a3, a4, a5, b4, c, b61, b61_mode:'dynamic50'|'static50'|'staticAnnual', parts:{structure,...} } */
function lcaCheck(D, p, res, lca, shares) {
  const k = lca.area_basis === 'GFA' ? (lca.gfa_nfa || 1) : 1; // per m2 GFA -> per m2 NFA
  const v = x => (x == null || x === '' || isNaN(x)) ? null : Number(x) * k;
  const notes = [];
  const a1a3 = v(lca.a1a3), a4 = v(lca.a4), a5 = v(lca.a5);
  let emb = null;
  if (a1a3 != null) {
    emb = a1a3 + (a4 ?? 0) + (a5 ?? 0);
    if (a4 == null || a5 == null) notes.push('A4 or A5 missing: embodied compared without them, so the result is optimistic.');
  }
  let op = null, f = null;
  const b = v(lca.b61);
  if (b != null) {
    if (lca.b61_mode === 'dynamic50') op = b;
    else {
      f = dynamicFactor(D, p);
      const static50 = lca.b61_mode === 'staticAnnual' ? b * N : b;
      op = f == null ? null : static50 * f;
      notes.push(`Static B6.1 converted to a dynamic 50-year value with factor ${f?.toFixed(3)}, assuming the building decarbonises like the CRREM curve of its use mix. This is an approximation.`);
    }
  }
  const cmp = (val, bud) => val == null ? null : { value: val, budget: bud, ratio: val / bud, status: val <= bud ? 'below ceiling' : 'above ceiling' };
  const outOfScope = [['B4 replacement', v(lca.b4)], ['C1 to C4 end of life', v(lca.c)]].filter(([, x]) => x != null).map(([name, x]) => ({ name, value: x }));
  let parts = null;
  if (lca.parts && shares) {
    const sb = subBudgets(res, shares);
    parts = PARTS.map(kk => ({ part: kk, ...(cmp(v(lca.parts[kk]), sb[kk]) || { value: null, budget: sb[kk] }) }));
  }
  const total = (emb != null && op != null) ? cmp(emb + op, res.perM2.total) : null;
  return { emb: cmp(emb, res.perM2.emb), op: cmp(op, res.perM2.op), total, parts, outOfScope, dynamicFactor: f, notes };
}

/** Log-linear halving period of a series [{year, value}] over [from, to]. */
function halvingPeriod(series, from = 2025, to = 2050) {
  const pts = series.filter(r => r.year >= from && r.year <= to && r.value > 0);
  const n = pts.length, mx = pts.reduce((s, r) => s + r.year, 0) / n, my = pts.reduce((s, r) => s + Math.log(r.value), 0) / n;
  const b = pts.reduce((s, r) => s + (r.year - mx) * (Math.log(r.value) - my), 0) / pts.reduce((s, r) => s + (r.year - mx) ** 2, 0);
  return -Math.log(2) / b;
}

// ---------------------------------------------------------------------------
// Fair-share (alignment) budget: remaining global budget -> country -> buildings -> annual pathway -> per m2.
// Structure after Woytowicz et al. 2025; parameters in D.allocation.defaults, all editable.

/** National and building-sector budget and the annual pathway. a = allocation parameters. */
/** Allocation defaults for a country: global defaults overridden by national values where the data have them. */
function allocDefaults(D, country) {
  return { ...D.allocation.defaults, ...(D.country_data[country]?.alloc || {}) };
}
function allocation(D, country, a0 = {}) {
  const A = { ...allocDefaults(D, country), ...a0 };
  const cd = D.country_data[country], w = D.country_data.world;
  if (!cd) throw new Error(`No country data for "${country}"`);
  let rcb;
  if (A.source === 'custom') rcb = +A.rcb_custom;
  else if (A.source === 'forster2026') rcb = D.allocation.rcb.forster2026.from2026[A.temp]?.[A.prob];
  else rcb = D.allocation.rcb.ar6.from2020[A.temp][A.prob] - (A.emitted ?? D.allocation.emitted_2020_2025_gt);
  if (rcb == null || isNaN(rcb)) return { error: 'No remaining budget for this temperature and probability in the chosen source.' };
  const pc = cd.pop_2025 / w.pop_2025, gf = cd.cons_co2_2024_mt / w.cons_co2_2024_mt;
  const share = A.share_override ?? (A.principle === 'gf' ? gf : A.principle === 'blend' ? gf + (pc - gf) * A.blend : pc);
  const fco2 = A.fco2_override ?? cd.co2_2024_mt / cd.ghg_2024_mt;
  const Bc = Math.max(0, rcb) * 1000 * share / fco2;           // Mt CO2e, national
  const Bb = Bc * A.sector;                                      // Mt CO2e, buildings
  const E0 = cd.ghg_2024_mt * (cd.cons_co2_2024_mt / cd.co2_2024_mt) * A.sector; // Mt CO2e/a, current, consumption-based
  const s = A.start;
  let path, end = null;
  if (A.shape === 'exp') { const k = Bb > 0 ? E0 / Bb : Infinity; path = t => t < s ? E0 : Bb > 0 ? E0 * Math.exp(-k * (t - s + 0.5)) : 0; }
  else { const T = 2 * Bb / E0; end = s + T; path = t => t < s ? E0 : Math.max(0, E0 * (1 - (t - s + 0.5) / T)); }
  const S = t => cd.pop_2025 * A.stock_m2_cap * (1 + A.growth) ** (t - 2021);
  const theta = t => A.theta0 + (A.theta2050 - A.theta0) * Math.min(1, Math.max(0, (t - 2025) / 25));
  const opAvg = t => (1 - theta(t)) * path(t) * 1e9 / S(t);                      // kg/m2a, stock average
  const embNew = t => theta(t) * path(t) * A.phi_new * 1e9 / (A.newbuild * S(t)); // kg/m2 new build, upfront
  return { A, rcb, pc, gf, share, fco2, Bc, Bb, E0, end, path, S, theta, opAvg, embNew };
}

/** Fair-share budget for a project, same structure and uses as the ceiling. */
function fairShareBudget(D, p, a0 = {}) {
  const al = allocation(D, p.country, a0);
  if (al.error) return { error: al.error };
  const A = al.A;
  const uses = Object.entries(p.areas || {}).filter(([, x]) => x > 0);
  const Ar = uses.reduce((s, [, x]) => s + x, 0);
  if (!Ar) return null;
  const y = Math.max(p.year, A.start);
  const I = (u, t) => annualIntensity(D, opKey(p), u, t, p);
  const Is = t => A.stock_res_share * I('residential', t) + (1 - A.stock_res_share) * I('office', t);
  const eo = embodied(D, 'v2.1', 'office', y, p.ratios);
  const rmix = A.new_res_share * embodied(D, 'v2.1', 'residential', y) / eo + (1 - A.new_res_share);
  const byUse = uses.map(([u, x]) => {
    const emb = al.embNew(y) * (embodied(D, 'v2.1', u, y, p.ratios) / eo) / rmix;
    let op = 0;
    if (u !== 'parking') for (let t = y; t < y + N; t++) { const is = Is(t); op += is > 0 ? al.opAvg(t) * I(u, t) / is : 0; }
    return { use: u, area: x, w: x / Ar, emb, op, total: emb + op };
  });
  const sum = f => byUse.reduce((s, r) => s + r.w * r[f], 0);
  const emb = sum('emb'), op = sum('op'), total = emb + op;
  return { area: Ar, byUse, perM2: { emb, op, total }, absolute_t: { emb: emb * Ar / 1000, op: op * Ar / 1000, total: total * Ar / 1000 },
    perOccupant_t: p.occupants > 0 ? total * Ar / 1000 / p.occupants : null,
    allocation: { rcb_gt: al.rcb, share: al.share, pc: al.pc, gf: al.gf, fco2: al.fco2, national_mt: al.Bc, buildings_mt: al.Bb, current_mt_a: al.E0, end_year: al.end, years_at_current_rate: al.Bb / al.E0, reduction_rate: al.Bb > 0 ? 1 - Math.exp(-al.E0 / al.Bb) : 1 },
    flags: p.year < A.start ? [`Fair-share pathway starts in ${A.start}; completion year treated as ${A.start}.`] : [] };
}

/** Fair-share timeline over completion years. */
function fairShareTimeline(D, p, a0, from = 2026, to = 2050) {
  const out = []; for (let y = from; y <= to; y++) { const r = fairShareBudget(D, { ...p, year: y }, a0); out.push({ year: y, ...(r?.perM2 || {}) }); } return out;
}

const API = { N, DERIVED, embodied, operational, annualIntensity, opKey, projectBudget, timeline, delayPerYear, PARTS, subBudgets, dynamicFactor, lcaCheck, halvingPeriod, allocDefaults, allocation, fairShareBudget, fairShareTimeline };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.BudgetCore = API;
})(typeof window !== 'undefined' ? window : globalThis);
