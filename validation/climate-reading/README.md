# Climate reading (Macro Clima)

**What is checked.** The calculation core of Macro Clima (`macro/core.js`):
- sun position;
- sun on walls and roofs;
- psychrometrics;
- UTCI;
- the adaptive comfort bands of EN 16798-1 (CEN, 2019) and ASHRAE 55 (ASHRAE, 2020b);
- the PV potential (PVWatts version 5; Dobos, 2014).

Each is checked against an open reference implementation on the 13 reference weather files of `weather/`.
Future climate and urban heat island have their own folders.

**Result in short** (`verification.md`):
- **Sun position:** within 0.02° of NREL's algorithm (Reda & Andreas, 2004), in pvlib (Holmgren et al.,
  2018), apparent elevation.
- **Sun on walls and roofs:** annual totals within 0.2 % of pvlib's Perez model (Perez et al., 1990); hourly RMS up to 1.6 W/m².
- **Psychrometrics:** identical to psychrolib (Meyer & Thevenard, 2019; wet bulb within 0.0005 K).
- **UTCI:** identical to pythermalcomfort (Tartarini & Schiavon, 2020; within 2e-11 K).
- **Adaptive bands:** identical to pythermalcomfort for the same running mean, EN 16798-1 category II and ASHRAE 55
  80 % acceptability (within 1e-6 K).
- **PV potential** (`pv.md`): yearly yield within 0.11 % of pvlib on 11 planes, monthly yield within 0.42 %; rows on a flat roof within 0.08 %.

| Part | Reference | Base cases |
|---|---|---|
| Sun position | pvlib 0.16.1, NREL SPA, apparent elevation (with refraction, as the app) | 13 files, all hours, at mid-hour |
| Sun on surfaces | pvlib Perez 1990, the app's sun, albedo 0.2 | 4 walls and the roof × 13 files |
| Psychrometrics | psychrolib (SI) | 2,000 random states, −30 to 45 °C, 800 to 1,050 hPa |
| UTCI | pythermalcomfort 4.8.1 | 2,000 random conditions inside the polynomial's range |
| Adaptive comfort, EN 16798-1 | pythermalcomfort `adaptive_en` and an independent exponential running mean | 13 files, every day |
| Adaptive comfort, ASHRAE 55 | pythermalcomfort `adaptive_ashrae` and an independent 7-day prevailing mean | 13 files, every day with a prevailing mean of 10 to 33.5 °C |
| PV potential | pvlib 0.16.1, its own sun position and the whole chain to AC power | 11 planes and 4 roof layouts with rows × 13 files |

**Method choices made visible by the checks.**
- **Running mean outdoor temperature.** The app uses the exponential running mean of EN 16798-1, run twice over the
  typical year so that 1 January follows 31 December. pythermalcomfort uses the standard's 7-day approximation. The two
  forms differ by up to 3.7 K on single days; both are allowed by the standard.
- **Lower comfort limit.** It applies from a running mean of 15 °C. Below that, the app holds it at its 15 °C value.

## PV potential
**What is compared.** The app and pvlib get the same hourly weather and the same fixed assumptions. Everything else in the reference is pvlib's: sun position (Reda & Andreas, 2004), sunlight on the panel (Perez et al., 1990),
reflection at the glass (Martin & Ruiz, 2001), cell temperature (Faiman, 2008), DC power, losses and inverter (Dobos, 2014). For rows on a flat roof, shaded cells follow Martínez-Moreno et al. (2010) and
the loss of diffuse light Passias and Källbäck (1984). In the app and in the reference alike, light reflected from the roof is reduced by the covered share; this is an assumption and is not tested.

**Result.** The largest differences are in the Mannheim file, where the sun on surfaces differs too (up to 0.18 % a year, see `verification.md`). In 12 of 13 files every plane is within 0.05 %.

**What the comparison corrected.** The ratio of panel power to inverter power (1.2) was applied to the inverter's DC side. PVWatts defines it by the AC rating: the inverter of 1 kWp of panels then delivers up to
833 W, not 800 W. Yearly yields change by −0.4 to +0.3 %: up where sunny, cold hours
often reached the old limit (Yellowknife, Denver), slightly down elsewhere, since a larger inverter runs at lower load. The best plane of the 11 bundled files changes by less than 0.1 %.

**Not tested.** The assumptions themselves (14 % losses, 0.37 % per kelvin, open-rack mounting) and measured yields.

## How to rerun
```
python3 weather/fetch.py
cd climate-reading && node dump.js && python3 verify.py      # pip install pvlib pythermalcomfort psychrolib
node pv_dump.js && python3 pv_verify.py                 # writes pv.md
node core_checks.js                                     # needs no other tool
```

## Earlier record
`history/report_7nov2026.md` records the first verification of 7 November 2026. It covered more parts (PMV, MRT with
sky exchange, degree days, comfort bands, extremes, sky classes, driving rain, wind roses, the EPW reader, the
interface) and a comparison of methods with CBE Clima (Betti et al., 2024). Its scripts are not in this repository.

`core_checks.js` (22 December 2026) confirms that Macro Clima, Clima Compare and Room Clima give the same German annex band in every
hour, that the ventilation zones keep to their humidity limits, and that the sky radiation falls back to opaque cloud cover, total cloud
cover and half cover in this order. Since 29 December 2026 it also gives Macro, Micro and Room Clima the Berlin file with 2 and 4 records
per hour, with and without 29 February: each app reads the hourly means of the original file, and refuses a file whose rows do not make one year. It also checks that wind direction is averaged over the circle (350° and
10° give 0°), and that Macro Clima reaches nearly the same UTCI and strategy hours from a file without relative humidity or without dew point.

**Run.** 29 November 2026, release 0.15.0; the code it checks is unchanged up to release 0.16.0. Release 0.17.0 changed the shared core only for future climate and for files without sky radiation, which this study does not use, so its results stand for 0.17.0. PV potential: 30 December 2026, after release 0.28.0.

## References
<!-- refs: ashrae55 cen16798_1 reda2004 holmgren2018 perez1990 meyer2019 tartarini2020 betti2023 dobos2014 martin2001 faiman2008 passias1984 martinez2010 -->

ASHRAE. (2020b). *ANSI/ASHRAE Standard 55-2020: Thermal environmental conditions for human occupancy*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Betti, G., Tartarini, F., Nguyen, C., & Schiavon, S. (2024). CBE Clima Tool: A free and open-source web application for climate analysis tailored to sustainable building design. *Building Simulation, 17*(3), 493–508. https://doi.org/10.1007/s12273-023-1090-5

CEN. (2019). *EN 16798-1:2019 Energy performance of buildings: Ventilation for buildings: Part 1: Indoor environmental input parameters for design and assessment of energy performance of buildings addressing indoor air quality, thermal environment, lighting and acoustics (Module M1-6)*. European Committee for Standardization.

Dobos, A. P. (2014). *PVWatts version 5 manual* (NREL/TP-6A20-62641). National Renewable Energy Laboratory.

Faiman, D. (2008). Assessing the outdoor operating temperature of photovoltaic modules. *Progress in Photovoltaics: Research and Applications, 16*(4), 307–315. https://doi.org/10.1002/pip.813

Holmgren, W. F., Hansen, C. W., & Mikofski, M. A. (2018). pvlib python: A python package for modeling solar energy systems. *Journal of Open Source Software, 3*(29), 884. https://doi.org/10.21105/joss.00884

Martin, N., & Ruiz, J. M. (2001). Calculation of the PV modules angular losses under field conditions by means of an analytical model. *Solar Energy Materials and Solar Cells, 70*(1), 25–38. https://doi.org/10.1016/S0927-0248(00)00408-6

Martínez-Moreno, F., Muñoz, J., & Lorenzo, E. (2010). Experimental model to estimate shading losses on PV arrays. *Solar Energy Materials and Solar Cells, 94*(12), 2298–2303. https://doi.org/10.1016/j.solmat.2010.07.029

Meyer, D., & Thevenard, D. (2019). PsychroLib: A library of psychrometric functions to calculate thermodynamic properties of air. *Journal of Open Source Software, 4*(33), 1137. https://doi.org/10.21105/joss.01137

Passias, D., & Källbäck, B. (1984). Shading effects in rows of solar cell panels. *Solar Cells, 11*(3), 281–291. https://doi.org/10.1016/0379-6787(84)90017-6

Perez, R., Ineichen, P., Seals, R., Michalsky, J., & Stewart, R. (1990). Modeling daylight availability and irradiance components from direct and global irradiance. *Solar Energy, 44*(5), 271–289. https://doi.org/10.1016/0038-092X(90)90055-H

Reda, I., & Andreas, A. (2004). Solar position algorithm for solar radiation applications. *Solar Energy, 76*(5), 577–589. https://doi.org/10.1016/j.solener.2003.12.003

Tartarini, F., & Schiavon, S. (2020). pythermalcomfort: A Python package for thermal comfort research. *SoftwareX, 12*, 100578. https://doi.org/10.1016/j.softx.2020.100578
