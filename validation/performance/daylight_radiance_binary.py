"""Sensitivity of the Radiance run time to the matrix format: sky matrices and results in binary (gendaymtx -of,
dctimestep -of) instead of the text format that daylight/run.py uses. Daylight coefficients from daylight_radiance.py.
Usage: python3 daylight_radiance_binary.py   Output: WORK/performance/daylight_radiance_binary.json"""
import json, os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'daylight'))
import run as RR
OUT = os.path.join(RR.WORK, 'performance'); D = os.path.join(OUT, 'rad'); res = {'sky': [], 'step': []}
def T(f):
    t0 = time.perf_counter(); f(); return time.perf_counter() - t0
for w in RR.CITIES:
    res['sky'].append({'city': w, 's': T(lambda: RR.sh(f"gendaymtx -m 4 -O0 -of {D}/{w}.wea", out=f"{D}/skyb_{w}.mtx"))})
    for room in ('S35', 'W50'):
        res['step'].append({'room': room, 'city': w, 's': T(lambda: RR.sh(f"dctimestep -of {D}/dc_{room}_clear.mtx {D}/skyb_{w}.mtx | rmtxop -fa -c 47.4 119.9 11.6 - > {D}/Eb.bin"))})
json.dump(res, open(os.path.join(OUT, 'daylight_radiance_binary.json'), 'w'), indent=1); print('DONE')
