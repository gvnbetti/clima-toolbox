#!/bin/sh
# Outdoor comfort, SOLWEIG comparison: all runs for one climate. Usage: sh sv_batch.sh "<city>" [parallel jobs, default 2]
# Scenarios (shading, ground, wind, enclosure indices into Micro Clima's tables):
#   enclosures: the hard plaza (no shade, aged asphalt, exposed) in all 14 enclosures;
#   shade and ground: no shade, deciduous tree, evergreen tree, on aged asphalt and grass, in the open field and the
#   courtyard H/W 1. The fabric canopy and the other grounds have no SOLWEIG counterpart and are left out.
set -e
cd "$(dirname "$0")"
CITY="$1"; J="${2:-2}"; TAG=$(echo "$CITY" | tr -cd '[:alnum:]_')
SPECS="0,0,0,0 0,0,0,1 0,0,0,2 0,0,0,3 0,0,0,4 0,0,0,5 0,0,0,6 0,0,0,7 0,0,0,8 0,0,0,9 0,0,0,10 0,0,0,11 0,0,0,12 0,0,0,13
 0,6,0,0 0,6,0,8 2,0,0,0 2,6,0,0 2,0,0,8 2,6,0,8 3,0,0,0 3,6,0,0 3,0,0,8 3,6,0,8"
node sv_dump.js "$CITY" $SPECS
N=$(echo $SPECS | wc -w)
seq 0 $((N - 1)) | xargs -P "$J" -I{} sh -c "python3 sv_run.py $TAG {} > ../_work/outdoor/sv_${TAG}_{}.log 2>&1 && python3 sv_compare.py $TAG {} > /dev/null 2>&1 && echo done {}"
