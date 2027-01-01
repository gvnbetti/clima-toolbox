# Room Clima's search against every design

**What is checked.** Room Clima does not simulate every possible design. It searches: a random start, then every single change of each design on the
trade-off front of daylight, overheating and energy, then a search for the least carbon (`docs/methods/room-clima.md`). This benchmark simulates
all designs and asks whether the search missed a better one (issue #17).

**Result in short** (`results.md`, five facades in three climates, release 0.29.0; Phoenix and Ho Chi Minh City with release 0.22.0 in `history/`):
- **The best design was found in all 35 combinations** of facade and priority setting (seven settings: equal weights, one result first,
  two results first), while the search simulated 8 to 11 % of the designs. In the two hot climates it was found in all 14, from 4 %.
- **Trade-off front:** 358 of 372 designs found. The search does not follow designs far from every target.
- **Least carbon among the designs meeting every target:** found in all five cases, after a correction this study led to (below). In Phoenix and Ho Chi Minh City no design meets every target.

## A correction on 1 January 2027
The last step of the search looks for the least carbon. Until release 0.29.0 it changed one measure of the best design at a time. In the Bologna dwelling, added in this run, it stopped
at 63.7 kg CO₂e/m² over 50 years, where 46.8 are possible; in San Francisco at 118.0, where 115.9 are possible. To get from one to the other, two measures have to change
together. The step now also tries every pair of changes whose embodied carbon still allows a better total. It finds the best in all five cases and simulates 3 to 17 % more designs.

## Base cases
| Case | Room | Allowed choices |
|---|---|---|
| Mannheim, office, south; dwelling, west | cellular | as the page sets them: triple glazing only (cold window rule), no fans under the German annex |
| Mannheim, office, south and west | corner | the same |
| Bologna, dwelling, south; San Francisco, office, west; with release 0.22.0 Phoenix, office, south, and Ho Chi Minh City, office, east | cellular | double and triple glazing; ceiling fans left out of both the search and the enumeration, to halve the run time |

Each design is one combination of window size (5), outdoor shading (5), glazing, g-value (3), wall insulation (3), mass (3), blinds (3), day
airing (3) and night airing (2), without those that miss the daylight minimum of EN 17037, which the search also leaves out.

## Method
1. `capture.py` opens the built app in a browser, starts each run and records what the page sends to its search: weather, comfort band, targets, allowed
   levels and seed. The benchmark therefore tests the search a user gets.
2. `bench.js` runs that search and then simulates every design twice (heated; heated and cooled) with the same engine.
3. `analyse.py` ranks all designs by the app's rule, rewritten from its definition, and looks for the best one among those the search simulated.

## Why Phoenix and Ho Chi Minh City were not repeated
Since release 0.22.0 the wall U-values changed (0.28, 0.21 and 0.15 W/m²K in place of 0.24, 0.15 and 0.10), in Germany the gains behind the energy figure, and the carbon of electricity by country.
The search itself is the same but for the correction above, which needs designs that meet every target; there are none in these two climates. Their run stands for the way the search works, not for the
present values.

## Finer window sizes
With "Refine the window size in 5% steps" the app adds sizes around the best designs, simulates their daylight and follows the front again, varying window size, outdoor shading and blinds only. `fine.js` compares this with every design that the eleven sizes allow, for the south office in
Mannheim: 23,976 designs, of which the app simulated 1,061. The best design was found under all seven priorities. Under five of them it is the one already found with steps of 15 %; under energy, and comfort with energy, a 60 % window replaces 65 % (score 2.845 in place of 2.817, and 2.831 in place of 2.813). Run of
1 January 2027, release 0.30.0. Carbon is not searched in this step and was not compared.

## Limits
- The search is compared with the app's own engine, so this says nothing about the accuracy of the engine: see `../thermal/`.
- One facade at a time. The combination of facades into a building with one glazing, insulation and mass is not tested.
- The refinement of the window size in 5 % steps is tested on one facade only (below).
- Seven facades, two of them with an earlier release. Dubai is set up in `capture.py` but was not run.

## How to rerun
```
node validation/search/fine.js            # finer window sizes; the file it needs is named at its top
python3 validation/search/capture.py
NOFANS=bologna_dwelling_S,san_francisco_office_W node validation/search/bench.js mannheim_office_S mannheim_dwelling_W mannheim_office_corner bologna_dwelling_S san_francisco_office_W
python3 validation/search/analyse.py
```
About two hours on two cores. An interrupted run goes on where it stopped. After a change to the search alone, `ALL=keep` runs only the search and keeps the designs simulated before.

**Later change.** The carbon factors now cover 2030 to 2079 (Germany 0.082 in place of 0.098, Italy 0.070 in place of 0.079) and offices in Germany have the energy scale 12 and 27. The study used the values before. It compares a search with a full enumeration under the same values, so its result does not depend on them.

**Run.** 31 December 2026 and 1 January 2027, release 0.29.0 with the correction above; Phoenix and Ho Chi Minh City 22 December 2026, release 0.22.0. The times in `results.md` were measured while other work ran on the same machine and only show the proportion.
