// What the solution method is worth: one year of one room with the app's solution along the chains (room/src/core.js) against the plain way to solve the
// equations of EN ISO 52016-1, which sets up the full matrix of all nodes every hour and eliminates it (Gauss, partial pivoting, typed arrays). Same engine, same
// rooms, same process; the plain way is patched into a copy of the built worker. With the convection inside calculated every hour the matrix changes every hour, so no
// inverse can be stored. Every sixth room of thermal/room-types/ (72 rooms), free-running and heated, median of REP after a warm-up. The sums printed must agree.
// Output: WORK/performance/solver.json
const fs = require('fs'), path = require('path'), P = require('../lib/paths.js'), OUT = path.join(P.WORK, 'performance'), DIR = path.join(OUT, 'build_full');
fs.mkdirSync(DIR, { recursive: true });
const B = path.join(__dirname, '../../room/build'); let src = fs.readFileSync(path.join(B, 'worker.js'), 'utf8');
const END = 'S.yA = S.iaa * qa + S.iar * qr; S.yR = S.ira * qa + S.irr * qr;';
if (src.split(END).length !== 2) throw new Error('the engine has changed: adapt the patch');
src = src.replace(END, `{ const he = heRow(bin), A = new Float64Array(N * N), Y = new Float64Array(N * 5), M = 5;
        for (let k = 0; k < N; k++) { A[k * N + k] = capD[k]; Y[k * M] = ea[k]; Y[k * M + 1] = bInt[k]; Y[k * M + 2] = bSol[k]; Y[k * M + 3] = bBeam[k]; Y[k * M + 4] = bFix[k]; }
        for (let j = 0; j < nE; j++) { const b = b0[j], m = bm[j], h = S.hA[j], r = S.hR[j]; A[b * N + b] += he[j];
          for (let k = b + 1; k <= m; k++) { const g = lo[k]; A[k * N + k] += g; A[(k - 1) * N + k - 1] += g; A[k * N + k - 1] -= g; A[(k - 1) * N + k] -= g; }
          A[m * N + m] += h + r; A[m * N + ia] -= h; A[ia * N + m] -= h; A[ia * N + ia] += h; for (let q = 0; q < nE; q++) A[m * N + bm[q]] -= r * wA[q]; }
        for (let c = 0; c < N; c++) { let p = c, mx = A[c * N + c]; if (mx < 0) mx = -mx; for (let r = c + 1; r < N; r++) { let v = A[r * N + c]; if (v < 0) v = -v; if (v > mx) { mx = v; p = r; } }
          if (p !== c) { for (let k = c; k < N; k++) { const t = A[c * N + k]; A[c * N + k] = A[p * N + k]; A[p * N + k] = t; } for (let k = 0; k < M; k++) { const t = Y[c * M + k]; Y[c * M + k] = Y[p * M + k]; Y[p * M + k] = t; } }
          const d = A[c * N + c]; for (let r = c + 1; r < N; r++) { const f = A[r * N + c] / d; if (!f) continue; for (let k = c; k < N; k++) A[r * N + k] -= f * A[c * N + k]; for (let k = 0; k < M; k++) Y[r * M + k] -= f * Y[c * M + k]; } }
        for (let c = N - 1; c >= 0; c--) { const d = A[c * N + c]; for (let k = 0; k < M; k++) { let s = Y[c * M + k]; for (let q = c + 1; q < N; q++) s -= A[c * N + q] * Y[q * M + k]; Y[c * M + k] = s / d; } }
        const R = (k) => { let s = 0; for (let j = 0; j < nE; j++) s += wA[j] * Y[bm[j] * M + k]; return s; }, a = ia * M;
        S.uA = Y[a]; S.iA = Y[a + 1]; S.sA = Y[a + 2]; S.bA = Y[a + 3]; S.yA = Y[a + 4]; S.uR = R(0); S.iR = R(1); S.sR = R(2); S.bR = R(3); S.yR = R(4); }`);
fs.writeFileSync(path.join(DIR, 'worker.js'), src);
const CITY = { mannheim: 'Mannheim', bologna: 'Bologna', san_francisco: 'San Francisco', phoenix: 'Phoenix', dubai: 'Dubai', ho_chi_minh_city: 'Ho Chi Minh City' };
const CASES = JSON.parse(fs.readFileSync(path.join(P.WORK, 'room_types', 'cases.json'))).filter((_, i) => i % 6 === (i / 72 | 0) % 6), REP = +(process.env.REP || 5);
const now = () => Number(process.hrtime.bigint()) / 1e6, med = (a) => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const run = (build, opt) => { process.env.RDG_BUILD = build; delete require.cache[require.resolve('../lib/app.js')]; const { S, wx } = require('../lib/app.js'), ctxs = {}, t = []; let sum = 0;
  for (const c of CASES) { const k = c.wx + c.use, ctx = ctxs[k] || (ctxs[k] = Object.assign(S.context(wx(CITY[c.wx]), c.use, {}), { engineOpt: opt })), d = Object.assign({ scenario: c.scenario, azimuth: c.az }, c.design);
    for (const m of ['free', 'heat']) { S.simulate(ctx, d, m, false); const r = []; for (let q = 0; q < REP; q++) { const a = now(), x = S.simulate(ctx, d, m, false); r.push(now() - a); if (!q) sum += x.heat + x.tmax; } t.push(med(r)); } }
  return { median: med(t), p10: t.slice().sort((a, b) => a - b)[Math.floor(0.1 * t.length)], p90: t.slice().sort((a, b) => a - b)[Math.floor(0.9 * t.length)], check: sum }; };
const ISO = { wind: null, fw: 0.9, skySplit: false, skyShade: false, solOnWindows: true, hci: 'iso' };
const r = { rooms: CASES.length, rep: REP, cpu: require('os').cpus()[0].model, chains: run(B, {}), written: run(B, ISO), full: run(DIR, {}) };
fs.writeFileSync(path.join(OUT, 'solver.json'), JSON.stringify(r, null, 1)); console.log(r);
