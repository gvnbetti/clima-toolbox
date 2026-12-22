# The ten best designs of the app, in EnergyPlus

Each cell: EnergyPlus with the app's hourly windows and blinds; own control, every hour from the mean of the hour before; own control, every hour from the end of the hour before; own control, every 10 minutes.

## Overheating and energy, mean of the ten

| Case | Occupied hours above the band, app | EnergyPlus | Degree-hours above it, app | EnergyPlus | Energy, app | EnergyPlus |
|---|--:|--:|--:|--:|--:|--:|
| ho chi minh office E | 71.5 % | 73.1 / 72.4 / 71.7 / 70.6 % | 3948 K·h/a | 4237 / 4031 / 3947 / 3802 K·h/a | 40.7 kWh/m²a | 40.8 / 40.8 / 40.8 / 40.8 kWh/m²a |
| mannheim dwelling W | 2.3 % | 6.5 / 3.8 / 4.0 / 3.2 % | 91 K·h/a | 229 / 149 / 155 / 124 K·h/a | 5.8 kWh/m²a | 5.6 / 5.7 / 5.7 / 5.7 kWh/m²a |
| mannheim office S | 4.4 % | 7.5 / 5.8 / 5.2 / 3.7 % | 49 K·h/a | 86 / 75 / 67 / 52 K·h/a | 12.2 kWh/m²a | 12.3 / 12.3 / 12.3 / 12.3 kWh/m²a |
| mannheim office corner | 4.0 % | 20.8 / 7.9 / 7.4 / 4.1 % | 35 K·h/a | 267 / 106 / 103 / 63 K·h/a | 11.4 kWh/m²a | 11.5 / 11.8 / 11.8 / 11.9 kWh/m²a |
| phoenix office S | 42.7 % | 43.7 / 44.0 / 43.8 / 43.3 % | 4871 K·h/a | 5112 / 5182 / 5130 / 5046 K·h/a | 24.5 kWh/m²a | 24.5 / 24.6 / 24.6 / 24.6 kWh/m²a |
| san francisco office W | 0.6 % | 1.4 / 1.0 / 1.0 / 0.9 % | 5 K·h/a | 20 / 11 / 11 / 10 K·h/a | 6.2 kWh/m²a | 6.2 / 6.3 / 6.3 / 6.3 kWh/m²a |

## Targets and order

| Case | Designs meeting every target, app | EnergyPlus | Rank correlation | App's best: place in EnergyPlus | App's best against EnergyPlus's best of the ten: overheating | energy |
|---|--:|--:|--:|--:|--:|--:|
| ho chi minh office E | 0 of 10 | 0 / 0 / 0 / 0 of 10 | 0.82 / 0.88 / 0.85 / 0.84 | 1 / 1 / 2 / 1 | +0 / +0 / -40 / +0 K·h/a | +0.0 / +0.0 / -0.3 / +0.0 kWh/m²a |
| mannheim dwelling W | 10 of 10 | 2 / 10 / 10 / 10 of 10 | -0.47 / 0.48 / 0.36 / 0.62 | 10 / 4 / 3 / 2 | +106 / +5 / +38 / +2 K·h/a | +0.1 / +0.0 / +0.1 / +0.0 kWh/m²a |
| mannheim office S | 10 of 10 | 0 / 1 / 3 / 10 of 10 | -0.22 / 0.07 / -0.37 / 0.93 | 6 / 4 / 5 / 1 | +14 / +20 / +10 / +0 K·h/a | +1.2 / +1.5 / +1.3 / +0.0 kWh/m²a |
| mannheim office corner | 10 of 10 | 0 / 0 / 0 / 9 of 10 | -0.35 / -0.26 / -0.26 / 0.61 | 7 / 7 / 7 / 1 | +139 / +48 / +43 / +0 K·h/a | -1.8 / -1.7 / -1.7 / +0.0 kWh/m²a |
| phoenix office S | 0 of 10 | 0 / 0 / 0 / 0 of 10 | 0.78 / 0.89 / 0.89 / 0.89 | 3 / 1 / 1 / 1 | +14 / +0 / +0 / +0 K·h/a | +0.4 / +0.0 / +0.0 / +0.0 kWh/m²a |
| san francisco office W | 10 of 10 | 10 / 10 / 10 / 10 of 10 | 0.64 / 0.62 / 0.62 / 0.67 | 4 / 5 / 5 / 5 | +12 / +9 / +9 / +8 K·h/a | -0.3 / -0.3 / -0.3 / -0.3 kWh/m²a |

- The app's hourly windows and blinds: mean rank correlation 0.20; the app's best design meets every target in 1 of 6 cases (app: 4).
- Own control, every hour from the mean of the hour before: mean rank correlation 0.45; the app's best design meets every target in 2 of 6 cases (app: 4).
- Own control, every hour from the end of the hour before: mean rank correlation 0.35; the app's best design meets every target in 2 of 6 cases (app: 4).
- Own control, every 10 minutes: mean rank correlation 0.76; the app's best design meets every target in 4 of 6 cases (app: 4).
