"""PV potential (Macro Clima), step 2: yields of macro/core.js (pv_dump.js) against pvlib on the 13 reference weather files, with the
app's fixed assumptions. The whole chain is pvlib's, from the sun position on; only the assumptions and the weather data are shared.
- Sun: NREL SPA, apparent zenith, at the middle of each hour. Light on the panel: Perez 1990, ground reflectance of the file (0.2 where missing).
- Reflection: Martin and Ruiz, direct, sky and ground light. Cell temperature: Faiman.
- Power: pvwatts_dc; 14 % losses; inverter.pvwatts. DC limit of the inverter = AC rating / nominal efficiency, AC rating = panel power / DC/AC ratio (Dobos, 2014).
- Rows: shaded_fraction1d and direct_martinez (3 blocks) for direct and circumsolar light, Passias masking angle for the rest of the sky.
Writes pv.md; exit code 1 if a yearly yield differs by more than 0.5 %."""
import datetime as dt, json, os, sys, numpy as np, pandas as pd, pvlib
from pvlib import iam, inverter, irradiance as I, pvsystem, shading, temperature
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from paths import WORK
HERE = os.path.dirname(os.path.abspath(__file__)); R = json.load(open(os.path.join(WORK, "macro", "pv.json"))); PV = R["PV"]
MONTH = pd.date_range("2023-01-01 00:30", periods=8760, freq="h").month.to_numpy() - 1
PAC0 = 1000 / PV["dcac"]; PDC0 = PAC0 / PV["etaNom"]
num = lambda a: np.nan_to_num(np.asarray(a, dtype=float))

def site(d):
    t = pd.date_range("2023-01-01 00:30", periods=8760, freq="h", tz=dt.timezone(dt.timedelta(hours=d["tz"])))
    sp = pvlib.solarposition.get_solarposition(t, d["lat"], d["lon"], method="nrel_numpy"); z = sp["apparent_zenith"].to_numpy()
    alb = num(d["alb"])
    return dict(z=z, a=sp["azimuth"].to_numpy(), dni=np.where(z < 90, num(d["dni"]), 0), dhi=num(d["dhi"]), ghi=num(d["ghi"]), alb=np.where((alb > 0) & (alb < 1), alb, 0.2),
                ext=I.get_extra_radiation(t).to_numpy(), am=pvlib.atmosphere.get_relative_airmass(z), ta=num(d["dbt"]), ws=num(d["ws"]))

def chain(s, tilt, az, gcr=None):
    aoi = I.aoi(tilt, az, s["z"], s["a"]); beam = num(I.beam_component(tilt, az, s["z"], s["a"], s["dni"])); gnd = num(I.get_ground_diffuse(tilt, s["ghi"], s["alb"]))
    c = I.perez(tilt, az, s["dhi"], s["dni"], s["ext"], s["z"], s["a"], s["am"], return_components=True)
    c = {k: num(v) for k, v in dict(c).items()}; sky = next(v for k, v in c.items() if k.endswith("sky_diffuse")); circ = next(v for k, v in c.items() if "circumsolar" in k)
    q = iam.martin_ruiz_diffuse(tilt, PV["ar"]); qs, qg = q.values() if isinstance(q, dict) else q  # a dictionary since pvlib 0.16
    b = iam.martin_ruiz(aoi, PV["ar"]); poa = beam + sky + gnd
    if gcr is None: eff, seen = beam * b + sky * qs + gnd * qg, poa
    else:
        f = num(shading.shaded_fraction1d(s["z"], s["a"], (az - 90) % 360, tilt, collector_width=gcr, pitch=1.0)); f = np.where(aoi < 90, f, 0)
        circ = np.minimum(np.maximum(circ, 0), sky); direct = beam + circ; keep = 1 - shading.sky_diffuse_passias(shading.masking_angle_passias(tilt, gcr))
        blocks = np.ceil(PV["blocks"] * f - 1e-9); one = np.ones_like(f); direct = direct * (1 - shading.direct_martinez(one, one, f, blocks, PV["blocks"]))  # the function gives the share lost
        rest, g = (sky - circ) * keep, gnd * (1 - gcr); eff, seen = direct * b + rest * qs + g * qg, direct + rest + g
    dc = num(pvsystem.pvwatts_dc(eff, temperature.faiman(seen, s["ta"], s["ws"], PV["u0"], PV["u1"]), 1000, PV["gamma"]))
    ac = np.maximum(num(inverter.pvwatts(dc * (1 - PV["loss"]), PDC0, PV["etaNom"], PV["etaRef"])), 0)
    return {"poa": poa, "iam": eff, "temp": dc, "sys": dc * (1 - PV["loss"]), "ac": ac}

pc = lambda a, b: 100 * (a / b - 1)
name = lambda f: f.replace(".epw", "")
facing = {0: "N", 45: "NE", 90: "E", 180: "S", 270: "W"}
lab = lambda t, z: "flat" if t == 0 else f"{t}° {facing[z]}"
rows, rrows, year, month, hour, steps, rowd = [], [], [], [], [], {k: [] for k in ("poa", "iam", "temp", "sys", "ac")}, []
for f, d in R["files"].items():
    s = site(d); line = []
    for (t, z), mine in zip(R["planes"], d["planes"]):
        ref = chain(s, t, z); y = ref["ac"].sum() / 1000; line.append(pc(mine["annual"], y)); year.append(line[-1])
        m = np.bincount(MONTH, ref["ac"], 12) / 1000; big = m > 0.02 * y; month += list(pc(np.array(mine["monthly"]), np.where(m > 0, m, 1))[big])
        for k in steps: steps[k].append(pc(mine["st"][k], ref[k].sum() / 1000))
        if (t, z) == (35, 180): hour.append(np.sqrt(np.mean((np.array(d["hourly"]) - ref["ac"]) ** 2)))
    y = chain(s, d["best"]["tilt"], d["best"]["az"])["ac"].sum() / 1000
    rows.append(f"| {name(f)} | {d['best']['tilt']}° tilt, {d['best']['az']}°: {d['bestRun']['annual']:,.0f} / {y:,.0f} | " + " | ".join(f"{v:+.2f}" for v in line) + f" | {hour[-1]:.1f} |")
    line = [pc(m["annual"], chain(s, t, z, g)["ac"].sum() / 1000) for (t, z, g), m in zip(R["rows"], d["rows"])]; rowd += line
    rrows.append(f"| {name(f)} | " + " | ".join(f"{v:+.2f}" for v in line) + " |")
top = lambda a: np.abs(np.array(a)).max()
md = ["# Macro Clima: PV potential against pvlib", "", f"Generated by `pv_verify.py` with pvlib {pvlib.__version__}. Differences are the app minus pvlib, in % of pvlib's value.", "", "## Single planes", "",
      f"{len(R['files'])} weather files × {len(R['planes'])} planes: yearly yield within {top(year):.2f} %, monthly yield within {top(month):.2f} % (months with at least 2 % of the year's yield).", "",
      "| File | Best plane found by the app, kWh/kWp a year: app / pvlib | " + " | ".join(lab(t, z) for t, z in R["planes"]) + " | Hourly RMS at 35° S, W/kWp |", "|---" * (len(R["planes"]) + 3) + "|"] + rows
md += ["", "**Step by step,** largest difference of the yearly sum over all files and planes:", "", "| After | Largest difference, % |", "|---|---|"]
md += [f"| {n} | {top(steps[k]):.2f} |" for k, n in (("poa", "light on the panel"), ("iam", "reflection"), ("temp", "cell temperature (DC power)"), ("sys", "system losses"), ("ac", "inverter (AC power)"))]
md += ["", "## Rows on a flat roof", "", f"Same chain with rows that shade each other; heading: tilt, direction, panel length over row distance. Yearly yield within {top(rowd):.2f} %.", "",
       "| File | " + " | ".join(f"{lab(t, z)}, {g}" for t, z, g in R["rows"]) + " |", "|---" * (len(R["rows"]) + 1) + "|"] + rrows
open(os.path.join(HERE, "pv.md"), "w").write("\n".join(md) + "\n"); print("\n".join(md))
sys.exit(1 if max(top(year), top(rowd)) > 0.5 else 0)
