"""Run time of the Radiance reference of the daylight study, one process at a time (one core, rfluxmtx -n 1), with the
models and settings of daylight/run.py unchanged (two-phase, Reinhart MF:4 sky and ground, -ab 6 -ad 8192 -lw 2e-5).
Stages: (1) daylight coefficients of a room with rfluxmtx (one per room, orientation and blind state), (2) the sky
matrix of a climate (epw2wea, gendaymtx), (3) annual hourly illuminance for one room and climate (dctimestep, rmtxop).
Stage 1 for the six rooms with clear glass and, with blinds, for ROOMS_BL (default S35 and W50).
Needs daylight/dump.js first. Usage: python3 daylight_radiance.py   Output: WORK/performance/daylight_radiance.json"""
import json, os, sys, time, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'daylight'))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import run as RR          # daylight/run.py: models, sky description, shell helper (changes directory to WORK/daylight)
from paths import WORK, WX
OUT = os.path.join(WORK, 'performance'); D = os.path.join(OUT, 'rad'); os.makedirs(D, exist_ok=True)
BL = os.environ.get('ROOMS_BL', 'S35,W50').split(',')
def T(f):
    t0 = time.perf_counter(); f(); return time.perf_counter() - t0
res = {'radiance': RR.sh('rpict -version').decode().strip(), 'dc': [], 'sky': [], 'step': []}
open(f"{D}/sky.rad", "w").write(RR.SKY)
for room in RR.C['rooms']:
    a = math.radians(180 - room['az'])
    open(f"{D}/pts.txt", "w").write("".join(f"{x*math.cos(a)-y*math.sin(a):.4f} {x*math.sin(a)+y*math.cos(a):.4f} {z:.4f} 0 0 1\n" for x, y, z in room['sensors']))
    for blind in [None] + (['exterior', 'interior'] if room['id'] in BL else []):
        tag = blind or 'clear'; f = f"{D}/dc_{room['id']}_{tag}.mtx"
        def go():
            open(f"{D}/room.rad", "w").write(RR.rad(room, blind)); RR.sh(f"xform -rz {180 - room['az']} {D}/room.rad", out=f"{D}/world.rad")
            RR.sh(f"rfluxmtx -I+ -ab 6 -ad 8192 -lw 2e-5 -y {len(room['sensors'])} -n 1 - {D}/sky.rad {D}/world.rad < {D}/pts.txt", out=f)
        s = T(go); res['dc'].append({'room': room['id'], 'state': tag, 'sensors': len(room['sensors']), 's': s}); print(room['id'], tag, round(s, 1), flush=True)
        json.dump(res, open(os.path.join(OUT, 'daylight_radiance.json'), 'w'), indent=1)
for w in RR.CITIES:
    s = T(lambda: (RR.sh(f"epw2wea {WX}/app_{w}.epw {D}/{w}.wea"), RR.sh(f"gendaymtx -m 4 -O0 {D}/{w}.wea", out=f"{D}/sky_{w}.mtx")))
    res['sky'].append({'city': w, 's': s})
for dc in res['dc']:
    for w in RR.CITIES:
        s = T(lambda: RR.sh(f"dctimestep {D}/dc_{dc['room']}_{dc['state']}.mtx {D}/sky_{w}.mtx | rmtxop -fa -c 47.4 119.9 11.6 - | getinfo - > {D}/E.txt"))
        res['step'].append({'room': dc['room'], 'state': dc['state'], 'city': w, 's': s})
json.dump(res, open(os.path.join(OUT, 'daylight_radiance.json'), 'w'), indent=1); print('DONE')
