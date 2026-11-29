"""Run time of EnergyPlus 25.2 on rooms of the room-types study, one run at a time (one core), with the models of
thermal/room-types/ep_run.py unchanged (10-minute time step, as validated) and the same models at a 1-hour time step.
Times the EnergyPlus process from start to written results (reading the model and weather, sizing, warm-up days,
the year, output). A fixed random sample of N rooms (default 72), each free-running and heated.
Needs thermal/room-types/dump.js first. Usage: python3 thermal_ep.py   Output: WORK/performance/thermal_ep.json"""
import json, os, random, subprocess, sys, time, platform
import pandas as pd
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'thermal', 'room-types'))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import ep_run
from paths import WORK, EPLUS, WX
OUT = os.path.join(WORK, 'performance'); os.makedirs(OUT, exist_ok=True)
N = int(os.environ.get('N', 72)); cases = random.Random(1).sample(ep_run.CASES, N)
rows = []
def one(c, heat, ts):
    mode = 'heat' if heat else 'free'; d = os.path.join(OUT, 'ep', f"{c['id']}_{mode[0]}_{ts}"); os.makedirs(d, exist_ok=True)
    js = json.load(open(f"{ep_run.R}/js/{c['id']}.json"))[mode]; bits = dict(c['winBits']); m = js['mask']
    t0 = time.perf_counter()
    pd.DataFrame({'ach': js['ach'], 'gain': js['q'], 'bA': [1 if (x & bits.get('win_A', 0)) else 0 for x in m], 'bB': [1 if (x & bits.get('win_B', 0)) else 0 for x in m]}).to_csv(f"{d}/sched.csv", index=False, header=False)
    open(f"{d}/in.idf", "w").write(ep_run.idf(c, heat, d).replace("Timestep,6;", f"Timestep,{ts};"))
    t1 = time.perf_counter()
    r = subprocess.run([EPLUS, '-r', '-w', os.path.join(WX, f"app_{c['wx']}.epw"), '-d', d, f'{d}/in.idf'], capture_output=True, text=True)
    t2 = time.perf_counter()
    ok = r.returncode == 0 and os.path.exists(f"{d}/eplusout.csv")
    top = pd.read_csv(f"{d}/eplusout.csv").filter(like='Operative').iloc[:, 0].to_numpy() if ok else None
    err = float(abs(top - pd.Series(js['top']).to_numpy()).mean()) if ok else None   # sanity: mean |app - EnergyPlus|, K
    for f in os.listdir(d): os.remove(os.path.join(d, f))
    return {'id': c['id'], 'wx': c['wx'], 'use': c['use'], 'scenario': c['scenario'], 'mode': mode, 'ts': ts, 'ok': ok, 'write_s': t1 - t0, 'ep_s': t2 - t1, 'mae_K': err}
for k, c in enumerate(cases):
    for ts in (6, 1):
        for heat in (False, True): rows.append(one(c, heat, ts))
    if k % 12 == 0: print(k, N, rows[-1], flush=True)
json.dump({'energyplus': subprocess.run([EPLUS, '--version'], capture_output=True, text=True).stdout.strip(), 'cpu': platform.processor() or open('/proc/cpuinfo').read().split('model name')[1].split('\n')[0].strip(': '), 'rows': rows}, open(os.path.join(OUT, 'thermal_ep.json'), 'w'), indent=1)
df = pd.DataFrame(rows); print(df.groupby(['ts', 'mode'])[['ep_s', 'write_s', 'mae_K']].median()); print('failed', (~df.ok).sum())
