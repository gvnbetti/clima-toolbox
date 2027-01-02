# Run time against EnergyPlus and Radiance

**What is checked.** How long Room Clima's thermal model ([clima-thermal](https://github.com/gvnbetti/clima-thermal), `Iso52016`) and daylight model
(`Daylight`, `DaySweep`) take, against EnergyPlus 25.2 (Crawley et al., 2001; U.S. Department of Energy, 2025) and
Radiance 6.0a (Ward, 1994) on the same rooms, with the same models and settings as the accuracy studies in
`thermal/room-types/` and `daylight/`. Everything runs on one machine, one core per process.

**Result in short.**
- Thermal, one year of one room: 13 ms in the app's engine in Node against 1.72 s in EnergyPlus at the 10-minute step used for the
  validation, about 125 times faster (77 to 168 times over the rooms). Against EnergyPlus at the app's own 1-hour step, 0.63 s,
  about 48 times faster. With the start-up of the EnergyPlus process taken off, about 109 and 33 times. In a browser the engine runs faster than in this test, which loads it into a separate context of Node.
- The way the equations are solved makes the difference: setting up and eliminating the full matrix every hour takes 169 ms, 13 times as long, for the same result.
- Daylight, one room, one orientation, one climate, annual hourly illuminance at 63 sensors: 0.67 s in the app against
  12.7 s in Radiance as the validation runs it, 19 times faster; 14 times against Radiance with binary matrices. Much
  of that gap is the sky resolution: Radiance at the app's 145 sky patches (MF:1) takes 6 times as long as the app,
  and its mean illuminance stays within 2.5 % of MF:4. With both blinds, which Radiance models as two more rooms, 47
  and 34 times at MF:4.
- A complete run of the app with its default inputs (8 facades) simulates 15,912 room-years and 200 daylight room
  variants. It took 3 minutes on two workers in the browser. At the measured times, the same runs would take about
  8 hours in EnergyPlus and 2 hours in Radiance on one core, about 10 hours in all.
- One cellular office in Mannheim takes 17 s (east) to 28 s (north) on two workers, all four directions 69 s.
- **Faster since 1 January 2027.** The same default run took 12 min 48 s before. See "What made it faster".

**What this means.** For one simulation the simplified models are one to two orders of magnitude faster, not more:
EnergyPlus on a single room and two-phase Radiance are themselves fast. The difference that matters for design is the
number of runs. A run of the app evaluates about 5,000 designs; in the reference tools this is a working day of computing with a scripted
setup, in the app about three minutes in a browser, with nothing to install. The accuracy of
the simplified models for the same rooms is reported in `thermal/` (hourly RMSE 0.33 K, same ranking of designs, 0.98)
and `daylight/` (useful daylight within 3.2 points).

## Base cases

| Item | Thermal | Daylight |
|---|---|---|
| Rooms | 72 rooms drawn at random (fixed seed) from the 432 rooms of `thermal/room-types/` (6 climates, office and dwelling, cellular, corner and top-floor corner, south and west, 6 designs); the app timed on all 432 | the 6 rooms × 6 climates of `daylight/` (cellular office 4.05 × 5 × 3 m, 63 sensors) |
| Unit timed | one year, free-running or heated | one room, one orientation, one climate: daylight coefficients and annual hourly illuminance at the sensors |
| App | `S.simulate`, as in the room-types study; also one design option as the app's search evaluates it (`runCombo`, heated year and cooled year) | `DL.coefficients` with the app's settings (32 rays per sensor, 16 per patch, patches 0.4 m), sky and hour sets, `DL.illuminance`; also the whole daylight job of one orientation (`DS.job`) |
| Reference | EnergyPlus 25.2 with the models of `thermal/room-types/ep_run.py` unchanged: 10-minute step as validated, and the same models at a 1-hour step | Radiance 6.0a with the models of `daylight/run.py` unchanged: `rfluxmtx` (Reinhart MF:4 sky and ground, `-ab 6 -ad 8192 -lw 2e-5`, `-n 1`), `gendaymtx`, `dctimestep`, `rmtxop`; text matrices as validated, and binary matrices |
| Repeats | app: median of 5 after a warm-up | app: median of 5 after a warm-up |

The time of the reference programs runs from the start of the process to the written results: reading the model and
weather, sizing, the warm-up days, the year, output. Writing the EnergyPlus model (12 ms) is not counted. EnergyPlus
runs through the `pyenergyplus-lbnl` library (Wang, n.d.), started from Python; that start-up, 0.21 s, was measured
alone and is shown taken off in the second ratio. A native EnergyPlus executable also has a start-up, so the true
ratio lies between the two.

## Results

Medians, with the 10th to 90th percentile in brackets. Machine: Intel Xeon processor, two cores, one core
per process; at 2.10 GHz for the thermal model and the runs of the app, at 2.30 GHz for daylight. Node 22 for the app (V8, the engine of Chrome and Edge).

**Thermal, one year of one room**

| Reference setting | EnergyPlus (s) | App (s) | App faster by |
|---|---|---|---|
| 10-minute step (as validated) | 1.72 (1.39 to 2.29) | 0.013 | 125× (77 to 168); 109× without start-up |
| 1-hour step (as the app) | 0.63 (0.56 to 0.89) | 0.013 | 48× (28 to 67); 33× without start-up |

Over all 432 rooms the app takes 14 ms per year (11 to 24 ms). One design option, a heated and a cooled year, takes
37 ms. Preparing a climate (sun, sky and weather for a use) takes 21 ms, once per climate and use. The times of the app are those of a room whose window has been shaded before, as in most variants of a search. A window of a new size or direction adds about 30 ms
once for its shading.

**The solution method** (`solver.js`, 72 rooms, same session). EN ISO 52016-1 gives a set of linear equations for about 30 nodes per hour. With the convection inside calculated every hour the matrix is new every hour.

| Solution | One year of one room |
|---|---|
| Full matrix set up and eliminated every hour (Gauss with pivoting, typed arrays) | 169 ms (143 to 278) |
| Along the chains, as the app does | 12.8 ms (10.1 to 16.8) |
| Along the chains, with the fixed coefficients of the standard as written | 9.4 ms (5.7 to 16.1) |

The first two give the same yearly results to 12 digits. The convection inside costs part of the speed gained on 1 January 2027: a year takes about a quarter longer than with changes 1 to 5.

For comparison, pyBuildingEnergy 2.5.0, an open implementation of the same standard in Python, took 19 to 28 s for a case of Standard 140. This is not like for like: it calculates 9,504 hours and many outputs, and it was not written for speed.

**Daylight, one room, one orientation, one climate**

| Stage | Radiance, text (s) | Radiance, binary (s) | App (s) |
|---|---|---|---|
| Daylight coefficients | 3.49 | 3.49 | 0.41 |
| Annual hourly illuminance at the sensors | 9.16 | 5.80 | 0.25 |
| **Clear glass** | **12.7** | **9.3** | **0.67** |
| Sky matrix of a climate (once per climate) | 7.10 | 1.59 | in the illuminance |
| Clear glass and both blinds | 38.1 | 28.0 | 0.82 (whole job) |

In Radiance most of the time goes into the annual step: multiplying the coefficients with 8,760 skies of 2,305 patches
and the ground, and reading and writing the matrices. The app uses the 145 patches of the Tregenza sky (Tregenza,
1987) and traces the sun exactly. At that resolution the annual step in Radiance takes 0.71 s (text) or 0.23 s
(binary), about as fast as the app's 0.25 s; the app's lead is then in the daylight coefficients, 0.40 s against 3.5 s.

**Daylight at the app's sky resolution** (`daylight_radiance_mf1.py`; one session, clear glass, medians):

| | Coefficients (s) | Annual illuminance, text / binary (s) | Clear glass, text / binary (s) | App faster by |
|---|---|---|---|---|
| Radiance MF:4, as validated (S35, W50) | 3.53 | 9.10 / 5.75 | 12.6 / 9.3 | 19× / 14× |
| Radiance MF:1, the app's sky (six rooms) | 3.48 | 0.71 / 0.23 | 4.2 / 3.7 | 6× / 6× |
| App | 0.40 | 0.25 | 0.65 | |

Radiance's mean illuminance with MF:1 is 0.977 to 1.024 of its MF:4 value over the 6 rooms and 6 climates. So a fair
like-for-like figure for daylight is about 6 times; the 19 times above includes the finer sky of the validation's
reference. The app's whole job also reads every glass type and all metrics without and
with both blinds; the two thermal runs that give the hours with blinds down are counted under thermal.

**A complete run of the app** (`app_run.py`): the page's default inputs, Mannheim, office, cellular and corner rooms,
four orientations, in headless Chrome. The page reports 50 daylight variants (each for 4 orientations), 5,110 designs
simulated, 152 DIN 4108-2 checks, 30 scenario runs and 53 robustness checks, in 2 min 57 s on two workers (the page uses
one worker per core up to four cores, above that one less than the cores, at most eight). In Germany each design takes three years: heated, cooled, and cooled with the gains for energy. With the 400 blind-hour years of the daylight variants this is 15,912 room-years.

| | App, measured | EnergyPlus and Radiance, from the times above |
|---|---|---|
| Thermal, 15,912 years | in the 3.0 min | 7.6 h (10-minute step); 2.8 h (1-hour step) |
| Daylight, 200 room variants with both blinds | in the 3.0 min | 2.1 h (text); 1.6 h (binary) |
| **All** | **3.0 min**, two workers | **9.7 h**, one core; 4.4 h with the faster settings |

**One room, one direction at a time.** A cellular office in Mannheim with the page's default settings, two workers:

| Facade | Time | Designs simulated |
|---|--:|--:|
| North | 28 s | 981 |
| East | 17 s | 276 |
| South | 23 s | 616 |
| West | 20 s | 463 |
| All four | 69 s | 2,336 |

## What made it faster
Three changes on 1 January 2027. In the runs compared (north, east, south and west offices and a corner office in Mannheim) the designs simulated and the recommendations stayed the same.

1. **Solving each hour.** The model of EN ISO 52016-1 has about 30 temperature nodes per room. The app multiplied their full matrix once per hour. Now it uses the structure of the room: each wall, floor or window is a
   chain of nodes, and the chains meet only in the air temperature and the mean surface temperature. Each hour takes one pass along every chain and two equations. Room temperatures of 1,008 rooms differ from before by at most
   0.000000002 K. A year takes 7 ms instead of 33.
2. **Sun through a window** is computed once per window and kept for every design that shares it.
3. **Sharing the work.** All workers simulate designs of the same facade. Before, each facade had one worker, and the others waited at the end. The result does not depend on the number of workers (tested with 1, 2 and 7).

4. **Shading of a window** (2 January 2027). The rays that decide how much of a window the sun reaches are tested against the reveal and the shading devices only, no longer against the whole room. 480 window geometries give the same numbers as before, in 44 ms instead of 330.

**A rule made clear.** In the cooled run a room is held exactly at its limit, for example 24.0 °C. Night ventilation starts after a day "above 24 °C", and whether 24.0 counted as above was left to rounding in the last digit. It now does not
count (tolerance 0.000001 K). This moves cooling figures slightly, in the south office in Mannheim by at most 0.8 kWh/m²a of cooling need in single designs. Runs without cooling are not affected.

The sums assume one core for the reference tools as for the app. Both scale with cores in the same way: the app runs
up to eight workers, and EnergyPlus and Radiance runs are independent.

## Why the ratios are conservative
- EnergyPlus gets the app's operation as hourly schedules (air change, blind state, gains). It does not compute
  window airflow or the blind and window rules; the app computes them in its 13 ms. A reference model that computed
  them (airflow network, control code) would take longer.
- The daylight comparison is against two-phase Radiance, the quickest of the usual annual Radiance methods. Methods that
  trace the sun separately (three-, five-phase) or model slat geometry take longer. This point does not hold for the
  sky resolution: at the app's coarser sky, Radiance is faster (6 times the app, not 19).
- The app's daylight coefficients of a room serve all eight orientations, every glass type and both blinds. Radiance
  needs new coefficients for each orientation and each blind; the table counts only what the validation needs.
- No time for preparing models (geometry, constructions, schedules) by hand or script is counted for the reference
  tools; for the app it is part of the run.

## Limits
- One machine type. Absolute times change with the processor; the ratios less so. A second session on a slower
  processor (2.1 GHz) took about 1.5 times as long for the app and for Radiance alike, and gave the same ratios (18× and
  13× against 19× and 14×).
- The complete run is timed for the app only; the reference figures for it are the single-run times above multiplied
  by the number of runs, with a cooled year taken to cost as much as a heated one.
- The app is timed in Node, which uses the same JavaScript engine as Chrome and Edge; the complete run is timed in
  headless Chrome. Other browsers may differ.
- EnergyPlus at the 1-hour step was not validated for accuracy here; the accuracy studies use the 10-minute step.
- Radiance's matrix programs are run as single processes; `rfluxmtx -n` and parallel runs would cut wall time, not
  the work per core.

## How to rerun
```
node weather/app_epw.js
cd thermal/room-types && node dump.js && cd ../../daylight && node dump.js && cd ../performance
node thermal_app.js
EPLUS=/path/to/energyplus python3 thermal_ep.py
node daylight_app.js
python3 daylight_radiance.py && python3 daylight_radiance_binary.py
OUTNAME=daylight_app_mf1session.json node daylight_app.js && python3 daylight_radiance_mf1.py
python3 app_run.py /path/to/chrome          # Playwright for Python and a Chrome or Chromium browser
for o in 0 2 4 6 0,2,4,6; do ORI=$o TYPES=cellular python3 app_run.py; done     # one direction at a time
python3 analyse.py                          # writes results.md and summary.json
```
Run the steps one after another on an otherwise idle machine. `EP_START` sets the start-up time taken off EnergyPlus
(default 0.21 s, measured on this machine by starting the library alone). About 2 hours in all on two cores, most of
it in `thermal_app.js` (8 min), `thermal_ep.py` (10 min), `daylight_radiance.py` (25 min) and `app_run.py` (12 min).

Run of 1 January 2027, release 0.30.0. The EnergyPlus and Radiance times are of the same day. The run of 28 November 2026 (release 0.13.2) gave 38 and 17 times for the thermal model, 19 and 7 times for
daylight, and 11.4 minutes for a complete run with 18,595 room-years.

## References
<!-- refs: crawley2001 usdoe2025 ward1994 tregenza1987 pyenergyplus pyradiance -->

Crawley, D. B., Lawrie, L. K., Winkelmann, F. C., Buhl, W. F., Huang, Y. J., Pedersen, C. O., Strand, R. K., Liesen, R. J., Fisher, D. E., Witte, M. J., & Glazer, J. (2001). EnergyPlus: Creating a new-generation building energy simulation program. *Energy and Buildings, 33*(4), 319–331. https://doi.org/10.1016/S0378-7788(00)00114-6

Lawrence Berkeley National Laboratory. (n.d.). *pyradiance: Python interface for Radiance* (Version 1.3.1) [Computer software]. https://github.com/LBNL-ETA/pyradiance

Tregenza, P. R. (1987). Subdivision of the sky hemisphere for luminance measurements. *Lighting Research & Technology, 19*(1), 13–14. https://doi.org/10.1177/096032718701900103

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation

Wang, T. (n.d.). *pyenergyplus_lbnl: Standalone Python package of the EnergyPlus API* (Version 25.2.0) [Computer software]. Lawrence Berkeley National Laboratory. https://github.com/taoning/pyenergyplus

Ward, G. J. (1994). The RADIANCE lighting simulation and rendering system. In *Proceedings of the 21st Annual Conference on Computer Graphics and Interactive Techniques (SIGGRAPH '94)* (pp. 459–472). ACM. https://doi.org/10.1145/192161.192286
