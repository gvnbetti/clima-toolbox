# Robust choice

## Does the app find the most robust design near the best one?

Mannheim, wall U-values of release 0.23.0. Worst case: occupied hours above the comfort band in the hardest of the three cases of use (5 % accepted).

| Case | Allowance | Designs near the best (all) | of them simulated by the search | tested by the app | Best as planned: worst case | Robust choice of the app | Robust choice from all | Same design |
|---|--:|--:|--:|--:|---|--:|--:|---|
| mannheim dwelling W | 5 % | 221 | 169 | 60 | 10.7 %, blinds never lowered | 3.5 % | 3.5 % | yes |
| mannheim dwelling W | 10 % | 492 | 286 | 60 | 10.7 %, blinds never lowered | 3.5 % | 3.5 % | yes |
| mannheim office S | 5 % | 3 | 3 | 3 | 15.4 %, no night ventilation | 15.4 % | 15.4 % | yes |
| mannheim office S | 10 % | 24 | 22 | 22 | 15.4 %, no night ventilation | 15.4 % | 15.4 % | yes |
| mannheim office corner | 5 % | 25 | 25 | 25 | 29.5 %, blinds never lowered | 16.4 % | 16.4 % | yes |
| mannheim office corner | 10 % | 145 | 119 | 60 | 29.5 %, blinds never lowered | 11.7 % | 11.7 % | yes |

## What the robust choice costs

| Case | Allowance | Daylight | Energy | Carbon, 50 years | Overheating as planned |
|---|--:|--:|--:|--:|--:|
| mannheim dwelling W | 5 % | 80 → 72 % | 5.8 → 6.8 kWh/m²a | 164 → 186 kg CO₂e/m² | 2.5 → 1.0 % of hours |
| mannheim dwelling W | 10 % | 80 → 72 % | 5.8 → 6.8 kWh/m²a | 164 → 186 kg CO₂e/m² | 2.5 → 1.0 % of hours |
| mannheim office S | 5 % | 62 → 62 % | 12.9 → 12.9 kWh/m²a | 289 → 289 kg CO₂e/m² | 4.7 → 4.7 % of hours |
| mannheim office S | 10 % | 62 → 62 % | 12.9 → 12.9 kWh/m²a | 289 → 289 kg CO₂e/m² | 4.7 → 4.7 % of hours |
| mannheim office corner | 5 % | 66 → 65 % | 11.1 → 13.4 kWh/m²a | 363 → 393 kg CO₂e/m² | 4.7 → 1.6 % of hours |
| mannheim office corner | 10 % | 66 → 63 % | 11.1 → 15.7 kWh/m²a | 363 → 404 kg CO₂e/m² | 4.7 → 1.0 % of hours |

## The same designs in EnergyPlus

EnergyPlus runs the app's control rules on its own temperatures, every hour or every 10 minutes (`../thermal/near-optimal/`), in each case of use.

| Case | Designs | Reacting | Rank correlation of the worst cases, app and EnergyPlus | Worst case, best as planned: app, EnergyPlus | Worst case, robust choice (5 %): app, EnergyPlus | Hardest case agrees |
|---|--:|---|--:|--:|--:|--:|
| mannheim dwelling W | 9 | every hour | 1.00 | 10.7 %, 12.9 % | 3.5 %, 5.0 % | 9 of 9 |
| mannheim dwelling W | 9 | every 10 minutes | 1.00 | 10.7 %, 11.4 % | 3.5 %, 4.3 % | 9 of 9 |
| mannheim office S | 8 | every hour | 1.00 | 15.4 %, 13.2 % | 15.4 %, 13.2 % | 8 of 8 |
| mannheim office S | 8 | every 10 minutes | 0.98 | 15.4 %, 10.7 % | 15.4 %, 10.7 % | 8 of 8 |
| mannheim office corner | 10 | every hour | 0.93 | 29.5 %, 22.3 % | 16.4 %, 14.4 % | 8 of 10 |
| mannheim office corner | 10 | every 10 minutes | 0.94 | 29.5 %, 14.8 % | 16.4 %, 9.9 % | 8 of 10 |
