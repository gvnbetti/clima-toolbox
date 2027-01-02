# Robust choice

## Does the app find the most robust design near the best one?

Wall U-values since release 0.23.0. Worst case: occupied hours above the comfort band in the hardest of the three cases of use (5 % accepted).

| Case | Allowance | Designs near the best (all) | of them simulated by the search | tested by the app | Best as planned: worst case | Robust choice of the app | Robust choice from all | Same design |
|---|--:|--:|--:|--:|---|--:|--:|---|
| mannheim dwelling W | 5 % | 75 | 61 | 60 | 10.2 %, blinds never lowered | 6.5 % | 6.5 % | yes |
| mannheim dwelling W | 10 % | 138 | 105 | 60 | 10.2 %, blinds never lowered | 6.5 % | 6.5 % | yes |
| mannheim office S | 5 % | 8 | 8 | 8 | 16.3 %, no night ventilation | 14.2 % | 14.2 % | yes |
| mannheim office S | 10 % | 8 | 8 | 8 | 16.3 %, no night ventilation | 14.2 % | 14.2 % | yes |
| mannheim office corner | 5 % | 9 | 9 | 9 | 19.0 %, no night ventilation | 15.5 % | 15.5 % | yes |
| mannheim office corner | 10 % | 63 | 59 | 59 | 19.0 %, no night ventilation | 13.8 % | 13.8 % | yes |
| bologna dwelling S | 5 % | 812 | 343 | 60 | 2.8 %, 30 % more internal heat | 2.8 % | 2.8 % | yes |
| bologna dwelling S | 10 % | 2328 | 722 | 60 | 2.8 %, 30 % more internal heat | 2.8 % | 2.8 % | yes |
| san francisco office W | 5 % | 746 | 443 | 60 | 1.7 %, 30 % more internal heat | 1.7 % | 1.7 % | yes |
| san francisco office W | 10 % | 3090 | 864 | 60 | 1.7 %, 30 % more internal heat | 1.7 % | 1.7 % | yes |

## What the robust choice costs

| Case | Allowance | Daylight | Energy | Carbon, 50 years | Overheating as planned |
|---|--:|--:|--:|--:|--:|
| mannheim dwelling W | 5 % | 74 → 72 % | 6.0 → 7.3 kWh/m²a | 102 → 132 kg CO₂e/m² | 3.2 → 1.8 % of hours |
| mannheim dwelling W | 10 % | 74 → 72 % | 6.0 → 7.3 kWh/m²a | 102 → 132 kg CO₂e/m² | 3.2 → 1.8 % of hours |
| mannheim office S | 5 % | 41 → 41 % | 15.9 → 17.9 kWh/m²a | 216 → 258 kg CO₂e/m² | 4.7 → 4.2 % of hours |
| mannheim office S | 10 % | 41 → 41 % | 15.9 → 17.9 kWh/m²a | 216 → 258 kg CO₂e/m² | 4.7 → 4.2 % of hours |
| mannheim office corner | 5 % | 64 → 60 % | 17.1 → 19.9 kWh/m²a | 315 → 309 kg CO₂e/m² | 4.6 → 2.4 % of hours |
| mannheim office corner | 10 % | 64 → 59 % | 17.1 → 21.1 kWh/m²a | 315 → 305 kg CO₂e/m² | 4.6 → 2.1 % of hours |
| bologna dwelling S | 5 % | 80 → 80 % | 5.3 → 5.3 kWh/m²a | 146 → 146 kg CO₂e/m² | 1.2 → 1.2 % of hours |
| bologna dwelling S | 10 % | 80 → 80 % | 5.3 → 5.3 kWh/m²a | 146 → 146 kg CO₂e/m² | 1.2 → 1.2 % of hours |
| san francisco office W | 5 % | 76 → 76 % | 6.7 → 6.7 kWh/m²a | 205 → 205 kg CO₂e/m² | 0.8 → 0.8 % of hours |
| san francisco office W | 10 % | 76 → 76 % | 6.7 → 6.7 kWh/m²a | 205 → 205 kg CO₂e/m² | 0.8 → 0.8 % of hours |

## The same designs in EnergyPlus

EnergyPlus runs the app's control rules on its own temperatures, every hour or every 10 minutes (`../thermal/near-optimal/`), in each case of use.

| Case | Designs | Reacting | Rank correlation of the worst cases, app and EnergyPlus | Worst case, best as planned: app, EnergyPlus | Worst case, robust choice (5 %): app, EnergyPlus | Hardest case agrees |
|---|--:|---|--:|--:|--:|--:|
| mannheim dwelling W | 9 | every hour | 0.98 | 10.2 %, 8.0 % | 6.5 %, 5.0 % | 8 of 9 |
| mannheim dwelling W | 9 | every 10 minutes | 0.98 | 10.2 %, 6.9 % | 6.5 %, 4.3 % | 8 of 9 |
| mannheim office S | 8 | every hour | 0.86 | 16.3 %, 11.0 % | 14.2 %, 10.4 % | 6 of 8 |
| mannheim office S | 8 | every 10 minutes | 0.88 | 16.3 %, 8.4 % | 14.2 %, 7.8 % | 6 of 8 |
| mannheim office corner | 10 | every hour | 0.88 | 19.0 %, 10.4 % | 15.5 %, 7.6 % | 4 of 10 |
| mannheim office corner | 10 | every 10 minutes | 0.84 | 19.0 %, 7.2 % | 15.5 %, 5.3 % | 3 of 10 |
| bologna dwelling S | 8 | every hour | 1.00 | 2.8 %, 2.3 % | 2.8 %, 2.3 % | 7 of 8 |
| bologna dwelling S | 8 | every 10 minutes | 1.00 | 2.8 %, 2.2 % | 2.8 %, 2.2 % | 7 of 8 |
| san francisco office W | 8 | every hour | 1.00 | 1.7 %, 1.1 % | 1.7 %, 1.1 % | 8 of 8 |
| san francisco office W | 8 | every 10 minutes | 1.00 | 1.7 %, 1.1 % | 1.7 %, 1.1 % | 7 of 8 |
