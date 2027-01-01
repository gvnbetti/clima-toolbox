/* Clima Budget: the page. Reads the core (core.js, window.BudgetCore), the data (data/reference.js) and the verification
   results (data/verification.js, written by validation/clima-budget/verify.js). */
(function () {
'use strict';
const C = window.BudgetCore;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ok = x => x != null && x !== '' && isFinite(x);
const f0 = x => ok(x) ? Math.round(x).toLocaleString('en-GB') : '';
const f1 = x => ok(x) ? x.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '';
const f2 = x => ok(x) ? x.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
const pct = x => ok(x) ? Math.round(x * 100) + '%' : '';
const KEY = 'clima-budget-v1', Y0 = 2026, Y1 = 2050;
const PARTS = C.PARTS, LAYERS = ['op', ...PARTS];
const NAME = { op: 'Operation', structure: 'Structure', envelope: 'Envelope', mep: 'Building services', interiors: 'Interiors' };
const UCOL = { office: '#7a5aa6', residential: '#f38b3d', retail: '#cb3a2e', education: '#42aaa8', science: '#7cb342', health: '#f2c230', culture: '#8d6876', industry: '#6d3714', parking: '#d8c7a0' };
// every mention of the three papers links to them
const PAPER = { Betti: 'https://journal-buildingscities.org/articles/10.5334/bc.664', Woytowicz: 'https://doi.org/10.1088/1755-1315/1554/1/012121', Forster: 'https://doi.org/10.5194/essd-18-3889-2026' };
const cite = t => esc(t).replace(/Betti et al\.(?: \(2025\)|,? 2025)|Woytowicz et al\.(?: \(2025\)|,? 2025)?|Forster(?: et al\.)?(?: \(2026\)|,? 2026)/g, m => `<a href="${PAPER[m.split(' ')[0]]}" target="_blank" rel="noopener">${m}</a>`);
const MNAME = { ceiling: 'Sector pathway budget', fair: 'Allocated budget' }, MSUB = { ceiling: 'bottom-up, after Betti et al. (2025)', fair: 'top-down, after Woytowicz et al. (2025)' };
// plain colours, not CSS variables: the exported SVG and PNG stand alone, without the page's style sheet
// embodied in greys (graue Energie), operational in blue
const COL = { op: '#3f6bbd', structure: '#4d4d4d', envelope: '#808080', mep: '#adadad', interiors: '#dadada' };
// completion year: three years from now, as the period of operational carbon in Room Clima (decision of 1 January 2027)
const YDEF = Math.min(2050, new Date().getFullYear() + 3);
const EXAMPLE = {
  country: 'de', pname: 'Example project', year: YDEF, est: '', method: 'ceiling', view: 'comp',
  areas: { residential: 9000, office: 3000, education: 1200, parking: 2500 },
  alloc: {}, dset: 'referenced_v0', shares: null, ratios: {}, gfa: 1.2,
  lca: { l_area: 'NFA', l_mode: 'dynamic50', l_a1a3: 420, l_a4: 25, l_a5: 35, l_b61: 160, l_b4: 120, l_c: 30, l_structure: '', l_envelope: '', l_mep: '', l_interiors: '' }
};
const LCA_ROWS = [['l_area', 'Area basis', [['NFA', 'per m² NFA'], ['GFA', 'per m² GFA']]], ['l_mode', 'B6.1 given as', [['dynamic50', 'dynamic, 50 years (CRREM factors)'], ['static50', 'static, 50 years'], ['staticAnnual', 'static, per year']]],
  ['l_a1a3', 'A1 to A3'], ['l_a4', 'A4'], ['l_a5', 'A5'], ['l_b61', 'B6.1'], ['l_b4', 'B4 (outside budget scope)'], ['l_c', 'C1 to C4 (outside budget scope)'],
  ['l_structure', 'Structure, A1 to A5 (optional)'], ['l_envelope', 'Envelope, A1 to A5 (optional)'], ['l_mep', 'MEP, A1 to A5 (optional)'], ['l_interiors', 'Interiors, A1 to A5 (optional)']];
const P_ROWS = [['temp', 'Temperature limit', [['1.5', '1.5 °C'], ['1.7', '1.7 °C'], ['2.0', '2.0 °C']]], ['prob', 'Probability', [['83', '83%'], ['67', '67%'], ['50', '50%']]],
  ['source', 'Global budget source', [['ar6', 'IPCC AR6 minus 250 Gt emitted 2020 to 2025'], ['forster2026', 'Forster et al. (2026), Table 8, from 2026'], ['custom', 'Custom']]], ['rcb_custom', 'Custom budget from 2026, Gt CO₂'],
  ['principle', 'Country share', [['pc', 'Equal per capita'], ['gf', 'Grandfathering (consumption CO₂)'], ['blend', 'Blend of the two']]], ['blend', 'Blend weight on per capita (0 to 1)'],
  ['sector', 'Buildings share of national emissions'],
  ['stock_m2_cap', 'Building stock, m² per person'], ['newbuild', 'New construction, share of stock per year'], ['theta0', 'Embodied share of building emissions, 2025'], ['theta2050', 'Embodied share of building emissions, 2050'], ['phi_new', 'Share of embodied for new build (rest renovation)']];

const D = window.BUDGET_DATA, V = window.BUDGET_VERIFICATION || null;
const useLabel = Object.fromEntries(D.uses.map(u => [u.key, u.label]));
let S;
try { S = { ...structuredClone(EXAMPLE), ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch { S = structuredClone(EXAMPLE); }
for (const [k, v] of Object.entries(S.alloc || {})) if (v === D.allocation.defaults[k]) delete S.alloc[k]; // older versions stored every default
S.method = 'ceiling'; S.view = 'comp'; // the page always opens on the sector pathway budget, by component
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const alloc = () => Object.fromEntries(Object.entries(S.alloc || {}).filter(([, v]) => ok(v) || (typeof v === 'string' && v)));
// the choices that set the allocated budget, shown wherever it is named
const tp = () => { const A = { ...D.allocation.defaults, ...alloc() }; return `+${A.temp} °C; ${A.prob}% probability; ${A.principle === 'blend' ? `Blend, ${Math.round(+A.blend * 100)}% per capita` : PRINC[A.principle] || A.principle}`; };
const PRINC = { pc: 'Equal per capita', gf: 'Grandfathering' };
// what each closed group of the left column is set to
function sums() {
  const A = { ...cdef(), ...alloc() }, us = D.uses.filter(u => S.areas[u.key] > 0);
  $('v_proj').textContent = S.pname || 'No name'; $('v_ctry').textContent = cname(); $('v_est').textContent = ok(S.est) ? `${f0(+S.est)} kg CO₂e/m²` : 'None';
  $('v_area').textContent = us.length ? `${us.map(u => u.label).join(', ')}: ${f0(us.reduce((s, u) => s + +S.areas[u.key], 0))} m²` : 'None yet';
  $('v_alloc').textContent = tp();
  for (const [id, k] of Object.entries(AL)) for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === String(A[k])));
  $('alBlendRow').hidden = A.principle !== 'blend'; $('alBlend').value = A.blend; $('alBlendO').textContent = Math.round(A.blend * 100) + '%';
}
const mname = k => k === 'fair' ? `${MNAME.fair} (${tp()})` : MNAME[k];
const shares = () => { const b = structuredClone(D.discipline_sets[S.dset].shares); if (S.shares?.set === S.dset) Object.assign(b, S.shares.v); return b; };
const regs = () => D.regions?.[S.country] || null;
const region = () => { const r = regs(); return r ? (r.find(q => q.key === S.region) ? S.region : r[0].key) : undefined; };
const cdef = () => C.allocDefaults(D, S.country);
const cname = () => D.countries.find(c => c.key === S.country)?.name || S.country;
const rname = () => regs()?.find(q => q.key === region())?.name;
const place = () => cname() + (rname() ? ', ' + rname() : '');
const proj = (y = S.year) => ({ release: 'v2.1', country: S.country, region: region(), year: y, areas: Object.fromEntries(Object.entries(S.areas).filter(([, a]) => a > 0)), ratios: S.ratios });

// static content
const DEFREG = { us: 'us-camxc-warm-3b-3c', ca: 'ca-ontario' };
function regionUI() {
  const r = regs(); $('regwrap').hidden = !r;
  if (r) { if (!r.find(q => q.key === S.region)) S.region = r.find(q => q.key === DEFREG[S.country])?.key || r[0].key;
    $('reglab').textContent = S.country === 'ca' ? 'Province' : 'Grid region and climate zone';
    $('region').innerHTML = r.map(q => `<option value="${esc(q.key)}">${esc(q.name)}</option>`).join(''); $('region').value = S.region; }
  const c = D.countries.find(q => q.key === S.country), cd = D.country_data[S.country], n = [];
  n.push(`Operational pathway: ${c.op_source}.`);
  if (/CO2 excl/.test(c.op_source)) n.push('CRREM gives North America as CO₂ only, so this operational budget does not include refrigerant gases, which the other countries include.');
  if (D.op_mapping?.[S.country] && c.group === 'North America') n.push('Use mapping to CRREM property types is provisional.');
  n.push(cd?.alloc ? 'Allocated budget uses national floor area data.' : 'Allocated budget uses the German floor area per person, as no national data are given.');
  $('cnote').textContent = n.join(' ');
}
$('dset').innerHTML = Object.entries(D.discipline_sets).map(([k, r]) => `<option value="${esc(k)}">${esc(r.label)}</option>`).join('');
const selOrIn = (id, o) => o ? `<select id="${id}">${o.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>` : `<input id="${id}" type="number" step="any">`;
$('ptab').innerHTML = '<tbody>' + P_ROWS.map(([k, l, o]) => `<tr><td><label for="a_${k}">${esc(l)}</label></td><td>${selOrIn('a_' + k, o)}</td></tr>`).join('') + '</tbody>';
$('ltab').innerHTML = '<thead><tr><th>Project LCA</th><th>kg CO₂e/m²</th></tr></thead><tbody>' + LCA_ROWS.map(([k, l, o]) => `<tr><td><label for="${k}">${esc(l)}</label></td><td>${selOrIn(k, o)}</td></tr>`).join('') + '</tbody>';
$('anotes').innerHTML = Object.values(D.allocation.notes).map(n => `<li>${cite(n)}</li>`).join('') + Object.entries(D.country_data).filter(([, v]) => v.alloc_note).map(([k, v]) => `<li>${esc(D.countries.find(c => c.key === k)?.name || k)}: ${cite(v.alloc_note)} <a href="${esc(v.alloc_ref)}">Source</a></li>`).join('') + '<li>Between uses, embodied follows the factors of the sector pathway budget and operational follows the CRREM intensity of each use relative to the stock.</li><li>Country data: Our World in Data (population 2025; CO₂, consumption CO₂ and GHG excluding land use, 2024).</li>';
$('prov').innerHTML = D.provenance.map(p => `<li><a href="${esc(p.id === 'paper' ? PAPER.Betti : p.ref)}">${esc(p.title)}</a>. <span class="small">${esc(p.used_for)}</span></li>`).join('');

function sideUses() {
  const keys = D.uses.map(u => u.key).filter(k => S.areas[k] > 0 || S.areas[k] === 0);
  $('uses').innerHTML = keys.map(k => `<div class="use"><span id="ul_${k}">${esc(useLabel[k])}</span><input id="a_${k}" data-area="${k}" type="number" min="0" step="10" inputmode="numeric" value="${S.areas[k] || 0}" aria-labelledby="ul_${k}"><button type="button" class="x" data-del="${k}" aria-label="Remove ${esc(useLabel[k])}">×</button></div>`).join('');
  const rest = D.uses.filter(u => !(u.key in S.areas));
  $('adduse').innerHTML = `<option value="">Add a use</option>` + rest.map(u => `<option value="${u.key}">${esc(u.label)}</option>`).join('');
  $('adduse').style.display = rest.length ? '' : 'none';
}
function fill() {
  $('pname').value = S.pname ?? ''; $('country').value = cname(); regionUI(); $('year').value = S.year; $('yrange').value = S.year; $('est').value = S.est ?? ''; $('dset').value = S.dset;
  const dd = cdef(); for (const [k] of P_ROWS) $('a_' + k).value = S.alloc[k] ?? dd[k] ?? '';
  for (const [k] of LCA_ROWS) $(k).value = S.lca[k] ?? '';
  sideUses();
}

// results
let R = {};
function compute() {
  sums(); const p = proj(), sh = shares();
  const res = Object.keys(p.areas).length ? C.projectBudget(D, p) : null;
  const fs0 = res ? C.fairShareBudget(D, p, alloc()) : null;
  const fs = fs0 && !fs0.error ? fs0 : null;
  const series = { ceiling: [], fair: [] };
  if (res) for (let y = Y0; y <= Y1; y++) {
    const c = C.projectBudget(D, proj(y)), f = fs ? C.fairShareBudget(D, proj(y), alloc()) : null;
    const row = r => r ? { year: y, op: r.perM2.op, ...C.subBudgets(r, sh), total: r.perM2.total, u: Object.fromEntries(r.byUse.map(q => [q.use, q.w * q.total])) } : { year: y, op: 0, structure: 0, envelope: 0, mep: 0, interiors: 0, total: 0, u: {} };
    series.ceiling.push(row(c)); series.fair.push(row(f));
  }
  R = { res, fs, fsErr: fs0?.error, series, sh };
}

function figs() {
  const { res, fs } = R; const on = S.method;
  const t = (k, r) => `<button type="button" data-m="${k}" aria-pressed="${on === k}">${MNAME[k]}<b>${r ? f0(r.perM2.total) : 'n/a'}</b><span class="u">kg CO₂e/m²${r ? ', ' + f0(r.absolute_t.total) + ' t in all' : ''}</span><i>${k === 'fair' ? tp() : 'From the 1.5 °C pathways of the building sector'}</i></button>`;
  $('alNote').textContent = fs ? `Now ${f0(fs.perM2.total)} kg CO₂e/m², ${f0(fs.absolute_t.total)} t in all.` : '';
  $('figs').innerHTML = res ? t('ceiling', res) + t('fair', fs) : '<p class="wait">Enter a floor area to see the budget.</p>';
  $('v_comp').setAttribute('aria-pressed', S.view !== 'use'); $('v_use').setAttribute('aria-pressed', S.view === 'use');
  $('headline').textContent = `Completed in ${S.year}`;
  const who = `${(S.pname || 'Project').trim()}, ${place()}`;
  $('ctitle').textContent = `${who}, carbon budget ${S.view === 'use' ? 'by use' : 'by component'}, kg CO₂e/m²`;
  $('csub').textContent = res ? `Bars: every year of completion. At the side: ${S.year}, ${f0((on === 'fair' ? fs : res)?.perM2.total)} kg CO₂e/m², ${f0((on === 'fair' ? fs : res)?.absolute_t.total)} t in all. ${D.uses.filter(u => S.areas[u.key] > 0).map(u => `${u.label} ${f0(S.areas[u.key])} m²`).join(', ')}.` : '';
  $('cstate').innerHTML = `<div class="state">${cite(on === 'fair' ? mname('fair') : MNAME.ceiling + ', after Betti et al. (2025)')}</div>`;
  $('d-uses').querySelector('h3').textContent = `${who}, budget by use in ${S.year}, kg CO₂e/m²`; $('d-lres').querySelector('h3').textContent = `${who}, LCA against the budgets of ${S.year}, kg CO₂e/m²`; $('d-chain').querySelector('h3').textContent = `${place()}, from the global budget to its buildings`;
}

function yScale(max, H, T, B) { return v => T + (1 - v / max) * (H - T - B); }
function ticks(max) { const s = max > 1500 ? 500 : max > 700 ? 200 : max > 300 ? 100 : 50; const t = []; for (let v = 0; v <= max; v += s) t.push(v); return t; }
let MAX = 1;
const layers = () => S.view === 'use' ? D.uses.map(u => u.key).filter(k => R.res?.byUse.some(q => q.use === k)) : LAYERS;
const color = k => S.view === 'use' ? UCOL[k] : COL[k];
const label = k => S.view === 'use' ? useLabel[k] : (k === 'op' ? 'Operation, 50 years' : NAME[k]);
const val = (r, k) => S.view === 'use' ? (r.u[k] || 0) : r[k];
function bars() {
  $('greyblue').textContent = S.view === 'use' ? '' : ' Grey: embodied (graue Energie). Blue: operational.';
  const svg = $('bars'); if (!R.res) { svg.innerHTML = ''; return; }
  const W = svg.clientWidth || 700, H = 360, L = 44, B = 26, T = 22;
  const ser = R.series[S.method];
  MAX = Math.max(...R.series.ceiling.map(r => r.total), ...R.series.fair.map(r => r.total), ok(S.est) ? +S.est : 0) * 1.08 || 1;
  const y = yScale(MAX, H, T, B), n = ser.length, slot = (W - L - 4) / n, bw = Math.max(4, slot * 0.72);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let g = ticks(MAX).map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#c8c8c8"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  g += `<text x="${L}" y="12">kg CO₂e/m² NFA</text>`;
  ser.forEach((r, i) => {
    const x = L + 2 + i * slot + (slot - bw) / 2, sel = r.year === S.year;
    let b = 0, seg = '';
    for (const k of layers()) { const v = val(r, k); if (v > 0) seg += `<rect data-k="${k}" x="${x}" y="${y(b + v)}" width="${bw}" height="${y(b) - y(b + v)}" fill="${color(k)}" stroke="#000"/>`; b += v; }
    g += `<g data-year="${r.year}" style="cursor:pointer" opacity="${sel ? 1 : 0.45}"><rect x="${L + 2 + i * slot}" y="${T}" width="${slot}" height="${H - T - B}" fill="transparent"/>${seg}</g>`;
    if (sel) g += `<text x="${x + bw / 2}" y="${y(r.total) - 9}" text-anchor="middle" class="b">${f0(r.total)}</text>`;
    if (r.year % 5 === 0 || sel) g += `<text x="${Math.min(x + bw / 2, W - 16)}" y="${H - 8}" text-anchor="middle"${sel ? ' class="b"' : ''}>${r.year}</text>`;
  });
  if (ok(S.est)) g += `<line x1="${L}" x2="${W}" y1="${y(+S.est)}" y2="${y(+S.est)}" stroke="#000" stroke-width="2" stroke-dasharray="6 4"/><text x="${W - 2}" y="${y(+S.est) - 5}" text-anchor="end">Your estimate ${f0(+S.est)}</text>`;
  svg.innerHTML = g;
}
let HK = null; // the part under the pointer
function big() {
  // the chosen year as one bar; its parts are written beside it, lined on one side
  const svg = $('big'); if (!R.res) { svg.innerHTML = ''; return; }
  const W = svg.clientWidth || 300, H = 360, T = 22, B = 26, r = R.series[S.method].find(q => q.year === S.year), bw = 72;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const parts = layers().map(k => ({ k, v: val(r, k) })).filter(q => q.v > 0), tot = parts.reduce((s, q) => s + q.v, 0);
  let g = `<text x="0" y="${H - 8}" class="b">${S.year}</text>`;
  if (!(tot > 0)) { svg.innerHTML = g + `<text x="0" y="40">No budget left in this year</text>`; return; }
  const h = H - T - B, row = 36, X = bw + 28, seg = []; let b = 0;
  for (const q of parts) { const y1 = T + h * (1 - (b + q.v) / tot), y0 = T + h * (1 - b / tot); seg.push({ ...q, y1, y0, m: (y0 + y1) / 2 }); b += q.v; }
  // labels from top to bottom, each beside its part, never closer than one row
  const lab = seg.slice().reverse(); let y = T; for (const q of lab) { q.ly = Math.max(y, q.m - row / 2); y = q.ly + row; } y = H - B; for (const q of lab.slice().reverse()) { q.ly = Math.min(q.ly, y - row); y = q.ly; }
  for (const q of seg) g += `<g data-k="${q.k}" opacity="${HK && q.k !== HK ? 0.45 : 1}"><rect x=".5" y="${q.y1.toFixed(1)}" width="${bw}" height="${(q.y0 - q.y1).toFixed(1)}" fill="${color(q.k)}" stroke="#000"/><path d="M${bw + 1} ${q.m.toFixed(1)}H${bw + 10}L${X - 12} ${(q.ly + row / 2).toFixed(1)}H${X - 4}" fill="none" stroke="#000" stroke-width="1"/><text x="${X}" y="${(q.ly + 15).toFixed(1)}" class="b">${esc(label(q.k))}</text><text x="${X}" y="${(q.ly + 30).toFixed(1)}">${f0(q.v)}, ${pct(q.v / tot)}</text></g>`;
  svg.innerHTML = g;
}

// ---- tooltips over the bars and the doughnut ----
const DESC = {
  op: 'Operational emissions from energy use (B6.1), summed over the 50 years after completion with emission factors that fall along the CRREM pathway.',
  structure: 'Foundations, frame, floors and roof structure: upfront embodied emissions, A1 to A5.',
  envelope: 'Facades, windows, roofing and external doors: upfront embodied emissions, A1 to A5.',
  mep: 'Building services (heating, cooling, ventilation, electrical, plumbing, lifts): upfront embodied emissions, A1 to A5.',
  interiors: 'Partitions, finishes, ceilings and fit-out: upfront embodied emissions, A1 to A5.'
};
function tipHTML(year, k) {
  const ser = R.series[S.method], r = ser.find(q => q.year === year); if (!r) return '';
  const v = val(r, k), tot = r.total, area = R.res.area, other = S.method === 'fair' ? 'ceiling' : 'fair';
  const ro = R.series[other].find(q => q.year === year), vo = ro ? val(ro, k) : null;
  let h = `<b>${year} · ${esc(label(k))}</b>${S.method === 'fair' ? `<br><span class="tsub">${mname('fair')}</span>` : ''}<br>${f0(v)} kg CO₂e/m² NFA · ${pct(tot ? v / tot : 0)} of ${f0(tot)}<br>${f0(v * area / 1000)} t CO₂e for ${f0(area)} m²`;
  if (S.view === 'use') {
    const u = R.res.byUse.find(q => q.use === k);
    if (u) h += `<br>${f0(u.area)} m², ${pct(u.w)} of the floor area; ${f0(v / u.w)} kg CO₂e/m² for this use alone`;
  } else h += `<br><span class="tsub">${esc(DESC[k] || '')}</span>`;
  if (vo != null) h += `<br><span class="tsub">${mname(other)}: ${f0(vo)} kg CO₂e/m²</span>`;
  return h;
}
const tip = $('tip');
function showTip(e, html) { if (!html) return hideTip(); tip.innerHTML = html; tip.style.display = 'block'; const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
function hideTip() { tip.style.display = 'none'; }
$('bars').addEventListener('mousemove', e => { const s = e.target.closest('[data-k]'), g = e.target.closest('[data-year]'); if (!g) return hideTip(); showTip(e, s ? tipHTML(+g.dataset.year, s.dataset.k) : `<b>${g.dataset.year}</b><br>${f0(R.series[S.method].find(q => q.year === +g.dataset.year)?.total)} kg CO₂e/m² NFA<br><span class="tsub">Click to choose this completion year</span>`); });
$('bars').addEventListener('mouseleave', hideTip);
$('big').addEventListener('mousemove', e => { const s = e.target.closest('[data-k]'), k = s ? s.dataset.k : null; if (k !== HK) { HK = k; big(); } if (k) showTip(e, tipHTML(S.year, k)); else hideTip(); });
$('big').addEventListener('mouseleave', () => { HK = null; big(); hideTip(); });
const ro = new ResizeObserver(() => { try { bars(); big(); } catch {} }); ro.observe($('bars'));

function basis() {
  const A = { ...D.allocation.defaults, ...alloc() };
  $('basis').innerHTML = cite(S.method === 'ceiling'
    ? 'Sector pathway budget (bottom-up), after the method of Betti et al. (2025): the 1.5 °C pathways of the building sector added together. CRREM v2.05 operational pathway (B6.1, falling emission factors, 50 years from completion) plus SBTi upfront embodied pathway (A1 to A5); about 50% probability, global budget from 2020. A building above it is not aligned with 1.5 °C; a building below it may still not be.'
    : `Allocated budget (top-down), after Woytowicz et al. (2025): the remaining global CO₂ budget for ${A.temp} °C at ${A.prob}% probability (${A.source === 'forster2026' ? 'Forster et al. (2026)' : A.source === 'custom' ? 'custom value' : 'IPCC AR6'}), allocated to the country ${A.principle === 'gf' ? 'by grandfathering' : A.principle === 'blend' ? 'by a blend of per capita and grandfathering' : 'equally per capita'}, ${Math.round(A.sector * 100)}% to buildings, spent with the same reduction rate every year from ${A.start}${R.fs ? ` (${pct(R.fs.allocation.reduction_rate)} per year)` : ''}. Same scope and floor area as the sector pathway budget. ` + (R.fsErr || '')) + (S.method === 'ceiling' ? '' : '<button type="button" class="link" id="alOpen">Change how it is shared out</button>');
  if ($('alOpen')) $('alOpen').onclick = () => { const f = document.querySelector('#aside.folded .foldbtn'); if (f && f.offsetParent) f.click(); $('s_alloc').open = true; $('s_alloc').scrollIntoView({ block: 'nearest' }); $('s_alloc').querySelector('summary').focus(); };
}

function useTable() {
  const { res, fs } = R; if (!res) { $('usetab').innerHTML = ''; return; }
  const q = u => fs?.byUse.find(r => r.use === u);
  $('usetab').innerHTML = `<thead><tr><th>Use</th><th>m² NFA</th><th>Share</th><th>Pathway embodied</th><th>Pathway operational</th><th>Pathway total</th><th>Allocated total</th></tr></thead><tbody>` +
    res.byUse.map(r => `<tr><td>${esc(useLabel[r.use])}</td><td>${f0(r.area)}</td><td>${pct(r.w)}</td><td>${f0(r.emb)}</td><td>${f0(r.op)}</td><td><b>${f0(r.total)}</b></td><td><b>${f0(q(r.use)?.total)}</b></td></tr>`).join('') +
    `<tr><td><b>Project</b></td><td>${f0(res.area)}</td><td>100%</td><td>${f0(res.perM2.emb)}</td><td>${f0(res.perM2.op)}</td><td><b>${f0(res.perM2.total)}</b></td><td><b>${f0(fs?.perM2.total)}</b></td></tr></tbody>`;
}
function chain() {
  const fs = R.fs, a = fs?.allocation, cn = cname();
  const rows = fs ? [['Global CO₂ budget from 2026', `${f0(a.rcb_gt)} Gt CO₂`], [`${cn} share`, `${(a.share * 100).toFixed(3)}%`], ['Per capita / grandfathering share', `${(a.pc * 100).toFixed(3)}% / ${(a.gf * 100).toFixed(3)}%`],
    ['CO₂ share of national GHG', pct(a.fco2)], ['National GHG budget', `${f0(a.national_mt)} Mt CO₂e`], ['Buildings budget', `${f0(a.buildings_mt)} Mt CO₂e`], ['Current building emissions', `${f0(a.current_mt_a)} Mt CO₂e per year`],
    ['Years at current rate', f1(a.years_at_current_rate)], ['Annual reduction, same every year', pct(a.reduction_rate)]] : [['Result', R.fsErr || 'no project area']];
  $('chain').innerHTML = '<thead><tr><th>Derivation</th><th></th></tr></thead><tbody>' + rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('') + '</tbody>';
}
function lca() {
  const { res, fs } = R; if (!res) { $('lres').innerHTML = ''; return; }
  const L = S.lca, n = v => ok(v) ? +v : null;
  const inp = { area_basis: L.l_area, gfa_nfa: S.gfa, a1a3: n(L.l_a1a3), a4: n(L.l_a4), a5: n(L.l_a5), b4: n(L.l_b4), c: n(L.l_c), b61: n(L.l_b61), b61_mode: L.l_mode, parts: { structure: n(L.l_structure), envelope: n(L.l_envelope), mep: n(L.l_mep), interiors: n(L.l_interiors) } };
  const a = C.lcaCheck(D, proj(), res, inp, R.sh), b = fs ? C.lcaCheck(D, proj(), fs, inp, R.sh) : null;
  const st = (c, f) => !c || c.value == null ? '' : c.value > c.budget ? '<span class="fail">above sector pathway budget</span>' : f && c.value <= f.budget ? '<span class="pass">within allocated budget</span>' : 'between allocated and sector pathway budget';
  const row = (nm, c, f) => c && c.value != null ? `<tr><td>${nm}</td><td>${f0(c.value)}</td><td>${f0(c.budget)}</td><td>${f0(f?.budget)}</td><td style="text-align:left">${st(c, f)}</td></tr>` : '';
  $('lres').innerHTML = `<thead><tr><th>Result, kg CO₂e/m²</th><th>Project</th><th>Sector pathway</th><th>Allocated</th><th style="text-align:left">Status</th></tr></thead><tbody>` +
    row('Embodied (A1-A5)', a.emb, b?.emb) + row('Operational (B6.1)', a.op, b?.op) + row('Total', a.total, b?.total) + (a.parts || []).map((p, i) => row(NAME[p.part], p, b?.parts?.[i])).join('') +
    a.outOfScope.map(o => `<tr><td>${esc(o.name)}</td><td>${f0(o.value)}</td><td colspan="3" style="text-align:left" class="small">outside the budget scope, not added</td></tr>`).join('') + '</tbody>';
  $('lnotes').innerHTML = a.notes.map(t => `<p>${cite(t)}</p>`).join('');
}
function ratioTab() {
  const ens = D.ratio_ensemble, rel = D.releases;
  const eo = C.embodied(D, 'v2.1', 'office', S.year);
  const own = u => `<tr><td>${esc(useLabel[u])}</td><td></td><td class="wrap small">Own SBTi curve; factor in ${S.year}</td><td></td><td>${f2(C.embodied(D, 'v2.1', u, S.year) / eo)}</td></tr>`;
  $('rtab').innerHTML = `<thead><tr><th>Use</th><th>Original (DGNB)</th><th style="text-align:left">Sources</th><th>Range</th><th>Factor used</th></tr></thead><tbody><tr><td>Office</td><td>1.00</td><td class="wrap small"><b>Reference</b>: SBTi office curve</td><td></td><td><b>1.00</b></td></tr>` + own('residential') + own('retail') +
    C.DERIVED.map(u => { const e = ens.filter(r => r.use === u), v = S.ratios[u] ?? rel['v2.1'].ratios[u];
      return `<tr><td>${esc(useLabel[u])}</td><td>${rel['v2.0.1'].ratios[u] ? f2(rel['v2.0.1'].ratios[u]) : 'n/a'}</td><td class="wrap small">${e.map(r => `${esc(r.source)} ${f2(r.ratio)}`).join('; ')}</td><td>${e.length ? f2(Math.min(...e.map(r => r.ratio))) + ' to ' + f2(Math.max(...e.map(r => r.ratio))) : ''}</td><td><input data-r="${u}" id="r_${u}" type="number" min="0.1" max="3" step="0.01" value="${v}"></td></tr>`; }).join('') + '</tbody>';
}
function shareTab() {
  const sh = shares();
  const src = D.discipline_sets[S.dset].sources || [];
  const SRC = [[/^LETI/, 'https://www.designingbuildings.co.uk/w/images/8/80/LETI_Embodied_Carbon_Primer.pdf'], [/^WSP/, 'https://www.bristol.gov.uk/files/documents/7622-even06-evidence-base-for-net-zero-building-policy-embodied-carbon-jan-2022/file'], [/^CLF/, 'https://github.com/Life-Cycle-Lab/wblca-benchmark-v2-data']];
  const link = t => { const m = SRC.find(([re]) => re.test(t)); return m ? `<a href="${m[1]}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t); };
  $('stab').innerHTML = `<thead><tr><th>Use</th>${PARTS.map(k => `<th>${NAME[k]}</th>`).join('')}<th style="text-align:left">Sources</th></tr></thead><tbody>` +
    D.uses.map(u => u.key).map(u => `<tr><td>${esc(useLabel[u])}</td>${PARTS.map(k => `<td><input data-u="${u}" data-k="${k}" id="s_${u}_${k}" type="number" min="0" max="1" step="0.01" value="${sh[u][k]}"></td>`).join('')}<td class="wrap small">${src.filter(r => r.use === u).map(r => link(r.source)).join('; ')}</td></tr>`).join('') + '</tbody>';
}
function verTab() {
  if (!V) return;
  $('vsum').textContent = `Verification: ${V.passed} of ${V.total} checks pass`;
  $('vtab').innerHTML = `<thead><tr><th>Check</th><th style="text-align:left">Description</th><th>Result</th><th style="text-align:left">Detail</th></tr></thead><tbody>` +
    V.results.map(r => `<tr><td>${esc(r.id)}</td><td class="wrap">${cite(r.desc)}</td><td class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'Pass' : 'Fail'}</td><td class="wrap small">${cite(r.detail)}</td></tr>`).join('') + '</tbody>';
}

const right = () => { for (const t of document.querySelectorAll('table.t')) for (const r of t.rows) for (const c of [...r.cells].slice(1)) if (!c.style.textAlign && !c.classList.contains('wrap')) c.classList.add('r'); };
function render() {
  compute(); figs(); bars(); big(); basis(); useTable(); chain(); lca(); right();
  $('atot').textContent = f0(Object.values(S.areas).reduce((s, a) => s + (a || 0), 0)) + ' m²';
}
const setYear = y => { S.year = Math.min(Y1, Math.max(Y0, Math.round(+y || YDEF))); $('year').value = S.year; $('yrange').value = S.year; save(); render(); };

// events
$('pname').addEventListener('input', () => { S.pname = $('pname').value; save(); sums(); });
// country picker: searchable list grouped by region
let hits = [], hi = -1;
const GROUPS = ['Europe', 'Asia-Pacific', 'North America'];
function openList(q) {
  q = (q || '').trim().toLowerCase();
  hits = D.countries.filter(c => !q || c.name.toLowerCase().includes(q)).sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.name.localeCompare(b.name));
  hi = hits.length ? Math.max(0, hits.findIndex(c => c.key === S.country)) : -1;
  let g = '', h = '';
  hits.forEach((c, i) => { if (c.group !== g) { g = c.group; h += `<li class="g" role="presentation">${esc(g)}</li>`; } h += `<li role="option" id="co_${i}" data-i="${i}" class="${i === hi ? 'on' : ''}${c.key === S.country ? ' cur' : ''}" aria-selected="${i === hi}">${esc(c.name)}</li>`; });
  $('clist').innerHTML = h || '<li class="g" role="presentation">No country found</li>';
  $('clist').hidden = false; $('country').setAttribute('aria-expanded', 'true'); mark();
}
function mark() {
  for (const li of $('clist').querySelectorAll('[data-i]')) { const on = +li.dataset.i === hi; li.classList.toggle('on', on); li.setAttribute('aria-selected', on); if (on) li.scrollIntoView({ block: 'nearest' }); }
  hi >= 0 ? $('country').setAttribute('aria-activedescendant', 'co_' + hi) : $('country').removeAttribute('aria-activedescendant');
}
function closeList() { $('clist').hidden = true; $('country').setAttribute('aria-expanded', 'false'); $('country').removeAttribute('aria-activedescendant'); }
function choose(c) {
  closeList(); $('country').value = c ? c.name : cname();
  if (c && c.key !== S.country) { S.country = c.key; S.region = undefined; fill(); save(); render(); }
}
$('country').addEventListener('focus', () => { $('country').select(); openList(''); });
$('country').addEventListener('click', () => { if ($('clist').hidden) openList(''); });
$('country').addEventListener('input', () => openList($('country').value));
$('country').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if ($('clist').hidden) return openList(''); if (hits.length) { hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; mark(); } }
  else if (e.key === 'Enter') { e.preventDefault(); if (!$('clist').hidden && hits[hi]) choose(hits[hi]); }
  else if (e.key === 'Escape') { choose(null); }
  else if (e.key === 'Tab' && !$('clist').hidden && hits[hi] && $('country').value.trim() && $('country').value !== cname()) choose(hits[hi]);
});
$('country').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('country')) choose(null); }, 150));
$('clist').addEventListener('pointerdown', e => e.preventDefault());
$('clist').addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) { choose(hits[+li.dataset.i]); $('country').blur(); } });
$('region').addEventListener('change', () => { S.region = $('region').value; save(); render(); });
$('yrange').addEventListener('input', () => setYear($('yrange').value));
$('year').addEventListener('change', () => setYear($('year').value));
$('est').addEventListener('input', () => { S.est = $('est').value === '' ? '' : +$('est').value; save(); bars(); });
$('uses').addEventListener('input', e => { const k = e.target.dataset.area; if (k) { S.areas[k] = Math.max(0, +e.target.value || 0); save(); render(); } });
$('uses').addEventListener('click', e => { const k = e.target.dataset.del; if (k) { delete S.areas[k]; save(); sideUses(); render(); } });
$('adduse').addEventListener('change', e => { const k = e.target.value; if (k) { S.areas[k] = 0; save(); sideUses(); render(); $('a_' + k)?.focus(); } });
$('figs').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { S.method = b.dataset.m; save(); render(); } });
$('v_comp').addEventListener('click', () => { S.view = 'comp'; save(); render(); });
$('v_use').addEventListener('click', () => { S.view = 'use'; save(); render(); });
$('bars').addEventListener('click', e => { const g = e.target.closest('[data-year]'); if (g) setYear(g.dataset.year); });
$('ptab').addEventListener('input', () => { const dd = cdef(); for (const [k] of P_ROWS) { const v = $('a_' + k).value, d = dd[k]; S.alloc[k] = v === '' || String(d) === v ? undefined : (typeof d === 'number' || k === 'rcb_custom') ? +v : v; } save(); render(); });
$('ltab').addEventListener('input', () => { for (const [k, , o] of LCA_ROWS) { const v = $(k).value; S.lca[k] = o ? v : v === '' ? '' : +v; } save(); lca(); right(); });
$('rtab').addEventListener('change', e => { const u = e.target.dataset.r; if (u) { S.ratios[u] = Math.max(0.1, +e.target.value || 1); save(); render(); } });
$('stab').addEventListener('change', e => { const t = e.target; if (!t.dataset.u) return; if (S.shares?.set !== S.dset) S.shares = { set: S.dset, v: {} }; const cur = shares()[t.dataset.u]; cur[t.dataset.k] = Math.max(0, +t.value || 0); S.shares.v[t.dataset.u] = cur; save(); render(); });
$('dset').addEventListener('change', () => { S.dset = $('dset').value; save(); shareTab(); render(); });
// the allocated budget: the main choices in the left column, the same values as in the table of the sheet Allocation
const AL = { alTemp: 'temp', alProb: 'prob', alPrin: 'principle' };
const alSet = (k, v) => { const e = $('a_' + k); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
for (const [id, k] of Object.entries(AL)) $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) alSet(k, b.dataset.v); });
$('alBlend').addEventListener('input', () => alSet('blend', $('alBlend').value));
$('alMore').addEventListener('click', () => { sheet('s-fair'); scrollTo(0, 0); });
$('reset').addEventListener('click', () => { S = structuredClone(EXAMPLE); fill(); save(); ratioTab(); shareTab(); render(); });
$('wipe').addEventListener('click', () => { if (!confirm('Delete the project kept in this browser and show the example?')) return; S = structuredClone(EXAMPLE); fill(); ratioTab(); shareTab(); render(); try { localStorage.removeItem(KEY); } catch {} });
$('areset').addEventListener('click', () => { S.alloc = {}; fill(); save(); render(); });
$('rreset').addEventListener('click', () => { S.ratios = {}; save(); ratioTab(); render(); });
$('sreset').addEventListener('click', () => { S.shares = null; save(); shareTab(); render(); });

if (S.year < Y0) S.year = Y0;
// ---- saving for reports (shared/ui/export.js) ----
const EX = window.ClimaExport;
const sourceLines = () => { const d = new Date(), P = S.method === 'fair' ? 'Allocated budget: ' + tp() + '. ' : ''; return [P + 'Operational pathways: CRREM v2.05 (www.crrem.org), non-commercial use. Embodied pathways: SBTi Buildings. Country data: Our World in Data.', `Clima Budget, Clima Toolbox ${document.documentElement.dataset.release || ''}, climatoolbox.org/budget, ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`]; };
const tableCsv = el => [...el.querySelectorAll('table')].map(t => [...t.rows].map(r => [...r.cells].map(c => { const i = c.querySelector('input, select'); return `"${(i ? (i.selectedOptions ? i.selectedOptions[0].text : i.value) : c.textContent).trim().replace(/"/g, '""')}"`; }).join(',')).join('\n')).join('\n\n');
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-exp]'); if (!b) return; const id = b.dataset.d, el = $('d-' + id), name = EX.name(el.querySelector('h3').textContent.replace(/,/g, '') + (id === 'main' ? ' ' + S.year + (S.method === 'fair' ? ' allocated' : ' sector pathway') : ''));
  try { if (b.dataset.exp === 'csv') EX.download(name + '.csv', new Blob(['\ufeff' + (id === 'main' ? yearsCsv() : tableCsv(el))], { type: 'text/csv;charset=utf-8' })); else await EX.save(b.dataset.exp, el, { name, source: sourceLines() }); climaCount('budget-export-' + b.dataset.exp, 'Budget: chart or table saved as ' + b.dataset.exp.toUpperCase()); } catch (x) { console.error(x); alert(x.message); }
});
function yearsCsv() {
  const q = v => { const t = String(v ?? ''); return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const uses = D.uses.map(u => u.key).filter(k => S.areas[k] > 0);
  const A = { ...D.allocation.defaults, ...S.alloc };
  const head = [['# Clima Budget export'], ['# Project', S.pname || ''], ['# Country', cname()], ['# Region', rname() || ''], ['# Operational pathway', D.countries.find(c => c.key === S.country)?.op_source || ''], ['# Selected completion year', S.year],
    ...uses.map(k => ['# NFA m2', useLabel[k], S.areas[k]]),
    ['# Sector pathway budget', 'bottom-up, after Betti et al. (2025), https://journal-buildingscities.org/articles/10.5334/bc.664, release v2.1'],
    ['# Allocated budget', `top-down, after Woytowicz et al. (2025), https://doi.org/10.1088/1755-1315/1554/1/012121; ${A.temp} C, ${A.prob}% probability, principle ${A.principle}, buildings share ${A.sector}, constant annual reduction from ${A.start}`],
    ['# Units', 'kg CO2e per m2 NFA over 50 years; by-use columns are weighted contributions (NFA share x budget of the use)'], []];
  const cols = ['method', 'year', 'total', 'operations_B6.1', 'structure', 'envelope', 'mep', 'interiors', ...uses.map(k => 'use_' + k)];
  const rows = [];
  for (const m of ['ceiling', 'fair']) for (const r of R.series[m]) rows.push([MNAME[m], r.year, r.total, r.op, r.structure, r.envelope, r.mep, r.interiors, ...uses.map(k => r.u?.[k] ?? '')].map((v, i) => i > 1 && typeof v === 'number' ? v.toFixed(2) : v));
  const txt = [...head, cols, ...rows].map(r => r.map(q).join(',')).join('\n');
  return txt;
}

// ---- guide: the same drawer as the other Clima apps ----
function buildGuide() {
  const G = window.BUDGET_GUIDE || [];
  $('guide').innerHTML = `<div class="ghead"><h2>Guide</h2><button class="btn" id="gclose">Close</button></div><div class="gbody"><nav class="gtoc">${G.filter(s => !s.card).map(s => `<a href="#g-${s.id}" data-goto="${s.id}">${esc(s.t)}</a>`).join('')}</nav>${G.map(s => `<section id="g-${s.id}"${s.card ? ' class="gcard"' : ''}>${s.card ? `<h4>${esc(s.t)}</h4>` : `<h3 class="gch">${esc(s.t)}</h3>`}${s.h}</section>`).join('')}</div>`;
  $('gclose').onclick = closeGuide;
  $('guide').addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) { e.preventDefault(); openGuide(g.dataset.goto); } });
}
function openGuide(id) {
  $('guide').classList.add('open'); $('guide').setAttribute('aria-hidden', 'false'); $('scrim').hidden = false;
  if (id) { const s = $('g-' + id); if (s) { s.scrollIntoView({ block: 'start' }); s.classList.add('flash'); setTimeout(() => s.classList.remove('flash'), 1200); } }
}
function closeGuide() { $('guide').classList.remove('open'); $('guide').setAttribute('aria-hidden', 'true'); $('scrim').hidden = true; }
document.addEventListener('click', e => { const b = e.target.closest('[data-gl]'); if (b) { e.preventDefault(); e.stopPropagation(); openGuide(b.dataset.gl); } }, true);
$('guideBtn').onclick = () => openGuide('what'); $('scrim').onclick = closeGuide;
addEventListener('keydown', e => { if (e.key === 'Escape') closeGuide(); });
buildGuide();
// ---- sheets ----
const SHEETS = [...$('tabs').children].map(b => b.dataset.s);
function sheet(id, top) { for (const k of SHEETS) $(k).hidden = k !== id; for (const b of $('tabs').children) if (b.dataset.s === id) { b.setAttribute('aria-current', 'page'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else b.removeAttribute('aria-current'); if (top) { history.replaceState(null, '', id === 'budget' ? location.pathname : '#' + id); if (innerWidth <= 900) $('tabs').scrollIntoView(); else scrollTo(0, 0); } if (id === 'budget') { bars(); big(); } }
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) sheet(b.dataset.s, true); });
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (SHEETS.includes(k)) sheet(k); });

fill(); ratioTab(); shareTab(); verTab(); render(); sheet(SHEETS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'budget');
})();
