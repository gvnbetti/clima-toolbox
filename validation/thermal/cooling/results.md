# Cooling: Room Clima against EnergyPlus

432 rooms; cooling need in kWh/m² of floor and year, load in W/m² of floor (99th percentile of the hours with cooling).

| Group | Rooms | Need, EnergyPlus | Need, app | Difference | Mean absolute difference | Load, EnergyPlus | Load, app | Load difference: mean, spread (standard deviation) | Same class |
|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| All rooms | 432 | 55.7 | 53.8 | -3 % | 1.9 | 47 | 47 | +0.0, 3.7 W/m² | 411 (95 %) |
| Mannheim | 72 | 10.5 | 9.6 | -8 % | 0.8 | 32 | 33 | +1.0, 1.4 W/m² | 68 (94 %) |
| Bologna | 72 | 27.4 | 25.7 | -6 % | 1.7 | 45 | 46 | +1.0, 2.4 W/m² | 70 (97 %) |
| San Francisco | 72 | 6.4 | 5.4 | -16 % | 1.0 | 21 | 20 | -1.0, 3.3 W/m² | 67 (93 %) |
| Phoenix | 72 | 81.2 | 79.1 | -3 % | 2.1 | 67 | 68 | +0.8, 3.4 W/m² | 68 (94 %) |
| Dubai | 72 | 109.3 | 106.1 | -3 % | 3.2 | 69 | 69 | +0.3, 4.0 W/m² | 71 (99 %) |
| Ho Chi Minh City | 72 | 99.8 | 97.1 | -3 % | 2.7 | 50 | 48 | -1.7, 5.6 W/m² | 67 (93 %) |
| Office | 216 | 58.2 | 56.6 | -3 % | 1.6 | 66 | 67 | +0.0, 5.0 W/m² | 205 (95 %) |
| Dwelling | 216 | 53.3 | 51.0 | -4 % | 2.2 | 28 | 28 | +0.0, 1.8 W/m² | 206 (95 %) |
| Cellular | 144 | 42.3 | 40.7 | -4 % | 1.6 | 36 | 37 | +0.4, 3.0 W/m² | 136 (94 %) |
| Corner | 144 | 61.3 | 58.8 | -4 % | 2.5 | 52 | 52 | +0.1, 3.9 W/m² | 139 (97 %) |
| Corner, top floor | 144 | 63.7 | 62.0 | -3 % | 1.7 | 53 | 53 | -0.3, 4.1 W/m² | 136 (94 %) |

Class: the app names a higher class in 7 rooms and a lower one in 14; 0 differ by more than one class.

| EnergyPlus \ app, W/m² | no cooling | up to 30 | up to 50 | up to 100 | above 100 |
|---|--:|--:|--:|--:|--:|
| no cooling | 12 | 0 | 0 | 0 | 0 |
| up to 30 | 5 | 169 | 2 | 0 | 0 |
| up to 50 | 0 | 5 | 71 | 3 | 0 |
| up to 100 | 0 | 0 | 2 | 124 | 2 |
| above 100 | 0 | 0 | 0 | 2 | 35 |

Ranking of the six designs by cooling need, 72 groups with cooling: rank correlation 0.964; same lowest design in 59; where not, the app's choice needs 1.4 kWh/m² more in EnergyPlus on average, at most 3.7.

Highest operative temperature in occupied hours in EnergyPlus: 26.7 °C (limit 26 °C).
