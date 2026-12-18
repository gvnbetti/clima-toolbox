"""Writes budget/data/reference.js, the data of Clima Budget, from reference_data.json as built by build_data.py in the
carbon budget repository (gvnbetti/carbon-budget, app/src/data/). Drops material that is not for publication and sets
the defaults chosen for Clima Budget.
Usage (from the repository root): python3 budget/mkdata.py <path to reference_data.json>"""
import json, sys, pathlib
OUT = pathlib.Path(__file__).resolve().parent / 'data' / 'reference.js'
D = json.loads(pathlib.Path(sys.argv[1]).read_text())
D['discipline_sets'].pop('260818', None)          # internal calculator, not published
# fair-share default: 1.5 °C, 50 %, Forster et al. 2026 (decision of 18 December 2026)
D['allocation']['defaults'].update(temp='1.5', prob='50', source='forster2026')
# Forster et al. 2026, Table 8 (from the start of 2026, Gt CO2, TCRE uncertainty only), checked 18 December 2026
D['allocation']['rcb']['forster2026'] = {'label': 'Forster et al. 2026 (Indicators of Global Climate Change 2025), Table 8, from the start of 2026',
    'from2026': {'1.5': {'83': 30, '67': 80, '50': 130}, '1.7': {'83': 300, '67': 390, '50': 500}, '2.0': {'83': 690, '67': 860, '50': 1050}}}
D['meta']['app'] = 'Clima Budget'
D['meta']['data_notice'] = 'Operational values are derived from the CRREM pathways (Carbon Risk Real Estate Monitor, www.crrem.org) and used with permission for non-commercial use, with attribution. See budget/DATA-NOTICE.md.'
s = json.dumps(D, ensure_ascii=False, separators=(',', ':'))
assert '260818' not in s
OUT.write_text('// Clima Budget reference data, written by budget/mkdata.py. Do not edit by hand.\n'
               '// Operational values derive from CRREM (www.crrem.org): non-commercial use with attribution only, see budget/DATA-NOTICE.md.\n'
               'window.BUDGET_DATA = ' + s + ';\n')
print(OUT, len(s))
