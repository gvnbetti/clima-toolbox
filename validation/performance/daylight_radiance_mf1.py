"""Radiance at the app's sky resolution: the run time of daylight_radiance.py with the Tregenza sky (Reinhart MF:1,
145 patches and the ground) in place of MF:4, the resolution of the app's daylight coefficients. Same rooms, models and
ambient settings; clear glass; text and binary matrices. Also the mean illuminance at MF:1 against MF:4, as a rough
indication of what the coarser sky changes in Radiance (the sun stays spread over patches in both).
For S35 and W50 it also times the MF:4 stages in the same session, since absolute times depend on the machine.
Run daylight_app.js with OUTNAME=daylight_app_mf1session.json in the same session. Needs daylight/dump.js and
daylight_radiance.py (and daylight_radiance_binary.py) first. Output: WORK/performance/daylight_radiance_mf1.json"""
import json, os, sys, math, time
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'daylight'))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import run as RR
from paths import WORK, WX
OUT = os.path.join(WORK, 'performance'); D = os.path.join(OUT, 'rad'); os.makedirs(D, exist_ok=True)
SKY1 = RR.SKY.replace("h=r4", "h=r1")
def T(f):
    t0 = time.perf_counter(); f(); return time.perf_counter() - t0
res = {'dc': [], 'sky': [], 'step_txt': [], 'step_bin': [], 'mean_E_ratio': []}
open(f"{D}/sky1.rad", "w").write(SKY1)
for w in RR.CITIES:
    res['sky'].append({'city': w, 's_txt': T(lambda: RR.sh(f"gendaymtx -m 1 -O0 {D}/{w}.wea", out=f"{D}/sky1_{w}.mtx")),
                       's_bin': T(lambda: RR.sh(f"gendaymtx -m 1 -O0 -of {D}/{w}.wea", out=f"{D}/sky1b_{w}.mtx"))})
for room in RR.C['rooms']:
    a = math.radians(180 - room['az'])
    open(f"{D}/pts.txt", "w").write("".join(f"{x*math.cos(a)-y*math.sin(a):.4f} {x*math.sin(a)+y*math.cos(a):.4f} {z:.4f} 0 0 1\n" for x, y, z in room['sensors']))
    f = f"{D}/dc1_{room['id']}.mtx"
    def go():
        open(f"{D}/room.rad", "w").write(RR.rad(room, None)); RR.sh(f"xform -rz {180 - room['az']} {D}/room.rad", out=f"{D}/world.rad")
        RR.sh(f"rfluxmtx -I+ -ab 6 -ad 8192 -lw 2e-5 -y {len(room['sensors'])} -n 1 - {D}/sky1.rad {D}/world.rad < {D}/pts.txt", out=f)
    if room['id'] in ('S35', 'W50'):   # MF:4 coefficients in the same session
        def go4():
            RR.sh(f"rfluxmtx -I+ -ab 6 -ad 8192 -lw 2e-5 -y {len(room['sensors'])} -n 1 - {D}/sky.rad {D}/world.rad < {D}/pts.txt", out=f"{D}/dc4_tmp.mtx")
        open(f"{D}/room.rad", "w").write(RR.rad(room, None)); RR.sh(f"xform -rz {180 - room['az']} {D}/room.rad", out=f"{D}/world.rad")
        res.setdefault('dc4', []).append({'room': room['id'], 's': T(go4)})
    res['dc'].append({'room': room['id'], 's': T(go)}); print(room['id'], round(res['dc'][-1]['s'], 2), flush=True)
    for w in RR.CITIES:
        res['step_txt'].append({'room': room['id'], 'city': w, 's': T(lambda: RR.sh(f"dctimestep {f} {D}/sky1_{w}.mtx | rmtxop -fa -c 47.4 119.9 11.6 - | getinfo - > {D}/E1.txt"))})
        res['step_bin'].append({'room': room['id'], 'city': w, 's': T(lambda: RR.sh(f"dctimestep -of {f} {D}/sky1b_{w}.mtx | rmtxop -fa -c 47.4 119.9 11.6 - > {D}/E1b.bin"))})
        f4 = f"{D}/dc_{room['id']}_clear.mtx"
        if os.path.exists(f4) and os.path.exists(f"{D}/sky_{w}.mtx"):
            RR.sh(f"dctimestep {f4} {D}/sky_{w}.mtx | rmtxop -fa -c 47.4 119.9 11.6 - | getinfo - > {D}/E4.txt")
            if room['id'] in ('S35', 'W50'):   # MF:4 in the same session, for a like-for-like ratio
                res.setdefault('step4_txt', []).append({'room': room['id'], 'city': w, 's': T(lambda: RR.sh(f"dctimestep {f4} {D}/sky_{w}.mtx | rmtxop -fa -c 47.4 119.9 11.6 - | getinfo - > {D}/E4.txt"))})
                if os.path.exists(f"{D}/skyb_{w}.mtx"):
                    res.setdefault('step4_bin', []).append({'room': room['id'], 'city': w, 's': T(lambda: RR.sh(f"dctimestep -of {f4} {D}/skyb_{w}.mtx | rmtxop -fa -c 47.4 119.9 11.6 - > {D}/E4b.bin"))})
            e1, e4 = np.loadtxt(f"{D}/E1.txt"), np.loadtxt(f"{D}/E4.txt")
            res['mean_E_ratio'].append({'room': room['id'], 'city': w, 'ratio': float(e1.mean() / e4.mean())})
json.dump(res, open(os.path.join(OUT, 'daylight_radiance_mf1.json'), 'w'), indent=1); print('DONE')
