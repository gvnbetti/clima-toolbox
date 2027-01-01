# Robust choice

## Does the app find the most robust design near the best one?

Wall U-values since release 0.23.0. Worst case: occupied hours above the comfort band in the hardest of the three cases of use (5 % accepted).

| Case | Allowance | Designs near the best (all) | of them simulated by the search | tested by the app | Best as planned: worst case | Robust choice of the app | Robust choice from all | Same design |
|---|--:|--:|--:|--:|---|--:|--:|---|
| mannheim dwelling W | 5 % | 183 | 129 | 60 | 10.7 %, blinds never lowered | 3.5 % | 3.5 % | yes |
| mannheim dwelling W | 10 % | 471 | 259 | 60 | 10.7 %, blinds never lowered | 3.5 % | 3.5 % | yes |
| mannheim office S | 5 % | 3 | 3 | 3 | 15.4 %, no night ventilation | 15.4 % | 15.4 % | yes |
| mannheim office S | 10 % | 34 | 31 | 31 | 15.4 %, no night ventilation | 15.4 % | 15.4 % | yes |
| mannheim office corner | 5 % | 24 | 24 | 24 | 29.5 %, blinds never lowered | 16.4 % | 16.4 % | yes |
| mannheim office corner | 10 % | 148 | 127 | 60 | 29.5 %, blinds never lowered | 11.7 % | 11.7 % | yes |
| bologna dwelling S | 5 % | 1356 | 445 | 60 | 1.6 %, 30 % more internal heat | 1.6 % | 1.6 % | yes |
| bologna dwelling S | 10 % | 3159 | 818 | 60 | 1.6 %, 30 % more internal heat | 1.6 % | 1.6 % | yes |
| san francisco office W | 5 % | 1407 | 594 | 60 | 1.4 %, no night ventilation | 1.4 % | 1.4 % | yes |
| san francisco office W | 10 % | 4398 | 1053 | 60 | 1.4 %, no night ventilation | 1.4 % | 1.4 % | yes |

## What the robust choice costs

| Case | Allowance | Daylight | Energy | Carbon, 50 years | Overheating as planned |
|---|--:|--:|--:|--:|--:|
| mannheim dwelling W | 5 % | 80 → 72 % | 6.3 → 7.3 kWh/m²a | 122 → 138 kg CO₂e/m² | 2.5 → 1.0 % of hours |
| mannheim dwelling W | 10 % | 80 → 72 % | 6.3 → 7.3 kWh/m²a | 122 → 138 kg CO₂e/m² | 2.5 → 1.0 % of hours |
| mannheim office S | 5 % | 62 → 62 % | 16.1 → 16.1 kWh/m²a | 207 → 207 kg CO₂e/m² | 4.7 → 4.7 % of hours |
| mannheim office S | 10 % | 62 → 62 % | 16.1 → 16.1 kWh/m²a | 207 → 207 kg CO₂e/m² | 4.7 → 4.7 % of hours |
| mannheim office corner | 5 % | 66 → 65 % | 13.3 → 16.1 kWh/m²a | 290 → 304 kg CO₂e/m² | 4.7 → 1.6 % of hours |
| mannheim office corner | 10 % | 66 → 63 % | 13.3 → 18.6 kWh/m²a | 290 → 299 kg CO₂e/m² | 4.7 → 1.0 % of hours |
| bologna dwelling S | 5 % | 81 → 81 % | 5.1 → 5.1 kWh/m²a | 140 → 140 kg CO₂e/m² | 0.8 → 0.8 % of hours |
| bologna dwelling S | 10 % | 81 → 81 % | 5.1 → 5.1 kWh/m²a | 140 → 140 kg CO₂e/m² | 0.8 → 0.8 % of hours |
| san francisco office W | 5 % | 77 → 77 % | 6.8 → 6.8 kWh/m²a | 211 → 211 kg CO₂e/m² | 0.7 → 0.7 % of hours |
| san francisco office W | 10 % | 77 → 77 % | 6.8 → 6.8 kWh/m²a | 211 → 211 kg CO₂e/m² | 0.7 → 0.7 % of hours |

## The same designs in EnergyPlus

EnergyPlus runs the app's control rules on its own temperatures, every hour or every 10 minutes (`../thermal/near-optimal/`), in each case of use.

| Case | Designs | Reacting | Rank correlation of the worst cases, app and EnergyPlus | Worst case, best as planned: app, EnergyPlus | Worst case, robust choice (5 %): app, EnergyPlus | Hardest case agrees |
|---|--:|---|--:|--:|--:|--:|
| mannheim dwelling W | 9 | every hour | 1.00 | 10.7 %, 12.9 % | 3.5 %, 5.0 % | 9 of 9 |
| mannheim dwelling W | 9 | every 10 minutes | 1.00 | 10.7 %, 11.4 % | 3.5 %, 4.3 % | 9 of 9 |
| mannheim office S | 8 | every hour | 0.98 | 15.4 %, 13.2 % | 15.4 %, 13.2 % | 8 of 8 |
| mannheim office S | 8 | every 10 minutes | 0.93 | 15.4 %, 10.7 % | 15.4 %, 10.7 % | 8 of 8 |
| mannheim office corner | 10 | every hour | 0.94 | 29.5 %, 22.3 % | 16.4 %, 14.4 % | 8 of 10 |
| mannheim office corner | 10 | every 10 minutes | 0.98 | 29.5 %, 14.8 % | 16.4 %, 9.9 % | 8 of 10 |
| bologna dwelling S | 8 | every hour | 1.00 | 1.6 %, 2.5 % | 1.6 %, 2.5 % | 7 of 8 |
| bologna dwelling S | 8 | every 10 minutes | 1.00 | 1.6 %, 2.4 % | 1.6 %, 2.4 % | 7 of 8 |
| san francisco office W | 8 | every hour | 1.00 | 1.4 %, 1.6 % | 1.4 %, 1.6 % | 6 of 8 |
| san francisco office W | 8 | every 10 minutes | 0.98 | 1.4 %, 1.6 % | 1.4 %, 1.6 % | 6 of 8 |
