# Cooling: Room Clima against EnergyPlus

432 rooms; cooling need in kWh/m² of floor and year, load in W/m² of floor (99th percentile of the hours with cooling).

| Group | Rooms | Need, EnergyPlus | Need, app | Difference | Mean absolute difference | Load, EnergyPlus | Load, app | Load difference: mean, spread (standard deviation) | Same class |
|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| All rooms | 432 | 57.4 | 56.2 | -2 % | 1.3 | 49 | 48 | -0.8, 5.1 W/m² | 406 (94 %) |
| Mannheim | 72 | 10.5 | 10.1 | -4 % | 0.5 | 32 | 32 | -0.1, 1.5 W/m² | 67 (93 %) |
| Bologna | 72 | 28.2 | 27.4 | -3 % | 1.0 | 48 | 48 | +0.3, 1.7 W/m² | 69 (96 %) |
| San Francisco | 72 | 6.4 | 5.8 | -10 % | 0.6 | 21 | 21 | -0.2, 2.8 W/m² | 66 (92 %) |
| Phoenix | 72 | 83.6 | 82.5 | -1 % | 1.5 | 69 | 69 | +0.4, 3.9 W/m² | 68 (94 %) |
| Dubai | 72 | 112.8 | 110.4 | -2 % | 2.4 | 70 | 69 | -0.9, 3.9 W/m² | 70 (97 %) |
| Ho Chi Minh City | 72 | 102.7 | 100.9 | -2 % | 2.0 | 53 | 48 | -4.6, 9.8 W/m² | 66 (92 %) |
| Office | 216 | 60.6 | 59.6 | -2 % | 1.2 | 69 | 68 | -1.2, 7.0 W/m² | 205 (95 %) |
| Dwelling | 216 | 54.2 | 52.8 | -3 % | 1.5 | 28 | 28 | -0.5, 1.6 W/m² | 201 (93 %) |
| Cellular | 144 | 42.7 | 41.7 | -2 % | 1.1 | 36 | 36 | -0.5, 4.2 W/m² | 137 (95 %) |
| Corner | 144 | 63.2 | 61.3 | -3 % | 2.0 | 54 | 53 | -1.0, 5.7 W/m² | 134 (93 %) |
| Corner, top floor | 144 | 66.3 | 65.6 | -1 % | 1.0 | 56 | 55 | -1.1, 5.3 W/m² | 135 (94 %) |

Class: the app names a higher class in 10 rooms and a lower one in 16; 0 differ by more than one class.

| EnergyPlus \ app, W/m² | no cooling | up to 30 | up to 50 | up to 100 | above 100 |
|---|--:|--:|--:|--:|--:|
| no cooling | 12 | 0 | 0 | 0 | 0 |
| up to 30 | 1 | 164 | 8 | 0 | 0 |
| up to 50 | 0 | 10 | 69 | 0 | 0 |
| up to 100 | 0 | 0 | 2 | 120 | 2 |
| above 100 | 0 | 0 | 0 | 3 | 41 |

Ranking of the six designs by cooling need, 72 groups with cooling: rank correlation 0.974; same lowest design in 66; where not, the app's choice needs 1.4 kWh/m² more in EnergyPlus on average, at most 2.8.

Highest operative temperature in occupied hours in EnergyPlus: 26.7 °C (limit 26 °C).
