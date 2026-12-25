# Common questions

## What is Clima Toolbox?
Clima Toolbox is a set of seven free, open-source browser apps for climate analysis and early-stage architectural design. They cover weather files, future climate, climate comparison, outdoor comfort, rooms and facades, and the carbon budget of a building. It is made by [Giovanni Betti](about.html) in Berlin.

## Why "Clima" and not "Climate"?
*Clima* is the Italian word for climate. The name goes back to the CBE Clima Tool. Three Italians worked on it, Giovanni Betti, Stefano Schiavon and Federico Tartarini, at the time one in Berlin, one in Berkeley and one in Singapore. Clima Toolbox keeps the Italian word.

## Is it free? Do I need an account?
It is free, and there is nothing to install or sign up for. The code is under the MIT licence, the texts under CC BY 4.0. Weather files you load stay on your computer.

## Is this the same as the Climate Toolbox?
No. The [Climate Toolbox](https://climatetoolbox.org/) at climatetoolbox.org shows past and projected climate and hydrology of the contiguous United States. Clima Toolbox, without the "te", is for designing buildings and outdoor spaces, with weather files from all over the world. The two projects are not related.

## How does it relate to the CBE Clima Tool?
The [CBE Clima Tool](https://clima.cbe.berkeley.edu/) is a web app for the analysis of EPW weather files, developed at the Center for the Built Environment, UC Berkeley. Giovanni Betti is one of its authors. Clima Toolbox is a separate project with its own code. It goes from the weather file on to outdoor comfort, rooms and facades, and carbon budgets.

## Where can I download an EPW weather file?
Open [Clima Map](map/), search for a place or click on the map, and download the file. It lists nearly 30,000 weather stations and 67,000 typical-year files from Climate.OneBuilding.org and the EnergyPlus collection, with elevation and climate type for the nearest stations.

## How do I make a weather file for a future climate?
Open an EPW file in [Clima Morph](morph/), choose +1.5, +2 or +3 °C of global warming, and download the new EPW file. The change for each month comes from the IPCC AR6 Atlas for the region of the file. The result can be read by EnergyPlus, Ladybug and other simulation tools. [How it works](methods/morph.html).

## How do I add the urban heat island to a weather file?
Clima Morph can also warm the hourly air temperature of an EPW file for an urban site. You describe the neighbourhood by how much sky is visible and how much of it is green. Trees cool the days where they cover 40 % of the surrounding blocks or more. The equation was made for cities in northwestern Europe; elsewhere it is an estimate. Clima Compare, Macro, Micro and Room open the new file and say what was changed. [How it works](methods/climate.html).

## How can I compare the climate of two cities?
Open both weather files in [Clima Compare](compare/). It sets them side by side on the same scales, in solar time and with the seasons aligned, and describes which design strategies carry over from one place to the other.

## Which design strategies suit my climate?
[Macro Clima](macro/) reads an EPW file and shows temperature, humidity, sun, wind, rain and comfort through the year. It counts for how many hours strategies such as shading, thermal mass or night ventilation help, today and in a warmer climate.

## How can I test outdoor comfort in a square, street or courtyard?
[Micro Clima](micro/) compares trees, canopies, paving, walls, courtyards and streets by the hours of comfort they add or take away. It uses the Universal Thermal Climate Index (UTCI), hour by hour for a whole year.

## How large should the windows be?
It depends on climate, orientation and use. [Room Clima](room/build/) tests combinations of window size, glazing, shading, ventilation and thermal mass for a room, and shows which of them meet targets for daylight, overheating and energy, with their whole-life carbon.

## How much carbon may a new building emit to stay in line with 1.5 °C?
[Clima Budget](budget/) gives the budget in kg CO₂e per m² for 39 countries, by year of completion and use, for construction and fifty years of operation. It follows the method of Betti et al. (2025) and splits the budget by building component. [How it works](methods/budget.html).

## Can I trust the results?
The models are checked against established tools, among them EnergyPlus, Radiance, Ladybug and pvlib. The [validation page](validation.html) lists results and known limits. The apps are meant for early design; check results that matter with a detailed simulation.

## How do I cite Clima Toolbox?
Betti, G. (2026). *Clima Toolbox: Open browser tools for climate analysis and early-stage building design* [Computer software]. Zenodo. [https://doi.org/10.5281/zenodo.24421063](https://doi.org/10.5281/zenodo.24421063). This DOI covers all versions and leads to the latest one. If your results depend on a particular version, give its number and use the DOI of that version, listed on the same Zenodo page. Zenodo also exports the reference for BibTeX and other formats.
