# Cooling: Room Clima against EnergyPlus

432 rooms; cooling need in kWh/m² of floor and year, load in W/m² of floor (99th percentile of the hours with cooling).

| Group | Rooms | Need, EnergyPlus | Need, app | Difference | Mean absolute difference | Load, EnergyPlus | Load, app | Load difference: mean, spread (standard deviation) | Same class |
|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| All rooms | 432 | 56.4 | 54.7 | -3 % | 1.7 | 48 | 48 | +0.2, 3.7 W/m² | 405 (94 %) |
| Mannheim | 72 | 10.4 | 9.6 | -7 % | 0.8 | 32 | 33 | +1.0, 1.5 W/m² | 66 (92 %) |
| Bologna | 72 | 27.7 | 26.1 | -6 % | 1.5 | 46 | 47 | +1.0, 2.1 W/m² | 71 (99 %) |
| San Francisco | 72 | 6.2 | 5.4 | -14 % | 0.9 | 21 | 20 | -1.2, 3.4 W/m² | 64 (89 %) |
| Phoenix | 72 | 82.3 | 80.6 | -2 % | 1.9 | 68 | 69 | +0.8, 3.4 W/m² | 67 (93 %) |
| Dubai | 72 | 110.9 | 107.9 | -3 % | 3.0 | 69 | 70 | +0.7, 4.3 W/m² | 70 (97 %) |
| Ho Chi Minh City | 72 | 101.1 | 98.7 | -2 % | 2.5 | 50 | 48 | -1.3, 5.2 W/m² | 67 (93 %) |
| Office | 216 | 58.8 | 57.4 | -2 % | 1.5 | 67 | 67 | +0.3, 4.9 W/m² | 203 (94 %) |
| Dwelling | 216 | 54.0 | 52.0 | -4 % | 2.0 | 28 | 28 | +0.1, 1.8 W/m² | 202 (94 %) |
| Cellular | 144 | 42.6 | 41.0 | -4 % | 1.5 | 36 | 37 | +0.5, 3.0 W/m² | 134 (93 %) |
| Corner | 144 | 61.8 | 59.5 | -4 % | 2.3 | 52 | 52 | +0.2, 4.0 W/m² | 134 (93 %) |
| Corner, top floor | 144 | 64.9 | 63.7 | -2 % | 1.3 | 54 | 54 | -0.1, 3.9 W/m² | 137 (95 %) |

Class: the app names a higher class in 10 rooms and a lower one in 17; 0 differ by more than one class.

| EnergyPlus \ app, W/m² | no cooling | up to 30 | up to 50 | up to 100 | above 100 |
|---|--:|--:|--:|--:|--:|
| no cooling | 12 | 0 | 0 | 0 | 0 |
| up to 30 | 8 | 159 | 6 | 0 | 0 |
| up to 50 | 0 | 5 | 71 | 3 | 0 |
| up to 100 | 0 | 0 | 2 | 126 | 1 |
| above 100 | 0 | 0 | 0 | 2 | 37 |

Ranking of the six designs by cooling need, 72 groups with cooling: rank correlation 0.969; same lowest design in 60; where not, the app's choice needs 1.3 kWh/m² more in EnergyPlus on average, at most 4.0.

Highest operative temperature in occupied hours in EnergyPlus: 26.7 °C (limit 26 °C).
