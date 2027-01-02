# Room Clima's search against every design

**What is checked.** Room Clima does not simulate every possible design. It searches: a random start, then every single change of each design on the
trade-off front of daylight, overheating and energy, then a search for the least carbon (`docs/methods/room-clima.md`). This benchmark simulates
all designs and asks whether the search missed a better one (issue #17).

**Result in short** (`results.md`, seven facades in five climates, release 0.32.0):
- **The best design was found in all 49 combinations** of facade and priority setting (seven settings: equal weights, one result first,
  two results first), while the search simulated 7 to 10 % of the designs, in the two hot climates 4 %.
- **Trade-off front:** 422 of 463 designs found, in the south office in Mannheim 56 of 75. The search does not follow designs far from every target.
- **Least carbon among the designs meeting every target:** found in all five cases where a design meets them. With release 0.31.0 the search ended 10.6 kg CO₂e/m² above it in the Bologna dwelling (issue #130). Nothing was changed in the search since, so this last step is less certain than the rest. In Phoenix and Ho Chi Minh City no design meets every target.
- **Fewer designs meet every target than before.** The rooms are no longer calculated too cool (release 0.32.0). In the south office in Mannheim 8 of 9,396 designs are left, before 84; in the dwelling 150, before 536; in the corner office 222, before 671.

## A correction on 1 January 2027
The last step of the search looks for the least carbon. Until release 0.29.0 it changed one measure of the best design at a time. In the Bologna dwelling, added in this run, it stopped
at 63.7 kg CO₂e/m² over 50 years, where 46.8 are possible; in San Francisco at 118.0, where 115.9 are possible. To get from one to the other, two measures have to change
together. The step now also tries every pair of changes whose embodied carbon still allows a better total. With the engine of that release it found the best in all five cases and simulated 3 to 17 % more designs.

## Base cases
| Case | Room | Allowed choices |
|---|---|---|
| Mannheim, office, south; dwelling, west | cellular | as the page sets them: triple glazing only (cold window rule), no fans under the German annex |
| Mannheim, office, south and west | corner | the same |
| Bologna, dwelling, south; San Francisco, office, west; Phoenix, office, south; Ho Chi Minh City, office, east | cellular | double and triple glazing; ceiling fans left out of both the search and the enumeration, to halve the run time |

Each design is one combination of window size (5), outdoor shading (5), glazing, g-value (3), wall insulation (3), mass (3), blinds (3), day
airing (3) and night airing (2), without those that miss the daylight minimum of EN 17037, which the search also leaves out.

## Method
1. `capture.py` opens the built app in a browser, starts each run and records what the page sends to its search: weather, comfort band, targets, allowed
   levels and seed. The benchmark therefore tests the search a user gets.
2. `bench.js` runs that search and then simulates every design twice (heated; heated and cooled) with the same engine.
3. `analyse.py` ranks all designs by the app's rule, rewritten from its definition, and looks for the best one among those the search simulated.

## Finer window sizes
With "Refine the window size in 5% steps" the app adds sizes around the best designs, simulates their daylight and follows the front again, varying window size, outdoor shading and blinds only. `fine.js` compares this with every design that the eleven sizes allow, for the south office in
Mannheim: 23,976 designs, of which the app simulated 1,061. The best design was found under all seven priorities. Under five of them it is the one already found with steps of 15 %; under energy, and comfort with energy, a 60 % window replaces 65 % (score 2.845 in place of 2.817, and 2.831 in place of 2.813). Run of
1 January 2027, release 0.30.0. Carbon is not searched in this step and was not compared.

## Limits
- The search is compared with the app's own engine, so this says nothing about the accuracy of the engine: see `../thermal/`.
- One facade at a time. The combination of facades into a building with one glazing, insulation and mass is not tested.
- The refinement of the window size in 5 % steps is tested on one facade only (below).
- Seven facades. Dubai is set up in `capture.py` but was not run.

## How to rerun
```
node validation/search/fine.js            # finer window sizes; the file it needs is named at its top
python3 validation/search/capture.py
export NOFANS=bologna_dwelling_S,san_francisco_office_W,phoenix_office_S,ho_chi_minh_office_E
node validation/search/bench.js mannheim_office_S mannheim_dwelling_W mannheim_office_corner bologna_dwelling_S san_francisco_office_W phoenix_office_S ho_chi_minh_office_E
python3 validation/search/analyse.py
```
About 30 minutes on two cores. An interrupted run goes on where it stopped. After a change to the search alone, `ALL=keep` runs only the search and keeps the designs simulated before.

**Run.** 2 January 2027, release 0.32.0, all seven facades. The run of 1 January is in `history/results_0.31.0.md`. `capture.py` was adapted to release 0.30.0, in which the search runs on the page. Finer window sizes: release 0.30.0. The run before the change to the wind at the facade is in `history/results_0.30.0.md`.
