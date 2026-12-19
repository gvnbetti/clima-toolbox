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
const NAME = { op: 'Operations', structure: 'Structure', envelope: 'Envelope', mep: 'MEP', interiors: 'Interiors' };
const UCOL = { office: '#4e79a7', residential: '#f28e2b', retail: '#e15759', education: '#76b7b2', science: '#59a14f', health: '#edc948', culture: '#b07aa1', industry: '#9c755f', parking: '#bab0ac' };
const MNAME = { ceiling: 'Sector pathway budget', fair: 'Allocated budget' }, MSUB = { ceiling: 'bottom-up, after Betti et al. (2025)', fair: 'top-down, after Woytowicz et al. (2025)' };
// plain colours, not CSS variables: the exported SVG and PNG stand alone, without the page's style sheet
const COL = { op: '#3f6f9a', structure: '#b2452c', envelope: '#eb6834', mep: '#e87ba4', interiors: '#eda100' };
const EXAMPLE = {
  country: 'de', pname: 'Example project', year: 2030, est: '', method: 'ceiling', view: 'comp',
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
$('ptab').innerHTML = '<tbody>' + P_ROWS.map(([k, l, o]) => `<tr><td><label for="a_${k}" style="margin:0;color:inherit;font-size:14px">${esc(l)}</label></td><td>${selOrIn('a_' + k, o)}</td></tr>`).join('') + '</tbody>';
$('ltab').innerHTML = '<thead><tr><th>Project LCA</th><th>kg CO₂e/m²</th></tr></thead><tbody>' + LCA_ROWS.map(([k, l, o]) => `<tr><td><label for="${k}" style="margin:0;color:inherit;font-size:14px">${esc(l)}</label></td><td>${selOrIn(k, o)}</td></tr>`).join('') + '</tbody>';
$('anotes').innerHTML = Object.values(D.allocation.notes).map(n => `<li>${esc(n)}</li>`).join('') + Object.entries(D.country_data).filter(([, v]) => v.alloc_note).map(([k, v]) => `<li>${esc(D.countries.find(c => c.key === k)?.name || k)}: ${esc(v.alloc_note)} <a href="${esc(v.alloc_ref)}">Source</a></li>`).join('') + '<li>Between uses, embodied follows the factors of the sector pathway budget and operational follows the CRREM intensity of each use relative to the stock.</li><li>Country data: Our World in Data (population 2025; CO₂, consumption CO₂ and GHG excluding land use, 2024).</li>';
$('prov').innerHTML = D.provenance.map(p => `<li><a href="${esc(p.ref)}">${esc(p.title)}</a>. <span class="small">${esc(p.used_for)}</span></li>`).join('');

function sideUses() {
  const keys = D.uses.map(u => u.key).filter(k => S.areas[k] > 0 || S.areas[k] === 0);
  $('uses').innerHTML = keys.map(k => `<div class="use"><span id="ul_${k}">${esc(useLabel[k])}</span><input id="a_${k}" data-area="${k}" type="number" min="0" step="10" inputmode="numeric" value="${S.areas[k] || 0}" aria-labelledby="ul_${k}"><button type="button" class="x" data-del="${k}" aria-label="Remove ${esc(useLabel[k])}">×</button></div>`).join('');
  const rest = D.uses.filter(u => !(u.key in S.areas));
  $('adduse').innerHTML = `<option value="">Add a use…</option>` + rest.map(u => `<option value="${u.key}">${esc(u.label)}</option>`).join('');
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
  const p = proj(), sh = shares();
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
  const t = (k, r) => `<div class="${on === k ? 'on' : ''}">${MNAME[k]}, ${MSUB[k]}<b>${r ? f0(r.perM2.total) : 'n/a'}</b>kg CO₂e/m² · ${r ? f0(r.absolute_t.total) + ' t' : ''}${k === 'fair' ? `<i class="tp">${tp()}</i>` : ''}</div>`;
  $('figs').innerHTML = res ? t('ceiling', res) + t('fair', fs) : '<div>Enter a floor area to see the budget.</div>';
  $('m_ceiling').setAttribute('aria-pressed', on === 'ceiling'); $('m_fair').setAttribute('aria-pressed', on === 'fair');
  $('v_comp').setAttribute('aria-pressed', S.view !== 'use'); $('v_use').setAttribute('aria-pressed', S.view === 'use');
  $('ctitle').textContent = `${MNAME[S.method]} by completion year${S.view === 'use' ? ', by use' : ', by component'}`;
}

function yScale(max, H, T, B) { return v => T + (1 - v / max) * (H - T - B); }
function ticks(max) { const s = max > 1500 ? 500 : max > 700 ? 200 : max > 300 ? 100 : 50; const t = []; for (let v = 0; v <= max; v += s) t.push(v); return t; }
let MAX = 1;
const layers = () => S.view === 'use' ? D.uses.map(u => u.key).filter(k => R.res?.byUse.some(q => q.use === k)) : LAYERS;
const color = k => S.view === 'use' ? UCOL[k] : COL[k];
const label = k => S.view === 'use' ? useLabel[k] : (k === 'op' ? 'Operations (B6.1)' : NAME[k]);
const val = (r, k) => S.view === 'use' ? (r.u[k] || 0) : r[k];
function bars() {
  const svg = $('bars'); if (!R.res) { svg.innerHTML = ''; return; }
  const W = svg.clientWidth || 700, H = 360, L = 44, B = 26, T = 22;
  const ser = R.series[S.method];
  MAX = Math.max(...R.series.ceiling.map(r => r.total), ...R.series.fair.map(r => r.total), ok(S.est) ? +S.est : 0) * 1.08 || 1;
  const y = yScale(MAX, H, T, B), n = ser.length, slot = (W - L - 4) / n, bw = Math.max(4, slot * 0.72);
  let g = ticks(MAX).map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e9e4"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#5b6663">${v}</text>`).join('');
  g += `<text x="${L}" y="12" font-size="11" fill="#5b6663">kg CO₂e/m² NFA</text>`;
  ser.forEach((r, i) => {
    const x = L + 2 + i * slot + (slot - bw) / 2, sel = r.year === S.year;
    let b = 0, seg = '';
    for (const k of layers()) { const v = val(r, k); if (v > 0) seg += `<rect data-k="${k}" x="${x}" y="${y(b + v)}" width="${bw}" height="${y(b) - y(b + v)}" fill="${color(k)}"/>`; b += v; }
    g += `<g data-year="${r.year}" style="cursor:pointer" opacity="${sel ? 1 : 0.4}"><rect x="${L + 2 + i * slot}" y="${T}" width="${slot}" height="${H - T - B}" fill="transparent"/>${seg}</g>`;
    if (sel) g += `<rect x="${x - 2}" y="${y(r.total) - 2}" width="${bw + 4}" height="${y(0) - y(r.total) + 2}" fill="none" stroke="#18201f" stroke-width="1.5"/><text x="${x + bw / 2}" y="${y(r.total) - 7}" text-anchor="middle" font-size="12" font-weight="700">${f0(r.total)}</text>`;
    if (r.year % 5 === 0 || sel) g += `<text x="${Math.min(x + bw / 2, W - 16)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${sel ? '#18201f' : '#5b6663'}" font-weight="${sel ? 700 : 400}">${r.year}</text>`;
  });
  if (ok(S.est)) g += `<line x1="${L}" x2="${W}" y1="${y(+S.est)}" y2="${y(+S.est)}" stroke="#b2452c" stroke-dasharray="5 4"/><text x="${W - 2}" y="${y(+S.est) - 5}" text-anchor="end" font-size="11" fill="#b2452c">Your estimate ${f0(+S.est)}</text>`;
  svg.innerHTML = g;
}
let HK = null; // the part under the pointer, highlighted in the doughnut
function big() {
  // the selected year as a doughnut: total in the middle, each part labelled with its value and share
  const svg = $('big'); if (!R.res) { svg.innerHTML = ''; return; }
  const W = svg.clientWidth || 300, r = R.series[S.method].find(q => q.year === S.year);
  const parts = layers().map(k => ({ k, v: val(r, k) })).filter(q => q.v > 0), tot = parts.reduce((s, q) => s + q.v, 0);
  const cx = W / 2, cy = 128, R0 = Math.min(96, W / 2 - 14), R1 = R0 * 0.62;
  const hk = parts.some(q => q.k === HK) ? HK : null;
  let g = `<text x="${cx}" y="12" text-anchor="middle" font-size="12" font-weight="600" fill="#18201f">${MNAME[S.method]}, kg CO₂e/m²</text>` + (S.method === 'fair' ? `<text x="${cx}" y="26" text-anchor="middle" font-size="11" fill="#18201f">${tp()}</text>` : '');
  const pt = (a, rr, d = [0, 0]) => [cx + d[0] + rr * Math.sin(a), cy + d[1] - rr * Math.cos(a)];
  let a0 = 0;
  for (const q of parts) {
    const a1 = a0 + 2 * Math.PI * q.v / tot, on = q.k === hk, op = hk && !on ? 0.35 : 1;
    const am = (a0 + a1) / 2, d = on && parts.length > 1 ? [6 * Math.sin(am), -6 * Math.cos(am)] : [0, 0], ro = on ? R0 + 3 : R0;
    if (parts.length === 1) g += `<circle data-k="${q.k}" cx="${cx}" cy="${cy}" r="${(ro + R1) / 2}" fill="none" stroke="${color(q.k)}" stroke-width="${ro - R1}"/>`;
    else {
      const big = a1 - a0 > Math.PI ? 1 : 0, [x0, y0] = pt(a0, ro, d), [x1, y1] = pt(a1, ro, d), [x2, y2] = pt(a1, R1, d), [x3, y3] = pt(a0, R1, d);
      g += `<path data-k="${q.k}" d="M${x0} ${y0}A${ro} ${ro} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${R1} ${R1} 0 ${big} 0 ${x3} ${y3}Z" fill="${color(q.k)}" opacity="${op}" stroke="#fbfbf9" stroke-width="1.5" style="cursor:default;transition:opacity .15s"/>`;
    }
    a0 = a1;
  }
  const hq = parts.find(q => q.k === hk);
  if (hq) g += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="24" font-weight="600" fill="#18201f">${f0(hq.v)}</text><text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="11" fill="#5b6663">${esc(label(hq.k))}</text><text x="${cx}" y="${cy + 29}" text-anchor="middle" font-size="11" fill="#5b6663">${pct(hq.v / tot)} of ${f0(tot)}</text>`;
  else if (tot > 0) g += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="26" font-weight="600" fill="#18201f">${S.year}</text><text x="${cx}" y="${cy + 22}" text-anchor="middle" font-size="11" fill="#5b6663">completion</text>`;
  else g += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" fill="#5b6663">No budget left in this year</text>`;
  let y = cy + R0 + 26;
  for (const q of parts.slice().reverse()) {
    const fw = q.k === hk ? 700 : 400;
    g += `<g data-k="${q.k}" opacity="${hk && q.k !== hk ? 0.5 : 1}"><rect x="0" y="${y - 13}" width="${W}" height="18" fill="transparent"/><rect x="8" y="${y - 9}" width="10" height="10" rx="2" fill="${color(q.k)}"/><text x="24" y="${y}" font-size="12" font-weight="${fw}" fill="#18201f">${esc(label(q.k))}</text><text x="${W - 46}" y="${y}" text-anchor="end" font-size="12" font-weight="600" fill="#18201f">${f0(q.v)}</text><text x="${W - 4}" y="${y}" text-anchor="end" font-size="12" fill="#5b6663">${pct(q.v / tot)}</text></g>`;
    y += 19;
  }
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
  $('basis').textContent = S.method === 'ceiling'
    ? 'Sector pathway budget (bottom-up), after the method of Betti et al. (2025): the 1.5 °C pathways of the building sector added together. CRREM v2.05 operational pathway (B6.1, falling emission factors, 50 years from completion) plus SBTi upfront embodied pathway (A1 to A5); about 50% probability, global budget from 2020. A building above it is not aligned with 1.5 °C; a building below it may still not be.'
    : `Allocated budget (top-down), after Woytowicz et al. (2025): the remaining global CO₂ budget for ${A.temp} °C at ${A.prob}% probability (${A.source === 'forster2026' ? 'Forster et al. (2026)' : A.source === 'custom' ? 'custom value' : 'IPCC AR6'}), allocated to the country ${A.principle === 'gf' ? 'by grandfathering' : A.principle === 'blend' ? 'by a blend of per capita and grandfathering' : 'equally per capita'}, ${Math.round(A.sector * 100)}% to buildings, spent with the same reduction rate every year from ${A.start}${R.fs ? ` (${pct(R.fs.allocation.reduction_rate)} per year)` : ''}. Same scope and floor area as the sector pathway budget. Settings below.` + (R.fsErr ? ' ' + R.fsErr : '');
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
  $('lnotes').innerHTML = a.notes.map(t => `<p>${esc(t)}</p>`).join('');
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
    V.results.map(r => `<tr><td>${esc(r.id)}</td><td class="wrap">${esc(r.desc)}</td><td class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'Pass' : 'Fail'}</td><td class="wrap small">${esc(r.detail)}</td></tr>`).join('') + '</tbody>';
}

function render() {
  compute(); figs(); bars(); big(); basis(); useTable(); chain(); lca();
  $('atot').textContent = f0(Object.values(S.areas).reduce((s, a) => s + (a || 0), 0)) + ' m²';
}
const setYear = y => { S.year = Math.min(Y1, Math.max(Y0, Math.round(+y || 2030))); $('year').value = S.year; $('yrange').value = S.year; save(); render(); };

// events
$('pname').addEventListener('input', () => { S.pname = $('pname').value; save(); });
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
$('m_ceiling').addEventListener('click', () => { S.method = 'ceiling'; save(); render(); });
$('m_fair').addEventListener('click', () => { S.method = 'fair'; save(); render(); });
$('v_comp').addEventListener('click', () => { S.view = 'comp'; save(); render(); });
$('v_use').addEventListener('click', () => { S.view = 'use'; save(); render(); });
$('bars').addEventListener('click', e => { const g = e.target.closest('[data-year]'); if (g) setYear(g.dataset.year); });
$('ptab').addEventListener('input', () => { const dd = cdef(); for (const [k] of P_ROWS) { const v = $('a_' + k).value, d = dd[k]; S.alloc[k] = v === '' || String(d) === v ? undefined : (typeof d === 'number' || k === 'rcb_custom') ? +v : v; } save(); render(); });
$('ltab').addEventListener('input', () => { for (const [k, , o] of LCA_ROWS) { const v = $(k).value; S.lca[k] = o ? v : v === '' ? '' : +v; } save(); lca(); });
$('rtab').addEventListener('change', e => { const u = e.target.dataset.r; if (u) { S.ratios[u] = Math.max(0.1, +e.target.value || 1); save(); render(); } });
$('stab').addEventListener('change', e => { const t = e.target; if (!t.dataset.u) return; if (S.shares?.set !== S.dset) S.shares = { set: S.dset, v: {} }; const cur = shares()[t.dataset.u]; cur[t.dataset.k] = Math.max(0, +t.value || 0); S.shares.v[t.dataset.u] = cur; save(); render(); });
$('dset').addEventListener('change', () => { S.dset = $('dset').value; save(); shareTab(); render(); });
$('reset').addEventListener('click', () => { S = structuredClone(EXAMPLE); fill(); save(); ratioTab(); shareTab(); render(); });
$('areset').addEventListener('click', () => { S.alloc = {}; fill(); save(); render(); });
$('rreset').addEventListener('click', () => { S.ratios = {}; save(); ratioTab(); render(); });
$('sreset').addEventListener('click', () => { S.shares = null; save(); shareTab(); render(); });

if (S.year < Y0) S.year = Y0;
// ---- export for reports ----
const fname = ext => `${(S.pname || 'clima-budget').replace(/[^\w\-]+/g, '_')}_${region() || S.country}_${S.year}_${S.method === 'fair' ? 'allocated' : 'sector-pathway'}_${S.view === 'use' ? 'by-use' : 'by-component'}.${ext}`;
const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
function composeSVG() {
  const b = $('bars'), g = $('big'), wb = b.clientWidth || 600, wg = g.clientWidth || 300, H = 360, gap = 24, pad = 16;
  const lw = wb + gap + wg;
  const W = lw + 2 * pad, top = 58, TH = top + H + 34;
  const ff = getComputedStyle(document.body).fontFamily.replace(/"/g, "'");
  const figs = (S.method === 'fair' ? R.fs : R.res);
  const title = `${esc(S.pname || 'Project')}, ${esc(place())}: ${MNAME[S.method]} (${MSUB[S.method]}${S.method === 'fair' ? '; ' + tp() : ''})`;
  const sub = figs ? `Completion ${S.year}: ${f0(figs.perM2.total)} kg CO₂e/m² NFA over 50 years, ${f0(figs.absolute_t.total)} t CO₂e` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${TH}" viewBox="0 0 ${W} ${TH}" font-family="${ff}" fill="#18201f"><rect width="100%" height="100%" fill="#fff"/>` +
    `<text x="${pad}" y="22" font-size="15" font-weight="700">${title}</text><text x="${pad}" y="42" font-size="12">${sub}</text>` +
    `<g transform="translate(${pad},${top})">${b.innerHTML}</g><g transform="translate(${pad + wb + gap},${top})">${g.innerHTML}</g>` +
    `<text x="${pad}" y="${TH - 10}" font-size="10" fill="#666">Upfront embodied A1 to A5 plus operational B6.1, kg CO₂e per m² NFA, 50-year reference period. Data: CRREM (www.crrem.org), SBTi Buildings, OWID. Clima Budget, gvnbetti.github.io/clima-toolbox.</text></svg>`;
}
$('x_svg').addEventListener('click', () => download(new Blob([composeSVG()], { type: 'image/svg+xml' }), fname('svg')));
$('x_png').addEventListener('click', () => {
  const src = composeSVG(), w = +src.match(/width="(\d+(?:\.\d+)?)"/)[1], h = +src.match(/height="(\d+(?:\.\d+)?)"/)[1], k = 2;
  const img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); x.drawImage(img, 0, 0); c.toBlob(bl => download(bl, fname('png')), 'image/png'); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
});
$('x_csv').addEventListener('click', () => {
  const q = v => { const t = String(v ?? ''); return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const uses = D.uses.map(u => u.key).filter(k => S.areas[k] > 0);
  const A = { ...D.allocation.defaults, ...S.alloc };
  const head = [['# Clima Budget export'], ['# Project', S.pname || ''], ['# Country', cname()], ['# Region', rname() || ''], ['# Operational pathway', D.countries.find(c => c.key === S.country)?.op_source || ''], ['# Selected completion year', S.year],
    ...uses.map(k => ['# NFA m2', useLabel[k], S.areas[k]]),
    ['# Sector pathway budget', 'bottom-up, after Betti et al. (2025), release v2.1'],
    ['# Allocated budget', `top-down, after Woytowicz et al. (2025); ${A.temp} C, ${A.prob}% probability, principle ${A.principle}, buildings share ${A.sector}, constant annual reduction from ${A.start}`],
    ['# Units', 'kg CO2e per m2 NFA over 50 years; by-use columns are weighted contributions (NFA share x budget of the use)'], []];
  const cols = ['method', 'year', 'total', 'operations_B6.1', 'structure', 'envelope', 'mep', 'interiors', ...uses.map(k => 'use_' + k)];
  const rows = [];
  for (const m of ['ceiling', 'fair']) for (const r of R.series[m]) rows.push([MNAME[m], r.year, r.total, r.op, r.structure, r.envelope, r.mep, r.interiors, ...uses.map(k => r.u?.[k] ?? '')].map((v, i) => i > 1 && typeof v === 'number' ? v.toFixed(2) : v));
  const txt = [...head, cols, ...rows].map(r => r.map(q).join(',')).join('\n');
  download(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }), fname('csv'));
});

// ---- guide: the same drawer as the other Clima apps ----
function buildGuide() {
  const G = window.BUDGET_GUIDE || [];
  $('guide').innerHTML = `<div class="ghead"><h2>Guide</h2><button class="btn small" id="gclose">Close</button></div><div class="gbody"><nav class="gtoc">${G.filter(s => !s.card).map(s => `<a href="#g-${s.id}" data-goto="${s.id}">${esc(s.t)}</a>`).join('')}</nav>${G.map(s => `<section id="g-${s.id}"${s.card ? ' class="gcard"' : ''}>${s.card ? `<h4>${esc(s.t)}</h4>` : `<h3 class="gch">${esc(s.t)}</h3>`}${s.h}</section>`).join('')}</div>`;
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
function spy() {
  const nav = $('toc'), as = [...nav.children]; document.documentElement.style.setProperty('--navh', nav.offsetHeight + 'px');
  const off = nav.offsetHeight + 40; let cur = 0;
  as.forEach((a, i) => { const el = document.querySelector(a.getAttribute('href')); if (el && el.getBoundingClientRect().top <= off) cur = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = as.length - 1;
  as.forEach((a, i) => { a.classList.toggle('on', i === cur); i === cur ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'); });
  if (cur !== spy.last) { spy.last = cur; const a = as[cur]; if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }); }
}
addEventListener('scroll', () => { if (!spy.q) { spy.q = 1; requestAnimationFrame(() => { spy.q = 0; spy(); }); } }, { passive: true });
addEventListener('resize', spy);

fill(); ratioTab(); shareTab(); verTab(); render(); spy();
})();
