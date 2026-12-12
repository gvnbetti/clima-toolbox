# Outdoor comfort, SOLWEIG comparison step 3: Micro Clima against SOLWEIG at the centre point, hour by hour.
# UTCI for SOLWEIG is computed from SOLWEIG's mean radiant temperature with Micro Clima's air temperature, humidity and
# wind, with pythermalcomfort (identical to Micro Clima's UTCI, see verification.md), inputs held at the polynomial's
# range as the engine does. Any difference in UTCI therefore comes from radiation alone.
# Usage: python3 sv_compare.py <tag> <scenario index> [--alb]
import sys, json, warnings
from pathlib import Path
import numpy as np

warnings.filterwarnings('ignore')
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'lib'))
from paths import WORK  # noqa: E402
from pythermalcomfort.models import utci  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith('--')]
tag, k = args[0], int(args[1]) if len(args) > 1 else 0
suffix = '_alb' if '--alb' in sys.argv else ''
OUT = Path(WORK) / 'outdoor'
D = json.load(open(OUT / f'sv_{tag}.json'))
S = np.load(OUT / f'sv_{tag}_{k}{suffix}.npz')
info = json.load(open(OUT / f'sv_{tag}_{k}{suffix}.json'))
sc, Hh = D['scen'][k], D['hourly']
n = len(Hh['ta'])
ta, rh, el = np.array(Hh['ta']), np.array(Hh['rh']), np.array(Hh['el'])
v = np.clip(np.array(sc['v10']), 0.5, 17)
mc_tmrt, mc_utci, mc_tg = np.array(sc['tmrt']), np.array(sc['utci']), np.array(sc['tg'])
sv_tmrt = S['Tmrt'].astype(float)
d = np.clip(sv_tmrt - ta, -30, 70)
sv_utci = np.asarray(utci(tdb=np.clip(ta, -50, 50), tr=np.clip(ta, -50, 50) + d, v=v, rh=rh, limit_inputs=False).utci, float)
hour, month = np.arange(n) % 24, np.repeat(np.arange(12), [d_ * 24 for d_ in (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)])
day = el > 0

def stats(a, b, m=None):
    m = np.ones(n, bool) if m is None else m
    x = (a - b)[m]
    return {'bias': round(float(x.mean()), 2), 'rmse': round(float(np.sqrt((x ** 2).mean())), 2),
            'r': round(float(np.corrcoef(a[m], b[m])[0, 1]), 3), 'p5': round(float(np.percentile(x, 5)), 1), 'p95': round(float(np.percentile(x, 95)), 1)}

R = {'climate': D['climate'], 'scenario': info['scenario'], 'solweig': info['solweig'], 'seconds': info['seconds']}
R['sun_altitude_check'] = {'max_abs_diff_deg': round(float(np.abs(S['alt'] - el)[np.maximum(S['alt'], el) > 2].max()), 2)}
R['tmrt'] = {'all': stats(sv_tmrt, mc_tmrt), 'day': stats(sv_tmrt, mc_tmrt, day), 'night': stats(sv_tmrt, mc_tmrt, ~day),
             'mean_mc': round(float(mc_tmrt.mean()), 2), 'mean_sv': round(float(sv_tmrt.mean()), 2)}
R['utci'] = {'all': stats(sv_utci, mc_utci), 'day': stats(sv_utci, mc_utci, day), 'night': stats(sv_utci, mc_utci, ~day)}
# ground: SOLWEIG's emitted upward longwave expressed as a surface temperature (its output Tg is kept only by day,
# and at night SOLWEIG holds the ground at air temperature)
sv_tg = (S['Lup'].astype(float) / (info['solweig']['emissivity_ground'] * 5.67e-8)) ** 0.25 - 273.15
R['ground_surface'] = {'all': stats(sv_tg, mc_tg), 'day': stats(sv_tg, mc_tg, day), 'night': stats(sv_tg, mc_tg, ~day)}
R['sky_longwave'] = stats(S['Ldown'].astype(float), np.array(Hh['lsky']))
R['tmrt_monthly_bias'] = [round(float((sv_tmrt - mc_tmrt)[month == m].mean()), 2) for m in range(12)]
R['tmrt_hourly_bias'] = [round(float((sv_tmrt - mc_tmrt)[hour == h].mean()), 2) for h in range(24)]
USES = {'cafe': (11, 22), 'plaza': (8, 22), 'allyear': (0, 24)}
acc = lambda u: (u >= 9) & (u <= 26)  # noqa: E731  no thermal stress
R['no_stress_share'] = {}
for use, (h0, h1) in USES.items():
    m = (hour >= h0) & (hour < h1)
    R['no_stress_share'][use] = {'mc': round(float(acc(mc_utci[m]).mean() * 100), 2), 'sv': round(float(acc(sv_utci[m]).mean() * 100), 2)}
R['utci_classes'] = {}
edges = [-np.inf, -40, -27, -13, 0, 9, 26, 32, 38, 46, np.inf]
for lab, u in (('mc', mc_utci), ('sv', sv_utci)):
    R['utci_classes'][lab] = [int(x) for x in np.histogram(u, edges)[0]]
json.dump(R, open(OUT / f'sv_{tag}_{k}{suffix}_compare.json', 'w'), indent=1)
np.save(OUT / f'sv_{tag}_{k}{suffix}_utci.npy', sv_utci.astype(np.float32))
print(json.dumps({x: R[x] for x in ('seconds', 'sun_altitude_check', 'tmrt', 'utci', 'ground_surface', 'sky_longwave', 'no_stress_share')}, indent=1))
print('Tmrt bias by month', R['tmrt_monthly_bias'])
print('Tmrt bias by hour ', R['tmrt_hourly_bias'])
