# Micro Clima: method

## What it is for
Testing design choices for an outdoor space: a square, a courtyard, a street or a terrace.

Micro Clima explores how the design of a space changes the thermal conditions people experience within it. It
calculates hours of heat and cold stress at a reference point in the centre of the space, using UTCI, and compares
different design options: trees or a canopy, paving or grass, an open space or an enclosed courtyard, more or less wind
shelter.

The weather file describes the climate at an open site. Micro Clima models how the geometry, materials, vegetation and
shelter of the designed space modify those conditions.

## How it works
The calculation engine is implemented in the script within `micro/index.html`. It evaluates the outdoor environment
hour by hour across the weather file, combining surface heat balances, solar radiation, vegetation, geometry and wind
exposure to calculate thermal comfort. Sun position, solar radiation on walls, saturation vapour pressure, SolarCal,
and UTCI come from the calculation core shared with Macro Clima and Room Clima
(`shared/climamods.js`).

| Part | Method | Source |
|---|---|---|
| Weather files with several records per hour | Averaged to hourly values. The app says so under the file's name. | Shared core; validation/climate-reading/ |
| Air temperature and humidity | As in the weather file. Humidity is taken from dew point, and where that is missing from relative humidity. For the heat island and the trees of a neighbourhood, or a warmer future, the file is changed in Clima Morph first. See [Future and urban climate](climate-scenarios.md). | Weather file |
| Ground surface | One-dimensional implicit heat balance extending to 4 m depth, accounting for solar radiation, longwave exchange, convection and evaporation according to surface moisture availability. | Oke (1987); material properties documented in the guide, "Ground materials" |
| Walls | Separate surface heat balances for each orientation, using a fixed indoor temperature. | Surface heat balance model |
| Mean radiant temperature | Longwave radiation exchange calculated using view factors for the sky, ground, canopy and walls, combined with SolarCal for direct and diffuse solar exposure of the body, in standing or seated positions. | Arens et al. (2015) |
| Trees | Big-leaf energy balance model of the tree canopy, including solar transmission for leaf-on and leaf-off conditions. | Campbell & Norman (1998); Leuning (1995); further sources in the guide |
| Built canopy | Thin-sheet heat balance, using a white membrane with 10% solar transmission and 15% absorption. | Material assumptions documented in the guide |
| Enclosures | Four spatial configurations: open field, single wall, courtyard and street canyon, with height-to-width ratios (H/W) of 0.5, 1 and 2. Sky view factors and solar access are calculated geometrically at the centre point. | Geometric calculations |
| Wind | Weather-station wind speed at 10 m, adjusted using wind shelter and enclosure factors (see Values and their sources). | Masson (2000); assumptions |
| Outdoor comfort | UTCI calculated using the operational polynomial and its associated thermal stress categories. | Bröde et al. (2012) |


## Assumptions
**One reference point.** The model evaluates conditions at a single point in the centre of the space. Conditions near
walls, at the edges of tree canopies or in other parts of the space may be different. The results therefore represent
the conditions at this reference point, not a spatial average.

**Solar exposure and shading.** Solar position and sky exposure are calculated geometrically for the centre point.
However, walls do not shade one another in the surface heat balance: each wall is modelled as though it were exposed
to the sun independently.

**Constant moisture.** Grass and permeable paving evaporate with the same moisture availability all year; rain and irrigation are not modelled.

## Values and their sources
Four groups of values were without a source until release 0.24.0. Since release 0.25.0 each one has a source or is marked as an assumption with a
range. Changed one at a time within their ranges, they leave the recommended design for a given space the same in 91 % of cases and within 1 point of the best in 99.6 %
([sensitivity study](../../validation/outdoor-comfort/sensitivity.md)).

| Value | Before | Now | Range tested | Basis |
|---|---|---|---|---|
| Wind in streets, H/W 0.5 / 1 / 2 | 0.80 / 0.65 / 0.50 | 0.32 / 0.28 / 0.22 | × 0.7 to × 2.3 | Masson (2000) |
| Wind in courtyards, H/W 0.5 / 1 / 2 | 0.60 / 0.45 / 0.30 | 0.32 / 0.28 / 0.22 | × 0.5 to × 1.6 | assumption: as a street of the same proportions |
| Wind beside a single wall | 0.85 | 0.83 | 0.65 to 1 | derived from Hagen and Skidmore (1971) |
| Partial and full wind shelter | 0.65 and 0.35 | unchanged | 0.5 to 0.8 and 0.2 to 0.5 | assumption, compared with Hagen and Skidmore (1971) |
| Moisture of permeable paving | 0.08 | unchanged | 0.04 to 0.12 | Schaffitel et al. (2021) |
| Moisture of loose gravel | 0.02 | unchanged | 0 to 0.05 | assumption |
| Daytime canopy cooling at 80 % canopy (now in Clima Morph) | 2 K | 1 K | 0.5 to 1.5 K | Ziter et al. (2019) |

**Wind in streets.** All wind factors multiply the station's wind at 10 m. The wind over the roofs follows from two logarithmic profiles that meet
at 60 m above ground: open country with a roughness of 0.03 m, and a town of buildings H = 10 m high with a roughness of H/10 and a displacement of
2H/3. At 10 m above the roofs this gives 85 % of the station's wind. Masson's (2000) street canyon formula, the mean over all wind directions, takes it down into
the street: the logarithmic profile down to the roofs, times 2/π, times exp(−¼ H/W). The result is the wind on people. UTCI and the convection on surfaces expect the wind at 10 m and reduce it to
body height with 0.7, so the street wind is divided by 0.7. Buildings 6 to 20 m high change the factors by −12 to +26 %. The formula leaves out the swirl of wind blowing across the
street and gusts, so the upper end of the range is the earlier value.

**Wind in courtyards.** We found no formula for the wind at the centre of a courtyard. In the wind tunnel (Hall et al., 1999) deep courtyards
have nearly no mean wind at the bottom, and shallower ones a weak return flow. A courtyard is therefore taken to be as calm as a street of the same proportions, and may be calmer.

**Wind beside a wall and behind a screen.** Close behind a fence the wind drops by about 70 % if it is solid and 50 % if it is 60 % open (Hagen
& Skidmore, 1971). Beside a single wall the point is taken to be behind it (0.30) for a quarter of the wind directions and open for the rest: 0.83.
Full shelter (0.35) is close to a solid fence that protects from every side; partial shelter (0.65) lies between a fence and open ground.

**Moisture of permeable paving.** In 14 permeable pavements in Freiburg, 166 to 469 mm evaporated over two years, median 307 mm (Schaffitel et al.,
2021; grass pavers left out): 83 to 235 mm a year, median 154 mm. With 0.08 the model evaporates 162 mm a year in Mannheim, with 0.04 87 mm and with 0.12 228 mm. In dry
climates the same value evaporates more than it rains (Phoenix about 710 mm a year), as grass does (about 2,000 mm): read both as watered there.

**Canopy cooling.** Ziter et al. (2019) measured about 1 °C of daytime cooling between 40 and 80 % canopy within 90 m in a residential area, and 0.8 °C where little ground is
sealed. The earlier 2 K was twice that.

**What the new values change in the results.** Streets and courtyards are calmer than before release 0.25.0. In cool climates this adds comfortable hours (streets in Mannheim 5 to 7 points of all hours), in hot and humid
ones it takes some away (streets in Ho Chi Minh City 1 to 5 points). For a given space the recommended design stays the same in 68 of 90 cases; outside San Francisco the difference is at most 0.7 points. Canopy cooling, since release 0.27.0 a step of Clima Morph, matters
only where trees cover at least 40 % of the neighbourhood. Results from earlier releases should be run again before they are compared with new ones.

**Units.** Calculations run in SI. Imperial units change only what is shown; weather files and CSV files stay in SI.

## Limits
**Wind.** Wind speed is adjusted using shelter and enclosure factors, rather than calculated through computational
fluid dynamics (CFD). Gusts, corner effects, local wind acceleration and channelled flows are therefore not
represented.

**Geometry.** The model uses a fixed set of enclosure configurations. A real outdoor space is approximated by the
closest available geometry, rather than modelled in all its architectural detail.

## Validation
The main calculation components have been checked against established reference implementations and analytical
solutions.

UTCI matches pythermalcomfort (Tartarini & Schiavon, 2020). SolarCal (Arens et al., 2015) matches it within 0.06 K; the difference comes from the radiation heat transfer
coefficient, 6.012 W/m²K as in ASHRAE 55 (ASHRAE, 2020b) and Ladybug, which pythermalcomfort rounds to 6. Solar position agrees with
pvlib (Holmgren et al., 2018) within 0.02°. Ground and wall heat balances have been checked against exact solutions (Carslaw & Jaeger, 1959).

The overall performance ranking of 70 design configurations has also been compared with Ladybug Tools (Sadeghipour Roudsari & Pak, 2013), achieving a
rank correlation of 0.96. SOLWEIG (Lindberg et al., 2008), which computes geometry, shadows and surface temperatures itself, gives hourly UTCI within 1.0 K on average (root mean square).

Ground and wall temperatures agree with EnergyPlus (U.S. Department of Energy, 2025) within 0.36 to 0.72 K (root mean square, hourly), and the hours of sun at the centre of each enclosure within 33 hours a year. No model checks the wind factors.

| Check | What it covers | Report |
|---|---|---|
| Reference implementations and exact solutions | sun, UTCI, sun on the body, heat conduction, time step | [code verification](../../validation/outdoor-comfort/verification.md) |
| Ladybug Tools | radiation on the body and ranking of 70 designs | [Ladybug](../../validation/outdoor-comfort/ladybug.md) |
| SOLWEIG | the whole radiant environment, in 24 designs; the 14 enclosures in Phoenix again with the new wind values | [SOLWEIG](../../validation/outdoor-comfort/solweig.md) |
| EnergyPlus | ground and wall temperatures, hours of sun in each enclosure | [EnergyPlus](../../validation/outdoor-comfort/energyplus.md) |
| Sensitivity | what the uncertain values can change | [sensitivity](../../validation/outdoor-comfort/sensitivity.md) |
| None | wind factors, evaporation | |

These checks assess the consistency of the calculations and the relative ranking of design alternatives. They do not
constitute validation against measured conditions in real outdoor spaces. See
[outdoor comfort](../../validation/outdoor-comfort/).

## References
<!-- refs: theeuwes2017 ziter2019 oke1987 arens2015 campbell1998 leuning1995 brode2012 tartarini2020 ashrae55 holmgren2018 carslaw1959 roudsari2013 masson2000 hagen1971 hall1999 schaffitel2021 lindberg2008 usdoe2025 -->

Arens, E., Hoyt, T., Zhou, X., Huang, L., Zhang, H., & Schiavon, S. (2015). Modeling the comfort effects of short-wave solar radiation indoors. *Building and Environment, 88*, 3–9. https://doi.org/10.1016/j.buildenv.2014.09.004

ASHRAE. (2020b). *ANSI/ASHRAE Standard 55-2020: Thermal environmental conditions for human occupancy*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Bröde, P., Fiala, D., Błażejczyk, K., Holmér, I., Jendritzky, G., Kampmann, B., Tinz, B., & Havenith, G. (2012). Deriving the operational procedure for the Universal Thermal Climate Index (UTCI). *International Journal of Biometeorology, 56*(3), 481–494. https://doi.org/10.1007/s00484-011-0454-1

Campbell, G. S., & Norman, J. M. (1998). *An introduction to environmental biophysics* (2nd ed.). Springer.

Carslaw, H. S., & Jaeger, J. C. (1959). *Conduction of heat in solids* (2nd ed.). Clarendon Press.

Hagen, L. J., & Skidmore, E. L. (1971). Turbulent velocity fluctuations and vertical flow as affected by windbreak porosity. *Transactions of the ASAE, 14*(4), 634–637.

Hall, D. J., Walker, S., & Spanton, A. M. (1999). Dispersion from courtyards and other enclosed spaces. *Atmospheric Environment, 33*, 1187–1203. https://doi.org/10.1016/S1352-2310(98)00284-2

Holmgren, W. F., Hansen, C. W., & Mikofski, M. A. (2018). pvlib python: A python package for modeling solar energy systems. *Journal of Open Source Software, 3*(29), 884. https://doi.org/10.21105/joss.00884

Leuning, R. (1995). A critical appraisal of a combined stomatal-photosynthesis model for C3 plants. *Plant, Cell & Environment, 18*(4), 339–355. https://doi.org/10.1111/j.1365-3040.1995.tb00370.x

Lindberg, F., Holmer, B., & Thorsson, S. (2008). SOLWEIG 1.0: Modelling spatial variations of 3D radiant fluxes and mean radiant temperature in complex urban settings. *International Journal of Biometeorology, 52*(7), 697–713. https://doi.org/10.1007/s00484-008-0162-7

Masson, V. (2000). A physically-based scheme for the urban energy budget in atmospheric models. *Boundary-Layer Meteorology, 94*, 357–397. https://www.cnrm-game-meteo.fr/IMG/pdf/masson_2000_blm.pdf

Oke, T. R. (1987). *Boundary layer climates* (2nd ed.). Methuen.

Sadeghipour Roudsari, M., & Pak, M. (2013). Ladybug: A parametric environmental plugin for Grasshopper to help designers create an environmentally-conscious design. In *Proceedings of BS2013: 13th Conference of the International Building Performance Simulation Association*, Chambéry, France. IBPSA.

Schaffitel, A., Schuetz, T., & Weiler, M. (2021). Fluxes from soil moisture measurements (FluSM v1.0): A data-driven water balance framework for permeable pavements. *Geoscientific Model Development, 14*, 2127–2142. https://doi.org/10.5194/gmd-14-2127-2021

Tartarini, F., & Schiavon, S. (2020). pythermalcomfort: A Python package for thermal comfort research. *SoftwareX, 12*, 100578. https://doi.org/10.1016/j.softx.2020.100578

Theeuwes, N. E., Steeneveld, G. J., Ronda, R. J., & Holtslag, A. A. M. (2017). A diagnostic equation for the daily maximum urban heat island effect for cities in northwestern Europe. *International Journal of Climatology, 37*(1), 443–454. https://doi.org/10.1002/joc.4717

U.S. Department of Energy. (2025). *EnergyPlus version 25.2 documentation: Engineering reference*. https://energyplus.net/documentation

Ziter, C. D., Pedersen, E. J., Kucharik, C. J., & Turner, M. G. (2019). Scale-dependent interactions between tree canopy cover and impervious surfaces reduce daytime urban heat during summer. *Proceedings of the National Academy of Sciences, 116*(15), 7575–7580. https://doi.org/10.1073/pnas.1817561116
