# Room Clima: how the design search works
Room Clima looks for the best design of a room among thousands of combinations. It simulates about a tenth of them. This page explains how it chooses which ones, step by step, and what was done to check that the best one is not missed.

The numbers and figures come from one real search: an office in Mannheim facing south, with the default settings of release 0.30.0. Other rooms and climates give other numbers. Since release 0.32.0 the convection inside follows the temperature difference, and since release 0.31.0 the outer surfaces lose heat by the wind at the facade; the same run now gives slightly different values, and the search works as described.

## The question
A design is one choice for each measure: window size, outdoor shading, glass, wall insulation, thermal mass, blinds, window opening by day and by night. In the example 8 measures have 2 to 5 choices each. That makes 12,150 designs.

There is no single best design. A larger window gives more daylight and more overheating. Less overheating can need more heating in winter. So the search does not follow one number. It looks for the **trade-offs**: designs where no other
design is at least as good in daylight, overheating and energy, and better in one of them. Together they are called the front.

![A design drawn as a line across eight measures, with its single changes as dots and a pair of changes as a dashed line](img/search-step.svg)

The search moves in this space by small steps. Two designs are neighbours if they differ in one choice. The design in the figure has 19 neighbours.

## The way from 12,150 designs to one
![The steps of the search from every combination to the recommendation, with the number of designs at each step](img/search-flow.svg)

**Daylight first.** Daylight depends on the window, the outdoor shading, the glass and the blinds only. It is simulated once for each of the 25 pairs of window size and outdoor shading, with the readings for every glass and blind. Designs below the minimum of EN 17037 (CEN, 2018) are left out
before any thermal simulation. In the example 9,396 remain.

**Every other design costs a simulation.** Each design tried is simulated hour by hour for a year, once with heating only and once with heating and cooling. In Germany a third year gives the energy with the internal heat of DIN V 18599-10.

## The four steps of the search
Each picture shows all 9,396 designs in light grey, by energy and overheating. Dots are designs the search simulated: coloured in this step, dark grey in an earlier one. Daylight is the third direction and is not visible here, so some dots lie behind the front.

<p class="figs"><img src="img/search-1.svg" alt="Step 1: 60 designs spread over the whole cloud"><img src="img/search-2.svg" alt="Step 2: 120 more designs, closer to low energy and low overheating"><img src="img/search-3.svg" alt="Step 3: 628 more designs along the lower edge of the cloud"><img src="img/search-4.svg" alt="Step 4: 53 more designs around the one with the lowest carbon; the best design and the lowest-carbon design are marked"></p>

**1. Spread.** 60 designs are placed across the whole space, so that every choice appears about equally often. They show roughly where the good designs lie. In the example none of them meets every target yet.

**2. Vary.** In four rounds of 30, the search picks a design on the front, changes one choice at random (in three of ten cases two), and simulates the result. Good designs are the parents of new ones. After this step 10 designs meet every target.

**3. Follow the front.** From here on nothing is random. For every design on the front, every neighbour is simulated. New designs that reach the front have their own neighbours simulated, and so on, until a round brings nothing new to the front. This method is known as Pareto local search (Paquete et al., 2004).
Designs on the front that are far from the targets are not followed: with a low-energy design that overheats heavily, more of the same kind would not help. "Far" means a shortfall larger than the target itself. If no design comes that close, as in hot climates, the bar moves to twice the smallest shortfall found.
After this step 65 designs meet every target.

**4. Lowest carbon.** Carbon over 50 years is not one of the three directions of the front. So a last step starts from the design with the lowest carbon among those that meet every target, and tries every neighbour and every pair of changes. Embodied carbon is known without a simulation. A pair is simulated
only if its embodied carbon still allows a lower total. When a better design is found, the step starts again from there. Pairs matter: in a dwelling in Bologna, single changes alone ended at 64 kg CO₂e/m², where 47 were possible.

In total 861 of 9,396 designs were simulated, 9 %.

Window sizes are searched in steps of 15 %: 20, 35, 50, 65 and 80 % of the facade. A fifth step can make them finer.

## Finer window sizes, in steps of 5 %
This step is off at first. It is switched on under "Finer window sizes", before or after a run.

1. **Which sizes.** Room takes the best design of each facade under each of the seven priorities and adds the sizes 5 and 10 % below and above its window. Around 50 % these are 40, 45, 55 and 60 %. Nothing is added below 20 or above 80 %.
2. **Daylight again.** Every new size gets its own daylight simulation, with each of the five outdoor shadings. Nothing is interpolated between the old sizes. Designs below the daylight minimum drop out, as before.
3. **Follow the front again.** The designs already simulated stay. From the front, the search changes window size, outdoor shading and blinds until nothing better appears. Glass, insulation, mass and ventilation stay as they are in each design, and the step for the lowest carbon is not repeated.

In the example the sizes 40, 45, 55, 60, 70 and 75 % were added. That took 30 daylight simulations, 196 more designs and 22 seconds on two processor cores.

The table shows the best design of the example at each window size, with everything else unchanged. Useful daylight means between 300 and 3,000 lux.

| Window | Useful | Too dark | Too bright | Overheating, K·h a year | Energy, kWh/m²a |
|---|--:|--:|--:|--:|--:|
| 35 % | 50 % | 46 % | 4 % | below the daylight minimum | |
| 40 % (new) | 56 % | 39 % | 5 % | 38 | 17.4 |
| 45 % (new) | 60 % | 35 % | 5 % | 48 | 16.7 |
| **50 %** | 63 % | 32 % | 6 % | 54 | 16.1 |
| 55 % (new) | 65 % | 29 % | 7 % | 67 | 15.5 |
| 60 % (new) | 66 % | 27 % | 8 % | 83 | 15.1 |
| 65 % | 67 % | 25 % | 8 % | 98 | 14.8 |
| 70 % (new) | 68 % | 23 % | 9 % | 116 | 14.5 |
| 75 % (new) | 68 % | 22 % | 10 % | 139 | 14.2 |
| 80 % | 68 % | 21 % | 11 % | 160 | 14.0 |

The first steps bring the most daylight: 6 points from 35 to 40 %, 2 points from 50 to 55 %. Above 70 % hardly any is gained, because the hours that are no longer too dark become too bright.

**What it changes.** In the example the 50 % window stays the best under five of the seven priorities. Where energy counts most, alone or with comfort, a 60 % window takes the place of 65 %, and energy falls from 13.2 to 12.4 kWh/m²a at the same daylight. Under all seven the result was the best of all 23,976 designs with these sizes.

## From the search to the recommendation
1. **Targets first.** Designs that meet every target come before all others: daylight, overheating, energy, and in Germany the summer check of DIN 4108-2.
2. **Score.** They are ranked by one score from daylight, comfort and energy, weighted by the priority chosen. Another priority ranks the same designs again; nothing has to be simulated.
3. **The whole building.** Glass, insulation and thermal mass are chosen once for all rooms. Window, shading, blinds and ventilation can differ by facade.
4. **Misuse.** The best design is tested with no night ventilation, blinds never lowered, and 30 % more internal heat. If every room passes, it is recommended. If not, up to 60 designs near the best are tested, and the one that suffers least is recommended.

Scores and targets are described on the [method page of Room Clima](room-clima.md), the last step under [how the recommendation was developed](room-clima-decisions.md).

## How sure is it?
A search of this kind can miss the best design. So it was compared with the simulation of every design, for seven rooms in five climates:

- The best design was found in 49 of 49 tests (seven rooms, seven priorities).
- The design with the lowest carbon was found in all 5 rooms where a design meets every target. In the release before, the search missed it in one of them, so this step is less certain than the others.
- 422 of 463 designs on the front were found. The search does not follow trade-offs far from the targets, so it does not complete the front there.
- The search simulated 7 to 10 % of the designs, in the two hot climates 4 %.

The full study is in [validation/search/](../../validation/search/README.md). The same inputs always give the same result: the random choices of steps 1 and 2 start from a fixed number, and the number of processor cores changes the time but not the designs.

**Limits.** The search finds the best among the choices offered, not the best imaginable room. It was compared with every design in seven rooms, and with the finer window sizes in one. The shape of the room and its use are inputs, not searched. All results carry the error of the models behind them.

## References
<!-- refs: paquete2004 cen17037 -->

CEN. (2018). *EN 17037:2018 Daylight in buildings*. European Committee for Standardization.

Paquete, L., Chiarandini, M., & Stützle, T. (2004). Pareto local optimum sets in the biobjective traveling salesman problem: An experimental study. In X. Gandibleux, M. Sevaux, K. Sörensen, & V. T'kindt (Eds.), *Metaheuristics for multiobjective optimisation* (pp. 177–199). Springer. https://doi.org/10.1007/978-3-642-17144-4_7
