# Future climate and heat island: the same in every app

Largest hourly difference from the shared core (`shared/climamods.js`, `prepWeather`, as Clima Morph, Clima Compare and Room Clima call it), over 8,760 hours.
Air temperature and dew point in K, relative humidity in percentage points, long-wave sky radiation used by the app in W/m².
Micro Clima adds the heat island to the air inside its engine, checked in `../urban-heat-island/`; here only its future climate and sky radiation are compared.
"Sky unchanged by the heat island": largest difference between the sky radiation with and without the heat island (should be 0).

Core fingerprints: shared 4b55438982a5, Micro Clima 4b55438982a5, Room Clima 4b55438982a5 (identical).

| File | Sky radiation | Case | Macro: air / dew point / RH / sky | Room: air / dew point / RH / sky | Micro: air / dew point / sky | Sky unchanged by the heat island |
|---|---|---|---|---|---|---|
| DEU_BE_Berlin-Tegel.AP.103820_TMYx | in file | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| DEU_BE_Berlin-Tegel.AP.103820_TMYx | in file | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| DEU_BE_Berlin-Tegel.AP.103820_TMYx | in file | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| DEU_BE_Berlin-Tegel.AP.103820_TMYx | removed | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| DEU_BE_Berlin-Tegel.AP.103820_TMYx | removed | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| DEU_BE_Berlin-Tegel.AP.103820_TMYx | removed | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| DEU_BW_Mannheim.107290_TMYx.2007-2021 | in file | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| DEU_BW_Mannheim.107290_TMYx.2007-2021 | in file | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| DEU_BW_Mannheim.107290_TMYx.2007-2021 | in file | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| DEU_BW_Mannheim.107290_TMYx.2007-2021 | removed | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| DEU_BW_Mannheim.107290_TMYx.2007-2021 | removed | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| DEU_BW_Mannheim.107290_TMYx.2007-2021 | removed | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| EGY_QH_Cairo.Intl.AP.623660_TMYx | in file | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| EGY_QH_Cairo.Intl.AP.623660_TMYx | in file | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| EGY_QH_Cairo.Intl.AP.623660_TMYx | in file | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| EGY_QH_Cairo.Intl.AP.623660_TMYx | removed | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| EGY_QH_Cairo.Intl.AP.623660_TMYx | removed | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| EGY_QH_Cairo.Intl.AP.623660_TMYx | removed | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| RUS_MOS_Moscow-Bibirevo.276120_TMYx | in file | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| RUS_MOS_Moscow-Bibirevo.276120_TMYx | in file | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| RUS_MOS_Moscow-Bibirevo.276120_TMYx | in file | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| RUS_MOS_Moscow-Bibirevo.276120_TMYx | removed | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| RUS_MOS_Moscow-Bibirevo.276120_TMYx | removed | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| RUS_MOS_Moscow-Bibirevo.276120_TMYx | removed | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| USA_FL_Miami.Intl.AP.722020_TMY3 | in file | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| USA_FL_Miami.Intl.AP.722020_TMY3 | in file | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| USA_FL_Miami.Intl.AP.722020_TMY3 | in file | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| USA_FL_Miami.Intl.AP.722020_TMY3 | removed | +2 °C | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.00 | n/a |
| USA_FL_Miami.Intl.AP.722020_TMY3 | removed | urban | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |
| USA_FL_Miami.Intl.AP.722020_TMY3 | removed | +3 °C, dense | 0.000 / 0.000 / 0.000 / 0.00 | 0.000 / 0.000 / 0.000 / 0.00 | n/a / n/a / 0.00 | 0.00 |

Largest over all: air 0.000 K, dew point 0.000 K, RH 0.000 points, sky radiation 0.000 W/m².
