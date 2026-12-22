# The ten best designs of the app, in EnergyPlus

| Case | Rank correlation | EnergyPlus's best among the ten: place in the app | App's best: place in EnergyPlus | Its score loss, share of the spread of the ten | Spread of the ten: overheating, energy (app) | Overheating, app − EnergyPlus | Energy, app − EnergyPlus |
|---|--:|--:|--:|--:|---|--:|--:|
| ho chi minh office E | 0.82 | 1 | 1 | 0 % | 3790 to 4085 K·h/a, 39.8 to 41.4 kWh/m²a | -289 K·h/a | -0.1 kWh/m²a |
| mannheim dwelling W | -0.47 | 8 | 10 | 100 % | 61 to 134 K·h/a, 5.6 to 6.0 kWh/m²a | -138 K·h/a | +0.2 kWh/m²a |
| mannheim office S | -0.22 | 9 | 6 | 23 % | 31 to 58 K·h/a, 10.9 to 14.0 kWh/m²a | -37 K·h/a | -0.0 kWh/m²a |
| mannheim office corner | -0.35 | 10 | 7 | 77 % | 24 to 43 K·h/a, 10.3 to 12.2 kWh/m²a | -231 K·h/a | -0.1 kWh/m²a |
| phoenix office S | 0.78 | 3 | 3 | 8 % | 4784 to 4917 K·h/a, 24.0 to 25.5 kWh/m²a | -241 K·h/a | +0.0 kWh/m²a |
| san francisco office W | 0.64 | 4 | 4 | 24 % | 1 to 10 K·h/a, 5.1 to 6.9 kWh/m²a | -14 K·h/a | +0.0 kWh/m²a |

EnergyPlus's best design is among the app's first three in 2 of 6 cases; mean rank correlation 0.20.

- mannheim dwelling W: in EnergyPlus the app's choice has 245 K·h/a and 5.8 kWh/m²a, the best of the ten 139 K·h/a and 5.7 kWh/m²a, daylight 79 and 77 %. They differ in fixed fin05 / oh05, mass medium / heavy.
- mannheim office S: in EnergyPlus the app's choice has 90 K·h/a and 12.7 kWh/m²a, the best of the ten 76 K·h/a and 11.5 kWh/m²a, daylight 62 and 45 %. They differ in wwr 0.5 / 0.8, gglass 0.3 / 0.45, opaque u10 / u15, shading 0 / 2.
- mannheim office corner: in EnergyPlus the app's choice has 287 K·h/a and 10.5 kWh/m²a, the best of the ten 148 K·h/a and 12.3 kWh/m²a, daylight 66 and 65 %. They differ in fixed oh05 / oh10, opaque u10 / u15.
- phoenix office S: in EnergyPlus the app's choice has 5044 K·h/a and 24.8 kWh/m²a, the best of the ten 5031 K·h/a and 24.4 kWh/m²a, daylight 12 and 13 %. They differ in fixed box05 / oh10.
- san francisco office W: in EnergyPlus the app's choice has 20 K·h/a and 6.6 kWh/m²a, the best of the ten 8 K·h/a and 6.9 kWh/m²a, daylight 77 and 76 %. They differ in wwr 0.8 / 0.65, opaque u15 / u24.
