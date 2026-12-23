# Room Clima's search against every design

**What is checked.** Room Clima does not simulate every possible design. It searches: a random start, then every single change of each design on the
trade-off front of daylight, overheating and energy, then a search for the least carbon (`docs/methods/room-clima.md`). This benchmark simulates
all designs and asks whether the search missed a better one (issue #17).

**Result in short** (`results.md`, six facades in four climates):
- **The best design was found in all 42 combinations** of facade and priority setting (seven settings: equal weights, one result first,
  two results first), while the search simulated 4 to 12 % of the designs.
- **Trade-off front:** 330 of 345 designs found. The search does not follow designs far from every target.
- **Least carbon among the designs meeting every target:** found in 3 of 4 cases. In San Francisco the design found has 2.0 kg CO₂e/m² more over
  50 years than the best. In Phoenix and Ho Chi Minh City no design meets every target.

## Base cases
| Case | Room | Allowed choices |
|---|---|---|
| Mannheim, office, south; dwelling, west | cellular | as the page sets them: triple glazing only (cold window rule), no fans under the German annex |
| Mannheim, office, south and west | corner | the same |
| San Francisco, office, west; Phoenix, office, south; Ho Chi Minh City, office, east | cellular | double and triple glazing; ceiling fans left out of both the search and the enumeration, to halve the run time |

Each design is one combination of window size (5), outdoor shading (5), glazing, g-value (3), wall insulation (3), mass (3), blinds (3), day
airing (3) and night airing (2), without those that miss the daylight minimum of EN 17037, which the search also leaves out.

## Method
1. `capture.py` opens the built app in a browser, starts each run and records what the page sends to its search: weather, comfort band, targets, allowed
   levels and seed. The benchmark therefore tests the search a user gets.
2. `bench.js` runs that search and then simulates every design twice (heated; heated and cooled) with the same engine.
3. `analyse.py` ranks all designs by the app's rule, rewritten from its definition, and looks for the best one among those the search simulated.

## Wall U-values of release 0.23.0
The six cases use the wall U-values offered until release 0.22.0 (0.24, 0.15 and 0.10 W/m²K). With those of release 0.23.0 (0.28, 0.21 and 0.15) the
three Mannheim cases were repeated: the search found the best design in all 21 combinations and 177 of the 184 designs on the trade-off front. It found the
least-carbon design in two cases; in the corner office the one found has 5.0 kg CO₂e/m² more over 50 years. The three cases abroad were not repeated.

## Limits
- The search is compared with the app's own engine, so this says nothing about the accuracy of the engine: see `../thermal/`.
- One facade at a time. The combination of facades into a building with one glazing, insulation and mass is not tested.
- The refinement of the window size in 5 % steps is not tested.
- Six facades. Bologna and Dubai are set up in `capture.py` but were not run.

## How to rerun
```
python3 validation/search/capture.py
NOFANS=san_francisco_office_W,ho_chi_minh_office_E,phoenix_office_S node validation/search/bench.js mannheim_office_S mannheim_dwelling_W mannheim_office_corner san_francisco_office_W phoenix_office_S ho_chi_minh_office_E
python3 validation/search/analyse.py
```
About two hours on two cores.

**Run.** 22 December 2026, release 0.22.0; the repeated cases 22 and 23 December 2026, release 0.23.0. The times in `results.md` were measured while other work ran on the same machine and only show the proportion.
