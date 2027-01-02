# Room Clima: how the recommendation was developed

This page records why Room Clima recommends what it does: the question asked, the test made, the result and the decision, in order. It covers
22 and 23 December 2026, releases 0.22.0 to 0.24.0. How the recommendation works today is described in one place only, the
[Room Clima method](room-clima.md); the full results are in the reports linked here.

## In short
Room Clima first recommended the design with the highest score. The tests showed that the search finds that design reliably, but that the best designs lie close together
and pass or fail the comfort target depending on how windows and blinds are used. A design that is best only under perfect use is not a good recommendation.
Since release 0.24.0 the app recommends the design near the best one that suffers least when the room is used differently from the plan.

## The steps
| Step | Question | Result | Decision |
|---|---|---|---|
| 1 | Why are the rooms cooler than in EnergyPlus? | Windows lost too much heat to the sky: reveal, overhang and fins hide part of it, and the app ignored that. [Report](../../validation/thermal/) | Corrected in 0.22.0. The cool bias falls from 0.45 to 0.30 K |
| 2 | Is the cooling result right? | Need 3 % low, same capacity class in 95 % of rooms. [Report](../../validation/thermal/cooling/) | No change |
| 3 | Does the search miss better designs? | It found the best design in 42 of 42 tests against every possible design. [Report](../../validation/search/) | No change to the search |
| 4 | Does EnergyPlus agree on the ten best designs? | At first hardly in Mannheim: only 2 of 30 designs passed every target. But EnergyPlus had to repeat the app's windows and blinds hour by hour and could not react | Test again, with EnergyPlus applying the app's rules itself |
| 5 | And if EnergyPlus may react? | 39 of 40 designs pass when windows and blinds react every 10 minutes, 21 to 23 when they react once an hour. [Report](../../validation/thermal/near-optimal/) | The search is sound. "Meets every target" depends on use |
| 6 | Mark such results as a close call? | A label would warn, but still recommend a room that needs automatic windows, blinds and sensors | Not done. Recommend a robust design instead |
| 7 | Do robust designs exist, and what do they cost? | Yes for the dwelling, partly for the corner office, not for the south office. Most of them lie within 5 % of the best score | Robust choice with an allowance of 5 %, which the user can change |
| 8 | Which cases of different use to test? | See below | No night ventilation, blinds never lowered, 30 % more internal heat |
| 9 | Does the app find the most robust design, and does EnergyPlus agree? | Same design as a full test in 6 of 6 comparisons; the worst cases rank almost alike in EnergyPlus. [Report](../../validation/robustness/) | Released in 0.24.0 |

**Repeated for release 0.29.0 (1 January 2027)**, with the wall values of today, in Germany the gains of DIN V 18599-10, and two more cases: a dwelling in Bologna and an office in San Francisco. The cooling class agrees in 94 % of rooms, the search finds
the best design in 35 of 35 tests, and 49 of 50 near-best designs pass in EnergyPlus when windows and blinds react every 10 minutes (29 to 32 once an hour). In Bologna and San Francisco the best as planned already passes every case of use.
Until then the robust choice replaced it there, for a slightly milder worst case at a cost in daylight: from 77 to 67 % in San Francisco. **Since 1 January 2027 the best as planned is kept when it passes every case.**

**Repeated for release 0.32.0 (2 January 2027)**, with the convection inside the room calculated. EnergyPlus now confirms 49 of 50 near-best designs also when windows and blinds react once an hour. Steps 4 to 6 above had found a dependence on the reaction time in
Mannheim. It came largely from the model, which ran too cool and let designs pass that just met the limit. The robust choice keeps its reason: in Mannheim the best designs as planned fail as soon as the night ventilation or the blinds are not used.

## Which cases to test
The first version tested four cases. They were revised after a look at published studies.

| Case | Outcome | Reason |
|---|---|---|
| No night ventilation | kept | Windows may stay shut at night for security, noise or air pollution |
| Blinds forgotten every second day | replaced by blinds never lowered | Too mild. In a field study of 7,080 window groups in six US offices about 94 % of the blinds were not moved on an average day, and half never (IECON 2018, doi 10.1109/IECON.2018.8591835) |
| 30 % more internal heat | kept | Occupancy and equipment vary; the size is an assumption |
| Windows opened half as much | dropped | No measured basis for "half". Leaving it out also saves runs |
| Windows and blinds reacting an hour late | dropped | Never the hardest case in the first test |
| A hotter climate | not a case of use | Tested separately as the climate scenario |

Without night ventilation or without blinds a design equals another design of the search. Its result can be reused, which keeps the check short: 10 of 205 seconds in a run
for a dwelling with two facades.

## Which rule to choose by
| Rule | Outcome | Reason |
|---|---|---|
| Mildest worst case | chosen | Answers "how bad can it get?" and is easy to explain |
| Minimax regret: smallest shortfall against the best design of each case | not chosen | Less cautious; suits clients who accept some variation |
| Probabilities of behaviour | not chosen | Not known at the design stage, slower, and harder to explain |

The method of testing scenarios where probabilities are unknown follows Kotireddy, Hoes and Hensen (2018); the rules are compared in Kotireddy et al. (2019). Both were consulted by their
abstracts.

Two rules were added after the first runs in the app:

- **Worst cases about as mild count as equal, and then the design with less carbon is taken.** Before, the app chose a design with 47 kg CO₂e/m² more for practically the same worst case.
- **Under Lowest overall carbon the allowance applies to the carbon.** Applied to the score it would have allowed about 250 kg CO₂e/m² more.

## Wall insulation
The wall U-values were changed in the same days (release 0.23.0), from 0.24, 0.15 and 0.10 to 0.28, 0.21 and 0.15 W/m²K. The rule: from the German legal level for new
buildings to the Passive House limit, with one step between. Values and sources are on the [method page](room-clima.md).

## Wind at the facade
Until release 0.30.0 the heat loss of the outer surfaces was calculated with the wind of the weather station, which is measured at 10 m in open country. EnergyPlus reduces it to the terrain and the height of each surface. On 1 January 2027
both were compared in 1,008 rooms and 14 climates ([report](../../validation/thermal/choices/)). With the reduced wind, and the coefficients of the correlation that belong to it, the app runs 0.20 to 0.22 K cooler than EnergyPlus instead of 0.28 to 0.29 K. The ranking of designs is the same, and the ASHRAE Standard 140 test box comes
closer to its reference as well (cooling 11 % instead of 13 % too high).

Decision: the wind of a suburb at half the height of the room, since release 0.31.0. The reason is physical: a wall near the ground does not see the wind of an airfield. Terrain and storey are assumptions, since neither is known at concept stage.

## Convection inside the room
EN ISO 52016-1 gives every inner surface a fixed convection value: 2.5 W/m²K on walls, 5.0 with heat flowing upwards, 0.7 downwards. With these values the peak heating load of the ASHRAE Standard 140 test box came out too high in almost every case, and
the rooms stayed 0.2 K too cool ([issue #131](https://github.com/gvnbetti/clima-toolbox/issues/131)). On 2 January 2027 two correlations that follow the temperature difference between surface and air were compared with the fixed values, in the rooms of the
six calibration climates only ([report](../../validation/thermal/choices/)): the one EnergyPlus uses by default, and that of Alamdari and Hammond (1983).

Decision: Alamdari and Hammond, since release 0.32.0. It was closest to EnergyPlus in the six climates (RMSE 0.33 K, against 0.34 K and 0.46 K), and the eight other climates confirmed it. In the test box 42 of 44 results lie within range, before 32. A run takes about a quarter longer.

## Open points
- The size of 30 % more internal heat is an assumption.
- Offices in Mannheim do not become robust with the measures tested. Night air across storeys and ceiling fans were not part of these tests.
- The 19 values marked as assumptions in the parameter register were read and confirmed on 1 January 2027. They stay assumptions; those for windows, walls and mass wait for project LCA data.
- The robust choice was tested for single facades. The choice of glass, insulation and mass for a whole building was not compared with a full test.
- All comparisons are between models. No measured building was used.

## References
<!-- refs: alamdari1983 kotireddy2018 kotireddy2019 -->

Alamdari, F., & Hammond, G. P. (1983). Improved data correlations for buoyancy-driven convection in rooms. *Building Services Engineering Research and Technology, 4*(3), 106–112. https://doi.org/10.1177/014362448300400304

Kotireddy, R., Hoes, P., & Hensen, J. L. M. (2018). A methodology for performance robustness assessment of low-energy buildings using scenario analysis. *Applied Energy, 212*, 428–442. https://doi.org/10.1016/j.apenergy.2017.12.066

Kotireddy, R., Loonen, R., Hoes, P., & Hensen, J. L. M. (2019). Building performance robustness assessment: Comparative study and demonstration using scenario analysis. *Energy and Buildings, 202*, 109362.
