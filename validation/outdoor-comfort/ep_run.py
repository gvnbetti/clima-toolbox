# Outdoor comfort, EnergyPlus comparison step 2: ground and wall surface temperatures and the sun on the centre point of each
# enclosure, computed by EnergyPlus from the same weather. EnergyPlus does the sun position, the sun on each surface, the sky
# longwave radiation, heat conduction (finite differences, 3-minute steps) and the shadows (polygon clipping) itself.
# Given: weather, material values and the convection coefficient of each hour.
# Usage: python3 ep_run.py [tag ...] -> ep_<tag>_res.json and, for all six climates, the tables of energyplus.md on the screen
import json, sys, subprocess, csv, math
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'lib'))
from paths import WORK  # noqa: E402
OUT = Path(WORK) / 'outdoor'
TAGS = ['Mannheim', 'Bologna', 'SanFrancisco', 'Phoenix', 'Dubai', 'HoChiMinhCity']
MD = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)

def epw(D, f):
    rows = [f"LOCATION,{D['name']},-,-,TMY,0,{D['lat']},{D['lon']},{D['tz']},0", 'DESIGN CONDITIONS,0', 'TYPICAL/EXTREME PERIODS,0', 'GROUND TEMPERATURES,0', 'HOLIDAYS/DAYLIGHT SAVINGS,No,0,0,0', 'COMMENTS 1,', 'COMMENTS 2,', 'DATA PERIODS,1,1,Data,Sunday, 1/ 1,12/31']
    i = 0
    for m, dn in enumerate(MD):
        for d in range(dn):
            for h in range(24):
                rows.append(f"2001,{m+1},{d+1},{h+1},0,-,{D['t'][i]},{min(D['td'][i], D['t'][i])},{max(1, D['rh'][i]):.1f},101325,9999,9999,{D['ir'][i]},{max(0, D['ghi'][i])},{D['dni'][i]},{D['dhi'][i]},999999,999999,999999,9999,180,{D['ws'][i]},5,5,9999,99999,9,999999999,0,0.0,0,88,0.2,0,1"); i += 1
    f.write_text('\n'.join(rows) + '\n')

def head(steps, fd):
    return f"""Version,25.2;
Timestep,{steps};
Building,B,0,City,0.04,0.4,FullExterior,60,6;
HeatBalanceAlgorithm,{'ConductionFiniteDifference' if fd else 'ConductionTransferFunction'},2000;
{'HeatBalanceSettings:ConductionFiniteDifference,FullyImplicitFirstOrder,3,1,0.002;' if fd else ''}
ShadowCalculation,PolygonClipping,Timestep,1,15000,SutherlandHodgman,512,SimpleSkyDiffuseModeling;
SimulationControl,No,No,No,No,Yes;
RunPeriod,Y,1,1,2001,12,31,2001,Monday,No,No,No,No,No;
GlobalGeometryRules,UpperLeftCorner,Counterclockwise,World;
ScheduleTypeLimits,Any;
OutputControl:Files,Yes,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No,No;
"""

def surf(name, typ, con, zone, bc, pts):
    v = ',\n'.join(f'{x:.4f},{y:.4f},{z:.4f}' for x, y, z in pts)
    ex = 'SunExposed,WindExposed' if bc == 'Outdoors' else 'NoSun,NoWind'
    return f'BuildingSurface:Detailed,{name},{typ},{con},{zone},,{bc},,{ex},autocalculate,4,\n{v};\n'

def box(z, x0, y0, z0, dx, dy, dz, top, walls):
    """zone z; top: construction of the outdoor roof or None; walls: {azimuth: construction} for outdoor walls. The rest is adiabatic."""
    x1, y1, z1 = x0 + dx, y0 + dy, z0 + dz
    s = f'Zone,{z};\n' + surf(z + '_F', 'Floor', 'Ad', z, 'Adiabatic', [(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)])
    s += surf(z + '_R', 'Roof', top or 'Ad', z, 'Outdoors' if top else 'Adiabatic', [(x0, y1, z1), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1)])
    P = {180: [(x0, y0, z1), (x0, y0, z0), (x1, y0, z0), (x1, y0, z1)], 90: [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)],
         0: [(x1, y1, z1), (x1, y1, z0), (x0, y1, z0), (x0, y1, z1)], 270: [(x0, y1, z1), (x0, y1, z0), (x0, y0, z0), (x0, y0, z1)]}
    for a, p in P.items():
        s += surf(f'{z}_{a}', 'Wall', walls.get(a, 'Ad'), z, 'Outdoors' if a in walls else 'Adiabatic', p)
    return s

def run(idf, wea, d):
    d.mkdir(parents=True, exist_ok=True); (d / 'in.idf').write_text(idf)
    r = subprocess.run(['energyplus', '-w', str(wea), '-d', str(d), str(d / 'in.idf')], capture_output=True, text=True)
    err = (d / 'eplusout.err').read_text()
    if r.returncode or '** Severe' in err:
        raise SystemExit(err[-3000:])
    rows = list(csv.reader(open(d / 'eplusout.csv')))
    return rows[0], np.array([[float(x or 'nan') for x in q[1:]] for q in rows[1:]])

def thermal(D, wea, d):
    d.mkdir(parents=True, exist_ok=True)
    np.savetxt(d / 'h.csv', np.column_stack([D['hcG'], D['hcW']]), delimiter=',', fmt='%.3f', header='g,w', comments='')
    s = head(20, True) + f'Schedule:Constant,TG,Any,{D["taMean"]:.3f};\nSchedule:Constant,TW,Any,{D["WALL"]["tin"]};\nSchedule:Constant,Four,Any,4;\n'
    for k, n in ((1, 'HG'), (2, 'HW')):
        s += f'Schedule:File,{n},Any,{d / "h.csv"},{k},1,8760,Comma,No,60,No;\n'
    s += 'Material,AdM,Rough,0.1,0.04,100,1000,0.00001,0.1,0.1;\nConstruction,Ad,AdM;\n'
    W = D['WALL']; s += f"Material,Conc,Rough,{W['d']},{W['k']},{W['rc'] / 1000},1000,{W['eps']},{1 - W['alb']},{1 - W['alb']};\nMaterial,Thin,Smooth,0.003,50,1000,1000,0.00001,0.1,0.1;\nConstruction,Wall,Conc;\n"
    s += 'SurfaceConvectionAlgorithm:Inside,TARP;\nSurfaceConvectionAlgorithm:Outside,DOE-2;\n'; tst = ''
    for j, (g, G) in enumerate(D['g'].items()):
        top, bot = [z for z in D['DZ'][:5]], D['DZ'][5:]
        s += f"Material,{g}T,Rough,{sum(top):.3f},{G['k']},{G['rc'] / 1000},1000,{G['eps']},{1 - G['alb']},{1 - G['alb']};\nMaterial,{g}S,Rough,{sum(bot) / 3:.4f},{G['soil']['k']},{G['soil']['rc'] / 1000},1000,0.9,0.5,0.5;\nConstruction,{g}C,{g}T,{g}S,{g}S,{g}S;\n"
        s += box('Z' + g, 100 * j, 0, -3, 10, 10, 3, g + 'C', {}) + f'SurfaceProperty:ConvectionCoefficients,Z{g}_R,Outside,Schedule,,HG,,Inside,Value,2;\n'
        tst += ideal('Z' + g, 'TG')
    s += box('ZW', 1000, 0, 0, 10, 10, 10, None, {a: 'Wall' for a in (0, 90, 180, 270)})
    for a in (0, 90, 180, 270):
        s += f'SurfaceProperty:ConvectionCoefficients,ZW_{a},Outside,Schedule,,HW,,Inside,Value,{W["hin"]};\n'
    s += tst + ideal('ZW', 'TW') + 'Output:Variable,*,Surface Outside Face Temperature,Hourly;\nOutput:Variable,*,Zone Mean Air Temperature,Hourly;\n'
    h, A = run(s, wea, d); assert A.shape[1] == len(h) - 1; col = lambda t: next(i - 1 for i, x in enumerate(h) if x.upper().startswith(t.upper() + ':SURFACE OUTSIDE'))
    return {**{g: A[:, col(f'Z{g}_R')] for g in D['g']}, **{str(a): A[:, col(f'ZW_{a}')] for a in (0, 90, 180, 270)}}

def ideal(z, sch):
    return f"""ZoneControl:Thermostat,{z}T,{z},Four,ThermostatSetpoint:DualSetpoint,{z}D;
ThermostatSetpoint:DualSetpoint,{z}D,{sch},{sch};
ZoneHVAC:EquipmentConnections,{z},{z}E,{z}I,,{z}N,{z}O;
ZoneHVAC:EquipmentList,{z}E,SequentialLoad,ZoneHVAC:IdealLoadsAirSystem,{z}L,1,1,,;
ZoneHVAC:IdealLoadsAirSystem,{z}L,,{z}I,,,60,5,0.015,0.001,NoLimit,,,NoLimit,,,,,None,,None;
"""

def sunlit(D, e, wea, d):
    # a 0.2 m target in the ground at the centre; walls 10 m high as shading surfaces, 2 km long for streets and single walls
    q, H, L = D['sun'][e], 10.0, 1000.0; half = H if q['kind'] == 'wall' else H / q['hw'] / 2; sides = []
    if q['kind'] == 'wall': sides, L = [q['side']], 1000.0
    if q['kind'] == 'canyonEW': sides = [0, 180]
    if q['kind'] == 'canyonNS': sides = [90, 270]
    if q['kind'] == 'court': sides, L = [0, 90, 180, 270], half
    s = head(1, False) + 'Material,AdM,Rough,0.1,0.5,1000,1000,0.9,0.5,0.5;\nConstruction,Ad,AdM;\n' + box('T', -0.1, -0.1, -0.2, 0.2, 0.2, 0.2, 'Ad', {})
    for a in sides:
        n = {0: (0, 1), 90: (1, 0), 180: (0, -1), 270: (-1, 0)}[a]; t = (n[1], -n[0]); c = (n[0] * half, n[1] * half)
        p = [(c[0] + t[0] * L * u, c[1] + t[1] * L * u, z) for u, z in ((-1, H), (-1, 0), (1, 0), (1, H))]
        s += f'Shading:Site:Detailed,S{a},,4,' + ','.join(f'{x:.4f},{y:.4f},{z:.4f}' for x, y, z in p) + ';\n'
    h, A = run(s + 'Output:Variable,T_R,Surface Outside Face Sunlit Fraction,Hourly;\n', wea, d)
    return A[:, -1]  # one variable; EnergyPlus writes an empty column before it

res = {}
for tag in sys.argv[1:] or TAGS:
    D = json.load(open(OUT / f'ep_{tag}.json')); wea = OUT / f'ep_{tag}.epw'; epw(D, wea); el = np.array(D['el']); R = {'surf': {}, 'sun': {}}
    T = thermal(D, wea, OUT / f'ep_{tag}_t')
    for k, ep in T.items():
        mc = np.array(D['g'][k]['ts'] if k in D['g'] else D['walls'][k]); x = ep - mc; dm = lambda a: a.reshape(365, 24)
        R['surf'][k] = [float(x.mean()), float(np.sqrt((x ** 2).mean())), float((dm(ep).max(1) - dm(mc).max(1)).mean()), float((dm(ep).min(1) - dm(mc).min(1)).mean()), float(np.corrcoef(ep, mc)[0, 1])]
    for e in D['sun']:
        if e == 'open': continue
        f, lit, up = sunlit(D, e, wea, OUT / f'ep_{tag}_s'), np.array(D['sun'][e]['lit']), el > 1
        R['sun'][e] = [int(lit[up].sum()), float(f[up].sum()), int((np.abs(f - lit)[up] > 0.5).sum()), int(up.sum())]
    json.dump(R, open(OUT / f'ep_{tag}_res.json', 'w')); res[tag] = R; print(tag, 'done', flush=True)
names = {'asph': 'Asphalt, aged', 'light': 'Light paving', 'white': 'White paving', '0': 'Wall facing north', '90': 'Wall facing east', '180': 'Wall facing south', '270': 'Wall facing west'}
print('| Surface | ' + ' | '.join(res) + ' |\n|---|' + '---|' * len(res))
for k, n in names.items(): print(f'| {n} | ' + ' | '.join('{:+.2f} / {:.2f}; {:+.1f}, {:+.1f}'.format(*res[t]['surf'][k][:4]) for t in res) + ' |')
print('lowest correlation', min(v[4] for t in res for v in res[t]['surf'].values()))
print('| Space | ' + ' | '.join(res) + ' |\n|---|' + '---|' * len(res))
for e in next(iter(res.values()))['sun']: print(f'| {e} | ' + ' | '.join('{} / {:.0f} ({})'.format(*res[t]['sun'][e][:3]) for t in res) + ' |')
