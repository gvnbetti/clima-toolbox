# Window diagnostic: why the app engine runs warm in the Standard 140 box

**Question.** With Room Clima's changes, the app engine overestimates overheating in the Standard 140 test box
(+9.1 % over 14 climates, Study 1) but slightly underestimates it in Room Clima's own rooms (Study 2). The earlier
explanation was that the box's windows are flush with the facade, so that EnergyPlus loses part of the transmitted sun
back out through them, while change 3 keeps all of it in the room. This diagnostic tests that explanation.

**Base cases.** The free-floating cases 600FF (light) and 900FF (heavy) in the 14 climates of the engine study, with
six window geometries (`diag_cases.py`):

| Window | Change from Standard 140 |
|---|---|
| Flush | none: two windows of 3 × 2 m, flush with the outer face, no frame |
| Reveal | glass behind a 0.3 m outer reveal (Room Clima's default glass setback) |
| Frame | 30 % of each opening an opaque frame (Room Clima's default), solar absorptance 0.6 |
| Reveal and frame | both, as Room Clima models a window |
| One window | one window of 3 × 2 m instead of two |
| Reveal and frame, frame absorbs no sun | frame solar absorptance 0, as in the room study (`room-types/ep_run.py`) |

EnergyPlus 25.2 (U.S. Department of Energy, 2025) models the reveal as shading surfaces around the glass and the frame
as an opaque subsurface with the window's U-value. The app engine models the reveal with the shading of `shading.js` of clima-thermal
and the frame as an opaque share of the window that transmits no sun. EnergyPlus also reports the sun transmitted
through the glass and the part of it absorbed at the inside faces of the opaque surfaces. All variants of the
engine (as written, changes 1 to 4 and 6 each alone, changes 1 to 5, all six) run on every case. Change 5 (the sky view of the window reduced by its
reveal, 22 December 2026) acts only on the windows behind a reveal.

**Results** (`results.md`, pooled over 14 climates and both cases):

| Window | Transmitted sun kept on opaque surfaces, EnergyPlus | Summer sun through the glass relative to flush, EnergyPlus / app | Effect of change 1 | Effect of change 3 | As written | All six changes |
|---|---|---|---|---|---|---|
| Flush, as Standard 140 | 96.4 % | 1.000 / 1.000 | +10.1 points | +2.2 points | +6.2 % (+0.40 K) | +8.9 % (+0.76 K) |
| Reveal | 96.4 % | 0.777 / 0.738 | +10.2 | +1.8 | −2.5 % (−0.29 K) | +7.0 % (+0.50 K) |
| Frame | 97.5 % | 0.700 / 0.700 | +10.0 | +1.7 | −3.0 % (−0.39 K) | +1.5 % (+0.05 K) |
| Reveal and frame | 97.5 % | 0.503 / 0.467 | +9.9 | +1.3 | −12.7 % (−0.94 K) | −0.8 % (−0.13 K) |
| One window | 98.2 % | 0.500 / 0.500 | +12.0 | +0.8 | +1.5 % (−0.01 K) | +7.7 % (+0.45 K) |
| Reveal and frame, frame absorbs no sun | 97.4 % | 0.503 / 0.467 | +10.6 | +1.3 | −6.0 % (−0.44 K) | +6.8 % (+0.37 K) |

Degree-hours above 26 °C, app against EnergyPlus; mean bias of the hourly air temperature in brackets. Summer: June to
August (all 14 climates lie in the northern hemisphere). Effects of a change: as written with that change, minus as
written, in percentage points of the overheating deviation.

**What this means.**
- The earlier explanation does not hold. EnergyPlus keeps 96 to 98 % of the transmitted sun on opaque surfaces in every
  geometry, flush windows included, so little leaves the room again. Change 3 raises overheating by only 1 to 2
  points, at most 0.2 K.
- The warm bias in the box comes mainly from change 1, wind-driven exterior convection. It raises overheating by 10 to
  12 points and the mean temperature by 0.47 to 0.75 K in every geometry. With a fixed coefficient of 20 W/m²K, the
  standard cools the outside surfaces as if every hour were windy; with the wind at the facade, calm sunny hours lose less heat.
- The window geometry shifts the starting point. Behind a reveal, the app lets 5 to 7 % less summer sun through the
  glass than EnergyPlus, so the standard as written runs cool there. With the window Room Clima models and a frame
  that absorbs no sun, as in the room study, the warm bias with all changes falls from +0.76 K to +0.37 K. The
  window geometry thus explains about half of the bias of the box; the rest comes from other
  differences between them (exposed faces, size, mass, gains and operation), which this diagnostic does not separate.
- Behind a reveal, change 5 adds 0.08 to 0.11 K to the warm bias of the box. The same change removes almost half of the cool bias in
  Room Clima's own rooms (`../room-types/`). The box is not used by the app.
- The app engine ignores sun absorbed on the outside of window frames. In the room study EnergyPlus ignores it too
  (frame solar absorptance 0.01), so the two agree there by assumption. With an absorptance of 0.6, EnergyPlus counts
  7 % more overheating in the box with Room Clima's windows.

**How to rerun.**
```
cd thermal/window-diagnostic
python3 diag_cases.py && python3 diag_ep.py && node diag_js.js && python3 diag_analyse.py
```
About 3 minutes on two cores, after the engine study's `cases.py`.

**Run.** 2 January 2027, release 0.32.0, with the convection inside calculated (change 6). It lowers the warm bias of the box by 0.05 to 0.18 K. Earlier results: `history/results_0.31.0.md` (fixed values inside) and `history/results_0.30.0.md` (wind of the weather station).

## References
<!-- refs: usdoe2025 -->

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation
