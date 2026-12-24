# Clima Budget: the budget and its sources

**What is checked.** That Clima Budget reproduces the published method and tool it builds on, that its data equal
their sources, that the budget falls with a later completion year and adds up across uses and components, and that
the allocated budget agrees with published results of the same method. Where Clima Budget differs from the original
tool, the check states the difference. The checks run on `budget/core.js` and `budget/data/reference.js`, the files the app loads.

**Result in short.** 21 of 21 checks pass.
- Reproduction, release v2.0.1: all 8,640 cells of the published workbook (Betti et al., 2026) within
  1 × 10⁻⁴ kg CO₂e/m²; the check case of the paper, Germany 2025, 20,000 m² office and 5,000 m² parking, 824.739 kg CO₂e/m² ([Betti et al., 2025](https://journal-buildingscities.org/articles/10.5334/bc.664));
  7,687 reference values and the project timeline of carbonbudget.eu (CarbonBudget, n.d.) within 1 × 10⁻⁴.
- Sources: the app's operational sums are derived from the CRREM v2.05 pathway files (CRREM, 2025) for all 30
  European countries (7,560 values) and all 75 countries and regions outside Europe (18,900 values), within
  5 × 10⁻⁵ kg CO₂e/m².
- Difference to the original tool: the workbook used CRREM V2; its 7,560 European operational sums equal those of CRREM
  v2.05 within 5 × 10⁻⁵ kg CO₂e/m², so the update to v2.05 changes no European value. The other differences are the
  embodied corrections of release v2.1, which equal SBTi Table 6.1 (Science Based Targets initiative, 2025) for
  office, residential and retail in 2025, 2030 and 2050.
- Invariants: the budget does not rise with a later completion year (6 rises below 0.07 kg CO₂e/m² in release
  v2.0.1, where CRREM's 2050 intensity is slightly above 2049); a mixed project lies between its uses; the budgets per
  component add up to the embodied budget; the shares sum to one.
- Literature: the allocation chain with the settings of Woytowicz et al. (2025) gives 6.09 kg CO₂e/m²a for Germany,
  2025 to 2045, against their 6.27 (3 %); Finland's national CO₂ budget at 1.5 °C, 67 %, 54.7 Mt against about 49 Mt
  in Talvitie and Kuittinen (2026), the difference being the population year; static B6.1 over 50 years is 5.8 times
  the dynamic value for a German office in 2025.

## Base cases
The 30 European countries and 8 uses of the workbook, 2015 to 2050; the paper's check case; the 9 countries outside
Europe (75 countries and regions with the US grid regions and Canadian provinces); Germany office 2030 for the
allocated budget.

## Method
`fetch.py` downloads the workbook from Zenodo (record 18184411, MD5 c5a92976...) and writes its Data table as a tidy
CSV, and reads the reference values and the paper's check case from the carbonbudget.eu API. The CRREM pathway files
are licensed individually and are not fetched: to run those checks, put an extract in
`ref/crrem_v205_selected.csv` (checks V1f, V1g and V1h). `verify.js` then runs every check and writes `results.json` and
`budget/data/verification.js`, which the app shows in its Verification section. A check whose reference file is
missing is listed as not run.

```
cd validation/clima-budget
python3 fetch.py
node verify.js
```

| Check | What | Pass if |
|---|---|---|
| V1a | every Data cell of the workbook, release v2.0.1 | difference < 0.01 |
| V1b | paper check case | total, embodied, operational within 0.01 |
| V1c | carbonbudget.eu reference values, 2020 to 2050 | difference < 0.01, no row missing on our side |
| V1d | carbonbudget.eu project timeline | difference < 0.01 |
| V1e | budgets per component add up to embodied | difference < 1 × 10⁻⁹ |
| V1f | CRREM v2.05 against the workbook's European operational sums (CRREM V2) | difference < 0.001 |
| V1g, V1h | the app's operational sums, outside Europe and in Europe, against CRREM v2.05 | difference < 0.001 |
| V2a, V2b | v2.1 against SBTi Table 6.1; the known 2050 error of v2.0.1 | equal to 0.1 |
| V2c | annual intensities recovered from the sums | sums reproduced to 1 × 10⁻⁶ |
| V3a to V3c | invariants | as described above |
| V4a to V4e | literature | within the ranges in `results.json` |
| V5a, V5b | countries outside Europe; national floor area data | a budget for every place; national values used |

## Results
`results.json` lists every check with its detail. Run on 18 December 2026, release 0.21.0, with all reference files
present.

## Not covered
- No independent source was found for the embodied budget of parking, or for the budgets per component of health,
  science and industry beyond the CLF data.

## References
<!-- refs: betti2025 betti2025data carbonbudget_eu crrem_v205 sbti_embodied woytowicz2025 talvitie2026 forster2026 -->

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2025). A framework for 1.5°C-aligned GHG budgets in architecture. *Buildings & Cities, 6*(1), 996–1009. https://doi.org/10.5334/bc.664

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2026). *1.5°C-aligned CO₂ budgeting tool for buildings* (Version 2.0.1) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.18184411

CarbonBudget. (n.d.). *CarbonBudget: A data-driven tool for 1.5° aligned buildings* [Web application]. https://www.carbonbudget.eu

CRREM. (2025). *CRREM pathways* (Version 2.05) [Data set]. Carbon Risk Real Estate Monitor. https://www.crrem.org

Forster, P. M., Walsh, T., Smith, C., Lamb, W. F., Lamboll, R., Cassou, C., Hauser, M., Hausfather, Z., Lee, J.-Y., Palmer, M. D., von Schuckmann, K., Slangen, A. B. A., Szopa, S., Trewin, B., Yun, J., Gillett, N. P., Jenkins, S., Matthews, H. D., Raghavan, K., . . . Zhai, P. (2026). Indicators of Global Climate Change 2025. *Earth System Science Data, 18*, 3889–3933. https://doi.org/10.5194/essd-18-3889-2026

Science Based Targets initiative. (2025). *Embodied carbon pathway development description* [Draft, prepared with Ramboll]. https://files.sciencebasedtargets.org/production/files/DRAFT_SBTi_Embodied-carbon-pathway-development-description.pdf

Talvitie, I., & Kuittinen, M. (2026). *Reduction Roadmap Finland 1.0: Background report*. Aalto University. https://www.aalto.fi/sites/default/files/2026-11/Background-report-for-Reduction-Roadmap-Finland-2026_0.pdf

Woytowicz, J., Stöckle, L., Präger, L., & Lang, W. (2025). Determination of a dynamic top-down greenhouse gas budget for buildings in Germany. *IOP Conference Series: Earth and Environmental Science, 1554*, 012121. https://doi.org/10.1088/1755-1315/1554/1/012121
