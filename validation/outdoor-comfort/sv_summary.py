# Outdoor comfort, SOLWEIG comparison step 4: summary over all climates and scenarios (after sv_batch.sh).
# 1. Hour by hour, per scenario: mean radiant temperature and UTCI, SOLWEIG minus Micro Clima (bias, RMSE).
# 2. Decisions, for the shade and ground set (12 scenarios per climate) and for the enclosures (14 per climate): share of
#    hours without thermal stress (UTCI 9 to 26 °C) in three time windows, rank correlation between the two models,
#    whether both find the same best scenario, and what taking Micro Clima's best costs under SOLWEIG.
# 3. Single changes from the hard plaza (a tree, grass, an enclosure): the gain in hours without thermal stress.
# Output: WORK/outdoor/sv_summary.json and a printed report.
import sys, json, warnings
from pathlib import Path
import numpy as np
from scipy.stats import spearmanr

warnings.filterwarnings('ignore')
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'lib'))
from paths import WORK  # noqa: E402

OUT = Path(WORK) / 'outdoor'
CLIMATES = ['Mannheim', 'Bologna', 'Phoenix', 'HoChiMinhCity']
USES = {'cafe': (11, 22), 'plaza': (8, 22), 'allyear': (0, 24)}
n = 8760
hour = np.arange(n) % 24
acc = lambda u: ((u >= 9) & (u <= 26))  # noqa: E731
lab = lambda s: f"{s['shading']}/{s['ground']}/{s['encl']}"  # noqa: E731

R = {'hourly': [], 'decisions': [], 'gains': {}}
for tag in CLIMATES:
    f = OUT / f'sv_{tag}.json'
    if not f.exists():
        continue
    D = json.load(open(f))
    sc = D['scen']
    ok = [k for k in range(len(sc)) if (OUT / f'sv_{tag}_{k}_utci.npy').exists()]
    mc = {k: np.array(sc[k]['utci']) for k in ok}
    sv = {k: np.load(OUT / f'sv_{tag}_{k}_utci.npy').astype(float) for k in ok}
    for k in ok:
        c = json.load(open(OUT / f'sv_{tag}_{k}_compare.json'))
        i = json.load(open(OUT / f'sv_{tag}_{k}.json'))
        R['hourly'].append({'climate': D['climate'], 'scenario': lab(sc[k]), 'svf_mc': round(sc[k]['svf'], 3),
                            'svf_sv': i['geometry']['svf'], 'svfbuveg_sv': i['geometry']['svfbuveg'],
                            'tmrt': c['tmrt']['all'], 'tmrt_day': c['tmrt']['day'], 'tmrt_night': c['tmrt']['night'],
                            'utci': c['utci']['all'], 'seconds': i['seconds']['year']})
    sets = {'shade_ground': [k for k in ok if sc[k]['encl'] in ('open', 'court1') and sc[k]['ground'] in ('asph', 'grass')
                             and sc[k]['shading'] in ('none', 'decid', 'ever')],
            'enclosures': [k for k in ok if sc[k]['shading'] == 'none' and sc[k]['ground'] == 'asph']}
    base = next(k for k in ok if sc[k]['shading'] == 'none' and sc[k]['ground'] == 'asph' and sc[k]['encl'] == 'open')
    for use, (h0, h1) in USES.items():
        m = (hour >= h0) & (hour < h1)
        share = {k: (acc(mc[k][m]).mean() * 100, acc(sv[k][m]).mean() * 100) for k in ok}
        for name, ks in sets.items():
            if len(ks) < 3:
                continue
            a = np.array([share[k][0] for k in ks]); b = np.array([share[k][1] for k in ks])
            bo, bs = ks[int(np.argmax(a))], ks[int(np.argmax(b))]
            R['decisions'].append({'climate': D['climate'], 'use': use, 'set': name, 'n': len(ks),
                                   'rho': round(float(spearmanr(a, b)[0]), 3), 'best_mc': lab(sc[bo]), 'best_sv': lab(sc[bs]),
                                   'same': bo == bs, 'loss': round(float(share[bs][1] - share[bo][1]), 2),
                                   'mean_abs_diff': round(float(np.abs(a - b).mean()), 2)})
        for k in ok:
            diff = [p for p in ('shading', 'ground', 'encl') if sc[k][p] != sc[base][p]]
            if len(diff) != 1:
                continue
            key = sc[k][diff[0]]
            R['gains'].setdefault(key, []).append({'climate': D['climate'], 'use': use,
                                                   'mc': round(float(share[k][0] - share[base][0]), 2),
                                                   'sv': round(float(share[k][1] - share[base][1]), 2)})
json.dump(R, open(OUT / 'sv_summary.json', 'w'), indent=1)

print('Hourly, SOLWEIG minus Micro Clima (K): Tmrt bias / RMSE (day bias, night bias) | UTCI bias / RMSE | sky view MC / SV')
for h in R['hourly']:
    t, u = h['tmrt'], h['utci']
    print(f"{h['climate'][:12]:12} {h['scenario']:22} {t['bias']:6.2f} {t['rmse']:5.2f} ({h['tmrt_day']['bias']:6.2f} {h['tmrt_night']['bias']:6.2f}) | "
          f"{u['bias']:6.2f} {u['rmse']:5.2f} | {h['svf_mc']:.3f} {h['svf_sv']:.3f}  {h['seconds']:.0f} s")
print('\nDecisions: rank correlation, same best, loss (points) of Micro Clima\'s best under SOLWEIG, mean |difference| of shares')
for d in R['decisions']:
    print(f"{d['climate'][:12]:12} {d['set']:12} {d['use']:8} rho {d['rho']:6.3f} same {str(d['same']):5} loss {d['loss']:5.2f} "
          f"mean|d| {d['mean_abs_diff']:5.2f}  MC {d['best_mc']} / SV {d['best_sv']}")
print('\nSingle changes from the hard plaza, mean gain in points (Micro Clima / SOLWEIG), same sign')
for key, L in R['gains'].items():
    a = np.array([x['mc'] for x in L]); b = np.array([x['sv'] for x in L])
    print(f"{key:10} {a.mean():6.1f} {b.mean():6.1f}  same sign {(np.sign(a) == np.sign(b)).sum()}/{len(a)}")
