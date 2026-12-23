# Cooling in Room Clima's rooms

**What is checked.** The cooling need, the design load and the capacity class that Room Clima gives a room (issue #14). The class decides the
efficiency, the embodied carbon and the wording of the cooling result.

**Result in short** (`results.md`, 432 rooms, 6 climates):
- **Cooling need:** 3 % lower than EnergyPlus over all rooms, 1.9 kWh/m²a on average per room. By climate −3 % (Phoenix, Dubai, Ho Chi Minh
  City) to −8 % (Mannheim) and −16 % (San Francisco, where the need is only 6 kWh/m²a).
- **Design load:** no bias on average, standard deviation 3.7 W/m² of floor.
- **Class:** the same in 411 of 432 rooms (95 %). The app names a higher class in 7 rooms and a lower one in 14; none is off by more than one class.
  In 5 rooms the app finds no cooling need where EnergyPlus finds a small one.
- **Ranking** of six designs by cooling need: rank correlation 0.96, same lowest design in 59 of 72 groups. In the others the app's
  choice needs 1.4 kWh/m²a more in EnergyPlus on average, at most 3.7.

## Base cases and method
The rooms, designs and climates of `../room-types/` (calibration set): office and dwelling, cellular, corner and top-floor corner, south and
west, six designs each. Ideal cooling holds the operative temperature at 26 °C in occupied hours, heating as in the room study.

`dump.js` runs the app and stores its hourly operation. `ep_cool.py` gives EnergyPlus 25.2 the same rooms with ideal loads and the same air change,
blinds and gains, so that only the room physics is compared. Windows are shut while cooling runs, as in the app. The design load is the 99th percentile of the
hours with cooling, per m² of floor; classes end at 30, 50 and 100 W/m². EnergyPlus holds the
limit within 0.7 K in every occupied hour.

## Limits
- Sensible cooling only. The removal of moisture, the seasonal efficiencies of the classes and the chilled-ceiling rule are not compared.
- One set point, 26 °C. In Germany the app cools to the upper edge of the national annex band.
- The operation comes from the app. EnergyPlus with its own window and blind control is tested in `../near-optimal/`, for other rooms.
- Ceiling fans are off.
- The mechanical system is ideal in both models.

## How to rerun
After `dump.js` of `../room-types/`: `node dump.js && python3 ep_cool.py && python3 analyse.py`. About 6 minutes on two cores.

**Run.** 22 December 2026, after release 0.21, with the sky view of windows reduced by their reveal (change 5 in `../README.md`).
