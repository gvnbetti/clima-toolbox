# Future climate (Macro, Micro and Room Clima)

**What is checked.** The future-climate generator shared by all apps that offer future climate (`macro/core.js` `futureDelta` and
`morphWeather`, copied to the shared core `shared/climamods.js` used by Clima Morph, Clima Compare, Micro and Room Clima). It shifts a weather file to a level of global
warming: +1.5, +2 or +3 °C above 1850-1900. The check asks whether the calculation follows the open data and method it
cites. It does not ask whether the morphed files match future observations. Each step is checked against an open,
independent source:

| Step | Cited source | Check | Result |
|---|---|---|---|
| Regional monthly change of temperature at each level | IPCC AR6 WGI Atlas, CMIP6 regional means (Iturbide et al., 2021) | the apps' table is written by `atlas.py` from the Atlas data | identical (since release 0.17.0) |
| Warming already in the file, at its years | the same model runs, 1960 to 2030 | written by `atlas.py` | identical |
| Region of the weather file | IPCC reference regions v4 (Iturbide et al., 2020) | the official polygons, 64,919 station positions | same region in 99.99 % (9 stations on a border) |
| Morphing | Belcher et al. (2005) | pyepwmorph (McCarty, n.d.), with the same monthly changes | annual shift equal (0.002 K); dew point within 0.01 K; sky infrared +12.8 against +12.8 W/m² |
| Same logic in every app | the shared core | each app's weather rebuilt as its code does it (`apps_same.js`) | identical, hour by hour |

## The method and the choices made (recovered from the code)
1. **Region.** The weather file's latitude and longitude select an IPCC AR6 reference region (land regions first).
2. **Years of the file.** The middle of the period the typical year was built from:
   - read from "Period of Record = YYYY-YYYY" in the file's comments, or from "TMYx.YYYY-YYYY" in its name;
   - if neither is there, 2010 is assumed. This applies, for example, to the Canadian CWEC2020 files, which are built
     from 1998-2017, so their true middle is 2007.5.
3. **Change at the level.** For each month: the median over 35 CMIP6 models (Eyring et al., 2016) of the change from 1995-2014 to the 20
   years around the year the model crosses the level (Atlas crossing years, all four SSP scenarios; Gutiérrez et al., 2021). The 10th and 90th
   percentiles are shown as the spread.
4. **Change already in the file.** The models' change from 1995-2014 to the file's middle year, interpolated between
   5-year steps (1960 to 2030), is subtracted. The shift is thus measured from the file's own years, so an older file
   is shifted more.
5. **One shift for the whole file** (decision of 17 November 2026: the typical months stand for the whole period).
6. **Temperature.** Shifted (Belcher's "shift") by the monthly change, spread day by day between mid-month values. No
   "stretch": the Atlas gives the change of the mean only, not of the daily maximum and minimum, so the day-night swing
   and the spread of hot and cold spells stay as recorded.
7. **Humidity.** Relative humidity held, so dew point and absolute humidity rise with the temperature.
8. **Sky infrared radiation.** The file's value is scaled by the change of the Clark-Allen sky radiation (Clark & Allen, 1978),
   ε(T_d') T'⁴ / (ε(T_d) T⁴), with ε the clear-sky emissivity from the dew point (before: as recorded; after: from the held
   humidity). The cloud factor of Clark-Allen cancels in the ratio, so the cloud information in the file is kept, and the
   moister air raises the sky radiation, as in EnergyPlus and pyepwmorph (decision of 27 November 2026). Hours without a
   recorded value stay missing and are estimated by each app from the morphed air and dew point with the same formula,
   which gives the same result.
9. **Precipitation.** Scaled by the median monthly percentage change.

## Results
Run on release 0.17.0 (30 November 2026).
- `table_check.md`: the apps' table (`macro/future.js`) against `atlas.py`. Since release 0.17.0 the table is written by
  `atlas.py` itself (decision of 27 November 2026), so the data path from the Atlas to the apps is fully traceable, and
  every value is identical. The table shipped before had been made by a script that was not kept; it differed from the
  reconstruction by 0.02 to 0.05 K on average and up to about 0.5 K in single months, mostly in high-latitude regions
  (the earlier report is in the repository history). `atlas.py` also writes the regional summaries shown in Macro
  Clima (warming of the year, June to August and December to February since 1850-1900, the change of precipitation over
  the same months) and the crossing years of each scenario.
- `regions_check.md`: region lookup. The 9 differing stations lie on or within 0.001° of a region border, where the
  apps' polygons (rounded coordinates) and the official ones disagree by a few hundred metres.
- `morph_check.md`: the morphing of 13 reference weather files at the three levels, against pyepwmorph.
  - **Annual mean shift:** identical (within 0.002 K).
  - **Monthly mean shift:** up to 0.20 K from the tabulated monthly change, because the day-by-day spreading between
    mid-month values does not keep each month's mean exactly. pyepwmorph keeps the change constant within each month,
    so the two differ hour by hour by up to 0.6 K (RMS up to 0.16 K). Kept as a property of the method, not corrected
    (decision of 27 November 2026).
  - **Dew point at held humidity:** identical within 0.01 K.
  - **Sky infrared:** +12.8 W/m² on average in the apps and in pyepwmorph, every case within 0.1 W/m². Before release
    0.17.0 the apps scaled it with (T'/T)⁴ alone, +10.4 W/m².
- `apps_same.md`: the weather each app computed with until release 0.26.1, when each applied the modifiers itself. Since
  0.27.0 only Clima Morph changes a file, and the shared core serves Macro Clima's comparison and Room Clima's test at +2 °C.
  Rebuilt as the code of each app did it (Macro Clima from
  `macro/core.js`; Micro Clima and Room Clima from their embedded copies of the shared core; Clima Morph and Clima Compare
  call the shared core directly), for 5 files, with and without the file's sky radiation, at +2 °C, in an urban
  neighbourhood and at +3 °C in a dense one. Air temperature, dew point, relative humidity and the sky radiation each app
  uses are identical hour by hour, the embedded cores carry the same fingerprint, and the heat island leaves the sky
  radiation as it is without it.

## Limits
- Morphing keeps the file's weather sequence, so future heatwaves are underestimated. The apps say so.
- The change is a regional land mean. Coastal and mountain sites may warm differently.

## How to rerun
```
sh future-climate/fetch_atlas.sh        # about 400 MB from github.com/IPCC-WG1/Atlas
python3 weather/fetch.py
cd future-climate && python3 atlas.py && python3 check_table.py && python3 check_regions.py   # atlas.py writes macro/future.js
node morph_dump.js && python3 check_morph.py       # pip install pyepwmorph shapely
cd ../.. && node validation/future-climate/apps_same.js   # every app the same; exits non-zero if not
```
Atlas commit ed29da33 (IPCC-WG1/Atlas, CC BY 4.0; Iturbide et al., 2021, 2022); pyepwmorph 3.6.1; shapely 2.2.

**Run.** 30 November 2026, release 0.17.0.

## References
<!-- refs: iturbide2021 iturbide2020 belcher2005 mccarty eyring2016 gutierrez2021 clark1978 iturbide2022 -->

Belcher, S. E., Hacker, J. N., & Powell, D. S. (2005). Constructing design weather data for future climates. *Building Services Engineering Research and Technology, 26*(1), 49–61. https://doi.org/10.1191/0143624405bt112oa

Clark, G., & Allen, C. P. (1978). The estimation of atmospheric radiation for clear and cloudy skies. In *Proceedings of the 2nd National Passive Solar Conference* (pp. 675–678). AS/ISES.

Eyring, V., Bony, S., Meehl, G. A., Senior, C. A., Stevens, B., Stouffer, R. J., & Taylor, K. E. (2016). Overview of the Coupled Model Intercomparison Project Phase 6 (CMIP6) experimental design and organization. *Geoscientific Model Development, 9*(5), 1937–1958. https://doi.org/10.5194/gmd-9-1937-2016

Gutiérrez, J. M., Jones, R. G., Narisma, G. T., Alves, L. M., Amjad, M., Gorodetskaya, I. V., Grose, M., Klutse, N. A. B., Krakovska, S., Li, J., Martínez-Castro, D., Mearns, L. O., Mernild, S. H., Ngo-Duc, T., van den Hurk, B., & Yoon, J.-H. (2021). Atlas. In V. Masson-Delmotte et al. (Eds.), *Climate change 2021: The physical science basis. Contribution of Working Group I to the Sixth Assessment Report of the Intergovernmental Panel on Climate Change* (pp. 1927–2058). Cambridge University Press. https://doi.org/10.1017/9781009157896.021

Iturbide, M., Fernández, J., Gutiérrez, J. M., Bedia, J., Cimadevilla, E., Díez-Sierra, J., Manzanas, R., Casanueva, A., Baño-Medina, J., Milovac, J., Herrera, S., Cofiño, A. S., San Martín, D., García-Díez, M., Hauser, M., Huard, D., & Yelekçi, Ö. (2021). *Repository supporting the implementation of FAIR principles in the IPCC-WGI Atlas* (Version v2.0-final) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.5171760

Iturbide, M., Fernández, J., Gutiérrez, J. M., Pirani, A., Huard, D., Al Khourdajie, A., Baño-Medina, J., Bedia, J., Casanueva, A., Cimadevilla, E., Cofiño, A. S., De Felice, M., Diez-Sierra, J., García-Díez, M., Goldie, J., Herrera, D. A., Herrera, S., Manzanas, R., Milovac, J., … Yelekçi, Ö. (2022). Implementation of FAIR principles in the IPCC: The WGI AR6 Atlas repository. *Scientific Data, 9*, 629. https://doi.org/10.1038/s41597-022-01739-y

Iturbide, M., Gutiérrez, J. M., Alves, L. M., Bedia, J., Cerezo-Mota, R., Cimadevilla, E., Cofiño, A. S., Di Luca, A., Faria, S. H., Gorodetskaya, I. V., Hauser, M., Herrera, S., Hennessy, K., Hewitt, H. T., Jones, R. G., Krakovska, S., Manzanas, R., Martínez-Castro, D., Narisma, G. T., … Vera, C. S. (2020). An update of IPCC climate reference regions for subcontinental analysis of climate model data: Definition and aggregated datasets. *Earth System Science Data, 12*(4), 2959–2970. https://doi.org/10.5194/essd-12-2959-2020

McCarty, J. (n.d.). *pyepwmorph* (Version 3.6.1) [Computer software]. https://github.com/justinfmccarty/pyepwmorph
