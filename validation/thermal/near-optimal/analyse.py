"""Near-optimal designs, step 3: the app's ten best designs of each case, scored again with EnergyPlus's overheating and energy.
Daylight, lighting, fans and the removal of moisture stay the app's. The energy limit, comfort band, degree-hours and ranking rule are
the app's. Writes results.md and summary.json. Run ../cooling/ep_cool.py with STUDY=near_optimal MODES=heat,cool first."""
import collections, json, os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', '..', 'lib'))
from paths import WORK
from scipy.stats import spearmanr
R = os.path.join(WORK, 'near_optimal'); C = json.load(open(f'{R}/cases.json')); G = collections.defaultdict(list)
COP = [6, 5, 4, 3]; LIM = [30, 50, 100]


def score(m, o):  # Score.rank of the app
    w = o['w']; S, Cc, E, H, din = m['S'], m['C'], m['E'], m['H'], m['din']; tg, up, lim, dT = o['target'], o['upper'], o['limit'], o['dlT']
    h = 0 if H is None or o['maxOut'] is None else max(0, (H - o['maxOut']) / o['maxOut']); req = din is None or o['dinLim'] is None or din <= o['dinLim']
    ok = req and S >= dT - 1e-9 and E <= up and (o['noC'] or (Cc <= lim and h <= 0))
    d = [min(1, S), 1 / (1 + max(0, Cc) / lim), 1 if E <= tg else 1 / (1 + (E - tg) / (up - tg))]
    if ok: return 2 + float(np.prod([x ** y for x, y in zip(d, w)]))
    s = [max(0, (dT - S) / dT), 0 if o['noC'] else max(0, (Cc - lim) / lim, h), max(0, (E - up) / up)]
    return (1 if req else 0) + 1 / (1 + max(a * b / max(w) for a, b in zip(s, w)))


for c in C:
    a, o = c['app'], c['o']; f = json.load(open(f"{R}/runs/{c['id']}_heat/res.json")); g = json.load(open(f"{R}/runs/{c['id']}_cool/res.json")); js = json.load(open(f"{R}/js/{c['id']}.json"))['heat']
    occ, hi, te, ta = np.array(js['occ']) > 0, np.array(js['hi']), np.array(f['top']), np.array(js['top']); over = lambda t: float(np.clip(t - hi, 0, None)[occ].sum()); q = np.array(g['cool']); on = np.sort(q[q > 0.01])
    pk = 0 if not len(on) else on[len(on) - 1 if len(on) < 100 else int(0.99 * len(on))]; k = int(np.searchsorted(LIM, pk)); H = 100 * float((te > hi)[occ].sum()) / o['nOcc']
    need = a['m']['H'] is None or H > o['coolOut'] if o['rk']['dinLim'] is None else (a['m']['din'] is not None and a['m']['din'] > o['rk']['dinLim'])
    E = g['qh'] / o['copH'] + (((q.sum() / 1000) + a['ql'][min(k, 2)]) / COP[k] if need else 0) + a['fanEc'] + a['light']
    m = dict(S=a['m']['S'], C=over(te), E=E, H=None if a['m']['H'] is None else H, din=a['m']['din'])
    G[c['group']].append(dict(id=c['id'], d=c['design'], qa=a['q'], qe=score(m, o['rk']), Ca=a['m']['C'], Ce=m['C'], Ea=a['m']['E'], Ee=E, S=m['S'], qs=score(a['m'], o['rk'])))
L = ['# The ten best designs of the app, in EnergyPlus', '', '| Case | Rank correlation | EnergyPlus\'s best among the ten: place in the app | App\'s best: place in EnergyPlus | Its score loss, share of the spread of the ten | Spread of the ten: overheating, energy (app) | Overheating, app − EnergyPlus | Energy, app − EnergyPlus |', '|---|--:|--:|--:|--:|---|--:|--:|']
S = []
for g, xs in G.items():
    qa, qe = np.array([x['qa'] for x in xs]), np.array([x['qe'] for x in xs]); f = lambda k: np.array([x[k] for x in xs])
    assert abs(np.array([x['qs'] for x in xs]) - qa).max() < 1e-6, g  # the ranking rule rewritten here gives the app's own score
    r = dict(case=g, corr=float(spearmanr(qa, qe)[0]), ep_best=int(np.argmax(qe)) + 1, app_best=int((qe > qe[0] + 1e-12).sum()) + 1, regret=float((qe.max() - qe[0]) / max(1e-12, qe.max() - qe.min())), loss=float(qe.max() - qe[0]), dC=float((f('Ca') - f('Ce')).mean()), dE=float((f('Ea') - f('Ee')).mean()), rows=xs); S.append(r)
    L.append(f"| {g.replace('_', ' ')} | {r['corr']:.2f} | {r['ep_best']} | {r['app_best']} | {100 * r['regret']:.0f} % | {f('Ca').min():.0f} to {f('Ca').max():.0f} K·h/a, {f('Ea').min():.1f} to {f('Ea').max():.1f} kWh/m²a | {r['dC']:+.0f} K·h/a | {r['dE']:+.1f} kWh/m²a |")
n = len(S); L += ['', f"EnergyPlus's best design is among the app's first three in {sum(r['ep_best'] <= 3 for r in S)} of {n} cases; mean rank correlation {np.mean([r['corr'] for r in S]):.2f}.", '']
for r in S:
    b = r['rows'][r['ep_best'] - 1]; a = r['rows'][0]
    if r['ep_best'] > 1: L.append(f"- {r['case'].replace('_', ' ')}: in EnergyPlus the app's choice has {a['Ce']:.0f} K·h/a and {a['Ee']:.1f} kWh/m²a, the best of the ten {b['Ce']:.0f} K·h/a and {b['Ee']:.1f} kWh/m²a, daylight {100 * a['S']:.0f} and {100 * b['S']:.0f} %. They differ in " + ', '.join(f"{k} {a['d'][k]} / {b['d'][k]}" for k in a['d'] if a['d'][k] != b['d'][k]) + '.')
open(f'{HERE}/results.md', 'w').write('\n'.join(L) + '\n'); json.dump(S, open(f'{HERE}/summary.json', 'w'), indent=1, default=float); print('\n'.join(L))
