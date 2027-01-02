# Choices inside the six changes

**Question.** Room Clima's hourly model changes EN ISO 52016-1 in six places (`../README.md`). Three of these changes contain a choice, and two were chosen with all 14 climates in view.
Would another choice follow EnergyPlus better, and what do the other four changes bring alone?

**Result in short** (`results.md`, 1,008 rooms in 14 climates):
- **Convection inside: two correlations come close, the fixed values of the standard do not.** With changes 1 to 5 in place, three ways were compared in the rooms of the six calibration climates only: the fixed values of EN ISO 52016-1,
  the correlation EnergyPlus uses by default (Walton, 1983) and that of Alamdari and Hammond (1983). The hourly RMSE is 0.46, 0.34 and 0.33 K. Alamdari and Hammond was the best and was adopted as change 6 (issue #131). The eight held-out
  climates were run afterwards: 0.50, 0.40 and 0.39 K, in the same order.
- **The margin between the two is small in the rooms and large in the test box.** In the Standard 140 box in Denver, 42 of 44 results lie within range with Alamdari and Hammond and 30 with Walton. Both counts were known before the choice was made, so Standard 140 is not
  an independent test of this choice. The rule of choice, the hourly RMSE in the calibration climates, gives the same answer without it.
- **One angle curve for every glazing is enough.** Room Clima uses the curve of clear double glazing from the ASHRAE Handbook (ASHRAE, 2017). With EnergyPlus's own curve of each glazing the hourly RMSE
  is 0.35 and 0.41 K, with the one curve 0.33 and 0.39 K. The same best designs are found.
- **The two sources agree on that glass.** For the clear double glazing of Standard 140, EnergyPlus gives the Handbook's curve within 0.007 at every angle. For the glazings of the rooms it differs by
  up to 0.04, most for a g-value of 0.30.
- **Wind at the facade fits slightly better than wind at the weather station, and the app uses it since release 0.31.0** (issue #127). The cool bias falls from −0.08 to −0.01 K and from −0.12 to −0.05 K, the RMSE by 0.01 K. The same
  best design is found in 71 of 72 and 96 of 96 groups either way.
- **Wind and coefficients belong together.** The DOE-2 correlation rests on measurements at low buildings (Yazdanian & Klems, 1994) whose factors, 2.38 and 2.86, are for the wind of the weather station. Booten et al. (2012) derived 3.26
  and 3.55 for the wind at the surface; EnergyPlus uses them since version 7.2. A first version of this study (release 0.30.0, `history/results_0.30.0.md`) combined the wind at the facade with the factors for the station. It lost too little
  heat through the facade, and the bias looked smaller still (−0.13 and −0.16 K) because two errors cancelled. It also made the test box worse, which the consistent pair improves.
- **Changes 3 to 6 alone** were chosen in the calibration climates only. They cut the RMSE from 0.70 to 0.46 K there and from 0.77 to 0.52 K in the eight other climates. So they transfer: the gain is the same.

## Method
1. `glazing.py` runs a box with one window in EnergyPlus 25.2 (U.S. Department of Energy, 2025), with beam radiation only, and reads the heat gain of each glazing by angle of incidence: the six glazings of the
   rooms (simple glazing model) and the clear double glazing of the test box (layer by layer). It writes `glazing.json`.
2. `variants.js` defines the variants. `../room-types/replay.js` runs them on the rooms with the hourly operation that EnergyPlus received.
3. `analyse.py` compares them with EnergyPlus and writes `results.md` and `summary.json`.

The EnergyPlus runs of the rooms were repeated for this study. The rows "as written" and "as Room Clima runs them" are the same as in `../room-types/summary.json`.

## Limits
- The heat gain by angle counts the share of the absorbed sun that goes inwards as constant.
- The wind is reduced with the terrain "suburbs", the one of the EnergyPlus models. A building in open country or in a city centre has another wind.
- The variants were compared in all 14 climates. The convection inside was chosen in the six calibration climates before the others were run. The wind at the facade was chosen after a comparison in all 14, so no climate here is held out for it. The reason for it is physical: the wind at a wall is weaker than at a 10 m mast in open country.

## How to rerun
After `dump.js` and `ep_run.py` of `../room-types/`, for both sets:
```
python3 glazing.py
cd ../room-types && for s in calibration holdout; do SET=$s node replay.js; SET=$s CHOICES=1 node replay.js; SET=$s CHOICES=1 CURVE=energyplus node replay.js; done
cd ../choices && python3 analyse.py
```
The comparison that led to change 6 is `SET=calibration CHOICES=hci node replay.js`, before the held-out climates are run.

**Run.** 2 January 2027, release 0.32.0 (convection inside). Earlier results: `history/`.

## References
<!-- refs: alamdari1983 walton1983 booten2012 yazdanian1994 ashraeF2017 usdoe2025 -->

Alamdari, F., & Hammond, G. P. (1983). Improved data correlations for buoyancy-driven convection in rooms. *Building Services Engineering Research and Technology, 4*(3), 106–112. https://doi.org/10.1177/014362448300400304

ASHRAE. (2017). *ASHRAE handbook: Fundamentals* (SI ed.), chapter 15, Fenestration. American Society of Heating, Refrigerating and Air-Conditioning Engineers. https://handbook.ashrae.org/handbooks/F17/SI/f17_ch15/f17_ch15_si.aspx

Booten, C., Kruis, N., & Christensen, C. (2012). *Identifying and resolving issues in EnergyPlus and DOE-2 window heat transfer calculations* (NREL/TP-5500-55787). National Renewable Energy Laboratory.

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation

Walton, G. N. (1983). *Thermal analysis research program reference manual* (NBSIR 83-2655). National Bureau of Standards.

Yazdanian, M., & Klems, J. H. (1994). Measurement of the exterior convective film coefficient for windows in low-rise buildings. *ASHRAE Transactions, 100*(1), 1087.
