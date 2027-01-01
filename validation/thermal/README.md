# Thermal model

**What is checked.** The hourly room model of Room Clima: EN ISO 52016-1 (ISO, 2017; hourly method) with five changes,
written in JavaScript (`room/src/core.js`, `Iso52016`). The reference is EnergyPlus 25.2 (Crawley et al., 2001; U.S.
Department of Energy, 2025). EnergyPlus itself is first checked against ASHRAE Standard 140 (ASHRAE, 2020a).

**Result in short.**
- EnergyPlus 25.2 falls within 43 of 44 Standard 140 ranges, so it can serve as the reference.
- In Room Clima's own rooms, the app follows EnergyPlus within 0.48 K hourly (RMSE) in the six climates where its
  settings were chosen, and within 0.53 K in eight further climates. These played no part in the choice of changes 3 to 5. It runs about 0.3 K cooler,
  so it counts 6 to 8 % fewer degree-hours above 26 °C over all rooms. In mild climates, where the totals are small, the shortfall is
  larger: Mannheim −14 %, Yellowknife −21 %, Vancouver −24 %, San Francisco −32 %.
- It ranks the designs of each group as EnergyPlus does: rank correlation 0.984 and 0.991; the same least-overheating
  design in 67 of 72 and 95 of 96 groups. Where it picks another design, that design overheats by at most 41 K·h more in EnergyPlus,
  3 % of the spread between the six designs.
- Together the five changes cut the hourly RMSE in these rooms from 0.71 to 0.48 K (calibration) and from 0.78 to
  0.53 K (held out). Changes 3 and 4 help on their own; changes 1 and 2 help only in combination.
- **Change 5 is new (22 December 2026).** It removes a third of the cool bias: −0.43 to −0.28 K, and −0.44 to −0.29 K in the
  held-out climates. See "Why the rooms ran cool" below.
- Cooling need and design load in the same rooms agree with EnergyPlus within 3 % and 4 W/m²; 94 % of the rooms fall in the same
  capacity class (Study 3, `cooling/`).
- In the Standard 140 box, which Room Clima does not use, the same changes cut the heating error and raise the
  cooling and overheating error: cooling is 13 % above the reference programs, overheating 14 % above EnergyPlus over
  14 climates.

The five changes to EN ISO 52016-1, used by Room Clima (`Sweep.simulate`, `ENGINE`):
1. Exterior convection from wind (DOE-2 correlation, as in EnergyPlus, which reduces the wind to the height of the facade; U.S. Department of Energy, 2024), with the weather
   station's wind speed; the window core resistance is taken from the rated U-value with EN 673 surface films (CEN, 2011).
2. Glazing transmission by angle of incidence instead of a constant factor of 0.9: the curve of clear double glazing (two panes of
   3 mm, glazing 5a) from the ASHRAE Handbook (ASHRAE, 2017), for every glazing.
3. Transmitted sun is spread over the opaque inner surfaces only, not over the glass (`solOnWindows: false`).
4. Long-wave exchange with the sky over the square root of each surface's sky view factor, after Walton (1983) as in
   EnergyPlus (`skySplit: true`); the standard counts the whole sky view as cold sky.
5. The sky view of a window is reduced by what stands in front of it: reveal, overhang and fins (`skyShade: true`), as in
   EnergyPlus. The share left is the one the app already uses for diffuse sunlight; the rest is at air temperature.

Blinds enter as the DIN 4108-2 (DIN, 2013) reduction factor F_C on the solar gain of the glazing, with the closed blind's added
thermal resistance.

Until 21 November 2026 the reports listed three changes and compared Room Clima with a variant called "as written"
that still carried change 4. That variant is now the standard as written, and change 4 is tested on its own. The
earlier results are kept in `engine/history/` and `room-types/history/`.

## Study 1: Standard 140 and the engine in 14 climates (`engine/`)

**Base cases.** The ASHRAE Standard 140-2020 building envelope cases as implemented in the LBL Modelica Buildings
library (Wetter et al., 2014; BESTEST package 11.1.0, Lawrence Berkeley National Laboratory, 2024; Standard 140-2020
with Addendum b, ASHRAE, 2023): a single zone 8 × 6 × 2.7 m with 12 m² of
glazing, light (600 series) and heavy (900 series), with set points, night ventilation, setback, overhangs and
free-floating variants.

| Case | Glazing | Mass | Control |
|---|---|---|---|
| 600, 900 | 12 m² south | light, heavy | heating below 20 °C, cooling above 27 °C |
| 610, 910 | as 600, 900, with a 1 m overhang | light, heavy | as 600 |
| 620, 920 | 6 m² east and 6 m² west | light, heavy | as 600 |
| 640, 940 | 12 m² south | light, heavy | setback to 10 °C from 23:00 to 07:00 |
| 650, 950 | 12 m² south | light, heavy | no heating; cooling 07:00 to 18:00; night ventilation 1,700 m³/h |
| 600FF, 650FF, 900FF, 950FF | as above | | free-floating |

Common to all cases: internal gains 200 W (60 % radiant); infiltration 0.5 air changes per hour; walls and roof with
solar absorptance 0.6 and emissivity 0.9; floor raised above the ground, with no sun on it; ground reflectance 0.2.
Glazing is two panes of 3 mm clear glass with 12 mm of air. In the app engine this is entered as the U-value 2.74 W/m²K
and SHGC 0.760 that EnergyPlus computes for this glazing, a check `ep_run.py` repeats.

**Reference.** Annual loads are judged against the acceptance ranges of Addendum b. Peak loads and free-floating
temperatures are judged against the range of the six reference programmes (BSIMAC, CSE, DeST, EnergyPlus, ESP-r,
TRNSYS), as given in the Modelica library. The test runs in Denver, TMY3 (Wilcox & Marion, 2008), the climate the standard is defined for.
Beyond Denver, EnergyPlus is the reference in 14 climates (Köppen A to D, 11° to 62° N; `engine/climates.py`), on
cases 600, 620, 650, 900, 920, 950, 600FF and 900FF.

**Variants of the engine.** The standard as written; each change alone; all together, as Room Clima runs it. Change 5 has no effect here: the windows of
the standard are flush with the facade.

**Results** (`engine/results.md`). Denver, Standard 140: mean absolute deviation from the median of the six programmes,
signed mean in brackets.

| Model | Within range, of 44 | Heating | Cooling | Peak heating | Peak cooling |
|---|---|---|---|---|---|
| EnergyPlus 25.2 | 43 | 2.6 % (−0.4) | 2.6 % (+2.5) | 1.0 % | 4.4 % |
| EN ISO 52016-1 as written | 33 | 17.2 % (+17.2) | 6.9 % (+4.2) | 11.8 % | 6.1 % |
| + (1) wind-driven convection | 31 | 10.6 % (+10.6) | 17.5 % (+17.5) | 10.3 % | 6.5 % |
| + (2) angle-dependent transmission | 30 | 17.6 % (+17.6) | 6.9 % (−6.9) | 11.8 % | 1.7 % |
| + (3) sun on opaque surfaces only | 34 | 15.4 % (+15.4) | 8.8 % (+7.3) | 11.6 % | 5.8 % |
| + (4) sky over √F_sky | 33 | 14.6 % (+14.6) | 8.0 % (+6.4) | 11.0 % | 6.3 % |
| Room Clima, all changes | 32 | 4.8 % (+4.8) | 12.7 % (+12.7) | 10.6 % | 6.9 % |

14 climates against EnergyPlus (heating and cooling where EnergyPlus needs at least 10 kWh/m² a year; overheating:
degree-hours above 26 °C, free-floating cases):

| Model | Heating | Cooling | Overheating | Hourly RMSE, free-floating |
|---|---|---|---|---|
| EN ISO 52016-1 as written | 11.5 % (+11.5) | 6.1 % (+5.5) | 7.5 % (+7.2) | 1.34 K |
| + (1) wind-driven convection | 9.4 % (+9.4) | 15.1 % (+15.1) | 20.9 % (+20.9) | 1.94 K |
| + (2) angle-dependent transmission | 12.1 % (+12.1) | 5.1 % (−3.4) | 6.0 % (−5.6) | 0.98 K |
| + (3) sun on opaque surfaces only | 10.5 % (+10.5) | 8.3 % (+8.2) | 10.2 % (+10.2) | 1.39 K |
| + (4) sky over √F_sky | 9.3 % (+9.3) | 7.5 % (+7.2) | 9.4 % (+9.3) | 1.39 K |
| Room Clima, all changes | 4.9 % (+4.6) | 11.8 % (+11.4) | 13.9 % (+13.9) | 1.34 K |

**What this means.** The standard as written overestimates heating by 17 % in Denver and 12 % over the climates. The
cause is its fixed exterior coefficient of 20 W/m²K, with which the window loses heat at its rated U-value in every
hour. Wind-driven convection and the sky treatment of EnergyPlus together remove most of this bias. In this box the
same changes overestimate cooling and overheating. Change 1 alone raises overheating by 21 %: calm hours lose less heat
by day as well as by night. Change 2 lowers it, and change 3 raises it slightly. The window diagnostic below shows
that change 1 is the main cause of the warm bias in the box, and that about half of the bias disappears when the
box gets Room Clima's recessed, framed windows. Study 2 tests the changes in Room Clima's own rooms. The peak heating loads of the simplified model sit 1 to 16 % above the reference range.
Room Clima reports the peak cooling load (as a capacity class, from release 0.13.0). In this box peak cooling
is off by 6.9 % and annual cooling by +12.7 % in Denver; Study 3 checks both in Room Clima's rooms.

## Study 2: Room Clima's rooms, as the app runs them (`room-types/`)

**Base cases.** Room Clima's rooms, run free-running and heated, in two sets of climates:
- **Calibration**: the six weather files bundled in the app, Mannheim (TMYx 2007-2021), Bologna, San Francisco,
  Phoenix, Dubai, Ho Chi Minh City.
  432 rooms.
- **Held out**: the eight other climates of Study 1. They played no part in the choice of changes 3, 4 and 5 (see below): Miami, Tampa, New Delhi, Denver,
  Chicago, Montreal, Vancouver, Yellowknife. 576 rooms. The app reads the reference weather files (`lib/epw.js`), and
  EnergyPlus reads them back as the app holds them (`weather/files/app_<climate>.epw`).

**In which climates each change was chosen.** Changes 3 and 4 were chosen on 24 October 2026 and change 5 on 22 December 2026, against EnergyPlus in rooms
of the calibration climates only. Changes 1 and 2 were chosen on 23 October 2026 on two other rooms, the Standard 140 box and a 10 × 10 m box with glass on
four sides, in all 14 climates. No coefficient was fitted, but variants were compared and the better one kept, among them the wind of the weather station in
place of the wind at the facade. For changes 1 and 2 the eight climates are therefore new rooms, not new weather. Study 5 shows what changes 3, 4 and 5
bring without them.

In each set:

| Item | Values |
|---|---|
| Use | office (4.05 × 5 × 3 m, weekdays 07:00 to 18:00, 21 °C heating); dwelling (4 × 5 × 2.6 m, all hours, 20 °C heating) |
| Room | cellular (one facade); corner (two facades); corner on the top floor (two facades and a roof) |
| Facade | south and west |
| Designs | six per group, drawn by `Sweep.designs(6, 16)` to cover every option level, listed below |

| Design | Window share | Wall U | Glazing U / g | Mass | Fixed shading | Blind | Day airing | Night airing | Roof |
|---|---|---|---|---|---|---|---|---|---|
| 0 | 0.20 | 0.28 | 1.3 / 0.60 | medium | frame 0.5 m | interior | none | none | standard |
| 1 | 0.50 | 0.15 | 0.8 / 0.45 | light | none | exterior | side-hung | tilt | cool |
| 2 | 0.20 | 0.15 | 1.3 / 0.45 | medium | overhang 0.5 m | none | none | none | cool |
| 3 | 0.80 | 0.21 | 0.8 / 0.30 | light | fins 0.5 m | none | tilt | across storeys | standard |
| 4 | 0.65 | 0.21 | 0.8 / 0.60 | heavy | none | exterior | tilt | tilt | standard |
| 5 | 0.35 | 0.28 | 1.3 / 0.30 | very heavy | overhang 1.0 m | interior | side-hung | across storeys | cool |

The six designs cover every level of every option but not every combination: designs 0 and 2 share medium mass and
no airing, designs 1 and 4 share the exterior blind and tilted windows at night. Results split by a single option
would mix the effects of several options, so they are reported by climate, use and room position only.

**How EnergyPlus sees the same room.** Constructions, windows, frame, wall reveal and outdoor shading are those of the
app. The app's own hourly operation is imposed on EnergyPlus:
- the air change of the window openings (EN 16798-7, single-sided, wind off; CEN, 2017) plus base air;
- the blind state of each window (switchable glazing: SHGC g × F_C, and U with the blind's added resistance);
- the internal gains, 100 % convective as in DIN 4108-2.

Both start the year the same way: 1 January repeated until the room temperatures settle (6 to 25 days, 0.4 K), the
warm-up of EnergyPlus, which the app uses from release 0.15.1. The comparison therefore isolates the room physics. The airflow model of the openings is not compared. Interior
surfaces facing other rooms are adiabatic, modelled in EnergyPlus as mirrored constructions. Ceilings split into an
exposed part and a part under a suspended ceiling are modelled as two strips.

**Each change on these rooms.** `replay.js` runs each variant of the engine on the same rooms with the same hourly
operation that EnergyPlus receives. With all five changes the replay reproduces the app's own run within 0.1 K hourly
RMSE in every room.

**Measures.** Hourly operative temperature, free-running (RMSE and bias, app minus EnergyPlus); occupied degree-hours
above 26 °C and heating need, as a deviation of the total; within each group of six designs (same climate, use, room
position and facade), the Spearman rank correlation, whether both name the same best design, and the decision
regret: the EnergyPlus result of the app's choice minus that of EnergyPlus's own choice.

**Results** (`room-types/results.md`):

| Set | Rooms | Hourly RMSE | Bias | Degree-hours above 26 °C | Heating need | Rank correlation, overheating | Same least-overheating design |
|---|---|---|---|---|---|---|---|
| Calibration | 432 | 0.48 K | −0.28 K | −6 % | +3 % | 0.984 | 67 of 72 |
| Held out | 576 | 0.53 K | −0.29 K | −8 % | +2 % | 0.991 | 95 of 96 |

- **Regret, overheating.** In the 5 calibration groups where the choices differ (all in San Francisco), EnergyPlus
  gives the app's choice 2 to 41 K·h more above 26 °C, at most 3 % of the spread between the best
  and the worst of the six designs. In the one held-out group (Vancouver, dwelling, cellular, south), 0 K·h.
- **Heating.** Rank correlation 0.991 (calibration, 45 groups with heating) and 0.997 (held out, 79 groups); same
  lowest-heating design in 44 of 45 and 76 of 79 groups. Where they differ, the app's choice needs less than 0.1 kWh/m²a
  more heating in EnergyPlus.
- **By climate.** Overheating is underestimated by 4 to 9 % in warm and hot climates and by 13 to 32 % in mild and cold ones, where the
  totals are small (San Francisco: 746 K·h per room in EnergyPlus; Mannheim 2,525 K·h). Yellowknife and Denver have the largest
  hourly scatter (RMSE 0.67 and 0.64 K); dwellings in a corner room with design 0 the largest bias (about −0.8 K).

Each change on these rooms (`replay.js`):

| Engine | Hourly RMSE, calibration | Hourly RMSE, held out | Bias, held out | Same least-overheating design, calibration / held out |
|---|---|---|---|---|
| EN ISO 52016-1 as written | 0.71 K | 0.78 K | −0.60 K | 64 of 72 / 95 of 96 |
| + (1) wind-driven convection | 0.75 K | 0.84 K | −0.70 K | 64 / 95 |
| + (2) angle-dependent transmission | 0.73 K | 0.78 K | −0.62 K | 64 / 95 |
| + (3) sun on opaque surfaces only | 0.68 K | 0.74 K | −0.56 K | 64 / 95 |
| + (4) sky over √F_sky | 0.64 K | 0.70 K | −0.50 K | 64 / 95 |
| + (5) sky view of the window reduced by reveal and shading | 0.64 K | 0.70 K | −0.51 K | 65 / 95 |
| (1) to (4), Room Clima until release 0.21 | 0.57 K | 0.63 K | −0.44 K | 66 / 95 |
| Room Clima, (1) to (5) | 0.48 K | 0.53 K | −0.29 K | 67 / 95 |

**Why the rooms ran cool (22 December 2026).** The energy balance of the worst rooms showed where the heat was missing. In a dwelling
in Mannheim with small windows under a 0.5 m frame (corner room, west, design 0; bias −0.93 K), the app lost 1.53 W/m²K through the window
at night, EnergyPlus 1.26, for a rated U-value of 1.3. The app let every window radiate to half the sky, as if it lay flush in an open wall.
In fact the reveal, the overhang and the fins hide part of the sky; they are at about air temperature. EnergyPlus reduces the sky view by the
share it uses for diffuse sunlight. The app computed that share too, but used it for sunlight only. With change 5 the window
loses 1.31 W/m²K, and the bias of this room falls to −0.55 K.

The change was found in single rooms of the calibration climates and then tested on all rooms. The held-out climates improve as much as the
others. It takes over the treatment of EnergyPlus, so that part of the better agreement comes by construction; the physical reason stands on its own.

**What is left.** About 0.3 K. A likely part is the sun: behind a reveal the app lets less through than EnergyPlus (5 to 7 % in summer in the
window diagnostic below), because it also counts what the reveal and the fins hide of the ground, which EnergyPlus leaves out unless
reflections are modelled. Here the app is the more detailed of the two, so it was not changed. The rest was not separated further.

**What this means.** The app ranks designs as EnergyPlus does, in the climates where its settings were chosen and in
eight climates where they were not; this is what its recommendations rest on. Change 1 alone makes the rooms cooler and
worse; it improves the result only together with the others. Absolute overheating is still somewhat optimistic, by about
0.3 K. This matters most for the DIN 4108-2 check in mild climates, where the limit is reached by few degree-hours: a result just
under the limit is a close call.

## Window diagnostic: why the box runs warm (`window-diagnostic/`)

The free-floating cases 600FF and 900FF in 14 climates, with six window geometries from flush (Standard 140) to
recessed and framed (Room Clima), in EnergyPlus and in all six variants of the engine. Results and method:
`window-diagnostic/README.md`.

- EnergyPlus keeps 96 to 98 % of the transmitted sun on opaque surfaces in every geometry. Change 3 raises overheating
  by only 1 to 2 points; the earlier explanation, that sun leaves the box through its flush windows, does not hold.
- Change 1 is the main cause of the warm bias: +12 to +14 points of overheating, +0.57 to +0.86 K, in every geometry.
- Behind a reveal the app lets 5 to 7 % less summer sun through than EnergyPlus. With Room Clima's window, the warm
  bias with all changes falls from +1.05 K to +0.55 K: the window geometry explains about half of the difference
  between box and rooms.
- Neither model counts sun absorbed on window frames in the room study.

## Study 3: cooling (`cooling/`)

The 432 rooms of the calibration climates again, with ideal cooling in occupied hours to an operative temperature of 26 °C, in the app and in
EnergyPlus, under the same hourly operation. The app's cooling need is 3 % lower over all rooms, the design load (99th percentile) equal on average
with a standard deviation of 3.7 W/m², and 405 of 432 rooms (94 %) fall in the same capacity class; none is off by more than one.
Method, results and limits: `cooling/README.md`.

## Study 4: the ten best designs (`near-optimal/`)

The ten best designs as planned of each case of `../search/`, in EnergyPlus with its own control of windows and blinds by the app's rules. Whether they meet the
comfort target depends in Mannheim on how fast windows and blinds react. Results: `near-optimal/README.md`. The recommendation built on this finding is tested in `../robustness/`.

## Study 5: choices inside the changes (`choices/`)

The 1,008 rooms again, with other choices inside changes 1 and 2, and with changes 3, 4 and 5 alone.
- EnergyPlus's own angle curve of each glazing does not improve the match: RMSE 0.50 and 0.56 K, against 0.48 and 0.53 K with the one curve of the ASHRAE Handbook.
- Wind reduced to the height of the facade, as EnergyPlus does, halves the cool bias (to −0.13 and −0.16 K) and leaves the RMSE almost as it is. Not adopted so far.
- Changes 3, 4 and 5 alone, for which the eight climates are truly held out, bring the RMSE from 0.71 to 0.58 K in the calibration climates and from 0.78 to 0.63 K in the held-out ones.

Method, results and limits: `choices/README.md`.

## Limits
- Model against model: no measured room. Outside Denver the reference is one programme, EnergyPlus.
- The calibration and held-out sets share rooms and designs; they differ in climate only.
- The six designs of a group differ widely, so naming the same best design is an easy test. Study 4 tests designs that are close.
- Changes 1, 4 and 5 take over EnergyPlus's own sub-models (DOE-2 exterior convection, Walton's
  sky exchange, the sky view behind obstructions). Part of the agreement with EnergyPlus therefore comes by construction. The independent check is
  Standard 140 (Study 1): there the changed model is better on heating (4.8 % against 17.2 %) but worse on cooling
  (12.7 % against 6.9 %) and within fewer ranges (32 against 33) than the standard as written.
- In studies 2 and 3 EnergyPlus receives the app's hourly operation (blinds, windows) as decided on the app's own temperatures. Study 4 lets EnergyPlus
  decide on its own temperatures, for 50 designs.
- One zone. Neighbouring rooms are at the same temperature (adiabatic). No ground contact.
- The airflow through open windows (EN 16798-7) is not compared here. The same air change is given to both models.
  The app uses EN 16798-7 in every climate, as one current standard throughout, with wind left out on purpose. It is
  an assumption of the method, not a result to validate: another airflow model, such as the EnergyPlus airflow network,
  follows a different method, and a comparison would measure the difference between the two.
- Glazing transmission by angle (change 2) uses one curve, that of clear double glazing in the ASHRAE Handbook (ASHRAE, 2017), for all glazing types. Study 5
  compares it with EnergyPlus's curve of each glazing.
- The eight held-out climates were used to choose changes 1 and 2, in other rooms.
- Sun absorbed on the outside of window frames is ignored by the app; the room study sets the EnergyPlus frames to
  absorb none, so it does not test this. In the test box with Room Clima's windows, a frame absorptance of 0.6 adds
  7 % overheating in EnergyPlus.
- Cooling is compared for the sensible need and load only. The removal of moisture, the seasonal efficiencies of the classes and the rule
  for radiant cooling (dew-point limit, windows closed while it runs) are not compared with a reference.
- The DIN 4108-2 check in the app uses the weather file of the user. A formal proof uses the test reference year of the region (Bundesinstitut für Bau-,
  Stadt- und Raumforschung, 2011). [What difference this makes](din-weather/README.md).

## How to rerun
```
python3 weather/fetch.py && node weather/app_epw.js
cd thermal/engine && python3 cases.py && python3 ep_run.py && node js_run.js && python3 analyse.py
cd ../room-types && node dump.js && SET=holdout node dump.js
python3 ep_run.py && SET=holdout python3 ep_run.py
node replay.js && SET=holdout node replay.js && python3 analyse.py
cd ../cooling && node dump.js && python3 ep_cool.py && python3 analyse.py
cd ../choices && python3 glazing.py   # then as in choices/README.md
cd ../window-diagnostic && python3 diag_cases.py && python3 diag_ep.py && node diag_js.js && python3 diag_analyse.py
```
EnergyPlus 25.2.0 (build cf7368216c), run through the EnergyPlus library of the `pyenergyplus-lbnl` 25.2.0 package
(Wang, n.d.) with the input data dictionary of EnergyPlus 25.2.0 from its source; any EnergyPlus 25.2 executable will do
(`EPLUS=/path/to/energyplus`). Node 22; Python 3.13 with numpy, pandas, scipy. On two cores the engine study takes
about 5 minutes and the room studies about 45 minutes.

**Release.** All studies were run again between 31 December 2026 and 1 January 2027 on release 0.29.0. The engine study and the window diagnostic gave the same tables as before. The
room and cooling studies now use the wall U-values the app offers since release 0.23.0 (0.28, 0.21 and 0.15 W/m²K). With the earlier values (22 December 2026) the room study gave 0.50 and
0.55 K and the same best design in 69 of 72 and 95 of 96 groups. The run before that, without change 5, gave 0.59 and 0.65 K; its
engine is kept in the study as the variant "changes 1 to 4". Earlier, the room study (Study 2) was rerun on 29 November 2026 on release 0.16.0 (blinds by orientation with the
room-air gate from 0.16.0, see `../blinds/`; the standard window sash from 0.10.0; the run-up of EnergyPlus from 0.15.1).
On release 0.15.1, with the comfort-driven blinds, the same best design was found in 72 of 72 and 96 of 96 groups
(`room-types/history/results_0.15.1.md`). On release 0.15.0, with four weeks of
December as the app's run-up, the hourly RMSE was 0.66 and 0.73 K: the two models started the year in different states,
and single hours in the first ten days of January differed by up to 17 K (`room-types/history/results_0.15.0.md`). The room study of
21 November 2026, with blinds by the DIN 4108-2 thresholds and openings of half the window area, gave hourly RMSE
0.69 and 0.75 K and the same best design in 68 of 72 and 95 of 96 groups (`room-types/history/results_21nov.md`).

The runs of 21 November 2026 with EnergyPlus 24.2.0 (build 94a887817b) gave the same EnergyPlus results to the
reported precision: `engine/history/results_ep24.2_21nov.md`, `room-types/history/results_ep24.2_21nov.md`.
`room-types/history/` also keeps the run of 19 November 2026 (three climates, the earlier Mannheim weather file).

## References
<!-- refs: ashraeF2017 iso52016 crawley2001 ashrae140 usdoe2024 usdoe2025 pyenergyplus cen673 din4108 wetter2014 modelica_bestest ashrae140b wilcox2008 cen16798_7 bbsr2011 walton1983 -->

ASHRAE. (2017). *ASHRAE handbook: Fundamentals* (SI ed.), chapter 15, Fenestration. American Society of Heating, Refrigerating and Air-Conditioning Engineers. https://handbook.ashrae.org/handbooks/F17/SI/f17_ch15/f17_ch15_si.aspx

ASHRAE. (2020a). *ANSI/ASHRAE Standard 140-2020: Method of test for evaluating building performance simulation software*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

ASHRAE. (2023). *Addendum b to ANSI/ASHRAE Standard 140-2020* [Software acceptance criteria]. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Bundesinstitut für Bau-, Stadt- und Raumforschung. (2011). *Aktualisierte und erweiterte Testreferenzjahre von Deutschland für mittlere und extreme Witterungsverhältnisse*. BBSR; Deutscher Wetterdienst.

CEN. (2011). *EN 673:2011 Glass in building: Determination of thermal transmittance (U value): Calculation method*. European Committee for Standardization.

CEN. (2017). *EN 16798-7:2017 Energy performance of buildings: Ventilation for buildings: Part 7: Calculation methods for the determination of air flow rates in buildings including infiltration (Module M5-5)*. European Committee for Standardization.

Crawley, D. B., Lawrie, L. K., Winkelmann, F. C., Buhl, W. F., Huang, Y. J., Pedersen, C. O., Strand, R. K., Liesen, R. J., Fisher, D. E., Witte, M. J., & Glazer, J. (2001). EnergyPlus: Creating a new-generation building energy simulation program. *Energy and Buildings, 33*(4), 319–331. https://doi.org/10.1016/S0378-7788(00)00114-6

DIN. (2013). *DIN 4108-2:2013-02 Wärmeschutz und Energie-Einsparung in Gebäuden: Teil 2: Mindestanforderungen an den Wärmeschutz*. Beuth.

ISO. (2017). *ISO 52016-1:2017 Energy performance of buildings: Energy needs for heating and cooling, internal temperatures and sensible and latent heat loads: Part 1: Calculation procedures*. International Organization for Standardization.

Lawrence Berkeley National Laboratory. (2024). *Modelica Buildings library, package Buildings.ThermalZones.Detailed.Validation.BESTEST* (Version 11.1.0) [Computer software]. https://simulationresearch.lbl.gov/modelica

U.S. Department of Energy. (2024). *EnergyPlus version 24.2 documentation: Engineering reference; Auxiliary programs*. https://energyplus.net/documentation

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation

Walton, G. N. (1983). *Thermal analysis research program reference manual* (NBSIR 83-2655). National Bureau of Standards.

Wang, T. (n.d.). *pyenergyplus_lbnl: Standalone Python package of the EnergyPlus API* (Version 25.2.0) [Computer software]. Lawrence Berkeley National Laboratory. https://github.com/taoning/pyenergyplus

Wetter, M., Zuo, W., Nouidui, T. S., & Pang, X. (2014). Modelica Buildings library. *Journal of Building Performance Simulation, 7*(4), 253–270. https://doi.org/10.1080/19401493.2013.765506

Wilcox, S., & Marion, W. (2008). *Users manual for TMY3 data sets* (NREL/TP-581-43156). National Renewable Energy Laboratory.
