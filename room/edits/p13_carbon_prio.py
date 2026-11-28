# 0.15.0: (1) priority "Lowest overall carbon"; (2) the design buttons are always all shown, a duplicate says "same as";
# (3) cooling energy (and its moisture removal) counted only in rooms that need cooling: total, ranking, carbon, CSV
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent / "src"
def rep(f, old, new, n=1):
    p = R / f; s = p.read_text(); assert s.count(old) == n, (f, old[:70], s.count(old)); p.write_text(s.replace(old, new))
P = "page.html"
# ---- (3) worker: the search energy leaves out cooling when the free-running room meets the criterion
rep("core.js", "    return { H, din, A1: dl.A1, S: dl.S, C: comfortOf(row.heat, o.key + fk), E: (o.mode === \"heat\" ? row.heat.qh / o.copH + (row.heat.fanE || 0) : row.cool.qh / o.copH + S.coolParts(row.cool).e + (row.cool.fanE || 0)) + (row.heat.lightE || 0) };",
 """    // 0.15.0: cooling energy only where the room needs cooling (same rule as the page: DIN 4108-2, or the share above the band)
    const needC = !rk || rk.coolOut == null ? true : rk.dinLim != null ? !(din != null && din <= rk.dinLim)
      : rk.model === "din" ? !(row.heat["dinh_" + rk.region] != null && 100 * row.heat["dinh_" + rk.region] / rk.nOcc <= rk.coolOut) : !(H == null || H <= rk.coolOut);
    return { H, din, A1: dl.A1, S: dl.S, C: comfortOf(row.heat, o.key + fk), E: (o.mode === "heat" ? row.heat.qh / o.copH + (row.heat.fanE || 0) : row.cool.qh / o.copH + (needC ? S.coolParts(row.cool).e : 0) + (row.cool.fanE || 0)) + (row.heat.lightE || 0) };""")
rep(P, "nOcc: nOccNow(), model: st.model, dims: st.dims,", "nOcc: nOccNow(), coolOut: st.maxOut, model: st.model, dims: st.dims,")
# page: energy with the need for cooling
rep(P, "  const energyOf = (r) => (st.mode === \"heat\" ? r.heat.qh / st.copH + (r.heat.fanE || 0) : r.cool.qh / st.copH + S.coolParts(r.cool).e + (r.cool.fanE || 0)) + (r.heat.lightE || 0);",
 "  const energyOf = (r, need) => (st.mode === \"heat\" ? r.heat.qh / st.copH + (r.heat.fanE || 0) : r.cool.qh / st.copH + (need === false ? 0 : S.coolParts(r.cool).e) + (r.cool.fanE || 0)) + (r.heat.lightE || 0);\n  const needCool = (sc, a, dz, r) => coolCls({ sc, a, dz, r }) > 0; // 0.15.0: cooling energy only where cooling is needed")
rep(P, "if (dlScore(sc, x.dz, a).A1) Es.push(energyOf(x.r)); });", "if (dlScore(sc, x.dz, a).A1) Es.push(energyOf(x.r, needCool(sc, a, x.dz, x.r))); });")
rep(P, "return { A1: d.A1, S: d.S, C: comfortOf(x.r, x.dz), E: energyOf(x.r) }; });", "return { A1: d.A1, S: d.S, C: comfortOf(x.r, x.dz), E: energyOf(x.r, needCool(sc, a, x.dz, x.r)) }; });")
rep(P, "m = { A1: dq.A1, S: dq.S, C: comfortOf(r, dz), E: energyOf(r), H:", "m = { A1: dq.A1, S: dq.S, C: comfortOf(r, dz), E: energyOf(r, needCool(sc, a, dz, r)), H:")
rep(P, "C: FS.comfortOf(r.heat, compKey(row.dz)), E: energyOf(r), H:", "C: FS.comfortOf(r.heat, compKey(row.dz)), E: energyOf(r, needCool(sc, a, row.dz, r)), H:")
rep(P, "  function eSplit(r) { const c = r.r.cool, h = r.r.heat; return st.mode === \"heat\" ? { heating: r1(h.qh / st.copH), ceiling_fans: r1(h.fanE || 0) } : { heating: r1(c.qh / st.copH), cooling_sensible: r1(S.coolParts(c).es), cooling_moisture_removal: r1(S.coolParts(c).el),",
 "  function eSplit(r) { const c = r.r.cool, h = r.r.heat, nc = coolCls(r) > 0; return st.mode === \"heat\" ? { heating: r1(h.qh / st.copH), ceiling_fans: r1(h.fanE || 0) } : { heating: r1(c.qh / st.copH), cooling_sensible: nc ? r1(S.coolParts(c).es) : 0, cooling_moisture_removal: nc ? r1(S.coolParts(c).el) : 0,")
# caches follow the allowed share and the priority
rep(P, "st.w, st.brush, Object.keys(st.excl).map((k) => [k, [...st.excl[k]]]), st.use]);", "st.w, st.prio || null, st.maxOut, st.brush, Object.keys(st.excl).map((k) => [k, [...st.excl[k]]]), st.use]);")
# ---- (1) carbon priority: among the designs that meet every target, the least whole-life carbon
rep(P, "    const row = { sc, a, dz, r, dl, m, d: s.d, D: s.D, q: s.q, t: s.t, ws: s.ws, sf: s.s, short: s.short };",
 "    const row = { sc, a, dz, r, dl, m, d: s.d, D: s.D, q: s.q, t: s.t, ws: s.ws, sf: s.s, short: s.short };\n    if (st.prio === \"carbon\" && s.t && s.t.all) row.q = 2 + 0.999 * Math.max(0, 1 - carbonOf(row).tot / KMAXC); // 0.15.0: least carbon first, within the designs that meet every target")
rep(P, '    ["comfort", "Comfort first", [1, 4, 1], "Overheating counts four times as much"], ["energy", "Energy first", [1, 1, 4], "Energy counts four times as much"]];',
 '''    ["comfort", "Comfort first", [1, 4, 1], "Overheating counts four times as much"], ["energy", "Energy first", [1, 1, 4], "Energy counts four times as much"],
    ["carbon", "Lowest overall carbon", [1, 1, 1], "Among the designs that meet every target, the one with the least whole-life carbon (embodied and operational)"]];
  const KMAXC = 5000; // kg CO₂e/m²: scale of the carbon rank, above any design
  const curPreset = () => st.prio === "carbon" ? PRESETS.find((q) => q[0] === "carbon") : PRESETS.find((q) => q[0] !== "carbon" && sameW(st.w, normW(q[2])));
  const setPreset = (k) => { const x = PRESETS.find((q) => q[0] === k); st.w = normW(x[2]); st.prio = k === "carbon" ? "carbon" : null; st.wManual = true; st.wAuto = false; };''')
rep(P, '  const prioName = () => { const x = PRESETS.find((q) => sameW(st.w, normW(q[2]))); return x ? x[1] : "your own priorities"; };', '  const prioName = () => { const x = curPreset(); return x ? x[1] : "your own priorities"; };')
rep(P, "    const cur = PRESETS.find((x) => sameW(st.w, normW(x[2])));\n    $(\"ptseg\")", "    const cur = curPreset();\n    $(\"ptseg\")")
rep(P, 'document.querySelectorAll("#ptseg button").forEach((b) => b.onclick = () => { const x = PRESETS.find((q) => q[0] === b.dataset.k); st.w = normW(x[2]); st.wManual = true; st.wAuto = false; if (st.swMode !== "opt") st.wi = null; renderAll(); });',
 'document.querySelectorAll("#ptseg button").forEach((b) => b.onclick = () => { setPreset(b.dataset.k); if (st.swMode !== "opt") st.wi = null; renderAll(); });')
rep(P, "    const cur = PRESETS.find((p) => sameW(st.w, normW(p[2])));\n    let h = `<div class=\"v4h\"><h2>What matters most to you?</h2>", "    const cur = curPreset();\n    let h = `<div class=\"v4h\"><h2>What matters most to you?</h2>")
rep(P, "    if (B && !sameW(st.w, EQW)) {\n      const Bb = balancedOf(sc)", "    if (B && (st.prio || !sameW(st.w, EQW))) {\n      const Bb = balancedOf(sc)")
rep(P, 'b.onclick = () => { const p = PRESETS.find((x) => x[0] === b.dataset.k); st.w = normW(p[2]); st.wManual = true; st.wAuto = false; st.wi = null; renderAll(); }); }',
 'b.onclick = () => { setPreset(b.dataset.k); st.wi = null; renderAll(); }); }')
rep(P, "    if (sameW(st.w, EQW)) return buildResult(sc);\n    const w0 = st.w, c0 = st.cache; st.balCache = st.balCache || {}; st.w = EQW.slice(); st.cache = st.balCache;\n    try { return buildResult(sc); } finally { st.w = w0; st.cache = c0; }",
 "    if (!st.prio && sameW(st.w, EQW)) return buildResult(sc);\n    const w0 = st.w, c0 = st.cache, p0 = st.prio; st.balCache = st.balCache || {}; st.w = EQW.slice(); st.prio = null; st.cache = st.balCache;\n    try { return buildResult(sc); } finally { st.w = w0; st.cache = c0; st.prio = p0; }")
rep(P, "    const w0 = st.w, c0 = st.cache, out = {};\n    PRESETS.forEach(([k, , w]) => { st.w = normW(w); st.cache = (st.prCache = st.prCache || {})[k] = (st.prCache[k] || {}); out[k] = buildResult(sc); });\n    st.w = w0; st.cache = c0;",
 "    const w0 = st.w, c0 = st.cache, p0 = st.prio, out = {};\n    PRESETS.forEach(([k, , w]) => { st.w = normW(w); st.prio = k === \"carbon\" ? \"carbon\" : null; st.cache = (st.prCache = st.prCache || {})[k] = (st.prCache[k] || {}); out[k] = buildResult(sc); });\n    st.w = w0; st.cache = c0; st.prio = p0;")
# the triangle and "equal weights" leave the carbon priority
rep(P, "st.w = cellCentre(triCell(l.map((v) => v / s0))); reRank(); };", "st.w = cellCentre(triCell(l.map((v) => v / s0))); st.prio = null; reRank(); };")
rep(P, '$("weq").onclick = () => { st.w = [1 / 3, 1 / 3, 1 / 3]; reRank(); };', '$("weq").onclick = () => { st.w = [1 / 3, 1 / 3, 1 / 3]; st.prio = null; reRank(); };')
rep(P, "        priority_weights_daylight_comfort_energy: st.w.map((x) => Math.round(x * 100) / 100),", "        priority: prioName(), priority_weights_daylight_comfort_energy: st.w.map((x) => Math.round(x * 100) / 100),")
rep(P, "        `Priorities: weights daylight ${Math.round(st.w[0] * 100)}%,", "        `${st.prio === \"carbon\" ? \"Priority: lowest overall carbon, among the designs that meet every target the one with the least whole-life carbon; designs that miss a target are ranked by closeness. \" : \"\"}Priorities: weights daylight ${Math.round(st.w[0] * 100)}%,")
# ---- (2) design buttons: all shown; a design found twice says which button it equals
rep(P, "    const add = (id, lab, r, note, row) => { if (!r) return; const k = FS.keyOf(r.dz); if (seen.has(k)) return; seen.add(k); out.push([id, lab, r, note, row]); };",
 "    const lab0 = new Map([[FS.keyOf(rec.dz), \"Recommended\"]]);\n    const add = (id, lab, r, note, row) => { if (!r) return; const k = FS.keyOf(r.dz); if (row && seen.has(k)) return; seen.add(k); out.push([id, lab, r, note, row, row ? null : lab0.get(k) || null]); if (!lab0.has(k)) lab0.set(k, lab); }; // 0.15.0: the named designs always shown")
rep(P, '<b>${lab}</b><small>${pkgEffect(rec, r)}</small></button>`; };', '<b>${lab}</b><small>${same ? "same as " + same : pkgEffect(rec, r)}</small></button>`; };')
rep(P, "    const btn = ([id, lab, r, note]) => { const on = FS.keyOf(r.dz) === kNow;", "    const btn = ([id, lab, r, note, , same]) => { const on = FS.keyOf(r.dz) === kNow;")
rep(P, '    ["0.14.0", "28 Nov 2026",', '    ["0.15.0", "28 Nov 2026", "Priority Lowest overall carbon: among the designs that meet every target, the least whole-life carbon. The design buttons above the switches are always all shown; a design that is the same as another says so. Cooling energy and moisture removal are counted only in rooms that need cooling, in the energy figure, the ranking, carbon and the CSV."],\n    ["0.14.0", "28 Nov 2026",')
rep(P, '    if (r === rec) return "best balance of daylight, comfort and energy";', '    if (r === rec) return st.prio === "carbon" ? "least whole-life carbon with one glass, insulation and mass for the building" : "best balance of daylight, comfort and energy";')
print("ok")
