# Macro Clima: method

## What it is for
Understanding a climate and what it means for design.

Macro Clima takes a single weather file (EPW) and turns it into a reading of the climate: when conditions are too hot
or too cold, where the sun and wind come from, how much daylight and rain there is, and which passive design
strategies are likely to work.

It looks at the climate from several perspectives, bringing together thermal comfort, solar radiation, wind, sky
conditions, precipitation and energy potential. One sheet sets the climate beside itself at +1.5, +2 and
+3 °C of global warming. To read every sheet for a warmer climate or for a neighbourhood in the city, the file is changed in
Clima Morph first.

## How it works
All calculations are performed in `macro/core.js`, hour by hour across the typical meteorological year. Sun
position, solar radiation on surfaces, psychrometrics, SolarCal, UTCI and the future and urban climate are copied from
there into the calculation core shared with Micro and Room Clima (`shared/climamods.js`).

| Topic | Method | Source |
|---|---|---|
| Weather files with several records per hour | Averaged to hourly values, precipitation summed and wind direction averaged over the circle by wind speed. Missing values are left out of the mean. | validation/climate-reading/ |
| Humidity | Where a weather file gives only relative humidity or only dew point, the other is calculated from it and the air temperature. The notes on data quality say so. | validation/climate-reading/ |
| Time | Weather values are evaluated at the middle of each hour, following the EPW convention for solar radiation. | U.S. Department of Energy (2024) |
| Sun position | NOAA solar calculator, based on Meeus, using the Julian day and accounting for atmospheric refraction. Calculated at mid-hour. | NOAA Global Monitoring Laboratory (n.d.); Meeus (1998) |
| Solar radiation on surfaces | Perez 1990 transposition model, with ground reflectance taken from the weather file or set to 0.2 where unavailable. | Perez et al. (1990) |
| Psychrometrics | Calculation of saturation pressure, humidity ratio, wet-bulb temperature, enthalpy and dew point. | ASHRAE (2021); Hyland & Wexler (1983) |
| Outdoor comfort | UTCI using the operational polynomial. Mean radiant temperature is calculated with SolarCal, accounting for direct, diffuse and reflected solar radiation and longwave exchange with the sky. | Bröde et al. (2012); Arens et al. (2015) |
| Indoor comfort | Adaptive comfort following EN 16798-1, using an exponential running mean (alpha 0.8), and ASHRAE 55. PMV is also calculated where shown. | EN 16798-1 (CEN, 2019); ASHRAE 55 (ASHRAE, 2020b); ISO 7730 (ISO, 2005) |
| Degree days | Calculated from daily mean temperatures, with a heating base of 15 °C (G 20/15 for German stations). | VDI 4710 Blatt 2 (VDI, 2007); EN ISO 15927-6 (ISO, 2007) |
| Climate extremes | Summer, hot, tropical, frost and ice days, together with heat and cold spells and the hottest and coldest weeks. | Deutscher Wetterdienst (n.d.) |
| Sky and daylight | Perez sky classifications and the number of hours above 10, 20 and 50 klx. | Perez et al. (1990) |
| Rain and wind | Driving rain index by orientation and wind roses divided into 16 directional sectors. | ISO 15927-3 (ISO, 2009) |
| Passive strategies | Givoni-Milne climate strategy zones, plotted on the psychrometric chart. | Givoni (1969, 1992); Milne & Givoni (1979); Milne (n.d.) |
| PV potential | PVWatts v5 calculation chain, using fixed assumptions: reflection at the glass by angle of incidence, cell temperature from air, sun and wind, 14 % losses, and an inverter with an AC rating of 1/1.2 of the panel power. Rows on a flat roof shade each other. | Dobos (2014); Martin & Ruiz (2001); Faiman (2008); Passias & Källbäck (1984); Martínez-Moreno et al. (2010) |
| Future climate | The file compared with itself at three levels of global warming. See [Future and urban climate](climate-scenarios.md). | See dedicated method |

Seasons are grouped into December–February, March–May and so on, with the seasons reversed for locations in the
southern hemisphere.

## Assumptions
**Outdoor comfort.** The ground and surrounding surfaces are assumed to be at air temperature. Wind conditions are
taken from the weather station, typically measured at 10 m above open ground. This represents the general outdoor
climate rather than the microclimate of a particular space. Micro Clima takes the analysis further by explicitly
modelling the ground, walls, shading and wind shelter of an outdoor environment.

**Rain and snow.** Typical-year weather files often contain incomplete or unreliable precipitation records. The app
flags implausible totals so that these readings can be interpreted with care.

**Climate comparisons.** The "At a glance" comparison uses nine reference climates. These illustrate a range of
climatic conditions but do not cover every climate type, notably subarctic and equatorial climates.

**Units.** Calculations run in SI. Imperial units change only what is shown; weather files and CSV files stay in SI.

## Limits
**Passive strategy zones.** The Givoni-Milne zones are a reconstruction of published criteria; the criteria are assumptions. An independent calculation gives the same hours. Against Climate Consultant (Milne, n.d.), an established tool
with this approach, they could be compared for one city, Atlanta, as printed in Watson (2020): 10 of 16 zones are within 100 hours a year. Passive solar gain with low mass has 443 hours fewer, heating 435 more. Ventilation and fans have about 350
more, because the app counts more humid air for them (next paragraph).

**Humidity limit for ventilation and fans.** Moving air makes more humid air acceptable. Natural and fan-forced ventilation
count up to a humidity ratio of 17 g/kg, and up to 19 g/kg where every month averages at least 18 °C. Both limits are read from
figure 4 of Givoni (1992), which shows the comfort zone of ventilated buildings at about 2 m/s. He gives the higher limit for
people in hot-developing countries who live in unconditioned buildings and are used to heat; the app decides by climate instead,
with Köppen's limit for tropical climates. This rule is a choice of the app. The other zones keep the still-air limit of 12 g/kg. All three
values can be edited. With elevated air speeds even more humid air can be comfortable: in the climate chamber tests of Zhai et al.
(2015), 1.2 m/s was enough at 30 °C and 80 % relative humidity, about 22 g/kg. The app keeps the limits of Givoni on purpose, since
the chart rebuilds his. The temperature limit stays 3 K (fans 2.5 K) above the comfort zone, while Givoni allows up to 30 °C, or 32 °C
for the second group, so the hours are on the low side.

**German adaptive comfort.** The band of the national annex of DIN EN 16798-1 (DIN, 2022) follows the hourly mean outdoor
temperature, not a running mean. The comfort temperature is 22 °C up to 16 °C outdoors, 26 °C from
32 °C, and 18 + 0.25 × outdoor temperature between them, ± 2 K for category II. The formula was taken from the draft of June 2021,
which went into the edition of March 2022. The band of that edition, as shown by Hutter et al. (2023), and the guide of the German public building
administrations (AMEV, 2023) agree with it. Macro Clima, Clima Compare and Room Clima use the same formula. In the chart of daily temperatures the band is
drawn at each day's mean; the hours inside, above and below it are counted hour by hour. There is no open reference
implementation for comparison.

## Validation
The climate calculations have been checked against established reference implementations.

Solar position agrees with pvlib's NREL SPA calculation (Holmgren et al., 2018; Reda & Andreas, 2004) within
0.02°. Solar radiation on walls and roofs agrees with
pvlib's Perez model within 0.2%. Psychrometric calculations, UTCI and the adaptive comfort band match the
corresponding implementations in psychrolib (Meyer & Thevenard, 2019) and pythermalcomfort (Tartarini &
Schiavon, 2020).

PV potential agrees with pvlib within 0.11 % a year for the same assumptions, on 11 planes and in 13 climates.

The first verification, carried out on 7 November 2026, also covered PMV, mean radiant temperature, degree days,
climate extremes, sky classifications, rain, wind and the EPW file reader. The verification results are documented in
the [validation records](../../validation/climate-reading/).

## References
<!-- refs: usdoe2024 noaa meeus1998 perez1990 ashraeF hyland1983 brode2012 arens2015 cen16798_1 ashrae55 iso7730 vdi4710 iso15927_6 dwd iso15927_3 watson2020 givoni1969 givoni1992 milne1979 milneCC dobos2014 martin2001 faiman2008 passias1984 martinez2010 dinNA hutter2023 amev2023 zhai2015 holmgren2018 reda2004 meyer2019 tartarini2020 -->

AMEV. (2023). *Planung, Ausführung und Betrieb von raumlufttechnischen Anlagen in öffentlichen Gebäuden (RLT-Anlagenbau 2023)*. Arbeitskreis Maschinen- und Elektrotechnik staatlicher und kommunaler Verwaltungen. https://www.amev-online.de

Arens, E., Hoyt, T., Zhou, X., Huang, L., Zhang, H., & Schiavon, S. (2015). Modeling the comfort effects of short-wave solar radiation indoors. *Building and Environment, 88*, 3–9. https://doi.org/10.1016/j.buildenv.2014.09.004

ASHRAE. (2020b). *ANSI/ASHRAE Standard 55-2020: Thermal environmental conditions for human occupancy*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

ASHRAE. (2021). *ASHRAE handbook: Fundamentals*. American Society of Heating, Refrigerating and Air-Conditioning Engineers.

Bröde, P., Fiala, D., Błażejczyk, K., Holmér, I., Jendritzky, G., Kampmann, B., Tinz, B., & Havenith, G. (2012). Deriving the operational procedure for the Universal Thermal Climate Index (UTCI). *International Journal of Biometeorology, 56*(3), 481–494. https://doi.org/10.1007/s00484-011-0454-1

CEN. (2019). *EN 16798-1:2019 Energy performance of buildings: Ventilation for buildings: Part 1: Indoor environmental input parameters for design and assessment of energy performance of buildings addressing indoor air quality, thermal environment, lighting and acoustics (Module M1-6)*. European Committee for Standardization.

Deutscher Wetterdienst. (n.d.). *Wetter- und Klimalexikon*. https://www.dwd.de/lexikon

DIN. (2022). *DIN EN 16798-1:2022-03 Energetische Bewertung von Gebäuden: Lüftung von Gebäuden: Teil 1: Eingangsparameter für das Innenraumklima* [with the German national annex]. Beuth.

Dobos, A. P. (2014). *PVWatts version 5 manual* (NREL/TP-6A20-62641). National Renewable Energy Laboratory.

Faiman, D. (2008). Assessing the outdoor operating temperature of photovoltaic modules. *Progress in Photovoltaics: Research and Applications, 16*(4), 307–315. https://doi.org/10.1002/pip.813

Givoni, B. (1969). *Man, climate and architecture*. Elsevier.

Givoni, B. (1992). Comfort, climate analysis and building design guidelines. *Energy and Buildings, 18*(1), 11–23. https://doi.org/10.1016/0378-7788(92)90047-K

Holmgren, W. F., Hansen, C. W., & Mikofski, M. A. (2018). pvlib python: A python package for modeling solar energy systems. *Journal of Open Source Software, 3*(29), 884. https://doi.org/10.21105/joss.00884

Hutter, C., Eberle, A., Wöhrle, H., Neubert, L., Hausladen, G., & Endres, E. (2023). *Kühle Gebäude im Sommer: Anforderungen und Methoden des sommerlichen Wärmeschutzes* (Climate Change 14/2023). Umweltbundesamt.

Hyland, R. W., & Wexler, A. (1983). Formulations for the thermodynamic properties of the saturated phases of H2O from 173.15 K to 473.15 K. *ASHRAE Transactions, 89*(2A), 500–519.

ISO. (2005). *ISO 7730:2005 Ergonomics of the thermal environment: Analytical determination and interpretation of thermal comfort using calculation of the PMV and PPD indices and local thermal comfort criteria*. International Organization for Standardization.

ISO. (2007). *ISO 15927-6:2007 Hygrothermal performance of buildings: Calculation and presentation of climatic data: Part 6: Accumulated temperature differences (degree-days)*. International Organization for Standardization.

ISO. (2009). *ISO 15927-3:2009 Hygrothermal performance of buildings: Calculation and presentation of climatic data: Part 3: Calculation of a driving rain index for vertical surfaces from hourly wind and rain data*. International Organization for Standardization.

Martin, N., & Ruiz, J. M. (2001). Calculation of the PV modules angular losses under field conditions by means of an analytical model. *Solar Energy Materials and Solar Cells, 70*(1), 25–38. https://doi.org/10.1016/S0927-0248(00)00408-6

Martínez-Moreno, F., Muñoz, J., & Lorenzo, E. (2010). Experimental model to estimate shading losses on PV arrays. *Solar Energy Materials and Solar Cells, 94*(12), 2298–2303. https://doi.org/10.1016/j.solmat.2010.07.029

Meeus, J. (1998). *Astronomical algorithms* (2nd ed.). Willmann-Bell.

Meyer, D., & Thevenard, D. (2019). PsychroLib: A library of psychrometric functions to calculate thermodynamic properties of air. *Journal of Open Source Software, 4*(33), 1137. https://doi.org/10.21105/joss.01137

Milne, M. (n.d.). *Climate Consultant* (Version 6) [Computer software]. UCLA Energy Design Tools Group. https://www.sbse.org/resources/climate-consultant

Milne, M., & Givoni, B. (1979). Architectural design based on climate. In D. Watson (Ed.), *Energy conservation through building design* (pp. 96–113). McGraw-Hill.

NOAA Global Monitoring Laboratory. (n.d.). *NOAA solar calculator*. https://gml.noaa.gov/grad/solcalc/

Passias, D., & Källbäck, B. (1984). Shading effects in rows of solar cell panels. *Solar Cells, 11*(3), 281–291. https://doi.org/10.1016/0379-6787(84)90017-6

Perez, R., Ineichen, P., Seals, R., Michalsky, J., & Stewart, R. (1990). Modeling daylight availability and irradiance components from direct and global irradiance. *Solar Energy, 44*(5), 271–289. https://doi.org/10.1016/0038-092X(90)90055-H

Reda, I., & Andreas, A. (2004). Solar position algorithm for solar radiation applications. *Solar Energy, 76*(5), 577–589. https://doi.org/10.1016/j.solener.2003.12.003

Tartarini, F., & Schiavon, S. (2020). pythermalcomfort: A Python package for thermal comfort research. *SoftwareX, 12*, 100578. https://doi.org/10.1016/j.softx.2020.100578

U.S. Department of Energy. (2024). *EnergyPlus version 24.2 documentation: Engineering reference; Auxiliary programs*. https://energyplus.net/documentation

VDI. (2007). *VDI 4710 Blatt 2: Meteorologische Daten in der technischen Gebäudeausrüstung: Gradtage* [Withdrawn]. Verein Deutscher Ingenieure.

Watson, D. (2020). Bioclimatic design. In V. Loftness (Ed.), *Sustainable built environments* (pp. 19–41). Springer. https://doi.org/10.1007/978-1-0716-0684-1_225

Zhai, Y., Zhang, Y., Zhang, H., Pasut, W., Arens, E., & Meng, Q. (2015). Human comfort and perceived air quality in warm and humid environments with ceiling fans. *Building and Environment, 90*, 178–185.
