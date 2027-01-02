# clima-thermal

The hourly room model of EN ISO 52016-1 in plain JavaScript, for the browser and for Node. One room over one year takes about 10 ms, so a design tool can try thousands of variants while the user waits. No dependencies.

It is the thermal engine of [Room Clima](https://climatoolbox.org/room/), built from the same source files and validated with it.

It is the first of five engines planned for Clima Toolbox: clima-thermal, clima-light, clima-urban, clima-future and clima-core.

**Status: not published.** The package is prepared for release together with the paper on its validation. Until then the interface may change.

## Use

```js
import { readEpw, room, simulate, degreeHours } from "clima-thermal";

const weather = readEpw(await file.text());               // any EPW file
const zone = room({ width: 4, depth: 5, height: 2.6, azimuth: 270, windowShare: 0.5, uWindow: 0.8, g: 0.45, mass: "heavy" });

const year = simulate(zone, weather, {
  heating: 20,                                            // °C, ideal heating; leave out for a free-running room
  gains: (h) => (h % 24 >= 18 ? 8 : 3),                   // W/m²
  airChange: (h, room, w) => (h % 24 < 6 && room.air > 22 && w.t[h] < room.air - 2 ? 3 : 0.5), // 1/h
  blind: { ratio: 0.25, down: (h, room) => room.air > 23 },
});

year.operative;                        // 8,760 operative temperatures, °C
year.heating / year.floorArea;         // kWh/(m²a)
degreeHours(year.operative, 26);       // K·h
```

| Function | What it does |
|---|---|
| `readEpw(text)` | Weather from the text of an EPW file |
| `room(options)` | A shoebox: one facade, or a corner with two, with or without a roof. Other surfaces are adiabatic |
| `simulate(zone, weather, options)` | One year, free-running or with ideal heating and cooling |
| `degreeHours(series, limit, hours)` | Degree-hours above a limit |
| `createEngine(zone, weather, options)` | The engine hour by hour, for a control of your own |

Every schedule can be a number, 24 values, 8,760 values, or a function of the hour, the room and the weather. `index.d.ts` lists all fields. A zone can also be written by hand, with its surfaces and layers. Whether its surfaces close is not checked.

## Run time

One year of one room, 72 rooms of the validation, one core of an Intel Xeon at 2.1 GHz (`benchmark.mjs`; medians, 10th to 90th percentile in brackets):

| | Time | EnergyPlus 25.2, 10-minute step: 1.72 s | EnergyPlus, 1-hour step: 0.63 s |
|---|---|---|---|
| Chrome | 7.5 ms (6.5 to 9.0) | 234 times as long | 86 times |
| Node 22 | 8.7 ms (7.4 to 16.5) | 193 times | 74 times |
| A window of a size or direction not seen before | 39 ms | 41 times | 16 times |

The equations are solved along the chain of nodes of each wall and window. Setting up and eliminating the full matrix every hour takes 187 ms for the same result (`solver.mjs`). Two things are approximated: the wind is rounded to steps of 0.5 m/s, and the interior convection is read from a table. Together they shift the operative temperature by at most 0.05 K in any hour (`approximations.mjs`, 72 rooms).

Sun, irradiance and the shading of each window are kept with the weather object, so pass the same object for every variant. EnergyPlus does more in its time: it calculates heat conduction in finer steps, and it includes the start of the program (0.2 s) and its output.

## The standard and the six changes

`method: "standard"` is EN ISO 52016-1 as written. `method: "calibrated"`, the default, changes it in six places:

1. exterior convection from the wind at the facade;
2. glazing transmission by angle of incidence;
3. transmitted sun on opaque surfaces only;
4. long-wave exchange with the sky over the square root of the sky view factor;
5. the sky view of a window reduced by reveal, overhang and fins;
6. interior convection from the temperature difference between surface and air.

## How well it agrees

| Against | as written | calibrated |
|---|---|---|
| ASHRAE Standard 140, 44 results in Denver, within range | 33 | 42 |
| EnergyPlus, 1,008 rooms in 14 climates, hourly operative temperature, RMSE | 0.70 to 0.77 K | 0.33 to 0.39 K |

The library gives the validated temperatures to within 0.001 K in every hour (`validate.mjs`, 432 rooms). Reports, scripts and limits: [validation/thermal](../../validation/thermal/README.md). These are comparisons between models, not with a measured room.

## What it does not do
- One zone. Neighbouring rooms are at the same temperature, there is no ground contact.
- Air change is an input. Air flow through windows is not calculated.
- Ideal heating and cooling, sensible only. It does not size plant. In offices with much glass the morning peak of cooling came out up to a quarter below EnergyPlus.
- No proof of compliance with any code. ISO and CEN have neither reviewed nor endorsed this package. The text of the standard is not part of it.

## Build and test
```
python3 engines/clima-thermal/build.py        # writes dist/ from shared/climamods.js and room/src/core.js
cd engines/clima-thermal && node --test
```

## Licence
MIT. Please cite as in [CITATION.cff](../../CITATION.cff).
