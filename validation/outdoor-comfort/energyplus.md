# Micro Clima against EnergyPlus: surface temperatures and sun

EnergyPlus 25.2 (U.S. Department of Energy, 2025) computes the temperature of the ground and of the walls, and the hours in which the sun
reaches the centre of each enclosure. It shares only the weather, the material values and the convection coefficient of each hour with Micro Clima.
It computes itself: the sun's position, the sun and the longwave radiation on each surface, the heat conduction and the shadows.

This is a comparison of two models, not a validation against measurements.

## Set-up
- **Climates.** The six bundled ones, full year, no heat island.
- **Ground.** Three dry pavings in the open: aged asphalt, light paving, white paving; 10 cm of paving on soil to 4 m. EnergyPlus solves the conduction with finite differences
  every 3 minutes, Micro Clima every 30 minutes. Grass, gravel and permeable paving are left out, because this EnergyPlus set-up does not evaporate water.
- **Walls.** The 30 cm concrete wall of the app, facing four directions, 20 °C indoors.
- **Sun.** The 13 enclosures around a 20 cm target at the centre, walls 10 m high; streets and single walls 2 km long. Shadows by polygon clipping,
  one sun position per hour (mid-hour), as in the app.

## Surface temperature, EnergyPlus minus Micro Clima (K)
Mean / root mean square of all hours; then the mean difference of the daily highest and of the daily lowest temperature.

| Surface | Mannheim | Bologna | San Francisco | Phoenix | Dubai | Ho Chi Minh City |
|---|---|---|---|---|---|---|
| Asphalt, aged | +0.03 / 0.46; -0.2, +0.2 | +0.05 / 0.60; -0.3, +0.3 | +0.03 / 0.57; -0.5, +0.1 | -0.05 / 0.72; -0.6, +0.2 | -0.07 / 0.66; -0.5, +0.1 | -0.07 / 0.69; -0.8, +0.2 |
| Light paving | +0.05 / 0.39; -0.2, +0.2 | +0.07 / 0.50; -0.2, +0.3 | +0.05 / 0.47; -0.3, +0.2 | -0.01 / 0.60; -0.4, +0.2 | -0.04 / 0.53; -0.4, +0.2 | -0.04 / 0.52; -0.6, +0.2 |
| White paving | +0.06 / 0.36; -0.1, +0.2 | +0.08 / 0.45; -0.2, +0.2 | +0.07 / 0.41; -0.2, +0.2 | +0.01 / 0.52; -0.3, +0.2 | -0.02 / 0.46; -0.3, +0.2 | -0.02 / 0.43; -0.4, +0.1 |
| Wall facing north | +0.43 / 0.52; +0.4, +0.5 | +0.39 / 0.46; +0.4, +0.4 | +0.36 / 0.43; +0.3, +0.4 | +0.60 / 0.67; +0.6, +0.6 | +0.50 / 0.55; +0.5, +0.6 | +0.32 / 0.40; +0.3, +0.4 |
| Wall facing east | +0.35 / 0.47; +0.5, +0.4 | +0.36 / 0.43; +0.6, +0.4 | +0.32 / 0.41; +0.5, +0.3 | +0.51 / 0.58; +0.6, +0.6 | +0.46 / 0.52; +0.5, +0.6 | +0.30 / 0.40; +0.5, +0.4 |
| Wall facing south | +0.33 / 0.44; +0.5, +0.3 | +0.29 / 0.39; +0.5, +0.3 | +0.28 / 0.39; +0.4, +0.3 | +0.45 / 0.56; +0.6, +0.4 | +0.40 / 0.48; +0.6, +0.4 | +0.29 / 0.37; +0.3, +0.3 |
| Wall facing west | +0.40 / 0.51; +0.6, +0.3 | +0.35 / 0.46; +0.6, +0.3 | +0.30 / 0.42; +0.5, +0.3 | +0.50 / 0.63; +0.8, +0.4 | +0.43 / 0.53; +0.7, +0.5 | +0.29 / 0.42; +0.4, +0.3 |

The lowest correlation of the hourly values is 0.995. The ground agrees on the mean within 0.1 K. The walls are 0.3 to 0.6 K warmer in EnergyPlus, because it lets a
wall see less of the cold sky (35 % against 50 % in Micro Clima; the rest is at air temperature).

## Hours of sun at the centre of the space
Hours a year in Micro Clima / EnergyPlus (hours in which the two disagree), sun higher than 1°.

| Space | Mannheim | Bologna | San Francisco | Phoenix | Dubai | Ho Chi Minh City |
|---|---|---|---|---|---|---|
| Wall to the north | 4018 / 4010 (8) | 3988 / 3988 (0) | 4093 / 4093 (0) | 3929 / 3927 (2) | 4036 / 4033 (3) | 4058 / 4057 (2) |
| Wall to the east | 2989 / 2989 (3) | 3051 / 3050 (2) | 3131 / 3130 (2) | 3144 / 3144 (4) | 3228 / 3227 (1) | 3218 / 3218 (0) |
| Wall to the south | 2474 / 2473 (21) | 2616 / 2615 (14) | 2788 / 2784 (27) | 2947 / 2942 (24) | 3240 / 3237 (13) | 3819 / 3816 (7) |
| Wall to the west | 2995 / 2992 (7) | 3059 / 3058 (4) | 3129 / 3127 (5) | 3144 / 3144 (4) | 3192 / 3191 (5) | 3238 / 3239 (1) |
| Courtyard H/W 0.5 | 984 / 984 (14) | 1125 / 1124 (7) | 1320 / 1316 (17) | 1454 / 1452 (13) | 1759 / 1756 (11) | 2143 / 2144 (1) |
| Street east-west H/W 0.5 | 2173 / 2164 (29) | 2257 / 2256 (14) | 2530 / 2526 (27) | 2539 / 2532 (26) | 2942 / 2936 (16) | 3564 / 3560 (9) |
| Street north-south H/W 0.5 | 1665 / 1661 (10) | 1763 / 1760 (6) | 1909 / 1906 (7) | 1951 / 1951 (8) | 2086 / 2084 (6) | 2143 / 2144 (1) |
| Courtyard H/W 1 | 99 / 98 (3) | 317 / 317 (5) | 499 / 500 (9) | 455 / 457 (6) | 665 / 665 (1) | 1037 / 1037 (1) |
| Street east-west H/W 1 | 982 / 977 (16) | 1337 / 1338 (18) | 1598 / 1597 (29) | 1795 / 1787 (28) | 1968 / 1962 (14) | 2384 / 2382 (14) |
| Street north-south H/W 1 | 848 / 848 (1) | 965 / 964 (3) | 1073 / 1073 (5) | 1040 / 1037 (3) | 1136 / 1136 (2) | 1368 / 1367 (1) |
| Courtyard H/W 2 | 0 / 0 (0) | 0 / 0 (0) | 15 / 20 (3) | 149 / 148 (8) | 254 / 255 (3) | 406 / 405 (2) |
| Street east-west H/W 2 | 406 / 405 (9) | 460 / 459 (9) | 764 / 772 (32) | 1016 / 1015 (33) | 1309 / 1305 (16) | 1406 / 1405 (21) |
| Street north-south H/W 2 | 388 / 387 (2) | 537 / 531 (3) | 587 / 588 (4) | 469 / 469 (6) | 618 / 618 (0) | 708 / 712 (2) |

At most 33 hours a year differ, all with the sun on the edge of a wall.

## Limits
- The heat balance of a wall in an enclosure is the same in the app as that of a wall in the open: walls do not shade or warm each other. This simplification is not tested here; SOLWEIG
  (`solweig.md`) covers it.
- The convection coefficient is given, not tested, and evaporation is not covered.

## Run
23 December 2026, release 0.25.0, EnergyPlus 25.2.0 (build cf7368216c). `node verify_dump.js && node ep_dump.js && python3 ep_run.py`; about 4 minutes on one core.

## References
<!-- refs: usdoe2025 -->
