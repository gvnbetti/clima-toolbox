# Cooling: Room Clima against EnergyPlus

432 rooms; cooling need in kWh/m² of floor and year, load in W/m² of floor (99th percentile of the hours with cooling).

| Group | Rooms | Need, EnergyPlus | Need, app | Difference | Mean absolute difference | Load, EnergyPlus | Load, app | Load difference: mean, spread (standard deviation) | Same class |
|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| All rooms | 432 | 56.4 | 55.2 | -2 % | 1.5 | 48 | 48 | +0.5, 3.7 W/m² | 407 (94 %) |
| Mannheim | 72 | 10.4 | 9.8 | -6 % | 0.6 | 32 | 33 | +1.2, 1.6 W/m² | 66 (92 %) |
| Bologna | 72 | 27.7 | 26.6 | -4 % | 1.2 | 46 | 47 | +1.3, 2.1 W/m² | 71 (99 %) |
| San Francisco | 72 | 6.2 | 5.5 | -12 % | 0.8 | 21 | 20 | -0.6, 3.0 W/m² | 69 (96 %) |
| Phoenix | 72 | 82.4 | 81.1 | -2 % | 1.8 | 68 | 69 | +1.1, 3.6 W/m² | 65 (90 %) |
| Dubai | 72 | 110.9 | 108.6 | -2 % | 2.5 | 69 | 70 | +0.8, 4.4 W/m² | 70 (97 %) |
| Ho Chi Minh City | 72 | 101.1 | 99.6 | -1 % | 2.1 | 50 | 49 | -0.9, 5.3 W/m² | 66 (92 %) |
| Office | 216 | 58.9 | 57.9 | -2 % | 1.3 | 67 | 68 | +0.6, 4.9 W/m² | 200 (93 %) |
| Dwelling | 216 | 54.0 | 52.5 | -3 % | 1.7 | 28 | 29 | +0.3, 1.7 W/m² | 207 (96 %) |
| Cellular | 144 | 42.6 | 41.2 | -3 % | 1.4 | 36 | 37 | +0.6, 3.1 W/m² | 136 (94 %) |
| Corner | 144 | 61.8 | 59.7 | -3 % | 2.1 | 52 | 53 | +0.4, 4.0 W/m² | 133 (92 %) |
| Corner, top floor | 144 | 64.9 | 64.6 | -1 % | 1.1 | 54 | 55 | +0.5, 3.9 W/m² | 138 (96 %) |

Class: the app names a higher class in 13 rooms and a lower one in 12; 0 differ by more than one class.

| EnergyPlus \ app, W/m² | no cooling | up to 30 | up to 50 | up to 100 | above 100 |
|---|--:|--:|--:|--:|--:|
| no cooling | 12 | 0 | 0 | 0 | 0 |
| up to 30 | 3 | 164 | 6 | 0 | 0 |
| up to 50 | 0 | 4 | 71 | 4 | 0 |
| up to 100 | 0 | 0 | 2 | 124 | 3 |
| above 100 | 0 | 0 | 0 | 3 | 36 |

Ranking of the six designs by cooling need, 72 groups with cooling: rank correlation 0.970; same lowest design in 63; where not, the app's choice needs 1.3 kWh/m² more in EnergyPlus on average, at most 3.0.

Highest operative temperature in occupied hours in EnergyPlus: 26.7 °C (limit 26 °C).
