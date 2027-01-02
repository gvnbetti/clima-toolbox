"""Run-time comparison: reads WORK/performance/*.json and writes results.md and summary.json."""
import json, os, re, sys, statistics as st
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from paths import WORK
W = os.path.join(WORK, 'performance'); J = lambda f: json.load(open(os.path.join(W, f)))
HERE = os.path.dirname(os.path.abspath(__file__))
OVER = float(os.environ.get('EP_START', 0.21))   # start-up of the Python wrapper (interpreter, library), measured separately
med = st.median
def q(a, p): a = sorted(a); k = (len(a) - 1) * p; i = int(k); return a[i] + (a[min(i + 1, len(a) - 1)] - a[i]) * (k - i)
def rng(a): return f"{med(a):.2f} ({q(a, .1):.2f} to {q(a, .9):.2f})"
ta, te = J('thermal_app.json'), J('thermal_ep.json')
try: da, dr, db = J('daylight_app.json'), J('daylight_radiance.json'), J('daylight_radiance_binary.json')
except FileNotFoundError: da = None  # daylight not timed in this WORK: its section of results.md and summary.json stays as it is, from the earlier session
OLD, OLDS = open(os.path.join(HERE, 'results.md')).read(), json.load(open(os.path.join(HERE, 'summary.json')))
app = {r['id']: r for r in ta['rows']}
L = ["# Run time: results", "", f"Machine: {ta['cpu']}, one core per process. Node {ta['node']}; {te['energyplus']}" + (f"; {dr['radiance']}." if da else '. The daylight section is from an earlier session on a processor of 2.30 GHz.'),
     "Medians, with the 10th to 90th percentile in brackets.", "", "## Thermal: one year of one room", "",
     "| Reference setting | EnergyPlus (s) | EnergyPlus less start-up (s) | App (s) | Ratio | Ratio, less start-up |", "|---|---|---|---|---|---|"]
S = {'thermal': {}, 'daylight': {}}
for ts, name in ((6, '10-minute step (as validated)'), (1, '1-hour step (as the app)')):
    rows = [r for r in te['rows'] if r['ts'] == ts and r['ok']]
    e = [r['ep_s'] for r in rows]; a = [app[r['id']][r['mode']] / 1000 for r in rows]
    rat = [x / y for x, y in zip(e, a)]; rat2 = [(x - OVER) / y for x, y in zip(e, a)]
    L.append(f"| {name} | {rng(e)} | {med(e) - OVER:.2f} | {med(a):.3f} | {med(rat):.0f}× ({q(rat, .1):.0f} to {q(rat, .9):.0f}) | {med(rat2):.0f}× |")
    S['thermal'][f'ts{ts}'] = {'ep_s': med(e), 'app_s': med(a), 'ratio': med(rat), 'ratio_less_startup': med(rat2), 'n': len(rows)}
nC = len({r['id'] for r in te['rows']}); allA = [r['free'] / 1000 for r in ta['rows']] + [r['heat'] / 1000 for r in ta['rows']]
L += ["", f"{nC} rooms drawn at random from the {len(ta['rows'])} rooms of the room-types study, each free-running and heated. "
      f"App over all {len(ta['rows'])} rooms: {med(allA)*1000:.0f} ms per year ({q(allA, .1)*1000:.0f} to {q(allA, .9)*1000:.0f}); "
      f"one design option as the app's search evaluates it (heated year and cooled year): {med([r['option'] for r in ta['rows']]):.0f} ms. "
      f"Climate context, once per climate and use: {med(list(ta['context'].values())):.0f} ms. "
      f"Writing the EnergyPlus model and schedule file: {med([r['write_s'] for r in te['rows']])*1000:.0f} ms, not counted above.", ""]
S['thermal']['app_option_ms'] = med([r['option'] for r in ta['rows']])
if da:
    # daylight
    dc_r = {(x['room'], x['state']): x['s'] for x in dr['dc']}; sky_r = med([x['s'] for x in dr['sky']]); step_r = med([x['s'] for x in dr['step']])
    sky_b = med([x['s'] for x in db['sky']]); step_b = med([x['s'] for x in db['step']])
    dcC = med([v for (r_, s_), v in dc_r.items() if s_ == 'clear']); dcB = med(list(dc_r.values()))
    a_dc, a_il, a_job = (med([r[k] / 1000 for r in da['rows']]) for k in ('dc_ms', 'illum_ms', 'job_ms'))
    L += ["## Daylight: one room, one orientation, one climate", "",
          "| Stage | Radiance, text matrices (as validated) (s) | Radiance, binary matrices (s) | App (s) |", "|---|---|---|---|",
          f"| Daylight coefficients, clear glass | {dcC:.2f} | {dcC:.2f} | {a_dc:.2f} |",
          f"| Sky matrix of the climate (once per climate) | {sky_r:.2f} | {sky_b:.2f} | in the next row |",
          f"| Annual hourly illuminance at the sensors | {step_r:.2f} | {step_b:.2f} | {a_il:.2f} |",
          f"| **Clear glass, sky matrix shared** | **{dcC + step_r:.1f}** | **{dcC + step_b:.1f}** | **{a_dc + a_il:.2f}** |",
          f"| Clear glass and both blinds (three models) | {3 * (dcB + step_r):.1f} | {3 * (dcB + step_b):.1f} | {a_job:.2f} (whole job) |", ""]
    rC, rCb, rB, rBb = (dcC + step_r) / (a_dc + a_il), (dcC + step_b) / (a_dc + a_il), 3 * (dcB + step_r) / a_job, 3 * (dcB + step_b) / a_job
    L += [f"Ratio, clear glass: {rC:.0f}× (text matrices), {rCb:.0f}× (binary). With both blinds: {rB:.0f}× and {rBb:.0f}×. "
          f"The app's daylight coefficients serve all eight orientations of a room; Radiance needs one set per orientation "
          f"({dcC:.1f} s each). The app's whole job also reads every glass type and all metrics; it excludes the two thermal "
          "runs of the reference room that give the blind hours (counted under thermal).", ""]
    S['daylight'] = {'rad_clear_s': dcC + step_r, 'rad_clear_bin_s': dcC + step_b, 'app_clear_s': a_dc + a_il, 'ratio_clear': rC, 'ratio_clear_bin': rCb,
                     'rad_blinds_s': 3 * (dcB + step_r), 'app_job_s': a_job, 'ratio_blinds': rB, 'ratio_blinds_bin': rBb}
    # Radiance at the app's sky resolution, timed in one session with the app
    try:
        m1, aS = J('daylight_radiance_mf1.json'), J('daylight_app_mf1session.json')
        M = lambda k: med([x['s'] for x in m1[k]])
        app1 = med([r['dc_ms'] / 1000 for r in aS['rows']]) + med([r['illum_ms'] / 1000 for r in aS['rows']])
        r4t, r4b = M('dc4') + M('step4_txt'), M('dc4') + M('step4_bin'); r1t, r1b = M('dc') + M('step_txt'), M('dc') + M('step_bin')
        q = [x['ratio'] for x in m1['mean_E_ratio']]
        L += ["## Daylight at the app's sky resolution", "",
              "Radiance with the Tregenza sky (MF:1, 145 patches and the ground), the resolution of the app's daylight coefficients, against MF:4 as validated; one session, clear glass, medians.", "",
              "| | Coefficients (s) | Annual illuminance, text / binary (s) | Clear glass, text / binary (s) | App faster by |", "|---|---|---|---|---|",
              f"| Radiance MF:4 (S35, W50) | {M('dc4'):.2f} | {M('step4_txt'):.2f} / {M('step4_bin'):.2f} | {r4t:.1f} / {r4b:.1f} | {r4t/app1:.0f}× / {r4b/app1:.0f}× |",
              f"| Radiance MF:1 (six rooms) | {M('dc'):.2f} | {M('step_txt'):.2f} / {M('step_bin'):.2f} | {r1t:.1f} / {r1b:.1f} | {r1t/app1:.0f}× / {r1b/app1:.0f}× |",
              f"| App | {med([r['dc_ms'] / 1000 for r in aS['rows']]):.2f} | {med([r['illum_ms'] / 1000 for r in aS['rows']]):.2f} | {app1:.2f} | |", "",
              f"Mean illuminance with MF:1 against MF:4: {min(q):.3f} to {max(q):.3f} of the MF:4 value over 6 rooms and 6 climates.", ""]
        S['daylight_mf1'] = {'app_s': app1, 'rad_mf4_txt_s': r4t, 'rad_mf4_bin_s': r4b, 'rad_mf1_txt_s': r1t, 'rad_mf1_bin_s': r1b,
                             'ratio_mf4_txt': r4t / app1, 'ratio_mf4_bin': r4b / app1, 'ratio_mf1_txt': r1t / app1, 'ratio_mf1_bin': r1b / app1, 'E_ratio_range': [min(q), max(q)], 'cpu': aS['cpu']}
    except FileNotFoundError: pass
else:
    a = OLD.index('## Daylight: one room'); L += OLD[a:OLD.index('## A complete run')].rstrip('\n').split('\n') + ['']; S.update({k: OLDS[k] for k in ('daylight', 'daylight_mf1') if k in OLDS}); radb = None
# the solution method: chains against the full matrix (solver.js)
try:
    v = J('solver.json'); g = lambda k: f"{v[k]['median']:.1f} ms ({v[k]['p10']:.1f} to {v[k]['p90']:.1f})"; S['solver'] = v
    L += ['## The solution method', '', f"`solver.js`: {v['rooms']} rooms, free-running and heated, the same engine in the same process.", '', '| Solution | One year of one room |', '|---|---|', f"| Full matrix set up and eliminated every hour | {g('full')} |", f"| Along the chains, as the app | {g('chains')} |", f"| Along the chains, EN ISO 52016-1 as written (fixed coefficients) | {g('written')} |", '',
          f"The yearly results of the first two agree to 12 digits. Ratio {v['full']['median'] / v['chains']['median']:.0f}.", '']
except FileNotFoundError: pass
# a complete app run
try:
    ar = J('app_run.json'); s = ar['summary']; import re
    n = lambda pat: int(re.search(pat, s).group(1).replace(',', '')) if re.search(pat, s) else 0
    dl, des, din, sc = n(r'([\d,]+) daylight variants'), n(r'([\d,]+) designs simulated'), n(r'([\d,]+) DIN'), n(r'([\d,]+) scenario')
    nAz = len(ar['inputs']['facades']) or 1; years = 3 * des + din + sc + 2 * dl * nAz   # three runs per design in Germany (heated, cooled, and cooled with the gains for energy), two blind-hour runs per variant and orientation
    ep = years * S['thermal']['ts6']['ep_s']; ep1 = years * S['thermal']['ts1']['ep_s']; rad = dl * nAz * S['daylight']['rad_blinds_s']; radb = dl * nAz * (3 * (dcB + step_b) if da else S['daylight']['ratio_blinds_bin'] * S['daylight']['app_job_s'])
    L += ["## A complete run of the app", "", f"The page's default inputs: Mannheim, office, {' and '.join(ar['inputs']['types'])} and corner rooms, {nAz} orientations (8 facades). The page reports: {s}", "",
          f"Thermal years in that run, with the third year per design that energy in Germany takes and the blind-hour runs of the daylight variants: {years:,}. "
          f"At the measured single-core times, EnergyPlus would need {ep/3600:.1f} h at the 10-minute step ({ep1/3600:.1f} h at 1 hour) "
          f"and Radiance {rad/3600:.1f} h ({radb/3600:.1f} h with binary matrices), against {ar['wall_s']/60:.1f} min for the app in the browser, page included.", ""]
    S['run'] = {'summary': s, 'years': years, 'ep_h': ep / 3600, 'ep1_h': ep1 / 3600, 'rad_h': rad / 3600, 'radb_h': radb / 3600, 'app_min': ar['wall_s'] / 60}
except FileNotFoundError: pass
# one room, one direction at a time
try:
    F = [(n, J(f'app_run_{o}_cellular.json')) for o, n in (('0', 'North'), ('2', 'East'), ('4', 'South'), ('6', 'West'), ('0,2,4,6', 'All four'))]; S['facades'] = {n: r['summary'] for n, r in F}
    L += ["## One cellular office, by direction", "", "Mannheim, the page's default settings, `app_run.py` with ORI and TYPES.", "", "| Facade | Time | Designs simulated |", "|---|--:|--:|"]
    for n, r in F: a = re.search(r'finished in (.*?): .*?, ([\d,]+) designs', r['summary']); L.append(f"| {n} | {a[1]} | {a[2]} |")
    L.append("")
except FileNotFoundError: pass
open(os.path.join(HERE, 'results.md'), 'w').write("\n".join(L) + "\n"); json.dump(S, open(os.path.join(HERE, 'summary.json'), 'w'), indent=1)
print("\n".join(L))
