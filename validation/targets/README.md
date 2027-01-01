# Daylight and energy targets of Room Clima (a choice of method)

**Question.** Room Clima answers with words for daylight ("sufficient", "good", "very good") and scores energy against a target and a limit. Where do these numbers come from, and what do they mean in practice?

**Result in short.**
- **The first values had no published source.** They were proposed when the scoring was designed (17 November 2026): 40, 60 and 80 % useful daylight for every use; energy target and limit 10 and 25 kWh/m²a for offices and
  schools, 6 and 15 for dwellings.
- **Daylight, offices and schools:** 40 and 60 % match EN 17037 (CEN, 2018) well. Rooms at its minimum level have a median of 44 % (offices) and 43 % (schools), at medium 60 and 59 %, at high 70 and 68 %. 80 % was
  stricter than the highest level of the standard.
- **Daylight, dwellings:** the same steps were too lenient. The useful range is wider there (100 to 2,000 lx), and even rooms below the EN 17037 minimum have a median of 59 %.
- **Energy:** in Mannheim the limit excludes few designs (1 to 16 %) and the target is met by 1 to 6 %. In the milder Bologna and San Francisco about half and three quarters of the designs meet it. In Ho Chi Minh City no design of the office reaches the limit.

**Decision of 23 December 2026 (release 0.25.0).** Daylight: 40, 60 and 70 % for offices and schools; 60, 70 and 80 % for dwellings. Energy: values kept, as our own proposal for temperate climates.

In dwellings the levels of EN 17037 overlap too much (medians 78, 81 and 80 %) for the steps to follow them; there the steps separate rooms below the minimum from the rest. The new target for dwellings does not change the search and
robustness studies: in the Mannheim dwelling every design that meets the EN 17037 minimum has at least 71 % useful daylight.

EN 17037's minimum is a separate condition: a room that misses it is not recommended, whatever its useful daylight share.

## Daylight
**Method.** The app's own engine, cellular room: 5 window sizes, 5 fixed shadings, 4 orientations, 6 glazings; no, interior and exterior blind; the 6 bundled climates; 10,800 cases per use.
EN 17037 levels are taken without blinds, the useful daylight share with blinds as operated. Useful range 300 to 3,000 lx in occupied hours (offices, schools), 100 to 2,000 lx in daylight hours (dwellings).

| Use | EN 17037 level | Cases | Useful daylight share: median (10th to 90th percentile) | not enough | sufficient | good | very good |
|---|---|---|---|---|---|---|---|
| office | below minimum | 2403 | 17 % (4 to 40) | 90 % | 10 % | 0 % | 0 % |
| office | minimum | 2127 | 44 % (16 to 69) | 43 % | 33 % | 16 % | 8 % |
| office | medium | 3318 | 60 % (30 to 80) | 20 % | 31 % | 16 % | 33 % |
| office | high | 2952 | 70 % (43 to 81) | 8 % | 21 % | 22 % | 49 % |
| school | below minimum | 3126 | 18 % (6 to 38) | 92 % | 8 % | 0 % | 0 % |
| school | minimum | 2784 | 43 % (18 to 68) | 45 % | 32 % | 17 % | 6 % |
| school | medium | 3681 | 59 % (31 to 79) | 19 % | 33 % | 18 % | 30 % |
| school | high | 1209 | 68 % (43 to 79) | 7 % | 25 % | 22 % | 46 % |
| dwelling | below minimum | 2862 | 59 % (28 to 78) | 51 % | 21 % | 20 % | 7 % |
| dwelling | minimum | 2967 | 78 % (56 to 86) | 13 % | 14 % | 34 % | 38 % |
| dwelling | medium | 3648 | 81 % (68 to 88) | 6 % | 7 % | 33 % | 54 % |
| dwelling | high | 1323 | 80 % (67 to 89) | 1 % | 14 % | 37 % | 48 % |

**Other published thresholds, which use other measures.** IES LM-83 calls 55 % and 75 % of the floor "nominally accepted" and "preferred", for 300 lx in at least half the hours. The English school building programme asked for
80 % useful daylight on average, but for 100 to 3,000 lx. Neither can be carried over directly to a share of 300 to 3,000 lx.

## Energy
**Method.** Every design of a facade that meets the daylight minimum, simulated for the search study (`../search/`). Delivered electricity in kWh/m²a: heating with a COP of 3, cooling, fans and, in offices, lighting. Mannheim, Bologna and San Francisco with release 0.29.0, in Mannheim
with the gains of DIN V 18599-10 for energy; Phoenix and Ho Chi Minh City with release 0.22.0 and its wall values.

| Facade | Target / limit | Designs | Energy: lowest, 10th percentile, median, 90th percentile | At or below the target | At or below the limit |
|---|---|---|---|---|---|
| mannheim dwelling W | 6 / 15 | 7614 | 5.5, 6.7, 9.2, 13.1 | 2 % | 95 % |
| mannheim office S | 12 / 27 | 9396 | 6.9, 12.5, 16.2, 19.7 | 6 % | 99 % |
| mannheim office corner | 12 / 27 | 12150 | 9.6, 16.6, 21.9, 31.9 | 1 % | 84 % |
| bologna dwelling S | 6 / 15 | 19116 | 0.6, 2.8, 6.1, 10.3 | 49 % | 96 % |
| ho chi minh office E | 10 / 25 | 20412 | 35.4, 39.7, 45.0, 70.1 | 0 % | 0 % |
| phoenix office S | 10 / 25 | 20574 | 17.3, 21.7, 24.5, 37.9 | 0 % | 60 % |
| san francisco office W | 10 / 25 | 19116 | 2.4, 5.5, 8.4, 11.7 | 76 % | 100 % |

**What the gains of DIN V 18599-10 change.** Before release 0.29.0 the energy in Germany was computed with the higher internal gains of DIN 4108-2. With the present ones the lowest value, the 10th percentile and the median in Mannheim rise by 0.3 to 2.0 kWh/m²a, and fewer
designs meet the targets: 2 % instead of 7 (dwelling) and 6 % (south office). Offices in Germany therefore have 12 and 27 kWh/m²a in place of 10 and 25 since 1 January 2027 (`score.energy.de`): 6 and 1 % of the designs meet the target again, as before the change of the gains. Dwellings keep 6 and 15.

**For comparison.** The Passive House criterion of 15 kWh/m²a of space heating demand (Passive House Institute, 2013) is 5 kWh/m²a of electricity at a COP of 3. The dwelling target of 6 is close to it. The
office target of 10 leaves about 5 for cooling, fans and lighting. This is a plausibility check, not where the numbers came from. Schools were not simulated in the search study; they use the office values.

## How to rerun
```
cd targets && for u in office school dwelling; do node daylight.js $u; done && node daylight.js report    # about 10 minutes each
node energy.js                                                                                      # after the search study
```

**Run.** 23 December 2026, release 0.25.0 (daylight); energy 1 January 2027, release 0.29.0. The daylight code and the levels it uses have not changed since.

## References
<!-- refs: cen17037 phi2013 -->

CEN. (2018). *EN 17037:2018 Daylight in buildings*. European Committee for Standardization.

Passive House Institute. (2013). *Certified Passive House: Criteria for non-residential Passive House buildings*. https://passiv.de/downloads/03_building_certification_criteria_archive_2015_08_non-res_en.pdf
