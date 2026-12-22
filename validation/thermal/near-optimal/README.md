# The ten best designs in EnergyPlus

**Question.** The search chooses among designs that lie close together. Would EnergyPlus choose the same one (issue #15)?

**Result in short: open for mild climates.** The study shows that the order of the ten best designs is not reliable there, but its method exaggerates the
differences, so it cannot say how much a better reference would change the recommendation.

- **Hot climates** (Phoenix, Ho Chi Minh City): rank correlation 0.78 and 0.82. The app's first choice is third and first in EnergyPlus, with
  practically the same score.
- **San Francisco:** 0.64. The app's choice is fourth, 12 K·h/a and 0.3 kWh/m²a apart from the best. All ten meet every target in both models.
- **Mannheim** (three cases): no agreement in order (−0.22 to −0.47). In the app all 30 designs meet every target; in EnergyPlus 2 do. The others
  exceed the accepted share of 5 % of occupied hours above the German band.
- **Energy** agrees within 0.2 kWh/m²a on average in every case.

`results.md` lists every case.

## Why Mannheim differs
Two things come together.

1. **The best designs sit just under the limit.** The app opens windows and lowers blinds to keep the room inside the band, and the search picks designs that
   just succeed. Their hours above the band are few and small. A few tenths of a kelvin decide whether an hour counts.
2. **EnergyPlus cannot react.** It gets the hourly windows and blinds that the app chose for its own, slightly cooler room. In a real building, or in the
   app, a warmer room would open its windows longer and lower its blinds earlier.

`feedback.js` measures the second point with the app alone (`feedback.md`): the same rooms with 0.6 W/m² more heat, about 0.3 to 0.4 K in summer. With the operation
of the first run the hours above the band rise from 2.3 to 4.8 % (dwelling), from 4.4 to 10.3 % (office) and from 4.0 to 10.3 % (corner). When the control may react, they rise to 3.2,
5.8 and 5.5 %. The imposed operation thus exaggerates the increase about three to four times. In the corner office EnergyPlus counts 20.8 %, more than this effect explains.

## What follows
- The differences between the app's best designs in a mild climate are smaller than the accuracy of the model. They should be read as equivalent, and
  other reasons may decide between them.
- A design that meets the comfort target by a small margin in Germany is a close call.
- To settle the question, EnergyPlus must run with the app's control rules, so that it opens windows and lowers blinds on its own temperatures. This is
  not done yet; issue #15 stays open.

## Method
`dump.js` takes the ten best designs of each case from the full enumeration in `../../search/` (priority Balanced; designs with identical results counted once) and
stores their hourly operation. `../cooling/ep_cool.py` runs them in EnergyPlus 25.2, without and with cooling. `analyse.py` scores them again with EnergyPlus's
overheating and energy by the app's ranking rule. Daylight, lighting, fans, moisture removal and the DIN 4108-2 figure stay the app's.

## How to rerun
After `../room-types/dump.js` and `../../search/`:
```
node dump.js && (cd ../cooling && STUDY=near_optimal MODES=heat,cool python3 ep_cool.py) && python3 analyse.py && node feedback.js
```
**Run.** 22 December 2026, release 0.22.0.
