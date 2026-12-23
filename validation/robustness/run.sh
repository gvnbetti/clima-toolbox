#!/bin/sh
# Robust choice: the app's slips, then the same designs in EnergyPlus. Needs WORK/search/<case>.result.json from ../search.
set -e
cd "$(dirname "$0")"; : "${WORK:=$(cd .. && pwd)/_work}"; export WORK
node slips.js "$@"
export STUDY=robustness PICKS="$WORK/robustness/picks.json"
cd ../thermal/near-optimal; node dump.js; node control.js
for c in end step; do for s in "" win night blind gain; do CONTROL=$c SLIP=$s MODES=heat python3 ep_control.py; done; done
cd ../../robustness; python3 analyse.py
