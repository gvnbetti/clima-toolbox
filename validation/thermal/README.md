# Thermal model

**What is checked.** The hourly room model of Room Clima: EN ISO 52016-1 (ISO, 2017; hourly method) with six changes,
in JavaScript. It is based on the standard and is not an implementation of it. Since 2 January 2027 it is a library of its own,
[clima-thermal](https://github.com/gvnbetti/clima-thermal), which Room Clima uses (`room/vendor/`). The reference is EnergyPlus 25.2 (Crawley et al., 2001; U.S.
Department of Energy, 2025). EnergyPlus itself is first checked against ASHRAE Standard 140 (ASHRAE, 2020a).

**Result in short.**
- EnergyPlus 25.2 falls within 43 of 44 Standard 140 ranges, so it can serve as the reference.
- In Room Clima's own rooms, the app follows EnergyPlus within 0.33 K hourly (RMSE) in the six climates where its
  settings were chosen, and within 0.39 K in eight further climates. These played no part in the choice of changes 3 to 6. On average it runs at most 0.05 K cooler
  and counts 1 to 2 % fewer degree-hours above 26 °C over all rooms. In mild and cold climates, where the totals are small, the shortfall is
  larger: Mannheim −3 %, Chicago, Montreal and Yellowknife −5 %, Vancouver −8 %, San Francisco −15 %.
- It ranks the designs of each group as EnergyPlus does: rank correlation 0.979 and 0.990; the same least-overheating
  design in 71 of 72 and 96 of 96 groups. In the one group where it picks another design, that design overheats by 5 K·h more in EnergyPlus, 0.3 % of the spread between the six designs.
- Together the six changes halve the hourly RMSE in these rooms, from 0.70 to 0.33 K (calibration) and from 0.77 to
  0.39 K (held out), and remove the cool bias, from −0.57 to −0.01 K and from −0.60 to −0.05 K. Changes 3 to 6 help on their own; changes 1 and 2 help only in combination.
- **New on 2 January 2027: convection inside the room.** The standard uses fixed values. The app now calculates it every hour from the temperature difference between surface and air, after Alamdari and Hammond (1983).
  The hourly error falls by 28 % and 22 %, and in the Standard 140 box 42 of 44 results lie within range instead of 32.
- **Since 1 January 2027: the wind at the facade.** Change 1 used the wind of the weather station. It now uses the wind at the height of the room in a suburb, with the
  coefficients made for the wind at the surface, as EnergyPlus does. The cool bias falls by a quarter in the rooms (from 0.28 to 0.20 K), and in the test box cooling and overheating come closer to the reference too.
- Cooling need and design load in the same rooms agree with EnergyPlus within 2 % and 5 W/m²; 94 % of the rooms fall in the same
  capacity class (Study 3, `cooling/`).
- In the Standard 140 box the app falls within 42 of 44 ranges, EnergyPlus within 43, the standard as written within 33. Annual heating and cooling deviate by 3.6 and 2.8 % from the median of the six programs. Over
  14 climates overheating in the box is still 9 % above EnergyPlus.

The six changes to EN ISO 52016-1, used by Room Clima (`Sweep.simulate`, `ENGINE`):
1. Exterior convection from wind (DOE-2 correlation, as in EnergyPlus; U.S. Department of Energy, 2024). The wind of the weather station, measured at 10 m in open country, is reduced to the
   terrain and height of the surface by EnergyPlus's power law: V · (270/10)^0.14 · (z/d)^a, with a = 0.22 and d = 370 m in a suburb, z half the room height for walls and the room height for
   roofs. 4 m/s at the station give 1.9 m/s on a wall. The factors of the correlation belong to the wind they are
   used with: 3.26 (windward) and 3.55 (leeward) for the wind at the surface (Booten et al., 2012), which EnergyPlus uses since version 7.2, against 2.38 and 2.86 for the wind of the weather station (Yazdanian & Klems,
   1994), which the app used before. The test box of Study 1 stands in open country (a = 0.14, d = 270 m), as in its EnergyPlus model; the window core resistance is taken from the rated U-value with EN 673 surface films (CEN, 2011).
2. Glazing transmission by angle of incidence instead of a constant factor of 0.9: the curve of clear double glazing (two panes of
   3 mm, glazing 5a) from the ASHRAE Handbook (ASHRAE, 2017), for every glazing.
3. Transmitted sun is spread over the opaque inner surfaces only, not over the glass (`solOnWindows: false`).
4. Long-wave exchange with the sky over the square root of each surface's sky view factor, after Walton (1983) as in
   EnergyPlus (`skySplit: true`); the standard counts the whole sky view as cold sky.
5. The sky view of a window is reduced by what stands in front of it: reveal, overhang and fins (`skyShade: true`), as in
   EnergyPlus. The share left is the one the app already uses for diffuse sunlight; the rest is at air temperature.
6. Convection on the inner surfaces from the temperature difference ΔT between surface and air of the hour before, after Alamdari and Hammond (1983), with the height H of the room for walls and windows and the side D = √A
   of the floor for floor and ceiling: ((1.5 (ΔT/H)^¼)⁶ + (1.23 ΔT^⅓)⁶)^⅙ on walls, ((1.4 (ΔT/D)^¼)⁶ + (1.63 ΔT^⅓)⁶)^⅙ on floors and ceilings with heat flowing upwards, 0.6 (ΔT/D²)^⅕ with heat flowing downwards, at least
   0.1 W/m²K. The standard fixes 2.5 on walls, 5.0 upwards and 0.7 downwards. EnergyPlus uses another correlation by default (Walton, 1983); it was tried too (Study 5). enter as the DIN 4108-2 (DIN, 2013) reduction factor F_C on the solar gain of the glazing, with the closed blind's added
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

**Variants of the engine.** The standard as written; each change alone; changes 1 to 5; all together, as Room Clima runs it. Change 5 has no effect here: the windows of
the standard are flush with the facade.

**Results** (`engine/results.md`). Denver, Standard 140: mean absolute deviation from the median of the six programmes,
signed mean in brackets.

| Model | Within range, of 44 | Heating | Cooling | Peak heating | Peak cooling |
|---|---|---|---|---|---|
| EnergyPlus 25.2 | 43 | 2.6 % (−0.4) | 2.6 % (+2.5) | 1.0 % | 4.4 % |
| EN ISO 52016-1 as written | 33 | 17.2 % (+17.2) | 6.9 % (+4.2) | 11.8 % | 6.1 % |
| + (1) wind-driven convection | 34 | 10.9 % (+10.9) | 15.4 % (+15.4) | 10.2 % | 6.2 % |
| + (2) angle-dependent transmission | 30 | 17.6 % (+17.6) | 6.9 % (−6.9) | 11.8 % | 1.7 % |
| + (3) sun on opaque surfaces only | 34 | 15.4 % (+15.4) | 8.8 % (+7.3) | 11.6 % | 5.8 % |
| + (4) sky over √F_sky | 33 | 14.6 % (+14.6) | 8.0 % (+6.4) | 11.0 % | 6.3 % |
| + (6) convection inside | 31 | 9.3 % (+8.6) | 7.7 % (−3.7) | 8.9 % | 6.6 % |
| Changes 1 to 5, release 0.31.0 | 32 | 5.2 % (+5.2) | 10.6 % (+10.6) | 10.5 % | 6.1 % |
| Room Clima, all changes | 42 | 3.6 % (−3.1) | 2.8 % (+2.4) | 4.4 % | 4.6 % |

By type, within range for EnergyPlus, the standard as written and Room Clima: annual heating 8, 7 and 8 of 8; annual cooling 10, 9 and 10 of 10; peak heating 8, 1 and 7 of 8; peak cooling 9, 9 and 9 of 10;
free-floating maximum and minimum 8, 7 and 8 of 8. The two misses of Room Clima are peaks of case 620: heating 3.40 kW (up to 3.385), cooling 4.82 kW (up to 4.797, which EnergyPlus also misses).

14 climates against EnergyPlus (heating and cooling where EnergyPlus needs at least 10 kWh/m² a year; overheating:
degree-hours above 26 °C, free-floating cases):

| Model | Heating | Cooling | Overheating | Hourly RMSE, free-floating |
|---|---|---|---|---|
| EN ISO 52016-1 as written | 11.5 % (+11.5) | 6.1 % (+5.5) | 7.5 % (+7.2) | 1.34 K |
| + (1) wind-driven convection | 9.4 % (+9.4) | 13.4 % (+13.4) | 19.0 % (+19.0) | 1.83 K |
| + (2) angle-dependent transmission | 12.1 % (+12.1) | 5.1 % (−3.4) | 6.0 % (−5.6) | 0.98 K |
| + (3) sun on opaque surfaces only | 10.5 % (+10.5) | 8.3 % (+8.2) | 10.2 % (+10.2) | 1.39 K |
| + (4) sky over √F_sky | 9.3 % (+9.3) | 7.5 % (+7.2) | 9.4 % (+9.3) | 1.39 K |
| + (6) convection inside | 6.3 % (+3.4) | 4.2 % (−2.3) | 5.9 % (+4.7) | 1.32 K |
| Changes 1 to 5, release 0.31.0 | 4.9 % (+4.7) | 10.2 % (+9.7) | 11.9 % (+11.9) | 1.24 K |
| Room Clima, all changes | 3.8 % (−3.3) | 4.1 % (+1.9) | 9.1 % (+9.1) | 1.09 K |

**What this means.** The standard as written overestimates heating by 17 % in Denver and 12 % over the climates. The
cause is its fixed exterior coefficient of 20 W/m²K, with which the window loses heat at its rated U-value in every
hour. Wind-driven convection and the sky treatment of EnergyPlus together remove most of this bias. In this box the
same changes overestimate cooling and overheating, until the convection inside is calculated too: with its fixed values the standard couples the air too strongly to cold and warm surfaces. Change 1 alone raises overheating by 19 %: calm hours lose less heat
by day as well as by night. Change 2 lowers it, and change 3 raises it slightly. The window diagnostic below shows
that change 1 is the main cause of the warm bias in the box, and that about half of the bias disappears when the
box gets Room Clima's recessed, framed windows. Study 2 tests the changes in Room Clima's own rooms.
Room Clima reports the peak cooling load (as a capacity class, from release 0.13.0). In this box peak cooling
is off by 4.6 % and annual cooling by +2.4 % in Denver; Study 3 checks both in Room Clima's rooms.

## Study 2: Room Clima's rooms, as the app runs them (`room-types/`)

**Base cases.** Room Clima's rooms, run free-running and heated, in two sets of climates:
- **Calibration**: the six weather files bundled in the app, Mannheim (TMYx 2007-2021), Bologna, San Francisco,
  Phoenix, Dubai, Ho Chi Minh City.
  432 rooms.
- **Held out**: the eight other climates of Study 1. They played no part in the choice of changes 3 to 6 (see below): Miami, Tampa, New Delhi, Denver,
  Chicago, Montreal, Vancouver, Yellowknife. 576 rooms. The app reads the reference weather files (`lib/epw.js`), and
  EnergyPlus reads them back as the app holds them (`weather/files/app_<climate>.epw`).

**In which climates each change was chosen.** Changes 3 and 4 were chosen on 24 October 2026 change 5 on 22 December 2026 and change 6 on 2 January 2027, against EnergyPlus in rooms
of the calibration climates only. Before the choice of change 6 its two candidates were also seen in the Standard 140 box in Denver, a climate of the held-out set, but not in the rooms there. Changes 1 and 2 were chosen on 23 October 2026 on two other rooms, the Standard 140 box and a 10 × 10 m box with glass on
four sides, in all 14 climates. No coefficient was fitted, but variants were compared and the better one kept, among them the wind: until 1 January 2027 the
app used the wind of the weather station, since then the wind at the facade. That was decided after both had been compared in all 14 climates (Study 5). For changes 1 and 2 the eight climates are therefore new rooms, not new weather. Study 5 shows what changes 3 to 6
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
operation that EnergyPlus receives. With all six changes the replay reproduces the app's own run within 0.1 K hourly
RMSE in every room.

**Measures.** Hourly operative temperature, free-running (RMSE and bias, app minus EnergyPlus); occupied degree-hours
above 26 °C and heating need, as a deviation of the total; within each group of six designs (same climate, use, room
position and facade), the Spearman rank correlation, whether both name the same best design, and the decision
regret: the EnergyPlus result of the app's choice minus that of EnergyPlus's own choice.

**Results** (`room-types/results.md`):

| Set | Rooms | Hourly RMSE | Bias | Degree-hours above 26 °C | Heating need | Rank correlation, overheating | Same least-overheating design |
|---|---|---|---|---|---|---|---|
| Calibration | 432 | 0.33 K | −0.01 K | −1 % | −1 % | 0.979 | 71 of 72 |
| Held out | 576 | 0.39 K | −0.05 K | −2 % | +1 % | 0.990 | 96 of 96 |

- **Regret, overheating.** In the one calibration group where the choices differ (San Francisco, dwelling, corner on the top floor, west), EnergyPlus
  gives the app's choice 5 K·h more above 26 °C, 0.3 % of the spread between the best
  and the worst of the six designs. There the app counts no overheating at all in two designs, EnergyPlus's best among them, and takes the first. It never
  prefers a design that EnergyPlus finds worse. The same holds for the standard as written in its 9 groups, so this count says little about the changes.
- **Heating.** Rank correlation 0.989 (calibration, 45 groups with heating) and 0.995 (held out, 79 groups); same
  lowest-heating design in 45 of 45 and 75 of 79 groups. Where they differ, the app's choice needs at most 0.3 kWh/m²a
  more heating in EnergyPlus.
- **By climate.** Overheating is underestimated by 0 to 2 % in warm and hot climates and by 3 to 15 % in mild and cold ones, where the
  totals are small (San Francisco: 735 K·h per room in EnergyPlus; Mannheim 2,505 K·h). Yellowknife and Denver have the largest
  hourly scatter (RMSE 0.59 and 0.45 K).
- **Largest errors.** RMSE up to 0.93 K in single rooms in Yellowknife; 0.67 K in the calibration climates.

Each change on these rooms (`replay.js`):

| Engine | Hourly RMSE, calibration | Hourly RMSE, held out | Bias, held out | Same least-overheating design, calibration / held out |
|---|---|---|---|---|
| EN ISO 52016-1 as written | 0.70 K | 0.77 K | −0.60 K | 64 of 72 / 95 of 96 |
| + (1) wind-driven convection | 0.72 K | 0.83 K | −0.68 K | 64 / 95 |
| + (2) angle-dependent transmission | 0.73 K | 0.77 K | −0.62 K | 64 / 95 |
| + (3) sun on opaque surfaces only | 0.67 K | 0.74 K | −0.55 K | 64 / 95 |
| + (4) sky over √F_sky | 0.63 K | 0.70 K | −0.49 K | 64 / 95 |
| + (5) sky view of the window reduced by reveal and shading | 0.64 K | 0.70 K | −0.50 K | 65 / 95 |
| + (6) convection inside | 0.56 K | 0.64 K | −0.44 K | 66 / 96 |
| (1) to (5), release 0.31.0 | 0.46 K | 0.50 K | −0.22 K | 69 / 95 |
| Room Clima, (1) to (6) | 0.33 K | 0.39 K | −0.05 K | 71 / 96 |

**Why the rooms ran cool (22 December 2026; figures with the wind of the weather station).** The energy balance of the worst rooms showed where the heat was missing. In a dwelling
in Mannheim with small windows under a 0.5 m frame (corner room, west, design 0; bias −0.93 K), the app lost 1.53 W/m²K through the window
at night, EnergyPlus 1.26, for a rated U-value of 1.3. The app let every window radiate to half the sky, as if it lay flush in an open wall.
In fact the reveal, the overhang and the fins hide part of the sky; they are at about air temperature. EnergyPlus reduces the sky view by the
share it uses for diffuse sunlight. The app computed that share too, but used it for sunlight only. With change 5 the window
loses 1.31 W/m²K, and the bias of this room falls to −0.55 K.

The change was found in single rooms of the calibration climates and then tested on all rooms. The held-out climates improve as much as the
others. It takes over the treatment of EnergyPlus, so that part of the better agreement comes by construction; the physical reason stands on its own.

**What is left.** The wind at the facade took away a quarter of the remaining 0.3 K, and the convection inside the rest. The mean bias now hides two that cancel: offices run 0.05 to 0.08 K too warm, dwellings 0.09 to 0.14 K too cool. A known difference is the sun: behind a reveal the app lets less through than EnergyPlus (5 to 7 % in summer in the
window diagnostic below), because it also counts what the reveal and the fins hide of the ground, which EnergyPlus leaves out unless
reflections are modelled. Here the app is the more detailed of the two, so it was not changed. The rest was not separated further.

**What this means.** The app ranks designs as EnergyPlus does, in the climates where its settings were chosen and in
eight further ones; this is what its recommendations rest on. Change 1 alone does not improve the
rooms; it helps only together with the others. Absolute overheating is off by 1 to 2 % in total and by up to
15 % where it is small. This matters most for the DIN 4108-2 check in mild climates, where the limit is reached by few degree-hours: a result just
under the limit is a close call.

## Window diagnostic: why the box runs warm (`window-diagnostic/`)

The free-floating cases 600FF and 900FF in 14 climates, with six window geometries from flush (Standard 140) to
recessed and framed (Room Clima), in EnergyPlus and in all eight variants of the engine. Results and method:
`window-diagnostic/README.md`.

- EnergyPlus keeps 96 to 98 % of the transmitted sun on opaque surfaces in every geometry. Change 3 raises overheating
  by only 1 to 2 points; the earlier explanation, that sun leaves the box through its flush windows, does not hold.
- Change 1 is the main cause of the warm bias: +10 to +12 points of overheating, +0.47 to +0.75 K, in every geometry.
- Behind a reveal the app lets 5 to 7 % less summer sun through than EnergyPlus. With Room Clima's window, the warm
  bias with all changes falls from +0.76 K to +0.37 K: the window geometry explains about half of the bias of the box.
- Neither model counts sun absorbed on window frames in the room study.

## Study 3: cooling (`cooling/`)

The 432 rooms of the calibration climates again, with ideal cooling in occupied hours to an operative temperature of 26 °C, in the app and in
EnergyPlus, under the same hourly operation. The app's cooling need is 2 % lower over all rooms, the design load (99th percentile) 0.8 W/m² lower on average
with a standard deviation of 5.1 W/m², and 406 of 432 rooms (94 %) fall in the same capacity class; none is off by more than one.
Method, results and limits: `cooling/README.md`.

## Study 4: the ten best designs (`near-optimal/`)

The ten best designs as planned of each case of `../search/`, in EnergyPlus with its own control of windows and blinds by the app's rules. 49 of 50 meet every target there,
and the app's best design is EnergyPlus's best in 4 of 5 cases, whether windows and blinds react once an hour or every 10 minutes. Until release 0.31.0 this depended on the reaction in Mannheim. Results: `near-optimal/README.md`. The robust choice between such close designs is tested in `../robustness/`.

## Study 5: choices inside the changes (`choices/`)

The 1,008 rooms again, with other choices inside changes 1, 2 and 6, and with changes 3 to 6 alone.
- Convection inside as EnergyPlus calculates it by default (Walton) gives almost the same: RMSE 0.34 and 0.40 K, against 0.33 and 0.39 K with Alamdari and Hammond.
- EnergyPlus's own angle curve of each glazing does not improve the match: RMSE 0.35 and 0.41 K, against 0.33 and 0.39 K with the one curve of the ASHRAE Handbook.
- The wind of the weather station, used until release 0.30.0, gives a slightly larger cool bias (−0.08 and −0.12 K against −0.01 and −0.05 K) and an RMSE higher by 0.01 K. The ranking is the same.
- Changes 3 to 6 alone, for which the eight climates are truly held out, bring the RMSE from 0.70 to 0.46 K in the calibration climates and from 0.77 to 0.52 K in the held-out ones.

Method, results and limits: `choices/README.md`.

## Limits
- Model against model: no measured room. Outside Denver the reference is one programme, EnergyPlus.
- The calibration and held-out sets share rooms and designs; they differ in climate only.
- The six designs of a group differ widely, so naming the same best design is an easy test. Study 4 tests designs that are close.
- The wind is taken near the ground in a suburb, at half the height of the room for walls. Rooms on upper floors, in open country or in a city centre see another wind. EnergyPlus's rooms stand at the same place.
- Changes 1, 4 and 5 take over EnergyPlus's own sub-models (DOE-2 exterior convection with the wind by terrain and height, Walton's
  sky exchange, the sky view behind obstructions). Part of the agreement with EnergyPlus therefore comes by construction. The independent check is
  Standard 140 (Study 1): there the changed model is better than the standard as written on heating (3.6 % against 17.2 %), on cooling
  (2.8 % against 6.9 %) and in the number of results within range (42 against 33 of 44). Change 6 is not EnergyPlus's default, and its reference is a correlation of measured and calculated data.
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

**Release.** All studies were run again on 2 January 2027 with the convection inside calculated (issue #131), release 0.32.0. The results of release 0.31.0 are in `history/results_0.31.0.md` of each study: hourly RMSE 0.46 and
0.50 K, bias −0.20 and −0.22 K, 32 of 44 results of Standard 140 within range.

Before that, they were run on 1 January 2027 after the change to the wind at the facade (issue #127), release 0.31.0. The results with the wind of the weather
station are in `history/results_0.30.0.md` of each study: hourly RMSE 0.48 and 0.53 K, bias −0.28 and −0.29 K, same best design in 67 of 72 and 95 of 96 groups.

Before that, all studies were run between 31 December 2026 and 1 January 2027 on release 0.29.0. The engine study and the window diagnostic gave the same tables as before. The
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
<!-- refs: alamdari1983 booten2012 yazdanian1994 ashraeF2017 iso52016 crawley2001 ashrae140 usdoe2024 usdoe2025 pyenergyplus cen673 din4108 wetter2014 modelica_bestest ashrae140b wilcox2008 cen16798_7 bbsr2011 walton1983 -->

Alamdari, F., & Hammond, G. P. (1983). Improved data correlations for buoyancy-driven convection in rooms. *Building Services Engineering Research and Technology, 4*(3), 106–112. https://doi.org/10.1177/014362448300400304

ASHRAE. (2017). *ASHRAE handbook: Fundamentals* (SI ed.), chapter 15, Fenestration. American Society of Heating, Refrigerating and Air-Conditioning Engineers. https://handbook.ashrae.org/handbooks/F17/SI/f17_ch15/f17_ch15_si.aspx

ASHRAE. (2020a). *ANSI/ASHRAE Standard 140-2020: Method of test for evaluating building performance simulation software*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

ASHRAE. (2023). *Addendum b to ANSI/ASHRAE Standard 140-2020* [Software acceptance criteria]. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Booten, C., Kruis, N., & Christensen, C. (2012). *Identifying and resolving issues in EnergyPlus and DOE-2 window heat transfer calculations* (NREL/TP-5500-55787). National Renewable Energy Laboratory.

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

Yazdanian, M., & Klems, J. H. (1994). Measurement of the exterior convective film coefficient for windows in low-rise buildings. *ASHRAE Transactions, 100*(1), 1087.
