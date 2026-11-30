"""Blind control study, step 1: a build of Room Clima with the blind rules compared in this study as options.
Takes the app at release 0.15.0 (commit a4a6771, comfort-driven default, run-up of four weeks of December) from git,
adds the option ctx.blindTrig (context option blindTrig) and builds it to WORK/blinds/build. The rules:
  null (default)  operative temperature of the previous hour above 26 °C (or the comfort band) and total sun > 100 W/m²
  'beam'          the same temperature condition, direct sun on the glass above the DIN 4108-2 thresholds
  'total'         the same temperature condition, total sun above the DIN 4108-2 thresholds
  'hybrid'        north as the default, other facades as DIN 4108-2 with the 23 °C room-air hold
  'air23'         room air above 23 °C and total sun > 100 W/m², every facade
  'orient'        room air above 23 °C and total sun above a threshold by facade (blindLow: the lower set, the 0.16.0 default)
  blindRule 'din' DIN 4108-2 thresholds with the 23 °C room-air hold (the 0.15.0 option)
Usage: python3 build_rules.py   (from the repository, git available)"""
import os, subprocess, sys, pathlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
from paths import WORK
REPO = pathlib.Path(__file__).resolve().parents[2]; REV = 'a4a6771'; OUT = pathlib.Path(WORK) / 'blinds' / 'src'
def show(f): return subprocess.run(['git', '-C', str(REPO), 'show', f'{REV}:{f}'], capture_output=True, text=True, check=True).stdout
files = ['room/build.py', 'room/src/core.js', 'room/src/register.js', 'room/src/page.html', 'room/src/shell.html', 'room/src/wxdata.line', 'shared/climamods.js', 'macro/future.js', 'macro/regions.js']
for f in files: p = OUT / f; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(show(f))
subprocess.run(['cp', '-r', str(REPO / 'room' / 'vendor'), str(OUT / 'room')], check=True)
p = OUT / 'room/src/core.js'; s = p.read_text()
def rep(a, b):
    global s
    assert a in s, a[:60]; s = s.replace(a, b, 1)
rep("    const irr = wins.map((w) => G.irradiance(wx, 90, w.azimuth).tot), wthr = wins.map((w) => (shadeSide(wx.lat, w.azimuth) ? thr[0] : thr[1]));",
"""    const irr = wins.map((w) => G.irradiance(wx, 90, w.azimuth).tot), wthr = wins.map((w) => (shadeSide(wx.lat, w.azimuth) ? thr[0] : thr[1]));
    // STUDY: direct sun on the glass (beam and circumsolar on the window plane times the sunlit share of the glass)
    const bglass = wins.map((w) => { const e = zone.elements.find((x) => x.id === w.id), I = G.irradiance(wx, 90, w.azimuth);
      const sh = e && e.geo ? Shade.windowShade(e.geo, e.azimuth, wx, { grid: 12 }) : null, o = new Float32Array(8760);
      for (let i = 0; i < 8760; i++) o[i] = (I.beam[i] + I.circ[i]) * (sh ? sh.beam[i] : 1); return o; });
    const othr = wins.map((w) => { const T = ctx.blindLow ? (ctx.useKey === "dwelling" ? [100, 150, 200] : [100, 100, 150]) : ctx.useKey === "dwelling" ? [150, 200, 300] : [100, 150, 200], k = Math.round((((w.azimuth % 360) + 360) % 360) / 45) % 8, lat = wx.lat;
      const tier = lat >= 23.44 ? [0, 1, 2, 2, 2, 2, 2, 1][k] : lat <= -23.44 ? [2, 2, 2, 1, 0, 1, 2, 2][k] : [0, 1, 2, 1, 0, 1, 2, 1][k]; return T[tier]; });
    const trig = (w, i) => ctx.blindTrig === "beam" ? bglass[w][i] > wthr[w] : ctx.blindTrig === "total" ? irr[w][i] > wthr[w] : irr[w][i] > BCOM.irr;""")
a = 'if (!din && ctx.blindRule !== "din") { const tLim = ctx.coolHi ? Math.min(BCOM.tOp, ctx.coolHi[i]) : BCOM.tOp;'
rep(a, '''if (!din && ctx.blindTrig === "orient") {
        if (shd.fc < 1 && !(hand && weekend) && tAir > HOLD && !(ctx.blindHalf && ((i / 24) | 0) % 2)) for (let w = 0; w < wins.length; w++) if (irr[w][i] > othr[w]) mask |= wins[w].bit; }
      else if (!din && ctx.blindTrig === "air23") {
        if (shd.fc < 1 && !(hand && weekend) && tAir > HOLD && !(ctx.blindHalf && ((i / 24) | 0) % 2)) for (let w = 0; w < wins.length; w++) if (irr[w][i] > BCOM.irr) mask |= wins[w].bit; }
      else if (!din && ctx.blindTrig === "hybrid") { const tLim = ctx.coolHi ? Math.min(BCOM.tOp, ctx.coolHi[i]) : BCOM.tOp;
        if (shd.fc < 1 && !(hand && weekend) && !(ctx.blindHalf && ((i / 24) | 0) % 2)) for (let w = 0; w < wins.length; w++) {
          const north = shadeSide(wx.lat, wins[w].azimuth);
          if (north ? (topPrev > tLim && irr[w][i] > BCOM.irr) : ((HOLD == null || tAir > HOLD) && irr[w][i] > wthr[w])) mask |= wins[w].bit; } }
      else ''' + a)
rep("for (let w = 0; w < wins.length; w++) if (irr[w][i] > BCOM.irr) mask |= wins[w].bit; }\n      else if (shd.fc", "for (let w = 0; w < wins.length; w++) if (trig(w, i)) mask |= wins[w].bit; }\n      else if (shd.fc")
rep('blindRule: opt.blindRule === "din" ? "din" : "comfort",', 'blindRule: opt.blindRule === "din" ? "din" : "comfort", blindTrig: opt.blindTrig || null, blindLow: !!opt.blindLow,')
rep("    return { top, tair: keepHourly ? tair : null, bdown,", "    return { bglass, top, tair: keepHourly ? tair : null, bdown,")
p.write_text(s)
subprocess.run([sys.executable, str(OUT / 'room/build.py')], check=True)
print('build in', OUT / 'room/build')
