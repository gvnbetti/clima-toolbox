# Outdoor comfort (Micro Clima)

**What is checked.** Micro Clima's engine (the script `engine` in `micro/index.html`):
- sun position and sun on walls;
- the sun on the body (SolarCal);
- UTCI;
- heat conduction in the ground;
- the time step;
- the outdoor mean radiant temperature and comfort hours, against Ladybug Tools and SOLWEIG;
- ground and wall temperatures and the hours of sun in each enclosure, against EnergyPlus;
- how much the uncertain values can change the recommended design.

The heat island is checked in `urban-heat-island/`.

**Result in short.**
- **Code against reference implementations:**
  - UTCI is identical to pythermalcomfort (Tartarini & Schiavon, 2020), within 1e-11 K;
  - the direct sun on the body agrees with pythermalcomfort's SolarCal (Arens et al., 2015) within 0.06 K; the 0.2 % difference is the
    radiation coefficient (ASHRAE 55's 6.012 W/m²K; ASHRAE, 2020b; in the engine, Macro Clima and Ladybug; 6 in pythermalcomfort);
  - the sun position is within 0.02° of NREL's algorithm (Reda & Andreas, 2004) in pvlib (Holmgren et al., 2018);
  - annual sun on walls is within 0.2 % of pvlib's Perez model (Perez et al., 1990);
  - ground conduction is within 1 % of the exact solution (Carslaw & Jaeger, 1959) in amplitude and 0.4 h in timing.
- **Against Ladybug,** given the same surroundings, Micro Clima ranks 70 outdoor designs the same way: rank correlation
  0.963 on average over 12 cases. Where the best design differs, taking Micro Clima's best costs at most 0.6 points of hours
  without thermal stress.
- **Against SOLWEIG** (UMEP; Lindberg et al., 2008, 2018), which computes geometry, shadows, surface temperatures and
  sky radiation itself from the same weather: hourly UTCI within 0.99 K RMS on average (0.51 to 1.44 K, 96 cases in 4
  climates); designs ranked the same way with rank correlation 0.96 on average; every enclosure, tree and grass changes
  comfort in the same direction in nearly all cases. Taking Micro Clima's best design costs at most 1 point of hours
  without thermal stress under SOLWEIG.
- **Against EnergyPlus** (U.S. Department of Energy, 2025), which computes the heat balance and the shadows itself: temperatures of three dry pavings and four walls
  within 0.36 to 0.72 K RMS, hour by hour in six climates; the hours of sun at the centre of all 13 enclosures differ by at most 33 a year.
- **Uncertain values:** set to the ends of their ranges, one at a time, they leave the recommended design for a given space unchanged in 91 % of 3,420 comparisons, and within 1 point of the best in 99.6 %.
- **Found by the SOLWEIG comparison and corrected in 0.20.2:** single walls shaded the point too much for oblique sun (a
  45° rule in place of the exact one). With the exact rule the walls agree as well as the other enclosures (UTCI RMS 1.1
  to 2.4 K down to 1.0 to 1.2 K).
- **Shared core.** Since 21 November 2026 the sun position, sun on walls (Perez), saturation pressure, SolarCal table and
  coefficient, sky longwave estimate (Clark & Allen, 1978), UTCI, future climate and heat island come from the calculation core shared with Macro and Room Clima
  (`shared/climamods.js`). The checks were rerun on that code; dates are under Run.

## Code verification (`verify_dump.js`, `verify.py`, results in `verification.md`)

| Part | Reference | Base cases | Result |
|---|---|---|---|
| Sun position | pvlib, NREL SPA, apparent elevation, at mid-hour | 6 bundled climates, all hours | elevation largest 0.02°; azimuth RMS 0.01 to 0.02° |
| Sun on walls | pvlib Perez 1990, albedo 0.2, the engine's sun | 4 walls × 6 climates | annual totals within 0.2 %; hourly RMS up to 0.8 W/m² |
| UTCI | pythermalcomfort `utci`, the polynomial of Bröde et al. (2012) | 3,000 random conditions across the polynomial's range | largest difference 1.4e-11 K |
| SolarCal, direct sun | pythermalcomfort `solar_gain`, averaged over the sun's direction relative to the body as the engine does | 42 cases, standing and seated | largest difference 0.06 K (radiation coefficient 6.012 against 6) |
| Ground conduction | exact solution: periodic air temperature, convective surface, semi-infinite solid | daily and annual wave; default grid at 2 steps per hour, halved grid at 12 | amplitude within 1 %, timing within 0.4 h (daily); annual amplitude within 0.3 % |
| Time step | 12 against 2 sub-steps per hour | asphalt, white paving, grass; Mannheim and Phoenix | ground surface RMS 0.09 to 0.34 K; UTCI RMS 0.03 to 0.06 K |

The diffuse and reflected light on the body follows the closed SolarCal formula (half of the effective radiating area
for each). It is written out in the engine and not compared separately.

## Comparison with Ladybug (`lb_dump.js`, `lb_run.py`, `lb_compare.py`, results in `ladybug.md`)

**Base cases.**
- **Climates:** Mannheim, Bologna, Phoenix and Ho Chi Minh City.
- **Neighbourhood:** urban (sky view factor 0.6, vegetation 0.2, canopy 10 %).
- **Scenarios,** 70 per climate:
  - five shadings: none, fixed canopy, deciduous tree, evergreen tree, seasonal shade;
  - seven grounds: aged asphalt, grey paving, light paving, white paving, gravel, permeable paving, grass;
  - two enclosures: open field, courtyard H/W 1;
  - exposed to wind; standing person.

**Reference.** Ladybug Tools (ladybug-comfort; Sadeghipour Roudsari & Pak, 2013) with its own SolarCal (`body_solar_flux_from_parts`), longwave exchange
with the sky (`longwave_mrt_delta_from_horiz_ir`) and UTCI. The inputs are Micro Clima's for sky view, sunlit share and
wind. Two variants:
- **V1:** the surroundings at air temperature, Ladybug's default outdoor assumption;
- **V2:** the surroundings at Micro Clima's computed radiant temperature of ground, canopy and walls.

V2 isolates the sun on the body, the sky exchange and UTCI. V1 shows what Micro Clima's surface model adds.

**Results.**
- **Hard plaza** (no shade, asphalt, open field), hourly UTCI:
  - V2 is 0.46 to 0.58 K warmer than Micro Clima, RMS 0.47 to 0.60 K. This comes from a different convention for the
    sky temperature.
  - V1 differs by −0.41 to +0.17 K on average, RMS about 1 K, because Ladybug then ignores the hot or cold ground.
- **Decisions** (share of hours with UTCI 9 to 26 °C, for three time windows):
  - Against V2, the rank correlation of the 70 scenarios is 0.963 on average (lowest 0.911). The same best design is
    found in 6 of 12 cases. Where it differs, the loss is at most 0.6 percentage points: the designs are practically
    equal.
  - Against V1, the rank correlation is 0.74 to 0.97. V1 cannot tell grounds apart and so prefers asphalt as often as
    grass.

## Comparison with SOLWEIG (`sv_dump.js`, `sv_run.py`, `sv_compare.py`, `sv_batch.sh`, `sv_summary.py`, results in `solweig.md`)

**Base cases.** The four climates and the neighbourhood of the Ladybug comparison; 24 scenarios per climate:
- the hard plaza (no shade, aged asphalt, exposed) in all 14 enclosures;
- no shade, deciduous tree and evergreen tree, on aged asphalt and grass, in the open field and the courtyard H/W 1.

**Reference.** SOLWEIG 2022a (Lindberg et al., 2008, 2016) in UMEP's standalone Python package (`umep`; Lindberg et al.,
2018), called as the package's own runner calls it, on synthetic rasters (1 m pixels, buildings 10 m high). Only the
weather is shared: SOLWEIG computes the sky view, shadows, ground and wall temperatures, sky longwave and radiation on
the body itself. UTCI from each model's mean radiant temperature with the same air temperature, humidity and wind.

**Order.** `verify_dump.js` (writes the engine), then for each climate `sh sv_batch.sh "<city>"` (runs `sv_dump.js`,
`sv_run.py` and `sv_compare.py` for its 24 scenarios), then `sv_summary.py`.

**Results.** See `solweig.md`: hourly agreement for each scenario and climate, the decision check, single changes from
the hard plaza, the single-wall finding, and the differences of model (sky longwave, ground surface, sky view on
pixels, tree) that explain the remaining offsets.

## Comparison with EnergyPlus (`ep_dump.js`, `ep_run.py`, results in `energyplus.md`)
Set-up, tables and limits are in `energyplus.md`.

## Sensitivity to the uncertain values (`sensitivity.js`, results in `sensitivity.md`)
Nineteen values, 700 designs, six climates, three uses. Method, tables and limits are in `sensitivity.md`. Where the values come from is on the
[method page](../../docs/methods/micro-clima.md#values-and-their-sources).

## Limits
- The Ladybug comparison takes Micro Clima's sky view, sunlit share and wind, and in V2 its surface temperatures. It
  therefore checks the body radiation, the sky exchange and UTCI, not the surface heat balance, the shading geometry or
  the wind factors. The EnergyPlus comparison checks the surface temperatures of dry surfaces in the open and the shadows; the SOLWEIG comparison the shading geometry
  and, against a different model, the surface temperatures inside enclosures. Evaporation is not checked against a model. No independent model checks the wind factors.
- No measurements and no ENVI-met (Bruse & Fleer, 1998) comparison. Ladybug shares part of the method (SolarCal, UTCI), so it checks
  the implementation and the radiant exchange, not the underlying models. SOLWEIG is an independent model, tested against
  measurements in its own literature, but the comparison is still between two models, at one point per space and for
  idealised geometry.
- Partial and full wind shelter, wind in courtyards and the moisture of gravel are assumptions with a range (`sensitivity.md`).

## How to rerun
```
cd outdoor-comfort && node verify_dump.js && python3 verify.py      # pip install pvlib pythermalcomfort
for c in Mannheim Bologna Phoenix "Ho Chi Minh City"; do node lb_dump.js "$c"; done
for t in Mannheim Bologna Phoenix HoChiMinhCity; do python3 lb_run.py $t; done && python3 lb_compare.py   # pip install ladybug-comfort
node ep_dump.js && python3 ep_run.py                                # EnergyPlus 25.2
for i in 0 1 2 3 4 5; do node sensitivity.js $i; done && node sensitivity.js report
```
pvlib 0.16.1, pythermalcomfort 4.8.1, ladybug-comfort 0.19.18.

**Run.** Code verification, Ladybug, EnergyPlus and sensitivity: 23 December 2026, release 0.25.0. The code verification gives the same results as on 21 November to the last digit.
SOLWEIG: 12 December 2026, release 0.20.2; the 14 enclosures in Phoenix again on 23 December with the new wind factors of 0.25.0 (see `solweig.md`). The other cases were not rerun; the new factors change Micro Clima's mean radiant
temperature in the enclosures by at most 1.3 K RMS, and SOLWEIG's results do not depend on them except through UTCI, which uses the same wind in both.

## References
<!-- refs: usdoe2025 tartarini2020 arens2015 ashrae55 reda2004 holmgren2018 perez1990 carslaw1959 clark1978 brode2012 roudsari2013 lindberg2008 bruse1998 lindberg2016 lindberg2018 -->

Arens, E., Hoyt, T., Zhou, X., Huang, L., Zhang, H., & Schiavon, S. (2015). Modeling the comfort effects of short-wave solar radiation indoors. *Building and Environment, 88*, 3–9. https://doi.org/10.1016/j.buildenv.2014.09.004

ASHRAE. (2020b). *ANSI/ASHRAE Standard 55-2020: Thermal environmental conditions for human occupancy*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Bröde, P., Fiala, D., Błażejczyk, K., Holmér, I., Jendritzky, G., Kampmann, B., Tinz, B., & Havenith, G. (2012). Deriving the operational procedure for the Universal Thermal Climate Index (UTCI). *International Journal of Biometeorology, 56*(3), 481–494. https://doi.org/10.1007/s00484-011-0454-1

Bruse, M., & Fleer, H. (1998). Simulating surface–plant–air interactions inside urban environments with a three dimensional numerical model. *Environmental Modelling & Software, 13*(3–4), 373–384. https://doi.org/10.1016/S1364-8152(98)00042-5

Carslaw, H. S., & Jaeger, J. C. (1959). *Conduction of heat in solids* (2nd ed.). Clarendon Press.

Clark, G., & Allen, C. P. (1978). The estimation of atmospheric radiation for clear and cloudy skies. In *Proceedings of the 2nd National Passive Solar Conference* (pp. 675–678). AS/ISES.

Holmgren, W. F., Hansen, C. W., & Mikofski, M. A. (2018). pvlib python: A python package for modeling solar energy systems. *Journal of Open Source Software, 3*(29), 884. https://doi.org/10.21105/joss.00884

Lindberg, F., Grimmond, C. S. B., Gabey, A., Huang, B., Kent, C. W., Sun, T., Theeuwes, N. E., Järvi, L., Ward, H. C., Capel-Timms, I., Chang, Y., Jonsson, P., Krave, N., Liu, D., Meyer, D., Olofson, K. F. G., Tan, J., Wästberg, D., Xue, L., & Zhang, Z. (2018). Urban Multi-scale Environmental Predictor (UMEP): An integrated tool for city-based climate services. *Environmental Modelling & Software, 99*, 70–87. https://doi.org/10.1016/j.envsoft.2017.09.020

Lindberg, F., Holmer, B., & Thorsson, S. (2008). SOLWEIG 1.0: Modelling spatial variations of 3D radiant fluxes and mean radiant temperature in complex urban settings. *International Journal of Biometeorology, 52*(7), 697–713. https://doi.org/10.1007/s00484-008-0162-7

Lindberg, F., Onomura, S., & Grimmond, C. S. B. (2016). Influence of ground surface characteristics on the mean radiant temperature in urban areas. *International Journal of Biometeorology, 60*(9), 1439–1452. https://doi.org/10.1007/s00484-016-1135-x

Perez, R., Ineichen, P., Seals, R., Michalsky, J., & Stewart, R. (1990). Modeling daylight availability and irradiance components from direct and global irradiance. *Solar Energy, 44*(5), 271–289. https://doi.org/10.1016/0038-092X(90)90055-H

Reda, I., & Andreas, A. (2004). Solar position algorithm for solar radiation applications. *Solar Energy, 76*(5), 577–589. https://doi.org/10.1016/j.solener.2003.12.003

Sadeghipour Roudsari, M., & Pak, M. (2013). Ladybug: A parametric environmental plugin for Grasshopper to help designers create an environmentally-conscious design. In *Proceedings of BS2013: 13th Conference of the International Building Performance Simulation Association*, Chambéry, France. IBPSA.

Tartarini, F., & Schiavon, S. (2020). pythermalcomfort: A Python package for thermal comfort research. *SoftwareX, 12*, 100578. https://doi.org/10.1016/j.softx.2020.100578

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation
