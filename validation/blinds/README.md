# Blind control

**What is checked.** Not a model against a reference, but a choice of method: which rule for lowering the blinds
Room Clima should use in its design runs. Eight rules are compared on the same rooms with the app's own engine, by the
overheating they leave, the useful daylight they keep and the hours with blinds down. The result set the default of
release 0.16.0.

**Why.** Until release 0.15.1 the default was comfort-driven: blinds down when the operative temperature of the
previous hour was above 26 °C (or the upper edge of the comfort band) and the sun on the window above 100 W/m², on
every facade. It replaced the DIN 4108-2 thresholds (DIN, 2013), under which north rooms in Kyiv overheated in summer:
the north threshold is rarely reached. The comfort-driven rule fixed the north but lowered the blinds in about half of
office hours in hot climates, at a large cost in daylight.

**Result in short.**
- **Direct sun is not the trigger to use.** With the comfort-driven rule, 81 to 93 % of the hours with blinds down on
  north facades outside the tropics have less than 10 W/m² of direct sun on the glass. A trigger on direct sun keeps the north blinds up
  all year and raises overheating by 11 to 53 % over all facades, 12 to 70 % on the north.
- **The room-air gate matters more than the threshold.** Lowering the blinds once the room air is above 23 °C acts
  before the room heats up; waiting for 26 °C operative acts too late. With 100 W/m² on every facade, the gate alone
  gives the least overheating of all rules (58 to 100 % of the comfort-driven rule), but keeps the blinds down longest.
- **DIN 4108-2 thresholds** keep the most daylight but leave the north 10 to 58 % warmer than the comfort-driven rule.
- **The default from 0.16.0**, the room-air gate with thresholds by facade below DIN's: 71 to 104 % of the
  overheating of the comfort-driven rule over all facades, north 50 to 100 %, south 58 to 102 %; the west in warm
  climates up to 111 %. Useful daylight in offices 0.6 to 12 points above the comfort-driven rule.

## The rules

| Rule | Temperature condition | Sun on the window |
|---|---|---|
| now: comfort-driven (0.10.0 to 0.15.1) | operative > 26 °C in the previous hour, or the comfort band's upper edge | total > 100 W/m², every facade |
| beam | as now | direct sun on the glass > DIN 4108-2 threshold |
| total | as now | total > DIN 4108-2 threshold |
| din | room air > 23 °C | total > DIN 4108-2 threshold |
| hybrid | north as now; other facades as din | |
| air23 | room air > 23 °C | total > 100 W/m², every facade |
| orient | room air > 23 °C | total > threshold by facade, close to DIN (table below) |
| orientLow: default from 0.16.0 | room air > 23 °C | total > threshold by facade, lower (table below) |

DIN 4108-2 thresholds (8.4.2 j): non-residential 150 W/m² facing north, north-east and north-west, 200 W/m² elsewhere;
residential 200 and 300 W/m². "Direct sun on the glass" is beam and circumsolar radiation on the window plane times
the sunlit share of the glass behind the reveal, from the app's shading geometry.

Thresholds by facade, W/m² of total sun on the window:

| Facade (north of the Tropic of Cancer) | orient, non-residential | orient, residential | orientLow, non-residential | orientLow, residential |
|---|---|---|---|---|
| N | 100 | 150 | 100 | 100 |
| NE, NW | 150 | 200 | 100 | 150 |
| E, SE, S, SW, W | 200 | 300 | 150 | 200 |

South of the Tropic of Capricorn the table is mirrored (south takes the north values). Between the tropics north and
south both take the first value, the four diagonals the second, east and west the third: the sun passes near the
zenith on both sides of a vertical north or south window, which then sees mostly diffuse light.

## Base cases

| Item | Values |
|---|---|
| Room | cellular, window share 0.5, wall U 0.15, glazing U 0.8 and g 0.45, medium mass, tilted windows by day and at night, no fixed shading |
| Uses | office and dwelling (DIN 4108-2 schedules and gains) |
| Facades | N, NE, E, SE, S, SW, W, NW |
| Blinds | exterior and interior, at the app's reduction factors and light transmittances |
| Climates | Mannheim, Bologna, Dubai, Ho Chi Minh City (bundled in the app); Moscow and Berlin (bundled in Macro Clima). Moscow stands in for Kyiv, for which no weather file is in the repository. |
| Measures | occupied degree-hours above 26 °C, free-running, relative to the comfort-driven rule; useful daylight in the office (300 to 3,000 lx, the app's daylight job); occupied hours with exterior blinds down; heating need |
| Engine | release 0.15.0 (`build_rules.py` rebuilds it from git with the eight rules as options) |

## Results
Full tables: `results.md`. Overheating over all facades, relative to the comfort-driven rule:

| Rule | Moscow | Berlin | Mannheim | Bologna | Dubai | Ho Chi Minh City |
|---|---|---|---|---|---|---|
| beam | 148 | 144 | 153 | 128 | 111 | 118 |
| total | 119 | 118 | 125 | 115 | 106 | 112 |
| din | 81 | 84 | 104 | 112 | 106 | 112 |
| hybrid | 82 | 84 | 99 | 106 | 103 | 112 |
| air23 | 58 | 62 | 73 | 95 | 99 | 100 |
| orient | 80 | 82 | 102 | 111 | 105 | 107 |
| **orientLow (default)** | **71** | **73** | **89** | **104** | **103** | **103** |

Useful daylight in the office with exterior blinds, mean of the eight facades (no blind in brackets): comfort-driven
46.2, 45.7, 48.9, 44.3, 27.2 and 21.9 %; default 46.8, 46.6, 49.5, 47.1, 38.8 and 25.9 % (60.8, 63.8, 67.7, 73.3, 83.6
and 80.4 %). DIN 4108-2 keeps 53.8 to 60.0 %. Heating need differs between the rules by at most 0.2 kWh/m²a.

**Decision (29 November 2026).** The default is orientLow: the room-air gate of 23 °C and the lower thresholds by
facade. It keeps north and south rooms at or below the overheating of the comfort-driven rule almost everywhere and
keeps more daylight, without changing the light transmittance of the blinds. The second option follows DIN 4108-2
exactly: its thresholds alone, without the room-air gate. The DIN 4108-2 check always uses the standard's thresholds.

## Limits
- One room design, six climates. The ranking of the rules held in every climate, but the size of the differences
  depends on the room.
- The rules are idealised automatic controls. Blinds operated by hand stay up at weekends in non-residential use, as
  DIN 4108-2 sets; no other occupant behaviour is modelled.
- The study ran on release 0.15.0, whose run-up was four weeks of December; release 0.15.1 changed it to that of
  EnergyPlus. The run-up affects early January, when blinds are rarely down.
- No Kyiv weather file; Moscow is the nearest available climate.

## How to rerun
```
python3 build_rules.py                                         # the app at 0.15.0 with the eight rules, in WORK/blinds/src
RDG_BUILD=../_work/blinds/src/room/build node rules.js          # about 40 minutes on one core
python3 analyse.py                                             # writes results.md and summary.json
```
Run of 29 November 2026. Not repeated for release 0.29.0: the study compares rules with each other, in the same room and with the same engine, and the rule chosen has not changed since. The windows
keep slightly more heat since release 0.22.0, which acts under every rule. The absolute values are those of release 0.15.0; the order of the rules is what the decision rests on.

## References
<!-- refs: din4108 -->

DIN. (2013). *DIN 4108-2:2013-02 Wärmeschutz und Energie-Einsparung in Gebäuden: Teil 2: Mindestanforderungen an den Wärmeschutz*. Beuth.
