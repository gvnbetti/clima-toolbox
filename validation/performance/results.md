# Run time: results

Machine: Intel(R) Xeon(R) Processor @ 2.30GHz, one core per process. Node v22.24.0; EnergyPlus, Version 25.2.0-cf7368216c (No OpenGL); RADIANCE 6.0a.
Medians, with the 10th to 90th percentile in brackets.

## Thermal: one year of one room

| Reference setting | EnergyPlus (s) | EnergyPlus less start-up (s) | App (s) | Ratio | Ratio, less start-up |
|---|---|---|---|---|---|
| 10-minute step (as validated) | 1.31 (1.13 to 1.54) | 1.10 | 0.033 | 40× (29 to 52) | 33× |
| 1-hour step (as the app) | 0.52 (0.48 to 0.58) | 0.31 | 0.033 | 16× (12 to 21) | 9× |

72 rooms drawn at random from the 432 rooms of the room-types study, each free-running and heated. App over all 432 rooms: 35 ms per year (25 to 48); one design option as the app's search evaluates it (heated year and cooled year): 77 ms. Climate context, once per climate and use: 16 ms. Writing the EnergyPlus model and schedule file: 12 ms, not counted above.

## Daylight: one room, one orientation, one climate

| Stage | Radiance, text matrices (as validated) (s) | Radiance, binary matrices (s) | App (s) |
|---|---|---|---|
| Daylight coefficients, clear glass | 3.49 | 3.49 | 0.41 |
| Sky matrix of the climate (once per climate) | 7.10 | 1.59 | in the next row |
| Annual hourly illuminance at the sensors | 9.16 | 5.80 | 0.25 |
| **Clear glass, sky matrix shared** | **12.7** | **9.3** | **0.67** |
| Clear glass and both blinds (three models) | 38.1 | 28.0 | 0.82 (whole job) |

Ratio, clear glass: 19× (text matrices), 14× (binary). With both blinds: 47× and 34×. The app's daylight coefficients serve all eight orientations of a room; Radiance needs one set per orientation (3.5 s each). The app's whole job also reads every glass type and all metrics; it excludes the two thermal runs of the reference room that give the blind hours (counted under thermal).

## Daylight at the app's sky resolution

Radiance with the Tregenza sky (MF:1, 145 patches and the ground), the resolution of the app's daylight coefficients, against MF:4 as validated; one session, clear glass, medians.

| | Coefficients (s) | Annual illuminance, text / binary (s) | Clear glass, text / binary (s) | App faster by |
|---|---|---|---|---|
| Radiance MF:4 (S35, W50) | 3.53 | 9.10 / 5.75 | 12.6 / 9.3 | 19× / 14× |
| Radiance MF:1 (six rooms) | 3.48 | 0.71 / 0.23 | 4.2 / 3.7 | 6× / 6× |
| App | 0.40 | 0.25 | 0.65 | |

Mean illuminance with MF:1 against MF:4: 0.977 to 1.024 of the MF:4 value over 6 rooms and 6 climates.

## A complete run of the app

The page's default inputs: Mannheim, office, cellular and corner rooms, 4 orientations (8 facades). The page reports: Run finished in 12 min 48 s: 50 daylight variants, 6,821 designs simulated (13,642 years), 205 DIN 4108-2 checks, 37 scenario runs, 100 robustness checks, on 1 worker.

Thermal years in that run, with the third year per design that energy in Germany takes and the blind-hour runs of the daylight variants: 21,105. At the measured single-core times, EnergyPlus would need 7.7 h at the 10-minute step (3.1 h at 1 hour) and Radiance 2.1 h (1.6 h with binary matrices), against 13.4 min for the app in the browser, page included.

## One cellular office, by direction

Mannheim, the page's default settings, `app_run.py` with ORI and TYPES.

| Facade | Time | Designs simulated |
|---|--:|--:|
| North | 1 min 37 s | 1,094 |
| East | 50 s | 379 |
| South | 1 min 30 s | 865 |
| West | 66 s | 604 |
| All four | 4 min 32 s | 2,942 |

