# Run time against EnergyPlus and Radiance

**What is checked.** How long Room Clima's thermal model (`room/src/core.js`, `Iso52016`) and daylight model
(`Daylight`, `DaySweep`) take, against EnergyPlus 25.2 (Crawley et al., 2001; U.S. Department of Energy, 2025) and
Radiance 6.0a (Ward, 1994) on the same rooms, with the same models and settings as the accuracy studies in
`thermal/room-types/` and `daylight/`. Everything runs on one machine, one core per process.

**Result in short.**
- Thermal, one year of one room: 36 ms in the app against 1.40 s in EnergyPlus at the 10-minute step used for the
  validation, 38 times faster (29 to 53 times over the rooms). Against EnergyPlus at the app's own 1-hour step, 0.57 s,
  17 times faster. With the start-up of the EnergyPlus process taken off, 33 and 10 times.
- Daylight, one room, one orientation, one climate, annual hourly illuminance at 63 sensors: 0.66 s in the app against
  12.4 s in Radiance as the validation runs it, 19 times faster; 14 times against Radiance with binary matrices. Much
  of that gap is the sky resolution: Radiance at the app's 145 sky patches (MF:1) takes 7 times as long as the app,
  and its mean illuminance stays within 2.5 % of MF:4. With both blinds, which Radiance models as two more rooms, 45
  and 33 times at MF:4.
- A complete run of the app with its default inputs (8 facades) simulates 18,595 room-years and 200 daylight room
  variants. It took 11.4 minutes on one worker in the browser. At the measured times, the same runs would take about
  7 hours in EnergyPlus and 2 hours in Radiance on one core, about 9 hours in all, roughly 50 times longer.

**What this means.** For one simulation the simplified models are one to two orders of magnitude faster, not more:
EnergyPlus on a single room and two-phase Radiance are themselves fast. The difference that matters for design is the
number of runs. A run of the app evaluates about 9,000 designs; in the reference tools this is a working day of computing with a scripted
setup, in the app about ten minutes in a browser, with nothing to install. The accuracy of
the simplified models for the same rooms is reported in `thermal/` (hourly RMSE 0.59 K, same ranking of designs, 0.98)
and `daylight/` (useful daylight within 3.0 points).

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

Medians, with the 10th to 90th percentile in brackets. Machine: Intel Xeon processor at 2.30 GHz, two cores, one core
per process. Node 22 for the app (V8, the engine of Chrome and Edge).

**Thermal, one year of one room**

| Reference setting | EnergyPlus (s) | App (s) | App faster by |
|---|---|---|---|
| 10-minute step (as validated) | 1.40 (1.20 to 1.64) | 0.036 | 38× (29 to 53); 33× without start-up |
| 1-hour step (as the app) | 0.57 (0.50 to 0.66) | 0.036 | 17× (12 to 22); 10× without start-up |

By room type at the 10-minute step: cellular 1.26 s against 32 ms (38×), corner 1.50 s against 37 ms (44×), top-floor
corner 1.41 s against 41 ms (34×). Over all 432 rooms the app takes 36 ms per year (27 to 51 ms). One design option, a heated and a cooled year, takes
79 ms. Preparing a climate (sun, sky and weather for a use) takes 16 ms, once per climate and use.

**Daylight, one room, one orientation, one climate**

| Stage | Radiance, text (s) | Radiance, binary (s) | App (s) |
|---|---|---|---|
| Daylight coefficients | 3.53 | 3.53 | 0.40 |
| Annual hourly illuminance at the sensors | 8.83 | 5.45 | 0.26 |
| **Clear glass** | **12.4** | **9.0** | **0.66** |
| Sky matrix of a climate (once per climate) | 6.61 | 1.99 | in the illuminance |
| Clear glass and both blinds | 37.3 | 27.2 | 0.82 (whole job) |

In Radiance most of the time goes into the annual step: multiplying the coefficients with 8,760 skies of 2,305 patches
and the ground, and reading and writing the matrices. The app uses the 145 patches of the Tregenza sky (Tregenza,
1987) and traces the sun exactly. At that resolution the annual step in Radiance takes 1.05 s (text) or 0.34 s
(binary), as fast as the app's 0.39 s; the app's lead is then in the daylight coefficients, 0.63 s against 6.3 s.

**Daylight at the app's sky resolution** (`daylight_radiance_mf1.py`; one session, clear glass, medians; the session
ran on a slower processor, so the absolute times are higher than in the table above):

| | Coefficients (s) | Annual illuminance, text / binary (s) | Clear glass, text / binary (s) | App faster by |
|---|---|---|---|---|
| Radiance MF:4, as validated (S35, W50) | 6.37 | 11.50 / 6.35 | 17.9 / 12.7 | 18× / 13× |
| Radiance MF:1, the app's sky (six rooms) | 6.25 | 1.05 / 0.34 | 7.3 / 6.6 | 7× / 7× |
| App | 0.63 | 0.39 | 1.01 | |

Radiance's mean illuminance with MF:1 is 0.983 to 1.024 of its MF:4 value over the 6 rooms and 6 climates. So a fair
like-for-like figure for daylight is about 7 times; the 19 times above includes the finer sky of the validation's
reference. The app's whole job also reads every glass type and all metrics without and
with both blinds; the two thermal runs that give the hours with blinds down are counted under thermal.

**A complete run of the app** (`app_run.py`): the page's default inputs, Mannheim, office, cellular and corner rooms,
four orientations, in headless Chrome. The page reports 50 daylight variants (each for 4 orientations), 8,972 designs
simulated (17,944 years), 201 DIN 4108-2 checks and 50 scenario runs, in 11 min 24 s on one worker (the page uses
one worker less than the cores). With the 400 blind-hour years of the daylight variants this is 18,595 room-years.

| | App, measured | EnergyPlus and Radiance, from the times above |
|---|---|---|
| Thermal, 18,595 years | in the 11.4 min | 7.2 h (10-minute step); 2.9 h (1-hour step) |
| Daylight, 200 room variants with both blinds | in the 11.4 min | 2.1 h (text); 1.5 h (binary) |
| **All** | **11.4 min** | **9.3 h**; 4.4 h with the faster settings |

The sums assume one core for the reference tools as for the app. Both scale with cores in the same way: the app runs
one worker per core less one, and EnergyPlus and Radiance runs are independent.

## Why the ratios are conservative
- EnergyPlus gets the app's operation as hourly schedules (air change, blind state, gains). It does not compute
  window airflow or the blind and window rules; the app computes them in its 36 ms. A reference model that computed
  them (airflow network, control code) would take longer.
- The daylight comparison is against two-phase Radiance, the quickest of the usual annual Radiance methods. Methods that
  trace the sun separately (three-, five-phase) or model slat geometry take longer. This point does not hold for the
  sky resolution: at the app's coarser sky, Radiance is faster (7 times the app, not 19).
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
python3 analyse.py                          # writes results.md and summary.json
```
Run the steps one after another on an otherwise idle machine. `EP_START` sets the start-up time taken off EnergyPlus
(default 0.21 s, measured on this machine by starting the library alone). About 2 hours in all on two cores, most of
it in `thermal_app.js` (8 min), `thermal_ep.py` (10 min), `daylight_radiance.py` (25 min) and `app_run.py` (12 min).

Run of 28 November 2026, release 0.13.2 (commit e4e9524); the sky-resolution comparison on 29 November 2026, release
0.15.0. Between the two releases the engine changed in five lines (cooling energy reported only where needed), which
do not touch the timed runs. Release 0.15.1 replaces the app's run-up of 28 days with 6 to 25 repetitions of
1 January, so the app's times can only be lower than measured here.

## References
<!-- refs: crawley2001 usdoe2025 ward1994 tregenza1987 pyenergyplus pyradiance -->

Crawley, D. B., Lawrie, L. K., Winkelmann, F. C., Buhl, W. F., Huang, Y. J., Pedersen, C. O., Strand, R. K., Liesen, R. J., Fisher, D. E., Witte, M. J., & Glazer, J. (2001). EnergyPlus: Creating a new-generation building energy simulation program. *Energy and Buildings, 33*(4), 319–331. https://doi.org/10.1016/S0378-7788(00)00114-6

Lawrence Berkeley National Laboratory. (n.d.). *pyradiance: Python interface for Radiance* (Version 1.3.1) [Computer software]. https://github.com/LBNL-ETA/pyradiance

Tregenza, P. R. (1987). Subdivision of the sky hemisphere for luminance measurements. *Lighting Research & Technology, 19*(1), 13–14. https://doi.org/10.1177/096032718701900103

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation

Wang, T. (n.d.). *pyenergyplus_lbnl: Standalone Python package of the EnergyPlus API* (Version 25.2.0) [Computer software]. Lawrence Berkeley National Laboratory. https://github.com/taoning/pyenergyplus

Ward, G. J. (1994). The RADIANCE lighting simulation and rendering system. In *Proceedings of the 21st Annual Conference on Computer Graphics and Interactive Techniques (SIGGRAPH '94)* (pp. 459–472). ACM. https://doi.org/10.1145/192161.192286
