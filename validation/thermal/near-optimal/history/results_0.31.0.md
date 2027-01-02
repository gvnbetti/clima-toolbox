# The ten best designs of the app, in EnergyPlus

Each cell: EnergyPlus with the app's hourly windows and blinds; own control, every hour from the mean of the hour before; own control, every hour from the end of the hour before; own control, every 10 minutes.

## Overheating and energy, mean of the ten

| Case | Occupied hours above the band, app | EnergyPlus | Degree-hours above it, app | EnergyPlus | Energy, app | EnergyPlus |
|---|--:|--:|--:|--:|--:|--:|
| bologna dwelling S | 0.8 % | 1.3 / 1.2 / 1.2 / 1.1 % | 38 K·h/a | 67 / 66 / 64 / 61 K·h/a | 5.3 kWh/m²a | 5.0 / 5.1 / 5.1 / 5.1 kWh/m²a |
| mannheim dwelling W | 2.4 % | 6.4 / 3.8 / 3.9 / 3.1 % | 96 K·h/a | 227 / 150 / 157 / 124 K·h/a | 6.0 kWh/m²a | 5.8 / 5.8 / 5.8 / 5.8 kWh/m²a |
| mannheim office S | 4.2 % | 7.1 / 5.9 / 5.1 / 3.4 % | 47 K·h/a | 80 / 75 / 65 / 48 K·h/a | 14.2 kWh/m²a | 14.2 / 14.1 / 14.2 / 14.1 kWh/m²a |
| mannheim office corner | 3.8 % | 17.4 / 7.3 / 6.8 / 3.9 % | 36 K·h/a | 216 / 98 / 96 / 60 K·h/a | 14.8 kWh/m²a | 14.8 / 14.9 / 14.9 / 14.9 kWh/m²a |
| san francisco office W | 0.7 % | 1.5 / 1.1 / 1.1 / 1.0 % | 7 K·h/a | 23 / 14 / 14 / 13 K·h/a | 6.4 kWh/m²a | 6.4 / 6.5 / 6.5 / 6.5 kWh/m²a |

## Targets and order

| Case | Designs meeting every target, app | EnergyPlus | Rank correlation | App's best: place in EnergyPlus | App's best against EnergyPlus's best of the ten: overheating | energy |
|---|--:|--:|--:|--:|--:|--:|
| bologna dwelling S | 10 of 10 | 10 / 10 / 10 / 10 of 10 | 0.92 / 0.92 / 0.92 / 0.92 | 1 / 1 / 1 / 1 | +0 / +0 / +0 / +0 K·h/a | +0.0 / +0.0 / +0.0 / +0.0 kWh/m²a |
| mannheim dwelling W | 10 of 10 | 2 / 9 / 8 / 10 of 10 | 0.32 / 0.75 / 0.84 / 0.82 | 4 / 3 / 3 / 1 | +133 / +100 / +114 / +0 K·h/a | +0.2 / +0.2 / +0.2 / +0.0 kWh/m²a |
| mannheim office S | 10 of 10 | 0 / 1 / 5 / 10 of 10 | -0.60 / -0.47 / -0.30 / 0.99 | 6 / 4 / 7 / 1 | +28 / +19 / +10 / +0 K·h/a | +2.3 / +2.3 / +2.4 / +0.0 kWh/m²a |
| mannheim office corner | 10 of 10 | 0 / 1 / 1 / 9 of 10 | -0.53 / -0.48 / -0.42 / 0.82 | 7 / 7 / 7 / 1 | +158 / +72 / +70 / +0 K·h/a | -2.6 / -2.5 / -2.6 / +0.0 kWh/m²a |
| san francisco office W | 10 of 10 | 10 / 10 / 10 / 10 of 10 | 0.68 / 0.68 / 0.68 / 0.67 | 3 / 3 / 3 / 4 | +12 / +8 / +9 / +8 K·h/a | -0.2 / -0.2 / -0.2 / -0.2 kWh/m²a |

- The app's hourly windows and blinds: mean rank correlation 0.16; the app's best design meets every target in 2 of 5 cases (app: 5).
- Own control, every hour from the mean of the hour before: mean rank correlation 0.28; the app's best design meets every target in 3 of 5 cases (app: 5).
- Own control, every hour from the end of the hour before: mean rank correlation 0.35; the app's best design meets every target in 3 of 5 cases (app: 5).
- Own control, every 10 minutes: mean rank correlation 0.84; the app's best design meets every target in 5 of 5 cases (app: 5).
