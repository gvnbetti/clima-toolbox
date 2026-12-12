# Outdoor comfort, SOLWEIG comparison step 2: SOLWEIG (UMEP, standalone Python package `umep`, model version 2022a;
# Lindberg et al., 2008, 2016) on the scenarios written by sv_dump.js, at the centre point of a synthetic 1 m grid.
#
# The model is called exactly as the package's own runner (umep/solweig_algorithm.py, generate_solweig) calls it:
# same preprocessing (umep sky view factor and wall algorithms), same parameters, same time loop, same nocturnal
# clearness-index handling. Three things differ from that runner, all so that the inputs match Micro Clima's:
#   - the weather is Micro Clima's hourly weather (air temperature and humidity after the heat island, direct and
#     diffuse radiation, pressure), not an EPW read by pvlib;
#   - the time zone is the weather file's (the runner fixes UTC 0);
#   - nothing is written per hour; the centre point's values are kept in memory.
# Ground: SOLWEIG's own land cover class for the Micro Clima ground (aged asphalt -> Dark_asphalt), from the package's
# parametersforsolweig.json. With --alb the ground albedo is set to Micro Clima's instead (a sensitivity variant).
#
# Usage: python3 -I sv_run.py <tag> [scenario index, default 0] [--alb]
# Input: WORK/outdoor/sv_<tag>.json. Output: WORK/outdoor/sv_<tag>_<k>[_alb].npz with hourly centre-point values.
import sys, json, time, zipfile, warnings
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'lib'))
from paths import WORK  # noqa: E402

warnings.filterwarnings('ignore')
from umep import common  # noqa: E402
from umep.functions import wallalgorithms as wa  # noqa: E402
from umep.skyviewfactor_algorithm import generate_svf  # noqa: E402
from umep.functions.SOLWEIGpython import Solweig_2022a_calc_forprocessing as so  # noqa: E402
from umep.util.SEBESOLWEIGCommonFiles.clearnessindex_2013b import clearnessindex_2013b  # noqa: E402
from umep.util.SEBESOLWEIGCommonFiles.Solweig_v2015_metdata_noload import Solweig_2015a_metdata_noload  # noqa: E402
import umep  # noqa: E402
from umep.util.SEBESOLWEIGCommonFiles import sun_position as _sp  # noqa: E402

# Compatibility shim, no change to the model: sun_position returns one-element arrays, which numpy 2.x no longer
# accepts where the met routine stores them as scalars. The values are passed on unchanged as floats.
_sun = _sp.sun_position
_sp.sun_position = lambda t, loc: {key: float(np.ravel(v)[0]) for key, v in _sun(t, loc).items()}

args = [a for a in sys.argv[1:] if not a.startswith('--')]
tag, k = args[0], int(args[1]) if len(args) > 1 else 0
match_alb = '--alb' in sys.argv
OUT = Path(WORK) / 'outdoor'
D = json.load(open(OUT / f'sv_{tag}.json'))
sc, Hh = D['scen'][k], D['hourly']
n = len(Hh['ta'])

# ---------------------------------------------------------------- SOLWEIG parameters (the package's own table)
P = json.load(open(Path(umep.__path__[0]) / 'parametersforsolweig.json'))
LC = {'asph': 'Dark_asphalt', 'grass': 'Grass_unmanaged'}  # Micro Clima ground -> SOLWEIG land cover class
cls = LC.get(sc['ground'])
if cls is None:
    raise SystemExit(f"no SOLWEIG land cover class for ground '{sc['ground']}'")
alb_g = sc['alb'] if match_alb else P['Albedo']['Effective']['Value'][cls]
emis_g = P['Emissivity']['Value'][cls]
TgK_g, Tstart_g, TmaxLST_g = P['Ts_deg']['Value'][cls], P['Tstart']['Value'][cls], P['TmaxLST']['Value'][cls]
albedo_b, ewall = P['Albedo']['Effective']['Value']['Walls'], P['Emissivity']['Value']['Walls']
TgK_wall, Tstart_wall, TmaxLST_wall = P['Ts_deg']['Value']['Walls'], P['Tstart']['Value']['Walls'], P['TmaxLST']['Value']['Walls']
absK, absL = P['Tmrt_params']['Value']['absK'], P['Tmrt_params']['Value']['absL']
st = P['Posture']['Standing']['Value']
Fside, Fup, height, Fcyl = st['Fside'], st['Fup'], st['height'], st['Fcyl']
cyl = 1  # person as a cylinder, the UMEP default for SOLWEIG 2022a in QGIS

# ---------------------------------------------------------------- geometry: synthetic DSM, 1 m pixels
# Buildings 10 m high (H). Micro Clima's archetypes, centre point:
#   single wall: a wall of height H at distance H on one side, 201 m long (10 H each way);
#   courtyard: a square court of side W = H / (H/W) in a block 15 m deep;
#   street canyon: a street of width W between two blocks 15 m deep, 201 m long.
# The centre of an even width falls between pixels, so the value is the mean of the pixels around it.
# Tree (shadings 'decid', 'ever'): one tree over the point, 10 m high, crown from 25 % of its height (SOLWEIG's default
# trunk zone), crown radius TREE_R = 4.5 m, chosen so that the crown hides 70 % of the sky seen from the point (SOLWEIG
# vegetation sky view 0.29 at the point), Micro Clima's
# tree cover. Crown transmissivity 12 % in leaf and 50 % bare (Micro Clima's values; SOLWEIG's own bare value is also
# 50 %), leaves on April to October as in Micro Clima.
Hb, DEPTH, LEN = 10.0, 15, 201
TREE_H, TREE_TRUNK, TREE_TRANS = 10.0, 25.0, 12.0
TREE_R = float(next((a.split('=')[1] for a in sys.argv if a.startswith('--treeR=')), 4.5))

def geometry(encl):
    def mid(n):  # pixel indices around the centre of a run of n pixels
        return [n // 2] if n % 2 else [n // 2 - 1, n // 2]
    if encl == 'open':
        N = 41
        dsm = np.zeros((N, N))
        return dsm, [(N // 2, N // 2)]
    if encl in ('wN', 'wE', 'wS', 'wW'):
        d = int(Hb)
        dsm = np.zeros((DEPTH + 2 * d + 1, LEN))   # wall block on top rows = north; the point d m south of its face
        dsm[:DEPTH, :] = Hb
        rows_pt = [DEPTH + d - 1, DEPTH + d]        # pixel centres at d - 0.5 and d + 0.5 m from the face
        pts = [(r, LEN // 2) for r in rows_pt]
        rot = {'wN': 0, 'wW': 1, 'wS': 2, 'wE': 3}[encl]   # np.rot90 turns counter-clockwise: north to west, ...
        out = np.rot90(dsm, rot).copy()
        # map points through the same rotations
        pp = []
        for (r, c) in pts:
            R_, C_, sh = r, c, dsm.shape
            for _ in range(rot):
                R_, C_ = sh[1] - 1 - C_, R_
                sh = (sh[1], sh[0])
            pp.append((R_, C_))
        return out, pp
    hw = float(encl.replace('court', '').replace('canEW', '').replace('canNS', ''))
    W = int(round(Hb / hw))
    if encl.startswith('court'):
        N = W + 2 * DEPTH + 2
        dsm = np.zeros((N, N))
        dsm[1:N - 1, 1:N - 1] = Hb
        dsm[1 + DEPTH:1 + DEPTH + W, 1 + DEPTH:1 + DEPTH + W] = 0
        idx = [1 + DEPTH + m for m in mid(W)]
        return dsm, [(r, c) for r in idx for c in idx]
    # canyon: built for east-west (blocks north and south), turned for north-south
    Nr = W + 2 * DEPTH + 2
    dsm = np.zeros((Nr, LEN))
    dsm[1:1 + DEPTH, :] = Hb
    dsm[1 + DEPTH + W:1 + 2 * DEPTH + W, :] = Hb
    pts = [(1 + DEPTH + m, LEN // 2) for m in mid(W)]
    if encl.startswith('canNS'):
        return dsm.T.copy(), [(c, r) for (r, c) in pts]
    return dsm, pts

dsm, PTS = geometry(sc['encl'])
rows, cols = dsm.shape
tree = sc['shading'] in ('decid', 'ever')
if sc['shading'] not in ('none', 'decid', 'ever'):
    raise SystemExit(f"shading '{sc['shading']}' has no SOLWEIG counterpart here")
cdsm = np.zeros_like(dsm)
if tree:
    rc = np.mean([p[0] for p in PTS]); cc = np.mean([p[1] for p in PTS])
    rr, ccg = np.mgrid[0:rows, 0:cols]
    cdsm[(rr - rc) ** 2 + (ccg - cc) ** 2 <= TREE_R ** 2] = TREE_H
work = OUT / f'sv_{tag}_{k}_grid'
work.mkdir(parents=True, exist_ok=True)
# a metric CRS (UTM zone of the site); position matters only for the sky view and wall algorithms, not for the sun
zone = int((D['lon'] + 180) // 6) + 1
crs = f'EPSG:{32600 + zone if D["lat"] >= 0 else 32700 + zone}'
import pyproj  # noqa: E402
trf = [500000.0, 1.0, 0.0, 5000000.0 + rows, 0.0, -1.0]
crs_wkt = pyproj.CRS(crs).to_wkt()
common.save_raster(str(work / 'dsm.tif'), dsm.astype(np.float32), trf, crs_wkt)
common.save_raster(str(work / 'cdsm.tif'), cdsm.astype(np.float32), trf, crs_wkt)
t0 = time.time()
# umep 0.0.1b47 fails without a vegetation raster (svf_functions casts None), so an empty one is passed when there is no tree
generate_svf(str(work / 'dsm.tif'), None, str(work / 'svf'), cdsm_path=str(work / 'cdsm.tif'),
             trans_veg_perc=TREE_TRANS, trunk_ratio_perc=TREE_TRUNK)
with zipfile.ZipFile(work / 'svf' / 'svfs.zip') as z:
    z.extractall(work / 'svf' / 'x')
ld = lambda f: common.load_raster(str(work / 'svf' / 'x' / f), None)[0]  # noqa: E731
svf, svfN, svfS, svfE, svfW = (ld(f) for f in ('svf.tif', 'svfN.tif', 'svfS.tif', 'svfE.tif', 'svfW.tif'))
walls = wa.findwalls(dsm, 1)
dirwalls = wa.filter1Goodwin_as_aspect_v3(walls, 1.0, dsm)
t_pre = time.time() - t0

if tree:   # as the package's runner with a vegetation DSM
    usevegdem = 1
    svfveg, svfNveg, svfSveg, svfEveg, svfWveg = (ld(f) for f in ('svfveg.tif', 'svfNveg.tif', 'svfSveg.tif', 'svfEveg.tif', 'svfWveg.tif'))
    svfaveg, svfNaveg, svfSaveg, svfEaveg, svfWaveg = (ld(f) for f in ('svfaveg.tif', 'svfNaveg.tif', 'svfSaveg.tif', 'svfEaveg.tif', 'svfWaveg.tif'))
    trans_veg = TREE_TRANS / 100.0
    veg_dsm = cdsm.copy()
    veg_dsm_2 = cdsm * TREE_TRUNK / 100.0
    amaxvalue = max(dsm.max() - dsm.min(), veg_dsm.max())
    veg_dsm = veg_dsm + dsm
    veg_dsm[veg_dsm == dsm] = 0
    veg_dsm_2 = veg_dsm_2 + dsm
    veg_dsm_2[veg_dsm_2 == dsm] = 0
    bush = np.logical_not(veg_dsm_2 * veg_dsm) * veg_dsm
    svfbuveg = svf - (1.0 - svfveg) * (1.0 - trans_veg)
else:
    ones = np.ones((rows, cols))
    svfveg = svfNveg = svfSveg = svfEveg = svfWveg = ones
    svfaveg = svfNaveg = svfSaveg = svfEaveg = svfWaveg = ones
    veg_dsm = veg_dsm_2 = np.zeros((rows, cols))
    usevegdem, bush, amaxvalue = 0, np.zeros((rows, cols)), 0
    svfbuveg = svf
tmp = svf + svfveg - 1.0
tmp[tmp < 0.0] = 0.0
svfalfa = np.arcsin(np.exp(np.log(1.0 - tmp) / 2.0))
pv = lambda a: float(np.mean([a[r, c] for r, c in PTS]))  # noqa: E731
GEO = {'svf': round(pv(svf), 3), 'svfveg': round(pv(svfveg), 3), 'svfbuveg': round(pv(svfbuveg), 3), 'points': len(PTS),
       'micro_clima_svf': sc['svf']}
print('geometry', sc['encl'], dsm.shape, GEO, flush=True)
if '--geo' in sys.argv:
    raise SystemExit

# ---------------------------------------------------------------- weather in UMEP met format (hour-ending stamps, as EPW)
hour = np.arange(n) % 24
doy = np.arange(n) // 24 + 1
met = np.full((n, 24), -999.0)
met[:, 0] = 2015          # a non-leap year
met[:, 1] = doy
met[:, 2] = hour + 1      # hour-ending; SOLWEIG takes the sun at mid-hour (minus half a step)
met[:, 3] = 0
ta, rh = np.array(Hh['ta']), np.array(Hh['rh'])
ghi, dhi, dni = np.array(Hh['ghi']), np.array(Hh['dhi']), np.array(Hh['dni'])
pres = np.array(Hh['p']) / 100.0  # hPa
met[:, 9], met[:, 10], met[:, 11], met[:, 12], met[:, 14] = np.array(Hh['ws']), rh, ta, pres, ghi
met[:, 21], met[:, 22] = dhi, dni
alt_site = 3.0  # flat grid: the runner uses max(3, median DSM)
location = {'longitude': D['lon'], 'latitude': D['lat'], 'altitude': alt_site}
YYYY, altitude, azimuth, zen, jday, leafon, dectime, altmax = Solweig_2015a_metdata_noload(met, location, int(D['tz']))
MONTH = np.repeat(np.arange(12), [d * 24 for d in (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)])
leaf_months = np.array([0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0]) if D['lat'] >= 0 else np.array([1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1])
if tree:   # transmissivity of the crown: in leaf, or bare for a deciduous tree out of season (runner: psi = 0.5 bare)
    on = np.ones(n) if sc['shading'] == 'ever' else leaf_months[MONTH].astype(float)
    psi = (on * TREE_TRANS / 100.0)[None, :]
    psi[0, on == 0] = 0.5
else:
    psi = leafon * 0.0 + 1.0

first = np.round(height)
first = 1.0 if first == 0.0 else first
second = np.round(height * 10.0)
Knight = np.zeros((rows, cols))
Tgmap1 = Tgmap1E = Tgmap1S = Tgmap1W = Tgmap1N = np.zeros((rows, cols))
buildings = dsm.copy()
buildings[buildings < 2.0] = 1.0
buildings[buildings >= 2.0] = 0.0
TgK, Tstart = Knight + TgK_g, Knight + Tstart_g
alb_grid, emis_grid = Knight + alb_g, Knight + emis_g
TmaxLST = TmaxLST_g
timestepdec = dectime[1] - dectime[0]
timeadd, firstdaytime, CI = 0.0, 1.0, 1.0
TgOut1 = np.zeros((rows, cols))
keys = ['Tmrt', 'Kdown', 'Kup', 'Ldown', 'Lup', 'Tg', 'shadow', 'Keast', 'Ksouth', 'Kwest', 'Knorth', 'Least', 'Lsouth',
        'Lwest', 'Lnorth', 'KsideI', 'KsideD', 'Lside', 'esky', 'CI', 'alt', 'az']
R = {key: np.zeros(n, dtype=np.float32) for key in keys}

t1 = time.time()
for i in range(n):
    # nocturnal cloud fraction (Offerle et al. 2003), exactly as the package's runner
    if (dectime[i] - np.floor(dectime[i])) == 0:
        daylines = np.where(np.floor(dectime) == dectime[i])
        if daylines.__len__() > 1:
            alt = altitude[0][daylines]
            alt2 = np.where(alt > 1)
            rise = alt2[0][0]
            [_, CI, _, _, _] = clearnessindex_2013b(zen[0, i + rise + 1], jday[0, i + rise + 1], ta[i + rise + 1],
                                                    rh[i + rise + 1] / 100.0, ghi[i + rise + 1], location, pres[i + rise + 1])
            if (CI > 1.0) or (np.inf == CI):
                CI = 1.0
        else:
            CI = 1.0
    (Tmrt, Kdown, Kup, Ldown, Lup, Tg, ea, esky, I0, CI, shadow, firstdaytime, timestepdec, timeadd, Tgmap1, Tgmap1E,
     Tgmap1S, Tgmap1W, Tgmap1N, Keast, Ksouth, Kwest, Knorth, Least, Lsouth, Lwest, Lnorth, KsideI, TgOut1, TgOut,
     radIout, radDout, Lside, Lsky_patch_characteristics, CI_Tg, CI_TgG, KsideD, dRad, Kside) = so.Solweig_2022a_calc(
        i, dsm, 1.0, rows, cols, svf, svfN, svfW, svfE, svfS, svfveg, svfNveg, svfEveg, svfSveg, svfWveg, svfaveg,
        svfEaveg, svfSaveg, svfWaveg, svfNaveg, veg_dsm, veg_dsm_2, albedo_b, absK, absL, ewall, Fside, Fup, Fcyl,
        altitude[0][i], azimuth[0][i], zen[0][i], jday[0][i], usevegdem, 0, buildings, location, psi[0][i], 0, None,
        dectime[i], altmax[0][i], dirwalls, walls, cyl, 0, ta[i], rh[i], ghi[i], dhi[i], dni[i], pres[i], amaxvalue, bush,
        None, TgK, Tstart, alb_grid, emis_grid, TgK_wall, Tstart_wall, TmaxLST, TmaxLST_wall, first, second, svfalfa,
        svfbuveg, firstdaytime, timeadd, timestepdec, Tgmap1, Tgmap1E, Tgmap1S, Tgmap1W, Tgmap1N, CI, TgOut1, None, None,
        None, None, 0, None, 0)
    pt = lambda a: pv(a) if np.ndim(a) == 2 else float(a)  # noqa: E731
    for key, v in (('Tmrt', Tmrt), ('Kdown', Kdown), ('Kup', Kup), ('Ldown', Ldown), ('Lup', Lup), ('Tg', TgOut),
                   ('shadow', shadow), ('Keast', Keast), ('Ksouth', Ksouth), ('Kwest', Kwest), ('Knorth', Knorth),
                   ('Least', Least), ('Lsouth', Lsouth), ('Lwest', Lwest), ('Lnorth', Lnorth), ('KsideI', KsideI),
                   ('KsideD', KsideD), ('Lside', Lside), ('esky', esky), ('CI', CI)):
        R[key][i] = pt(v)
    R['alt'][i], R['az'][i] = altitude[0][i], azimuth[0][i]
    if i == 23:
        print(f'first day {time.time() - t1:.1f} s', flush=True)
t_run = time.time() - t1
suffix = '_alb' if match_alb else ''
np.savez(OUT / f'sv_{tag}_{k}{suffix}.npz', **R)
info = {'climate': D['climate'], 'scenario': {x: sc[x] for x in ('shading', 'ground', 'wind', 'encl')}, 'grid': [rows, cols], 'geometry': GEO, 'tree_radius_m': TREE_R if tree else None,
        'solweig': {'version': '2022a', 'package': 'umep ' + __import__('importlib.metadata').metadata.version('umep'),
                    'landcover_class': cls, 'albedo_ground': alb_g, 'emissivity_ground': emis_g, 'TgK': TgK_g,
                    'Tstart': Tstart_g, 'TmaxLST': TmaxLST_g, 'cyl': cyl, 'absK': absK, 'absL': absL},
        'seconds': {'preprocessing': round(t_pre, 2), 'year': round(t_run, 1)}}
json.dump(info, open(OUT / f'sv_{tag}_{k}{suffix}.json', 'w'), indent=1)
print(json.dumps(info['seconds']))
