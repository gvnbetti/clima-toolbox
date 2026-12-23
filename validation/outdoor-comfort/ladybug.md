# Micro Clima against Ladybug

V1: Ladybug with the surroundings at air temperature (its default outdoor assumption). V2: Ladybug with Micro Clima's radiant temperature of ground, canopy and walls, so that only sky exchange, sun on the body and UTCI come from Ladybug. Standing person, 70 scenarios per climate (5 shadings × 7 grounds × open field and courtyard H/W 1), exposed to wind.

## Hourly UTCI, hard plaza (no shade, asphalt, open field)

| Climate | V1 minus Micro Clima, mean / RMS | V2 minus Micro Clima, mean / RMS |
|---|---|---|
| Mannheim | +0.17 / 0.97 K | +0.55 / 0.60 K |
| Bologna | -0.14 / 1.12 K | +0.58 / 0.59 K |
| Phoenix | -0.30 / 1.24 K | +0.48 / 0.53 K |
| Ho Chi Minh City | -0.41 / 1.11 K | +0.46 / 0.47 K |

## Decisions: share of hours without thermal stress

Rank correlation of the 70 scenarios; same best scenario; loss = hours (as a share of the window) Ladybug would lose by taking Micro Clima's best instead of its own.

| Climate | Window | Micro Clima's best (share) | V1: rank correlation, same best, loss | V2: rank correlation, same best, loss |
|---|---|---|---|---|
| Mannheim | café, 11:00 to 22:00 | Deciduous tree, Grass, courtyard (65%) | 0.932, no: Deciduous tree, Asphalt, courtyard, 0.1 points | 0.965, yes, 0.0 points |
| Mannheim | plaza, 08:00 to 22:00 | Deciduous tree, Grass, courtyard (66%) | 0.917, no: Deciduous tree, Asphalt, courtyard, 0.1 points | 0.959, yes, 0.0 points |
| Mannheim | all day | Deciduous tree, Permeable paving, courtyard (65%) | 0.970, no: Deciduous tree, Asphalt, courtyard, 0.1 points | 0.991, no: Deciduous tree, Grey paving, courtyard, 0.0 points |
| Bologna | café, 11:00 to 22:00 | Deciduous tree, Grass, courtyard (56%) | 0.897, no: Seasonal shade, White paving, courtyard, 0.5 points | 0.968, yes, 0.0 points |
| Bologna | plaza, 08:00 to 22:00 | Deciduous tree, Grass, courtyard (56%) | 0.896, no: Seasonal shade, White paving, courtyard, 0.5 points | 0.967, no: Seasonal shade, Grass, courtyard, 0.1 points |
| Bologna | all day | Deciduous tree, Grass, courtyard (60%) | 0.929, no: Deciduous tree, Asphalt, courtyard, 0.1 points | 0.986, yes, 0.0 points |
| Phoenix | café, 11:00 to 22:00 | Seasonal shade, Grass, courtyard (44%) | 0.920, no: Fixed canopy, Asphalt, courtyard, 0.2 points | 0.963, no: Evergreen tree, Grass, courtyard, 0.3 points |
| Phoenix | plaza, 08:00 to 22:00 | Evergreen tree, Grass, courtyard (46%) | 0.938, no: Deciduous tree, Asphalt, courtyard, 0.2 points | 0.972, yes, 0.0 points |
| Phoenix | all day | Evergreen tree, Grass, courtyard (53%) | 0.939, no: Fixed canopy, Asphalt, courtyard, 0.1 points | 0.986, no: Deciduous tree, Grass, courtyard, 0.0 points |
| Ho Chi Minh City | café, 11:00 to 22:00 | Seasonal shade, Grass, open field (5%) | 0.869, no: Evergreen tree, Asphalt, open field, 0.8 points | 0.925, no: Evergreen tree, Grass, open field, 0.6 points |
| Ho Chi Minh City | plaza, 08:00 to 22:00 | Evergreen tree, Grass, open field (5%) | 0.931, no: Evergreen tree, Asphalt, open field, 0.2 points | 0.957, yes, 0.0 points |
| Ho Chi Minh City | all day | No shade, Grass, open field (13%) | 0.738, no: Seasonal shade, Asphalt, open field, 0.5 points | 0.911, no: Seasonal shade, Grass, open field, 0.2 points |

V2 over all 12 cases: rank correlation 0.963 on average (lowest 0.911); same best in 6 of 12; largest loss 0.6 points.
