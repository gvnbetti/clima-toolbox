"""Near-optimal designs, step 3: the app's ten best designs of each case, scored again with EnergyPlus's overheating and energy.
Daylight, lighting, fans and the removal of moisture stay the app's. The energy limit, comfort band, degree-hours and ranking rule are
the app's. Four ways to operate the EnergyPlus room: the app's hourly windows and blinds (../cooling/ep_cool.py with STUDY=near_optimal
MODES=heat,cool,energy), and EnergyPlus's own control by the app's rules, applied every hour (two ways) or every 10 minutes (ep_control.py).
Writes results.md and summary.json."""
import collections, json, os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', '..', 'lib'))
from paths import WORK
from scipy.stats import spearmanr
R = os.path.join(WORK, 'near_optimal'); C = json.load(open(f'{R}/cases.json'))
COP = [6, 5, 4, 3]; LIM = [30, 50, 100]


def score(m, o):  # Score.rank of the app
    w = o['w']; S, Cc, E, H, din = m['S'], m['C'], m['E'], m['H'], m['din']; tg, up, lim, dT = o['target'], o['upper'], o['limit'], o['dlT']
    h = 0 if H is None or o['maxOut'] is None else max(0, (H - o['maxOut']) / o['maxOut']); req = din is None or o['dinLim'] is None or din <= o['dinLim']
    ok = req and S >= dT - 1e-9 and E <= up and (o['noC'] or (Cc <= lim and h <= 0))
    d = [min(1, S), 1 / (1 + max(0, Cc) / lim), 1 if E <= tg else 1 / (1 + (E - tg) / (up - tg))]
    if ok: return 2 + float(np.prod([x ** y for x, y in zip(d, w)]))
    s = [max(0, (dT - S) / dT), 0 if o['noC'] else max(0, (Cc - lim) / lim, h), max(0, (E - up) / up)]
    return (1 if req else 0) + 1 / (1 + max(a * b / max(w) for a, b in zip(s, w)))


WAYS = [('app', '', "the app's hourly windows and blinds"), ('hour', '_hour', 'own control, every hour from the mean of the hour before'), ('end', '_end', 'own control, every hour from the end of the hour before'), ('step', '_step', 'own control, every 10 minutes')]
S = {}
for way, suf, _ in WAYS:
    G = collections.defaultdict(list)
    for c in C:
        a, o = c['app'], c['o']; f = json.load(open(f"{R}/runs/{c['id']}_heat{suf}/res.json")); g = json.load(open(f"{R}/runs/{c['id']}_cool{suf}/res.json")); js = json.load(open(f"{R}/js/{c['id']}.json"))['heat']
        occ, hi, te, ta = np.array(js['occ']) > 0, np.array(js['hi']), np.array(f['top']), np.array(js['top']); over = lambda t: float(np.clip(t - hi, 0, None)[occ].sum()); q = np.array(g['cool']); on = np.sort(q[q > 0.01])
        pk = 0 if not len(on) else on[len(on) - 1 if len(on) < 100 else int(0.99 * len(on))]; k = int(np.searchsorted(LIM, pk)); H = 100 * float((te > hi)[occ].sum()) / o['nOcc']
        need = a['m']['H'] is None or H > o['coolOut'] if o['rk']['dinLim'] is None else (a['m']['din'] is not None and a['m']['din'] > o['rk']['dinLim'])
        p = f"{R}/runs/{c['id']}_energy{suf}/res.json"
        if os.path.exists(p): g = json.load(open(p)); q = np.array(g['cool'])  # Germany: energy from the run with the gains of DIN V 18599-10, class from the one above
        E = g['qh'] / o['copH'] + (((q.sum() / 1000) + a['ql'][min(k, 2)]) / COP[k] if need else 0) + a['fanEc'] + a['light']
        m = dict(S=a['m']['S'], C=over(te), E=E, H=None if a['m']['H'] is None else H, din=a['m']['din'])
        G[c['group']].append(dict(id=c['id'], d=c['design'], qa=a['q'], qe=score(m, o['rk']), Ca=a['m']['C'], Ce=m['C'], Ea=a['m']['E'], Ee=E, Ha=100 * float((ta > hi)[occ].sum()) / o['nOcc'], He=H, S=m['S'], qs=score(a['m'], o['rk'])))
    S[way] = []
    for g, xs in G.items():
        f = lambda k: np.array([x[k] for x in xs]); qa, qe = f('qa'), f('qe')
        assert abs(f('qs') - qa).max() < 1e-6, g  # the ranking rule rewritten here gives the app's own score
        b = int(np.argmax(qe))
        S[way].append(dict(case=g, corr=float(spearmanr(qa, qe)[0]), ep_best=b + 1, app_best=int((qe > qe[0] + 1e-12).sum()) + 1, ok_app=int((qa >= 2).sum()), ok_ep=int((qe >= 2).sum()), n=len(xs),
            best_ok=bool(qe[0] >= 2), loss=float(qe[b] - qe[0]), loss_C=xs[0]['Ce'] - xs[b]['Ce'], loss_E=xs[0]['Ee'] - xs[b]['Ee'], Ca=float(f('Ca').mean()), Ce=float(f('Ce').mean()), Ha=float(f('Ha').mean()), He=float(f('He').mean()), Ea=float(f('Ea').mean()), Ee=float(f('Ee').mean()), rows=xs))
L = ['# The ten best designs of the app, in EnergyPlus', '', 'Each cell: EnergyPlus with ' + '; '.join(w[2] for w in WAYS) + '.', '']
tab = lambda t, h, f: L.extend([f'## {t}', '', '| Case | ' + ' | '.join(h) + ' |', '|---|' + '--:|' * len(h)] + ['| ' + r['case'].replace('_', ' ') + ' | ' + ' | '.join(f(r, [next(y for y in S[w[0]] if y['case'] == r['case']) for w in WAYS])) + ' |' for r in S['app']] + [''])
j = lambda W, f: ' / '.join(f(w) for w in W)
tab('Overheating and energy, mean of the ten', ['Occupied hours above the band, app', 'EnergyPlus', 'Degree-hours above it, app', 'EnergyPlus', 'Energy, app', 'EnergyPlus'], lambda r, W: [f"{r['Ha']:.1f} %", j(W, lambda w: f"{w['He']:.1f}") + ' %', f"{r['Ca']:.0f} K·h/a", j(W, lambda w: f"{w['Ce']:.0f}") + ' K·h/a', f"{r['Ea']:.1f} kWh/m²a", j(W, lambda w: f"{w['Ee']:.1f}") + ' kWh/m²a'])
tab('Targets and order', ['Designs meeting every target, app', 'EnergyPlus', 'Rank correlation', "App's best: place in EnergyPlus", "App's best against EnergyPlus's best of the ten: overheating", 'energy'], lambda r, W: [f"{r['ok_app']} of {r['n']}", j(W, lambda w: str(w['ok_ep'])) + f" of {r['n']}", j(W, lambda w: f"{w['corr']:.2f}"), j(W, lambda w: str(w['app_best'])), j(W, lambda w: f"{w['loss_C']:+.0f}") + ' K·h/a', j(W, lambda w: f"{w['loss_E']:+.1f}") + ' kWh/m²a'])
for w in WAYS: L.append(f"- {w[2][0].upper() + w[2][1:]}: mean rank correlation {np.mean([r['corr'] for r in S[w[0]]]):.2f}; the app's best design meets every target in {sum(r['best_ok'] for r in S[w[0]])} of {len(S[w[0]])} cases (app: {sum(r['rows'][0]['qa'] >= 2 for r in S[w[0]])}).")
open(f'{HERE}/results.md', 'w').write('\n'.join(L) + '\n'); json.dump(S, open(f'{HERE}/summary.json', 'w'), indent=1, default=float); print('\n'.join(L))
