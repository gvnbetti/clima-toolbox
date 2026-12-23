# Micro Clima: how much the uncertain values matter

**Question.** If a value of the model were different, would the app recommend another design, and how much comfort would the original design lose?

**Result in short.**
- For a given space the recommended design stays the same in 3,108 of 3,420 comparisons (91 %). In 3,406 (99.6 %) it stays within 1 point of the best.
- **Wind in streets** is the only value that matters much, and only in one of six climates. In San Francisco, windy and cool in summer, twice the wind makes shelter all year better than a
  removable winter screen, by 7 to 9 points. In the other five climates no value costs more than 2.6 points.
- The four assumptions (partial and full shelter, wind in courtyards, moisture of gravel) cost at most 1.8 points.

## Method
- Nineteen values, each set to the low and the high end of its range, one at a time. Where the values and ranges of wind, moisture and canopy cooling come from is on the
  [method page](../../docs/methods/micro-clima.md#values-and-their-sources); the other ranges are set by us around the sources in the app's guide.
- Six climates; three uses (café 11:00 to 22:00, seated; square 08:00 to 22:00; all hours); an urban neighbourhood (sky view factor 0.6, vegetation 0.2, canopy 10 %).
- 700 designs: five shadings, seven grounds, four wind exposures, in five spaces (open field, wall to the south, courtyard and streets with H/W 1).
- **Space given:** the best shading, ground and wind within each space. **Space free:** the best of all 700.
- **Loss:** occupied hours without thermal stress (UTCI 9 to 26 °C), in percentage points, given up by keeping the design found with the default values.

## Results
| Value | Default | Low | High | Basis | Same design, space given | Largest loss, space given (points) | Same design, space free | Largest loss, space free (points) | Lowest rank correlation |
|---|---|---|---|---|---|---|---|---|---|
| Wind in streets | 0.32 / 0.28 / 0.22 | × 0.7 | × 2.3 | source | 158 of 180 | 9.4 | 33 of 36 | 0.4 | 0.753 |
| Shade edge (sun altitude) | 25 to 45° | 15 to 35° | 35 to 55° | derived | 159 of 180 | 2.6 | 30 of 36 | 3.0 | 0.889 |
| Wind in courtyards | 0.32 / 0.28 / 0.22 | × 0.5 | × 1.6 | assumption | 167 of 180 | 1.8 | 23 of 36 | 2.0 | 0.898 |
| Sun through a tree in leaf | 12 % | 5 % | 20 % | source | 123 of 180 | 1.7 | 21 of 36 | 0.8 | 0.986 |
| Full wind shelter and seasonal screen | 0.35 | 0.2 | 0.5 | assumption | 171 of 180 | 0.9 | 33 of 36 | 0.6 | 0.947 |
| Sky covered by a tree | 70 % | 55 % | 85 % | derived | 142 of 180 | 0.8 | 26 of 36 | 0.2 | 0.993 |
| Sun through a membrane | 10 % | 5 % | 20 % | source | 149 of 180 | 0.8 | 29 of 36 | 0.6 | 0.983 |
| Sky covered by a membrane | 60 % | 45 % | 75 % | derived | 153 of 180 | 0.5 | 32 of 36 | 0.2 | 0.993 |
| Wind beside a single wall | 0.83 | 0.65 | 1 | derived | 177 of 180 | 0.4 | 32 of 36 | 0.7 | 0.988 |
| Sun through a bare tree | 50 % | 40 % | 65 % | source | 177 of 180 | 0.4 | 36 of 36 | 0.0 | 0.995 |
| Wall albedo | 0.3 | 0.2 | 0.5 | source | 168 of 180 | 0.4 | 32 of 36 | 0.2 | 0.956 |
| Sun absorbed by a membrane | 15 % | 5 % | 30 % | source | 165 of 180 | 0.3 | 31 of 36 | 0.1 | 0.996 |
| Moisture of grass | 0.35 | 0.2 | 0.5 | source | 158 of 180 | 0.2 | 32 of 36 | 0.0 | 0.995 |
| Leaf stomatal resistance | 200 s/m | 100 s/m | 400 s/m | source | 168 of 180 | 0.1 | 34 of 36 | 0.0 | 0.999 |
| Daytime canopy cooling at 80 % canopy * | 1 K | 0.5 K | 1.5 K | source | 163 of 180 | 0.1 | 31 of 36 | 0.1 | 0.991 |
| Wind at body height | 0.7 | 0.6 | 0.8 | derived | 171 of 180 | 0.0 | 35 of 36 | 0.0 | 0.998 |
| Moisture of permeable paving | 0.08 | 0.04 | 0.12 | source | 179 of 180 | 0.0 | 36 of 36 | 0.0 | 0.997 |
| Partial wind shelter | 0.65 | 0.5 | 0.8 | assumption | 180 of 180 | 0.0 | 36 of 36 | 0.0 | 0.972 |
| Moisture of gravel | 0.02 | 0 | 0.05 | assumption | 180 of 180 | 0.0 | 36 of 36 | 0.0 | 0.998 |

\* With 80 % canopy in the neighbourhood; at the 10 % of the other cases it has no effect.

## What the new wind values change
The same comparison with the wind factors of release 0.24.0 in enclosures, against the new ones: for a given space the same design in 68 of 90 cases. Outside San Francisco the loss is at most
0.7 points. In San Francisco the earlier values recommended shelter all year in streets, the new ones a removable winter screen (7 to 10 points apart). The comfort
hours themselves change more than the recommendation: in Mannheim a street gains 5 to 7 points of all hours without thermal stress, in Ho Chi Minh City it loses 1 to 5.

## Limits
One value at a time, so combinations of errors are not covered. The study says how much a value matters, not whether it is right.

## Run
23 December 2026, release 0.25.0. `node verify_dump.js`, then `node sensitivity.js 0` to `5` (one climate each, about 7 minutes), then `node sensitivity.js report`.
This replaces the study of October 2026 on version 6.
