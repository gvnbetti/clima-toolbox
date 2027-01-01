# The ten best designs in EnergyPlus

**Question.** The search chooses among designs that lie close together. Would EnergyPlus choose the same one, and does it agree that they meet the
targets (issue #15)? The designs are the best as planned, before the robust choice of release 0.24.0.

**Result in short.** It depends on how fast windows and blinds react to the room.

- **Reacting every 10 minutes:** EnergyPlus agrees. 49 of the 50 designs that meet every target in the app also do so in EnergyPlus. The app's best design is
  EnergyPlus's best in 4 of 5 cases and fourth in the other. Mean rank correlation 0.84.
- **Reacting once an hour, as the app calculates:** in the Mannheim offices most designs miss the comfort target. In the south office 5.1 to 5.9 % of the occupied hours lie above
  the German band, in the corner office 6.8 to 7.3 %, where 5 % is accepted and the app counts 4.2 and 3.8 %. The dwellings in Mannheim (17 of 20 runs) and Bologna and the office in San Francisco meet it.
- **Energy** agrees within 0.3 kWh/m²a on average in every case. In Germany it comes from a second cooled run with the gains of DIN V 18599-10, in the app and in EnergyPlus alike.

So "meets every target" is a close call for offices in Mannheim: it holds when windows and blinds follow the room closely, and not when they lag by an hour.

`results.md` lists every case.

## Four ways to operate the EnergyPlus room
| Operation | What decides |
|---|---|
| The app's windows and blinds | the hourly record of the app. EnergyPlus cannot react when its room is warmer. This was the first version of this study |
| Own control, every hour, from the mean of the hour before | the app's rules on EnergyPlus's own temperatures |
| Own control, every hour, from the end of the hour before | the same; closest to the app's timing |
| Own control, every 10 minutes | the same rules, applied at every step: an automatic window, or an attentive occupant |

With the app's operation imposed, only 22 of the 50 designs met the targets. That was mostly a fault of the test: in the corner office the hours above the band fall from 17.4 %
to 6.8 % as soon as EnergyPlus may open its own windows.

## Reading the order
In Mannheim the ten best designs differ by at most 122 K·h/a and 3.8 kWh/m²a in the app, and their order changes with the operation. They should be read as equivalent; the robust choice (`../../robustness/`) decides
between such designs by how they do when used differently.
In Bologna and San Francisco the order does not depend on it (0.92 and 0.67 to 0.68). Nor did it in Phoenix and Ho Chi Minh City (0.78 to 0.89), which were run with release 0.22.0
(`history/results_0.22.0.md`); there no design meets the targets without cooling.

## Method
1. `dump.js` takes the ten best designs of each case from the full enumeration in `../../search/` (priority Balanced; designs with identical results counted once).
2. `../cooling/ep_cool.py` runs them in EnergyPlus 25.2 with the app's operation, without and with cooling.
3. `control.js` writes what the rules need: occupancy, sun above the blind threshold, air flow of the opening, cooling limit, dryness of the outdoor air. As a check it applies the rules
   to the app's own temperatures: blinds and air change agree in all 435,600 hours, apart from those in which the app reduces the air flow to keep the room from cooling too far.
4. `ep_control.py` runs the rules inside EnergyPlus through its Python interface. Told to use the app's operation, it gave the same temperatures as step 2 in all 120 runs of the first study.
5. `analyse.py` scores the designs with EnergyPlus's overheating and energy by the app's ranking rule.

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
**Run.** 1 January 2027, release 0.31.0 (wind at the facade). The run of the same day with release 0.29.0 is in `history/results_0.30.0.md`: the same 22 designs with the app's operation and 49 every 10 minutes, 29 to 32 instead of 31 to 34 once an hour. The run of 22 December 2026 (release 0.22.0, six facades, the wall U-values of that time) is in `history/`; its results were alike.
