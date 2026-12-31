"""Givoni-Milne strategy zones of Macro Clima and Clima Compare. Writes zones.md.
1. The code: every zone in every hour, recalculated from the criteria with pythermalcomfort (PMV, ISO 7730), psychrolib (humidity ratio,
   wet bulb) and pvlib (sun on the equator-facing facade), on the 13 reference weather files.
2. The method: hours per zone for Atlanta against the output of Climate Consultant printed in Watson (2020), figure 3.
Exit code 1 if a zone differs from the recalculation in more than 10 hours of a year.
Usage: python3 weather/fetch.py, then python3 zones_verify.py     # pip install pvlib pythermalcomfort psychrolib"""
import datetime as dt, glob, hashlib, json, os, subprocess, sys, urllib.request, numpy as np, pandas as pd, psychrolib as P, pvlib
from pythermalcomfort.models import pmv_ppd_iso
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from paths import WORK, WX
P.SetUnitSystem(P.SI); HERE = os.path.dirname(os.path.abspath(__file__)); DIR = os.path.join(WORK, "macro"); os.makedirs(DIR, exist_ok=True); N = 8760
ATL, SHA = "USA_GA_Atlanta-Hartsfield.Jackson.Intl.AP.722190_TMY3.epw", "c124241e8dc137206398dd882af5f8815cdbbdc8528449885a586b3369e44969"
atl = os.path.join(DIR, ATL)
if not os.path.exists(atl): urllib.request.urlretrieve("https://raw.githubusercontent.com/NREL/openstudio-standards/83b1e64c6f130f02b48c8b3ad4eeb3eb4da41663/data/weather/" + ATL, atl)
assert hashlib.sha256(open(atl, "rb").read()).hexdigest() == SHA, "Atlanta file changed"
files = sorted(f for f in glob.glob(os.path.join(WX, "*.epw")) if not os.path.basename(f).startswith("app_")) + [atl]
subprocess.run(["node", os.path.join(HERE, "zones_dump.js"), os.path.join(DIR, "zones.json"), *files], check=True)
R = json.load(open(os.path.join(DIR, "zones.json"))); c, KEYS = R["criteria"], R["keys"]

SAT = np.vectorize(P.GetSatVapPres); WB = np.vectorize(P.GetTWetBulbFromHumRatio)
def limit(w, clo, target):
    """Temperature (air = radiant) at which PMV reaches the target, for a humidity ratio, at sea level."""
    lo, hi = np.full(len(w), 5.0), np.full(len(w), 40.0); pw = 101325 * w / (0.621945 + w)
    for _ in range(22):
        t = (lo + hi) / 2; rh = np.minimum(100, 100 * pw / SAT(t))
        v = np.asarray(pmv_ppd_iso(tdb=t, tr=t, vr=c["comfort"]["v"], rh=rh, met=c["comfort"]["met"], clo=clo, limit_inputs=False, round_output=False).pmv)
        up = v > target; hi = np.where(up, t, hi); lo = np.where(up, lo, t)
    return (lo + hi) / 2

def zones(d):
    g = lambda k: np.nan_to_num(np.array(d[k], dtype=float)); t, rh, ws, ghi, p = g("dbt"), g("rh"), g("ws"), g("ghi"), g("p")
    td = np.minimum(g("dpt"), t); pv = SAT(td); w = 0.621945 * pv / (p - pv); wb = WB(t, w, p)
    k = c["comfort"]; wl, wh, sl, sh = (limit(w, k[clo], s * k["pmv"]) for clo, s in (("cloW", -1), ("cloW", 1), ("cloS", -1), ("cloS", 1)))
    lo, hi = np.minimum(wl, sl), np.maximum(wh, sh); inside = ((t >= wl) & (t <= wh)) | ((t >= sl) & (t <= sh)); dry = w <= k["wMax"]
    idx = pd.date_range("2023-01-01 00:30", periods=N, freq="h", tz=dt.timezone(dt.timedelta(hours=d["tz"]))); sp = pvlib.solarposition.get_solarposition(idx, d["lat"], d["lon"], method="nrel_numpy")
    alb = g("alb"); alb = np.where((alb > 0) & (alb < 1), alb, 0.2); z = sp["apparent_zenith"].to_numpy(); dni = np.where(z < 90, g("dni"), 0)
    south = np.nan_to_num(np.asarray(pvlib.irradiance.get_total_irradiance(90, 180 if d["lat"] >= 0 else 0, z, sp["azimuth"].to_numpy(), dni, ghi, g("dhi"), dni_extra=pvlib.irradiance.get_extra_radiation(idx).to_numpy(),
                          airmass=pvlib.atmosphere.get_relative_airmass(z), albedo=alb, model="perez")["poa_global"], dtype=float))
    last = lambda n: sum(np.roll(south, j) for j in range(int(n))) / n
    day = t.reshape(365, 24); mean, low = np.repeat(day.mean(1), 24), np.repeat(day.min(1), 24)
    warm = min(t[idx.month == m].mean() for m in range(1, 13)) >= c["airMove"]["tWarm"]; humid = c["airMove"]["wMaxWarm" if warm else "wMax"]; hot, cold = t > hi, t < lo
    Z = dict(comfort=inside & dry & (w >= k["wMin"]), dehumid=inside & ~dry, humid=inside & (w < c["humid"]["wMin"]), internal=cold & (t >= c["internal"]["balance"]),
             solarLow=cold & (t >= lo - c["solarLow"]["dT"]) & (last(c["solarLow"]["hours"]) >= c["solarLow"]["irrMin"]), solarHigh=cold & (t >= lo - c["solarHigh"]["dT"]) & (last(c["solarHigh"]["hours"]) >= c["solarHigh"]["irrMin"]),
             fan=hot & (w <= humid) & (t <= hi + c["fan"]["dT"]) & (rh <= c["fan"]["rhMax"]), natVent=hot & (w <= humid) & (t <= hi + c["natVent"]["dT"]) & (rh <= c["natVent"]["rhMax"]),
             mass=hot & dry & (t <= hi + c["mass"]["dT"]) & (mean <= hi), massNight=hot & dry & (t <= hi + c["massNight"]["dT"]) & (low <= hi - c["massNight"]["nightBelow"]),
             evap=hot & dry & (wb <= c["evap"]["wbMax"]) & (t <= c["evap"]["tMax"]), evap2=hot & dry & (wb <= c["evap2"]["wbMax"]) & (t <= c["evap2"]["tMax"]),
             shade=(t >= c["shade"]["tMin"]) & (ghi >= c["shade"]["ghiMin"]), windProt=(ws >= c["windProt"]["vMin"]) & (t <= c["windProt"]["tMax"]))
    none = ~np.any([Z[k] for k in Z if k not in ("shade", "windProt")], axis=0); Z["heat"] = none & (t <= (lo + hi) / 2); Z["cool"] = none & (t > (lo + hi) / 2)
    return Z

worst = {k: (0, 0, "") for k, _ in KEYS}; total = 0
for f, d in R["files"].items():
    Z = zones(d)
    for k, _ in KEYS:
        mine = np.frombuffer(d["zones"][k].encode(), dtype=np.uint8) == 49; n = int((mine != Z[k]).sum()); total += n
        if n >= worst[k][0]: worst[k] = (n, int(mine.sum()), f.split("_")[2 if f.count("_") > 2 else 1].split(".")[0])
CC = dict(comfort=968, dehumid=1504, humid=0, internal=2223, solarLow=866, solarHigh=747, fan=107, natVent=174, mass=299, massNight=252, evap=189, evap2=198, shade=1228, windProt=94, heat=2346, cool=979)
H = R["files"][ATL]["hours"]
md = ["# Strategy zones of Macro Clima", "", "Generated by `zones_verify.py`.", "", "## The code against an independent calculation", "",
      f"{len(R['files'])} weather files, every hour, same criteria. Of {len(R['files']) * N * len(KEYS):,} answers (hour in the zone or not), {total} differ. Largest number of differing hours in one file:", "", "| Zone | Hours that differ | Hours in the zone there | File |", "|---|---|---|---|"]
md += [f"| {l} | {worst[k][0]} | {worst[k][1]:,} | {worst[k][2] if worst[k][0] else '–'} |" for k, l in KEYS]
md += ["", "## The method against Climate Consultant", "", "Atlanta, TMY3. Climate Consultant: hours printed in Watson (2020), figure 3. Differences come from the criteria, not from the code.", "",
       "| Zone | Macro Clima, h | Climate Consultant, h | Difference, h |", "|---|---|---|---|"]
md += [f"| {l} | {H[k]:,} | {CC[k]:,} | {'+' if H[k] > CC[k] else '−' if H[k] < CC[k] else ''}{abs(H[k] - CC[k]):,} |" for k, l in KEYS]
open(os.path.join(HERE, "zones.md"), "w").write("\n".join(md) + "\n"); print("\n".join(md)); sys.exit(1 if max(v[0] for v in worst.values()) > 10 else 0)
