# Clima Toolbox (clima-toolbox)

Seven browser tools for climate analysis, design guidance and carbon budgets at the early stage of architectural projects.

| App | What it does | Folder |
| --- | --- | --- |
| [Clima Map](https://climatoolbox.org/map/) | Finds a weather file: about 30,000 stations and 67,000 files on a map, nearest stations to any point, one-click download | `map/` |
| [Clima Morph](https://climatoolbox.org/morph/) | The one place to change a weather file: future climate, urban heat island and tree canopy, written into a valid EPW file for the other apps, EnergyPlus, Ladybug and other tools | `morph/` |
| [Clima Compare](https://climatoolbox.org/compare/) | Two weather files side by side: two places, two periods of one place, or a place today against a warming level; every figure computed by Macro Clima's code, with a written reading of what carries over | `compare/` |
| [Macro Clima](https://climatoolbox.org/macro/) | Climate analysis of a weather file: comfort, solar, wind, strategies, future climate compared | `macro/` |
| [Micro Clima](https://climatoolbox.org/micro/) | Site and street-scale climate: outdoor comfort, shading, ground, wind, enclosure | `micro/` |
| [Room Clima](https://climatoolbox.org/room/) | Room and facade guidance: searches window size, glazing, shading, ventilation, mass and fans against daylight, comfort, energy and carbon targets; DIN 4108-2 summer check | `room/` |
| [Clima Budget](https://climatoolbox.org/budget/) | Greenhouse gas budget of a new building from country, completion year and floor area per use: sector pathway budget after the method of [Betti et al. (2025)](https://journal-buildingscities.org/articles/10.5334/bc.664) with CRREM v2.05, allocated (fair-share) budget, budgets per component, LCA check | `budget/` |

All seven apps are published at https://climatoolbox.org/ as static web pages. They compute in the browser; your files and
inputs are not sent to us.

Code under the MIT licence (`LICENSE`); documentation, notes and validation results under CC BY 4.0
(`LICENSE-docs.md`). To cite, see `CITATION.cff`.

## Layout

```
index.html    home page, written by shared/mkhome.js
map/          Clima Map (index.html, app.js, Leaflet 1.9.4 in vendor/); reads the station catalogue in macro/data/
morph/        Clima Morph (index.html, app.js, guide.js, epwout.js: writes the morphed EPW); loads macro/core.js (reader),
              macro/future.js, macro/regions.js and shared/climamods.js
compare/      Clima Compare (index.html, app.js, guide.js); loads Macro Clima's core.js, kit.js and sections.js, and
              shared/climamods.js, so every figure is Macro Clima's
macro/        Macro Clima source (index.html, app.js, core.js, sections.js, future.js, regions.js)
micro/        Micro Clima (single built file)
budget/       Clima Budget (index.html, app.js, guide.js, core.js: the calculation; data/reference.js written by mkdata.py,
              data/verification.js written by validation/clima-budget/verify.js; DATA-NOTICE.md)
room/         Room Clima
  src/          register.js (every constant with source and status), core.js (daylight, rules, search), shell.html, page.html,
                wxdata.line (bundled weather)
  build.py      assembles build/index.html and build/worker.js
  index.html    short address: climatoolbox.org/room/ opens build/
  build/        built app as published
  edits/        scripted edits used to make each phase (history of changes)
  vendor/       clima-thermal, the thermal engine: a library of its own, https://github.com/gvnbetti/clima-thermal. To change
                the engine, change it there, run its validation, and copy its dist/ here (clima-thermal.sha256 names the file)
  tests/        Node harness (h16.js) and checks; pw/ browser tests (Playwright, headless Chrome)
shared/ui/    the new design: ui.css (type, spacing, lines), fonts, tour.js ("Quick tour": the steps of every tool), export.js (saves any drawing as SVG or PNG with title,
              unit, scale, key, filters and source). In use on the home page and in Macro Clima
              units.js: the switch between SI and imperial units in Compare, Morph and Micro; units_test.py checks it in a browser
              lines.js: line weights, 1, 2 or 3 px as seen, for every drawing at every size
shared/home/  strip of drawings on the home page
shared/       climamods.js: the calculation core shared by Macro, Micro and Room Clima (sun, Perez,
              psychrometrics, SolarCal, UTCI, future climate, urban heat island), generated from Macro Clima by
              mkmods.py; addcore.py puts it into Micro Clima's engine; wxrecord.py: turns an EPW file into a bundled
              weather record; addbar.py: the Clima Toolbox bar at the top of every app (rerun after
              editing it: map, macro, micro, and room/src/shell.html, then rebuild Room);
              mkhome.js: writes index.html, its strip of drawings from the repository's data;
              mkvalidation.py: writes validation.html from validation/README.md;
              textpage.py: the frame of every page of text; mktexts.py: writes about.html and impressum.html from docs/;
              stamp.py: marks every script and style sheet in the pages with its content; run last, after any change;
              mkmethods.py: writes methods.html and methods/*.html from docs/methods/*.md;
              bib.py: every reference, in APA style; mkrefs.py: writes the reference list of each method and
              validation page from the keys in its "<!-- refs: ... -->" line (run before mkmethods/mkvalidation);
              fonts/ (IBM Plex, OFL), icons/ (the seven logos)
docs/         methods/: what each app computes, with its models, assumptions and sources
validation/   verification and validation of the models, by model: reports, scripts and results
              (thermal, daylight, climate reading, future climate, urban heat island, outdoor comfort, Clima Morph's file,
              Clima Compare)
```

## Build and test Room Clima

```
cd room
python3 build.py                      # writes build/index.html and build/worker.js
node tests/smoke.js                   # engine smoke test
node tests/modcheck.js                # shared modifiers against Macro Clima
python3 tests/pw/p2.py build          # browser run, Mannheim south office (needs Playwright and Chrome)
python3 tests/names_test.py           # names in a user's files are never run as markup (needs Playwright)
```

## Checks

```
python3 shared/check.py               # needs Node.js and Python-Markdown (pip install markdown); about ten seconds
```
Runs the calculation checks that need no outside tool and makes sure that every generated file is up to date with its source; an old one is
written new, ready to commit. GitHub runs the same on each pull request (`.github/workflows/checks.yml`). The studies with EnergyPlus,
Radiance and SOLWEIG and the browser tests stay manual.

## Versions

One release number covers the whole toolbox: the seven apps, the shared calculation core and the validation. It is in
`VERSION`, shown at the foot of the home page and in every saved picture (each page carries it, written by `shared/addbar.py`), in `CITATION.cff`, and
each release is a git tag (`v0.9.0`). 0.x releases are betas; 1.0.0 will be the first finished release. The minor
number goes up with new features, the last with fixes. The earlier histories (Room Clima v1 to v17, Micro Clima v1 to
v8) are kept in the apps' version notes.

## Validation

`validation/README.md` summarises every study: what is compared, against which reference, on which base cases, and
with what result. Each folder has its own report and the scripts to rerun it. The methods of the apps are described
in `docs/methods/`.

## Shared code

Macro, Micro and Room Clima compute sun position, sun on surfaces, psychrometrics, SolarCal, UTCI, future climate and the urban
heat island with the same code: `shared/climamods.js`, copied verbatim from Macro Clima. Clima Morph loads the same file
and writes its hourly values into the EPW it exports (`morph/epwout.js`). After changing any of these in
Macro Clima:
```
python3 shared/mkmods.py macro shared/climamods.js     # regenerate the core
python3 shared/addcore.py micro/index.html             # into Micro Clima's engine
cd room && python3 build.py                            # into Room Clima
```
Do not edit the generated file. The future-climate data (`macro/future.js`, `macro/regions.js`) are also read by
Micro and Room Clima from Macro Clima's folder.

## Search engines

`shared/seo.py` holds the title and description of every page in one table and writes them into the page heads, with the canonical address, preview image and
structured data; it also writes `robots.txt`, `sitemap.xml` and `llms.txt`. The page generators call it. After adding a page or changing a text:
```
python3 shared/mkquestions.py     # questions.html, from docs/questions.md
python3 shared/seo.py             # all pages, after the last commit that changes one (dates in the sitemap)
python3 shared/seo.py --check
```
`.github/workflows/indexnow.yml` tells Bing and other IndexNow search engines about changes to `main`. Google is told through the sitemap in Search Console.

## CRREM data in Clima Budget and Room Clima

The operational values in `budget/data/reference.js` derive from the CRREM v2.05 pathways (Carbon Risk Real Estate Monitor,
www.crrem.org) and are used with CRREM's permission for non-commercial use, with attribution. They are not covered by
the MIT and CC BY licences above: see `budget/DATA-NOTICE.md`. The data file is written by `budget/mkdata.py` from the
build of the source repository; `validation/clima-budget/` checks it.

The mean carbon factors of electricity by country in Room Clima (`carbon.grid.cc` in `room/src/register.js`) derive from the CRREM
emission factors v2.05 under the same conditions; `room/mkgrid.py` writes them from the workbook, which is not in the repository.

## Not in this repository

- Standard texts (DIN 4108-2, DIN EN 16798-1 and others): copyrighted, kept outside.

## Bundled weather

Room Clima (`room/src/wxdata.line`) and Micro Clima (inside `micro/index.html`) carry six typical years:

| City | File | Source |
| --- | --- | --- |
| Mannheim | DEU_BW_Mannheim.107290_TMYx.2007-2021 | TMYx, climate.onebuilding.org |
| Bologna | ITA_Bologna TMYx 2004-2018 | TMYx, climate.onebuilding.org |
| Dubai | ARE_DU_Dubai.Intl.AP.411940_TMYx | TMYx, climate.onebuilding.org |
| Ho Chi Minh City | VNM_SVN_Ho.Chi.Minh-Tan.Son.Nhat.Intl.AP.489000_TMYx | TMYx, climate.onebuilding.org |
| San Francisco | USA_CA_San.Francisco.Intl.AP.724940_TMY3 | TMY3, NREL |
| Phoenix | USA_AZ_Phoenix-Sky.Harbor.Intl.AP.722780_TMY3 | TMY3, NREL |

TMYx: Lawrie, L. K., Crawley, D. B. Development of Global Typical Meteorological Years (TMYx).
https://climate.onebuilding.org. TMY3: Wilcox, S., Marion, W. (2008) Users Manual for TMY3 Data Sets,
NREL/TP-581-43156. Both are published free of charge; the data keep their sources' terms.

The DIN 4108-2 summer check is defined on the German test reference years (TRY) of the DWD. Mannheim here is TMYx,
so the bundled DIN result is indicative. For a formal check, load the TRY file for the site.

## Visitor count

GoatCounter counts page views and a few actions, only on climatoolbox.org and without cookies. The bar (`shared/addbar.py`) defines `climaCount(name, title)`; an app calls it once the
action has succeeded. Names are fixed: never a place, file name, setting or result. A new action also needs a look at the privacy policy (`docs/impressum.html`).

| App | Actions |
|---|---|
| Map | `map-open-morph`, `-compare`, `-macro`, `-micro`, `-room` |
| Morph | `morph-file-saved` |
| Macro, Compare, Micro, Budget | `macro-export-svg`, `-png`, `-csv`, and the same for the others |
| Room | `room-run-started`, `room-run-finished`, `room-example-opened`, `room-report-pdf` (the report is ready and the print window opens; the browser does not say whether it was then saved or cancelled), `room-results-saved` |

`python3 shared/count_test.py` presses the buttons on a local copy under the public address and lists what would be sent; nothing reaches the counter.

## Third-party material

- IBM Plex fonts (SIL Open Font License 1.1), bundled in Room Clima.
- JSZip 3.10.1 (MIT or GPLv3, used under MIT), bundled in Room Clima and Micro Clima.
- fflate (MIT), bundled in Macro Clima.
- GoatCounter count.js (ISC), self-hosted in shared/ for the cookieless visitor count.
- Leaflet 1.9.4 (BSD-2-Clause), bundled in Clima Map. Base map tiles and place search: OpenStreetMap contributors (tile.openstreetmap.org, Nominatim).
