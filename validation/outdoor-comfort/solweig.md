# Micro Clima against SOLWEIG

SOLWEIG (Lindberg et al., 2008; Lindberg et al., 2016) is the mean radiant temperature model of UMEP (Lindberg et al., 2018),
developed at the University of Gothenburg and tested against field measurements in many published studies. Unlike the
Ladybug comparison, which took Micro Clima's sky view, shade and surface temperatures as inputs, SOLWEIG computes
everything that sets the radiant environment itself: the geometry on a raster, the shadows, the sky view, the ground and
wall surface temperatures, the sky longwave radiation and the radiation on the body. Only the weather is shared. The
comparison therefore checks Micro Clima's geometry, shading and surface model, not only the radiation on the body.

This is a comparison of two models, not a validation against measurements.

## Set-up

- **SOLWEIG.** Version 2022a in UMEP's standalone Python package (`umep` 0.0.1b47, licence AGPL-3.0), called exactly as the
  package's own runner calls it (`umep/solweig_algorithm.py`): UMEP's sky view and wall algorithms, its parameter table
  `parametersforsolweig.json`, its time loop and nocturnal cloud handling. Standing person as a cylinder, the UMEP
  default.
- **Three departures from that runner,** so that both models see the same inputs:
  - the weather is Micro Clima's hourly weather (air temperature and humidity after the heat island; direct, diffuse and
    global radiation; pressure), not an EPW read by pvlib;
  - the time zone is the weather file's (the runner fixes UTC 0);
  - only the values at the centre point are kept, nothing is written per hour.
- **Two compatibility fixes in the package,** neither changes the model: its sun position returns one-element arrays,
  which numpy 2 no longer stores as scalars, so the values are passed on as floats; and an empty vegetation raster is
  passed where there is no tree, because the sky view routine fails without one.
- **Geometry.** Synthetic rasters, 1 m pixels, buildings 10 m high. Single wall: one wall at a distance equal to its
  height, 201 m long. Courtyard: a square court of side 10 / (H/W) m in a block 15 m deep. Street canyon: a street of
  width 10 / (H/W) m between two blocks 15 m deep, 201 m long. Where the centre falls between pixels, the value is the
  mean of the pixels around it.
- **Tree.** One tree over the point, 10 m high, crown from 25 % of its height (SOLWEIG's default trunk zone), crown radius
  4.5 m, chosen so that the crown hides 70 % of the sky seen from the point (SOLWEIG vegetation sky view 0.29), as
  Micro Clima's tree does. Crown transmissivity 12 % in leaf and 50 % bare, leaves on April to October, Micro Clima's
  values. SOLWEIG's own default transmissivity in leaf is 3 %.
- **Ground.** SOLWEIG's own land cover classes: aged asphalt as Dark_asphalt (albedo 0.18), grass as Grass_unmanaged
  (albedo 0.16). Micro Clima uses 0.12 and 0.20. With the ground albedo set to Micro Clima's 0.12, the hard plaza in
  Mannheim moves from a UTCI bias of +0.13 K to 0.00 K, RMS 1.23 to 1.20 K.
- **UTCI.** From each model's mean radiant temperature, with Micro Clima's air temperature, humidity and wind, by
  pythermalcomfort (identical to Micro Clima's UTCI, see `verification.md`), inputs held at the polynomial's range as the
  engine does. Differences in UTCI therefore come from radiation alone.

**Base cases.**
- Climates and neighbourhood as in the Ladybug comparison: Mannheim, Bologna, Phoenix and Ho Chi Minh City; urban, sky
  view factor 0.6, vegetation 0.2, canopy 10 %. Exposed to wind, standing person, full year.
- Enclosures: the hard plaza (no shade, aged asphalt) in all 14 enclosures.
- Shade and ground: no shade, deciduous tree and evergreen tree, on aged asphalt and grass, in the open field and the
  courtyard H/W 1.
- 24 scenarios per climate, 96 SOLWEIG runs.
- Left out: the fabric canopy and seasonal shade (SOLWEIG has no thin membrane), and the grounds without a SOLWEIG class
  (grey, light and white paving, gravel, permeable paving).

## Hourly UTCI, SOLWEIG minus Micro Clima (K, mean / RMS)

| Scenario | Sky view, Micro Clima / SOLWEIG | Mannheim | Bologna | Phoenix | Ho Chi Minh City |
|---|---|---|---|---|---|
| No shade, Asphalt, open field | 1.000 / 1.000 | +0.13 / 1.23 | -0.62 / 1.02 | -0.37 / 0.96 | -0.49 / 0.98 |
| No shade, Asphalt, wall to the north | 0.854 / 0.854 | -0.20 / 1.04 | -0.88 / 1.14 | -0.55 / 1.08 | -0.66 / 1.06 |
| No shade, Asphalt, wall to the east | 0.854 / 0.857 | -0.08 / 1.11 | -0.77 / 1.10 | -0.37 / 1.03 | -0.65 / 1.06 |
| No shade, Asphalt, wall to the south | 0.854 / 0.855 | -0.01 / 1.17 | -0.66 / 1.11 | -0.15 / 1.00 | -0.60 / 1.04 |
| No shade, Asphalt, wall to the west | 0.854 / 0.857 | -0.23 / 1.01 | -0.89 / 1.11 | -0.54 / 1.01 | -0.82 / 1.03 |
| No shade, Asphalt, courtyard H/W 0.5 | 0.554 / 0.568 | -0.51 / 1.01 | -0.99 / 1.25 | -0.48 / 1.02 | -0.78 / 1.01 |
| No shade, Asphalt, canyon E-W H/W 0.5 | 0.707 / 0.709 | -0.33 / 1.05 | -0.89 / 1.20 | -0.37 / 0.99 | -0.69 / 1.06 |
| No shade, Asphalt, canyon N-S H/W 0.5 | 0.707 / 0.713 | -0.44 / 1.03 | -1.01 / 1.23 | -0.56 / 1.07 | -0.89 / 1.08 |
| No shade, Asphalt, courtyard H/W 1 | 0.239 / 0.273 | -0.43 / 0.99 | -0.66 / 1.06 | -0.27 / 1.10 | -0.25 / 0.70 |
| No shade, Asphalt, canyon E-W H/W 1 | 0.447 / 0.472 | -0.32 / 1.06 | -0.71 / 1.18 | -0.34 / 1.04 | -0.33 / 0.78 |
| No shade, Asphalt, canyon N-S H/W 1 | 0.447 / 0.476 | -0.50 / 1.02 | -0.85 / 1.19 | -0.46 / 1.19 | -0.69 / 0.96 |
| No shade, Asphalt, courtyard H/W 2 | 0.073 / 0.095 | -0.52 / 0.97 | -0.54 / 0.94 | -0.31 / 1.31 | -0.00 / 0.71 |
| No shade, Asphalt, canyon E-W H/W 2 | 0.243 / 0.274 | -0.40 / 0.96 | -0.52 / 1.12 | -0.23 / 1.17 | -0.04 / 0.75 |
| No shade, Asphalt, canyon N-S H/W 2 | 0.243 / 0.264 | -0.46 / 1.12 | -0.70 / 1.05 | -0.34 / 1.36 | -0.38 / 0.82 |
| No shade, Grass, open field | 1.000 / 1.000 | -0.14 / 1.21 | -0.84 / 1.24 | -0.25 / 1.14 | -0.78 / 1.26 |
| No shade, Grass, courtyard H/W 1 | 0.239 / 0.273 | -0.34 / 0.98 | -0.49 / 1.03 | +0.26 / 1.16 | -0.14 / 0.65 |
| Deciduous tree, Asphalt, open field | 1.000 / 1.000 | +0.60 / 1.02 | +0.40 / 0.96 | +0.40 / 1.15 | +0.24 / 0.77 |
| Deciduous tree, Grass, open field | 1.000 / 1.000 | +0.44 / 0.86 | +0.26 / 0.83 | +0.65 / 1.27 | +0.08 / 0.57 |
| Deciduous tree, Asphalt, courtyard H/W 1 | 0.239 / 0.273 | -0.39 / 0.78 | -0.49 / 0.81 | -0.35 / 0.88 | -0.15 / 0.58 |
| Deciduous tree, Grass, courtyard H/W 1 | 0.239 / 0.273 | -0.26 / 0.76 | -0.29 / 0.77 | +0.24 / 0.95 | +0.03 / 0.58 |
| Evergreen tree, Asphalt, open field | 1.000 / 1.000 | +0.67 / 1.08 | +0.49 / 1.03 | +0.51 / 1.35 | +0.41 / 0.88 |
| Evergreen tree, Grass, open field | 1.000 / 1.000 | +0.51 / 0.91 | +0.36 / 0.87 | +0.75 / 1.44 | +0.24 / 0.61 |
| Evergreen tree, Asphalt, courtyard H/W 1 | 0.239 / 0.273 | -0.35 / 0.75 | -0.44 / 0.76 | -0.30 / 0.83 | -0.09 / 0.51 |
| Evergreen tree, Grass, courtyard H/W 1 | 0.239 / 0.273 | -0.23 / 0.73 | -0.25 / 0.72 | +0.29 / 0.92 | +0.09 / 0.51 |

Over all 96 cases the hourly RMS is 0.51 to 1.44 K, 0.99 K on average, and the mean difference lies between −1.0 and
+0.8 K. Results are for release 0.20.2, after the single-wall correction described below; before it, the single walls
had 1.09 to 2.44 K.

## Hourly mean radiant temperature, SOLWEIG minus Micro Clima (K, mean / RMS)

| Scenario | Mannheim | Bologna | Phoenix | Ho Chi Minh City |
|---|---|---|---|---|
| No shade, Asphalt, open field | +0.5 / 3.8 | -1.9 / 3.4 | -1.3 / 3.6 | -2.0 / 4.2 |
| No shade, Asphalt, wall to the north | -0.5 / 3.1 | -2.8 / 3.6 | -2.0 / 3.9 | -2.7 / 4.5 |
| No shade, Asphalt, wall to the east | -0.1 / 3.4 | -2.4 / 3.5 | -1.3 / 3.8 | -2.7 / 4.5 |
| No shade, Asphalt, wall to the south | +0.1 / 3.6 | -2.0 / 3.6 | -0.6 / 3.7 | -2.5 / 4.4 |
| No shade, Asphalt, wall to the west | -0.6 / 3.0 | -2.8 / 3.6 | -2.0 / 3.7 | -3.5 / 4.3 |
| No shade, Asphalt, courtyard H/W 0.5 | -1.4 / 2.9 | -3.0 / 3.9 | -1.6 / 3.6 | -3.2 / 4.1 |
| No shade, Asphalt, canyon E-W H/W 0.5 | -0.8 / 3.1 | -2.7 / 3.7 | -1.3 / 3.5 | -2.8 / 4.4 |
| No shade, Asphalt, canyon N-S H/W 0.5 | -1.2 / 3.0 | -3.1 / 3.9 | -2.0 / 3.8 | -3.7 / 4.5 |
| No shade, Asphalt, courtyard H/W 1 | -1.1 / 3.0 | -1.9 / 3.3 | -0.8 / 3.9 | -1.0 / 2.9 |
| No shade, Asphalt, canyon E-W H/W 1 | -0.8 / 3.2 | -2.1 / 3.7 | -1.1 / 3.6 | -1.3 / 3.2 |
| No shade, Asphalt, canyon N-S H/W 1 | -1.4 / 3.1 | -2.6 / 3.8 | -1.5 / 4.3 | -2.8 / 4.0 |
| No shade, Asphalt, courtyard H/W 2 | -1.5 / 2.8 | -1.6 / 2.8 | -0.8 / 4.7 | +0.0 / 2.9 |
| No shade, Asphalt, canyon E-W H/W 2 | -1.1 / 2.8 | -1.5 / 3.4 | -0.6 / 4.1 | -0.2 / 3.1 |
| No shade, Asphalt, canyon N-S H/W 2 | -1.4 / 3.5 | -2.2 / 3.4 | -1.1 / 5.1 | -1.6 / 3.4 |
| No shade, Grass, open field | -0.4 / 3.7 | -2.7 / 4.2 | -0.8 / 4.3 | -3.3 / 5.4 |
| No shade, Grass, courtyard H/W 1 | -0.9 / 2.9 | -1.4 / 3.2 | +1.2 / 4.4 | -0.6 / 2.6 |
| Deciduous tree, Asphalt, open field | +1.9 / 3.4 | +1.5 / 3.5 | +1.8 / 4.6 | +1.1 / 3.6 |
| Deciduous tree, Grass, open field | +1.4 / 2.8 | +1.0 / 3.0 | +2.7 / 5.1 | +0.4 / 2.5 |
| Deciduous tree, Asphalt, courtyard H/W 1 | -1.1 / 2.2 | -1.5 / 2.5 | -1.1 / 2.9 | -0.6 / 2.3 |
| Deciduous tree, Grass, courtyard H/W 1 | -0.7 / 2.2 | -0.8 / 2.3 | +1.1 / 3.4 | +0.2 / 2.3 |
| Evergreen tree, Asphalt, open field | +2.1 / 3.5 | +1.7 / 3.7 | +2.1 / 5.1 | +1.9 / 4.0 |
| Evergreen tree, Grass, open field | +1.6 / 3.0 | +1.3 / 3.1 | +3.1 / 5.5 | +1.1 / 2.7 |
| Evergreen tree, Asphalt, courtyard H/W 1 | -1.0 / 2.2 | -1.3 / 2.3 | -0.9 / 2.7 | -0.4 / 2.0 |
| Evergreen tree, Grass, courtyard H/W 1 | -0.6 / 2.1 | -0.7 / 2.2 | +1.3 / 3.4 | +0.4 / 2.1 |

## Decisions: share of hours without thermal stress

UTCI 9 to 26 °C. Rank correlation of the scenarios in each set; same best scenario; loss = hours (as a share of the
window) SOLWEIG would lose by taking Micro Clima's best instead of its own.

| Climate | Set | Window | Rank correlation | Same best | Micro Clima's best | SOLWEIG's best | Loss (points) |
|---|---|---|---|---|---|---|---|
| Mannheim | shade and ground (12) | café, 11:00 to 22:00 | 0.993 | yes | Deciduous tree, Grass, courtyard H/W 1 | Deciduous tree, Grass, courtyard H/W 1 | 0.00 |
| Mannheim | enclosures (14) | café, 11:00 to 22:00 | 0.991 | yes | No shade, Asphalt, courtyard H/W 2 | No shade, Asphalt, courtyard H/W 2 | 0.00 |
| Mannheim | shade and ground (12) | plaza, 08:00 to 22:00 | 0.991 | yes | Deciduous tree, Grass, courtyard H/W 1 | Deciduous tree, Grass, courtyard H/W 1 | 0.00 |
| Mannheim | enclosures (14) | plaza, 08:00 to 22:00 | 0.996 | yes | No shade, Asphalt, courtyard H/W 2 | No shade, Asphalt, courtyard H/W 2 | 0.00 |
| Mannheim | shade and ground (12) | all day | 0.951 | no | Deciduous tree, Grass, courtyard H/W 1 | Deciduous tree, Asphalt, courtyard H/W 1 | 0.19 |
| Mannheim | enclosures (14) | all day | 0.996 | yes | No shade, Asphalt, courtyard H/W 2 | No shade, Asphalt, courtyard H/W 2 | 0.00 |
| Bologna | shade and ground (12) | café, 11:00 to 22:00 | 0.972 | no | Deciduous tree, Grass, courtyard H/W 1 | Deciduous tree, Asphalt, courtyard H/W 1 | 0.10 |
| Bologna | enclosures (14) | café, 11:00 to 22:00 | 0.991 | yes | No shade, Asphalt, courtyard H/W 2 | No shade, Asphalt, courtyard H/W 2 | 0.00 |
| Bologna | shade and ground (12) | plaza, 08:00 to 22:00 | 0.981 | no | Deciduous tree, Grass, courtyard H/W 1 | Deciduous tree, Asphalt, courtyard H/W 1 | 0.00 |
| Bologna | enclosures (14) | plaza, 08:00 to 22:00 | 0.991 | yes | No shade, Asphalt, courtyard H/W 2 | No shade, Asphalt, courtyard H/W 2 | 0.00 |
| Bologna | shade and ground (12) | all day | 0.958 | no | Deciduous tree, Grass, courtyard H/W 1 | Deciduous tree, Asphalt, courtyard H/W 1 | 0.07 |
| Bologna | enclosures (14) | all day | 0.974 | yes | No shade, Asphalt, courtyard H/W 2 | No shade, Asphalt, courtyard H/W 2 | 0.00 |
| Phoenix | shade and ground (12) | café, 11:00 to 22:00 | 0.930 | no | Evergreen tree, Grass, courtyard H/W 1 | Deciduous tree, Grass, courtyard H/W 1 | 0.02 |
| Phoenix | enclosures (14) | café, 11:00 to 22:00 | 0.956 | no | No shade, Asphalt, courtyard H/W 1 | No shade, Asphalt, courtyard H/W 2 | 0.37 |
| Phoenix | shade and ground (12) | plaza, 08:00 to 22:00 | 0.930 | no | Evergreen tree, Grass, courtyard H/W 1 | Deciduous tree, Grass, courtyard H/W 1 | 0.04 |
| Phoenix | enclosures (14) | plaza, 08:00 to 22:00 | 0.978 | no | No shade, Asphalt, courtyard H/W 1 | No shade, Asphalt, courtyard H/W 2 | 0.98 |
| Phoenix | shade and ground (12) | all day | 0.951 | no | Evergreen tree, Grass, courtyard H/W 1 | Deciduous tree, Grass, courtyard H/W 1 | 0.02 |
| Phoenix | enclosures (14) | all day | 0.987 | no | No shade, Asphalt, courtyard H/W 1 | No shade, Asphalt, courtyard H/W 2 | 0.88 |
| Ho Chi Minh City | shade and ground (12) | café, 11:00 to 22:00 | 0.832 | no | Evergreen tree, Grass, open field | No shade, Grass, open field | 0.62 |
| Ho Chi Minh City | enclosures (14) | café, 11:00 to 22:00 | 0.969 | yes | No shade, Asphalt, open field | No shade, Asphalt, open field | 0.00 |
| Ho Chi Minh City | shade and ground (12) | plaza, 08:00 to 22:00 | 0.858 | yes | Evergreen tree, Grass, open field | Evergreen tree, Grass, open field | 0.00 |
| Ho Chi Minh City | enclosures (14) | plaza, 08:00 to 22:00 | 0.874 | no | No shade, Asphalt, open field | No shade, Asphalt, canyon N-S H/W 0.5 | 0.45 |
| Ho Chi Minh City | shade and ground (12) | all day | 0.956 | yes | No shade, Grass, open field | No shade, Grass, open field | 0.00 |
| Ho Chi Minh City | enclosures (14) | all day | 0.969 | yes | No shade, Asphalt, open field | No shade, Asphalt, open field | 0.00 |

Shade and ground set: rank correlation 0.942 on average (lowest 0.832), same best in 4 of 12 cases, largest loss 0.62
points. Enclosures: 0.973 on average (lowest 0.874), same best in 8 of 12, largest loss 0.98 points. Where the best
differs, the two scenarios are close in both models: the choice between the deciduous and the evergreen tree, between
asphalt and grass under a tree in a courtyard, or between the two deepest courtyards in Phoenix.

## Single changes from the hard plaza

Mean gain in hours without thermal stress (points) over the 4 climates and 3 windows.

| Change from the hard plaza | Micro Clima | SOLWEIG | Same sign |
|---|---|---|---|
| wall to the north | +0.0 | +0.5 | 12 of 12 |
| wall to the east | +0.7 | +0.7 | 10 of 12 |
| wall to the south | +0.8 | +0.2 | 11 of 12 |
| wall to the west | +1.8 | +2.1 | 12 of 12 |
| courtyard H/W 0.5 | +4.7 | +4.2 | 12 of 12 |
| canyon E-W H/W 0.5 | +1.5 | +0.8 | 10 of 12 |
| canyon N-S H/W 0.5 | +2.7 | +2.8 | 11 of 12 |
| courtyard H/W 1 | +9.2 | +8.2 | 12 of 12 |
| canyon E-W H/W 1 | +5.9 | +4.5 | 12 of 12 |
| canyon N-S H/W 1 | +5.2 | +5.2 | 12 of 12 |
| courtyard H/W 2 | +11.0 | +10.6 | 12 of 12 |
| canyon E-W H/W 2 | +9.2 | +7.8 | 12 of 12 |
| canyon N-S H/W 2 | +7.7 | +7.5 | 12 of 12 |
| Grass | +0.9 | +1.7 | 12 of 12 |
| Deciduous tree | +5.5 | +4.8 | 10 of 12 |
| Evergreen tree | +6.0 | +5.0 | 11 of 12 |

Every enclosure, the trees and grass change comfort in the same direction in both models in almost all cases, and by
similar amounts. Before the single-wall correction the wall to the south gained 2.9 points in Micro Clima against 0.2
in SOLWEIG, with the same sign in only 7 of 12 cases; now 0.8 against 0.2, 11 of 12.

## Finding: single walls shaded too much in Micro Clima (corrected in 0.20.2)

Up to release 0.20.1, Micro Clima treated a single wall as shading the centre point whenever the sun was on the wall's
side and lower than 45°, whatever its direction. A wall at a distance equal to its height shades the point only when the tangent of the sun's
elevation is lower than the cosine of its angle from the wall's normal. For oblique sun Micro Clima therefore shaded the
point when SOLWEIG, correctly, did not. Example: 21 June in Mannheim, wall to the south, 08:00 to 09:00, sun at 37°
almost due east: Micro Clima 26 °C mean radiant temperature in shade, SOLWEIG 51 °C in sun.

Release 0.20.2 uses the exact rule in `sunlitEnc` (engine): `return !(d < 90 && t < Math.cos(d * D2R));` in place of
`return !(d < 90 && el < 45);`. It changes only the four single-wall enclosures; every other scenario in this study gives
exactly the same values as before. Hourly UTCI RMS against SOLWEIG (K), 0.20.1 → 0.20.2:

| Single wall | Mannheim | Bologna | Phoenix | Ho Chi Minh City |
|---|---|---|---|---|
| wall to the north | 1.51 → 1.04 | 1.33 → 1.14 | 1.74 → 1.08 | 1.37 → 1.06 |
| wall to the east | 1.81 → 1.11 | 1.60 → 1.10 | 1.94 → 1.03 | 1.15 → 1.06 |
| wall to the south | 2.44 → 1.17 | 2.04 → 1.11 | 2.26 → 1.00 | 1.60 → 1.04 |
| wall to the west | 1.59 → 1.01 | 1.71 → 1.11 | 1.75 → 1.01 | 1.09 → 1.03 |

The courtyard and canyon rules are exact for the centre point and agree with SOLWEIG.

## Differences of model, not of code

- **Sky longwave.** SOLWEIG estimates it from air temperature, humidity and a clearness index; Micro Clima uses the
  weather file's infrared radiation (Clark & Allen, 1978, where missing). Hour by hour they differ by about 28 W/m² RMS
  in Mannheim. This drives most of the climate-wide offsets, for example SOLWEIG about 2 K lower in Bologna and Ho Chi
  Minh City.
- **Ground surface.** SOLWEIG uses an empirical surface temperature wave by land cover class (Lindberg et al., 2016) and
  holds the ground near air temperature at night; Micro Clima solves heat conduction in the ground. SOLWEIG's ground
  stays warmer into the evening, so for the hard plaza in Mannheim its mean radiant temperature is 2 to 4 K higher at 16:00 to 20:00,
  averaged over the year. Grass
  differs most, because Micro Clima also evaporates water from it.
- **Sky view.** SOLWEIG computes it on 1 m pixels at ground level, Micro Clima exactly at the centre point. SOLWEIG's
  spaces come out slightly more open, by up to 0.034 in the deepest ones.
- **Tree.** SOLWEIG treats the crown as a volume with uniform transmissivity at air temperature; Micro Clima as a canopy
  with a shade edge band and a leaf energy balance. Under a tree in the open field SOLWEIG is 0.1 to 0.8 K warmer in UTCI on
  average.

## Check with the wind factors of release 0.25.0

Release 0.25.0 lowered the wind in enclosures, and 0.22.0 changed the daily profile of the heat island. The 14 enclosures in Phoenix, the climate with the
largest differences above, were run again on 23 December 2026. All other tables in this report are for release 0.20.2.

- Hourly UTCI: 1.21 K RMS on average over the 14 enclosures (1.02 to 1.48 K), 1.10 K before. Calm air makes UTCI react more to radiation, so the same
  difference in radiation counts more.
- Ranking of the enclosures: 0.94 (café), 0.97 (square), 0.99 (all day); 0.96, 0.98 and 0.99 before.
- Taking Micro Clima's best enclosure costs at most 0.7 points under SOLWEIG (1.0 before).

## Limits

- One centre point per space, as Micro Clima. SOLWEIG's spatial results are not used.
- Synthetic, idealised geometry. Finite wall and canyon length (201 m) and pixel size make SOLWEIG's sky view slightly
  larger than Micro Clima's exact values.
- Both models share the weather and the UTCI and wind; neither is compared with measurements here.
- SOLWEIG 2022a as packaged in `umep` 0.0.1b47. The QGIS plugin carries newer versions (2025a, 2026a) with other ground
  and wall schemes, not tested here.

## Run

12 December 2026: SOLWEIG runs on release 0.20.1; Micro Clima side rerun on 0.20.2 after the single-wall correction
(SOLWEIG's results do not depend on Micro Clima and were not rerun). Python 3.13, numpy 2.5.3, umep 0.0.1b47, rasterio 1.5.2,
pythermalcomfort 4.8.1. One year takes 70 to 440 seconds per scenario on one core; 96 runs took about 2.5 hours on two
cores.

Scripts: `sv_dump.js` (Micro Clima and its weather), `sv_run.py` (SOLWEIG), `sv_compare.py` (one scenario),
`sv_batch.sh` (all scenarios of one climate), `sv_summary.py` (all climates). See the README for the order.

## References
<!-- refs: lindberg2008 lindberg2016 lindberg2018 clark1978 tartarini2020 -->

Clark, G., & Allen, C. P. (1978). The estimation of atmospheric radiation for clear and cloudy skies. In *Proceedings of the 2nd National Passive Solar Conference* (pp. 675–678). AS/ISES.

Lindberg, F., Holmer, B., & Thorsson, S. (2008). SOLWEIG 1.0: Modelling spatial variations of 3D radiant fluxes and mean radiant temperature in complex urban settings. *International Journal of Biometeorology, 52*(7), 697–713. https://doi.org/10.1007/s00484-008-0162-7

Lindberg, F., Onomura, S., & Grimmond, C. S. B. (2016). Influence of ground surface characteristics on the mean radiant temperature in urban areas. *International Journal of Biometeorology, 60*(9), 1439–1452. https://doi.org/10.1007/s00484-016-1135-x

Lindberg, F., Grimmond, C. S. B., Gabey, A., Huang, B., Kent, C. W., Sun, T., Theeuwes, N. E., Järvi, L., Ward, H. C., Capel-Timms, I., Chang, Y., Jonsson, P., Krave, N., Liu, D., Meyer, D., Olofson, K. F. G., Tan, J., Wästberg, D., Xue, L., & Zhang, Z. (2018). Urban Multi-scale Environmental Predictor (UMEP): An integrated tool for city-based climate services. *Environmental Modelling & Software, 99*, 70–87. https://doi.org/10.1016/j.envsoft.2017.09.020

Tartarini, F., & Schiavon, S. (2020). pythermalcomfort: A Python package for thermal comfort research. *SoftwareX, 12*, 100578. https://doi.org/10.1016/j.softx.2020.100578
