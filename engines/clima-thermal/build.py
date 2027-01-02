"""Builds the package from the sources of Room Clima, so that there is one engine and not two: shared/climamods.js (sun, irradiance, sky) and four parts of
room/src/core.js (ray tracing and shading of a window, engine, room). They run inside one function and leave nothing in the global scope. python3 engines/clima-thermal/build.py"""
import pathlib, re, json
L = pathlib.Path(__file__).resolve().parent; R = L.parents[1]
core = (R / 'room/src/core.js').read_text(); D = L / 'dist'; D.mkdir(exist_ok=True)
cut = lambda a, b: core[core.index(a):core.index(b)]
parts = [('Daylight', cut('/* Climate-based daylight', '/* Shading of a recessed')), ('Shade', cut('/* Shading of a recessed', '/* Geometry-based zone engines')),
         ('Geo', cut('/* Geometry-based zone engines', '/* Thermal zone taken out')), ('Zone', cut('/* Thermal zone taken out', '/* Comfort evaluations').replace('})(this);', '})(window);'))]
v = json.loads((L / 'package.json').read_text())['version']
js = f'''/*! clima-thermal {v}: hourly room model of EN ISO 52016-1. MIT License, Copyright (c) 2026 Giovanni Betti. Built from https://github.com/gvnbetti/clima-toolbox, do not edit. */
const lib = (() => {{
"use strict";
const window = {{}}, globalThis = window, module = undefined, require = () => {{ throw new Error("part missing"); }};
{(R / 'shared/climamods.js').read_text()}
const CM = window.ClimaMods;
''' + '\n'.join(f'{s}\nconst {n} = window.{ {"Zone": "SweepZone"}.get(n, n)};' for n, s in parts) + '\n' + re.sub(r'^/\*\* ', '/** ', (L / 'src/api.js').read_text()) + '''
return { readEpw, simulate, createEngine, room, degreeHours, METHODS };
})();
'''
(D / 'clima-thermal.mjs').write_text(js + 'export const { readEpw, simulate, createEngine, room, degreeHours, METHODS } = lib;\n')
(D / 'clima-thermal.cjs').write_text(js + 'module.exports = lib;\n')
print("clima-thermal", v, len(js.encode()), 'bytes')
