# Validation of the Clima Toolbox tools

Every model in the apps is checked against an established tool, an open reference implementation, a published test or
an exact solution. Each folder holds a report (`README.md`) with the base cases, the assumptions, the reference and the
results; the scripts that produce them; and the result files they write. Every study can be rerun from this folder.

**Release.** Release 0.24.0 changed which design Room Clima recommends (robust choice), not its models. Release 0.23.0 changed the wall U-values Room Clima searches (0.28, 0.21 and 0.15 in place of 0.24, 0.15 and 0.10 W/m²K) and the insulation thickness behind them, not its models. The room studies and five of the six search cases were run with the earlier values and were not repeated; one search case (Mannheim, dwelling, west) was, with the same outcome. The earlier values stay in the code so that they can be rerun. The results hold for release 0.22.0, which changed the heat island's daily profile, the German comfort band in Macro Clima, the ventilation zones, the sky cover fallback and the sky view of windows in Room Clima; the studies these touch were rerun, except outdoor comfort (Ladybug, SOLWEIG), blind control and run time. Before: release 0.21.0 (0.21.0 added Clima Budget and changed no existing model; 0.18.0 to 0.20.1 changed only how Room Clima presents, filters, compares, exports and documents its results, not its models; 0.20.2 corrected the single-wall shading in Micro Clima, which changes only the single-wall cases of the SOLWEIG comparison, rerun). Each report says when its study was run and, where it was run on
an earlier release, that the code it checks has not changed since.

| Model | Used by | Reference | Result | Folder |
|---|---|---|---|---|
| Hourly room model (EN ISO 52016-1 with five changes) | Room Clima | ASHRAE Standard 140-2020 (ASHRAE, 2020a); EnergyPlus 25.2 (Crawley et al., 2001) in 14 climates | Standard 140: 32 of 44 within range (EnergyPlus 43, the standard as written 33); heating 4.8 %, cooling 12.7 % from the reference median | `thermal/` |
| Room Clima's rooms with their operation | Room Clima | EnergyPlus 25.2: 432 rooms in the 6 climates where the settings were chosen, 576 rooms in 8 held-out climates | hourly RMSE 0.50 K and 0.55 K, bias about −0.3 K; degree-hours above 26 °C −6 to −8 % (mild climates −14 to −34 %); same ranking (0.99), same best design in 69 of 72 and 95 of 96 groups, regret at most 1 % of the spread | `thermal/` |
| Search for the best design | Room Clima | simulation of all 7,614 to 20,574 designs of six facades with the app's own engine | the best design found in 42 of 42 combinations of facade and priority, from 4 to 12 % of the designs; 330 of 345 designs on the trade-off front | `search/` |
| Robust choice | Room Clima | test of every design near the best; EnergyPlus 25.2 with the app's control rules and the same slips | same design as the full test in 6 of 6 comparisons; order of the worst cases in EnergyPlus: rank correlation 0.83 to 0.98 | `robustness/` |
| Cooling in Room Clima's rooms: need, design load, capacity class | Room Clima | EnergyPlus 25.2 with ideal loads, 432 rooms in 6 climates, the app's hourly operation | need −3 % over all rooms; design load without bias, standard deviation 3.7 W/m²; the same class in 411 of 432 rooms (95 %), never off by more than one | `thermal/cooling/` |
| Daylight with and without blinds | Room Clima | Radiance (Ward, 1994), 6 rooms × 6 climates | useful daylight within 3.0 points in all 108 cases; mean +1.0 (no blind), −0.3 (interior), −1.1 (exterior) | `daylight/` |
| Run time of the thermal and daylight models | Room Clima | EnergyPlus 25.2 and Radiance 6.0a on the rooms of the two studies above, one core | one room-year 36 ms against 1.40 s (38×; 17× against EnergyPlus at the app's 1-hour step); daylight of one room and climate 0.66 s against 12.4 s (19×; 7× against Radiance at the app's sky resolution); a default run, 18,595 room-years and 200 daylight variants, 11.4 min against about 9 h | `performance/` |
| Blind control rule (a choice of method) | Room Clima | eight rules on the same rooms with the app's own engine, 6 climates × 8 facades | default from 0.16.0 (room air > 23 °C, thresholds by facade below DIN 4108-2): overheating 71 to 104 % of the earlier comfort-driven rule, north 50 to 100 %; daylight 0.6 to 12 points higher | `blinds/` |
| Climate reading: sun, surfaces, psychrometrics, UTCI, adaptive comfort (EN 16798-1, ASHRAE 55) | Macro Clima | pvlib (Holmgren et al., 2018), psychrolib (Meyer & Thevenard, 2019), pythermalcomfort (Tartarini & Schiavon, 2020) | sun within 0.02°; surfaces within 0.2 %; psychrometrics, UTCI and both adaptive bands identical | `climate-reading/` |
| Future climate | Macro, Micro, Room Clima, Clima Morph, Clima Compare | IPCC AR6 Atlas data (Iturbide et al., 2021); official regions (Iturbide et al., 2020); pyepwmorph (McCarty, n.d.) after Belcher et al. (2005) | table written from the Atlas data (identical); region 99.99 %; morphing equal on the annual mean, dew point within 0.01 K, sky infrared within 0.1 W/m²; the same in every app, hour by hour | `future-climate/` |
| Urban heat island | Macro, Micro, Room Clima, Clima Morph, Clima Compare | Theeuwes et al. (2017) with the hourly profile of Koopmans et al. (2020), independent implementation | identical within 0.0001 K; the three apps share one implementation | `urban-heat-island/` |
| Exported weather file | Clima Morph | the shared core's hourly values read back; EnergyPlus 24.2 (U.S. Department of Energy, 2024); Ladybug (Sadeghipour Roudsari & Pak, 2013) | file within its rounding (0.05 °C, 0.5 %, 0.5 W/m²) in every hour; unchanged fields byte for byte; EnergyPlus and Ladybug read all 12 files | `clima-morph/` |
| Two files side by side: alignment, differences, reading | Clima Compare | Macro Clima itself; exact checks (self comparison, swap, a southern twin of Berlin); the shared sun position | 123 figures equal Macro Clima's within 0.005; every difference zero against itself and reversed on swap; the sun's height centres on solar noon within 0.002 h; the season shift lines up the twin in every hour | `clima-compare/` |
| Outdoor comfort | Micro Clima | pvlib, pythermalcomfort, exact solutions; Ladybug Tools (Sadeghipour Roudsari & Pak, 2013); SOLWEIG (Lindberg et al., 2008) | UTCI identical, SolarCal within 0.06 K; sun within 0.02°; ranking of 70 designs 0.97 against Ladybug given Micro Clima's own sky view, shade and surface temperatures (same best design in 6 of 12 cases, the others within 0.3 points); against SOLWEIG, computing geometry and surfaces itself, hourly UTCI 0.99 K RMS on average and design ranking 0.96 over 96 cases, after correcting a single-wall shading error it found (0.20.2) | `outdoor-comfort/` |
| Greenhouse gas budget of a building: sector pathway and allocated budgets | Clima Budget | the published workbook (Betti et al., 2026) and paper (Betti et al., 2025); carbonbudget.eu (CarbonBudget, n.d.); CRREM v2.05 pathways (CRREM, 2025); SBTi Table 6.1 (Science Based Targets initiative, 2025); Woytowicz et al. (2025); Talvitie and Kuittinen (2026) | 21 of 21 checks: all 8,640 workbook cells and the paper's check case (824.74) within 0.0001; 7,687 carbonbudget.eu values within 0.0001; operational sums of every country equal to CRREM v2.05 within 0.00005, as are the workbook's (CRREM V2); allocated budget for Germany within 3 % of Woytowicz et al. | `clima-budget/` |

## Shared calculation core
Since 21 November 2026 Macro, Micro and Room Clima (and, from 27 November 2026, Clima Morph) compute sun position, sun on surfaces (Perez et al., 1990), psychrometrics,
SolarCal, sky longwave (file data, or Clark and Allen (1978) where missing), UTCI (inputs outside the polynomial's range held at
its edge), future climate and the urban heat island with the same code, `shared/climamods.js`, copied verbatim from
Macro Clima. The studies it affects (thermal, room types, daylight, climate reading, outdoor comfort, urban heat island)
were rerun on that code on 21 November 2026; the future-climate code itself did not change. Release 0.17.0 (30 November
2026) put the decisions of 27 November 2026 into the shared core: the warming table is written by `atlas.py` from the
Atlas data, and sky infrared under future warming follows Clark and Allen. It also made the apps fill missing sky radiation
the same way. `future-climate/apps_same.md` rebuilds the weather of every app as its code does it and finds it identical
hour by hour.

## Known limits
- Future climate: a month's mean shift is up to 0.20 K off its Atlas value over the 13 reference files, from the
  blending of the monthly change between mid-month points; kept as a property of the method (decision of 27 November
  2026).
- Room Clima's hourly model is set for its own rooms: in the Standard 140 test box it reaches 32 of 44 ranges and
  overestimates cooling by 12.7 %. In its rooms the settings hold in eight climates not used to choose them. Four of
  the five changes take over EnergyPlus sub-models, so part of the agreement with EnergyPlus comes by construction.
- Overheating in Room Clima is optimistic by about 0.3 K (0.45 K until release 0.21). In mild climates, where degree-hours are few, this
  is 14 to 34 % of the total (Mannheim −14 %), which matters for the DIN 4108-2 check: a result just under the limit is a close call.
- In mild climates "meets every target" can depend on how fast windows and blinds react. When EnergyPlus applies the app's rules every 10 minutes, 39 of 40 near-optimal designs meet
  the targets as in the app; when it applies them once an hour, most of the Mannheim office designs miss the comfort target (5.2 to 7.9 % of hours above the band, 5 % accepted). The
  order of the best designs in Mannheim also changes with it, so they should be read as equivalent (`thermal/near-optimal/`).
- The robust choice rests on assumed slips (windows half open, no night ventilation, blinds every second day, 30 % more internal heat), one at a time, checked for three facades
  in Mannheim. EnergyPlus agrees on the order of the worst cases, less on their size: up to 11 percentage points lower in an office (`robustness/`).
- Cooling in Room Clima's rooms is compared for the sensible need, the design load and the class. The removal of moisture, the seasonal
  efficiencies and the chilled-ceiling rule are not compared with a reference.
- Micro Clima's surface heat balance, shading geometry and wind factors are not checked against an independent model.
- Not yet checked independently: the Givoni-Milne strategy zones of Macro Clima, except the humidity limit for
  ventilation and fans, read from Givoni (1992). The German national annex comfort band is the same in every app, but its
  text could only be compared with a withdrawn draft and a public guide.
- Daylight blinds are modelled as a diffusing layer; the angle dependence of venetian slats is not modelled.
- Daylight is compared in one room type (a cellular office) and for useful daylight only, against two-phase Radiance,
  which spreads the sun over sky patches. EN 17037 levels, sDA, ASE and the lighting estimate are not compared.
- Window airflow follows EN 16798-7 in every climate, one current standard throughout, with wind left out on purpose;
  it is an assumption of the method and is not compared with another airflow model.
- Clima Budget: the CRREM pathway files are licensed individually, so checks V1f and V1g run only where a copy is at
  hand.

Verification checks that the code computes the model it claims to. Validation compares the model with another
established model. Neither compares the tools with measured buildings or outdoor spaces; that is beyond the scope of
these studies.

## Software
- EnergyPlus 25.2.0 (build cf7368216c) (U.S. Department of Energy, 2025), through `pyenergyplus-lbnl` 25.2.0 (Wang, n.d.);
  EnergyPlus 24.2.0 for the runs before 21 November 2026, which 25.2 reproduces
- Radiance 6.0a (as shipped with pyradiance 1.3.1; Lawrence Berkeley National Laboratory, n.d.)
- Node.js 22
- Python 3.13 with numpy, pandas, scipy, pvlib 0.16.1, pythermalcomfort 4.8.1, ladybug-comfort 0.19.18, pyepwmorph
  3.6.1, psychrolib 2.5.0, shapely 2.2

## Running
```
python3 weather/fetch.py && node weather/app_epw.js        # reference weather files
export EPLUS=/path/to/energyplus WORK=/tmp/clima-validation  # optional; WORK defaults to validation/_work
```
Then follow "How to rerun" in each folder. `lib/app.js` loads the built Room Clima engine (`room/build/worker.js`), so
build Room Clima first (`python3 room/build.py`).

## Runs
The results were produced between 20 November and 23 December 2026, with the code at the commit that adds them. The studies affected by the
shared core were run again on 21 November 2026. Room Clima's room and cooling studies, the window diagnostic, the urban heat island, the
checks of the shared core, Clima Morph and Clima Compare were run on 22 December 2026 for release 0.22.0. The thermal studies were rerun later on 21 November 2026 with
EnergyPlus 25.2, the standard as written without the sky treatment of EnergyPlus, each change tested on its own, and
the held-out climates added. The run-time study (`performance/`) was run on 28 November 2026 on release 0.13.2. The future-climate, Clima Morph, Clima Compare and urban heat island checks were rerun on 30 November 2026 on release 0.17.0. The Clima Budget checks were run on 18 December 2026 on release 0.21.0. Earlier runs, on earlier versions, are kept in `history/` folders where they were
published.

## References
<!-- refs: ashrae140 crawley2001 usdoe2025 pyenergyplus ward1994 holmgren2018 meyer2019 tartarini2020 iturbide2021 iturbide2020 mccarty belcher2005 theeuwes2017 koopmans2020 givoni1992 roudsari2013 perez1990 clark1978 usdoe2024 pyradiance lindberg2008 betti2025 betti2025data carbonbudget_eu crrem_v205 sbti_embodied woytowicz2025 talvitie2026 -->

ASHRAE. (2020a). *ANSI/ASHRAE Standard 140-2020: Method of test for evaluating building performance simulation software*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Belcher, S. E., Hacker, J. N., & Powell, D. S. (2005). Constructing design weather data for future climates. *Building Services Engineering Research and Technology, 26*(1), 49–61. https://doi.org/10.1191/0143624405bt112oa

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2025). A framework for 1.5°C-aligned GHG budgets in architecture. *Buildings & Cities, 6*(1), 996–1009. https://doi.org/10.5334/bc.664

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2026). *1.5°C-aligned CO₂ budgeting tool for buildings* (Version 2.0.1) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.18184411

CarbonBudget. (n.d.). *CarbonBudget: A data-driven tool for 1.5° aligned buildings* [Web application]. https://www.carbonbudget.eu

Clark, G., & Allen, C. P. (1978). The estimation of atmospheric radiation for clear and cloudy skies. In *Proceedings of the 2nd National Passive Solar Conference* (pp. 675–678). AS/ISES.

Crawley, D. B., Lawrie, L. K., Winkelmann, F. C., Buhl, W. F., Huang, Y. J., Pedersen, C. O., Strand, R. K., Liesen, R. J., Fisher, D. E., Witte, M. J., & Glazer, J. (2001). EnergyPlus: Creating a new-generation building energy simulation program. *Energy and Buildings, 33*(4), 319–331. https://doi.org/10.1016/S0378-7788(00)00114-6

CRREM. (2025). *CRREM pathways* (Version 2.05) [Data set]. Carbon Risk Real Estate Monitor. https://www.crrem.org

Givoni, B. (1992). Comfort, climate analysis and building design guidelines. *Energy and Buildings, 18*(1), 11–23. https://doi.org/10.1016/0378-7788(92)90047-K

Holmgren, W. F., Hansen, C. W., & Mikofski, M. A. (2018). pvlib python: A python package for modeling solar energy systems. *Journal of Open Source Software, 3*(29), 884. https://doi.org/10.21105/joss.00884

Iturbide, M., Fernández, J., Gutiérrez, J. M., Bedia, J., Cimadevilla, E., Díez-Sierra, J., Manzanas, R., Casanueva, A., Baño-Medina, J., Milovac, J., Herrera, S., Cofiño, A. S., San Martín, D., García-Díez, M., Hauser, M., Huard, D., & Yelekçi, Ö. (2021). *Repository supporting the implementation of FAIR principles in the IPCC-WGI Atlas* (Version v2.0-final) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.5171760

Iturbide, M., Gutiérrez, J. M., Alves, L. M., Bedia, J., Cerezo-Mota, R., Cimadevilla, E., Cofiño, A. S., Di Luca, A., Faria, S. H., Gorodetskaya, I. V., Hauser, M., Herrera, S., Hennessy, K., Hewitt, H. T., Jones, R. G., Krakovska, S., Manzanas, R., Martínez-Castro, D., Narisma, G. T., … Vera, C. S. (2020). An update of IPCC climate reference regions for subcontinental analysis of climate model data: Definition and aggregated datasets. *Earth System Science Data, 12*(4), 2959–2970. https://doi.org/10.5194/essd-12-2959-2020

Koopmans, S., Heusinkveld, B. G., & Steeneveld, G. J. (2020). A standardized Physical Equivalent Temperature urban heat map at 1-m spatial resolution to facilitate climate stress tests in the Netherlands. *Building and Environment, 181*, 106984. https://doi.org/10.1016/j.buildenv.2020.106984

Lawrence Berkeley National Laboratory. (n.d.). *pyradiance: Python interface for Radiance* (Version 1.3.1) [Computer software]. https://github.com/LBNL-ETA/pyradiance

Lindberg, F., Holmer, B., & Thorsson, S. (2008). SOLWEIG 1.0: Modelling spatial variations of 3D radiant fluxes and mean radiant temperature in complex urban settings. *International Journal of Biometeorology, 52*(7), 697–713. https://doi.org/10.1007/s00484-008-0162-7

McCarty, J. (n.d.). *pyepwmorph* (Version 3.6.1) [Computer software]. https://github.com/justinfmccarty/pyepwmorph

Meyer, D., & Thevenard, D. (2019). PsychroLib: A library of psychrometric functions to calculate thermodynamic properties of air. *Journal of Open Source Software, 4*(33), 1137. https://doi.org/10.21105/joss.01137

Perez, R., Ineichen, P., Seals, R., Michalsky, J., & Stewart, R. (1990). Modeling daylight availability and irradiance components from direct and global irradiance. *Solar Energy, 44*(5), 271–289. https://doi.org/10.1016/0038-092X(90)90055-H

Sadeghipour Roudsari, M., & Pak, M. (2013). Ladybug: A parametric environmental plugin for Grasshopper to help designers create an environmentally-conscious design. In *Proceedings of BS2013: 13th Conference of the International Building Performance Simulation Association*, Chambéry, France. IBPSA.

Science Based Targets initiative. (2025). *Embodied carbon pathway development description* [Draft, prepared with Ramboll]. https://files.sciencebasedtargets.org/production/files/DRAFT_SBTi_Embodied-carbon-pathway-development-description.pdf

Talvitie, I., & Kuittinen, M. (2026). *Reduction Roadmap Finland 1.0: Background report*. Aalto University. https://www.aalto.fi/sites/default/files/2026-11/Background-report-for-Reduction-Roadmap-Finland-2026_0.pdf

Tartarini, F., & Schiavon, S. (2020). pythermalcomfort: A Python package for thermal comfort research. *SoftwareX, 12*, 100578. https://doi.org/10.1016/j.softx.2020.100578

Theeuwes, N. E., Steeneveld, G. J., Ronda, R. J., & Holtslag, A. A. M. (2017). A diagnostic equation for the daily maximum urban heat island effect for cities in northwestern Europe. *International Journal of Climatology, 37*(1), 443–454. https://doi.org/10.1002/joc.4717

U.S. Department of Energy. (2024). *EnergyPlus version 24.2 documentation: Engineering reference; Auxiliary programs*. https://energyplus.net/documentation

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation

Wang, T. (n.d.). *pyenergyplus_lbnl: Standalone Python package of the EnergyPlus API* (Version 25.2.0) [Computer software]. Lawrence Berkeley National Laboratory. https://github.com/taoning/pyenergyplus

Ward, G. J. (1994). The RADIANCE lighting simulation and rendering system. In *Proceedings of the 21st Annual Conference on Computer Graphics and Interactive Techniques (SIGGRAPH '94)* (pp. 459–472). ACM. https://doi.org/10.1145/192161.192286

Woytowicz, J., Stöckle, L., Präger, L., & Lang, W. (2025). Determination of a dynamic top-down greenhouse gas budget for buildings in Germany. *IOP Conference Series: Earth and Environmental Science, 1554*, 012121. https://doi.org/10.1088/1755-1315/1554/1/012121
