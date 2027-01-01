# Clima Budget: how the budget is calculated

## What it is for
Clima Budget gives the greenhouse gas budget of a new building at the brief stage: how much it may emit per m² of net
floor area (NFA), over its construction and fifty years of use, to stay in line with 1.5 °C of warming. The
inputs are the country (or region), the completion year (by default three years from now) and the floor area of each use. The result is a reference for
design decisions and for reading a life cycle assessment (LCA), not a limit in law.

The app extends the method of Betti et al. (2025) and its public tool, carbonbudget.eu (CarbonBudget, n.d.),
developed further by the paper's first author. It adds:

- a second, **allocated** budget, derived top-down from the remaining global carbon budget;
- countries outside Europe: Australia, Canada (by province), China, Hong Kong, Japan, New Zealand, Singapore, South
  Korea and the United States (by grid region and climate zone);
- operational values from CRREM v2.05 for every country, corrected embodied values (release v2.1) and a ninth use,
  Education;
- indicative **budgets per component** (structure, envelope, services, interiors), so that a partial LCA, of the
  structure alone for example, has a reference;
- a like-for-like check of a project LCA against both budgets.

Code: `budget/core.js` (pure functions, shared by the page and the validation). Data: `budget/data/reference.js`,
written by `budget/mkdata.py` from the build script of the source repository.

## Scope
Embodied: upfront emissions, life cycle modules A1 to A5. Operational: B6.1, energy use, with emission factors that
fall over time, summed over the 50 years after completion. Replacement (B4) and end of life (C1 to C4) are
outside the budget. The SBTi embodied values are defined per m² of gross floor area; like the original tool, Clima
Budget applies them per m² of net floor area.

## Sector pathway budget (bottom-up)
<p align="center">B(y) = Σ<sub>u</sub> w<sub>u</sub> · ( E<sub>u</sub>(y) + O<sub>u,c</sub>(y) )</p>

for completion year y, uses u with area shares w<sub>u</sub>, and country or region c.

**Embodied, E.** The 1.5 °C upfront embodied pathways of SBTi for office, residential and retail (Science Based Targets
initiative, 2025, Table 6.1). Every other use takes the office pathway times a factor: the median, over independent
sources, of the ratio of that use to office within each source (SBTi; the Finnish limit-value study, Ministry of the
Environment, Finland, 2025; the CLF benchmark data, Benke et al., 2025; DGNB). Taking each ratio within one source
removes differences of scope, area basis and country between sources. The factors (Education 1.02, Science 1.20, Health 1.07, Culture 1.05, Industry
0.75, Parking 0.75) are editable; the original tool used DGNB class ratios.

**Operational, O.** The sum over 50 years of the annual CRREM 1.5 °C intensity of the use's property type, from the
completion year; years after 2050 take the 2050 value. Every country takes the CRREM v2.05 pathways (CRREM, 2025):
greenhouse gases including F-gases, except North America, which CRREM gives as CO₂ only, without refrigerant gases.
Property types: office, residential multi-family, retail high street (retail), healthcare (health and science),
leisure and lodging (culture), distribution warehouse warm (industry); education takes office. The annual intensity
is recovered from the sums as I(y) = O(y) − O(y+1) + O(2050)/50.

**Update from CRREM V2.** The original tool and its published workbook (Betti et al., 2026) used CRREM V2 (CRREM,
2023). For the 30 European countries, the sums derived here from CRREM v2.05 equal those of the workbook to within
0.00005 kg CO₂e/m², so the update changes no European value today. A later CRREM release may; the results would then
differ from the original tool.

**Release v2.1.** Changes to the embodied values of the published workbook (v2.0.1): office in 2050 is 14.3 kg
CO₂e/m², as in SBTi Table 6.1 (the workbook repeats 2049, 26.1), and so are the uses derived from office; the factors
between uses above; Education added. The original release is kept in the validation.

## Allocated budget (top-down)
After Woytowicz et al. (2025). Each step is shown in the app and every value is editable.

1. **Global budget.** Default: 1.5 °C with 50 % probability, 130 Gt CO₂ from the start of 2026 (Forster et al., 2026,
   Table 8; 80 Gt at 67 %, 30 Gt at 83 %; 500 Gt for 1.7 °C and 1,050 Gt for 2.0 °C at 50 %). Alternatives: IPCC AR6 (IPCC, 2021, Table SPM.2) minus about 250 Gt emitted from 2020 to 2025, for 1.5, 1.7 or
   2.0 °C, or a custom value.
2. **Country share.** Equal per capita (default, population 2025), grandfathering by consumption CO₂ (2024), or a blend
   (Our World in Data, 2025).
3. **CO₂ to greenhouse gas.** Divided by the country's ratio of CO₂ to total greenhouse gas emissions.
4. **Buildings.** 30 % of the national budget (consumption based, Germany; Woytowicz et al., 2025).
5. **Pathway.** The building budget is spent from today's building emissions with the same reduction rate every year,
   from 2026.
6. **Embodied and operational.** The embodied share of building emissions rises from 25 % (2025) to 50 % (2050); 80 %
   of embodied emissions are due to new construction.
7. **Per m².** Operational: the annual budget over the floor area of the stock (109 m² per person, growing 0.8 % a
   year; national values where available), summed over 50 years. Embodied: the annual budget for new construction
   over the floor area built that year (0.9 % of the stock).
8. **Between uses.** Embodied follows the factors of the sector pathway budget; operational follows the CRREM intensity
   of each use relative to the mix of the stock.

## Budgets per component
The embodied budget is split by shares per use into structure, envelope, building services (MEP) and interiors. The
default shares combine the split of structure, envelope and interiors per building type in the CLF benchmark data
(Benke et al., 2025), scaled by a share for services, and averaged with LETI (2020) and WSP (2021) where they cover the
type. The services share is about 15 % of upfront embodied emissions in offices and schools, lower in housing, and
about 25 % in laboratories and hospitals (Hoxha et al., 2021, among others). The shares are indicative and editable.

| Use | Structure | Envelope | Services | Interiors | Sources |
|---|---|---|---|---|---|
| Office | 0.52 | 0.20 | 0.17 | 0.11 | LETI (2020); WSP (2021); CLF v2 with services 15 % |
| Residential | 0.53 | 0.20 | 0.10 | 0.17 | LETI (2020); WSP (2021), apartments; CLF v2 multifamily with services 13 % |
| Education | 0.55 | 0.19 | 0.17 | 0.09 | LETI (2020), school; WSP (2021), school; CLF v2 education with services 15 % |
| Retail | 0.59 | 0.20 | 0.15 | 0.06 | CLF v2, all types, with services 15 % (proxy) |
| Culture | 0.59 | 0.21 | 0.15 | 0.05 | CLF v2 public assembly with services 15 % |
| Health | 0.55 | 0.12 | 0.25 | 0.08 | CLF v2 healthcare with services 25 % |
| Science | 0.52 | 0.15 | 0.25 | 0.08 | CLF v2 laboratory with services 25 %; HOK (2022), laboratory |
| Industry | 0.61 | 0.30 | 0.08 | 0.01 | CLF v2 warehouse with services 8 % |
| Parking | 0.81 | 0.12 | 0.05 | 0.02 | CLF v2 parking, with services 5 % and interiors 2 % assumed |

CLF v2: the open data of the CLF Whole Building LCA Benchmark Study v2 (Benke et al., 2025), A1 to A4 without
services, medians computed per building type.

## Checking a project LCA
A1 to A5 are compared with the embodied budget, B6.1 with the operational budget, and the parts with the budgets per
component; values per m² of gross floor area are converted with the ratio of gross to net floor area. A static B6.1
(today's factor over 50 years) is turned into a dynamic one by the ratio of the 50-year CRREM sum of the project's uses
to 50 times their intensity in the completion year; for a German office completed in 2025 the static value is 5.8
times the dynamic one. B4 and C are listed and not counted.

## Worked example
Office, Germany, completion 2030, release v2.1.

| | Sector pathway | Allocated |
|---|---|---|
| Embodied A1 to A5 | 410.0 | 63.9 |
| Operational B6.1, 50 years | 172.3 | 4.2 |
| Total, kg CO₂e/m² NFA | 582.3 | 68.0 |

Sector pathway, per component: structure 213.2, envelope 82.0, services 69.7, interiors 45.1. Allocated chain: 130 Gt
CO₂ × 1.02 % (Germany's share of world population) / 0.94 (CO₂ share of greenhouse gas) = 1,408 Mt CO₂e; buildings
30 % = 422 Mt CO₂e, against 240 Mt CO₂e emitted by buildings today, so the budget lasts 1.8 years at the present rate
and the reduction rate is 43 % a year.

## Assumptions and limits
- The budgets are references, not limits in law.
- The sector pathway budget follows the allocation choices of CRREM and SBTi, which start from a 2020 global budget of
  about 500 Gt CO₂; about half of it has since been emitted. A building below this budget may still not be aligned
  with 1.5 °C.
- The allocated budget depends mostly on the global budget and on the share given to buildings.
- Embodied values before 2025 are those of the original tool; their origin is not confirmed.
- The floor area per person and the rate of new construction are German values for every country without national
  data.
- North American operational pathways do not include refrigerant gases.
- The Forster et al. (2026) budgets count only the uncertainty of the climate response to CO₂ (TCRE); non-CO₂
  emissions can move them by about 200 Gt CO₂ either way.

## Data and licence
The operational values derive from the CRREM pathways (Carbon Risk Real Estate Monitor, www.crrem.org). CRREM permits
their use in Clima Budget for non-commercial purposes, with attribution. They are not covered by the MIT and CC BY
licences of the toolbox: see `budget/DATA-NOTICE.md`. The published workbook (Betti et al., 2026) is CC BY 4.0.

## Validation
Twenty-one checks: every cell of the published workbook; the check case of the paper (824.74 kg CO₂e/m²); the reference
values and a project timeline of carbonbudget.eu; the CRREM v2.05 pathway files, from which every operational value is derived; SBTi Table 6.1; invariants; and
results from the literature (Woytowicz et al., 2025; Talvitie & Kuittinen, 2026). See
[validation/clima-budget](../../validation/clima-budget/README.md).

## References
<!-- refs: hoxha2021 betti2025 betti2025data carbonbudget_eu woytowicz2025 forster2026 ipcc2021spm crrem2023 crrem_v205 sbti_embodied owid_co2 clf_wblca2 leti2020 wsp2021 fi2025limits dgnb talvitie2026 -->

Benke, B., et al. (2025). *WBLCA Benchmark Study v2 data* [Data set]. Carbon Leadership Forum, Life Cycle Lab. https://github.com/Life-Cycle-Lab/wblca-benchmark-v2-data

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2025). A framework for 1.5°C-aligned GHG budgets in architecture. *Buildings & Cities, 6*(1), 996–1009. https://doi.org/10.5334/bc.664

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2026). *1.5°C-aligned CO₂ budgeting tool for buildings* (Version 2.0.1) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.18184411

CarbonBudget. (n.d.). *CarbonBudget: A data-driven tool for 1.5° aligned buildings* [Web application]. https://www.carbonbudget.eu

CRREM. (2023). *CRREM 1.5°C decarbonization pathways, global and national: Downscaling documentation, update V2*. Carbon Risk Real Estate Monitor. https://www.crrem.org

CRREM. (2025). *CRREM pathways* (Version 2.05) [Data set]. Carbon Risk Real Estate Monitor. https://www.crrem.org

Deutsche Gesellschaft für Nachhaltiges Bauen. (n.d.). *DGNB System*. https://www.dgnb-system.de

Forster, P. M., Walsh, T., Smith, C., Lamb, W. F., Lamboll, R., Cassou, C., Hauser, M., Hausfather, Z., Lee, J.-Y., Palmer, M. D., von Schuckmann, K., Slangen, A. B. A., Szopa, S., Trewin, B., Yun, J., Gillett, N. P., Jenkins, S., Matthews, H. D., Raghavan, K., . . . Zhai, P. (2026). Indicators of Global Climate Change 2025. *Earth System Science Data, 18*, 3889–3933. https://doi.org/10.5194/essd-18-3889-2026

Hoxha, E., Maierhofer, D., Saade, M. R. M., & Passer, A. (2021). Influence of technical and electrical equipment in life cycle assessments of buildings: Case of a laboratory and research building. *The International Journal of Life Cycle Assessment, 26*(5), 852–863. https://doi.org/10.1007/s11367-021-01919-9

IPCC. (2021). Summary for policymakers. In V. Masson-Delmotte et al. (Eds.), *Climate change 2021: The physical science basis. Contribution of Working Group I to the Sixth Assessment Report of the Intergovernmental Panel on Climate Change* (pp. 3–32). Cambridge University Press. https://doi.org/10.1017/9781009157896.001

LETI. (2020). *LETI embodied carbon primer*. London Energy Transformation Initiative. https://www.designingbuildings.co.uk/w/images/8/80/LETI_Embodied_Carbon_Primer.pdf

Ministry of the Environment, Finland. (2025). *Carbon footprint limit values for common building types* [Annex to the limit-value study]. https://api.hankeikkuna.fi/asiakirjat/d8163236-20a7-40fe-8330-e384d6a78d42/e15d1247-48ec-4edf-9f60-fb7d8d3e09b2/LIITE_20250228124424.PDF

Our World in Data. (2025). *CO₂ and greenhouse gas emissions* [Data set]. https://github.com/owid/co2-data

Science Based Targets initiative. (2025). *Embodied carbon pathway development description* [Draft, prepared with Ramboll]. https://files.sciencebasedtargets.org/production/files/DRAFT_SBTi_Embodied-carbon-pathway-development-description.pdf

Talvitie, I., & Kuittinen, M. (2026). *Reduction Roadmap Finland 1.0: Background report*. Aalto University. https://www.aalto.fi/sites/default/files/2026-11/Background-report-for-Reduction-Roadmap-Finland-2026_0.pdf

Woytowicz, J., Stöckle, L., Präger, L., & Lang, W. (2025). Determination of a dynamic top-down greenhouse gas budget for buildings in Germany. *IOP Conference Series: Earth and Environmental Science, 1554*, 012121. https://doi.org/10.1088/1755-1315/1554/1/012121

WSP. (2021). *Embodied carbon evidence base for net zero building policy* [Report for the West of England councils]. https://www.bristol.gov.uk/files/documents/7622-even06-evidence-base-for-net-zero-building-policy-embodied-carbon-jan-2022/file
