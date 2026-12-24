"""Writes budget/data/reference.js, the data of Clima Budget, from reference_data.json as built by build_data.py in the
carbon budget repository (gvnbetti/carbon-budget, app/src/data/). Drops material that is not for publication and sets
the defaults chosen for Clima Budget.
With the CRREM v2.05 extract (sheet, country, region_code, abbr, property_type, year, kg_m2a) as a second argument, the
operational sums of the European countries are derived from CRREM v2.05 as for the other countries (operational_v205);
the published workbook's sums stay in operational_v201 for release v2.0.1 and the validation.
Usage (from the repository root): python3 budget/mkdata.py <path to reference_data.json> <path to crrem_v205_selected.csv>"""
import csv, json, sys, pathlib
OUT = pathlib.Path(__file__).resolve().parent / 'data' / 'reference.js'
D = json.loads(pathlib.Path(sys.argv[1]).read_text())
D['discipline_sets'].pop('260818', None)          # internal calculator, not published
# fair-share default: 1.5 °C, 50 %, Forster et al. 2026 (decision of 18 December 2026)
D['allocation']['defaults'].update(temp='1.5', prob='50', source='forster2026')
# Forster et al. 2026, Table 8 (from the start of 2026, Gt CO2, TCRE uncertainty only), checked 18 December 2026
D['allocation']['rcb']['forster2026'] = {'label': 'Forster et al. 2026 (Indicators of Global Climate Change 2025), Table 8, from the start of 2026',
    'from2026': {'1.5': {'83': 30, '67': 80, '50': 130}, '1.7': {'83': 300, '67': 390, '50': 500}, '2.0': {'83': 690, '67': 860, '50': 1050}}}
# operational sums from CRREM v2.05 for every country (decision of 18 December 2026)
A = {}
with open(sys.argv[2]) as f:
    for r in csv.DictReader(f): A.setdefault((r['sheet'], r['region_code'], r['abbr']), {})[int(r['year'])] = float(r['kg_m2a'])
oc = lambda a, y: sum(a[min(max(t, 2020), 2050)] for t in range(y, y + 50))
CC, MAP = {'gr': 'EL', 'gb': 'UK'}, {'office': 'OFF', 'residential': 'RMF', 'retail': 'RHS', 'science': 'HEC', 'health': 'HEC', 'culture': 'LEI', 'industry': 'DWW'}
O = {}   # European countries only; the others are CRREM v2.05 already in operational_v201
for c in D['countries']:
    if c['group'] != 'Europe': continue
    code = CC.get(c['key'], c['key'].upper())
    O[c['key']] = {}
    for u, ab in MAP.items(): O[c['key']][u] = [round(oc(A[('GHG incl F-gases', code, ab)], y), 5) for y in range(2015, 2051)]
    O[c['key']]['parking'] = [0.0] * 36
    c['op_source'] = 'CRREM v2.05, GHG incl F-gases'
D['operational_v205'] = O
LAB = {'retail': 'CRREM Retail, High Street', 'culture': 'CRREM Leisure, Lodging', 'science': 'CRREM Healthcare', 'health': 'CRREM Healthcare'}
for u in D['uses']:
    if u['key'] in LAB: u['op'] = LAB[u['key']]
D['label']['basis'] = 'CRREM v2.05 (operational) and SBTi (embodied) 1.5°C pathways; about 50% probability; 2020 budget; grandfathered'
for p in D['provenance']:
    if p['id'] == 'crrem-v205': p['used_for'] = 'Operational pathways of every country and region'
    if p['id'] == 'zenodo-v2.0.1': p['used_for'] = 'Embodied pathways before the v2.1 corrections; release v2.0.1, kept for validation'
D['meta']['app'] = 'Clima Budget'
D['meta']['data_notice'] = 'Operational values are derived from the CRREM pathways (Carbon Risk Real Estate Monitor, www.crrem.org) and used with permission for non-commercial use, with attribution. See budget/DATA-NOTICE.md.'
s = json.dumps(D, ensure_ascii=False, separators=(',', ':'))
assert '260818' not in s
OUT.write_text('// Clima Budget reference data, written by budget/mkdata.py. Do not edit by hand.\n'
               '// Operational values derive from CRREM (www.crrem.org): non-commercial use with attribution only, see budget/DATA-NOTICE.md.\n'
               'window.BUDGET_DATA = ' + s + ';\n')
print(OUT, len(s))
