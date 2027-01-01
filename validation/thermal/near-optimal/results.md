# The ten best designs of the app, in EnergyPlus

Each cell: EnergyPlus with the app's hourly windows and blinds; own control, every hour from the mean of the hour before; own control, every hour from the end of the hour before; own control, every 10 minutes.

## Overheating and energy, mean of the ten

| Case | Occupied hours above the band, app | EnergyPlus | Degree-hours above it, app | EnergyPlus | Energy, app | EnergyPlus |
|---|--:|--:|--:|--:|--:|--:|
| bologna dwelling S | 0.8 % | 1.2 / 1.2 / 1.1 / 1.1 % | 36 K·h/a | 63 / 62 / 60 / 57 K·h/a | 5.0 kWh/m²a | 4.7 / 4.7 / 4.7 / 4.7 kWh/m²a |
| mannheim dwelling W | 2.3 % | 6.6 / 3.8 / 3.9 / 3.1 % | 94 K·h/a | 232 / 150 / 157 / 124 K·h/a | 6.0 kWh/m²a | 5.8 / 5.8 / 5.8 / 5.8 kWh/m²a |
| mannheim office S | 4.3 % | 7.2 / 5.8 / 5.1 / 3.6 % | 49 K·h/a | 83 / 76 / 67 / 51 K·h/a | 14.8 kWh/m²a | 14.7 / 14.7 / 14.7 / 14.7 kWh/m²a |
| mannheim office corner | 4.0 % | 19.2 / 7.7 / 7.2 / 4.1 % | 37 K·h/a | 247 / 106 / 103 / 64 K·h/a | 14.6 kWh/m²a | 14.7 / 14.7 / 14.7 / 14.8 kWh/m²a |
| san francisco office W | 0.6 % | 1.4 / 0.9 / 1.0 / 0.9 % | 5 K·h/a | 20 / 12 / 12 / 11 K·h/a | 6.3 kWh/m²a | 6.3 / 6.4 / 6.4 / 6.4 kWh/m²a |

## Targets and order

| Case | Designs meeting every target, app | EnergyPlus | Rank correlation | App's best: place in EnergyPlus | App's best against EnergyPlus's best of the ten: overheating | energy |
|---|--:|--:|--:|--:|--:|--:|
| bologna dwelling S | 10 of 10 | 10 / 10 / 10 / 10 of 10 | 0.77 / 0.77 / 0.77 / 0.77 | 1 / 1 / 1 / 1 | +0 / +0 / +0 / +0 K·h/a | +0.0 / +0.0 / +0.0 / +0.0 kWh/m²a |
| mannheim dwelling W | 10 of 10 | 2 / 9 / 8 / 10 of 10 | 0.48 / 0.70 / 0.79 / 0.76 | 6 / 4 / 4 / 4 | +154 / +103 / +116 / +6 K·h/a | +0.2 / +0.2 / +0.2 / +0.0 kWh/m²a |
| mannheim office S | 10 of 10 | 0 / 0 / 4 / 10 of 10 | -0.54 / -0.06 / -0.52 / 0.96 | 7 / 4 / 8 / 1 | +26 / +20 / +10 / +0 K·h/a | +2.6 / +2.6 / +2.5 / +0.0 kWh/m²a |
| mannheim office corner | 10 of 10 | 0 / 0 / 0 / 9 of 10 | -0.31 / -0.26 / -0.19 / 0.79 | 7 / 7 / 7 / 1 | +121 / +45 / +42 / +0 K·h/a | -2.2 / -2.2 / -2.2 / +0.0 kWh/m²a |
| san francisco office W | 10 of 10 | 10 / 10 / 10 / 10 of 10 | 0.71 / 0.71 / 0.71 / 0.71 | 4 / 4 / 4 / 4 | +12 / +8 / +9 / +8 K·h/a | -0.2 / -0.2 / -0.2 / -0.2 kWh/m²a |

- The app's hourly windows and blinds: mean rank correlation 0.22; the app's best design meets every target in 2 of 5 cases (app: 5).
- Own control, every hour from the mean of the hour before: mean rank correlation 0.37; the app's best design meets every target in 3 of 5 cases (app: 5).
- Own control, every hour from the end of the hour before: mean rank correlation 0.31; the app's best design meets every target in 3 of 5 cases (app: 5).
- Own control, every 10 minutes: mean rank correlation 0.80; the app's best design meets every target in 5 of 5 cases (app: 5).
