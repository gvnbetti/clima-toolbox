"""Cooling, step 2: the same rooms in EnergyPlus with ideal loads, heated and cooled to the app's limits (operative temperature), with the
app's hourly air change, blinds and gains (model of ../room-types/ep_run.py). Also used by ../near-optimal (STUDY=near_optimal).
Usage: python3 ep_cool.py   (NP=2 parallel runs)"""
import json, os, subprocess, sys
import pandas as pd
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'lib')); sys.path.insert(0, os.path.join(HERE, '..', 'room-types'))
from paths import WORK, EPLUS as EP, WX
from ep_run import idf  # the room model of ../room-types
R = os.path.join(WORK, os.environ.get('STUDY', 'cooling')); CASES = json.load(open(f'{R}/cases.json'))


def run(a):
    c, mode = a; d = f"{R}/runs/{c['id']}_{mode}"; res = f"{d}/res.json"
    js = json.load(open(f"{R}/js/{c['id']}.json")).get(mode)
    if os.path.exists(res) or js is None: return  # 'energy' (a cooled run with the gains for energy) exists only for Germany
    os.makedirs(d, exist_ok=True); bits = dict(c['winBits']); m = js['mask']
    pd.DataFrame({'ach': js['ach'], 'gain': js['q'], 'bA': [1 if x & bits.get('win_A', 0) else 0 for x in m], 'bB': [1 if x & bits.get('win_B', 0) else 0 for x in m], 'lim': js.get('lim', [99] * 8760)}).to_csv(f"{d}/sched.csv", index=False, header=False)
    open(f"{d}/in.idf", "w").write(idf(c, True, d, cool=mode != 'heat'))
    r = subprocess.run([EP, '-r', '-w', os.path.join(WX, f"app_{c['wx']}.epw"), '-d', d, f'{d}/in.idf'], capture_output=True, text=True)
    if r.returncode or not os.path.exists(f"{d}/eplusout.csv"):
        open(f"{d}/FAILED", "w").write(open(f"{d}/eplusout.err").read()[-4000:] if os.path.exists(f"{d}/eplusout.err") else r.stderr[-2000:]); return
    df = pd.read_csv(f"{d}/eplusout.csv"); A = c['dims'][0] * c['dims'][1]; g = lambda s: df[[k for k in df.columns if s in k][0]]
    out = dict(top=g('Operative').round(2).tolist(), qh=float(g('Heating Energy').sum() / 3.6e6 / A))
    if mode != 'heat': out['cool'] = (g('Cooling Energy') / 3600 / A).round(3).tolist()  # W/m2 floor, hourly
    json.dump(out, open(res, "w"))
    for f in os.listdir(d):
        if f != "res.json": os.remove(os.path.join(d, f))


if __name__ == "__main__":
    modes = os.environ.get('MODES', 'cool').split(',')
    jobs = [(c, m) for c in CASES for m in modes]
    with Pool(int(os.environ.get('NP', 2))) as p:
        for k, _ in enumerate(p.imap_unordered(run, jobs)):
            if k % 48 == 0: print(k, len(jobs), flush=True)
    print("DONE", sum(os.path.exists(f"{R}/runs/{c['id']}_{m}/FAILED") for c, m in jobs), "failed")
