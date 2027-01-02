# Validation of the Clima Toolbox tools

The main models in the apps are checked against an established tool, an open reference implementation, a published test or
an exact solution. The parts not yet checked are listed under "Known limits". Each folder holds a report (`README.md`) with the base cases, the assumptions, the reference and the
results; the scripts that produce them; and the result files they write. Every study can be rerun from this folder.

**Release.** This overview holds for release 0.32.0. Each report says when its study was run; "Runs" below lists what has changed since.

| Model | Used by | Reference | Result | Folder |
|---|---|---|---|---|
| Hourly room model (EN ISO 52016-1 with six changes) | Room Clima | ASHRAE Standard 140-2020 (ASHRAE, 2020a); EnergyPlus 25.2 (Crawley et al., 2001) in 14 climates | Standard 140: 42 of 44 within range (EnergyPlus 43, the standard as written 33); heating 3.6 %, cooling 2.8 % from the reference median | `thermal/` |
| Room Clima's rooms with their operation | Room Clima | EnergyPlus 25.2: 432 rooms in the 6 climates where the settings were chosen, 576 rooms in 8 others, held out for 4 of the 6 changes | hourly RMSE 0.33 K and 0.39 K, bias −0.01 and −0.05 K; degree-hours above 26 °C −1 to −2 % (mild and cold climates −3 to −15 %); same ranking (0.98 and 0.99), same best design in 71 of 72 and 96 of 96 groups, regret at most 0.3 % of the spread | `thermal/` |
| DIN 4108-2 check on the weather of the standard; gains of DIN V 18599-10 | Room Clima | the test reference years of the three regions, 320 designs; the profiles of DIN V 18599-10 | same verdict for 97 to 99 % of designs in Mannheim, 91 to 95 % in Berlin; office heating +28 % with the lower gains | `thermal/din-weather/` |
| Choices inside the thermal model: angle curve of the glazing, wind at the station or at the facade, convection inside | Room Clima | the EnergyPlus runs of the 1,008 rooms above | EnergyPlus's own curve of each glazing does not improve the match (RMSE 0.35 and 0.41 K against 0.33 and 0.39 K); convection inside from the temperature difference cuts the RMSE from 0.46 to 0.33 K in the calibration climates and from 0.50 to 0.39 K in the others, adopted with release 0.32.0 | `thermal/choices/` |
| Search for the best design | Room Clima | simulation of all 7,614 to 20,574 designs of seven facades in five climates with the app's own engine | the best design found in 49 of 49 combinations of facade and priority, from 4 to 10 % of the designs; 422 of 463 designs on the trade-off front; the least carbon in 5 of 5 | `search/` |
| Robust choice | Room Clima | test of every design near the best; EnergyPlus 25.2 with the app's control rules and the same cases of use | five facades in Mannheim, Bologna and San Francisco: the same design as the full test in 10 of 10 comparisons; order of the worst cases in EnergyPlus: rank correlation 0.84 to 1.00 | `robustness/` |
| Cooling in Room Clima's rooms: need, design load, capacity class | Room Clima | EnergyPlus 25.2 with ideal loads, 432 rooms in 6 climates, the app's hourly operation | need −2 % over all rooms; design load −0.8 W/m² on average, standard deviation 5.1 W/m² (single offices in Ho Chi Minh City up to 43 W/m² lower); the same class in 406 of 432 rooms (94 %), never off by more than one | `thermal/cooling/` |
| Daylight with and without blinds | Room Clima | Radiance (Ward, 1994), 6 rooms × 6 climates | useful daylight within 3.1 points in all 108 cases; mean +1.0 (no blind), −0.3 (interior), −1.0 (exterior) | `daylight/` |
| Run time of the thermal and daylight models | Room Clima | EnergyPlus 25.2 and Radiance 6.0a on the rooms of the two studies above, one core | one room-year 13 ms against 1.72 s (about 125×; 48× against EnergyPlus at the app's 1-hour step; full matrix every hour 169 ms); daylight of one room and climate 0.67 s against 12.7 s (19×; 6× against Radiance at the app's sky resolution); a default run, 15,912 room-years and 200 daylight variants, 3 min on two workers against about 10 h on one core | `performance/` |
| Blind control rule (a choice of method) | Room Clima | eight rules on the same rooms with the app's own engine, 6 climates × 8 facades | default from 0.16.0 (room air > 23 °C, thresholds by facade below DIN 4108-2): overheating 71 to 104 % of the earlier comfort-driven rule, north 50 to 100 %; daylight 0.6 to 12 points higher | `blinds/` |
| Daylight and energy targets (a choice of method) | Room Clima | EN 17037 levels in 32,400 room cases of the app; all designs of the search study | daylight steps set from the comparison (0.25.0): 40, 60, 70 % useful daylight in offices and schools, near the medians of the minimum, medium and high level; 60, 70, 80 % in dwellings. Energy targets: own proposal for temperate climates, without a published source; no design of the office in Ho Chi Minh City reaches the limit | `targets/` |
| Climate reading: sun, surfaces, psychrometrics, UTCI, adaptive comfort (EN 16798-1, ASHRAE 55) | Macro Clima | pvlib (Holmgren et al., 2018), psychrolib (Meyer & Thevenard, 2019), pythermalcomfort (Tartarini & Schiavon, 2020) | sun within 0.02°; surfaces within 0.2 %; psychrometrics, UTCI and both adaptive bands identical | `climate-reading/` |
| PV potential | Macro Clima, Clima Compare | pvlib (Holmgren et al., 2018): the PVWatts version 5 chain (Dobos, 2014) with the app's assumptions, 11 planes and 4 roof layouts in 13 climates | yearly yield within 0.11 %, monthly within 0.42 %, rows on a roof within 0.08 %, after correcting the size of the inverter | `climate-reading/` |
| Givoni-Milne strategy zones | Macro Clima, Clima Compare | the criteria recalculated with pythermalcomfort, psychrolib and pvlib, 14 climates; Climate Consultant (Milne, n.d.) for Atlanta, as printed in Watson (2020) | code: 10 of 1.96 million answers differ; method: 10 of 16 zones within 100 hours a year of Climate Consultant, low-mass solar gain 443 h fewer, ventilation 359 h more | `climate-reading/` |
| Future climate | Macro, Micro, Room Clima, Clima Morph, Clima Compare | IPCC AR6 Atlas data (Iturbide et al., 2021); official regions (Iturbide et al., 2020); pyepwmorph (McCarty, n.d.) after Belcher et al. (2005) | table written from the Atlas data (identical); region 99.99 %; morphing equal on the annual mean, dew point within 0.01 K, sky infrared within 0.1 W/m²; the same in every app, hour by hour | `future-climate/` |
| Urban heat island | Macro, Micro, Room Clima, Clima Morph, Clima Compare | Theeuwes et al. (2017) with the hourly profile of Koopmans et al. (2020), independent implementation | identical within 0.0001 K; the three apps share one implementation | `urban-heat-island/` |
| Exported weather file | Clima Morph | the shared core's hourly values read back; EnergyPlus 24.2 (U.S. Department of Energy, 2024); Ladybug (Sadeghipour Roudsari & Pak, 2013) | file within its rounding (0.05 °C, 0.5 %, 0.5 W/m²) in every hour; unchanged fields byte for byte; EnergyPlus and Ladybug read all 12 files | `clima-morph/` |
| Two files side by side: alignment, differences, reading | Clima Compare | Macro Clima itself; exact checks (self comparison, swap, a southern twin of Berlin); Berlin against Sydney; a recount from the files with pvlib | 123 figures equal Macro Clima's within 0.005; every difference zero against itself and reversed on swap; the sun's height centres on solar noon within 0.002 h; the season shift lines up the twin in every hour and Sydney's warmest and coldest months within one month; filtered figures equal the recount | `clima-compare/` |
| Outdoor comfort | Micro Clima | pvlib, pythermalcomfort, exact solutions; Ladybug Tools (Sadeghipour Roudsari & Pak, 2013); SOLWEIG (Lindberg et al., 2008); EnergyPlus 25.2 | UTCI identical, SolarCal within 0.06 K; sun within 0.02°; ground and wall temperatures within 0.36 to 0.72 K RMS of EnergyPlus, hours of sun in 13 enclosures within 33 a year; ranking of 70 designs 0.96 against Ladybug given Micro Clima's own sky view, shade and surface temperatures (same best design in 6 of 12 cases, the others within 0.6 points); against SOLWEIG, computing geometry and surfaces itself, hourly UTCI 0.99 K RMS on average and design ranking 0.96 over 96 cases, after correcting a single-wall shading error it found (0.20.2); uncertain values leave the recommended design unchanged in 91 % of 3,420 comparisons | `outdoor-comfort/` |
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
- Room Clima's hourly model is set for its own rooms. In the Standard 140 test box it reaches 42 of 44 ranges, but overheating there is 9 % above EnergyPlus over 14 climates. In its rooms the settings hold in eight climates; these were not used to choose changes 3 to 6. Three of
  the six changes take over EnergyPlus sub-models, so part of the agreement with EnergyPlus comes by construction.
- Overheating in Room Clima is off by 1 to 2 % over all rooms. In mild and cold climates, where degree-hours are few, this
  is 3 to 15 % too low (Mannheim −3 %, San Francisco −15 %), which matters for the DIN 4108-2 check: a result just under the limit is a close call.
- Near the best the designs are close to each other: EnergyPlus confirms 49 of 50 near-best designs, but orders them differently (rank correlation 0.65 to 0.67, `thermal/near-optimal/`). Room Clima therefore recommends a robust design among them.
- The robust choice is checked for five facades in Mannheim, Bologna and San Francisco, one case of different use at a time. It is not made in hot climates, where no design is comfortable without cooling. EnergyPlus agrees on the order of the worst cases, less on
  their size: up to 14 percentage points lower in an office (`robustness/`).
- Cooling in Room Clima's rooms is compared for the sensible need, the design load and the class. The removal of moisture, the seasonal
  efficiencies and the chilled-ceiling rule are not compared with a reference.
- Micro Clima's wind factors are not checked against an independent model or measurements. Wind in streets comes from a published formula; shelter and courtyards are assumptions. In a windy, cool
  climate (San Francisco) twice the wind in streets changes the recommended shelter, elsewhere hardly (`outdoor-comfort/sensitivity.md`). Evaporation from grass and paving is not checked against a model either.
- Macro Clima's PV potential agrees with pvlib for the same assumptions. The assumptions themselves (14 % losses, 0.37 % less power per
  kelvin, open-rack mounting) are fixed and not compared with measured yields.
- The criteria of the Givoni-Milne strategy zones are assumptions, reconstructed from Climate Consultant. They could be compared with that
  program for one city only: hours of passive solar gain with low mass come out lower and hours of heating higher; ventilation and fans count more humid air on purpose (Givoni, 1992).
- The German national annex comfort band comes from the draft that went into DIN EN 16798-1:2022-03. Two public sources agree with it; the text of the standard itself was not read. It is the same in every app.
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
The results were produced between 20 November 2026 and 1 January 2027. For release 1.0 every study was either run again on the code of release 0.29.0 or later, or its app side was compared with the code of its last run; for blind control the table gives the reason why the earlier run stands. The comparison is done by `unchanged.py`: it runs the app's step of
a study with an earlier release and with the present code and compares every number it writes. Where nothing differs, the comparison with the reference tool stands.

| Study | Last run | Release |
|---|---|---|
| Thermal engine (Standard 140, 14 climates), window diagnostic, rooms, choices inside the thermal model, cooling, near-best designs | 2 January 2027 | 0.32.0 |
| Urban heat island | 31 December 2026 | 0.29.0, same tables as before |
| Clima Compare | 30 December 2026 | 0.29.0 |
| Climate reading | 31 December 2026 | 0.29.0, same tables as before |
| PV potential; strategy zones | 30 December 2026 | 0.29.0 |
| Clima Morph | hourly values 31 December 2026; reading by Ladybug 30 November, by EnergyPlus 27 November | 0.29.0; 0.17.0 and before, files without relative humidity are written correctly since 0.29.0 (`core_checks.js`) |
| Search, robust choice | 2 January 2027 | 0.32.0; finer window sizes 0.30.0 |
| Daylight and energy targets | energy 2 January 2027; daylight 23 December 2026 | 0.32.0; 0.25.0 |
| Daylight | 2 January 2027 | 0.32.0 |
| DIN 4108-2 check on the weather of the standard | 30 December 2026 | after 0.28.0, with the wind of the weather station; the three weather files are not in the repository |
| Blind control | 29 November 2026 | 0.15.0; compares rules with each other, the rule chosen has not changed |
| Outdoor comfort | 23 December 2026; SOLWEIG 12 December, one climate again on 23 December | 0.25.0; what Micro Clima gives to the comparisons with pvlib, EnergyPlus, Ladybug and SOLWEIG is the same with 0.29.0 in every number (`unchanged.py`); so is the sensitivity study, compared for San Francisco |
| Future climate | same weather in every app 31 December 2026; the rest 30 November | 0.29.0; 0.17.0 |
| Run time | 1 January 2027 | 0.30.0 |
| Clima Budget | 18 December 2026 | 0.21.0; its calculation has not changed since |

Later changes to what the studies cover:

- 0.20.2 corrected the single-wall shading in Micro Clima; the SOLWEIG cases it touches were rerun.
- 0.22.0 changed the daily profile of the heat island, the German comfort band in Macro Clima, the ventilation zones, the fallback for missing sky cover and the sky view of
  windows in Room Clima. The studies this touches were rerun, except SOLWEIG, blind control and run time.
- 0.23.0 changed the wall U-values Room Clima searches, not its models. The studies that used the earlier values were rerun with the present ones for 0.29.0, except two cases of the search in
  hot climates; the earlier values stay in the code.
- 0.24.0 changed which design Room Clima recommends, not its models.
- 0.25.0 changed the daylight words and the daylight target of dwellings in Room Clima (`targets/`), which leaves the search and robustness results as they are, and the wind in Micro Clima's enclosures and the strength of canopy cooling; the outdoor comfort studies were rerun, SOLWEIG for the 14 enclosures in Phoenix only.

- 0.27.0 made Clima Morph the only app that changes a weather file and moved canopy cooling there from Micro Clima, with the same values. The checks of Clima Morph and Clima Compare were rerun on 25 December 2026.
- 0.29.0: Micro and Room Clima read weather files with several records per hour as hourly means, with Macro Clima's reader, now in the shared core. Before, they took the first 8,760 rows as the
  year. Hourly files are read as before, so no study changes (`climate-reading/core_checks.js`, 29 December 2026). Macro Clima and Clima Compare average the wind direction of such files over the circle,
  and calculate relative humidity or dew point where a file lacks one of them. Clima Morph no longer writes "NaN" into the dew point and sky radiation of a file without relative humidity.
- 0.29.0: the inverter in Macro Clima's PV potential is sized by its AC rating, as PVWatts defines it: yearly yields change by −0.4 to +0.3 % (`climate-reading/`).
- 0.29.0: the coloured floor of the 3D room in Room Clima counts the blinds and uses the light range of the use, as the daylight figure does. Before, it showed the room without blinds, and dwellings with the range of offices. Figures and recommendations were not affected. `core_checks.js` compares the two.
- 0.29.0: Room Clima takes energy in Germany from a run with the gains of DIN V 18599-10 (`thermal/din-weather/`). The search, targets, robustness and near-best studies were rerun with them.
- 0.29.0: Room Clima takes the carbon of electricity from the country of the weather file (means of CRREM v2.05), 0.25 kg CO₂e/kWh only where CRREM has no single value. In the example only the designs under Lowest overall carbon change. The search study was rerun with the factor of each country. `core_checks.js` tests which factor a country gets.
- 0.30.0: the thermal engine solves each hour in another, faster way. Compared with `unchanged.py`: the same numbers in the engine study (709 files), at most 0.000000002 K in the 1,008 rooms of the room study, and the same designs and values in the search of three rooms (1,017,610 values). In the cooled run a room held at its limit no longer counts as above it (`performance/`); the cooling, search and near-best studies were run before this change.
- 0.30.0: the best design as planned is kept when it passes every case of use; the robustness study was run again with this rule.
- 0.30.0: the search for the lowest overall carbon tries two changes at a time. The search, robustness and run-time studies include it; the other studies do not use it.
- 0.29.0: Compare, Morph and Micro can show imperial units, like Macro. Calculations stay in SI (`climate-reading/`).
- 0.31.0: the exterior convection of Room Clima uses the wind at the facade, with the factors that belong to it, in place of the wind of the weather station. Every study that runs the thermal model was run again, except blind control, which compares rules with each other, and the DIN 4108-2 check on the weather of the standard, for which the three weather files are needed. The run time does not change.
- 0.32.0: the convection on the inner surfaces of Room Clima follows the temperature difference between surface and air, in place of fixed values. Every study that runs the thermal model was run again, except blind control and the DIN 4108-2 check, for the same reasons as in 0.31.0. A run of the thermal model takes about a quarter longer.

Runs of 21 November 2026 with EnergyPlus 24.2 gave the same results as 25.2. Earlier runs are kept in `history/` folders where they were published.

## References
<!-- refs: ashrae140 crawley2001 usdoe2025 pyenergyplus ward1994 holmgren2018 meyer2019 tartarini2020 iturbide2021 iturbide2020 mccarty belcher2005 theeuwes2017 koopmans2020 givoni1992 roudsari2013 perez1990 clark1978 usdoe2024 pyradiance dobos2014 watson2020 milneCC lindberg2008 betti2025 betti2025data carbonbudget_eu crrem_v205 sbti_embodied woytowicz2025 talvitie2026 -->

ASHRAE. (2020a). *ANSI/ASHRAE Standard 140-2020: Method of test for evaluating building performance simulation software*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Belcher, S. E., Hacker, J. N., & Powell, D. S. (2005). Constructing design weather data for future climates. *Building Services Engineering Research and Technology, 26*(1), 49–61. https://doi.org/10.1191/0143624405bt112oa

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2025). A framework for 1.5°C-aligned GHG budgets in architecture. *Buildings & Cities, 6*(1), 996–1009. https://doi.org/10.5334/bc.664

Betti, G., Spaar, I., Bachmann, D., Jerosch-Herold, A., Kühner, E., Yang, R., Avhad, K., & Sinning, S. (2026). *1.5°C-aligned CO₂ budgeting tool for buildings* (Version 2.0.1) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.18184411

CarbonBudget. (n.d.). *CarbonBudget: A data-driven tool for 1.5° aligned buildings* [Web application]. https://www.carbonbudget.eu

Clark, G., & Allen, C. P. (1978). The estimation of atmospheric radiation for clear and cloudy skies. In *Proceedings of the 2nd National Passive Solar Conference* (pp. 675–678). AS/ISES.

Crawley, D. B., Lawrie, L. K., Winkelmann, F. C., Buhl, W. F., Huang, Y. J., Pedersen, C. O., Strand, R. K., Liesen, R. J., Fisher, D. E., Witte, M. J., & Glazer, J. (2001). EnergyPlus: Creating a new-generation building energy simulation program. *Energy and Buildings, 33*(4), 319–331. https://doi.org/10.1016/S0378-7788(00)00114-6

CRREM. (2025). *CRREM pathways* (Version 2.05) [Data set]. Carbon Risk Real Estate Monitor. https://www.crrem.org

Dobos, A. P. (2014). *PVWatts version 5 manual* (NREL/TP-6A20-62641). National Renewable Energy Laboratory.

Givoni, B. (1992). Comfort, climate analysis and building design guidelines. *Energy and Buildings, 18*(1), 11–23. https://doi.org/10.1016/0378-7788(92)90047-K

Holmgren, W. F., Hansen, C. W., & Mikofski, M. A. (2018). pvlib python: A python package for modeling solar energy systems. *Journal of Open Source Software, 3*(29), 884. https://doi.org/10.21105/joss.00884

Iturbide, M., Fernández, J., Gutiérrez, J. M., Bedia, J., Cimadevilla, E., Díez-Sierra, J., Manzanas, R., Casanueva, A., Baño-Medina, J., Milovac, J., Herrera, S., Cofiño, A. S., San Martín, D., García-Díez, M., Hauser, M., Huard, D., & Yelekçi, Ö. (2021). *Repository supporting the implementation of FAIR principles in the IPCC-WGI Atlas* (Version v2.0-final) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.5171760

Iturbide, M., Gutiérrez, J. M., Alves, L. M., Bedia, J., Cerezo-Mota, R., Cimadevilla, E., Cofiño, A. S., Di Luca, A., Faria, S. H., Gorodetskaya, I. V., Hauser, M., Herrera, S., Hennessy, K., Hewitt, H. T., Jones, R. G., Krakovska, S., Manzanas, R., Martínez-Castro, D., Narisma, G. T., … Vera, C. S. (2020). An update of IPCC climate reference regions for subcontinental analysis of climate model data: Definition and aggregated datasets. *Earth System Science Data, 12*(4), 2959–2970. https://doi.org/10.5194/essd-12-2959-2020

Koopmans, S., Heusinkveld, B. G., & Steeneveld, G. J. (2020). A standardized Physical Equivalent Temperature urban heat map at 1-m spatial resolution to facilitate climate stress tests in the Netherlands. *Building and Environment, 181*, 106984. https://doi.org/10.1016/j.buildenv.2020.106984

Lawrence Berkeley National Laboratory. (n.d.). *pyradiance: Python interface for Radiance* (Version 1.3.1) [Computer software]. https://github.com/LBNL-ETA/pyradiance

Lindberg, F., Holmer, B., & Thorsson, S. (2008). SOLWEIG 1.0: Modelling spatial variations of 3D radiant fluxes and mean radiant temperature in complex urban settings. *International Journal of Biometeorology, 52*(7), 697–713. https://doi.org/10.1007/s00484-008-0162-7

McCarty, J. (n.d.). *pyepwmorph* (Version 3.6.1) [Computer software]. https://github.com/justinfmccarty/pyepwmorph

Meyer, D., & Thevenard, D. (2019). PsychroLib: A library of psychrometric functions to calculate thermodynamic properties of air. *Journal of Open Source Software, 4*(33), 1137. https://doi.org/10.21105/joss.01137

Milne, M. (n.d.). *Climate Consultant* (Version 6) [Computer software]. UCLA Energy Design Tools Group. https://www.sbse.org/resources/climate-consultant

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

Watson, D. (2020). Bioclimatic design. In V. Loftness (Ed.), *Sustainable built environments* (pp. 19–41). Springer. https://doi.org/10.1007/978-1-0716-0684-1_225

Woytowicz, J., Stöckle, L., Präger, L., & Lang, W. (2025). Determination of a dynamic top-down greenhouse gas budget for buildings in Germany. *IOP Conference Series: Earth and Environmental Science, 1554*, 012121. https://doi.org/10.1088/1755-1315/1554/1/012121
