# Robust choice

## Does the app find the most robust design near the best one?

Mannheim, wall U-values of release 0.23.0. Worst case: occupied hours above the comfort band in the hardest of the four slips (5 % accepted).

| Case | Allowance | Designs near the best (all) | of them simulated by the search | tested by the app | Best as planned: worst case | Robust choice of the app | Robust choice from all | Same design |
|---|--:|--:|--:|--:|---|--:|--:|---|
| mannheim dwelling W | 5 % | 221 | 169 | 60 | 9.5 %, windows half open | 5.3 % | 5.3 % | yes |
| mannheim dwelling W | 10 % | 492 | 286 | 60 | 9.5 %, windows half open | 5.3 % | 5.3 % | yes |
| mannheim office S | 5 % | 3 | 3 | 3 | 15.4 %, no night ventilation | 15.4 % | 15.4 % | yes |
| mannheim office S | 10 % | 24 | 22 | 22 | 15.4 %, no night ventilation | 11.6 % | 11.6 % | yes |
| mannheim office corner | 5 % | 25 | 25 | 25 | 22.2 %, no night ventilation | 16.5 % | 16.5 % | yes |
| mannheim office corner | 10 % | 145 | 119 | 60 | 22.2 %, no night ventilation | 11.7 % | 11.7 % | yes |

## What the robust choice costs

| Case | Allowance | Daylight | Energy | Carbon, 50 years | Overheating as planned |
|---|--:|--:|--:|--:|--:|
| mannheim dwelling W | 5 % | 80 → 74 % | 5.8 → 6.9 kWh/m²a | 164 → 186 kg CO₂e/m² | 2.5 → 1.1 % of hours |
| mannheim dwelling W | 10 % | 80 → 74 % | 5.8 → 6.9 kWh/m²a | 164 → 186 kg CO₂e/m² | 2.5 → 1.1 % of hours |
| mannheim office S | 5 % | 62 → 62 % | 12.9 → 12.9 kWh/m²a | 289 → 289 kg CO₂e/m² | 4.7 → 4.7 % of hours |
| mannheim office S | 10 % | 62 → 44 % | 12.9 → 12.2 kWh/m²a | 289 → 318 kg CO₂e/m² | 4.7 → 2.3 % of hours |
| mannheim office corner | 5 % | 66 → 65 % | 11.1 → 13.4 kWh/m²a | 363 → 363 kg CO₂e/m² | 4.7 → 2.5 % of hours |
| mannheim office corner | 10 % | 66 → 63 % | 11.1 → 15.7 kWh/m²a | 363 → 404 kg CO₂e/m² | 4.7 → 1.0 % of hours |

## The same designs in EnergyPlus

EnergyPlus runs the app's control rules on its own temperatures, every hour or every 10 minutes (`../thermal/near-optimal/`), with each slip.

| Case | Designs | Reacting | Rank correlation of the worst cases, app and EnergyPlus | Worst case, best as planned: app, EnergyPlus | Worst case, robust choice (5 %): app, EnergyPlus | Hardest slip agrees |
|---|--:|---|--:|--:|--:|--:|
| mannheim dwelling W | 9 | every hour | 0.98 | 9.5 %, 11.6 % | 5.3 %, 6.6 % | 9 of 9 |
| mannheim dwelling W | 9 | every 10 minutes | 0.98 | 9.5 %, 11.3 % | 5.3 %, 6.3 % | 9 of 9 |
| mannheim office S | 9 | every hour | 0.83 | 15.4 %, 14.6 % | 15.4 %, 14.6 % | 0 of 9 |
| mannheim office S | 9 | every 10 minutes | 0.97 | 15.4 %, 13.5 % | 15.4 %, 13.5 % | 0 of 9 |
| mannheim office corner | 10 | every hour | 0.95 | 22.2 %, 17.8 % | 16.5 %, 12.3 % | 10 of 10 |
| mannheim office corner | 10 | every 10 minutes | 0.92 | 22.2 %, 11.3 % | 16.5 %, 7.3 % | 10 of 10 |
