#!/usr/bin/env python3
"""Search benchmark, step 3: compares the designs the search simulated with all designs (WORK/search/*.result.json) and writes results.md.

For each case and each of the seven priority settings of the app (register search priorities: equal weights, one metric first, two first):
the best design of all by the app's own ranking (Score.rank, rewritten here from its definition), whether the search simulated it, and if
not, how far the best design it did find lies below, in the ranking score and in the three results. Also the front of daylight,
overheating and energy, and the design with the least whole-life carbon among those meeting every target."""
import glob, json, os, pathlib, sys
import numpy as np
HERE = pathlib.Path(__file__).resolve().parent
OUT = pathlib.Path(os.environ.get("WORK", HERE.parent / "_work")) / "search"
MIN_UE, COLS = 1e-9, ("S", "C", "E", "H", "din", "K")


def rank(X, rk, limit, w):
    S, C, E, H, din, _ = X.T
    up, tg, dT = rk["upper"], rk["target"], rk["dlT"]
    hx = np.zeros(len(S)) if rk["maxOut"] is None else np.nan_to_num(np.maximum(0, (H - rk["maxOut"]) / rk["maxOut"]))
    dinok = np.ones(len(S), bool) if rk["dinLim"] is None else (np.isnan(din) | (din <= rk["dinLim"]))
    allok = dinok & (S >= dT - 1e-9) & (E <= up) & (True if rk["noC"] else (C <= limit) & (hx <= 0))
    d = np.stack([np.clip(S, 0, 1), 1 / (1 + np.maximum(0, C) / limit), np.where(E <= tg, 1, 1 / (1 + (E - tg) / max(1e-9, up - tg)))])
    D = np.prod(d ** np.array(w)[:, None], axis=0)
    short = np.stack([np.maximum(0, (dT - S) / dT), np.zeros(len(S)) if rk["noC"] else np.maximum(np.maximum(0, (C - limit) / limit), hx), np.maximum(0, (E - up) / up)])
    ws = (short * (np.array(w) / max(w))[:, None]).max(axis=0)
    return np.where(allok, 2 + D, dinok * 1.0 + 1 / (1 + ws)), allok


def front(X):  # non-dominated: daylight up, overheating down, energy down
    S, C, E = X[:, 0], X[:, 1], X[:, 2]; keep = np.zeros(len(X), bool)
    for i in range(len(X)):
        a = (S >= S[i]) & (C <= C[i]) & (E <= E[i]); a &= (S > S[i]) | (C < C[i]) | (E < E[i]); keep[i] = not a.any()
    return keep


rows, tot, summ = [], [0, 0], []
for f in sorted(glob.glob(str(OUT / "*.result.json"))):
    r = json.load(open(f)); keys = [a[0] for a in r["all"]]; X = np.array([[np.nan if v is None else v for v in a[1:]] for a in r["all"]], float)
    ix = {k: i for i, k in enumerate(keys)}; got = np.zeros(len(keys), bool); extra = 0
    for k in r["found"]:
        if k in ix: got[ix[k]] = True
        else: extra += 1
    rk, lim = r["rk"], r["limit"]; hit, worst = 0, None
    for w in rk["pri"]:
        q, ok = rank(X, rk, lim, w); b = int(np.argmax(q)); g = np.where(got)[0]; s = g[int(np.argmax(q[g]))]; same = q[s] >= q[b] - 1e-9; hit += same
        if not same:
            dl = dict(q=q[b] - q[s], S=100 * (X[s, 0] - X[b, 0]), C=X[s, 1] - X[b, 1], E=X[s, 2] - X[b, 2], place=int((q > q[s]).sum()) + 1, w=w)
            if worst is None or dl["q"] > worst["q"]: worst = dl
    n = len(rk["pri"]); tot[0] += hit; tot[1] += n
    F = front(X); near = X[:, 1] <= 2 * lim; Ff = F & near
    allok = rank(X, rk, lim, rk["pri"][0])[1]; K = X[:, 5]
    if allok.any():
        kb = np.where(allok, K, np.inf).argmin(); gk = np.where(allok & got, K, np.inf).min(); carb = "found" if gk <= K[kb] + 1e-6 else f"+{gk - K[kb]:.1f} kg CO₂e/m²"
    else: carb = "none meets all"
    rec = dict(id=r["id"], all=len(keys), found=int(got.sum()), extra=extra, meets=int(allok.sum()), hit=hit, n=n, worst=worst, front=int(F.sum()), front_got=int((F & got).sum()), near=int(Ff.sum()), near_got=int((Ff & got).sum()), carbon=carb, tS=r["tSearch"], tA=r["tAll"], complete=r["complete"])
    summ.append(rec); print(json.dumps(rec, default=float, ensure_ascii=False))
md = ["# Search against every design", "", "| Case | Designs, all | Simulated by the search | Meeting every target | Best design found, of 7 priorities | Largest miss | Trade-off front, found | Least-carbon design | Time, search and all (one core) |", "|---|--:|--:|--:|--:|---|--:|---|---|"]
for r in summ:
    w = r["worst"]; miss = "none" if not w else f"rank {w['place']} of all; daylight {w['S']:+.1f} points, overheating {w['C']:+.0f} K·h/a, energy {w['E']:+.2f} kWh/m²a"
    md.append(f"| {r['id'].replace('_', ' ')} | {r['all']:,} | {r['found']:,} ({100 * r['found'] / r['all']:.0f} %) | {r['meets']:,} | {r['hit']} | {miss} | {r['front_got']} of {r['front']} | {r['carbon']} | {r['tS'] / 60:.1f} min, {r['tA'] / 60:.0f} min |")
md += ["", f"Over all cases the search simulated the best design in {tot[0]} of {tot[1]} combinations of case and priority."]
(HERE / "results.md").write_text("\n".join(md) + "\n"); json.dump(summ, open(HERE / "summary.json", "w"), indent=1, default=float, ensure_ascii=False); print(md[-1])
