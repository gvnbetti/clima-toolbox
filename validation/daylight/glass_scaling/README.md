# Glass light transmittance: scaling from one glass

Room Clima simulates daylight with one glass (light transmittance τv 0.70 at normal incidence) and multiplies every
hourly illuminance by τv ÷ 0.70 for each glazing type, before computing the daylight readings. This check compares that
scaling with the same rooms simulated with each glass's own τv, using the same Radiance glass model (n = 1.52).

**Set.** Mannheim, Bologna, Dubai; office cellular room with 35 % and 65 % window, dwelling cellular room with 50 %
window; facing N, E, S, W; no fixed shading, no blinds; six glass types (double and triple, g 0.60, 0.45, 0.30). The
rays are the app's search settings and deterministic, so the differences come from the scaling alone. 180 cases (36 per
glass type; the reference glass, double g 0.45, is exact by construction).

**Run.** `python3 room/build.py`, then `node check.js` from this folder. Output in [results.txt](results.txt).

**Results** (scaled minus own τv, min to max over 36 cases per glass type):

| Glass | τv | Mean illuminance | Useful daylight score | UDA | sDA | Same EN 17037 level |
|---|---|---|---|---|---|---|
| Double, g 0.60 | 0.80 | −2.0 to −1.3 % | −0.3 to +0.6 points | −4.8 to +3.2 | −3.2 to 0.0 | 33 of 36 |
| Double, g 0.30 | 0.55 | +2.3 to +3.6 % | −0.6 to +0.6 | −1.6 to +3.2 | 0.0 to +4.7 | 35 of 36 |
| Triple, g 0.60 | 0.74 | −0.8 to −0.5 % | −0.1 to +0.2 | −1.6 to 0.0 | −1.6 to 0.0 | 36 of 36 |
| Triple, g 0.45 | 0.66 | +0.6 to +0.9 % | −0.2 to +0.1 | −1.6 to +1.5 | 0.0 to +1.6 | 36 of 36 |
| Triple, g 0.30 | 0.50 | +3.2 to +5.0 % | −0.6 to +1.0 | −1.6 to +6.3 | 0.0 to +3.2 | 35 of 36 |

ASE differs by at most 1.6 points. The larger single-case moves in UDA and sDA come from sensor points sitting at a
threshold.

**Not covered.** The Radiance glass model is a single pane. Double and triple units with coatings lose more light at
oblique angles than this model; that error is not measured here and makes all glass types somewhat optimistic for low
sun, triple glazing most.
