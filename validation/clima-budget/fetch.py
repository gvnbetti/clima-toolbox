"""Fetches the reference data that verify.js compares Clima Budget against, into ref/ (not kept in the repository):
  ref/budgets_excel_v2.0.1_tidy.csv  every Data cell of the published workbook, Zenodo record 18184411 (CC BY 4.0)
  ref/api_reference_all.json         carbonbudget.eu GET /api/reference/all
  ref/post_budget_paper_example.json carbonbudget.eu POST /budget for the check case of the paper
The CRREM v2.05 pathways (checks V1f and V1g) cannot be fetched: CRREM licenses its pathway files individually. Put an
extract of them in ref/crrem_v205_selected.csv (columns sheet, country name, country code, type, type name, year,
value; written by app/scripts in gvnbetti/carbon-budget) to run those two checks.
Usage (from this folder): python3 fetch.py"""
import io, json, csv, zipfile, hashlib, pathlib, urllib.request, xml.etree.ElementTree as ET
REF = pathlib.Path(__file__).resolve().parent / 'ref'; REF.mkdir(exist_ok=True)
ZEN = 'https://zenodo.org/api/records/18184411/files/1.5%C2%B0C-Aligned+GHG-Budgeting+Tool+for+Buildings+in+Europe%20(1).xlsx/content'
API = 'https://www.carbonbudget.eu'
EXAMPLE = {"country": "de", "completion_year": 2025, "project_name": None, "project_lca_per_m2": 1000, "input_basis": "area", "total_area_m2": 25000,
           "typologies": [{"typology": "Office", "area": 20000, "share": 0.8}, {"typology": "ParkingLogistic", "area": 5000, "share": 0.2}]}
get = lambda url, data=None: urllib.request.urlopen(urllib.request.Request(url, data=data, headers={'content-type': 'application/json', 'user-agent': 'clima-toolbox-validation'}), timeout=120).read()

# workbook: sheet3 holds the Data table, 30 countries x 8 uses x (total, embodied, operational), rows 8 to 43 = 2015 to 2050
x = get(ZEN); print('workbook md5', hashlib.md5(x).hexdigest())
z = zipfile.ZipFile(io.BytesIO(x)); ns = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ss = [''.join(t.text or '' for t in si.iter(ns + 't')) for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall(ns + 'si')]
cells = {}
for c in ET.fromstring(z.read('xl/worksheets/sheet3.xml')).iter(ns + 'c'):
    v = c.find(ns + 'v')
    if v is not None: cells[c.get('r')] = ss[int(v.text)] if c.get('t') == 's' else v.text
def col(n):
    s = ''
    while n: n, r = divmod(n - 1, 26); s = chr(65 + r) + s
    return s
USES = ['Office', 'Science', 'Industry', 'Health', 'Culture', 'Parking & Logistic', 'Retail', 'Residential']
rows = []
for k in range(30):
    c0 = 8 + 24 * k; country = cells.get(col(c0) + '3', '').strip()
    for u, use in enumerate(USES):
        cT, cE, cO = col(c0 + 3 * u), col(c0 + 3 * u + 1), col(c0 + 3 * u + 2)
        assert cells.get(cT + '4', '').strip() == use, (country, use)
        for r in range(8, 44):
            rows.append([country, use, int(float(cells['C%d' % r]))] + [float(cells.get('%s%d' % (c, r), 'nan')) for c in (cT, cE, cO)])
with open(REF / 'budgets_excel_v2.0.1_tidy.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['country', 'use', 'completion_year', 'total_kgco2e_m2', 'embodied_kgco2e_m2', 'operational_kgco2e_m2']); w.writerows(rows)
print(len(rows), 'workbook rows')
(REF / 'api_reference_all.json').write_bytes(get(API + '/api/reference/all'))
(REF / 'post_budget_paper_example.json').write_bytes(get(API + '/budget', json.dumps(EXAMPLE).encode()))
print('carbonbudget.eu reference values and check case written')
