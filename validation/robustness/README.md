# Robust choice

**What is checked.** Since release 0.24.0 Room Clima recommends, among the designs within 5 % of the best score, the one that suffers least when the room is used
differently from the plan (`docs/methods/room-clima.md`, Robust choice). Three slips are tested, one at a time: no night ventilation, blinds never lowered,
30 % more internal heat. Two questions:

1. The app tests at most 60 of the designs its search happened to simulate. Does it miss a more robust one?
2. Does EnergyPlus agree on which designs suffer less?

**Result in short** (`results.md`; three facades in Mannheim: dwelling west, office south, corner office south and west):

- **Nothing missed.** In all six comparisons (three facades, allowance 5 and 10 %) the app chose the same design as a test of every design near the best.
- **EnergyPlus agrees on the order of the worst cases:** rank correlation 0.93 to 1.00 over eight to ten designs per facade, spread from the mildest to the hardest. This
  is far better than for the order of the best designs as planned (`../thermal/near-optimal/`).
- **The robust choice helps in EnergyPlus too.** Dwelling: worst case 4.3 to 5.0 % of the occupied hours above the band instead of 11.4 to 12.9 %, so it keeps the 5 %
  accepted. Corner office: 9.9 to 14.4 % instead of 14.8 to 22.3 %.
- **The offices do not become robust.** They depend on night ventilation, the corner office also on its blinds. In the south office no design within 10 % of the best is
  clearly milder than the best as planned.

## What differs from EnergyPlus
- The size of the worst case: EnergyPlus gives 1 to 2 percentage points more in the dwelling, and 2 to 15 points less in the offices, least with windows
  and blinds that react every 10 minutes.
- The hardest slip is the same for every design in the dwelling and the south office, and for 8 of 10 in the corner office.

## Basis of the slips
- *Scenarios instead of probabilities:* Kotireddy, R., Hoes, P., & Hensen, J. L. M. (2018). A methodology for performance robustness assessment of low-energy buildings using
  scenario analysis. *Applied Energy, 212*, 428-442. doi 10.1016/j.apenergy.2017.12.066. Rules for the choice are compared in Kotireddy, R., Loonen, R., Hoes, P., & Hensen, J. L. M.
  (2019). *Energy and Buildings, 202*, 109362. These papers were consulted by their abstracts.
- *Blinds never lowered:* field study of 7,080 window groups in six US offices, about 94 % of the blinds not moved on an average day, half never moved during the study (IECON 2018,
  789-794, doi 10.1109/IECON.2018.8591835; abstract). The study does not say that the blinds that stayed put were up.
- *30 % more internal heat:* an assumption.

## Method
1. `slips.js` reads the full enumeration of `../search/` (every design of a facade), takes every design within the allowance and simulates it with the three slips, with the
   app's own code. From these it finds the most robust design, and separately the one the app would find from the designs of its search and its shortlist.
2. The best design as planned, the robust choices and designs spread evenly over the range of worst cases go to EnergyPlus 25.2, which applies the app's control rules
   on its own temperatures (`../thermal/near-optimal/ep_control.py`), as planned and with each slip.
3. `analyse.py` compares the worst cases.

## Limits
- The slips are extremes or assumptions, not measured behaviour. Only one slip happens at a time.
- One facade at a time. The choice of glass, insulation and mass for a whole building was only tried in the app, not compared with a full test.
- Mannheim only. In climates that need cooling the choice is not made.
- The full enumeration leaves out the 5 % steps of the window size.

## How to rerun
After `../thermal/room-types/dump.js`, and `../search/` for the three cases:
```
sh run.sh mannheim_dwelling_W mannheim_office_S mannheim_office_corner
```
**Run.** 23 December 2026, release 0.24.0, wall U-values 0.28, 0.21 and 0.15 W/m²K.
