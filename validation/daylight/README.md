# Daylight

**What is checked.** Room Clima's daylight calculation (`room/src/core.js`, `Daylight` and `DaySweep`): useful daylight
illuminance (UDI; Nabil & Mardaljevic, 2005) over the floor and the occupied hours, without blinds and with blinds lowered as the app lowers them.
The reference is Radiance (Ward, 1994).

**Result in short.** Over 6 rooms and 6 climates (108 comparisons), the app's useful daylight is within 3.1 points of
Radiance in every case:
- without blinds, +1.0 points on average;
- with interior blinds, −0.3 points;
- with exterior blinds, −1.0 points.

What a blind costs in useful daylight matches too: interior −19.1 points in the app against −17.8 in Radiance, exterior
−35.4 against −33.4. Under the blind control of release 0.16.0, blinds are down in 20 to 79 % of office hours in
these rooms (about half on average).

Since 21 November 2026 the app takes its sun position from the calculation core shared with Macro and Micro Clima (NOAA
solar calculator) instead of its replica of gendaymtx's; Radiance keeps its own. The results above are from that code.

## The model of the app
- **Daylight coefficients** from a radiosity solution of the room's six surfaces, the wall reveals and the outdoor
  shading:
  - Reinhart sky patches MF:1 plus the ground, as Radiance (Bourgeois et al., 2008; Tregenza, 1987);
  - first arrival by stratified, cosine-weighted rays;
  - interreflection solved once per room.
- **Sky per hour:** Perez all-weather model (Perez et al., 1993) with the luminous efficacy of Perez et al. (1990), as Radiance's gendaymtx.
- **Direct sun:** an exact ray test from each sensor through the glazing.
- **Glazing:** the Radiance glass model (n = 1.52; Larson & Shakespeare, 1998).
- **Blinds** (decision of 20 November 2026). A lowered blind is a diffusing layer. It lets a small share of light pass
  straight through, in the sun's direction, and scatters the rest evenly:

| Blind | Through, straight | Through, scattered | Total | Reflectance |
|---|---|---|---|---|
| Exterior (venetian, 45°) | 0.01 | 0.09 | 0.10 | 0.3 (Radiance only) |
| Interior (white fabric, about 3 % open) | 0.03 | 0.22 | 0.25 | 0.6 (Radiance only) |

  The straight part reaches the room as through clear glass, only weaker. The scattered part is the light arriving at
  the blind: just outside the glass for an exterior blind (then through the glass's diffuse transmittance), just inside
  it for an interior blind. This light is re-emitted evenly from the glass. The app computes it with a second
  coefficient per window: the window as a uniform diffuse source, seen directly and through the room's
  interreflections. The angle dependence of real slats is not modelled: a venetian blind that sends light to the
  ceiling is represented by its average.
- **Hours with blinds down:** from a heated thermal run of a reference room with the same window, orientation and
  blind type (register `dl.blindRef`), under the app's blind control. Since release 0.16.0 the default lowers the
  blinds when the room air is above 23 °C and the sun on the window exceeds a threshold by facade (offices: 100 W/m²
  north and north-east/west, 150 W/m² elsewhere; `../blinds/`). DIN 4108-2 exactly (DIN, 2013; 150 and 200 W/m²) remains an
  option. The results below use the default.

## Base cases

| Item | Values |
|---|---|
| Rooms | cellular office 4.05 × 5 × 3 m, one window in a wall 0.35 m deep, glass 0.25 m from the outer face; window shares, facing and shading in the table below |
| Reflectances | floor 0.2, walls and inner reveals 0.5, ceiling 0.7, outer facade and outer reveals 0.3 |
| Glazing | normal light transmittance 0.70 (results scaled to 0.70 for the glazing 1.3 / 0.45) |
| Sensors | 63 points at 0.85 m, the app's own grid |
| Climates | the six bundled weather files, written to EPW by `weather/app_epw.js` |
| Hours | office hours, weekdays 07:00 to 18:00 |
| Metric | useful daylight: share of sensor-hours between 300 and 3,000 lx; also below 300 and above 3,000 lx |

| Room | Facing | Window share of the wall | Outdoor shading |
|---|---|---|---|
| S35 | south | 0.35 | none |
| S65 | south | 0.65 | none |
| W50 | west | 0.50 | none |
| N50 | north | 0.50 | none |
| S50-overhang | south | 0.50 | overhang 1.0 m |
| E50-frame | east | 0.50 | frame 0.5 m (overhang and fins) |

**Reference.** Radiance 6.0a (the binaries shipped with pyradiance 1.3.1; Lawrence Berkeley National Laboratory, n.d.) on the app's own geometry: every rectangle of the
room, reveals, facade and shading, with the same reflectances and sensors.
- **Daylight coefficients:** two-phase, from rfluxmtx with a Reinhart sky MF:4 and the ground, 6 ambient bounces and
  8,192 ambient divisions.
- **Skies:** gendaymtx (Perez) for each weather file.
- **Glass:** Radiance glass with the same normal transmittance.
- **Blinds:** a Radiance `trans` layer 3 cm outside or inside the glass, with the transmittances and reflectances of
  the table above.
- **Hours with blinds down:** those of the app.

## Results
Per room, climate and blind state: `results.md`. Summary:

| Blind | App minus Radiance, mean | Range | Mean absolute |
|---|---|---|---|
| none | +1.0 points | +0.2 to +2.3 | 1.0 |
| interior | −0.3 points | −3.4 to +1.8 | 1.0 |
| exterior | −1.1 points | −3.1 to +0.2 | 1.1 |

The reference itself varies a little from run to run, since Radiance samples the ambient light at random: two runs
of the unshaded rooms differ by 0.1 points of useful daylight on average, 0.3 at most.

**History.** On release 0.15.1, with the comfort-driven blinds (`history/results_0.15.1.md`), the differences were
+1.0, −0.5 and −0.9 points, within 3.1 points in every case. The run of 21 November 2026 (`history/results_21nov.md`), with blinds by the DIN 4108-2 thresholds, gave
+1.0, +0.3 and −0.9 points (within 2.9 points in every case). The run of 19 November 2026 (`history/`) used the earlier model of the app, which scaled the light of a
window with its blind down by the blind's transmittance. Against a fully diffusing Radiance blind it read 7.7 points
too low with blinds, and overstated what a blind costs in daylight, which biased recommendations against blinds. The
two-part model above replaced it on 20 November 2026.

## Limits
- Radiance and the app share the idealised blind (straight and scattered parts). The comparison tests the calculation,
  not how well a real venetian blind or fabric is represented by it.
- The interior blind's reflectance toward the room is in Radiance, not in the app; its effect is within the differences
  above.
- Two-phase Radiance spreads the sun over sky patches, while the app traces it exactly, so sun patches differ
  slightly. Both are within the tolerances above.
- The app is above Radiance in all 36 unshaded cases (+0.2 to +2.3 points) and has the smaller share above 3,000 lx
  in 82 of 108 cases. This points at the sun patch. Two-phase Radiance spreads the sun over sky patches, so the
  reference is weakest exactly there; a reference that traces the sun separately (five-phase) would settle it.
- One room type: a cellular office of one size and wall depth, at office hours. Corner rooms, dwellings, other room
  sizes and residential hours are not compared.
- Only useful daylight is compared. The EN 17037 levels, sDA and ASE that the app also reports, and the electric
  lighting it estimates from hourly illuminance, are not; nor is illuminance sensor by sensor.
- No measured rooms.

## How to rerun
```
node weather/app_epw.js
cd daylight && node dump.js && python3 run.py && python3 analyse.py
```
`run.py` needs the Radiance programs, for example from `pip install pyradiance` (rfluxmtx, gendaymtx, dctimestep, rmtxop, epw2wea); `RADIANCE_BIN` points to
them. About 40 minutes on two cores.

**Run.** 2 January 2027, release 0.32.0. The convection inside moves single values by a few tenths of a point (`history/results_0.31.0.md`). On 1 January, release 0.31.0, the wind at the facade moves single values by a few tenths of a point (`history/results_0.30.0.md`). Against the run of 29 November 2026 (release 0.16.0) single values move by a few tenths of a point, because the blinds come down in slightly different hours; the
averages are the same.

## References
<!-- refs: nabil2005 ward1994 bourgeois2008 tregenza1987 perez1993 perez1990 larson1998 din4108 pyradiance -->

Bourgeois, D., Reinhart, C. F., & Ward, G. (2008). Standard daylight coefficient model for dynamic daylighting simulations. *Building Research & Information, 36*(1), 68–82. https://doi.org/10.1080/09613210701446325

DIN. (2013). *DIN 4108-2:2013-02 Wärmeschutz und Energie-Einsparung in Gebäuden: Teil 2: Mindestanforderungen an den Wärmeschutz*. Beuth.

Larson, G. W., & Shakespeare, R. (1998). *Rendering with Radiance: The art and science of lighting visualization*. Morgan Kaufmann.

Lawrence Berkeley National Laboratory. (n.d.). *pyradiance: Python interface for Radiance* (Version 1.3.1) [Computer software]. https://github.com/LBNL-ETA/pyradiance

Nabil, A., & Mardaljevic, J. (2005). Useful daylight illuminance: A new paradigm for assessing daylight in buildings. *Lighting Research & Technology, 37*(1), 41–57. https://doi.org/10.1191/1365782805li128oa

Perez, R., Ineichen, P., Seals, R., Michalsky, J., & Stewart, R. (1990). Modeling daylight availability and irradiance components from direct and global irradiance. *Solar Energy, 44*(5), 271–289. https://doi.org/10.1016/0038-092X(90)90055-H

Perez, R., Seals, R., & Michalsky, J. (1993). All-weather model for sky luminance distribution: Preliminary configuration and validation. *Solar Energy, 50*(3), 235–245. https://doi.org/10.1016/0038-092X(93)90017-I

Tregenza, P. R. (1987). Subdivision of the sky hemisphere for luminance measurements. *Lighting Research & Technology, 19*(1), 13–14. https://doi.org/10.1177/096032718701900103

Ward, G. J. (1994). The RADIANCE lighting simulation and rendering system. In *Proceedings of the 21st Annual Conference on Computer Graphics and Interactive Techniques (SIGGRAPH '94)* (pp. 459–472). ACM. https://doi.org/10.1145/192161.192286
