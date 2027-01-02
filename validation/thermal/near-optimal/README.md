# The ten best designs in EnergyPlus

**Question.** The search chooses among designs that lie close together. Would EnergyPlus choose the same one, and does it agree that they meet the
targets (issue #15)? The designs are the best as planned, before the robust choice of release 0.24.0.

**Result in short.** Yes, in most cases, and since release 0.32.0 this no longer depends on how fast windows and blinds react.

- **Meeting the targets.** When EnergyPlus applies the app's rules on its own temperatures, 49 of the 50 designs meet every target, whether windows and blinds react once an hour or every 10 minutes, among them all 48 that do in the app. In the south office in Mannheim
  only eight different designs meet every target in the app. The ninth misses the daylight target (39.7 %, 40 % asked), in both programs, the tenth the comfort limit (5.05 %, 5 % accepted), in the app only.
- **The best design.** The app's best is EnergyPlus's best in 4 of 5 cases. In the Bologna dwelling it comes sixth. There the ten designs are equivalent: the one EnergyPlus prefers needs 0.4 kWh/m²a less and has 7 K·h/a more overheating.
- **The order of all ten** agrees less: mean rank correlation 0.65 to 0.67, from 0.2 to 0.4 in the dwellings to 0.9 and more in the corner office and in San Francisco.
- **Energy** agrees within 0.3 kWh/m²a on average in every case. In Germany it comes from a second cooled run with the gains of DIN V 18599-10, in the app and in EnergyPlus alike.

**What changed.** Until release 0.31.0 only 31 to 34 of the 50 designs met the targets in EnergyPlus when windows and blinds reacted once an hour, and the app's best design was EnergyPlus's best in 1 of 5 cases. We read this as the effect of slow
windows. It was largely the model: the app was 0.2 K too cool, and the search picked designs that just met the limit in a room that was too cool. With the convection inside calculated (change 6) the bias is gone, the search picks other designs, and the
timing matters little. The operation still counts when it cannot react at all: with the app's hourly record imposed, 4 of 10 designs of the corner office meet the targets, with own control all ten.

`results.md` lists every case.

## Four ways to operate the EnergyPlus room
| Operation | What decides |
|---|---|
| The app's windows and blinds | the hourly record of the app. EnergyPlus cannot react when its room is warmer. This was the first version of this study |
| Own control, every hour, from the mean of the hour before | the app's rules on EnergyPlus's own temperatures |
| Own control, every hour, from the end of the hour before | the same; closest to the app's timing |
| Own control, every 10 minutes | the same rules, applied at every step: an automatic window, or an attentive occupant |

With the app's operation imposed, 41 of the 50 designs meet the targets. In the corner office the hours above the band fall from 5.4 % to 2.1 % as soon as EnergyPlus may open its own windows.

## Reading the order
The ten best designs of a case differ by at most 98 K·h/a and 3.0 kWh/m²a in the app, in Bologna by 37 K·h/a and 0.9 kWh/m²a. Where they are that close, their order carries little information and they should be read as equivalent. The robust choice
(`../../robustness/`) decides between such designs by how they do when used differently. Phoenix and Ho Chi Minh City were run with release 0.22.0 only (`history/results_0.22.0.md`); there no design meets the targets without cooling.

## Method
1. `dump.js` takes the ten best designs of each case from the full enumeration in `../../search/` (priority Balanced; designs with identical results counted once).
2. `../cooling/ep_cool.py` runs them in EnergyPlus 25.2 with the app's operation, without and with cooling.
3. `control.js` writes what the rules need: occupancy, sun above the blind threshold, air flow of the opening, cooling limit, dryness of the outdoor air. As a check it applies the rules
   to the app's own temperatures: blinds and air change agree in all 435,600 hours, apart from those in which the app reduces the air flow to keep the room from cooling too far.
4. `ep_control.py` runs the rules inside EnergyPlus through its Python interface. Told to use the app's operation, it gave the same temperatures as step 2 in all 120 runs of the first study.
5. `analyse.py` scores the designs with EnergyPlus's overheating and energy by the app's ranking rule.

## Ranking rule and targets

Designs that meet every target come first. They are ordered by the geometric mean, with equal weights, of three partial scores. All values were fixed before these runs; they come from `../../targets/`.

- **Daylight:** share of floor area and occupied hours with useful daylight. Target 40 % in offices, 60 % in dwellings.
- **Overheating:** 1 without degree-hours above the comfort band, 0.5 at 500 K·h (offices) or 1,200 K·h (dwellings). At most 5 % of the occupied hours may lie above the band.
- **Energy:** delivered energy for heating, cooling, lighting and fans. 1 at or below a target, 0.5 at the limit: 27 kWh/(m²a) for offices in Mannheim, 25 for offices elsewhere, 15 for dwellings.

## Limits
- Daylight, lighting, fans, moisture removal and the DIN 4108-2 figure stay the app's.
- The app reduces the window air flow by trial within the hour; EnergyPlus reduces it every 10 minutes over a band of 0.5 K.
- In the cooled run EnergyPlus shuts a window 10 minutes after cooling starts; the app decides within the hour.
- Five facades in three climates.

## How to rerun
After `../room-types/dump.js` and `../../search/`, with the Python package of EnergyPlus (`pyenergyplus`) importable:
```
node dump.js && (cd ../cooling && STUDY=near_optimal MODES=heat,cool,energy python3 ep_cool.py)
node control.js && for c in hour end step; do CONTROL=$c python3 ep_control.py; done
python3 analyse.py
```
**Run.** 2 January 2027, release 0.32.0 (convection inside). The run of 1 January with release 0.31.0 is in `history/results_0.31.0.md`. The run of the same day with release 0.29.0 is in `history/results_0.30.0.md`: the same 22 designs with the app's operation and 49 every 10 minutes, 29 to 32 instead of 31 to 34 once an hour. The run of 22 December 2026 (release 0.22.0, six facades, the wall U-values of that time) is in `history/`; its results were alike.
