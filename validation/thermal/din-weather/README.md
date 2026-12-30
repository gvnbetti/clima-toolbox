# Room Clima: DIN 4108-2 weather, and the gains of DIN V 18599-10

Two questions left open because the sources were thought to be missing: does the summer check give the same verdict on the weather the standard names, and what
would the usage profiles for energy change?

## Method
- **Weather.** DIN 4108-2 (DIN, 2013) names the test reference years of 2011 (Bundesinstitut für Bau-, Stadt- und Raumforschung, 2011): Rostock-Warnemünde for region A, Potsdam for B,
  Mannheim for C. They are compared with the typical-year files the apps bring along: Berlin-Tegel for B, Mannheim for C. There is none for A.
- **Designs.** 160 per use, balanced over every option of the app and four orientations, in a cellular room. The app's own engine and its DIN 4108-2 check.
- **Gains.** DIN V 18599-10 (DIN, 2018), table 5 for the single office (no. 1) and the classroom (no. 8), table 4 for the multi-family house. Only the daily amount is changed; hours and days of use stay
  those of DIN 4108-2. The profile counts people and equipment; lighting is calculated separately in DIN V 18599 and is not added here.

## Results
See [results.md](results.md).

- **Mannheim (C):** the same verdict for 99 % of the office designs and 97 % of the dwellings.
- **Berlin against Potsdam (B):** the same verdict for 95 and 91 %. Berlin-Tegel is warmer, so the app is on the strict side.
- **Office energy:** with the gains of DIN V 18599-10 the mean heating demand rises from 34.4 to 43.9 kWh/m²a and cooling falls from 10.5 to 6.4 kWh/m²a. The order of the designs changes little (rank correlation 0.95).
- **School and dwelling:** heating rises by 3.1 and 1.6 kWh/m²a, cooling falls by 1.7 and 0.7 kWh/m²a.

## What follows
The app keeps one run for comfort and energy. A separate energy run with DIN V 18599-10 would be closer to a German energy calculation, but adds a run to every design, and the energy targets would have to be set
again. This is open.

## Limits
One room, three files, and only the sum of the gains. The test reference years are not in the repository; Climate.OneBuilding.org offers them as EPW files.

## How to rerun
```
TRY_DIR=/folder/with/the/three/files node check.js     # about six minutes; file names contain TRY2010_02, TRY2010_04, TRY2010_12
```

**Run.** 30 December 2026, after release 0.28.0.

## References
<!-- refs: din4108 bbsr2011 din18599_10 -->

Bundesinstitut für Bau-, Stadt- und Raumforschung. (2011). *Aktualisierte und erweiterte Testreferenzjahre von Deutschland für mittlere und extreme Witterungsverhältnisse*. BBSR; Deutscher Wetterdienst.

DIN. (2013). *DIN 4108-2:2013-02 Wärmeschutz und Energie-Einsparung in Gebäuden: Teil 2: Mindestanforderungen an den Wärmeschutz*. Beuth.

DIN. (2018). *DIN V 18599-10:2018-09 Energetische Bewertung von Gebäuden: Teil 10: Nutzungsrandbedingungen, Klimadaten*. Beuth.
