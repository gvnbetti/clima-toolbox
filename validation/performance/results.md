# Run time: results

Machine: Intel(R) Xeon(R) Processor @ 2.30GHz, one core per process. Node v22.23.5; EnergyPlus, Version 25.2.0-cf7368216c (No OpenGL); RADIANCE 6.0a.
Medians, with the 10th to 90th percentile in brackets.

## Thermal: one year of one room

| Reference setting | EnergyPlus (s) | EnergyPlus less start-up (s) | App (s) | Ratio | Ratio, less start-up |
|---|---|---|---|---|---|
| 10-minute step (as validated) | 1.40 (1.20 to 1.64) | 1.19 | 0.036 | 38× (29 to 53) | 33× |
| 1-hour step (as the app) | 0.57 (0.50 to 0.66) | 0.36 | 0.036 | 17× (12 to 22) | 10× |

72 rooms drawn at random from the 432 rooms of the room-types study, each free-running and heated. App over all 432 rooms: 36 ms per year (27 to 51); one design option as the app's search evaluates it (heated year and cooled year): 79 ms. Climate context, once per climate and use: 16 ms. Writing the EnergyPlus model and schedule file: 12 ms, not counted above.

## Daylight: one room, one orientation, one climate

| Stage | Radiance, text matrices (as validated) (s) | Radiance, binary matrices (s) | App (s) |
|---|---|---|---|
| Daylight coefficients, clear glass | 3.53 | 3.53 | 0.40 |
| Sky matrix of the climate (once per climate) | 6.61 | 1.99 | in the next row |
| Annual hourly illuminance at the sensors | 8.83 | 5.45 | 0.26 |
| **Clear glass, sky matrix shared** | **12.4** | **9.0** | **0.66** |
| Clear glass and both blinds (three models) | 37.3 | 27.2 | 0.82 (whole job) |

Ratio, clear glass: 19× (text matrices), 14× (binary). With both blinds: 45× and 33×. The app's daylight coefficients serve all eight orientations of a room; Radiance needs one set per orientation (3.5 s each). The app's whole job also reads every glass type and all metrics; it excludes the two thermal runs of the reference room that give the blind hours (counted under thermal).

## Daylight at the app's sky resolution

Radiance with the Tregenza sky (MF:1, 145 patches and the ground), the resolution of the app's daylight coefficients, against MF:4 as validated; one session, clear glass, medians.

| | Coefficients (s) | Annual illuminance, text / binary (s) | Clear glass, text / binary (s) | App faster by |
|---|---|---|---|---|
| Radiance MF:4 (S35, W50) | 6.37 | 11.50 / 6.35 | 17.9 / 12.7 | 18× / 13× |
| Radiance MF:1 (six rooms) | 6.25 | 1.05 / 0.34 | 7.3 / 6.6 | 7× / 7× |
| App | 0.63 | 0.39 | 1.01 | |

Mean illuminance with MF:1 against MF:4: 0.983 to 1.024 of the MF:4 value over 6 rooms and 6 climates.

## A complete run of the app

The page's default inputs: Mannheim, office, room types cellular and corner, 4 orientations (8 facades). The page reports: Run finished in 11 min 24 s: 50 daylight variants, 8,972 designs simulated (17,944 years), 201 DIN 4108-2 checks, 50 scenario runs, on 1 worker.

Thermal years in that run, including the blind-hour runs of the daylight variants: 18,595. At the measured single-core times, EnergyPlus would need 7.2 h at the 10-minute step (2.9 h at 1 hour) and Radiance 2.1 h (1.5 h with binary matrices), against 11.7 min for the app in the browser, page included.

