# Future and urban climate: method

## A shared module
Clima Morph is the only tool of the toolbox that changes a weather file. It writes a future climate, the climate of a
neighbourhood, or both into an EPW file. Clima Compare, Macro, Micro and Room Clima read a file as it is, recognise one made
in Clima Morph and say on every drawing what was changed. So the settings stand in one place and no change is applied twice.

Two fixed comparisons remain, and neither can be set: Macro Clima's sheet on the future climate shows the loaded file beside
itself at +1.5, +2 and +3 °C, and Room Clima tests its recommendation at +2 °C. Both are left out where the file already holds
a future climate. (Until release 0.26.1 each app had its own settings, with the same results.)

The module adjusts a weather file in three ways: for future global warming, for the additional heat of the urban
environment, and for the daytime cooling by the trees of a neighbourhood.

The modifiers are calculated centrally in Macro Clima (`macro/core.js`) and shared with the other apps through the
calculation core `shared/climamods.js`, produced by `shared/mkmods.py`. Room Clima and Micro Clima both embed this
generated core, and Clima Morph loads it directly, so all of them give identical results.

## What it is for
A typical-year weather file describes recent climatic conditions at a particular location, usually an open site such
as an airport. But a building designed today will operate in a warmer climate, and most buildings stand within
cities, where the surrounding urban fabric adds further heat.

These modifiers make it possible to explore these effects directly in the design process, without requiring a
separate climate study.

## Future climate

**Warming levels, not future years.** The weather file is adjusted to represent +1.5, +2 or +3 °C of global warming
above the pre-industrial period (1850–1900). These are warming levels, not projections for specific calendar years.

The timing of each warming level depends on future emissions, while regional climate changes at a given level depend
much less on the pathway taken to reach it. This approach follows the IPCC Sixth Assessment Report (AR6) Atlas (Gutiérrez et al., 2021; Iturbide et al.,
2021).

### How it works
The calculation follows five steps:

1. **Identify the region.** The latitude and longitude of the weather file are used to identify the corresponding
   IPCC AR6 reference region (Iturbide et al., 2020), prioritising land regions.
2. **Establish the file's reference period.** The middle year of the period represented by the typical weather file
   is identified from its comments (Period of Record) or filename (TMYx.YYYY-YYYY). If neither is available, 2010 is
   assumed.
3. **Calculate the climate change.** For each month, the calculation uses the median change across 35 CMIP6 climate
   models (Eyring et al., 2016), comparing the 1995–2014 baseline with the 20-year period around the year each model reaches the selected
   warming level. All four SSP scenarios are included. The 10th and 90th percentiles show the range of model results.
4. **Account for warming already present.** The warming that has already occurred between the 1995–2014 baseline and
   the middle year of the weather file is subtracted. Older weather files therefore receive a larger adjustment than
   more recent ones.
5. **Adjust the weather file.** Using the morphing method of Belcher et al. (2005), monthly temperature changes are
   interpolated between mid-month values and applied day by day. Relative humidity is held constant, allowing dew
   point and absolute humidity to increase with temperature. Sky infrared radiation from the file is scaled by the
   change of the clear-sky emissivity and of the fourth power of absolute temperature, ε(T_d') T'⁴ / (ε(T_d) T⁴), with ε
   from the dew point after Clark and Allen (1978), as EnergyPlus does: the moister air radiates more, and the cloud
   information in the file is kept. Precipitation is adjusted according to the monthly percentage change.
6. **One table for all apps.** The monthly changes are written by `validation/future-climate/atlas.py` directly from
   the Atlas data (Iturbide et al., 2021), so every value in the apps can be traced to its source.

### Assumptions
- **One adjustment for the whole file.** The typical months are assumed to represent the full period from which the
  weather file was constructed.
- **Changes in the mean, not in variability.** The adjustment shifts temperatures but does not stretch or compress
  their daily range. The day-night temperature swing and the variability of hot and cold spells remain as recorded in
  the original file. The IPCC Atlas provides changes in mean climate conditions, not equivalent changes in daily
  extremes.

### Limits
The morphing method preserves the original sequence of weather conditions. It therefore cannot reproduce the timing,
duration or intensity of future heat waves, and may underestimate future extreme heat.

The climate changes are based on regional land averages. Coastal and mountain locations may experience different
changes from the regional mean.

## Urban heat island

### How it works
The urban heat island modifier estimates the additional warming associated with the built environment. It uses the
diagnostic equation proposed by Theeuwes et al. (2017):

<p align="center">UHI<sub>max</sub> = (2 − SVF − F<sub>veg</sub>) × (S × DTR³ / U)<sup>1/4</sup></p>

The calculation combines two characteristics of the neighbourhood, the sky view factor (SVF) and vegetation fraction
(F<sub>veg</sub>), with three daily weather conditions from the weather file: solar radiation (S), diurnal temperature
range (DTR) and wind speed (U).

The resulting maximum daily heat island is distributed across the hours of the day and added to the original air
temperature. Vapour pressure is held constant.

### Assumptions
**Which day a value belongs to.** Theeuwes et al. (2017) define the heat island per day, but not over a calendar day. Daily solar radiation (S) is the mean over the calendar day, from 00:00 to 24:00. The diurnal temperature range (DTR) and the mean wind speed (U) are taken over the 24 hours from 08:00 to 07:00 the next morning, as in the original study. The resulting UHI<sub>max</sub> applies to the same window: the day's sun builds the heat island, and it is released in the evening and night that follow. The first hours of the file, before 08:00 on 1 January, take the value of 31 December. Global radiation is rebuilt from the file's direct normal and diffuse radiation. Wind below 0.5 m/s is set to 0.5 m/s, to keep the equation finite in calm conditions.

**Daily temperature profile.** The equation gives only the highest value of the day. The hours follow the profile that Koopmans et al. (2020) made for this equation, for the national heat maps of the Netherlands. The heat island is near zero 4 hours after sunrise, grows through the afternoon, reaches its maximum 4 hours after sunset and fades through the night.

Their supplement lists hourly factors for seven combinations of sunrise and sunset between April and September. When time is counted as the share of the rise and of the decay, all seven fall on one curve, within 0.01 on average. The apps use this curve, with straight lines between the points of the table. The rise lasts as long as the day and the decay as long as the night, so the profile adapts to every latitude and season. Day length is held between 4 and 20 hours, which covers polar day and night. A day's maximum applies from its own minimum to the minimum of the next day. The slight dip below zero after sunrise never takes the air below its dew point.

| Share of the time | 0 | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.9 | 1 |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Rise, from 4 h after sunrise to 4 h after sunset | −0.02 | 0 | 0.04 | 0.07 | 0.14 | 0.26 | 0.44 | 0.69 | 0.90 | 0.97 | 1 |
| Decay, from 4 h after sunset to 4 h after the next sunrise | 1 | 0.91 | 0.78 | 0.68 | 0.59 | 0.50 | 0.32 | 0.10 | 0.04 | −0.01 | −0.02 |

The factors describe calm, clear summer days in the Netherlands. On cloudy or windy days the maximum itself is smaller, but the timing may differ. Until release 0.21.0 the apps held the full maximum all night, which made the annual mean heat island about a third too high compared with this profile.

**What changes in the weather data.** The hourly heat island is added to the air temperature. Vapour pressure is held, so dew point and humidity ratio stay as recorded and relative humidity falls, limited to between 1% and 100%. Sky longwave radiation, solar radiation and wind are not changed: the file's sky radiation describes the atmosphere above the station, while the model gives only the air near the ground. Where the file has no sky radiation, every app estimates it from dew point and cloud cover (Clark & Allen, 1978) with the air temperature before the heat island is added. Cloud cover is taken from the opaque sky cover; where that is missing, from the total sky cover; where both are missing, half cover is assumed. The app says which one it used, and shows a warning wherever the sky temperature matters if half cover is assumed.

**Neighbourhood presets.** Three representative urban conditions are available, defined by their sky view factor and
vegetation fraction:

| Setting | SVF | Vegetation |
|---|--:|--:|
| Suburban | 0.8 | 0.35 |
| Urban | 0.6 | 0.2 |
| Dense urban | 0.4 | 0.1 |

### Limits
The original equation was developed using data from 14 cities in north-western Europe. Its calibration covers sky
view factors from 0.2 to 0.9 and vegetation fractions up to 0.4. Applying it outside these geographical and parameter
ranges is an extrapolation, which the apps explicitly flag.

The result represents an average neighbourhood heat island, not the conditions of an individual street, courtyard or
outdoor space. These more local effects, including shading, ground materials and wind shelter, are explored in Micro
Clima.

## Tree canopy of the neighbourhood

### How it works
Ziter et al. (2019) measured air temperature along streets in Madison, Wisconsin. Within 90 m, the daytime air was about
1 °C cooler where trees cover 80 % of the ground than where they cover 40 %; below 40 % the cooling was small. Clima Morph
follows this as a second step after the heat island:

- no cooling below 40 % canopy cover, then a straight line to 1 K at 80 %;
- only by day and in the leaf-on months (April to October; October to April south of the equator);
- over the day it follows the square root of the sine of the sun's height, relative to its highest value of that day.

Vapour pressure is held, as for the heat island. Where the cooling would take the air below its dew point, the dew point
falls with it.

### Assumptions
The straight line, the course over the day and the fixed months are ours; the threshold and the strength come from the
study. The sensitivity study of Micro Clima covers 0.5 to 1.5 K. The canopy of the neighbourhood presets (suburban 20 %, urban
10 %, dense 5 %) are typical values we chose; all lie below 40 % and have no effect.

### Limits
One study in one city, on summer days. The setting describes the surrounding blocks. The trees of a space itself act through
shade and cooler surfaces, in Micro Clima. Until release 0.26.1 this step was part of Micro Clima; the values are the same.

## Validation
The modifiers are checked against their cited reference data and models, rather than against direct measurements of
future or urban conditions.

Future climate adjustments are checked against IPCC Atlas data, official reference regions and the pyepwmorph
implementation of weather-file morphing (McCarty, n.d.): see [future climate](../../validation/future-climate/).

The urban heat island calculation is checked against an independent implementation of the diagnostic equation
published by Theeuwes et al. (2017): see [urban heat island](../../validation/urban-heat-island/).

The files Clima Morph writes, the canopy step included, are checked in [Clima Morph](../../validation/clima-morph/).

## References
<!-- refs: gutierrez2021 iturbide2021 iturbide2020 eyring2016 belcher2005 clark1978 theeuwes2017 koopmans2020 mccarty ziter2019 -->

Belcher, S. E., Hacker, J. N., & Powell, D. S. (2005). Constructing design weather data for future climates. *Building Services Engineering Research and Technology, 26*(1), 49–61. https://doi.org/10.1191/0143624405bt112oa

Clark, G., & Allen, C. P. (1978). The estimation of atmospheric radiation for clear and cloudy skies. In *Proceedings of the 2nd National Passive Solar Conference* (pp. 675–678). AS/ISES.

Eyring, V., Bony, S., Meehl, G. A., Senior, C. A., Stevens, B., Stouffer, R. J., & Taylor, K. E. (2016). Overview of the Coupled Model Intercomparison Project Phase 6 (CMIP6) experimental design and organization. *Geoscientific Model Development, 9*(5), 1937–1958. https://doi.org/10.5194/gmd-9-1937-2016

Gutiérrez, J. M., Jones, R. G., Narisma, G. T., Alves, L. M., Amjad, M., Gorodetskaya, I. V., Grose, M., Klutse, N. A. B., Krakovska, S., Li, J., Martínez-Castro, D., Mearns, L. O., Mernild, S. H., Ngo-Duc, T., van den Hurk, B., & Yoon, J.-H. (2021). Atlas. In V. Masson-Delmotte et al. (Eds.), *Climate change 2021: The physical science basis. Contribution of Working Group I to the Sixth Assessment Report of the Intergovernmental Panel on Climate Change* (pp. 1927–2058). Cambridge University Press. https://doi.org/10.1017/9781009157896.021

Iturbide, M., Fernández, J., Gutiérrez, J. M., Bedia, J., Cimadevilla, E., Díez-Sierra, J., Manzanas, R., Casanueva, A., Baño-Medina, J., Milovac, J., Herrera, S., Cofiño, A. S., San Martín, D., García-Díez, M., Hauser, M., Huard, D., & Yelekçi, Ö. (2021). *Repository supporting the implementation of FAIR principles in the IPCC-WGI Atlas* (Version v2.0-final) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.5171760

Iturbide, M., Gutiérrez, J. M., Alves, L. M., Bedia, J., Cerezo-Mota, R., Cimadevilla, E., Cofiño, A. S., Di Luca, A., Faria, S. H., Gorodetskaya, I. V., Hauser, M., Herrera, S., Hennessy, K., Hewitt, H. T., Jones, R. G., Krakovska, S., Manzanas, R., Martínez-Castro, D., Narisma, G. T., … Vera, C. S. (2020). An update of IPCC climate reference regions for subcontinental analysis of climate model data: Definition and aggregated datasets. *Earth System Science Data, 12*(4), 2959–2970. https://doi.org/10.5194/essd-12-2959-2020

Koopmans, S., Heusinkveld, B. G., & Steeneveld, G. J. (2020). A standardized Physical Equivalent Temperature urban heat map at 1-m spatial resolution to facilitate climate stress tests in the Netherlands. *Building and Environment, 181*, 106984. https://doi.org/10.1016/j.buildenv.2020.106984

McCarty, J. (n.d.). *pyepwmorph* (Version 3.6.1) [Computer software]. https://github.com/justinfmccarty/pyepwmorph

Theeuwes, N. E., Steeneveld, G. J., Ronda, R. J., & Holtslag, A. A. M. (2017). A diagnostic equation for the daily maximum urban heat island effect for cities in northwestern Europe. *International Journal of Climatology, 37*(1), 443–454. https://doi.org/10.1002/joc.4717

Ziter, C. D., Pedersen, E. J., Kucharik, C. J., & Turner, M. G. (2019). Scale-dependent interactions between tree canopy cover and impervious surfaces reduce daytime urban heat during summer. *Proceedings of the National Academy of Sciences, 116*(15), 7575–7580. https://doi.org/10.1073/pnas.1817561116
