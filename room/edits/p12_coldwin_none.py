# 0.14.0: (1) switch values: "none" was read as a number (the "n" prefix of numeric values); (2) cold window note:
# inner surface of the glazing at the winter design temperature against the Passivhaus comfort criterion (4.2 K); noted, not scored
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent / "src"
def rep(f, old, new, n=1):
    p = R / f; s = p.read_text(); assert s.count(old) == n, (f, old[:60], s.count(old)); p.write_text(s.replace(old, new))
# (1)
rep("page.html", 'v = b.dataset.v.startsWith("n") ? +b.dataset.v.slice(1) : b.dataset.v;', 'v = /^n-?[0-9.]+$/.test(b.dataset.v) ? +b.dataset.v.slice(1) : b.dataset.v;')
# (2) register
rep("register.js", '    "comfort.maxOut": {', '''    "comfort.coldWin": { v: { rsi: 0.13, dT: 4.2, pct: 0.4 }, unit: "m²K/W, K, % of hours", status: "assumption", src: "Passivhaus comfort criterion for windows (Feist, 1998; Passive House Institute, 2016), after the limits on radiant asymmetry and draught of EN ISO 7730; Rsi 0.13 m²K/W from EN ISO 6946", text: "Cold window: at the winter design temperature (the coldest 0.4% of hours of the weather file) the inner surface of the window should be at most 4.2 K below the room's heating setpoint, or occupants near it may feel the cold surface and a downdraught. Surface drop = U × Rsi × (setpoint − outdoor). Noted on the result, not counted in the score" },
    "comfort.maxOut": {''')
# helper, after noCoolTxt
rep("page.html", '  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);', '''  // 0.14.0: cold window (register comfort.coldWin): inner surface drop at the winter design temperature; noted, not scored
  let cwCache = null;
  function coldWin(u) {
    const w = st.ctxWx || st.wx; if (!w || !w.t) return null; const P = Register.val("comfort.coldWin");
    if (!cwCache || cwCache.w !== w) { const t = Array.from(w.t).sort((x, y) => x - y); cwCache = { w, te: t[Math.floor(P.pct / 100 * t.length)] }; }
    const ti = (S.USE[st.use] && S.USE[st.use].tHeat) || 20, te = cwCache.te, drop = u * P.rsi * (ti - te);
    return { u, ti, te, drop, ok: drop <= P.dT + 1e-9, lim: P.dT };
  }
  function coldWinTxt(dz) {
    const x = coldWin(dz.uglass); if (!x || x.ok) return "";
    const alt = S.PARAMS.uglass.filter((u) => u < dz.uglass).map(coldWin).find((y) => y && y.ok);
    return `<p class="missnote"><b>Cold window in winter.</b> At ${fmt(Math.round(x.te * 10) / 10)} °C outside (the coldest ${fmt(Register.val("comfort.coldWin").pct)}% of hours) the inner surface of this glazing (U ${fmt(x.u)} W/m²K) is about ${fmt(Math.round(x.drop * 10) / 10)} K below the room at ${fmt(x.ti)} °C. Beyond ${fmt(x.lim)} K people near the window may feel the cold surface and a downdraught.${alt ? ` Glazing with U ${fmt(alt.u)} W/m²K would keep it to ${fmt(Math.round(alt.drop * 10) / 10)} K.` : ""} A heater under the window also helps. Noted only, not counted in the score.</p>`;
  }
''' + '  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);')
# facade tab: after the delivered-energy line
old = '${show.short ? ` <span class="bad">Above the comfort limit of ${fmt(limitNow())} K·h/a.</span>` : ""}</p>`;'
rep("page.html", old, old + ' h += coldWinTxt(show.dz);')
# glazing switch: tag the glazing that is cold in winter
rep("page.html", '${SHORT4[p](v)}${flipTag(p, v)}${swTag(sc, a, p, v, on, isRec)}</button>', '${SHORT4[p](v)}${flipTag(p, v)}${p === "uglass" && coldWin(v) && !coldWin(v).ok ? `<span class="flip">cold in winter</span>` : ""}${swTag(sc, a, p, v, on, isRec)}</button>')
# overview card
rep("page.html", '${v[0] === "c" && r.r.cool.cPeak != null ? `<span class="dinl">peak ${fmt(r.r.cool.cPeak)} W/m²</span>` : ""}${din}</span>', '${v[0] === "c" && r.r.cool.cPeak != null ? `<span class="dinl">peak ${fmt(r.r.cool.cPeak)} W/m²</span>` : ""}${din}${coldWin(r.dz.uglass) && !coldWin(r.dz.uglass).ok ? `<span class="dinl bad">cold window in winter</span>` : ""}</span>')
rep("page.html", '    ["0.13.2", "28 Nov 2026",', '    ["0.14.0", "28 Nov 2026", "Cold window: at the winter design temperature of the weather file the inner surface of the glazing is checked against the Passivhaus comfort criterion (at most 4.2 K below the room); a glazing that fails is noted on the room card, the glazing switch and the facade tab, without changing the score. Fixed shading None can be chosen again in both switch modes."],\n    ["0.13.2", "28 Nov 2026",')
print("ok")
