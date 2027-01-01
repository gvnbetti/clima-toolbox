# Robust choice

## Does the app find the most robust design near the best one?

Wall U-values since release 0.23.0. Worst case: occupied hours above the comfort band in the hardest of the three cases of use (5 % accepted).

| Case | Allowance | Designs near the best (all) | of them simulated by the search | tested by the app | Best as planned: worst case | Robust choice of the app | Robust choice from all | Same design |
|---|--:|--:|--:|--:|---|--:|--:|---|
| mannheim dwelling W | 5 % | 185 | 130 | 60 | 10.2 %, blinds never lowered | 3.6 % | 3.6 % | yes |
| mannheim dwelling W | 10 % | 468 | 269 | 60 | 10.2 %, blinds never lowered | 3.6 % | 3.6 % | yes |
| mannheim office S | 5 % | 1 | 1 | 1 | 15.5 %, no night ventilation | 15.5 % | 15.5 % | yes |
| mannheim office S | 10 % | 31 | 29 | 29 | 15.5 %, no night ventilation | 15.5 % | 15.5 % | yes |
| mannheim office corner | 5 % | 15 | 14 | 14 | 29.6 %, blinds never lowered | 16.6 % | 16.6 % | yes |
| mannheim office corner | 10 % | 106 | 90 | 60 | 29.6 %, blinds never lowered | 11.9 % | 11.9 % | yes |
| bologna dwelling S | 5 % | 1314 | 439 | 60 | 1.6 %, 30 % more internal heat | 1.6 % | 1.6 % | yes |
| bologna dwelling S | 10 % | 3123 | 817 | 60 | 1.6 %, 30 % more internal heat | 1.6 % | 1.6 % | yes |
| san francisco office W | 5 % | 1378 | 629 | 60 | 1.5 %, no night ventilation | 1.5 % | 1.5 % | yes |
| san francisco office W | 10 % | 4357 | 1040 | 60 | 1.5 %, no night ventilation | 1.5 % | 1.5 % | yes |

## What the robust choice costs

| Case | Allowance | Daylight | Energy | Carbon, 50 years | Overheating as planned |
|---|--:|--:|--:|--:|--:|
| mannheim dwelling W | 5 % | 80 → 72 % | 6.3 → 7.3 kWh/m²a | 147 → 132 kg CO₂e/m² | 2.4 → 1.0 % of hours |
| mannheim dwelling W | 10 % | 80 → 72 % | 6.3 → 7.3 kWh/m²a | 147 → 132 kg CO₂e/m² | 2.4 → 1.0 % of hours |
| mannheim office S | 5 % | 62 → 62 % | 16.0 → 16.0 kWh/m²a | 194 → 194 kg CO₂e/m² | 4.8 → 4.8 % of hours |
| mannheim office S | 10 % | 62 → 62 % | 16.0 → 16.0 kWh/m²a | 194 → 194 kg CO₂e/m² | 4.8 → 4.8 % of hours |
| mannheim office corner | 5 % | 66 → 64 % | 13.3 → 16.0 kWh/m²a | 280 → 291 kg CO₂e/m² | 4.9 → 1.8 % of hours |
| mannheim office corner | 10 % | 66 → 63 % | 13.3 → 18.6 kWh/m²a | 280 → 284 kg CO₂e/m² | 4.9 → 1.1 % of hours |
| bologna dwelling S | 5 % | 81 → 81 % | 5.0 → 5.0 kWh/m²a | 138 → 138 kg CO₂e/m² | 0.8 → 0.8 % of hours |
| bologna dwelling S | 10 % | 81 → 81 % | 5.0 → 5.0 kWh/m²a | 138 → 138 kg CO₂e/m² | 0.8 → 0.8 % of hours |
| san francisco office W | 5 % | 77 → 77 % | 6.7 → 6.7 kWh/m²a | 211 → 211 kg CO₂e/m² | 0.7 → 0.7 % of hours |
| san francisco office W | 10 % | 77 → 77 % | 6.7 → 6.7 kWh/m²a | 211 → 211 kg CO₂e/m² | 0.7 → 0.7 % of hours |

## The same designs in EnergyPlus

EnergyPlus runs the app's control rules on its own temperatures, every hour or every 10 minutes (`../thermal/near-optimal/`), in each case of use.

| Case | Designs | Reacting | Rank correlation of the worst cases, app and EnergyPlus | Worst case, best as planned: app, EnergyPlus | Worst case, robust choice (5 %): app, EnergyPlus | Hardest case agrees |
|---|--:|---|--:|--:|--:|--:|
| mannheim dwelling W | 9 | every hour | 1.00 | 10.2 %, 12.8 % | 3.6 %, 5.0 % | 9 of 9 |
| mannheim dwelling W | 9 | every 10 minutes | 1.00 | 10.2 %, 11.3 % | 3.6 %, 4.3 % | 9 of 9 |
| mannheim office S | 7 | every hour | 0.96 | 15.5 %, 13.2 % | 15.5 %, 13.2 % | 7 of 7 |
| mannheim office S | 7 | every 10 minutes | 0.86 | 15.5 %, 10.7 % | 15.5 %, 10.7 % | 7 of 7 |
| mannheim office corner | 10 | every hour | 0.95 | 29.6 %, 22.3 % | 16.6 %, 14.4 % | 8 of 10 |
| mannheim office corner | 10 | every 10 minutes | 0.99 | 29.6 %, 14.8 % | 16.6 %, 9.9 % | 8 of 10 |
| bologna dwelling S | 8 | every hour | 1.00 | 1.6 %, 2.5 % | 1.6 %, 2.5 % | 6 of 8 |
| bologna dwelling S | 8 | every 10 minutes | 1.00 | 1.6 %, 2.4 % | 1.6 %, 2.4 % | 6 of 8 |
| san francisco office W | 8 | every hour | 1.00 | 1.5 %, 1.6 % | 1.5 %, 1.6 % | 7 of 8 |
| san francisco office W | 8 | every 10 minutes | 1.00 | 1.5 %, 1.6 % | 1.5 %, 1.6 % | 7 of 8 |
