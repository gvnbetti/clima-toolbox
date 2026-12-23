# Robust choice

**What is checked.** Since release 0.24.0 Room Clima recommends, among the designs within 5 % of the best score, the one that suffers least when the room is used
differently from the plan (`docs/methods/room-clima.md`, Robust choice). Four slips are tested, one at a time: windows opened half as much, no night
ventilation, blinds forgotten every second day, 30 % more internal heat. Two questions:

1. The app tests at most 60 of the designs its search happened to simulate. Does it miss a more robust one?
2. Does EnergyPlus agree on which designs suffer less?

**Result in short** (`results.md`; three facades in Mannheim: dwelling west, office south, corner office south and west):

- **Nothing missed.** In all six comparisons (three facades, allowance 5 and 10 %) the app chose the same design as a test of every design near the best.
- **EnergyPlus agrees on the order of the worst cases:** rank correlation 0.83 to 0.98 over nine or ten designs per facade, spread from the mildest to the hardest. This
  is far better than for the order of the best designs as planned (`../thermal/near-optimal/`).
- **The robust choice helps in EnergyPlus too.** Dwelling: worst case 6.3 to 6.6 % of the occupied hours above the band instead of 11.3 to 11.6 %. Corner office: 7.3 to
  12.3 % instead of 11.3 to 17.8 %.
- **It does not make every room robust.** None of these three rooms keeps the 5 % in every slip. In the south office no design within 5 % of the best is milder than
  the best as planned.

## What differs from EnergyPlus
- The size of the worst case: EnergyPlus gives 1 to 2 percentage points more in the dwelling, and 1 to 11 points less in the offices, least with windows
  and blinds that react every 10 minutes.
- In the south office the app names missing night ventilation as the hardest slip and EnergyPlus names windows opened half as much. For the best design as planned both slips miss the target
  clearly in both models (app 15.4 and 13.0 %, EnergyPlus 13.2 and 14.6 % with hourly reaction). In the dwelling and the corner office the
  hardest slip is the same for every design.

## Method
1. `slips.js` reads the full enumeration of `../search/` (every design of a facade), takes every design within the allowance and simulates it with the four slips, with the
   app's own code. From these it finds the most robust design, and separately the one the app would find from the designs of its search and its shortlist.
2. The best design as planned, the robust choices and designs spread evenly over the range of worst cases go to EnergyPlus 25.2, which applies the app's control rules
   on its own temperatures (`../thermal/near-optimal/ep_control.py`), as planned and with each slip.
3. `analyse.py` compares the worst cases.

## Limits
- The sizes of the slips are assumptions, not measured behaviour. Only one slip happens at a time.
- One facade at a time. The choice of glass, insulation and mass for a whole building was only tried in the app, not compared with a full test.
- Mannheim only. In climates that need cooling the choice is not made.
- The full enumeration leaves out the 5 % steps of the window size.

## How to rerun
After `../thermal/room-types/dump.js`, and `../search/` for the three cases:
```
sh run.sh mannheim_dwelling_W mannheim_office_S mannheim_office_corner
```
**Run.** 23 December 2026, release 0.24.0, wall U-values 0.28, 0.21 and 0.15 W/m²K.
