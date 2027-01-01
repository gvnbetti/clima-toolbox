"""How the sun's angle changes the heat gain through a window, in EnergyPlus: the curve of each glazing that the thermal studies use, next to
the one curve of Room Clima. A windowed box in Denver gets beam radiation only (diffuse radiation set to zero, ground reflectance 0, inside
surfaces black), so that transmitted and absorbed sun divided by the incident sun give the glazing's properties at each angle.
SHGC(angle) = transmittance + N x absorptance; N, the share of the absorbed heat that goes in, follows from the SHGC at normal incidence.
Writes glazing.json next to this script. Usage: python3 glazing.py"""
import json, os, re, subprocess, sys, numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', '..', 'lib'))
from paths import WORK, EPLUS, WX, EP_VERSION
D = os.path.join(WORK, 'choices', 'glazing'); os.makedirs(D, exist_ok=True)
L = open(os.path.join(WX, 'USA_CO_Denver.Intl.AP.725650_TMY3.epw'), encoding='latin-1').read().splitlines()
beam = L[:8] + [','.join(x if j != 15 else '0' for j, x in enumerate(l.split(','))) for l in L[8:]]
open(f'{D}/beam.epw', 'w').write('\n'.join(beam) + '\n')
GLAZING = {f'U {u}, g {g}': f'WindowMaterial:SimpleGlazingSystem,GM,{u},{g},0.6;\nConstruction,G,GM;' for u in (1.3, 0.8) for g in (0.6, 0.45, 0.3)}   # rooms
GLAZING['Standard 140'] = ('WindowMaterial:Glazing,Glass,SpectralAverage,,0.003048,0.834,0.075,0.075,0.834,0.075,0.075,0,0.84,0.84,1.0;\n'
                           'WindowMaterial:Gas,Gap,Air,0.012;\nConstruction,G,Glass,Gap,Glass;')                                                      # test box, as engine/cases.py
ANGLES = [0, 40, 50, 60, 70, 80]
OUT = ['Surface Outside Face Beam Solar Incident Angle Cosine Value', 'Surface Outside Face Incident Beam Solar Radiation Rate per Area',
       'Surface Window Transmitted Beam Solar Radiation Rate', 'Surface Window Total Glazing Layers Absorbed Shortwave Radiation Rate']


def idf(glass):
    A = [f'Version,{EP_VERSION};', 'SimulationControl,No,No,No,No,Yes,No,1;', 'Building,B,0,Country,0.04,0.4,FullInteriorAndExterior,25,6;', 'Timestep,6;',
         'Site:GroundReflectance,0,0,0,0,0,0,0,0,0,0,0,0;', 'GlobalGeometryRules,UpperLeftCorner,Counterclockwise,World;', 'RunPeriod,Y,1,1,,12,31,,Sunday,No,No,No,No,No;',
         'Zone,Z;', 'Material:NoMass,M,Rough,2,0.9,0.9999,0.9999;', 'Construction,C,M;', glass]
    for k, ((x1, y1), (x2, y2)) in {'S': ((0, 0), (8, 0)), 'E': ((8, 0), (8, 8)), 'N': ((8, 8), (0, 8)), 'W': ((0, 8), (0, 0))}.items():
        A.append(f'BuildingSurface:Detailed,W_{k},Wall,C,Z,,Outdoors,,SunExposed,WindExposed,,4,{x1},{y1},3,{x1},{y1},0,{x2},{y2},0,{x2},{y2},3;')
    A += ['BuildingSurface:Detailed,R,Roof,C,Z,,Outdoors,,SunExposed,WindExposed,,4,0,8,3,0,0,3,8,0,3,8,8,3;', 'BuildingSurface:Detailed,F,Floor,C,Z,,Adiabatic,,NoSun,NoWind,,4,0,0,0,0,8,0,8,8,0,8,0,0;',
          'FenestrationSurface:Detailed,Win,Window,G,W_S,,,,1,4,2,0,2,2,0,1,3,0,1,3,0,2;'] + [f'Output:Variable,Win,{v},Timestep;' for v in OUT]
    A += ['Output:Constructions,Constructions;', 'OutputControl:Files,Yes,No,No,Yes,No,Yes,Yes' + ',No' * 20 + ';']
    return '\n'.join(A) + '\n'


res = {}
for name, glass in GLAZING.items():
    d = f"{D}/{re.sub('[^0-9a-zA-Z]+', '_', name)}"; os.makedirs(d, exist_ok=True); open(f'{d}/in.idf', 'w').write(idf(glass))
    subprocess.run([EPLUS, '-w', f'{D}/beam.epw', '-d', d, f'{d}/in.idf'], capture_output=True)
    df = pd.read_csv(f'{d}/eplusout.csv'); col = lambda s: df[[c for c in df.columns if s.upper() in c.upper()][0]].values
    cos, inc, tr, ab = (col(s) for s in OUT); m = (inc > 20) & (cos > 0.03)
    th = np.degrees(np.arccos(np.clip(cos[m], 0, 1))); o = np.argsort(th); th, tau, al = th[o], (tr[m] / inc[m])[o], (ab[m] / inc[m])[o]
    w = [l for l in open(f'{d}/eplusout.eio') if l.startswith(' WindowConstruction,')][0].split(','); g0, t0 = float(w[8]), float(w[9])
    N = (g0 - t0) / al[0]   # absorptance hardly changes between 0 degrees and the smallest angle in the run (27 degrees)
    f = [1.0] + [float(np.interp(a, th, tau + N * al)) / g0 for a in ANGLES[1:]] + [0.0]
    x = np.radians(np.linspace(0, 90, 901)); hemi = float(np.trapezoid(np.interp(np.degrees(x), ANGLES + [90], f) * np.sin(2 * x), x))
    res[name] = dict(shgc0=g0, curve=[round(v, 3) for v in f], diffuse=round(hemi, 3)); print(name, res[name])
json.dump(dict(angles=ANGLES + [90], energyplus=res, room_clima=dict(curve=[1, 0.974, 0.934, 0.842, 0.658, 0.342, 0], diffuse=0.868)), open(f'{HERE}/glazing.json', 'w'), indent=1)
