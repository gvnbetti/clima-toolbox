"""Mean emission factor of electricity by country for Room Clima (carbon.grid.cc in room/src/register.js), from the CRREM workbook
of emission factors v2.05 (sheet "Emission Factors", kg CO2e/kWh by country and year, 2020 to 2050).
The workbook is not in the repository and its yearly values are not published here: only the mean over the study period, one number per country.
Mean over 50 years from the completion year of the register (carbon.start); the years after 2050 take the value of 2050, as in Clima Budget.
Usage (from the repository root): python3 room/mkgrid.py <workbook.xlsx> [--check | --start 2031]      needs openpyxl
Writes the entry; --start moves the completion year on first (each January to three years ahead, as Clima Budget does by itself); --check only compares."""
import json, pathlib, re, sys
import openpyxl
REG = pathlib.Path(__file__).resolve().parent / 'src' / 'register.js'
if '--start' in sys.argv: REG.write_text(re.sub(r'("carbon\.start": \{ v: )\d+', r'\g<1>' + str(int(sys.argv[sys.argv.index('--start') + 1])), REG.read_text()))
START, YEARS = int(re.search(r'"carbon\.start": \{ v: (\d+)', REG.read_text())[1]), 50
ISO = dict(AT='AUT', BE='BEL', BG='BGR', HR='HRV', CY='CYP', CZ='CZE', DK='DNK', EE='EST', FI='FIN', FR='FRA', DE='DEU', EL='GRC', HU='HUN', IE='IRL', IT='ITA', LV='LVA', LT='LTU',
           LU='LUX', MT='MLT', NL='NLD', PL='POL', PT='PRT', RO='ROU', SK='SVK', SI='SVN', ES='ESP', SE='SWE', CH='CHE', NO='NOR', UK='GBR')
ISO.update({'Japan': 'JPN', 'Hong Kong': 'HKG', 'China': 'CHN', 'Singapore': 'SGP', 'South Korea': 'KOR', 'Australia': 'AUS', 'India': 'IND', 'Malaysia': 'MYS', 'Philippines': 'PHL', 'New Zealand': 'NZL'})
rows = list(openpyxl.load_workbook(sys.argv[1], data_only=True)['Emission Factors'].iter_rows(values_only=True))
head = next(r for r in rows if r[1] == 'Code'); col = {int(y): i for i, y in enumerate(head) if str(y).isdigit()}
out = {}
for r in rows:
    if r[0] in ('Europe', 'APAC') and r[1] in ISO:
        out[ISO[r[1]]] = [r[2].strip(), round(sum(float(r[col[min(y, 2050)]]) for y in range(START, START + YEARS)) / YEARS, 3)]
assert len(out) == len(ISO), set(ISO.values()) - set(out)
new = '{ ' + ', '.join(f'{k}: {json.dumps(v)}' for k, v in sorted(out.items())) + ' }'
s = REG.read_text(); m = re.search(r'("carbon\.grid\.cc": \{ v: )(\{.*?\})(, unit)', s); assert m, 'entry not found'
if '--check' in sys.argv: print('same' if m[2] == new else 'DIFFERENT'); sys.exit(m[2] != new)
s = s[:m.start(2)] + new + s[m.end(2):]; s = re.sub(r'mean over \d{4} to \d{4}', f'mean over {START} to {START + YEARS - 1}', s, count=1); REG.write_text(s); print(len(out), 'countries written')
