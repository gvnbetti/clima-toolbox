const H = require('./h16.js'); const { S, C, wx } = H;
const W = wx('Mannheim'); const ctx = S.context(W, 'office', {}); ctx.coolHi = Float32Array.from(ctx.BN.B.na_II.hi);
const c = { scenario: 'cellular', azimuth: 180, wwr: 0.5, opaque: 'u15', uglass: 0.8, gglass: 0.45, mass: 'medium', fixed: 'none', shading: 2, dayAch: 3, nightAch: 2, fans: 0, supply: 'outdoor', roof: 'standard' };
const t0 = Date.now(); const r = S.runCombo(ctx, c, 'heat').heat, k = S.runCombo(ctx, c, 'cool').cool, d = S.runDin(ctx, c);
console.log('heat run: NA II', r.na_II, 'qh', r.qh, '| cool: qc', k.qc, 'cPeak', k.cPeak, 'cMax', k.cMax, 'ePeak', k.ePeak, '| DIN', d, (Date.now() - t0) + ' ms');
// fails when a result is missing or not a number, or when the south office in Mannheim needs neither heating nor cooling
const nums = [r.na_II, r.qh, k.qc, k.cPeak, k.cMax, k.ePeak].flat().concat(Object.values(d).filter((v) => typeof v === 'number'));
if (!nums.every(Number.isFinite) || !(r.qh > 0) || !(k.qc > 0)) { console.error('smoke test FAILED: a result is missing or not a number'); process.exit(1); }
