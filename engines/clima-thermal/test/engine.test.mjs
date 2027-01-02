// node --test, in the folder engines/clima-thermal. Needs nothing but the repository.
import test from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
import { simulate, createEngine, room, degreeHours, readEpw } from "../dist/clima-thermal.mjs";
const app = createRequire(import.meta.url)("../../../validation/lib/app.js"), wx = app.wx("Mannheim"), fill = (v) => new Float64Array(8760).fill(v);

test("the same temperatures as Room Clima, hour by hour", () => {
  const ctx = app.S.context(wx, "dwelling", {}), d = { scenario: "corner", azimuth: 270, wwr: 0.5, opaque: "u21", uglass: 1.3, gglass: 0.45, mass: "medium", fixed: "none", shade: "none", dayAch: 0, nightAch: 0 };
  const zone = app.sb.SweepZone.buildZone(app.S.zoneParams(ctx, d));
  const own = app.G.Iso52016(zone, wx, { wind: { terrain: "suburbs" }, fw: "angle", hci: "alamdari", solOnWindows: false, skySplit: true, skyShade: true }), lib = createEngine(JSON.parse(JSON.stringify(zone)), wx);
  for (let i = 0; i < 8760; i++) { const p = { hVe: 20, thSup: wx.t[i], qInt: 80, phiHC: 0 }, a = own.trial(i, p), b = lib.trial(i, p); own.commit(a); lib.commit(b); assert.equal(a.thOp, b.thOp); }
});
test("steady state: an adiabatic room loses only what the air carries away", () => {
  const z = { floorArea: 20, volume: 60, elements: [["floor", 180, 20], ["ceiling", 0, 20], ["walls", 90, 54]].map(([id, tilt, area]) => ({ id, kind: "opaque", area, tilt, azimuth: 0, layers: [[0.1, 2, 2400, 1000]], bc: "adiabatic" })) };
  const w = { lat: 50, lon: 8, tz: 1, t: fill(0), p: fill(101325), ir: fill(300), dni: fill(0), dhi: fill(0), ws: fill(3) };
  for (const method of ["standard", "calibrated"]) { const r = simulate(z, w, { method, heating: 20, control: "air", airChange: 1 }), expect = 101325 / (287.05 * 273.15) * 1006 * 60 / 3600 * 20; assert.ok(Math.abs(r.load[8000] / expect - 1) < 1e-4, `${r.load[8000]} ${expect}`); assert.ok(Math.abs(r.operative[8000] - 20) < 0.01); }
});
test("limits are held, and night air, blinds and shading cool", () => {
  const z = room({ azimuth: 180 }), base = { airChange: 0.5, gains: 5 }, free = simulate(z, wx, base), held = simulate(z, wx, { ...base, heating: 20, cooling: 26 });
  assert.ok(Math.min(...held.operative) > 19.99 && Math.max(...held.operative) < 26.01); assert.ok(held.heating > 0 && held.cooling > 0);
  const dh = (r) => degreeHours(r.operative, 26);
  assert.ok(dh(simulate(z, wx, { ...base, airChange: (i, s, w) => (i % 24 < 6 && s.air > 22 && w.t[i] < s.air - 2 ? 3 : 0.5) })) < dh(free));
  assert.ok(dh(simulate(z, wx, { ...base, blind: { ratio: 0.25, down: (i, s) => s.air > 23 } })) < dh(free));
  assert.ok(dh(simulate(room({ azimuth: 180, shading: { overhang: { depth: 1, ext: 0.3 } } }), wx, base)) < dh(free));
});
test("EPW files: read, averaged, checked", () => {
  const row = (i, k) => [2005, 1, 1, 1, 0, "?", 10 + k, 5, 70, 101325, 0, 0, 9999, 0, 0, 0, 0, 0, 0, 0, 180, 3, 5, 5, 9, 0], text = (n, per) => ["LOCATION,Test,-,-,-,0,50,8,1,100", ...Array(6).fill("X"), `DATA PERIODS,1,${per},Data`, ...Array.from({ length: n }, (_, i) => row(i, per === 2 ? i % 2 : 0).join(","))].join("\n");
  const a = readEpw(text(8760, 1)); assert.equal(a.t.length, 8760); assert.equal(a.lat, 50); assert.ok(a.ir[0] > 250 && a.ir[0] < 400);
  assert.equal(readEpw(text(17520, 2)).t[0], 10.5); assert.throws(() => readEpw(text(100, 1)), /full year/); assert.throws(() => readEpw("nonsense"), /EPW/);
});
test("nothing is left in the global scope", () => { for (const k of ["Geo", "Shade", "SweepZone"]) assert.equal(globalThis[k], undefined); });
test("shading of a window: the short test of rays gives the answer of the full ray tracer", () => {
  const { Shade, Daylight } = app.sb, D = Math.PI / 180; let seen = 0;
  for (const win of [{ w: 1.2, h: 1.3, t: 0.35, glass: 0.25 }, { w: 3.6, h: 1.95, t: 0.35, glass: 0.25, overhang: { depth: 1, ext: 0.3 } }, { w: 2, h: 1.5, t: 0.5, glass: 0.5, overhang: { depth: 0.5, ext: 0 }, fins: { depth: 0.5 } }]) {
    const sh = Shade.windowShade(win, 200, { el: wx.el, az: wx.az }, { grid: 12 }), W = { x0: 0.5, x1: 0.5 + win.w, z0: 0.5, z1: 0.5 + win.h, wall: "A", overhang: win.overhang, fins: win.fins };
    const R = { G: Daylight.geometry({ W: win.w + 1, D: 1, H: win.h + 1, windows: [W], wall: { t: win.t, glass: win.glass }, refl: { floor: 0, wall: 0, ceiling: 0, ext: 0 } }) };
    for (let i = 0; i < 8760; i += 37) { const el = wx.el[i] * D, a = (wx.az[i] - 200 + 180) * D, d = [Math.cos(el) * Math.sin(a), Math.cos(el) * Math.cos(a), Math.sin(el)]; if (el <= 0 || d[1] >= -1e-9) continue;
      let k = 0; for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) if (Daylight.trace(R, 0.5 + (x + 0.5) * win.w / 12, win.glass - win.t - 1e-6, 0.5 + (z + 0.5) * win.h / 12, ...d, () => 1).sky === true) k++;
      assert.ok(Math.abs(sh.beam[i] - k / 144) <= 1 / 144 + 1e-6, `${i}: ${sh.beam[i]} ${k / 144}`); seen++; } }
  assert.ok(seen > 200);
});
