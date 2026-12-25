# Urban heat island (Macro, Micro and Room Clima)

**What is checked.** The urban heat island that the apps add to a weather file's air temperature for a chosen
neighbourhood. Its daily maximum comes from the diagnostic equation of Theeuwes et al. (2017), its spread over the day from the
hourly factors of Koopmans et al. (2020). One implementation is shared by the three apps: Macro Clima's `urbanHeatIsland`
(`macro/core.js`), copied verbatim into the shared core `shared/climamods.js`, which Room Clima's build and Micro
Clima's engine embed. The check confirms that each app, as built, gives the same hours.

**Result in short.**
- An independent implementation reproduces the apps within 0.0001 K at every hour, for 13 weather files and three
  neighbourhoods.
- Macro, Room and Micro Clima gave identical hours (largest difference 0.0000 K); since release 0.27.0 the heat island is set in
  Clima Morph only, with the same code. Until 21 November 2026 Micro Clima
  had its own copy with a simpler sun position, which differed by up to 0.77 K in 2 % of hours.
- The equation gives 2.521 K for the worked example both by hand and in the apps.

## The model
**Daily maximum** (Theeuwes et al., 2017, Equation 13):

UHI_max = (2 − SVF − F_veg) × (S × DTR³ / U)^¼

| Symbol | Meaning | Averaging window |
|---|---|---|
| SVF | sky view factor of the neighbourhood | |
| F_veg | vegetation fraction of the neighbourhood | |
| S | daily mean incoming solar radiation / (ρ c_p), K m/s, with ρ c_p = 1.2 × 1005 J/(m³ K) | 00:00 to 24:00 |
| DTR | daily temperature range at the weather station, K | 08:00 to 07:00 the next day |
| U | daily mean wind speed at 10 m, m/s, at least 0.5 | 08:00 to 07:00 the next day |

Solar radiation is rebuilt from direct and diffuse radiation with the
apps' sun position.

**Daily profile** (Koopmans et al., 2020, supplement, tables S.3 and S.4): lowest 4 h after sunrise, highest 4 h after sunset.
`profile.py` shows that the seven published columns fall on one curve when time is counted as a share of the rise and of the
decay: root mean square difference 0.005 on the rise and 0.010 on the decay, largest 0.06. The apps use that curve for every day length.
The published numbers were read from the open package pet-adjusted 0.1.5, which reproduces the tables, and have not been
compared with the supplement itself.

**Choices of the apps** (assumptions, not from the papers):
- **Other day lengths:** the curve is stretched to the day and night of the site, with the day held to 4 to 20 h.

- **Humidity:** vapour pressure held, so relative humidity is recomputed.
- **Neighbourhood presets** (sky view factor, vegetation fraction): suburban 0.8 and 0.35; urban 0.6 and 0.2;
  dense 0.4 and 0.1.
- **Range of the fit:** the equation was fitted to 14 cities in north-western Europe, for SVF 0.2 to 0.9 and F_veg up
  to 0.4. The apps warn outside that range and outside that region.

## Base cases
The 13 reference weather files of `weather/` (Köppen A to D) × the three presets. The worked example uses constant
inputs: S from 100 W/m² daily mean, DTR 8 K, U 3 m/s, SVF 0.5, F_veg 0.2.

## Results
`results.md`, per file and neighbourhood: mean daily maximum, annual and night means, and the largest hourly difference
between implementations.

## Limits
- The equation describes the daily maximum heat island at night in north-western European cities. Elsewhere it is an
  extrapolation, flagged in the apps.
- The daily profile was made for summer days in the Netherlands. In winter and at other latitudes it is an extrapolation.
- Verification only: the check confirms the apps compute the equation as published, not that it matches a given city.

## How to rerun
```
python3 weather/fetch.py
cd urban-heat-island && python3 profile.py && node uhi_dump.js && python3 uhi_check.py
```

**Run.** 22 December 2026, after release 0.21.0, with the profile of Koopmans et al. The daily maximum is unchanged. Compared
with the earlier profile, which held the maximum all night, the annual mean falls by about 36 % and the night mean by about 26 %
(dense setting; Berlin: 1.8 to 1.2 K and 2.6 to 1.9 K). The step at 08:00, up to 4.8 K within one hour, is gone. The largest change within an hour is now
2.1 K, in the decline after sunrise.

## References
<!-- refs: theeuwes2017 koopmans2020 -->

Koopmans, S., Heusinkveld, B. G., & Steeneveld, G. J. (2020). A standardized Physical Equivalent Temperature urban heat map at 1-m spatial resolution to facilitate climate stress tests in the Netherlands. *Building and Environment, 181*, 106984. https://doi.org/10.1016/j.buildenv.2020.106984

Theeuwes, N. E., Steeneveld, G. J., Ronda, R. J., & Holtslag, A. A. M. (2017). A diagnostic equation for the daily maximum urban heat island effect for cities in northwestern Europe. *International Journal of Climatology, 37*(1), 443–454. https://doi.org/10.1002/joc.4717
