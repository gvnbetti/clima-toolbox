# The ten best designs of the app, in EnergyPlus

Each cell: EnergyPlus with the app's hourly windows and blinds; own control, every hour from the mean of the hour before; own control, every hour from the end of the hour before; own control, every 10 minutes.

## Overheating and energy, mean of the ten

| Case | Occupied hours above the band, app | EnergyPlus | Degree-hours above it, app | EnergyPlus | Energy, app | EnergyPlus |
|---|--:|--:|--:|--:|--:|--:|
| bologna dwelling S | 1.3 % | 1.1 / 1.0 / 1.0 / 1.0 % | 74 K·h/a | 57 / 54 / 53 / 50 K·h/a | 5.0 kWh/m²a | 4.9 / 4.9 / 4.9 / 4.9 kWh/m²a |
| mannheim dwelling W | 3.6 % | 3.9 / 2.8 / 2.7 / 2.2 % | 125 K·h/a | 124 / 90 / 89 / 70 K·h/a | 6.0 kWh/m²a | 5.9 / 5.9 / 5.9 / 5.9 kWh/m²a |
| mannheim office S | 4.7 % | 3.8 / 3.3 / 2.7 / 1.9 % | 53 K·h/a | 38 / 34 / 29 / 23 K·h/a | 16.9 kWh/m²a | 17.1 / 17.0 / 17.1 / 17.1 kWh/m²a |
| mannheim office corner | 4.0 % | 5.4 / 2.3 / 2.1 / 1.3 % | 32 K·h/a | 48 / 24 / 23 / 15 K·h/a | 18.6 kWh/m²a | 18.7 / 18.7 / 18.7 / 18.7 kWh/m²a |
| san francisco office W | 1.2 % | 1.1 / 0.9 / 0.9 / 0.9 % | 15 K·h/a | 13 / 9 / 9 / 9 K·h/a | 6.1 kWh/m²a | 6.3 / 6.4 / 6.4 / 6.4 kWh/m²a |

## Targets and order

| Case | Designs meeting every target, app | EnergyPlus | Rank correlation | App's best: place in EnergyPlus | App's best against EnergyPlus's best of the ten: overheating | energy |
|---|--:|--:|--:|--:|--:|--:|
| bologna dwelling S | 10 of 10 | 10 / 10 / 10 / 10 of 10 | 0.33 / 0.38 / 0.38 / 0.38 | 7 / 6 / 6 / 6 | -6 / -7 / -7 / -6 K·h/a | +0.4 / +0.4 / +0.4 / +0.4 kWh/m²a |
| mannheim dwelling W | 10 of 10 | 8 / 10 / 10 / 10 of 10 | 0.27 / 0.32 / 0.21 / 0.31 | 1 / 1 / 1 / 1 | +0 / +0 / +0 / +0 K·h/a | +0.0 / +0.0 / +0.0 / +0.0 kWh/m²a |
| mannheim office S | 8 of 10 | 9 / 9 / 9 / 9 of 10 | 0.66 / 0.75 / 0.75 / 0.75 | 1 / 1 / 1 / 1 | +0 / +0 / +0 / +0 K·h/a | +0.0 / +0.0 / +0.0 / +0.0 kWh/m²a |
| mannheim office corner | 10 of 10 | 4 / 10 / 10 / 10 of 10 | -0.71 / 0.95 / 0.95 / 0.95 | 6 / 1 / 1 / 1 | +9 / +0 / +0 / +0 K·h/a | -2.9 / +0.0 / +0.0 / +0.0 kWh/m²a |
| san francisco office W | 10 of 10 | 10 / 10 / 10 / 10 of 10 | 0.93 / 0.96 / 0.96 / 0.92 | 1 / 1 / 1 / 1 | +0 / +0 / +0 / +0 K·h/a | +0.0 / +0.0 / +0.0 / +0.0 kWh/m²a |

- The app's hourly windows and blinds: mean rank correlation 0.30; the app's best design meets every target in 4 of 5 cases (app: 5).
- Own control, every hour from the mean of the hour before: mean rank correlation 0.67; the app's best design meets every target in 5 of 5 cases (app: 5).
- Own control, every hour from the end of the hour before: mean rank correlation 0.65; the app's best design meets every target in 5 of 5 cases (app: 5).
- Own control, every 10 minutes: mean rank correlation 0.66; the app's best design meets every target in 5 of 5 cases (app: 5).
