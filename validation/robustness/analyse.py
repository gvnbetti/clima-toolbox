"""Robust choice, step 3: results.md and summary.json from slips.js (the app) and ../thermal/near-optimal/ep_control.py with STUDY=robustness (EnergyPlus).
Worst case: the largest share of the comfort target over the plan and the four slips (hours above the band / 5 %, or degree-hours / limit)."""
import json, os, sys, numpy as np
from scipy.stats import spearmanr
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'lib'))
from paths import WORK
R = os.path.join(WORK, 'robustness'); SL = ['win', 'night', 'blind', 'gain']; W = dict(win='windows half open', night='no night ventilation', blind='blinds every second day', gain='30 % more internal heat', plan='as planned')
CASES = json.load(open(f'{R}/cases.json')) if os.path.exists(f'{R}/cases.json') else []; ids = json.load(open(f'{R}/picks.json'))
L = ['# Robust choice', '', '## Does the app find the most robust design near the best one?', '', "Mannheim, wall U-values of release 0.23.0. Worst case: occupied hours above the comfort band in the hardest of the four slips (5 % accepted).", '',
     '| Case | Allowance | Designs near the best (all) | of them simulated by the search | tested by the app | Best as planned: worst case | Robust choice of the app | Robust choice from all | Same design |', '|---|--:|--:|--:|--:|---|--:|--:|---|']
S = {}
for i in ids:
    J = json.load(open(f'{R}/{i}.json')); S[i] = J['T']; p = J['plan']
    for t, x in J['T'].items(): L.append(f"| {i.replace('_', ' ')} | {100 * float(t):.0f} % | {x['near']} | {x['found']} | {x['tested']} | {p['wH']:.1f} %, {W[p['wk']]} | {x['app']['wH']:.1f} % | {x['best']['wH']:.1f} % | {'yes' if x['app']['k'] == x['best']['k'] else 'no'} |")
L += ['', '## What the robust choice costs', '', '| Case | Allowance | Daylight | Energy | Carbon, 50 years | Overheating as planned |', '|---|--:|--:|--:|--:|--:|']
for i in ids:
    J = json.load(open(f'{R}/{i}.json')); p = J['plan']
    for t, x in J['T'].items(): a = x['app']; L.append(f"| {i.replace('_', ' ')} | {100 * float(t):.0f} % | {100 * p['S']:.0f} → {100 * a['S']:.0f} % | {p['E']:.1f} → {a['E']:.1f} kWh/m²a | {p['co2']:.0f} → {a['co2']:.0f} kg CO₂e/m² | {p['H']:.1f} → {a['H']:.1f} % of hours |")
if CASES:
    L += ['', '## The same designs in EnergyPlus', '', "EnergyPlus runs the app's control rules on its own temperatures, every hour or every 10 minutes (`../thermal/near-optimal/`), with each slip.", '',
          '| Case | Designs | Reacting | Rank correlation of the worst cases, app and EnergyPlus | Worst case, best as planned: app, EnergyPlus | Worst case, robust choice (5 %): app, EnergyPlus | Hardest slip agrees |', '|---|--:|---|--:|--:|--:|--:|']
    E = {}
    for i in ids:
        J = json.load(open(f'{R}/{i}.json')); cs = [c for c in CASES if c['group'] == i]
        for how, lab in (('end', 'every hour'), ('step', 'every 10 minutes')):
            rows = []
            for c in cs:
                js = json.load(open(f"{R}/js/{c['id']}.json"))['heat']; occ, hi = np.array(js['occ']) > 0, np.array(js['hi']); k = '|'.join(str(v) for v in c['design'].values()); key = next(x for x in J['slips'] if x == c.get('key', k) or x == k)
                def one(s):
                    f = f"{R}/runs/{c['id']}_heat_{how}{'_' + s if s else ''}/res.json"; d = np.array(json.load(open(f))['top']) - hi; d = d[occ]; h, kh = 100 * (d > 0).sum() / J['nOcc'], float(d.clip(0).sum()); return max(h / J['maxOut'], kh / J['limit']), h
                app = {s: (max(v[1] / J['maxOut'], v[0] / J['limit']), v[1]) for s, v in J['slips'][key].items()}; ep = {s: one(s) for s in app}; ep['plan'] = one('')
                a0 = c['app']['m']; app['plan'] = (max(a0['H'] / J['maxOut'], a0['C'] / J['limit']), a0['H'])
                wa, we = max(app, key=lambda s: app[s][0]), max(ep, key=lambda s: ep[s][0]); rows.append(dict(k=key, wa=app[wa], we=ep[we], ka=wa, ke=we, app=app, ep=ep))
            g = lambda key: next(r for r in rows if r['k'] == key); p, a = g(J['plan']['k']), g(J['T']['0.05']['app']['k']); rho = float(spearmanr([r['wa'][0] for r in rows], [r['we'][0] for r in rows])[0])
            E[f'{i} {how}'] = dict(rho=rho, rows=rows); L.append(f"| {i.replace('_', ' ')} | {len(rows)} | {lab} | {rho:.2f} | {p['wa'][1]:.1f} %, {p['we'][1]:.1f} % | {a['wa'][1]:.1f} %, {a['we'][1]:.1f} % | {sum(r['ka'] == r['ke'] for r in rows)} of {len(rows)} |")
    S['energyplus'] = E
open(f'{HERE}/results.md', 'w').write('\n'.join(L) + '\n'); json.dump(S, open(f'{HERE}/summary.json', 'w'), indent=1, default=float); print('\n'.join(L))
