# Data notice: Clima Budget and Room Clima

The code of Clima Budget is under the MIT licence and its documentation under CC BY 4.0, like the rest of Clima
Toolbox. The data in `budget/data/reference.js`, and the means named below in Room Clima, are not all covered by those licences.

## CRREM-derived values: non-commercial use, with attribution

The operational budgets (B6.1) of every country and region, and the annual intensities recovered from them, derive
from the decarbonisation pathways of the Carbon Risk Real Estate Monitor:

> Carbon Risk Real Estate Monitor (CRREM), www.crrem.org. CRREM 1.5 °C pathways, v2.05, for every country and region.
> The published workbook of Betti et al., kept for release v2.0.1 and the validation, used CRREM V2.

CRREM permits their use in Clima Budget for non-commercial purposes, with this attribution. The permission does not
extend to anyone who copies them. If you reuse these values, or a modified copy of them, for any purpose, including in
other software or online platforms and including non-commercial ones, check the CRREM terms of use and obtain the
consent of CRREM where they require it. CRREM values modified here (for example recovered annual intensities) are not
official CRREM values.

## CRREM-derived means of the electricity factor in Room Clima

`carbon.grid.cc` in `room/src/register.js` holds one number per country: the mean from 2026 to 2075 of the yearly emission factors of electricity compiled by CRREM (Emission factors, v2.05, April 2026).
CRREM permits this derived use for non-commercial purposes, with attribution and as long as its data are not published as they are. The yearly values are therefore not in this repository.
The means were calculated here and are not official CRREM values. The rights in the underlying factors stay with their publishers, among them the Association of Issuing Bodies and the
European Commission. As above, the permission does not extend to anyone who copies the values.

## Other data

| Data | Source | Licence |
|---|---|---|
| Operational sums and embodied values of release v2.0.1, 30 European countries | Betti et al. (2026), Zenodo, doi 10.5281/zenodo.18184411 | CC BY 4.0 (the operational sums derive from CRREM, see above) |
| Embodied pathways, office, residential, retail | Science Based Targets initiative, embodied carbon pathway (Table 6.1) | cited values |
| Population, CO₂ and greenhouse gas emissions by country | Our World in Data, github.com/owid/co2-data | CC BY 4.0 |
| Ratios between uses and shares per component | computed from CLF WBLCA Benchmark Study v2 data (CC BY 4.0), the Finnish limit-value study 2025, LETI (2020), WSP (2021), DGNB 2023 | derived values, sources cited |
| Remaining global carbon budgets | IPCC AR6 WG1 Table SPM.2; Forster et al. (2026) | cited values |

Each source is listed with its use in the app (Sources section) and in `docs/methods/clima-budget.md`.
