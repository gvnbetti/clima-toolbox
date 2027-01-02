# Room Clima: method

## What it is for
Exploring and comparing room and facade designs at concept stage.

The user defines a room type (dwelling, office or classroom), its dimensions, orientation and position in the building
(single facade, corner or corner beneath the roof), and the design options to compare. The building is a rectangle turned from
true north by one angle, in steps of 1° from −45° to 45°; each of its four sides and four corners can be left out. Sun, daylight
and solar gains are calculated for the exact direction of each facade.

These include window size, glazing, fixed shading, blinds, thermal mass, insulation, natural ventilation, ceiling fans
and, where needed, a chilled ceiling.

For each combination, Room Clima calculates overheating, delivered energy, daylight and whole-life carbon. It evaluates
the results against fixed performance targets, ranks the designs, and recommends one that is close to the best and suffers
least when the room is used differently from the plan. The recommendation is also tested under future warming.

The result is a shortlist of facade and room configurations that meet the requirements, together with an explanation
of why they perform as they do.

**A transparent register of assumptions.** Every constant used by the app is defined in one place,
`room/src/register.js`, with its unit, source and status. Each entry is classified as one of four types:

- **Standard:** taken directly from the text of the named standard.
- **Secondary:** taken from a secondary source, pending replacement with the original standard text.
- **Decision:** a documented modelling choice made specifically for this app, with its date.
- **Assumption:** a typical value without a binding source, with the reason why it stays one.

The complete register is available under "Method and limits" in the app. This page explains how the different
calculation modules work together.

## Thermal model
The thermal engine calculates the room's hourly heat balance, taking account of solar gains, internal loads, heat
transfer through the building elements, ventilation and heating or cooling systems.

| Part | Method | Source / validation |
|---|---|---|
| Weather files with several records per hour | Averaged to hourly values. The app says so under the file's name. | Shared core; validation/climate-reading/ |
| Room heat balance | A model based on the hourly method of EN ISO 52016-1, but not an implementation of the standard: six changes bring it closer to EnergyPlus (see Room settings). A library of its own, [clima-thermal](https://github.com/gvnbetti/clima-thermal). Single thermal zone and calculation nodes for each building element. | EN ISO 52016-1 (ISO, 2017); validation against ASHRAE Standard 140 (ASHRAE, 2020a) and EnergyPlus (Crawley et al., 2001) |
| Run-up | Before the year, 1 January is repeated, at least 6 and at most 25 times, until the daily maximum and minimum of air and operative temperature change by no more than 0.4 K between repetitions. This is the warm-up of EnergyPlus, so that both start the year in the same state. | U.S. Department of Energy (2025); validation/thermal/ |
| Sun position | NOAA solar calculator at the middle of each hour, from the calculation core shared with Macro and Micro Clima. Used by the thermal and the daylight model alike. | NOAA Global Monitoring Laboratory (n.d.); Meeus (1998); shared core; validation/climate-reading/ |
| Solar radiation on the facade | Perez 1990 transposition model, with ground albedo of 0.2. | Perez et al. (1990); shared core with Macro Clima; validation/climate-reading/ |
| Shading | Hourly calculation of the sunlit fraction of the glazing, accounting for overhangs, fins, frames and window reveals. Uses the same geometry as the daylight model. | Geometric calculation; validation/thermal/room-types/ |
| Room settings | Six changes to EN ISO 52016-1: exterior convective heat transfer from the wind at the facade, using the DOE-2 correlation (the wind of the weather station reduced to a suburb and to the height of the room, with the coefficients for the wind at the surface of Booten et al., 2012, as in EnergyPlus); glazing transmission adjusted for angle of incidence, with the curve of clear double glazing (two panes of 3 mm) for every glazing; transmitted solar radiation distributed over opaque internal surfaces only; long-wave exchange with the sky over the square root of the sky view factor, as in EnergyPlus; the sky view of a window reduced by its reveal, overhang and fins, as in EnergyPlus; convection on the inner surfaces calculated every hour from the temperature difference between surface and air instead of fixed values. | U.S. Department of Energy (2024); ASHRAE (2017); Walton (1983); Alamdari and Hammond (1983); modelling decisions; validation/thermal/README.md |
| Internal gains and schedules | DIN 4108-2, clause 8.4.2: 100 Wh/m² per day for residential spaces and 144 Wh/m² per day for non-residential spaces. Used for comfort, for the question whether a room needs cooling and for the design cooling load. Energy uses the same gains outside Germany. For projects in Germany, energy comes from a run of its own with the gains of DIN V 18599-10 (DIN, 2018): 73 Wh/m² per day in offices, 120 in classrooms, 90 in dwellings, spread over the same hours. Half of the gains go to the air and half to the surfaces as radiation; the check after DIN 4108-2 counts them all to the air, as the standard says. | DIN 4108-2 (DIN, 2013); DIN V 18599-10 (DIN, 2018); validation/thermal/din-weather/ |
| Heating and cooling | Ideal heating and cooling. Delivered energy for heating uses the heat pump efficiency set in the inputs. Cooling energy and moisture removal are counted only in rooms that need cooling, that is, where the room without cooling fails DIN 4108-2 or is above the comfort band for more than the allowed share of occupied hours; the cooled run of a room that needs no cooling is used for its loads only. Cooling is classed by the design cooling load, the peak exceeded in 1% of the occupied cooling hours: no cooling, up to 30, up to 50, up to 100 and above 100 W/m² of floor, typically a cooled slab (water about 18 °C), a chilled ceiling (16 °C), chilled beams or fan coils, and air conditioning. Each class has its own seasonal efficiency for cooling and moisture removal (COP 6, 5, 4 and 3), since warmer chilled water raises chiller efficiency and allows free cooling, and its own dew-point limit for moisture removal (17 °C, 15 °C, otherwise 12 g/kg). The values are assumptions in the register. | Levine et al. (2007); Jiang (n.d.); register: cool.class |
| Ventilation through windows | Hourly airflow calculated using the EN 16798-7 single-sided ventilation method, based on effective opening area, sash height and indoor-outdoor temperature difference. Wind is not credited because site-specific wind conditions are unknown at concept stage. The method is therefore deliberately conservative. The openable area is a standard sash of 0.6 × 1.5 m for a facade 2.7 m wide, scaled by the facade width (1.35 m² for a 4.05 m room), or the window itself where it is smaller; the opening height is 1.5 m, or the window height where lower. The same sash serves tilt windows (17% of it free at 10°) and fully opened windows, by day and at night. It does not grow with the window, since a large glazed facade is subdivided and only part of it opens. | EN 16798-7 (CEN, 2017) |
| Window ventilation control | Day ventilation opens when room air temperature exceeds 23 °C, outdoor temperature is at least 1 K lower and at least 12 °C. Night ventilation operates after a warm day, when operative temperature exceeded 24 °C during the last occupied period and the room is at least 2 K warmer than outside. Airflow is reduced to prevent the room from falling below the heating setpoint plus 2 K. In the cooled run windows and cooling take turns: a window opens only when the room dew point, with the air it lets in and the moisture gains, stays below the chilled-ceiling water temperature minus 1 K (15 °C); when the room still needs cooling the window is shut and the room is cooled. | App control rules; register: cool.class |
| Workplace ventilation checks | Office configurations are additionally checked against ASR A3.6, including single-sided room depth, opening area per person and purge ventilation openings. | ASR A3.6 (Ausschuss für Arbeitsstätten, 2012) |
| Cold window in winter | At the winter design temperature, the coldest 0.4% of hours of the weather file, the inner surface of the window is estimated as the heating setpoint minus U × 0.13 m²K/W × (setpoint − outdoor temperature). When it is more than 4.2 K below the setpoint, occupants near the window may feel the cold surface and a downdraught. A glazing that fails is neither searched nor recommended (a strict rule, since release 0.18.0); it can still be chosen by hand on the glazing switch, and the room card and facade tab then warn. If no glazing allowed passes, the one with the lowest U is used, with the warning. The check is not one of the targets and does not change the score. The rule is the Passive House comfort criterion in its original, cautious form; PHPP 10 refines it by window size. | Passive House Institute (n.d.); ISO 7730 (ISO, 2005); register: comfort.coldWin |
| Blinds | Two controls, chosen in the inputs. By orientation (the default): exterior and interior blinds are lowered when the room air is above 23 °C and the solar radiation on the window exceeds the threshold of its facade. Non-residential: 100 W/m² facing north, 100 W/m² on north-east and north-west, 150 W/m² elsewhere. Residential: 100, 150 and 200 W/m². South of the Tropic of Capricorn south takes the north values; between the tropics north and south both take them, the diagonals the middle value, east and west the highest. A facade of a turned building takes the values of the nearest of the eight directions. The thresholds are below those of DIN 4108-2 so that north facades are shaded too: with the standard's values, north rooms overheated by a third to a half more in temperate climates (validation/blinds/). DIN 4108-2 exactly: blinds are lowered when solar radiation on the window exceeds the threshold of clause 8.4.2 j, whatever the room temperature. The DIN 4108-2 check always uses the standard's thresholds. Solar reduction factors (F_C) follow Table 7. The same operating hours are used in the daylight calculation. | DIN 4108-2, Table 7 (DIN, 2013); validation/blinds/ |
| Ceiling fans and chilled ceilings | Fans operate during occupied hours above 25 °C operative temperature, increasing the upper comfort limit by 1.8 K, based on the EN 16798-1 air-speed allowance at 0.9 m/s. Chilled ceilings are sized using product performance data (EN 14240 rating), up to 75 W/m² of floor area at a 10 K temperature difference, with 16 °C water and a 1 K dew-point margin. | EN 16798-1 (CEN, 2019); EN 14240 (CEN, 2004); product data |

## Comfort and the German summer check
Room Clima evaluates thermal comfort using several approaches. This allows the results to be interpreted against
international comfort standards as well as the specific requirements of German building regulations.

| Model | Comfort band | Status |
|---|---|---|
| EN 16798-1 adaptive (CEN, 2019) | t = 0.33 t<sub>rm</sub> + 18.8, categories I to III, using an exponential running mean with alpha 0.8. | Secondary |
| ASHRAE 55 adaptive (ASHRAE, 2020b; de Dear & Brager, 1998) | t = 0.31 t<sub>pma</sub> + 17.8, with 80% and 90% acceptability, using a seven-day prevailing mean. | Secondary |
| National annex of DIN EN 16798-1, Germany (DIN, 2022) | 22 to 26 °C, with a slope of 0.25 between hourly mean outdoor temperatures of 16 and 32 °C and category-dependent tolerance. | Secondary |
| Cooled rooms | Fixed upper comfort limits based on EN 16798-1 design values, with ASHRAE 55 limits following an app-specific modelling decision. | Secondary and decision |

Overheating is measured as degree-hours above the applicable comfort band during occupied hours. Up to 5% of occupied
hours above the band is accepted without cooling, following the informative guidance in EN 15251 (CEN, 2007).

For Germany, Room Clima also performs the summer overheating assessment according to DIN 4108-2 (DIN, 2013). This calculation uses
the standard's prescribed conditions, including schedules, internal gains, air change rates, blind operation,
reference temperatures for summer climate regions A, B and C, and the applicable limits of 1,200 or 500 K·h/a.

The standard names the test reference years of 2011 for the proof: Rostock, Potsdam and Mannheim for regions A, B and C (Bundesinstitut für Bau-, Stadt- und
Raumforschung, 2011). With any other weather file the result is an estimate, and the app says so. In a comparison with 160 designs per use, the typical-year file
of Mannheim gave the same verdict as the test reference year for 97 to 99 % of the designs, Berlin-Tegel for 91 to 95 %: see
[the check on the weather of the standard](../../validation/thermal/din-weather/).

The text of DIN 4108-2 is not included in this repository.

## Daylight
Room Clima calculates climate-based daylight in the room directly in the browser. The implementation is in the first
part of `room/src/core.js`.

The method combines a radiosity solution for the six room surfaces with hourly sky conditions, direct solar radiation
and glazing properties.

**Sky and daylight coefficients.** Daylight coefficients are calculated using a radiosity solution of the six room
surfaces. The sky and ground are represented by Reinhart sky patches (MF:2), following the approach used by Radiance (Bourgeois et al.,
2008; Tregenza, 1987).

**Sky conditions.** The sky is recalculated for each hour using the Perez all-weather sky model (Perez et al., 1993) and the luminous
efficacy model of Perez et al. (1990). The implementation reproduces the approach of Radiance's gendaymtx (Ward, 1994); the sun position comes from the shared
calculation core, as in the thermal model.

**Direct sunlight.** Direct solar radiation is calculated using an exact ray test from each sensor point through the
glazing. Glazing transmission follows the Radiance glass model (Larson & Shakespeare, 1998).

**Light transmittance of the glass.** The daylight model simulates one glass only, with a light transmittance (τv) of
0.70 at normal incidence. For each glazing option, every hourly illuminance at every sensor point is multiplied by one
fixed factor, τv ÷ 0.70, and the daylight readings (useful daylight, EN 17037 levels, sDA, ASE) are then computed from
these scaled hourly values. Scaling the hourly values rather than the readings matters because the readings count
hours above or below fixed illuminance thresholds. τv is not an input of its own: it follows from the glazing (double
or triple) and the g value chosen. The values are typical for such glazing, not product data (register entry `dl.tv`).

| Glazing | g 0.60 | g 0.45 | g 0.30 |
|---|---|---|---|
| Double, U 1.3 W/m²K | 0.80 | 0.70 | 0.55 |
| Triple, U 0.8 W/m²K | 0.74 | 0.66 | 0.50 |

*τv at normal incidence (0°).*

The scaled glass keeps the angle dependence of the 0.70 glass: a clearer glass loses slightly too much light at oblique
angles, a darker glass slightly too little. Against the same rooms simulated with each glass's own τv (3 climates,
offices and dwellings, 4 orientations, 180 cases), mean illuminance differs by −2 to +5 %, the useful daylight score by
at most 1 percentage point, and the EN 17037 level by one step in 5 cases. Readings that count floor area above a
threshold (UDA, sDA) move by up to 6 points in single cases, where sensor points sit at the threshold. The check is in
[validation/daylight/glass_scaling/](../../validation/daylight/glass_scaling/). A second error is not measured: the glass
model describes a single pane, while double and triple units with coatings lose more light at oblique angles, so all
glass types are somewhat optimistic for low sun, triple glazing most.

These errors are acceptable for a comparison of options at an early design stage. They are smaller than the model's own
difference from Radiance (useful daylight +0.1 to +2.3 points without blinds, mean +1.0), smaller than the spread of τv
between real products with the same g value, and small next to the differences between the options compared. Once a
glass product is chosen, a detailed daylight simulation should use its own τv and angle data.

**Blinds.** Venetian blinds are represented as a two-part optical layer, following a modelling decision dated
20 November 2026. A small proportion of light passes directly through, while the remainder is scattered evenly.

- Exterior blinds: total transmission 0.10, of which 0.01 passes directly through.
- Interior blinds: total transmission 0.25, of which 0.03 passes directly through, with a reflectance of 0.6.

The angular behaviour of individual slats is not modelled.

**Useful daylight.** Useful daylight (Nabil & Mardaljevic, 2005) is expressed as the share of floor area and occupied hours within the following
illuminance ranges:

- Non-residential: 300 to 3,000 lx.
- Residential: 100 to 2,000 lx.

The coloured floor of the 3D room shows the same measure point by point, with the blinds as operated.

The corresponding EN 17037 daylight levels (CEN, 2018) are also reported.

**Electric lighting.** Where daylight falls below the target illuminance, supplementary LED lighting is estimated at
6 W/m², providing 500 lx in offices and 300 lx in classrooms.

**Validation.** The daylight calculation has been checked against Radiance using six room configurations, six climates
and three blind conditions. Results are documented in [validation/daylight/](../../validation/daylight/).

## Design options and search
**Wall insulation.** Three levels are searched, in every climate:

| Level | Wall | Roof (rooms beneath the roof) | Basis |
|---|--:|--:|---|
| Legal level, new building in Germany | 0.28 W/m²K | 0.20 W/m²K | GModG (until July 2026 GEG), Annex 1: reference building. For non-residential buildings Annex 3 also sets 0.28 as the highest mean of the opaque parts (rooms heated to 19 °C or more). |
| In between | 0.21 W/m²K | 0.17 W/m²K | middle of the two |
| Passive House | 0.15 W/m²K | 0.15 W/m²K | Passive House Institute, limit for opaque parts in the cool temperate climate |

For homes, 0.28 is not a limit for each wall: the law limits the building as a whole. Until release 0.22.0 the levels were 0.24, 0.15 and 0.10
(roofs 0.20, 0.12 and 0.08). The insulation thickness for the embodied carbon is 12, 16 and 23 cm, from 0.035 W/mK × (1/U − 0.17 m²K/W).

**Search strategy.** Not every design is simulated. The search starts with designs spread over all combinations, varies the best trade-offs of daylight, overheating and energy, and then tries every single change of each of them until nothing better
is found. Trade-offs far from the targets are not followed. A last step looks for the lowest carbon. In five test cases 7 to 10 % of all designs were simulated, and the best one was always among them. [How the design search works](room-clima-search.md) shows each step with a real search, also the one for finer window sizes in steps of 5 %.

**Time of a run.** Before a run the app shows how long it will take, as a range. It counts the rooms, directions and window variants, takes the usual number of designs per room (900 in Germany, 1,300 elsewhere) and the speed of
this device from a short test. The real number of designs is known only after the search: in the runs timed it lay between 380 and 2,050 per room.

## Scores and recommendation
Room Clima evaluates design alternatives against fixed performance targets. Scores are measured against these targets,
never relative to the best or worst option in a particular run.

**Performance scores.**

- Daylight: based on the share of useful daylight within the specified illuminance range.
- Comfort: scores 1 when there is no overheating and 0.5 at the overheating limit.
- Energy: scores 1 at or below the target and 0.5 at the performance limit.

**Daylight and energy targets** (since release 0.25.0).

| Use | Daylight: sufficient (the target) / good / very good, useful daylight | Energy: target / limit, delivered electricity |
|---|---|---|
| Offices, schools | 40 / 60 / 70 % | 10 / 25 kWh/m²a; offices in Germany 12 / 27 |
| Dwellings | 60 / 70 / 80 % | 6 / 15 kWh/m²a |

The daylight steps were set after a comparison with EN 17037 in 32,400 rooms: in offices and schools they lie close to the median of rooms at its minimum, medium and high level. Dwellings have a wider useful range and
therefore higher steps. The energy values are our own proposal for temperate climates, without a published source; in hot climates cooling alone can exceed the limit. Offices in Germany have a scale of their own (since 1 January 2027): their energy is computed with the lower internal gains of DIN V 18599-10, and needs about 1 to 2 kWh/m²a more. Both can be changed in the app. Details are in the
[targets study](../../validation/targets/README.md).

**Best as planned.** Designs that meet every target come first, ranked by their overall score. The first of them is the best design as planned: the best if
the room is used exactly as assumed. Where scores differ by no more than 0.01, the design with lower whole-life carbon takes priority. If no design meets every target,
the closest one is taken, by its largest weighted shortfall. The minimum daylight requirement and the DIN 4108-2 summer assessment are never traded against
other targets.

**Priorities.** The user can weight the score (balanced, daylight, comfort or energy first) or choose Lowest overall carbon. Then the designs that meet every target are ranked by their
whole-life carbon over the study period, embodied and operational.

**Robust choice.** The best design as planned is recommended if it also holds when the room is used differently from the plan (decision of 1 January 2027). If a room fails one of the cases below, the designs near the best are tested too, and
the one that suffers least is recommended (since release 0.24.0). With several rooms, the best designs are kept only if every room passes, because glass, insulation and mass are chosen for the whole building.

1. *Candidates:* designs with the same target status and a score at most 5 % below the best as planned; under Lowest overall carbon, at most 5 % more carbon. The
   allowance can be set to 0 (off), 3, 5, 10 or 15 % under Reading.
2. *Cases:* each candidate is assessed for a year without cooling, with one change at a time: no night ventilation; blinds never lowered; 30 % more internal
   heat. The first two equal other designs of the search; their results are reused where the search simulated them, the rest is simulated.
3. *Worst case:* the hardest case, measured against the comfort target: the larger of degree-hours against their limit and hours above the band against the share
   accepted. The design with the mildest worst case is recommended. Worst cases less than 10 % apart, or less than 0.5 % of the occupied hours when 5 % are accepted, count
   as equal. Then the best as planned is kept if it is among them, else the design with the least whole-life carbon.
4. *Whole building:* glass, insulation and mass are chosen once, for the mildest worst case on average over all rooms, among the choices that keep every
   room within the allowance.

At most 60 candidates per facade are tested: grouped by the building-wide measures and by night ventilation, from each group in turn the one with the least
overheating as planned. They are fixed when the search and the DIN 4108-2 checks are finished, so the recommendation does not move afterwards.

The app names what a room depends on, for example "Depends on night ventilation", and says so when no design near the best passes every case. The best as planned stays
available on each facade. In Suggest optimum the same choice is made within the choices the user has fixed, for this room alone. A design changed by hand is only tested.
The robust choice is not made in climates that need cooling, nor where the best as planned misses the comfort target; there the best as planned is recommended.

Why the choice is made this way, and what was tried before: [how the recommendation was developed](room-clima-decisions.md).

**Exploring every design.** Below each room, a chart with parallel axes shows every design the search simulated, one line each, coloured by daylight, overheating, energy or carbon. The idea follows
Design Explorer (CORE studio, Thornton Tomasetti). Ranges set on the axes and choices left out limit what the chart and the six drawings below it show. They do not change the recommendation. The lines of one
choice spread within a band, sorted by the result that colours them; the position inside the band has no other meaning.

**States of a facade.** Since release 0.20.0, what a facade tab shows can be saved as a state, to test
constraints of the project on the same run (no ceiling fans, no night ventilation, a cooling limit). A state is one of two
kinds. An optimised state records the choices fixed in Suggest optimum and the cooling limit; the other measures are
set by the robust choice under the chosen priority, and are found again when the priority changes. A manual state records every
switch; when the priority changes it keeps its design and is only scored again. Optimum, the recommended design, is always
the first state. One state per facade is starred and shown on the Overview's room card. The states of a facade are
compared in a table (daylight, overheating, energy, carbon, cooling, the DIN 4108-2 check, with the difference from
Optimum) and in a chart of daylight against overheating. The report says at the top that it is generated automatically, and links to Room Clima with the settings of the run, so that the simulation can be repeated; a weather file of your own is not in the link and has to be opened again. A saved results file contains it, with all settings. It starts with the inputs, the recommended design and the verdict, and is saved as a PDF through the print window of the browser. A small table per facade shows what the other priorities would recommend, each with its room in 3D. The report then gives, facade by facade, the comparison and the
design of every state. States are kept in the results file.

**Recommendations for the room type.** The Overview gathers what the facades of one room type have in common. Each
facade starts from its recommended design under the chosen priority. States saved on a facade tab, choices fixed in
Suggest optimum and changes made by hand record constraints of the project; the room cards show the starred state, but
they do not change the recommendations (since release 0.19.0). For every facade measure (window size,
fixed shading, blinds, day and night ventilation, fans) and every option tested, the same design with only that
option changed is simulated. At each facade the option counts when the recommended design uses it, or when it differs from the option used by less than
the small differences (3 daylight points, 100 K·h/a overheating, 1 kWh/m²a energy). It counts as a large cost at five
times those differences or more. Each facade counts equally.

- Counts at every facade: recommended at every facade.
- Counts at more than 60% of the facades: recommended at most facades; the other facades are named, with the option
  their design uses and what the recommended one would cost there.
- Otherwise: adapt by facade, grouped by the option each facade uses.
- A large cost at every facade, or at more than 60% of them, for an option no design uses: avoid.
- No option changes the result beyond the small differences at any facade: the choice is free.

Measures that stand in for each other (ventilation by day or at night, blinds or fixed shading) are tested together
by removing both. Glass, insulation and mass stay chosen once for the whole building, over every room type tested; the
Overview names the facades where another option would score higher, and by how much. Where the option replaced matters when the room is used
differently, the card gives that worst case too.

**Design packages.** For each facade, the app can propose up to five additional design packages. These differ from the
recommended option in at least two design measures, allowing users to explore meaningful alternatives rather than
minor variations.

## Scenarios
The recommended design and its alternative packages are tested under further conditions.

**Future climate.** The designs are evaluated under +2 °C of global warming. A file that already holds a future climate, made in
Clima Morph, is not warmed a second time, and this test is left out. The adjustment follows the shared [future-climate method](climate-scenarios.md).

**Poor operation.** Only where the robust choice is switched off or not made: blinds are lowered every other day, and windows remain closed at night.

For each scenario the app states whether the recommended design still meets the comfort limit, and whether it remains the best of the shortlist. These scenarios
inform; they do not change the recommendation.

## Carbon
Whole-life carbon is calculated separately from the thermal and daylight models, using the materials, quantities,
replacement cycles and operational energy associated with each design.

See the dedicated [Room Clima carbon method](room-clima-carbon.md) for the system boundaries, data sources,
calculation approach and assumptions.

## Assumptions
**A single, empty room.** The model represents one rectangular room without internal partitions or furniture. Floors,
ceilings and internal partitions are cut at their mid-plane and do not exchange heat with adjacent rooms. Neighbouring
spaces are assumed to be at the same temperature.

**Fixed occupant behaviour.** Windows, blinds, ceiling fans and night ventilation operate according to predefined
thresholds. These rules apply consistently across the simulations. The robust choice tests how much the
results depend on it.

**Conservative natural ventilation.** Window ventilation is driven by temperature differences only. Wind could
increase airflow, but is not included because reliable site-specific wind conditions are not available at concept
stage.

**Ideal heating and cooling.** Heating and cooling are assumed to be delivered ideally through all-electric heat pumps.
Delivered energy and associated operational carbon are calculated from the corresponding system efficiencies.

## Limits
**Thermal model accuracy.** In the app's own rooms hourly temperatures agree with EnergyPlus within 0.39 K (RMSE) and on average within 0.05 K, and the two rank
designs alike. Overheating is slightly optimistic in mild climates (Mannheim −3 %, San Francisco −15 % degree-hours above 26 °C). A result just under a comfort or
DIN 4108-2 limit is a close call. In the ASHRAE Standard 140 test box 42 of 44 results lie within the range of the reference programs.

**Wind at the facade.** The wind is that of a suburb, near the ground. Upper floors, open country and city centres have another wind. More wind cools the facade more in summer and in winter.

**Close designs.** The best designs of a facade often differ by less than the accuracy of the model, most of all in mild climates, and whether they meet the comfort target can depend on
how fast windows and blinds react. The robust choice is the answer to this for the recommended design; among the other designs shown, small differences should not decide.

**Robust choice.** The cases are extremes or assumptions, and only one happens at a time. The absolute size of a worst case is less certain than the order of the designs. It was tested for facades in Mannheim, Bologna and San Francisco. It is not made in climates that need cooling (among the built-in ones Phoenix, Dubai and Ho Chi Minh City), so it says nothing about hot climates.

**Blinds.** Venetian blinds are represented as a diffusing optical layer in the daylight calculation. The
angle-dependent behaviour of individual slats is not modelled.

**Glass light transmittance.** One glass (τv 0.70) is simulated and scaled to the other glazing types; the τv values
are typical, not product data, and the angle dependence is that of a single pane (see Daylight).

**Energy in Germany.** The gains of DIN V 18599-10 count people and equipment. The heat of the lights, which that standard adds separately, is left out, so heating comes out somewhat high
in offices and classrooms. Hours and days of use are those of DIN 4108-2: a classroom is used on every weekday until 18:00 instead of 200 days until 15:00. The result is no energy certificate.

**German summer assessment.** The DIN 4108-2 assessment is an estimate when performed using a weather file other than
the official test reference year for the relevant climate region.

**Glare and views.** The daylight assessment does not evaluate visual glare, view quality or the relationship between
daylight and the outside view.

## Validation
The calculation modules have been checked against established simulation tools, reference methods and test cases.

| Part | Validation reference |
|---|---|
| Thermal engine | ASHRAE Standard 140 and EnergyPlus, across 14 climates; the standard as written and each change on its own. [validation/thermal/engine/](../../validation/thermal/engine/) |
| Room configurations | Comparison with EnergyPlus: 432 rooms in the six climates where the settings were chosen, 576 in eight others, held out for four of the six changes. [validation/thermal/room-types/](../../validation/thermal/room-types/) |
| Cooling | Need, design load and capacity class against EnergyPlus, 432 rooms: need −3 %, same class in 94 % of rooms. [validation/thermal/cooling/](../../validation/thermal/cooling/) |
| Search | Against the simulation of every design, five facades in three climates: the best design found in 35 of 35 tests. [validation/search/](../../validation/search/) |
| Near-best designs | The ten best designs of five facades in EnergyPlus with its own window and blind control. [validation/thermal/near-optimal/](../../validation/thermal/near-optimal/) |
| Robust choice | Against a test of every design near the best, and in EnergyPlus, five facades in three climates. [validation/robustness/](../../validation/robustness/) |
| Daylight and blinds | Comparison with Radiance. [validation/daylight/](../../validation/daylight/) |
| Glass light transmittance | Scaling from one glass against each glass simulated with its own τv, 180 cases. [validation/daylight/glass_scaling/](../../validation/daylight/glass_scaling/) |
| Future climate and urban heat island | Reference climate data and independent model implementations. [validation/future-climate/](../../validation/future-climate/), [validation/urban-heat-island/](../../validation/urban-heat-island/) |

These comparisons assess the implementation of the models and their agreement with established reference tools. They
do not replace validation against measured performance in occupied buildings.

## Sources that are not available
Checked on 30 December 2026. The values concerned stay as they are.

- **CIBSE TM65.4,** embodied carbon of cooling systems: the quantity estimates by class stay.
- **An embodied-carbon dataset for windows, walls and thermal mass:** the generic values stay until project LCA data replace them.
- **Three known buildings** with measured or certified performance: Room Clima is compared with other models, not with buildings.

## References
<!-- refs: iso52016 alamdari1983 booten2012 ashraeF2017 ashrae140 crawley2001 usdoe2025 noaa meeus1998 perez1990 usdoe2024 din4108 cen16798_7 asr36 cen16798_1 cen14240 ashrae55 dedear1998 dinNA din18599_10 cen15251 bbsr2011 bourgeois2008 tregenza1987 perez1993 ward1994 larson1998 nabil2005 cen17037 walton1983 levine2007 jiang_iea phi_wincomfort iso7730 -->

Alamdari, F., & Hammond, G. P. (1983). Improved data correlations for buoyancy-driven convection in rooms. *Building Services Engineering Research and Technology, 4*(3), 106–112. https://doi.org/10.1177/014362448300400304

ASHRAE. (2017). *ASHRAE handbook: Fundamentals* (SI ed.), chapter 15, Fenestration. American Society of Heating, Refrigerating and Air-Conditioning Engineers. https://handbook.ashrae.org/handbooks/F17/SI/f17_ch15/f17_ch15_si.aspx

ASHRAE. (2020a). *ANSI/ASHRAE Standard 140-2020: Method of test for evaluating building performance simulation software*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

ASHRAE. (2020b). *ANSI/ASHRAE Standard 55-2020: Thermal environmental conditions for human occupancy*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Ausschuss für Arbeitsstätten. (2012). *Technische Regeln für Arbeitsstätten: Lüftung (ASR A3.6)* (GMBl 2012, S. 92; zuletzt geändert GMBl 2018, S. 474). Bundesanstalt für Arbeitsschutz und Arbeitsmedizin.

Booten, C., Kruis, N., & Christensen, C. (2012). *Identifying and resolving issues in EnergyPlus and DOE-2 window heat transfer calculations* (NREL/TP-5500-55787). National Renewable Energy Laboratory.

Bourgeois, D., Reinhart, C. F., & Ward, G. (2008). Standard daylight coefficient model for dynamic daylighting simulations. *Building Research & Information, 36*(1), 68–82. https://doi.org/10.1080/09613210701446325

Bundesinstitut für Bau-, Stadt- und Raumforschung. (2011). *Aktualisierte und erweiterte Testreferenzjahre von Deutschland für mittlere und extreme Witterungsverhältnisse*. BBSR; Deutscher Wetterdienst.

CEN. (2004). *EN 14240:2004 Ventilation for buildings: Chilled ceilings: Testing and rating*. European Committee for Standardization.

CEN. (2007). *EN 15251:2007 Indoor environmental input parameters for design and assessment of energy performance of buildings addressing indoor air quality, thermal environment, lighting and acoustics*. European Committee for Standardization.

CEN. (2017). *EN 16798-7:2017 Energy performance of buildings: Ventilation for buildings: Part 7: Calculation methods for the determination of air flow rates in buildings including infiltration (Module M5-5)*. European Committee for Standardization.

CEN. (2018). *EN 17037:2018 Daylight in buildings*. European Committee for Standardization.

CEN. (2019). *EN 16798-1:2019 Energy performance of buildings: Ventilation for buildings: Part 1: Indoor environmental input parameters for design and assessment of energy performance of buildings addressing indoor air quality, thermal environment, lighting and acoustics (Module M1-6)*. European Committee for Standardization.

Crawley, D. B., Lawrie, L. K., Winkelmann, F. C., Buhl, W. F., Huang, Y. J., Pedersen, C. O., Strand, R. K., Liesen, R. J., Fisher, D. E., Witte, M. J., & Glazer, J. (2001). EnergyPlus: Creating a new-generation building energy simulation program. *Energy and Buildings, 33*(4), 319–331. https://doi.org/10.1016/S0378-7788(00)00114-6

de Dear, R. J., & Brager, G. S. (1998). Developing an adaptive model of thermal comfort and preference. *ASHRAE Transactions, 104*(1), 145–167.

DIN. (2013). *DIN 4108-2:2013-02 Wärmeschutz und Energie-Einsparung in Gebäuden: Teil 2: Mindestanforderungen an den Wärmeschutz*. Beuth.

DIN. (2018). *DIN V 18599-10:2018-09 Energetische Bewertung von Gebäuden: Teil 10: Nutzungsrandbedingungen, Klimadaten*. Beuth.

DIN. (2022). *DIN EN 16798-1:2022-03 Energetische Bewertung von Gebäuden: Lüftung von Gebäuden: Teil 1: Eingangsparameter für das Innenraumklima* [with the German national annex]. Beuth.

ISO. (2005). *ISO 7730:2005 Ergonomics of the thermal environment: Analytical determination and interpretation of thermal comfort using calculation of the PMV and PPD indices and local thermal comfort criteria*. International Organization for Standardization.

ISO. (2017). *ISO 52016-1:2017 Energy performance of buildings: Energy needs for heating and cooling, internal temperatures and sensible and latent heat loads: Part 1: Calculation procedures*. International Organization for Standardization.

Jiang, Y. (n.d.). *Temperature and humidity independent control (THIC) of air-conditioning system* [Presentation]. International Energy Agency. https://www.iea.org/files/imports/events/113/16.YiJiang.pdf

Larson, G. W., & Shakespeare, R. (1998). *Rendering with Radiance: The art and science of lighting visualization*. Morgan Kaufmann.

Levine, M., Ürge-Vorsatz, D., Blok, K., Geng, L., Harvey, D., Lang, S., Levermore, G., Mongameli Mehlwana, A., Mirasgedis, S., Novikova, A., Rilling, J., & Yoshino, H. (2007). Residential and commercial buildings. In B. Metz, O. R. Davidson, P. R. Bosch, R. Dave, & L. A. Meyer (Eds.), *Climate change 2007: Mitigation. Contribution of Working Group III to the Fourth Assessment Report of the Intergovernmental Panel on Climate Change* (pp. 387–446). Cambridge University Press.

Meeus, J. (1998). *Astronomical algorithms* (2nd ed.). Willmann-Bell.

Nabil, A., & Mardaljevic, J. (2005). Useful daylight illuminance: A new paradigm for assessing daylight in buildings. *Lighting Research & Technology, 37*(1), 41–57. https://doi.org/10.1191/1365782805li128oa

NOAA Global Monitoring Laboratory. (n.d.). *NOAA solar calculator*. https://gml.noaa.gov/grad/solcalc/

Passive House Institute. (n.d.). *Comfort criteria for windows in PHPP 10* [Factsheet]. Passipedia. https://passipedia.org/_media/picopen/32_factsheet_window_comfort_phpp_10.pdf

Perez, R., Ineichen, P., Seals, R., Michalsky, J., & Stewart, R. (1990). Modeling daylight availability and irradiance components from direct and global irradiance. *Solar Energy, 44*(5), 271–289. https://doi.org/10.1016/0038-092X(90)90055-H

Perez, R., Seals, R., & Michalsky, J. (1993). All-weather model for sky luminance distribution: Preliminary configuration and validation. *Solar Energy, 50*(3), 235–245. https://doi.org/10.1016/0038-092X(93)90017-I

Tregenza, P. R. (1987). Subdivision of the sky hemisphere for luminance measurements. *Lighting Research & Technology, 19*(1), 13–14. https://doi.org/10.1177/096032718701900103

U.S. Department of Energy. (2024). *EnergyPlus version 24.2 documentation: Engineering reference; Auxiliary programs*. https://energyplus.net/documentation

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation

Walton, G. N. (1983). *Thermal analysis research program reference manual* (NBSIR 83-2655). National Bureau of Standards.

Ward, G. J. (1994). The RADIANCE lighting simulation and rendering system. In *Proceedings of the 21st Annual Conference on Computer Graphics and Interactive Techniques (SIGGRAPH '94)* (pp. 459–472). ACM. https://doi.org/10.1145/192161.192286
