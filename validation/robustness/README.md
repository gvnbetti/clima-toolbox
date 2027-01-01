# Robust choice

**What is checked.** The robust choice of Room Clima (since release 0.24.0): among the designs near the best, the one with the mildest worst case under no night
ventilation, blinds never lowered, or 30 % more internal heat. The rule is described in `docs/methods/room-clima.md`, its reasons and sources in
`docs/methods/room-clima-decisions.md`. In the scripts the three cases are called slips. Two questions:

1. The app tests at most 60 of the designs its search happened to simulate. Does it miss a more robust one?
2. Does EnergyPlus agree on which designs suffer less?

**Result in short** (`results.md`; in Mannheim dwelling west, office south, corner office south and west; in Bologna dwelling south; in San Francisco office west):

- **Nothing worse chosen.** In Mannheim the app chose the same design as a test of every design near the best, in all six comparisons (three facades, allowance 5 and 10 %). In Bologna and San Francisco it chose
  another one, with a worst case as mild or milder, in all four.
- **In mild climates the choice has little to gain.** In Bologna and San Francisco the best as planned already keeps the 5 % accepted in every case of use: 1.6 and 1.4 % of the occupied hours above the band in the worst
  one. The robust choice brings this to 1.0 and 0.5 %, at a cost in daylight (81 to 76 % and 77 to 67 %). See "What the two climates show" below.
- **EnergyPlus agrees on the order of the worst cases:** rank correlation 0.93 to 1.00 over eight to ten designs per facade, in all five cases, spread from the mildest to the hardest. This
  is far better than for the order of the best designs as planned (`../thermal/near-optimal/`).
- **The robust choice helps in EnergyPlus too.** Dwelling in Mannheim: worst case 4.3 to 5.0 % of the occupied hours above the band instead of 11.4 to 12.9 %, so it keeps the 5 %
  accepted. Corner office: 9.9 to 14.4 % instead of 14.8 to 22.3 %.
- **The offices in Mannheim do not become robust.** They depend on night ventilation, the corner office also on its blinds. In the south office no design within 10 % of the best is
  clearly milder than the best as planned.

## What the two climates show
- **Same or another design.** Worst cases closer than 0.5 % of the occupied hours count as equal; then the design with the least whole-life carbon is taken. In Bologna and San Francisco more than a thousand designs lie near the
  best and many worst cases are equal in this sense. The app tests 60, in order of the least overheating as planned, so the one with the least carbon among equals can be left out. At an allowance of 5 % the
  app's choice has 2 and 13 kg CO₂e/m² more over 50 years than the choice from all designs.
- **Cost without need.** The rule looks for the mildest worst case even where the best as planned passes every case. An alternative would be to keep the best as planned whenever it passes them all. This
  would be a change of method and is not decided.

## What differs from EnergyPlus
- The size of the worst case: EnergyPlus gives up to 2 percentage points more in the dwellings and in San Francisco, and 2 to 15 points less in the offices in Mannheim, least with windows
  and blinds that react every 10 minutes.
- The hardest case is the same for every design in the Mannheim dwelling and south office, for 8 of 10 in the corner office, 9 of 10 in Bologna and 7 of 10 in San Francisco.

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
**Run.** 1 January 2027, release 0.29.0 with the corrected search for the least carbon (`../search/`), wall U-values 0.28, 0.21 and 0.15 W/m²K. The first run, 23 December 2026, release 0.24.0, had the three cases
in Mannheim, with the same result.
