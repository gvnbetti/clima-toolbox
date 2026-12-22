"""Cooling, step 3: the app's cooling need, 99th-percentile load and capacity class against EnergyPlus. Writes results.md and summary.json."""
import json, os, sys, collections, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'lib'))
from paths import WORK
from scipy.stats import spearmanr
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(WORK, 'cooling'); C = json.load(open(f'{R}/cases.json'))
LIM = [30, 50, 100]; cls = lambda p: -1 if p <= 0 else int(np.searchsorted(LIM, p, side='left')); rows = []
for c in C:
    e = json.load(open(f"{R}/runs/{c['id']}_cool/res.json")); q = np.array(e['cool']); on = np.sort(q[q > 0.01]); lim = np.array(json.load(open(f"{R}/js/{c['id']}.json"))['cool']['lim'])
    pk = 0 if not len(on) else on[len(on) - 1 if len(on) < 100 else min(len(on) - 1, int(0.99 * len(on)))]  # as the app: 99th percentile of the hours with cooling
    held = np.array(e['top'])[lim < 90].max()
    rows.append(dict(id=c['id'], wx=c['wx'], use=c['use'], sc=c['scenario'], az=c['az'], k=int(c['id'].split('_')[-1]), qa=c['js']['qc'], qe=q.sum() / 1000, pa=c['js']['peak'], pe=float(pk), ca=cls(c['js']['peak']), ce=cls(pk), qha=c['js']['qh'], qhe=e['qh'], held=float(held)))
L = ['# Cooling: Room Clima against EnergyPlus', '', f'{len(rows)} rooms; cooling need in kWh/m² of floor and year, load in W/m² of floor (99th percentile of the hours with cooling).', '',
     '| Group | Rooms | Need, EnergyPlus | Need, app | Difference | Mean absolute difference | Load, EnergyPlus | Load, app | Load difference: mean, spread (standard deviation) | Same class |', '|---|--:|--:|--:|--:|--:|--:|--:|---|---|']
S = {}


def line(lab, r):
    f = lambda k: np.array([x[k] for x in r]); d = f('qa') - f('qe'); p = f('pa') - f('pe'); same = int((f('ca') == f('ce')).sum())
    S[lab] = dict(n=len(r), qe=f('qe').mean(), qa=f('qa').mean(), rel=100 * d.sum() / f('qe').sum(), mad=abs(d).mean(), pe=f('pe').mean(), pa=f('pa').mean(), pb=p.mean(), ps=p.std(), prel=100 * p.sum() / f('pe').sum(), same=same)
    s = S[lab]; L.append(f"| {lab} | {len(r)} | {s['qe']:.1f} | {s['qa']:.1f} | {s['rel']:+.0f} % | {s['mad']:.1f} | {s['pe']:.0f} | {s['pa']:.0f} | {s['pb']:+.1f}, {s['ps']:.1f} W/m² | {same} ({100 * same / len(r):.0f} %) |")


line('All rooms', rows)
for w in dict.fromkeys(x['wx'] for x in rows): line(w.replace('_', ' ').title(), [x for x in rows if x['wx'] == w])
for u in ('office', 'dwelling'): line(u.capitalize(), [x for x in rows if x['use'] == u])
for s, t in (('cellular', 'Cellular'), ('corner', 'Corner'), ('corner_top', 'Corner, top floor')): line(t, [x for x in rows if x['sc'] == s])
up = sum(x['ca'] > x['ce'] for x in rows); dn = sum(x['ca'] < x['ce'] for x in rows); two = sum(abs(x['ca'] - x['ce']) > 1 for x in rows)
G = collections.defaultdict(list); [G[(x['wx'], x['use'], x['sc'], x['az'])].append(x) for x in rows]
rk, best, n, reg = [], 0, 0, []
for g, xs in G.items():
    a, b = [x['qa'] for x in xs], [x['qe'] for x in xs]
    if max(b) < 1: continue
    n += 1; rk.append(spearmanr(a, b)[0]); i, j = int(np.argmin(a)), int(np.argmin(b)); best += i == j
    if i != j: reg.append(b[i] - b[j])
T = ['no cooling', 'up to 30', 'up to 50', 'up to 100', 'above 100']; M = np.zeros((5, 5), int)
for x in rows: M[x['ce'] + 1, x['ca'] + 1] += 1
L += ['', f"Class: the app names a higher class in {up} rooms and a lower one in {dn}; {two} differ by more than one class.", '', '| EnergyPlus \\ app, W/m² | ' + ' | '.join(T) + ' |', '|---|' + '--:|' * 5] + [f'| {T[i]} | ' + ' | '.join(str(v) for v in M[i]) + ' |' for i in range(5)]
L += ['', f"Ranking of the six designs by cooling need, {n} groups with cooling: rank correlation {np.nanmean(rk):.3f}; same lowest design in {best}" + (f"; where not, the app's choice needs {np.mean(reg):.1f} kWh/m² more in EnergyPlus on average, at most {max(reg):.1f}." if reg else '.'),
      '', f"Highest operative temperature in occupied hours in EnergyPlus: {max(x['held'] for x in rows):.1f} °C (limit 26 °C)."]
S['class'] = dict(up=up, down=dn, two=two, matrix=M.tolist()); S['rank'] = dict(n=n, corr=float(np.nanmean(rk)), best=best, regret=reg)
open(f'{HERE}/results.md', 'w').write('\n'.join(L) + '\n'); json.dump(S, open(f'{HERE}/summary.json', 'w'), indent=1, default=float); print('\n'.join(L))
