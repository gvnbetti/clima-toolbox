# Robust choice

**What is checked.** The robust choice of Room Clima (since release 0.24.0): among the designs near the best, the best as planned if it passes every case, otherwise the one with the mildest worst case, under no night
ventilation, blinds never lowered, or 30 % more internal heat. The rule is described in `docs/methods/room-clima.md`, its reasons and sources in
`docs/methods/room-clima-decisions.md`. In the scripts the three cases are called slips. Two questions:

1. The app tests at most 60 of the designs its search happened to simulate. Does it miss a more robust one?
2. Does EnergyPlus agree on which designs suffer less?

**Result in short** (`results.md`; in Mannheim dwelling west, office south, corner office south and west; in Bologna dwelling south; in San Francisco office west):

- **Nothing missed.** In all ten comparisons (five facades, allowance 5 and 10 %) the app chose the same design as a test of every design near the best.
- **Where the best as planned holds, it is kept** (rule of 1 January 2027). In Bologna and San Francisco it passes every case of use: at most 2.8 and 1.7 % of the occupied hours above the band, where 5 % are accepted. In EnergyPlus
  it passes too, with at most 2.3 and 1.1 %.
- **EnergyPlus agrees on the order of the worst cases:** rank correlation 0.84 to 1.00 over eight to ten designs per facade, in all five cases, spread from the mildest to the hardest. This
  is far better than for the order of the best designs as planned (`../thermal/near-optimal/`).
- **The robust choice helps in EnergyPlus too.** Dwelling in Mannheim: worst case 4.3 to 5.0 % of the occupied hours above the band instead of 6.9 to 8.0 %, so it keeps the 5 %
  accepted; the app itself counts 6.5 %. Corner office: 5.3 to 7.6 % instead of 7.2 to 10.4 %.
- **The offices in Mannheim do not become robust.** They depend on night ventilation, the corner office also on its blinds. In the south office the mildest design within 10 % of the best
  still has 14.2 % in its worst case, instead of 16.3 %.

## Why the rule changed
Until 1 January 2027 the app looked for the mildest worst case even where the best as planned passed every case. In Bologna and San Francisco this brought the worst case from 1.6 to 1.0 % and from 1.4 to 0.5 %, and cost useful daylight:
81 to 76 % and 77 to 67 %. Nothing needed protection there. Now the other designs near the best are tested only where the best as planned fails a case in a room. In Mannheim the result is the same as before.

## What differs from EnergyPlus
- The size of the worst case: since release 0.32.0 the app is the more cautious of the two in nearly every design. EnergyPlus gives up to 5 percentage points less in the dwellings and 2 to 14 points less in the offices in Mannheim, least with windows
  and blinds that react every 10 minutes. In San Francisco the difference goes both ways, by up to 4 points. Until release 0.31.0 EnergyPlus gave up to 2.6 points more in the dwellings.
- The hardest case is the same for most designs in the Mannheim dwelling, the Mannheim south office, Bologna and San Francisco (6 to 8 of 8 or 9), and for 3 to 4 of 10 in the Mannheim corner office.

## Method
1. `slips.js` reads the full enumeration of `../search/` (every design of a facade), takes every design within the allowance and simulates it with the three cases of use, with the
   app's own code. From these it finds the most robust design, and separately the one the app would find from the designs of its search and its shortlist.
2. The best design as planned, the robust choices and designs spread evenly over the range of worst cases go to EnergyPlus 25.2, which applies the app's control rules
   on its own temperatures (`../thermal/near-optimal/ep_control.py`), as planned and in each case of use.
3. `analyse.py` compares the worst cases.

## Limits
- The cases are extremes or assumptions, not measured behaviour. Only one happens at a time.
- One facade at a time. The choice of glass, insulation and mass for a whole building was only tried in the app, not compared with a full test.
- Three climates. Where no design is comfortable without cooling (Phoenix, Dubai, Ho Chi Minh City) the choice is not made, so there is nothing to test.
- The full enumeration leaves out the 5 % steps of the window size.

## How to rerun
After `../thermal/room-types/dump.js`, and `../search/` for the five cases:
```
NOFANS=bologna_dwelling_S,san_francisco_office_W sh run.sh mannheim_dwelling_W mannheim_office_S mannheim_office_corner bologna_dwelling_S san_francisco_office_W
```
**Run.** 2 January 2027, release 0.32.0 (convection inside). The run of 1 January with release 0.31.0 is in `history/results_0.31.0.md`, with the same conclusions. The run of the same day before this change is in `history/results_0.30.0.md`, with the same conclusions. It used release 0.29.0 with the corrected search for the least carbon (`../search/`), wall U-values 0.28, 0.21 and 0.15 W/m²K. The first run, 23 December 2026, release 0.24.0, had the three cases
in Mannheim, with the same result.
