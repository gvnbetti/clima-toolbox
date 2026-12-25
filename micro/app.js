/* Clima Micro: the page. Reads the engine (in index.html, also run in workers), analysis.js, guide.js and Macro's chart kit. */
(function () {
  "use strict";
  const MC = window.MC, MA = window.MA, G = window.MCGUIDE, K = window.K, WXDATA = JSON.parse(document.getElementById("wxdata").textContent);
  const $ = (id) => document.getElementById(id);
  const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const sgn = (x, d) => ((v) => (+v === 0 ? "±" : x > 0 ? "+" : "−") + v)(Math.abs(x).toFixed(d == null ? 0 : d));
  const pct = (x) => Math.round(100 * x) + "%";
  const N0 = (x) => Math.round(x).toLocaleString("en-GB");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const qm = (id, label) => `<button type="button" class="q" data-gl="${id}" aria-label="About ${esc(label || G.SEC[id].t)}">?</button>`;
  const SH = () => MC.SHADING, GR = () => MC.GROUND, WI = () => MC.WIND, EN = () => MC.ENCL;
  const LIST = { s: SH, g: GR, w: WI, e: EN };
  const G_ASPH = MA.gIdx("asph"), G_GRASS = MA.gIdx("grass");
  const LOCK = { s: [0], g: [G_ASPH], w: [0], e: [0] };

  // ------------------------------------------------------------ weather (same decoding and EPW reader as the building app)
  function dec(b64, scale, off) {
    const s = atob(b64), n = s.length >> 1, v = new Float64Array(n);
    for (let i = 0; i < n; i++) { let x = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); if (x > 32767) x -= 65536; v[i] = x / scale - off; }
    return v;
  }
  const fromRecord = (r) => ({ name: r.name, file: r.file, cc: r.cc, koppen: r.koppen, source: r.source, lat: r.lat, lon: r.lon, tz: r.tz, elev: r.elev,
    t: dec(r.t, 10, 0), td: dec(r.td, 10, 0), ir: dec(r.ir, 1, 0), dni: dec(r.dni, 1, 0), dhi: dec(r.dhi, 1, 0), ws: dec(r.ws, 10, 0) });
  function parseEPW(text, fname) {
    const L = text.split(/\r?\n/), h = L[0].split(",");
    if (h[0] !== "LOCATION") throw new Error("This file does not start with an EPW LOCATION line.");
    let rows = L.slice(8).filter((l) => l.trim()).map((l) => l.split(","));
    if (rows.length === 8784) rows = rows.filter((r) => !(+r[1] === 2 && +r[2] === 29));
    if (rows.length < 8760) throw new Error("The file has " + rows.length + " hourly rows; a full year of 8,760 is needed.");
    rows = rows.slice(0, 8760);
    const col = (j, miss, fb) => Float64Array.from(rows.map((r) => { const x = +r[j]; return !isFinite(x) || x >= miss ? fb : x; }));
    const t = col(6, 99.9, 15);
    const td = Float64Array.from(rows.map((r, i) => { const x = +r[7]; return !isFinite(x) || x >= 99.9 ? t[i] - 5 : x; }));
    return { name: h[1] || fname, file: fname, comments: L.slice(1, 8), cc: h[3] || "", koppen: "", source: "Uploaded: " + fname, lat: +h[6], lon: +h[7], tz: +h[8], elev: +h[9] || 0,
      t, td, rh: col(8, 999, NaN), ir: col(12, 9999, 0), dni: col(14, 9999, 0), dhi: col(15, 9999, 0), ws: col(21, 999, 0), osc: col(23, 99, NaN), tsc: col(22, 99, NaN) }; // cloud cover, for hours without sky infrared
  }
  function useText(text, fname, out) {
    try { const w = parseEPW(text, fname); st.wxList.push(w); fillWx(); selectWx(st.wxList.length - 1); out.textContent = ""; }
    catch (e) { out.textContent = e.message; }
  }
  function loadFile(f) {
    const out = $("fileerr");
    if (/\.zip$/i.test(f.name)) {
      if (!window.JSZip) { out.textContent = "The zip reader did not load. Unzip the file and drop the .epw instead."; return; }
      out.textContent = "Reading " + f.name;
      window.JSZip.loadAsync(f).then((z) => {
        const ep = Object.keys(z.files).find((n) => /\.epw$/i.test(n));
        if (!ep) throw new Error("No .epw file inside " + f.name + ".");
        return z.files[ep].async("string").then((t) => useText(t, ep, out));
      }).catch((e) => { out.textContent = e.message; });
      return;
    }
    const rd = new FileReader(); rd.onload = () => useText(rd.result, f.name, out); rd.readAsText(f);
  }

  // ------------------------------------------------------------ state
  const st = {
    wxList: WXDATA.map(fromRecord), wxIdx: 0, ctx: { urban: true, svf: 1, fveg: 1, canopy: 0 }, preset: "open", level: 0, leafFrom: 3, leafTo: 9,
    sel: { s: [0, 1, 2, 3, 4, 5], g: [0, 1, 2, 3, 4, 5, 6], w: [0, 1, 2, 3], e: [0] }, encK: ["open"], encHW: [1], T1: 1, T2: 5,
    P: null, R: null, A: null, tab: "measures", from: "plaza", running: false, det: null, detPinned: false, cur: null, curPinned: false, detMonth: 6, cvar: "utci", sort: { k: "rank", d: 1 }, filt: {}, showAll: false, cmpPlaza: false };
  const APPV = "v7";
  const nweu = (w) => w.lat >= 45 && w.lat <= 62 && w.lon >= -11 && w.lon <= 20;
  function setUse(k) {
    const U = MA.USES[k];
    if (k === "custom" && st.P) { st.P.use = "custom"; return; }
    st.P = { use: k, h0: U.h0, h1: U.h1, weekdays: U.weekdays, seated: U.seated, months: Array.from({ length: 12 }, (_, m) => U.months === "noaug" ? m !== 7 : true), baseline: "plaza" };
  }

  // ------------------------------------------------------------ tooltips: data-tip (text), data-gl (guide section), data-hx + data-k (computed)
  const HX = {};
  let hxN = 0;
  const hx = (fn) => { const id = "h" + (++hxN); HX[id] = fn; return id; };
  const tip = $("tip");
  function tipAt(html, x, y) {
    tip.innerHTML = html; tip.style.display = "block";
    const r = tip.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    let left = x + 14, top = y + 16;
    if (left + r.width > vw - 8) left = Math.max(8, x - r.width - 14);
    if (top + r.height > vh - 8) top = Math.max(8, y - r.height - 12);
    tip.style.left = left + "px"; tip.style.top = top + "px";
  }
  const tipHide = () => { tip.style.display = "none"; };
  function tipFor(el) {
    if (el.dataset.tip) return esc(el.dataset.tip);
    if (el.dataset.gl && G.SEC[el.dataset.gl]) return `<b>${esc(G.SEC[el.dataset.gl].t)}</b><br>${esc(G.SEC[el.dataset.gl].h)}`;
    if (el.dataset.hx && HX[el.dataset.hx]) return HX[el.dataset.hx](el.dataset.k);
    return null;
  }
  document.addEventListener("pointermove", (e) => {
    if (e.target.closest && e.target.closest("svg[data-hov]")) return; // the plates of the year handle themselves
    const el = e.target.closest ? e.target.closest("[data-tip],[data-gl],[data-hx]") : null;
    if (!el) { tipHide(); return; }
    const h = tipFor(el); if (h) tipAt(h, e.clientX, e.clientY); else tipHide();
  });
  document.addEventListener("pointerleave", tipHide);
  document.addEventListener("scroll", tipHide, true);
  document.addEventListener("click", (e) => { const q = e.target.closest && e.target.closest("[data-gl]"); if (q) { e.preventDefault(); openGuide(q.dataset.gl); } });

  // ------------------------------------------------------------ guide
  const GORDER = G.PARTS.flatMap((p) => p.s);
  const gstate = { id: null, q: "" };
  const tbl = (head, rows, tips) => `<div class="tscroll"><table class="t"><thead><tr>${head.map((x, i) => `<th${tips && tips[i] ? ` data-tip="${esc(tips[i])}"` : ""}>${x}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const EXTRA = {
    shading: () => tbl(["Option", "Sky covered", "Sun let through", "Underside", "Present"], MC.SHADING.map((s) => [s.name, s.c ? Math.round(100 * s.c) + "%" : "0",
      !s.c ? "100%" : s.tbOff ? `${Math.round(100 * s.tb)}% with leaves, ${Math.round(100 * s.tbOff)}% bare` : Math.round(100 * s.tb) + "%",
      !s.c ? "–" : s.built ? "white membrane, about 4 K above air at sunny midday" : "leaf energy balance, within about 2 K of air",
      s.id === "none" ? "–" : s.seasonal === "leaf" ? "all year; leaves in the leaf-on months" : s.seasonal === "deploy" ? "only in the leaf-on months" : s.virtual ? "hour by hour, when it helps" : "all year"])) +
      `<p class="small">Sun let through: measured values for trees and a white membrane (see Where the values come from). Sky covered follows from typical sizes. Leaf-on months default to April to October and can be changed under Options to compare; they shift by six months south of the equator.</p>`,
    materials: () => tbl(["Surface", "Albedo", "Emissivity", "Heat capacity MJ/m³K", "Conductivity W/mK", "Admittance J/m²s½K", "Moisture", "Below"],
      MC.GROUND.map((g) => [g.name, g.alb.toFixed(2), g.eps.toFixed(2), (g.rc / 1e6).toFixed(2), g.k.toFixed(2), N0(Math.sqrt(g.k * g.rc)), g.beta ? g.beta.toFixed(2)  : "0", MC.SOIL[g.sub].name]),
      ["", "Share of sunlight reflected", "How well the surface radiates its heat", "Heat stored per m³ per kelvin", "How fast heat moves through the material", "Square root of conductivity times heat capacity: how strongly the surface resists heating and cooling", "Share of potential evaporation reached", "Soil from 10 cm to 1 m depth"]) +
      tbl(["Surface", "Albedo basis", "Thermal basis"], [
        ["Asphalt, aged", "Oke Table 8.2: 0.05 to 0.20; fresh about 0.05, aged 0.10 to 0.18 (Pomerantz et al.); measured 0.12 to 0.13 (Weihs et al.)", "Oke: asphalt, 1.94 MJ/m³K, 0.75 W/mK"],
        ["Grey paving, aged", "Grey concrete ages from 0.35 to 0.40 to 0.25 to 0.30 (Pomerantz et al.; EPA)", "Oke: dense concrete, 2.11 MJ/m³K, 1.51 W/mK"],
        ["Light paving", "New light concrete 0.35 to 0.40; measured 0.43 to 0.57 (Weihs et al.)", "Oke: dense concrete"],
        ["White or cool paving", "Oke Table 8.2, white surfaces 0.50 to 0.90; white cement concrete above 0.70 (EPA)", "Oke: dense concrete"],
        ["Gravel, loose", "Oke Table 8.2, stone 0.20 to 0.35", "Oke Table 2.1, dry sandy soil, as an analogue for a dry granular bed: 1.28 MJ/m³K, 0.30 W/mK"],
        ["Permeable paving", "As grey paving", "As dense concrete; moisture from measured evaporation (Schaffitel et al. 2021)"],
        ["Grass", "Oke Table 1.1: 0.16 to 0.26; AERMET grassland 0.18 to 0.20", "Oke Table 2.1, midpoint of dry and saturated clay soil"],
        ["Soil below", "", "Oke Table 2.1 midpoints. Sandy: dry 1.28 / 0.30, saturated 2.96 / 2.20, used 2.1 / 1.25. Clay: dry 1.42 / 0.25, saturated 3.10 / 1.58, used 2.26 / 0.9"]]),
    wind: () => tbl(["Option", "Factor on measured wind"], MC.WIND.map((w) => [w.name, w.seasonal ? `${w.fOn} in the months without leaves, 1 otherwise` : String(w.f)])) + `<p class="small">Assumptions; ranges in the text above.</p>`,
    enclosure: () => tbl(["Option", "Sky view factor", "Wind factor", "Sun reaches the centre when"], MC.ENCL.map((e) => [e.name, e.svf.toFixed(3), String(e.wf), e.kind === "open" ? "always" : e.kind === "wall" ? "the sun is not on the wall side, or tan(elevation) > cos(angle between the sun and the wall's normal)" : e.kind === "court" ? `tan(elevation) > ${2 * e.hw} × the larger of |cos azimuth| and |sin azimuth|` : `tan(elevation) > ${2 * e.hw} × |${e.kind === "canyonEW" ? "cos" : "sin"} azimuth|`])) +
      `<p class="small">Sky view factor at the centre: street canyon 1 / √(1 + 4 (H/W)²); courtyard from the view factor of the square opening above the point (four corner rectangles); single wall (1 + cos 45°) / 2. The walls share the rest of the view equally. Checked against ray sampling to three decimals.</p>`,
    verify: () => `<div class="tscroll"><table class="t"><thead><tr><th>Part</th><th>Checked against</th><th>Result</th><th></th></tr></thead><tbody><tr><td>Sun position</td><td>pvlib, NREL solar position algorithm, 6 climates (shared core since 21 November 2026)</td><td>Within 0.02°</td><td>Passed</td></tr><tr><td>Sun on walls</td><td>pvlib, Perez sky model</td><td>Annual totals within 0.2%</td><td>Passed</td></tr><tr><td>Sun on the body</td><td>pythermalcomfort solar gain (SolarCal), 42 cases</td><td>Within 0.06 K: radiation coefficient 6.012 W/m²K (ASHRAE 55, Ladybug, Macro Clima) against 6 in pythermalcomfort</td><td>Passed</td></tr><tr><td>Radiant temperature, open field</td><td>Ladybug outdoor sky heat exchange, 3 climates</td><td>Ladybug 1.6 to 2.0 K warmer at all hours, from a different sky temperature convention</td><td>Explained</td></tr><tr><td>Radiant environment as a whole</td><td>SOLWEIG 2022a (UMEP), 24 designs, 4 climates; it computes geometry, shadows and surfaces itself</td><td>UTCI within 0.99 K on average (root mean square); ranking of designs 0.96. The 14 enclosures in Phoenix were rerun with the new wind values: 1.21 K, 0.94 to 0.99</td><td>Compared</td></tr><tr><td>Ranking of designs</td><td>Ladybug Tools, 70 designs, 4 climates</td><td>Rank correlation 0.96</td><td>Compared</td></tr><tr><td>Ground and wall temperatures</td><td>EnergyPlus 25.2, 3 dry pavings and 4 walls, 6 climates</td><td>Hourly within 0.36 to 0.72 K (root mean square)</td><td>Passed</td></tr><tr><td>Sun at the centre of each space</td><td>EnergyPlus 25.2, 13 enclosures, 6 climates</td><td>At most 33 hours a year differ</td><td>Passed</td></tr><tr><td>Ground conduction</td><td>Exact solution for a daily and an annual heat wave</td><td>Daily swing within 1%, timing within 0.4 h; annual swing within 0.3% after deepening the ground to 4 m</td><td>Fixed and passed</td></tr><tr><td>Time step</td><td>2 against 12 steps per hour, 2 climates, 3 grounds</td><td>UTCI differs by 0.06 K on average, ground surface by 0.3 K</td><td>Passed</td></tr><tr><td>Heat island equation</td><td>Theeuwes et al. (2017), equation 13, worked example and independent recalculation; same hours as Macro and Room Clima</td><td>Identical (shared core)</td><td>Passed</td></tr><tr><td>UTCI</td><td>pythermalcomfort utci</td><td>Identical</td><td>Passed</td></tr><tr><td>Hour counts</td><td>Independent count over 12 scenarios with occupancy filters</td><td>Identical; hours at exactly 26.0 °C now counted as no thermal stress in the monthly bars too</td><td>Fixed and passed</td></tr><tr><td>Best follows the hours</td><td>Hours outside the window set to extreme values; best compared across time windows</td><td>Totals and best unchanged by hours outside the window; best changes with the window</td><td>Passed</td></tr></tbody></table></div><p class="small">Two faults in weather files are now reported as notices: direct sun recorded at night, which the app ignores, and missing sky infrared data.</p>`,
    sources: () => `<ul>${Object.keys(G.SRC).map((k) => `<li>${G.SRC[k]}</li>`).join("")}</ul>`
  };
  const fold = (x) => String(x).toLowerCase();
  function guideHtml() {
    const top = `<div class="ghead"><h2>Guide</h2><button type="button" class="btn" id="gclose">Close</button></div>`, find = `<input type="text" id="gq" placeholder="Search, for example albedo" value="${esc(gstate.q)}" aria-label="Search the guide">`;
    const item = (id) => `<li><button type="button" class="link" data-go="${id}">${esc(G.SEC[id].t)}</button><p>${esc(G.SEC[id].h)}</p></li>`;
    if (gstate.q) { const terms = fold(gstate.q).split(/\s+/).filter(Boolean), hits = GORDER.filter((id) => { const s = G.SEC[id], txt = fold([s.t, s.h, s.w, s.y, s.a].join(" ")); return terms.every((t) => txt.includes(t)); }); return top + `<div class="gbody">${find}<ul class="glist">${hits.map(item).join("") || "<li>Nothing found. Try fewer or other words.</li>"}</ul></div>`; }
    if (gstate.id && G.SEC[gstate.id]) {
      const id = gstate.id, s = G.SEC[id], k = GORDER.indexOf(id), part = G.PARTS.find((p) => p.s.includes(id)), sec = (lab, txt) => (txt ? `<h4>${lab}</h4><p>${esc(txt)}</p>` : ""), nav = (j) => `<button type="button" class="link" data-go="${GORDER[j]}">${esc(G.SEC[GORDER[j]].t)}</button>`;
      return top + `<div class="gbody"><p><button type="button" class="link" data-go="">Contents</button>, ${esc(part.t.toLowerCase())}</p><section><h3>${esc(s.t)}</h3><p>${esc(s.h)}</p>${sec("What it is", s.w)}${sec("Why it matters in practice", s.y)}${sec("In this tool", s.a)}${s.x ? EXTRA[s.x]() : ""}${s.src ? `<h4>Sources</h4><ul>${s.src.map((x) => `<li>${G.SRC[x]}</li>`).join("")}</ul>` : ""}</section><section><h4>Read on</h4>${k > 0 ? `<p>${nav(k - 1)}</p>` : ""}${k < GORDER.length - 1 ? `<p>${nav(k + 1)}</p>` : ""}</section></div>`;
    }
    return top + `<div class="gbody">${find}${G.PARTS.map((p) => `<section><h3>${esc(p.t)}</h3><ul class="glist">${p.s.map(item).join("")}</ul></section>`).join("")}</div>`;
  }
  function renderGuide(focus) {
    const P = $("guide"), pos = focus && $("gq") ? $("gq").selectionStart : null; P.innerHTML = guideHtml(); $("gclose").onclick = closeGuide;
    if ($("gq")) $("gq").oninput = () => { gstate.q = $("gq").value; renderGuide(true); };
    P.querySelectorAll("[data-go]").forEach((a) => { a.onclick = () => { gstate.id = a.dataset.go || null; gstate.q = ""; renderGuide(); P.querySelector(".gbody").scrollTop = 0; }; });
    if (pos != null && $("gq")) { $("gq").focus(); $("gq").setSelectionRange(pos, pos); }
  }
  function openGuide(id) { gstate.id = id || null; gstate.q = ""; renderGuide(); $("guide").classList.add("open"); $("guide").setAttribute("aria-hidden", "false"); $("scrim").hidden = false; tipHide(); setTimeout(() => { const b = $("gclose"); if (b) b.focus(); }, 50); }
  function closeGuide() { $("guide").classList.remove("open"); $("guide").setAttribute("aria-hidden", "true"); $("scrim").hidden = true; }
  $("scrim").onclick = closeGuide;
  try { const t = JSON.parse(localStorage.getItem("mc_thr") || "null"); if (t && t.length === 2 && isFinite(t[0]) && isFinite(t[1])) { st.T1 = +t[0]; st.T2 = +t[1]; } } catch (e) { /* storage unavailable */ }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("guide").classList.contains("open")) closeGuide(); });

  // ------------------------------------------------------------ controls
  function fillWx() { $("wx").innerHTML = st.wxList.map((w, i) => `<option value="${i}">${esc(w.name)}${w.koppen ? " (" + w.koppen + ")" : ""}</option>`).join(""); $("wx").value = st.wxIdx; }
  function wxInfo() { const w = st.wxList[st.wxIdx]; $("wxinfo").textContent = `${w.source || ""}${w.cc ? ", " + w.cc : ""}; ${w.lat.toFixed(2)}°, ${w.lon.toFixed(2)}°; mean ${(w.t.reduce((s, x) => s + x, 0) / 8760).toFixed(1)} °C`; }
  const morphed = () => window.ClimaMods.morphedInfo(st.wxList[st.wxIdx].comments); // what Clima Morph already wrote into the file
  function selectWx(i) {
    st.wxIdx = i; $("wx").value = i; const mi = morphed(); // already in the file: not applied again
    if (mi && mi.fut) st.level = 0; if (mi && mi.heat) Object.assign(st.ctx, { svf: 1, fveg: 1 });
    wxInfo(); setStale();
  }
  function segs(id, get, set) {
    document.querySelectorAll(`#${id} button`).forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.v === get())); b.onclick = () => { set(b.dataset.v); segs(id, get, set); }; });
  }
  const PRESETS = { open: { svf: 1, fveg: 1, canopy: 0 }, suburban: { svf: 0.8, fveg: 0.35, canopy: 20 }, urban: { svf: 0.6, fveg: 0.2, canopy: 10 }, dense: { svf: 0.4, fveg: 0.1, canopy: 5 } };
  const uhiFactor = () => Math.max(0, 2 - st.ctx.svf - st.ctx.fveg);
  function ctxUI() {
    const f = uhiFactor(), mi = morphed(), heat = !!(mi && mi.heat);
    st.preset = Object.keys(PRESETS).find((k) => PRESETS[k].svf === st.ctx.svf && PRESETS[k].fveg === st.ctx.fveg && PRESETS[k].canopy === st.ctx.canopy) || "";
    document.querySelectorAll("#ctxSeg button").forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.v === st.preset)); b.disabled = heat && b.dataset.v !== "open"; });
    $("svf").disabled = heat; $("fveg").disabled = heat;
    $("ctxhint").textContent = heat ? mi.note : f === 0 ? "Open country: air temperature as measured at the weather station, no heat island. Lower the sky view factor or vegetation to move toward the city." : `Heat island factor ${f.toFixed(2)} (2 − sky view factor − vegetation fraction): the station's air temperature is raised accordingly.`;
    $("svf").value = st.ctx.svf; $("svfo").value = st.ctx.svf.toFixed(2);
    $("fveg").value = st.ctx.fveg; $("fvego").value = st.ctx.fveg.toFixed(2);
    $("canopy").value = st.ctx.canopy; $("canopyo").value = st.ctx.canopy + "%";
    $("nweu").hidden = !(f > 0 && !nweu(st.wxList[st.wxIdx]));
  }
  const nSim = () => st.sel.s.filter((s) => !MC.SHADING[s].virtual).length * st.sel.g.length * st.sel.w.length * st.sel.e.length;
  const nAll = () => st.sel.s.length * st.sel.g.length * st.sel.w.length * st.sel.e.length;
  const TOGTIP = {
    s: (x) => ({ none: "Open sky.", canopy: "A built shade (sail, pergola, roof) covering 60% of the sky above the point, letting 10% of the sun through, all year. A white membrane: warms in the sun by about 4 K at midday.", decid: "A tree covering 70% of the sky. Leaves let 12% of the sun through in the leaf-on months; bare branches let 50% through in the others. Leaf temperature from a leaf energy balance with transpiration.", ever: "A tree covering 70% of the sky, letting 12% of the sun through all year. Leaf temperature from a leaf energy balance with transpiration.", oper: "The built shade, put up in the leaf-on months and removed in the others: full winter sun.", resp: "The built shade deployed hour by hour only when it improves comfort. Derived from the no shade and fixed canopy runs: no extra simulation." }[x.id]),
    g: (x) => `Albedo ${x.alb}, emissivity ${x.eps}, heat capacity ${(x.rc / 1e6).toFixed(2)} MJ/m³K, conductivity ${x.k} W/mK${x.beta ? `, moisture availability ${x.beta}` : ""}.`,
    w: (x) => x.seasonal ? "Full shelter (factor 0.35) in the months without leaves, exposed in the others." : `Measured wind times ${x.f}.`,
    e: (x) => x.id === "open" ? "No walls: the weather station's own setting." : `Sky view factor ${x.svf}, wind factor ${x.wf}.`
  };
  const EKINDS = [["open", "Open field"], ["wN", "Wall to the north"], ["wE", "Wall to the east"], ["wS", "Wall to the south"], ["wW", "Wall to the west"], ["court", "Courtyard"], ["canyonEW", "Street canyon east-west"], ["canyonNS", "Street canyon north-south"]];
  const EKTIP = { open: "No walls: the weather station's own setting. Part of the hard plaza.", court: "Square courtyard, point at the centre. Walls on all four sides; height to width ratio set below.",
    canyonEW: "Long street running east to west, point in the middle. Walls to the north and south; height to width ratio set below.", canyonNS: "Long street running north to south, point in the middle. Walls to the east and west; height to width ratio set below." };
  const encSel = () => MC.ENCL.map((e, i) => ((e.kind === "open" || e.kind === "wall") ? st.encK.includes(e.kind === "open" ? "open" : e.id) : st.encK.includes(e.kind) && st.encHW.includes(e.hw)) ? i : -1).filter((i) => i >= 0);
  function renderEnc() {
    $("tgE").innerHTML = EKINDS.map(([k, nm]) => { const on = st.encK.includes(k), lock = k === "open", ex = MC.ENCL.find((e) => e.id === k);
      const tipT = EKTIP[k] || (ex ? `A wall as high as its distance from the point, on its ${nm.split(" ").pop()} side. Sky view factor ${ex.svf.toFixed(2)}, wind factor ${ex.wf}.` : "");
      return `<button type="button" class="opt small${lock ? " lock" : ""}" data-k="${k}" aria-pressed="${on}" data-tip="${esc(tipT + (lock ? " Needed for the hard plaza, always simulated." : ""))}">${esc(nm)}</button>`; }).join("");
    $("tgHW").innerHTML = MC.HW.map((hw) => `<button type="button" class="opt small" data-hw="${hw}" aria-pressed="${st.encHW.includes(hw)}" data-tip="${esc(`Height of the walls divided by the width of the space: ${hw}. Sky view factor at the centre: courtyard ${MC.ENCL.find((e) => e.id === "court" + hw).svf.toFixed(2)}, street canyon ${MC.ENCL.find((e) => e.id === "canEW" + hw).svf.toFixed(2)}.`)}">${hw}</button>`).join("");
    $("tgE").querySelectorAll("button").forEach((b) => { b.onclick = () => { const k = b.dataset.k; if (k === "open") return; st.encK = st.encK.includes(k) ? st.encK.filter((x) => x !== k) : st.encK.concat([k]); st.sel.e = encSel(); renderTogs(); setStale(); }; });
    $("tgHW").querySelectorAll("button").forEach((b) => { b.onclick = () => { const hw = +b.dataset.hw; const nx = st.encHW.includes(hw) ? st.encHW.filter((x) => x !== hw) : st.encHW.concat([hw]).sort(); if (!nx.length) return; st.encHW = nx; st.sel.e = encSel(); renderTogs(); setStale(); }; });
    $("hwrow").hidden = !st.encK.some((k) => k === "court" || k === "canyonEW" || k === "canyonNS");
  }
  function renderTogs() {
    renderEnc();
    ["s", "g", "w"].forEach((p) => {
      const lst = LIST[p](), id = { s: "tgS", g: "tgG", w: "tgW" }[p];
      $(id).innerHTML = lst.map((x, v) => { const on = st.sel[p].includes(v), lock = LOCK[p].includes(v);
        return `<button type="button" class="opt small${lock ? " lock" : ""}${x.virtual ? " derived" : ""}" data-p="${p}" data-v="${v}" aria-pressed="${on}" data-tip="${esc(TOGTIP[p](x) + (lock ? " Needed for a baseline, always simulated." : ""))}">${esc(x.name)}</button>`; }).join("");
      $(id).querySelectorAll("button").forEach((b) => { b.onclick = () => {
        const v = +b.dataset.v; if (LOCK[p].includes(v)) return;
        const a = st.sel[p]; st.sel[p] = a.includes(v) ? a.filter((x) => x !== v) : a.concat([v]).sort((x, y) => x - y);
        if (p === "s" && st.sel.s.includes(5) && !st.sel.s.includes(1)) { if (v === 1) st.sel.s = st.sel.s.filter((x) => x !== 5); else st.sel.s = st.sel.s.concat([1]).sort((x, y) => x - y); }
        renderTogs(); setStale(); }; });
    });
    $("respnote").textContent = st.sel.s.includes(5) ? "Responsive shade is derived from the no shade and fixed canopy runs." : "";
    $("count").textContent = `${nSim()} combinations to compute${nAll() > nSim() ? `, ${nAll() - nSim()} derived` : ""}, 8,760 hours each.`;
  }
  // future climate: shared core (as Macro and Room Clima). Returns the morphed temperature, dew point and sky longwave.
  function futureOf(w) {
    const CMp = window.ClimaMods;
    if (!st.level || !CMp || !window.CLIMA_FUTURE || !window.CLIMA_REGIONS) return { w, fut: null };
    const reg = CMp.futRegion({ meta: { lat: w.lat, lon: w.lon } }, window.CLIMA_REGIONS), yrs = CMp.fileYears((w.file || "") + " " + (w.source || "") + " " + w.name, w.comments || []);
    const d = reg ? CMp.futureDelta(window.CLIMA_FUTURE, reg.id, st.level, yrs.year) : null;
    if (!d) return { w, fut: null };
    // the file's relative humidity where it has one (as Macro, Room and the other apps), else from air and dew point
    const rh = Float64Array.from(w.t, (t, i) => (w.rh && w.rh[i] >= 0 && w.rh[i] <= 100 ? w.rh[i] : 100 * CMp.pws(Math.min(w.td[i], t)) / CMp.pws(t)));
    const m = CMp.morphWeather({ dbt: w.t, dpt: w.td, rh, hir: w.ir, prec: new Float64Array(8760) }, d);
    const shift = m.dh.reduce((a, b) => a + b, 0) / 8760;
    return { w: Object.assign({}, w, { t: m.dbt, td: m.dpt, ir: m.hir }), fut: Object.assign(d, { region: reg, years: yrs, shift }) };
  }
  function futUI() {
    document.querySelectorAll("#futSeg button").forEach((b) => { b.setAttribute("aria-pressed", String(+b.dataset.v === (st.level || 0))); b.disabled = !!(st.wxList && morphed() && morphed().fut) && b.dataset.v !== "0"; });
    const w = st.wxList && st.wxList[st.wxIdx];
    const mi = w && morphed();
    if (mi && mi.fut) { $("futhint").textContent = mi.note; return; }
    if (!st.level || !w) { $("futhint").textContent = "The weather file as recorded."; return; }
    const f = futureOf(w).fut;
    $("futhint").textContent = f ? `${f.region.name}: annual mean +${f.shift.toFixed(1)} K (models 10–90 %: +${(f.lo.reduce((a, b) => a + b, 0) / 12).toFixed(1)} to +${(f.hi.reduce((a, b) => a + b, 0) / 12).toFixed(1)} K), measured from the file's years (${f.years.known ? "middle " + f.years.year : "unknown, 2010 assumed"}).`
      : "No regional data for this location: the file is used as recorded.";
  }
  function setStale() { $("run").classList.add("stale"); if (!st.running) $("status").textContent = st.R ? "Inputs changed. Run again to update the results." : "Set the inputs, then run."; ctxUI(); futUI(); }
  function fillReading() {
    const P = st.P;
    $("use").innerHTML = Object.keys(MA.USES).map((k) => `<option value="${k}">${MA.USES[k].name}</option>`).join(""); $("use").value = P.use;
    const hs = (sel, v) => { sel.innerHTML = Array.from({ length: 25 }, (_, h) => `<option value="${h}">${String(h).padStart(2, "0")}:00</option>`).join(""); sel.value = v; };
    hs($("h0"), P.h0); hs($("h1"), P.h1); $("wkd").checked = P.weekdays;
    $("months").innerHTML = MA.MON.map((m, k) => `<button type="button" data-m="${k}" aria-pressed="${P.months[k]}">${m}</button>`).join("");
    $("months").querySelectorAll("button").forEach((b) => { b.onclick = () => { const k = +b.dataset.m; P.months[k] = !P.months[k]; if (!P.months.some(Boolean)) P.months[k] = true; toCustom(); reread(); }; });
    segs("postSeg", () => (P.seated ? "seated" : "standing"), (v) => { P.seated = v === "seated"; toCustom(); reread(); });
  }
  function toCustom() { if (st.P.use !== "all" || !(st.P.h0 === 0 && st.P.h1 === 24 && st.P.months.every(Boolean) && !st.P.weekdays && !st.P.seated)) st.P.use = "custom"; }
  function reread() { fillReading(); if (st.R) { analyse(); renderAll(); } }

  function initControls() {
    fillWx(); wxInfo();
    $("wx").onchange = () => selectWx(+$("wx").value);
    $("file").onchange = (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); };
    const dz = $("drop");
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("over"); }; dz.ondragleave = () => dz.classList.remove("over");
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("over"); if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); };
    document.querySelectorAll("#ctxSeg button").forEach((b) => { b.onclick = () => { Object.assign(st.ctx, PRESETS[b.dataset.v]); setStale(); }; });
    document.querySelectorAll("#futSeg button").forEach((b) => { b.onclick = () => { st.level = +b.dataset.v; setStale(); }; });
    ["svf", "fveg", "canopy"].forEach((k) => { $(k).oninput = () => { st.ctx[k] = +$(k).value; setStale(); }; });
    renderTogs();
    const mo = MONTHS.map((m, k) => `<option value="${k}">${m}</option>`).join("");
    $("lf").innerHTML = mo; $("lt").innerHTML = mo; $("lf").value = st.leafFrom; $("lt").value = st.leafTo;
    $("lf").onchange = () => { st.leafFrom = +$("lf").value; setStale(); }; $("lt").onchange = () => { st.leafTo = +$("lt").value; setStale(); };
    $("run").onclick = run; $("gopen").onclick = () => openGuide(null);
    setUse("cafe"); fillReading();
    $("use").onchange = () => { setUse($("use").value); reread(); };
    $("h0").onchange = () => { st.P.h0 = +$("h0").value; toCustom(); reread(); }; $("h1").onchange = () => { st.P.h1 = +$("h1").value; toCustom(); reread(); };
    $("wkd").onchange = () => { st.P.weekdays = $("wkd").checked; toCustom(); reread(); };
    document.querySelectorAll("[data-mset]").forEach((b) => { b.onclick = () => {
      const lat = st.R ? st.R.c.lat : st.wxList[st.wxIdx].lat, warm = MC.seasonMask(3, 8, lat);
      st.P.months = Array.from({ length: 12 }, (_, m) => b.dataset.mset === "all" ? true : b.dataset.mset === "warm" ? !!warm[m] : !warm[m]); toCustom(); reread(); }; });
    document.querySelectorAll("#tabs button").forEach((b) => { b.onclick = () => showTab(b.dataset.t, true); });
    setStale();
  }
  function showTab(t, top) {
    st.tab = t; document.querySelectorAll("#tabs button").forEach((b) => { if (b.dataset.t === t) { b.setAttribute("aria-current", "page"); b.scrollIntoView({ block: "nearest", inline: "nearest" }); } else b.removeAttribute("aria-current"); });
    document.querySelectorAll("#sheets > .part").forEach((p) => { p.hidden = p.id !== "p-" + t; });
    if (top) { history.replaceState(null, "", "#" + t); if (innerWidth <= 900) $("tabs").scrollIntoView(); else window.scrollTo(0, 0); }
    show();
  }

  // ------------------------------------------------------------ run: one worker per core, scenarios dealt round-robin
  let workers = [];
  const HANDLER = `
let C = null, Wl = null, OPT = null;
self.onmessage = (m) => { const d = m.data;
  if (d.type === "init") { C = MC.prepare(d.wx, d.ctx); Wl = MC.walls(C, d.faces); OPT = d.opt; self.postMessage({ type: "ready" }); return; }
  if (d.type === "run") { for (const sc of d.list) { const r = MC.scenario(C, Wl, sc, OPT); self.postMessage({ type: "res", sc, r }, [r.utci.buffer, r.utciS.buffer, r.tmrt.buffer, r.tmrtS.buffer, r.tg.buffer, r.v.buffer]); } self.postMessage({ type: "done" }); } };`;
  function makeWorker() {
    try { const url = URL.createObjectURL(new Blob([$("engine").textContent + "\n" + HANDLER], { type: "text/javascript" })); return new Worker(url); }
    catch (e) { return null; }
  }
  function stopWorkers() { workers.forEach((w) => w.terminate()); workers = []; }
  function run() {
    if (st.running) return;
    stopWorkers(); st.running = true; $("run").disabled = true; $("run").classList.remove("stale");
    const w = st.wxList[st.wxIdx], vals = { s: st.sel.s.filter((s) => !MC.SHADING[s].virtual), g: st.sel.g.slice(), w: st.sel.w.slice(), e: st.sel.e.slice() };
    const ctx = Object.assign({}, st.ctx, { leafFrom: st.leafFrom, leafTo: st.leafTo });
    const leaf = MC.seasonMask(st.leafFrom, st.leafTo, w.lat), opt = { leaf, screen: leaf.map((x) => 1 - x) };
    const faces = MC.wallFacesFor(vals.e);
    const list = []; vals.s.forEach((s) => vals.g.forEach((g) => vals.w.forEach((wi) => vals.e.forEach((e) => list.push({ s, g, w: wi, e })))));
    const fw = futureOf(w), wm = fw.w;
    const scen = [], key = new Map(), wxMsg = { name: w.name, lat: w.lat, lon: w.lon, tz: w.tz, t: wm.t, td: wm.td, ir: wm.ir, osc: w.osc, tsc: w.tsc, dni: w.dni, dhi: w.dhi, ws: w.ws };
    const c = MC.prepare(wxMsg, ctx);
    let done = 0; const t0 = performance.now();
    const status = () => { $("bar").style.width = (100 * done / list.length).toFixed(1) + "%"; $("status").textContent = `Computing ${done} of ${list.length} combinations, 8,760 hours each`; };
    status();
    const finish = () => {
      stopWorkers(); st.running = false; $("run").disabled = false;
      const R = { c, scen, key, vals, wx: w, ctx, opt, fut: fw.fut, level: st.level, secs: (performance.now() - t0) / 1000 };
      if (st.sel.s.includes(5) && vals.s.includes(1)) { MA.responsive(R).forEach((x) => { key.set(MA.keyOf(x), scen.length); scen.push(x); }); vals.s = vals.s.concat([5]); }
      R.flags = scen.reduce((s, x) => s + (x.flags || 0), 0);
      st.R = R; st.det = null; st.detPinned = false; st.cur = null; st.curPinned = false; for (const k in grids) delete grids[k];
      $("status").textContent = `${list.length} combinations of 8,760 hours in ${R.secs.toFixed(1)} s, ${w.name}.`;
      analyse(); renderAll();
    };
    const store = (sc, r) => { key.set(MA.keyOf(sc), scen.length); scen.push(Object.assign({ s: sc.s, g: sc.g, w: sc.w, e: sc.e }, r)); done++; status(); };
    const nw = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1, list.length));
    for (let k = 0; k < nw; k++) { const wk = makeWorker(); if (!wk) break; workers.push(wk); }
    if (!workers.length) {
      const Wl = MC.walls(c, faces); let i = 0;
      const step = () => { const t = performance.now(); while (i < list.length && performance.now() - t < 40) { store(list[i], MC.scenario(c, Wl, list[i], opt)); i++; } if (i < list.length) setTimeout(step, 0); else finish(); };
      setTimeout(step, 0); return;
    }
    let busy = workers.length;
    workers.forEach((wk, k) => {
      const mine = list.filter((_, i) => i % workers.length === k);
      wk.onmessage = (m) => { const d = m.data;
        if (d.type === "ready") wk.postMessage({ type: "run", list: mine });
        else if (d.type === "res") store(d.sc, d.r);
        else if (d.type === "done" && --busy === 0) finish(); };
      wk.onerror = (e) => { $("status").textContent = "A simulation worker failed: " + (e.message || "unknown error") + ". Reload the page and run again."; st.running = false; $("run").disabled = false; stopWorkers(); };
      wk.postMessage({ type: "init", wx: wxMsg, ctx, opt, faces });
    });
  }

  // ------------------------------------------------------------ reading
  function analyse() {
    st.A = MA.analyse(st.R, st.P);
    const b = st.R.scen[st.A.best], bo = { s: b.s, g: b.g, w: b.w, e: b.e }, ok = (o) => o && st.A.idx(o.s, o.g, o.w, o.e) >= 0;
    if (!st.detPinned || !ok(st.det)) { st.det = Object.assign({}, bo); st.detPinned = false; }
    if (!st.curPinned || !ok(st.cur)) { st.cur = Object.assign({}, bo); st.curPinned = false; }
  }
  const multiE = () => st.R.vals.e.length > 1;
  const label = (x) => `${SH()[x.s].name}, ${GR()[x.g].name.toLowerCase()}, ${WI()[x.w].name.toLowerCase()}${multiE() ? ", " + lcn(EN()[x.e].name) : ""}`;
  const baseName = () => "Hard plaza";
  const TM = () => (st.P.seated ? "tmrtS" : "tmrt");
  function periodWords() {
    const P = st.P, ms = P.months, n = ms.filter(Boolean).length;
    const mw = n === 12 ? "all year" : n === 11 && !ms[7] ? "outside August" : "in " + MA.MON.filter((_, k) => ms[k]).join(", ");
    const hw = P.h0 === 0 && P.h1 === 24 ? "day and night" : `${String(P.h0).padStart(2, "0")}:00 to ${String(P.h1).padStart(2, "0")}:00`;
    return `${hw}${P.weekdays ? " on weekdays" : ""}, ${mw}`;
  }
  const yearWord = () => (st.P.months.every(Boolean) ? "a year" : "in the selected months");
  function deployedShare(i) {
    const x = st.R.scen[i], d = st.P.seated ? x.deployedS : x.deployed; if (!d) return null;
    let n = 0, k = 0; for (let h = 0; h < 8760; h++) if (st.A.hm[h] && st.P.months[MC.MONTH[h]]) { n++; k += d[h]; }
    return n ? k / n : 0;
  }

  function renderNotes() {
    const R = st.R, c = R.c, ni = c.nbInfo, n = [];
    if (st.P.seated) n.push(["warm", `UTCI describes a person walking at about 4 km/h. People sitting still feel cool conditions as colder than the index suggests. The sun on the body is calculated for a seated person. ${qm("posture", "posture")}`]);
    if (R.fut) n.push(["info", `Future climate: the weather file is shifted to +${R.level} °C of global warming (${R.fut.region.name}, annual mean +${R.fut.shift.toFixed(1)} K from the file's years). The weather sequence and the day-night swing stay as recorded, so heat waves are underestimated. ${qm("future", "future climate")}`]);
    if (ni.urban && ni.uhiMax > 0) {
      n.push(["info", `Neighbourhood air temperature: urban heat island ${ni.uhiNightMean.toFixed(1)} K on average at night, ${ni.uhiMean.toFixed(1)} K over all hours, up to ${ni.uhiMax.toFixed(1)} K. ` +
        (ni.canopyOn ? `Daytime canopy cooling applies (canopy ${R.ctx.canopy}%), up to ${ni.coolMax.toFixed(1)} K in leaf-on months.` : `Daytime canopy cooling does not apply: canopy cover ${R.ctx.canopy}% is below 40%.`) + " " + qm("uhi", "the urban heat island")]);
      if (!nweu(R.wx)) n.push(["warm", "The urban heat island model was calibrated on cities in northwestern Europe. Results for this location are indicative."]);
      if (R.ctx.svf < 0.2 || R.ctx.svf > 0.9 || R.ctx.fveg > 0.4) n.push(["warm", `The heat island model was fitted for sky view factors between 0.2 and 0.9 and vegetation fractions up to 0.4. Sky view factor ${R.ctx.svf.toFixed(2)} and vegetation ${R.ctx.fveg.toFixed(2)} lie outside that range, so the heat island is extrapolated.`]);
    }
    if (c.dniNight > 24) n.push(["warm", `This weather file reports direct sun in ${N0(c.dniNight)} hours when the sun is below the horizon, which points to a time shift or a fault in the file. These values are ignored. Check the file's source if daytime results look shifted.`]);
    if (c.skyGuess) n.push(["warm", window.ClimaMods.skyWarning(c.skyGuess) + " Radiant temperature and UTCI are less certain, most of all at night and in shade. " + qm("mrt", "mean radiant temperature")]);
    else if (c.irEstimated) n.push(["warm", `This weather file has no usable sky infrared data for most hours. Sky longwave radiation is estimated from ${c.irEstimated} (Clark and Allen, as Macro Clima and EnergyPlus), which makes night-time and shaded values less certain.`]);
    if (R.flags) n.push(["info", `${N0(R.flags)} scenario-hours fell outside the range of the UTCI polynomial and were held at its limits. ${qm("utci", "UTCI")}`]);
    n.push(["info", `Wind shelter, wind in courtyards and the moisture of gravel are assumptions; other values are sourced or derived. How the app was checked: ${qm("verify", "verification")}`]);
    $("notes").innerHTML = n.map(([k, t]) => `<p>${t}</p>`).join("");
  }

  // ------------------------------------------------------------ drawings: every one can be saved (shared/ui/export.js)
  const esk = (x) => x.replace(/-/g, "−");
  const place = () => st.R.wx.name, combo = (i) => label(st.R.scen[i]);
  const HARD = "hard plaza: no shade, aged asphalt, exposed to wind, open field";
  function states(i) {
    const R = st.R, ni = R.c.nbInfo, c = R.ctx, L = [];
    if (R.fut) L.push(`Weather warmed to +${R.level} °C of global warming`);
    if (ni.urban && ni.uhiMax > 0) L.push(`Urban heat island added: sky view factor ${c.svf.toFixed(2)}, vegetation ${c.fveg.toFixed(2)}, tree canopy ${c.canopy}\u00a0%`);
    L.push(`${MA.USES[st.P.use].name}, ${periodWords()}, ${st.P.seated ? "seated" : "standing"}`);
    if (i != null) L.push(`${i === st.A.best ? "Best combination" : "Your combination"}: ${combo(i)}`);
    return L.map((t) => `<div class="state" data-keep>${esc(t)}</div>`).join("");
  }
  // o: id, title, sub, gl (guide section), body, pick (controls), i (combination shown), csv, wide, scale
  function drawing(o) {
    const b = ["svg", "png"].concat(o.csv ? ["csv"] : []).map((k) => `<button type="button" data-exp="${k}" data-d="${o.id}">${k.toUpperCase()}</button>`).join("");
    return `<article class="drawing${o.half ? "" : " wide"}" id="d-${o.id}"><div class="head"><h3>${esc(place())}, ${o.title}</h3><div class="save">${b}${o.gl ? `<button type="button" data-gl="${o.gl}" aria-label="About this, in the guide">?</button>` : ""}</div>${o.sub ? `<div class="sub">${o.sub}</div>` : ""}<div class="states only-saved">${states(o.i)}</div>${o.scale ? `<div class="scale">${o.scale}</div>` : ""}${o.pick ? `<div class="pick">${o.pick}</div>` : ""}</div><div class="body">${o.body}</div></article>`;
  }
  const CSV = {};
  const tableCsv = (el) => [...el.querySelectorAll("table")].map((t) => [...t.rows].map((r) => [...r.cells].map((c) => `"${c.textContent.trim().replace(/"/g, '""')}"`).join(",")).join("\n")).join("\n\n");
  function sources() {
    const w = st.R.wx, d = new Date();
    return [`Weather: ${w.source || w.file || "weather file"}${w.cc ? ", " + w.cc : ""}, ${w.lat.toFixed(2)}°, ${w.lon.toFixed(2)}°. UTCI after Bröde et al. (2012). Acceptable: UTCI from 9 to 26 °C, for a person walking; the sun on the body follows the posture. ${st.R.scen.length} combinations of 8,760 hours. Compared with the ${HARD}.`,
      `Clima Micro, Clima Toolbox ${document.documentElement.dataset.release || ""}, climatoolbox.org/micro, ${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`];
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-exp]"); if (!b) return;
    const id = b.dataset.d, el = $("d-" + id), EX = window.ClimaExport, name = EX.name("micro " + el.querySelector("h3").textContent.replace(/,/g, ""));
    try { if (b.dataset.exp === "csv") EX.download(name + ".csv", new Blob(["\ufeff" + (CSV[id] ? CSV[id]() : tableCsv(el))], { type: "text/csv;charset=utf-8" })); else await EX.save(b.dataset.exp, el, { name, source: sources() }); }
    catch (x) { console.error(x); alert(x.message); }
  });
  const fit = (root) => root.querySelectorAll(".body svg[viewBox]").forEach((v) => { v.style.maxWidth = v.viewBox.baseVal.width + "px"; });
  const width = (cols) => Math.max(300, Math.floor(($("sheets").clientWidth - (innerWidth <= 900 ? 16 : 32) - 24 * ((cols || 1) - 1)) / (cols || 1)));
  const phone = () => innerWidth <= 900;

  function renderAll() {
    for (const k in HX) delete HX[k]; K.resetHover();
    $("wait").hidden = true;
    renderNotes(); show();
  }
  const RENDER = { measures: renderMeasures, matter: renderMatter, year: renderYear, month: renderMonth, all: renderAllScen };
  const OLDTAB = { design: "measures", eff: "all" }, tabOf = (h) => OLDTAB[h] || (RENDER[h] ? h : ""); // addresses of earlier versions
  function show() { if (!st.A) return; K.curW = width(); K.lastScale = null; RENDER[st.tab](); fit($("p-" + st.tab)); }
  const head = (p) => `<header><h2>${esc(st.R.wx.name)}, ${esc(MA.USES[st.P.use].name.toLowerCase())}</h2><p>${p}</p><div class="states">${states(shownIdx())}</div></header>`;
  const cards = (h) => `<div class="cards">${h}</div>`;

  // ------------------------------------------------------------ the space, drawn: shade, ground, shelter, walls
  function spaceSvg(x, only) { // only: the kind of measure ("s", "g", "w", "e"), drawn small and alone
    const s = SH()[x.s], g = GR()[x.g], w = WI()[x.w], e = EN()[x.e], W = Math.min(520, width(phone() ? 1 : 2)), slim = W < 440, H = slim ? 380 : 438, ox = only ? 28 : slim ? W / 2 : 230, oy = only ? 44 : slim ? 212 : 262, u = only ? 3.5 : slim ? 18 : 22, cs = Math.cos(Math.PI / 6), sn = 0.5;
    // x to the east, y to the north, z up; seen from the south-west
    const P = (a, b, c) => `${(ox + (a - b) * cs * u).toFixed(1)} ${(oy - (a + b) * sn * u - (c || 0) * u).toFixed(1)}`;
    const poly = (pts, at) => `<path d="M${pts.map((p) => P(...p)).join("L")}Z" ${at}/>`, line = (a, b, at) => `<path d="M${P(...a)}L${P(...b)}" fill="none" stroke="#000" ${at || ""}/>`;
    const R = 4, FILL = { asph: "#6e6e6e", grey: "#c8c8c8", light: "#ececec", white: "#fff", gravel: "#e4e0d6", perm: "#d8d8d8", grass: "#c9dcb4" }[g.id];
    let o = poly([[-R, -R], [R, -R], [R, R], [-R, R]], `fill="${only && only !== "g" ? "#fff" : FILL}" stroke="#000"`), k = 0; const rnd = () => { k = (k * 9301 + 49297) % 233280; return k / 233280 * 2 * R - R; };
    if ((!only || only === "g") && ["grey", "light", "white", "perm"].includes(g.id)) { const st0 = only ? (g.id === "perm" ? 1.6 : 2.667) : g.id === "perm" ? 0.5 : 1; for (let a = -R + st0; a < R; a += st0) o += line([a, -R], [a, R], 'stroke-width=".5"') + line([-R, a], [R, a], 'stroke-width=".5"'); }
    if ((!only || only === "g") && g.id === "gravel") for (let i = 0; i < (only ? 34 : 260); i++) { const p = P(rnd(), rnd()).split(" "); o += `<circle cx="${p[0]}" cy="${p[1]}" r="${only ? 0.7 : 1.1}" fill="#000"/>`; }
    if ((!only || only === "g") && g.id === "grass") for (let i = 0; i < (only ? 26 : 200); i++) { const a = rnd(), b = rnd(), p = P(a, b).split(" ").map(Number); o += `<path d="M${p[0]} ${p[1]}v${only ? -3 : -4}" stroke="#3c5a24" stroke-width=".8"/>`; }
    const wall = (a, b, h, near) => (near ? poly([[...a, 0], [...b, 0], [...b, h], [...a, h]], 'fill="none" stroke="#000" stroke-dasharray="4 3"') : poly([[...a, 0], [...b, 0], [...b, h], [...a, h]], 'fill="#fff" stroke="#000" stroke-width="1.5"'));
    const c0 = [-R, -R], cE = [R, -R], cN = [-R, R], c1 = [R, R]; let back = "", front = ""; const h = e.hw ? Math.min(only ? 8 : 12, e.hw * 2 * R) : e.kind === "wall" ? R : 0;
    const N = () => { back += wall(cN, c1, h); }, E = () => { back += wall(c1, cE, h); }, S = () => { front += wall(c0, cE, h, 1); }, Wt = () => { front += wall(c0, cN, h, 1); };
    if (e.id === "wN" || e.kind === "court" || e.kind === "canyonEW") N(); if (e.id === "wE" || e.kind === "court" || e.kind === "canyonNS") E(); if (e.id === "wS" || e.kind === "court" || e.kind === "canyonEW") S(); if (e.id === "wW" || e.kind === "court" || e.kind === "canyonNS") Wt();
    o += back;
    // shelter: a low screen on the west side, dashed when it stands in winter only
    if (x.w) { const sh = x.w === 1 ? 1 : 1.8, d = w.seasonal ? ' stroke-dasharray="4 3"' : ""; o += poly([[-R + 0.6, -R + 1, 0], [-R + 0.6, R - 1, 0], [-R + 0.6, R - 1, sh], [-R + 0.6, -R + 1, sh]], `fill="${w.seasonal ? "none" : "#fff"}" stroke="#000"${d}`); for (let b = -R + 1.5; b < R - 1; b += only ? 2 : 0.5) o += line([-R + 0.6, b, 0], [-R + 0.6, b, sh], `stroke-width=".5"${d}`); }
    if (only) {
      if (only === "w") for (const b of [-2, 0.4, 2.8]) { const a0 = P(-R - 1.6, b, 2.6), len = 9 * w.f, tip0 = P(-R - 1.6 + len, b, 2.6), q = tip0.split(" ").map(Number); o += `<path d="M${a0}L${tip0}M${(q[0] - 4.2).toFixed(1)} ${(q[1] + 0.2).toFixed(1)}L${tip0}L${(q[0] - 1.8).toFixed(1)} ${(q[1] + 3.6).toFixed(1)}" fill="none" stroke="#3f6bbd"/>`; }
      if (only === "s" && s.built) { const a = 2.6, z = 4.6, dash = s.virtual || s.seasonal ? ' stroke-dasharray="3 2"' : "", c = s.virtual ? 0 : a; for (const [p, q] of [[a, a], [-a, a], [a, -a], [-a, -a]]) o += line([p, q, 0], [p, q, z]); o += poly([[-a, -a, z], [a, -a, z], [a, a, z], [-a, a, z]], `fill="#fff" fill-opacity=".7" stroke="#000"${dash}`); if (s.virtual) o += poly([[-a, -a, z], [c, -a, z], [c, a, z], [-a, a, z]], 'fill="#000" stroke="#000"'); else if (!s.seasonal) o += poly([[-a, -a, z], [a, -a, z], [a, a, z], [-a, a, z]], 'fill="#000" stroke="#000"'); }
      else if (only === "s" && s.c) { const p = P(0, 0, 0).split(" ").map(Number); o += `<path d="M${p[0]} ${p[1]}v-16" stroke="#000"/><circle cx="${p[0]}" cy="${p[1] - 24}" r="10" fill="${s.id === "ever" ? "#a9c08f" : "#dbe8cb"}" stroke="#000"${s.seasonal ? ' stroke-dasharray="3 2"' : ""}/>`; }
      return o + front;
    }
    // a person, 1.7 m
    const m = P(0.8, -0.8, 0).split(" ").map(Number), px = u * 1.7; const man = `<path d="M${m[0]} ${m[1] - px * 0.45}v${-px * 0.32}M${m[0] - 4} ${m[1]}L${m[0]} ${m[1] - px * 0.45}L${m[0] + 4} ${m[1]}M${m[0] - 6} ${m[1] - px * 0.5}L${m[0]} ${m[1] - px * 0.74}L${m[0] + 6} ${m[1] - px * 0.5}" fill="none" stroke="#000" stroke-width="2"/><circle cx="${m[0]}" cy="${m[1] - px * 0.88}" r="4" fill="#000"/>`;
    if (s.built) { const a = 2, z = 3, d = s.virtual || s.seasonal ? ' stroke-dasharray="6 3"' : ""; for (const [p, q] of [[a, a], [-a, a], [a, -a]]) o += line([p, q, 0], [p, q, z]); o += man + line([-a, -a, 0], [-a, -a, z]) + poly([[-a, -a, z], [a, -a, z], [a, a, z], [-a, a, z]], `fill="#fff" fill-opacity=".6" stroke="#000" stroke-width="2"${d}`); }
    else if (s.c) { const p = P(1.2, 1.2, 0).split(" ").map(Number), y = p[1] - 5 * u; o += `<path d="M${p[0]} ${p[1]}V${y}M${p[0]} ${p[1] - 2.6 * u}l-18 -26M${p[0]} ${p[1] - 2.9 * u}l20 -26" stroke="#000" stroke-width="2.5" fill="none"/><circle cx="${p[0]}" cy="${y}" r="${2.3 * u}" fill="${s.id === "ever" ? "#a9c08f" : "#dbe8cb"}" fill-opacity=".88" stroke="#000" stroke-width="1.5"${s.seasonal ? ' stroke-dasharray="6 3"' : ""}/>` + man; }
    else o += man;
    o += front + `<g><path d="M20 ${H - 14}l${(cs * 26).toFixed(1)} ${-13}" stroke="#000" fill="none"/><text x="${22 + cs * 26}" y="${H - 24}">E</text><path d="M20 ${H - 14}l${(-cs * 16).toFixed(1)} ${-8}" stroke="#000" fill="none"/><text x="2" y="${H - 26}">N</text></g>`;
    const list = [s.name, g.name, w.name, e.name.replace(/, H\/W/, ", H/W")]; // a plain list, lined on one side
    list.forEach((t, i) => { o += `<text x="88" y="${H - 14 - (list.length - 1 - i) * 18}">${esc(t)}</text>`; });
    const top = h > 4 ? Math.min(0, oy - 2 * R * sn * u - h * u - 8) : 48; return `<svg viewBox="0 ${top.toFixed(0)} ${W} ${(H - top).toFixed(0)}" role="img" aria-label="${esc("The space: " + list.join(", "))}">${o}</svg>`;
  }

  // ------------------------------------------------------------ sheet 2: the best combination and what matters in it
  const PNAMES = { s: "Shading", g: "Ground", w: "Wind exposure", e: "Enclosure" };
  const PGL = { s: "shading", g: "materials", w: "wind", e: "enclosure" };
  const CONF = { s: ["Medium", "Shade and surface radiation: well established physics; canopy properties from measurements."], g: ["Medium", "Ground surface balance with sourced material values; moisture constant through the year."],
    w: ["Lower", "Wind shelter is a fixed reduction factor, not simulated airflow."], e: ["Lower", "Exact geometry for sun, sky and walls at the centre of the space; walls do not shade each other; wind from a formula for streets, not simulated."] };
  const DECIDE = { s: "the tree species and the fabric decide, through the sun they let through; a tree takes years to grow, a built shade works at once",
    g: "maintenance, water and cost decide; the difference in comfort is within the model's uncertainty",
    w: "the shelter you can actually build decides; the wind factors are assumptions",
    e: "the real geometry decides; wind in enclosures is a mean over all directions" };
  const hpc = (h, n) => `${h > 0 ? "+" : h < 0 ? "−" : "±"}${N0(Math.abs(h))} h, ${sgn(n ? 100 * h / n : 0, 1)}\u00a0%`;
  const lcn = (x) => x.toLowerCase().replace(/h\/w/g, "H/W");
  const DS = ["s", "g", "w", "e"], used = () => DS.filter((p) => st.R.vals[p].length > 1);
  function matters() {
    const A = st.A, R = st.R, bo = R.scen[A.best], tbest = A.tot[A.best], n = tbest.n, T1 = st.T1, T2 = st.T2;
    return ["s", "g", "w", "e"].filter((p) => R.vals[p].length > 1).map((p) => {
      const lst = LIST[p]();
      const alts = R.vals[p].filter((v) => v !== bo[p]).map((v) => { const o = { s: bo.s, g: bo.g, w: bo.w, e: bo.e, [p]: v }, k = A.idx(o.s, o.g, o.w, o.e); if (k < 0) return null; const t = A.tot[k];
        return { v, name: lst[v].name, dh: t.acc - tbest.acc, d: 100 * (t.share - tbest.share), heat: t.heat - tbest.heat, cold: t.cold - tbest.cold, seas: MA.SEASONS.map((_, j) => 100 * (A.seas[k][j].share - A.seas[A.best][j].share)) }; }).filter(Boolean).sort((x, y) => y.d - x.d);
      const swing = alts.length ? Math.max(0, -Math.min(...alts.map((x) => x.d))) : 0;
      const same = alts.filter((x) => -x.d < T1), clear = alts.filter((x) => -x.d >= T1), avoid = alts.filter((x) => -x.d >= T2);
      const nx = clear[0], worst = alts[alts.length - 1];
      let trade = null, season = null;
      if (nx) {
        const big = (x) => Math.abs(x) >= T1 / 100 * n;
        if (big(nx.heat) && big(nx.cold) && Math.sign(nx.heat) !== Math.sign(nx.cold)) trade = nx;
        const j = nx.seas.reduce((m, v, k) => (v > nx.seas[m] ? k : m), 0); if (nx.seas[j] >= T1) season = { alt: nx, k: j, v: nx.seas[j] };
      }
      return { p, best: lst[bo[p]].name, alts, swing, same, clear, avoid, nx, worst, trade, season, verdict: swing < T1 ? "little" : "do" };
    }).sort((x, y) => y.swing - x.swing);
  }
  function renderMatter() {
    const A = st.A, R = st.R, tb = A.tot[A.bi], tbest = A.tot[A.best], n = tbest.n, M = matters(), mx = Math.max(st.T2, ...M.map((m) => m.swing)), lc = (x) => esc(lcn(x));
    const rows = M.map((m) => {
      let txt;
      if (m.verdict === "little") txt = `Any option works here, given the rest of the best combination: every alternative stays within ${m.swing.toFixed(1)} % of the hours (${N0(Math.abs(m.worst ? m.worst.dh : 0))} h). Choose by cost, upkeep or appearance.`;
      else {
        txt = `Next clear option, ${lc(m.nx.name)}: ${hpc(m.nx.dh, n)}.`;
        if (m.same.length) txt += ` About as good: ${m.same.map((x) => `${lc(x.name)} (${sgn(x.d, 1)} %)`).join(", ")}; ${DECIDE[m.p]}.`;
        if (m.avoid.length) txt += ` Avoid ${m.avoid.map((x) => `${lc(x.name)} (${sgn(x.d, 1)} %)`).join(", ")}.`;
        if (m.trade) txt += ` Against ${lc(m.trade.name)}, ${esc(m.best.toLowerCase())} brings ${N0(Math.abs(m.trade.heat))} ${m.trade.heat > 0 ? "fewer" : "more"} hours of heat stress and ${N0(Math.abs(m.trade.cold))} ${m.trade.cold > 0 ? "fewer" : "more"} hours of cold stress.`;
        if (m.season) txt += ` From ${MA.SEASONS[m.season.k].name}, ${lc(m.season.alt.name)} does better (${sgn(m.season.v, 1)} % of that season's hours).`;
      }
      const w = 120 * Math.min(1, m.swing / mx);
      return `<tr><td>${PNAMES[m.p]}</td><td><b>${m.verdict === "little" ? "Little difference" : esc(m.best)}</b></td><td class="r">${m.swing.toFixed(1)} %</td><td><svg width="122" height="14" viewBox="0 0 122 14"><rect x=".5" y="1.5" width="120" height="11" fill="#fff" stroke="#000"/><rect x=".5" y="1.5" width="${w.toFixed(1)}" height="11" fill="#000"/></svg></td><td class="wrap">${txt}</td><td>${CONF[m.p][0]}</td></tr>`;
    }).join("");
    const t = drawing({ id: "matter", title: "what matters here", csv: 1, gl: "recs", i: A.best,
      sub: `Choices in the order of what changing them costs, everything else as in the best combination, in % of ${N0(n)} hours in use.`,
      pick: `<label class="note">About as good within <input type="number" id="thr1" min="0.1" max="20" step="0.1" value="${st.T1}"> %</label><label class="note">Avoid from <input type="number" id="thr2" min="0.5" max="50" step="0.5" value="${st.T2}"> %</label>`,
      body: `<div class="tscroll"><table class="t mt"><tbody><tr><th>Choice</th><th>Take</th><th class="r">Loss if changed</th><th></th><th>What else to know</th><th>Confidence</th></tr>${rows}</tbody></table></div>` });
    const sp = drawing({ id: "space", half: 1, title: "the best combination", gl: "matrix", i: A.best, body: spaceSvg(R.scen[A.best]) });
    $("p-matter").innerHTML = head(`The best combination is ${lc(label(R.scen[A.best]))}: acceptable in ${pct(tbest.share)} of the hours in use, against ${pct(tb.share)} for the hard plaza.`) + cards(t + sp + seasonDrawing(A.best, "season1"));
    const thr = (id, k, lo, hi) => { $(id).onchange = () => { let v = +$(id).value; if (!isFinite(v)) return; v = Math.max(lo, Math.min(hi, v)); st[k] = v; if (st.T2 < st.T1) st.T2 = st.T1; try { localStorage.setItem("mc_thr", JSON.stringify([st.T1, st.T2])); } catch (e) { /* storage unavailable */ } show(); }; };
    thr("thr1", "T1", 0.1, 20); thr("thr2", "T2", 0.5, 50);
  }
  // seasons: acceptable share of the plaza and of the combination
  function seasonDrawing(i, id) {
    const A = st.A, W = Math.min(560, width(phone() ? 1 : 2)), H = 300, x0 = 44, y0 = 24, w = W - x0 - 8, h = 220, Y = (v) => y0 + h * (1 - v); let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Acceptable hours by season"><text x="${x0}" y="14">% of the hours in use</text>`;
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => { s += `<path d="M${x0} ${Y(v)}h${w}" stroke="#c8c8c8"/><text x="${x0 - 6}" y="${Y(v) + 4}" text-anchor="end">${v * 100}</text>`; });
    const gw = w / 4, bw = gw * 0.34;
    MA.SEASONS.forEach((q, k) => { const a = A.seas[A.bi][k], b = A.seas[i][k], x = x0 + k * gw + gw * 0.12; if (a.n) [[a, "#fff"], [b, "#000"]].forEach(([t, f], j) => { const v = t.share; s += `<rect x="${x + j * (bw + 4)}" y="${Y(v).toFixed(1)}" width="${bw}" height="${(h * v).toFixed(1)}" fill="${f}" stroke="#000"/><text x="${x + j * (bw + 4) + bw / 2}" y="${Y(v) - 5}" text-anchor="middle"${j ? ' class="b"' : ""}>${Math.round(100 * v)}</text>`; }); s += `<text x="${x0 + k * gw + gw / 2}" y="${H - 38}" text-anchor="middle">${W < 440 ? q.name.replace("to ", "") : q.name}</text>`; });
    return drawing({ id, half: 1, title: "acceptable hours by season, %", gl: "accept", i, body: s + `<path d="M${x0} ${y0 + h}h${w}" stroke="#000"/></svg><div class="legend"><span><i style="background:#fff"></i>Hard plaza</span><span><i style="background:#000"></i>${i === A.best ? "Best combination" : "Your combination"}</span></div>` });
  }

  // ------------------------------------------------------------ sheet 1: what each measure changes, and the space
  const dhr = (x) => sgn(x) + " h";
  // what a combination changes hour by hour against another one: 0 became unacceptable, 1 worse, 2 unchanged, 3 improved, 4 became acceptable
  function changes(i, j) {
    const A = st.A, key = i + "|" + j, C = A.chg || (A.chg = {}); if (C[key]) return C[key];
    const u = st.R.scen[i][A.F], v = st.R.scen[j][A.F], n = [0, 0, 0, 0, 0];
    for (let h = 0; h < 8760; h++) if (A.hmM[h]) n[MA.change(v[h] / 10, u[h] / 10) + 2]++;
    return (C[key] = n);
  }
  // one row a measure: small picture, bar of the hours that get better (right) and worse (left), and what that adds up to
  function measuresSvg(W) {
    const A = st.A, R = st.R, c = st.cur, own = st.from === "plaza", ref = own ? A.base : c, ri = A.idx(ref.s, ref.g, ref.w, ref.e), tr = A.tot[ri], bo = R.scen[A.best], ci = A.idx(c.s, c.g, c.w, c.e), n = tr.n, list = [];
    used().forEach((p) => { list.push({ p }); R.vals[p].forEach((v) => { const o = { s: ref.s, g: ref.g, w: ref.w, e: ref.e, [p]: v }, i = A.idx(o.s, o.g, o.w, o.e); if (i >= 0) list.push({ p, v, i, same: i === ri, ch: changes(i, ri), t: A.tot[i] }); }); });
    const q = list.filter((r) => r.ch && !r.same), L = Math.max(1, ...q.map((r) => r.ch[0] + r.ch[1])), G1 = Math.max(1, ...q.map((r) => r.ch[3] + r.ch[4])), x0 = 72, bw = W - x0 - 2, k = bw / (L + G1), zero = x0 + 1 + L * k, step = [50, 100, 200, 250, 500, 1000, 2000].find((d) => (L + G1) / d <= (W < 460 ? 5 : 8)) || 4000;
    const RH = 64, GH = 40; let y = 24, s = "", rows = "", grid = ""; const H = 24 + list.reduce((a, r) => a + (r.ch ? RH : GH), 0) + 4;
    const lab = hx((d) => { const r = list[+d], m = r.ch; return `<b>${esc(LIST[r.p]()[r.v].name)}</b><br>${own ? "Alone, on the hard plaza" : "In your space, the rest unchanged"}, in ${N0(n)} hours in use:<br>${N0(m[4])} h become acceptable<br>${N0(m[3])} h improve, still stressed<br>${N0(m[2])} h unchanged<br>${N0(m[1])} h get worse<br>${N0(m[0])} h become unacceptable<br>Press to take it into your space.`; });
    list.forEach((r, i) => {
      if (!r.ch) { rows += `<text x="0" y="${y + 28}" class="gt">${PNAMES[r.p]}</text>`; y += GH; return; }
      const it = LIST[r.p]()[r.v], mine = c[r.p] === r.v, best = bo[r.p] === r.v, x = { s: 0, g: G_ASPH, w: 0, e: 0, [r.p]: r.v }, nx = x0 + (mine || best ? 20 : 0), d = r.t.acc - tr.acc, m = r.ch, yb = y + 24;
      let o = `<path d="M0 ${y}H${W}" stroke="#c8c8c8"/><rect x="0" y="${y + 1}" width="${W}" height="${RH - 1}" fill="transparent"/><g transform="translate(0 ${y + 2})">${spaceSvg(x, r.p)}</g>`;
      if (mine && !(best && ci === A.best)) o += `<rect x="${x0}" y="${y + 7}" width="12" height="12" fill="#000"/>`; else if (best) o += `<rect x="${x0 + 1.5}" y="${y + 8.5}" width="9" height="9" fill="#fff" stroke="#000" stroke-width="3"/>`;
      o += `<text x="${nx}" y="${y + 18}" class="nm">${esc(it.name)}</text>`;
      if (r.same) o += `<text x="${x0}" y="${yb + 14}">${own ? "The hard plaza itself" : "In your space"}</text>`;
      else {
        o += `<text x="${W}" y="${y + 18}" text-anchor="end" class="b">${sgn(d)} h</text>`;
        let a = zero; for (const [j, f] of [[1, "#e9a9a3"], [0, LOSS]]) if (m[j]) { a -= m[j] * k; o += `<rect x="${a.toFixed(1)}" y="${yb}" width="${(m[j] * k).toFixed(1)}" height="14" fill="${f}" stroke="#000"/>`; }
        a = zero; for (const [j, f] of [[3, "#9fd0d1"], [4, GAIN]]) if (m[j]) { o += `<rect x="${a.toFixed(1)}" y="${yb}" width="${(m[j] * k).toFixed(1)}" height="14" fill="${f}" stroke="#000"/>`; a += m[j] * k; }
        o += `<path d="M${zero.toFixed(1)} ${yb - 3}v20" stroke="#000"/><text x="${x0}" y="${yb + 30}">Heat ${sgn(r.t.heat - tr.heat)} h, cold ${sgn(r.t.cold - tr.cold)} h</text>`;
      }
      rows += `<g class="ms" role="button" tabindex="0" aria-pressed="${mine}" aria-label="${esc(`${it.name}: ${r.same ? "as compared" : `${sgn(d)} acceptable hours`}`)}" data-hx="${lab}" data-k="${i}" data-c="${r.p}" data-v="${r.v}">${o}</g>`; y += RH;
    });
    for (let v = -Math.floor(L / step) * step; v <= G1; v += step) { const x = zero + v * k; if (v && (x < x0 + 12 || x > W - 14)) continue; grid += `<text x="${x.toFixed(1)}" y="12" text-anchor="middle">${v ? N0(Math.abs(v)) : 0}</text><path d="M${x.toFixed(1)} 17v${v ? 5 : 7}" stroke="#000"/>`; }
    return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="What each measure changes">${grid}<path d="M${x0} 17H${W - 1}" stroke="#000"/>${rows}</svg>`;
  }
  function renderMeasures() {
    const A = st.A, R = st.R, c = st.cur, ci = A.idx(c.s, c.g, c.w, c.e), isBest = ci === A.best, isPlaza = ci === A.bi, tb = A.tot[A.bi], tc = A.tot[ci], tbest = A.tot[A.best], n = tc.n, x = R.scen[ci], nm = isBest ? "the best combination" : isPlaza ? "the hard plaza" : "your space";
    const alt = (p, v) => { const o = Object.assign({}, c, { [p]: v }), k = A.idx(o.s, o.g, o.w, o.e); return k < 0 ? null : A.tot[k]; };
    const rows = used().map((p) => { const lst = LIST[p](), ref = alt(p, A.base[p]); let ba = null; R.vals[p].forEach((v) => { if (v === c[p]) return; const t = alt(p, v); if (t && (!ba || t.acc > ba.t.acc)) ba = { v, t }; });
      return `<tr><td>${PNAMES[p]}</td><td>${esc(lst[c[p]].name)}</td>${c[p] === A.base[p] ? '<td class="r">as the hard plaza</td><td></td><td></td>' : `<td class="r">${hpc(tc.acc - ref.acc, n)}</td><td class="r">${dhr(tc.heat - ref.heat)}</td><td class="r">${dhr(tc.cold - ref.cold)}</td>`}<td>${ba ? `${esc(lst[ba.v].name)}, ${hpc(ba.t.acc - tc.acc, n)}` : ""}</td><td>${CONF[p][0]}</td></tr>`; }).join("");
    let tm = 0, tmb = 0, nn = 0, tgx = -999, tgxb = -999; const tmk = TM(), b = R.scen[A.bi];
    for (let h = 0; h < 8760; h++) { if (x.tg[h] > tgx) tgx = x.tg[h]; if (b.tg[h] > tgxb) tgxb = b.tg[h]; if (A.hmM[h]) { tm += x[tmk][h]; tmb += b[tmk][h]; nn++; } }
    const ds = deployedShare(ci), C1 = (v) => v.toFixed(1).replace("-", "−"), fig = [["Acceptable hours", N0(tb.acc), N0(tc.acc), COLTIP.acc], ["Share of the hours in use, %", C1(100 * tb.share), C1(100 * tc.share), COLTIP.acc], ["Heat stress, h", N0(tb.heat), N0(tc.heat), COLTIP.heat], ["Cold stress, h", N0(tb.cold), N0(tc.cold), COLTIP.cold],
      ["Mean radiant temperature, °C", C1(tmb / 10 / Math.max(1, nn)), C1(tm / 10 / Math.max(1, nn)), "Mean over the hours in use."], ["Hottest ground, °C", (tgxb / 10).toFixed(0), (tgx / 10).toFixed(0), "Highest hourly ground surface temperature of the year."]].concat(ds != null ? [["Shade deployed, % of the hours", "", (100 * ds).toFixed(0), "Responsive shade: deployed only when it improves comfort."]] : []);
    const gb = gridOf(A.bi), gs = gridOf(ci), gB = gridOf(A.best), maps = [["Hard plaza", heatSvg(gb)]].concat(isPlaza ? [] : [[nm[0].toUpperCase() + nm.slice(1), heatSvg(gs)], ["Change against the hard plaza", heatSvg(gs, true, gb)]]); if (!isBest) maps.push(["Change against the best", heatSvg(gs, true, gB)]);
    const own = st.from === "plaza", W = width(phone() ? 1 : 2), seg = [["plaza", "On the hard plaza"], ["space", "In your space"]].map(([k, t]) => `<button type="button" data-from="${k}" aria-pressed="${st.from === k}">${t}</button>`).join("");
    $("p-measures").innerHTML = head(`The hard plaza is acceptable in <b>${pct(tb.share)}</b> of ${N0(n)} hours in use, the best of ${R.scen.length} combinations in <b>${pct(tbest.share)}</b>. Press a measure to take it into your space.`) +
      cards(drawing({ id: "measures", half: 1, title: "what each measure changes, hours in use a year", csv: 1, gl: "effects", i: own ? null : ci, sub: own ? `Each measure alone, against the ${HARD}.` : "Each option in your space, the other choices unchanged.", pick: `<div class="seg" role="group" aria-label="Start from">${seg}</div>`,
          body: measuresSvg(W) + `<div class="legend">${CHG_LEG.filter((q) => q[2] !== "unchanged").map(([col, , t]) => `<span><i style="background:${col}"></i>${t[0].toUpperCase() + t.slice(1)}</span>`).join("")}</div><div class="legend"><span><i style="background:#000"></i>Your choice</span><span><i class="k-rec"></i>In the best combination</span></div><p class="note">At the right: change in acceptable hours. Heat, cold: change in hours of heat and cold stress.</p>` }) +
        drawing({ id: "space2", half: 1, title: nm, i: ci, gl: "matrix", pick: `<button type="button" class="btn" data-set="plaza"${isPlaza ? " disabled" : ""}>Hard plaza</button><button type="button" class="btn" data-set="best"${isBest ? " disabled" : ""}>Best combination</button>`,
          body: spaceSvg(x) + `<table class="t figs2"><tbody><tr><th></th><th class="r">Hard plaza</th><th class="r">${isPlaza ? "" : nm[0].toUpperCase() + nm.slice(1)}</th></tr>${fig.map(([t, p, v, h]) => `<tr data-tip="${esc(h)}"><td>${t}</td><td class="r">${p}</td><td class="r">${isPlaza ? "" : `<b>${v}</b>`}</td></tr>`).join("")}</tbody></table>${isBest || isPlaza ? "" : `<p class="note">Number ${A.order.indexOf(ci) + 1} of ${R.scen.length} combinations${tbest.share - tc.share <= st.T1 / 100 ? ", about as good as the best" : ""}.</p>`}` }) + seasonDrawing(ci, "season2") +
        drawing({ id: "maps", title: "mean UTCI by month and hour, °C", gl: "carpets", i: ci, body: `<div class="${maps.length > 3 ? "g4" : "g3"} maps">${maps.map(([t, v]) => `<div><h4>${t}</h4>${v}</div>`).join("")}</div>${classLegend("Faded: not in use")}${isPlaza ? "" : `<div class="legend"><span>Change in acceptable hours:</span>${CHG_LEG.filter((q) => q[2] !== "unchanged").filter((q, k) => k === 0 || k === 3).map(([col], k) => `<span><i style="background:${col}"></i>${k ? "fewer" : "more"}</span>`).join("")}</div>`}` }) +
        drawing({ id: "effect", title: `what each choice brings in ${nm}`, csv: 1, gl: "recs", i: ci, sub: `Each choice against the same combination with that one choice as in the hard plaza, in hours and in % of ${N0(n)} hours in use.`,
          body: `<div class="tscroll"><table class="t"><tbody><tr><th>Choice</th><th>Shown</th><th class="r">Acceptable</th><th class="r">Heat stress</th><th class="r">Cold stress</th><th>Best other option</th><th>Confidence</th></tr>${rows}</tbody></table></div>` }));
    const root = $("p-measures"), pin = () => { const o = st.cur; st.curPinned = A.idx(o.s, o.g, o.w, o.e) !== A.best; tipHide(); keep(); };
    root.querySelectorAll(".ms").forEach((el) => { const go = () => { st.cur[el.dataset.c] = +el.dataset.v; const q = `.ms[data-c="${el.dataset.c}"][data-v="${el.dataset.v}"]`; pin(); const f = $("p-measures").querySelector(q); if (f) f.focus({ preventScroll: true }); }; el.onclick = go; el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }; });
    root.querySelectorAll("[data-from]").forEach((b) => { b.onclick = () => { st.from = b.dataset.from; keep(); }; });
    root.querySelectorAll("[data-set]").forEach((b) => { b.onclick = () => { const o = b.dataset.set === "best" ? R.scen[A.best] : A.base; st.cur = { s: o.s, g: o.g, w: o.w, e: o.e }; pin(); }; });
    CSV.measures = () => { const ref = own ? A.base : c, ri = A.idx(ref.s, ref.g, ref.w, ref.e), tr = A.tot[ri], L = ["choice,option,became_acceptable_h,improved_h,unchanged_h,worse_h,became_unacceptable_h,acceptable_change_h,heat_change_h,cold_change_h"];
      used().forEach((p) => R.vals[p].forEach((v) => { const o = { s: ref.s, g: ref.g, w: ref.w, e: ref.e, [p]: v }, i = A.idx(o.s, o.g, o.w, o.e); if (i < 0) return; const m = changes(i, ri), t = A.tot[i]; L.push([PNAMES[p], `"${LIST[p]()[v].name}"`, m[4], m[3], m[2], m[1], m[0], t.acc - tr.acc, t.heat - tr.heat, t.cold - tr.cold].join(",")); })); return L.join("\n"); };
  }
  const keep = () => { const y = window.scrollY; show(); window.scrollTo(0, y); };

  // colours: the ten classes of UTCI as in Clima Macro; green and red for change
  const UC = K.UTCI_COLORS, GAIN = "#1f8c8f", LOSS = "#cb3a2e";
  const CLASS_LEG = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => [k, k === 5 ? "No thermal stress, 9 to 26" : MA.CATS[k].replace(" stress", "") + ", " + ["", "−40 to −27", "−27 to −13", "−13 to 0", "0 to 9", "", "26 to 32", "32 to 38", "38 to 46", "above 46"][k]]);
  const CHG_LEG = [[GAIN, 1, "became acceptable"], ["#9fd0d1", 1, "improved, still stressed"], ["#f0f0f0", 1, "unchanged"], ["#e9a9a3", 1, "worse"], [LOSS, 1, "became unacceptable"]];
  const classLegend = (more) => `<div class="legend">${CLASS_LEG.map(([k, t]) => `<span><i style="background:${UC[k]}"></i>${t}</span>`).join("")}${more ? `<span>${more}</span>` : ""}</div>`;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const pale = (h, a) => "#" + rgb(h).map((v) => Math.round(255 + a * (v - 255)).toString(16).padStart(2, "0")).join("");
  function heatSvg(g, base, gb) { // months across, hours down, as in the year plates
    const W = 288, x0 = 32, cw = 21, ch = 7, y0 = 4, H = y0 + 24 * ch + 20;
    const id = hx((k) => { k = +k; const m = Math.floor(k / 24), h = k % 24, occ = g.occ[k] > 0, hd = `<b>${MONTHS[m]}, ${h}:00 to ${h + 1}:00</b>${occ ? "" : " (not in use)"}`;
      if (base) return `${hd}<br>Acceptable: ${isNaN(gb.share[k]) ? "–" : pct(gb.share[k])} → ${isNaN(g.share[k]) ? "–" : pct(g.share[k])} of the hours in use<br>Mean UTCI ${gb.mean[k].toFixed(1)} → ${g.mean[k].toFixed(1)} °C`;
      return `${hd}<br>Mean UTCI ${g.mean[k].toFixed(1)} °C, ${MA.CATS[MA.cat(g.mean[k])].toLowerCase()}${occ ? `<br>Acceptable in ${g.acc[k]} of ${g.occ[k]} hours in use` : ""}`; });
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
    for (let m = 0; m < 12; m++) { s += `<text x="${x0 + m * cw + cw / 2}" y="${H - 4}" text-anchor="middle">${"JFMAMJJASOND"[m]}</text>`;
      for (let h = 0; h < 24; h++) { const k = m * 24 + h, occ = g.occ[k] > 0; let f;
        if (base) { const d = g.share[k] - gb.share[k]; f = !occ ? "#ffffff" : Math.abs(d) < 0.02 ? "#f0f0f0" : pale(d > 0 ? GAIN : LOSS, Math.min(1, 0.25 + Math.abs(d))); } else f = occ ? UC[MA.cat(g.mean[k])] : pale(UC[MA.cat(g.mean[k])], 0.25);
        s += `<rect data-hx="${id}" data-k="${k}" x="${x0 + m * cw}" y="${y0 + h * ch}" width="${cw}" height="${ch}" fill="${f}"/>`; } }
    [0, 6, 12, 18, 24].forEach((h) => { s += `<text x="${x0 - 5}" y="${y0 + h * ch + (h === 0 ? 8 : 4)}" text-anchor="end">${h}h</text>`; });
    return s + `<rect x="${x0}" y="${y0}" width="${12 * cw}" height="${24 * ch}" fill="none" stroke="#000"/></svg>`;
  }
  const grids = {};
  function gridOf(i) { const key = [i, st.A.F, st.P.h0, st.P.h1, st.P.weekdays, st.P.months.join("")].join("|"); if (!grids[key]) grids[key] = MA.grid(st.R.scen[i][st.A.F], st.A.hmM); return grids[key]; }

  // ------------------------------------------------------------ sheet 3: every hour of the year
  const VARS = { utci: "UTCI", tmrt: "Mean radiant temperature", ta: "Air temperature", tg: "Ground surface temperature" };
  const CHG = { 2: "became acceptable", 1: "improved, still stressed", 0: "unchanged", "-1": "worse", "-2": "became unacceptable" };
  const shownIdx = () => { const c = st.cur; return st.A.idx(c.s, c.g, c.w, c.e); };
  function renderYear() {
    const A = st.A, R = st.R, ci = shownIdx(), x = R.scen[ci], b = R.scen[A.bi], F = A.F, tmk = TM(), v = st.cvar, u = Float32Array.from(x[F], (q) => q / 10), ub = Float32Array.from(b[F], (q) => q / 10);
    const vals = v === "utci" ? u : v === "ta" ? Float32Array.from(R.c.ta) : Float32Array.from(v === "tmrt" ? x[tmk] : x.tg, (q) => q / 10), sc = K.scale({ ramp: "temp", own: true, key: "" }), occ = (i) => A.hmM[i], f = (h, i) => (occ(i) ? h : pale(h, 0.3));
    const tipH = (i) => { const d = new Date(Date.UTC(2023, 0, 1 + MC.DAY[i])), h = MC.HOUR[i]; return `<b>${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${h}:00 to ${h + 1}:00</b>${occ(i) ? "" : " (not in use)"}<br>UTCI ${u[i].toFixed(1)} °C, ${MA.CATS[MA.cat(u[i])].toLowerCase()}<br>Hard plaza ${ub[i].toFixed(1)} °C, ${CHG[MA.change(ub[i], u[i])]}<br>Mean radiant ${(x[tmk][i] / 10).toFixed(1)} °C, air ${R.c.ta[i].toFixed(1)} °C, ground ${(x.tg[i] / 10).toFixed(1)} °C${x.v ? `<br>Wind at 10 m ${(x.v[i] / 10).toFixed(1)} m/s` : ""}${x.deployed ? `<br>Shade ${(st.P.seated ? x.deployedS : x.deployed)[i] ? "deployed" : "open"}` : ""}`.replace(/-(\d)/g, "−$1"); };
    const plate = (o) => K.carpet(Object.assign({ tip: tipH }, o));
    const one = v === "utci" ? plate({ vals: u, colorOf: (q, i) => f(UC[MA.cat(q)], i) }) + classLegend("Faded: not in use") : plate({ vals, colorOf: (q, i) => f(sc.color(q), i) }) + '<p class="note">Faded: not in use.</p>';
    const cc = { 2: 0, 1: 1, 0: 2, "-1": 3, "-2": 4 }, chg = plate({ vals: u, colorOf: (q, i) => f(CHG_LEG[cc[MA.change(ub[i], q)]][0], i) }) + `<div class="legend">${CHG_LEG.map(([c, , t]) => `<span><i style="background:${c}"></i>${t[0].toUpperCase() + t.slice(1)}</span>`).join("")}<span>Faded: not in use</span></div>`;
    const plaza = plate({ vals: ub, colorOf: (q, i) => f(UC[MA.cat(q)], i) }) + classLegend("Faded: not in use");
    $("p-year").innerHTML = head("Each column is a day, each row an hour. The plates show the space of the sheet Measures.") + cards(
      drawing({ id: "plate", title: VARS[v] + ", °C", gl: "carpets", csv: 1, i: ci, scale: v === "utci" ? "" : K.scaleBar(sc, "°C", Math.min(K.curW, 520)), body: one, pick: `<select id="cvar" aria-label="Variable">${Object.keys(VARS).map((k) => `<option value="${k}"${k === v ? " selected" : ""}>${VARS[k]}</option>`).join("")}</select>` }) +
      drawing({ id: "plaza", title: "UTCI on the hard plaza, °C", gl: "reading", csv: 1, body: plaza }) + drawing({ id: "change", title: "change against the hard plaza", gl: "carpets", csv: 1, i: ci, body: chg }));
    $("cvar").onchange = () => { st.cvar = $("cvar").value; keep(); };
    CSV.plate = CSV.plaza = CSV.change = () => { const c = R.c, rows = ["month,day,hour,in_use,air_C,rh_pct,tmrt_C,wind10_ms,ground_C,utci_C,utci_plaza_C"]; for (let k = 0; k < 8760; k++) rows.push([MC.MONTH[k] + 1, MC.DAY[k] + 1, MC.HOUR[k], A.hmM[k], c.ta[k].toFixed(1), c.rh[k].toFixed(0), (x[tmk][k] / 10).toFixed(1), x.v ? (x.v[k] / 10).toFixed(1) : "", (x.tg[k] / 10).toFixed(1), u[k].toFixed(1), ub[k].toFixed(1)].join(",")); return rows.join("\n"); };
  }

  // ------------------------------------------------------------ sheet 4: months and an average day
  function renderMonth() {
    const A = st.A, R = st.R, ci = shownIdx(), x = R.scen[ci], b = R.scen[A.bi], nm = ci === A.best ? "Best combination" : "Your combination";
    $("p-month").innerHTML = head("How the hours in use divide into the classes of thermal stress, and how one day runs, in the space of the sheet Measures.") + cards(
      drawing({ id: "months", title: "hours in use by class of thermal stress, %", gl: "utci", i: ci, body: monthSvg(A.mo[A.bi], A.mo[ci], st.cmpPlaza) + classLegend(st.cmpPlaza ? `Left bar: hard plaza. Right bar: ${nm.toLowerCase()}, its acceptable share below` : "Below each bar: acceptable share"), pick: `<label class="chk note"><input type="checkbox" id="cmpP"${st.cmpPlaza ? " checked" : ""}> Hard plaza beside it</label>` }) +
      drawing({ id: "day", title: `average day in ${MONTHS[st.detMonth]}, °C`, gl: "detail", i: ci, body: dayChart(x, b, st.detMonth, nm), pick: `<select id="dmon" aria-label="Month">${MONTHS.map((m, k) => `<option value="${k}"${k === st.detMonth ? " selected" : ""}>${m}</option>`).join("")}</select>` }));
    $("cmpP").onchange = () => { st.cmpPlaza = $("cmpP").checked; keep(); }; $("dmon").onchange = () => { st.detMonth = +$("dmon").value; keep(); };
  }
  function monthSvg(mb, ms, two) {
    const W = K.curW, H = 300, x0 = 36, y0 = 20, ph = 220, gw = (W - x0 - 1) / 12, bw = two ? gw * 0.4 : gw * 0.7;
    const id = hx((k) => { const [m, w] = k.split(",").map(Number), o = w ? ms : mb, n = o.n[m]; if (!n) return `<b>${MONTHS[m]}</b><br>Not in use.`; const L = []; for (let c = 9; c >= 0; c--) { const v = o.cls[m * 10 + c]; if (v) L.push(`${MA.CATS[c]}: ${v} h, ${pct(v / n)}`); } return `<b>${MONTHS[m]}, ${w ? "this combination" : "hard plaza"}</b><br>${n} hours in use<br>${L.join("<br>")}`; });
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of the hours in use in each class, by month"><text x="${x0}" y="12">%</text>`;
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => { const y = y0 + ph * (1 - v); s += `<path d="M${x0} ${y}H${W - 1}" stroke="#c8c8c8"/><text x="${x0 - 6}" y="${y + 4}" text-anchor="end">${v * 100}</text>`; });
    const bar = (m, o, x, w) => { const n = o.n[m]; if (!n) return ""; let y = y0 + ph, r = `<g data-hx="${id}" data-k="${m},${w}">`; for (let c = 0; c < 10; c++) { const v = o.cls[m * 10 + c]; if (!v) continue; const hh = ph * v / n; y -= hh; r += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${hh.toFixed(1)}" fill="${UC[c]}"/>`; } return r + `<rect x="${x.toFixed(1)}" y="${y0}" width="${bw.toFixed(1)}" height="${ph}" fill="none" stroke="#000"/></g>`; };
    for (let m = 0; m < 12; m++) { const gx = x0 + m * gw + (two ? gw * 0.08 : (gw - bw) / 2), sx = two ? gx + bw + gw * 0.04 : gx; if (two) s += bar(m, mb, gx, 0); s += bar(m, ms, sx, 1) + `<text x="${x0 + m * gw + gw / 2}" y="${y0 + ph + 18}" text-anchor="middle">${W < 560 ? MA.MON[m][0] : MA.MON[m]}</text>`; if (ms.n[m]) s += `<text x="${sx + bw / 2}" y="${y0 + ph + 36}" text-anchor="middle" class="b">${Math.round(100 * ms.acc[m] / ms.n[m])}</text>`; }
    return s + "</svg>";
  }
  function dayChart(x, b, m, nm) {
    const c = st.R.c, F = st.A.F, tmk = TM(), acc = (f) => { const s = new Float64Array(24), n = new Int32Array(24); for (let i = 0; i < 8760; i++) if (MC.MONTH[i] === m) { s[MC.HOUR[i]] += f(i); n[MC.HOUR[i]]++; } return Array.from(s, (v, h) => v / n[h]); };
    const L = [[acc((i) => x[F][i] / 10), `UTCI, ${nm.toLowerCase()}`, "#000", 3], [acc((i) => b[F][i] / 10), "UTCI, hard plaza", "#000", 1.5, "5 4"], [acc((i) => x[tmk][i] / 10), "Mean radiant temperature", "#e87a2a", 2], [acc((i) => x.tg[i] / 10), "Ground surface", "#6d3714", 2], [acc((i) => c.ta[i]), "Air", "#3f6bbd", 2]];
    const all = [9, 26].concat(...L.map((l) => l[0])), lo = Math.floor(Math.min(...all) / 5) * 5, hi = Math.ceil(Math.max(...all) / 5) * 5, W = K.curW, H = 340, x0 = 36, y0 = 20, pw = W - x0 - 1, ph = 280, X = (h) => x0 + pw * (h + 0.5) / 24, Y = (v) => y0 + ph * (1 - (v - lo) / (hi - lo)), P = st.P;
    const id = hx((h) => { h = +h; return `<b>${MONTHS[m]}, ${h}:00 to ${h + 1}:00, average</b><br>${L.map((l) => `${l[1]}: ${l[0][h].toFixed(1)} °C`).join("<br>")}`; });
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Average day"><rect x="${x0}" y="${Y(26)}" width="${pw}" height="${Y(9) - Y(26)}" fill="${UC[5]}" fill-opacity=".25"/><text x="${x0}" y="12">°C</text>`;
    for (let v = lo; v <= hi; v += hi - lo > 40 ? 10 : 5) s += `<path d="M${x0} ${Y(v)}h${pw}" stroke="#c8c8c8"/><text x="${x0 - 6}" y="${Y(v) + 4}" text-anchor="end">${String(v).replace("-", "−")}</text>`;
    for (let h = 0; h < 24; h++) if (P.h0 < P.h1 ? h >= P.h0 && h < P.h1 : h >= P.h0 || h < P.h1) s += `<rect x="${(x0 + pw * h / 24).toFixed(1)}" y="${y0 + ph}" width="${(pw / 24 + 0.3).toFixed(1)}" height="6" fill="#000"/>`;
    (W < 560 ? [0, 6, 12, 18, 24] : [0, 3, 6, 9, 12, 15, 18, 21, 24]).forEach((h) => { s += `<text x="${x0 + pw * h / 24}" y="${y0 + ph + 22}" text-anchor="${h === 0 ? "start" : h === 24 ? "end" : "middle"}">${String(h).padStart(2, "0")}:00</text>`; });
    L.slice().reverse().forEach((l) => { s += `<polyline fill="none" stroke="${l[2]}" stroke-width="${l[3]}"${l[4] ? ` stroke-dasharray="${l[4]}"` : ""} points="${l[0].map((v, h) => X(h).toFixed(1) + "," + Y(v).toFixed(1)).join(" ")}"/>`; });
    for (let h = 0; h < 24; h++) s += `<rect data-hx="${id}" data-k="${h}" x="${(x0 + pw * h / 24).toFixed(1)}" y="${y0}" width="${(pw / 24).toFixed(1)}" height="${ph}" fill="transparent"/>`;
    return s + `<rect x="${x0}" y="${y0}" width="${pw}" height="${ph}" fill="none" stroke="#000"/></svg><div class="lines">${L.map((l) => `<div><svg width="32" height="12" viewBox="0 0 32 12"><path d="M0 6h32" stroke="${l[2]}" stroke-width="${l[3]}"${l[4] ? ` stroke-dasharray="${l[4]}"` : ""}/></svg> ${esc(l[1])}</div>`).join("")}</div><div class="legend">${L.slice(2).map((l) => `<span><i style="background:${l[2]}"></i>${esc(l[1])}</span>`).join("")}<span><i style="background:#000"></i>${esc(L[0][1])}</span><span><i style="background:#fff"></i>UTCI, hard plaza (dashed)</span><span><i style="background:${pale(UC[5], 0.25)}"></i>No thermal stress, 9 to 26</span></div><p class="note">The black bar under the chart marks the hours in use.</p>`;
  }

  // ------------------------------------------------------------ sheet 5: all combinations
  const COLTIP = { rank: "Rank by acceptable hours, for the chosen use and months.", s: "Shading.", g: "Ground surface.", w: "Wind exposure.", e: "Enclosure.",
    acc: "Share of the hours in use with UTCI between 9 and 26 °C.", d: "Difference from the hard plaza, in points of the hours in use.", heat: "Hours in use with UTCI above 26 °C.",
    h32: "Hours in use with UTCI above 32 °C: strong heat stress or worse.", h38: "Hours in use with UTCI above 38 °C: very strong heat stress or worse.", cold: "Hours in use with UTCI below 9 °C.", mean: "Mean UTCI over the hours in use." };
  function renderScen() {
    const A = st.A, R = st.R, enc = multiE(), tb = A.tot[A.bi], NUM = ["rank", "acc", "d", "heat", "h32", "h38", "cold", "mean"];
    const cols = [["rank", "No."], ["s", "Shading"], ["g", "Ground"], ["w", "Wind"]].concat(enc ? [["e", "Enclosure"]] : []).concat([["acc", "Acceptable, %"], ["d", "Against plaza"], ["heat", "Heat, h"], ["h32", "Above 32 °C, h"], ["h38", "Above 38 °C, h"], ["cold", "Cold, h"], ["mean", "Mean UTCI, °C"]]);
    let rows = R.scen.map((x, i) => ({ i, x, t: A.tot[i], rank: A.order.indexOf(i) + 1 }));
    Object.keys(st.filt).forEach((k) => { if (st.filt[k] !== "") rows = rows.filter((r) => r.x[k] === +st.filt[k]); });
    const val = (r, k) => k === "rank" ? r.rank : k === "acc" || k === "d" ? r.t.share : k === "mean" ? r.t.mean : k in r.t ? r.t[k] : r.x[k];
    rows.sort((a, b) => st.sort.d * (val(a, st.sort.k) - val(b, st.sort.k)) || a.rank - b.rank);
    const shown = st.showAll ? rows : rows.slice(0, 40), cur = shownIdx();
    const fsel = (k) => `<select data-f="${k}" aria-label="${PNAMES[k]}"><option value="">${PNAMES[k]}: all</option>${R.vals[k].map((v) => `<option value="${v}"${String(st.filt[k]) === String(v) ? " selected" : ""}>${LIST[k]()[v].name}</option>`).join("")}</select>`;
    const cells = (r) => [r.rank, SH()[r.x.s].name, GR()[r.x.g].name, WI()[r.x.w].name].concat(enc ? [EN()[r.x.e].name] : []).concat([(100 * r.t.share).toFixed(1), r.i === A.bi ? "the plaza" : sgn(100 * (r.t.share - tb.share), 1), N0(r.t.heat), N0(r.t.h32), N0(r.t.h38), N0(r.t.cold), r.t.mean.toFixed(1).replace("-", "−")]);
    const flt = Object.keys(st.filt).filter((k) => st.filt[k] !== "").map((k) => LIST[k]()[+st.filt[k]].name.toLowerCase());
    $("p-all").innerHTML = head("Press a row to see it on the other sheets, a heading to sort.") + cards(drawing({ id: "all", title: `${shown.length < rows.length ? `the first ${shown.length} of ` : ""}${rows.length} combinations`, csv: 1, gl: "allscen",
      sub: `Hard plaza: ${pct(tb.share)} acceptable.${flt.length ? ` Only: ${flt.join(", ")}.` : ""}`, pick: used().map(fsel).join(""),
      body: `<div class="tscroll"><table class="t scen"><tbody><tr>${cols.map(([k, t]) => `<th class="sort${NUM.includes(k) ? " r" : ""}" data-k="${k}" data-tip="${esc(COLTIP[k])}"${st.sort.k === k ? ` aria-sort="${st.sort.d > 0 ? "ascending" : "descending"}"` : ""}>${t}${st.sort.k === k ? (st.sort.d > 0 ? " ↑" : " ↓") : ""}</th>`).join("")}</tr>${shown.map((r) => `<tr class="click${r.i === cur ? " on" : ""}" tabindex="0" data-i="${r.i}">${cells(r).map((v, k) => `<td${NUM.includes(cols[k][0]) ? ' class="r"' : ""}>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${rows.length > 40 ? `<button type="button" class="link more" id="showall">${st.showAll ? "Show the first 40" : `Show all ${rows.length}`}</button>` : ""}` }));
    const root = $("p-all");
    root.querySelectorAll("th.sort").forEach((th) => { th.onclick = () => { const k = th.dataset.k; st.sort = { k, d: st.sort.k === k ? -st.sort.d : (["rank", "heat", "h32", "h38", "cold"].includes(k) ? 1 : -1) }; keep(); }; });
    root.querySelectorAll("[data-f]").forEach((s) => { s.onchange = () => { st.filt[s.dataset.f] = s.value; keep(); }; });
    root.querySelectorAll("tr.click").forEach((tr) => { const go = () => { const x = R.scen[+tr.dataset.i]; st.cur = { s: x.s, g: x.g, w: x.w, e: x.e }; st.curPinned = x !== R.scen[A.best]; showTab("measures", true); }; tr.onclick = go; tr.onkeydown = (e) => { if (e.key === "Enter") go(); }; });
    if ($("showall")) $("showall").onclick = () => { st.showAll = !st.showAll; keep(); };
    CSV.all = () => [cols.map((c) => `"${c[1]}"`).join(",")].concat(rows.map((r) => cells(r).map((v) => `"${String(v).replace(/−/g, "-").replace(/(\d),(\d)/g, "$1$2")}"`).join(","))).join("\n");
  }

  // ------------------------------------------------------------ on the same sheet: average effects
  function renderAllScen() { renderScen(); renderEff(); }
  function renderEff() {
    const A = st.A, all = []; A.params.forEach((p) => A.main[p.key].forEach((m) => { all.push(Math.abs(m.year)); m.seasons.forEach((v) => all.push(Math.abs(v))); }));
    const mx = Math.max(5, ...all), ref = { s: SH()[0].name, g: GR()[A.base.g].name, w: WI()[0].name, e: EN()[0].name };
    const bar = (v) => { const w = 28 * Math.min(1, Math.abs(v) / mx); return `<svg width="108" height="16" viewBox="0 0 108 16"><text x="44" y="12" text-anchor="end">${sgn(v, 1)}</text><path d="M80.5 0v16" stroke="#000"/><rect x="${v >= 0 ? 80.5 : (80.5 - w).toFixed(1)}" y="3" width="${w.toFixed(1)}" height="10" fill="${v >= 0 ? GAIN : LOSS}"/></svg>`; };
    const rows = A.params.map((p) => `<tr class="grp"><td>${PNAMES[p.key]}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>` + A.main[p.key].map((m) => { const it = p.list()[m.v];
      return m.v === A.base[p.key] ? `<tr><td>${esc(it.name)}</td><td>reference</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>` : `<tr><td data-tip="${esc(TOGTIP[p.key](it))}">${esc(it.name)}</td><td>${bar(m.year)}</td>${m.seasons.map((v) => `<td>${bar(v)}</td>`).join("")}<td class="r">${sgn(m.heat)}</td><td class="r">${sgn(m.cold)}</td></tr>`; }).join("")).join("");
    $("p-all").querySelector(".cards").insertAdjacentHTML("beforeend", drawing({ id: "eff", title: "average effect of each option on acceptable hours, points", csv: 1, gl: "effects",
      sub: `The mean over every combination of the other choices, which hides how choices act together: a tree adds little where a canopy already shades the spot. Percentage points of the hours in use, against ${A.params.map((p) => ref[p.key].toLowerCase()).join(", ")}. Last two columns: change in hours of heat and cold stress.`,
      body: `<div class="tscroll"><table class="t"><tbody><tr><th>Option</th><th>Chosen months</th>${MA.SEASONS.map((s) => `<th>${s.name}</th>`).join("")}<th class="r">Heat, h</th><th class="r">Cold, h</th></tr>${rows}</tbody></table></div><div class="legend"><span><i style="background:${GAIN}"></i>More acceptable hours</span><span><i style="background:${LOSS}"></i>Fewer</span></div>` }));
  }

  // values under the pointer, for the plates of the year
  document.addEventListener("pointermove", (e) => {
    const v = e.target.closest && e.target.closest("svg[data-hov]"); if (!v) return; const r = v.getBoundingClientRect(), vb = v.viewBox.baseVal, h = K.hov[v.dataset.hov] && K.hov[v.dataset.hov]((e.clientX - r.left) * vb.width / r.width, (e.clientY - r.top) * vb.height / r.height);
    if (h) tipAt(h, e.clientX, e.clientY); else tipHide();
  });
  let rw = innerWidth; addEventListener("resize", () => { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(st.rt); st.rt = setTimeout(() => { if (st.A) keep(); }, 200); });

  // ------------------------------------------------------------ start: run the first city so the page opens with results
  initControls();
  { const h = location.hash.slice(1); showTab(tabOf(h) || "measures"); }
  addEventListener("hashchange", () => { const h = tabOf(location.hash.slice(1)); if (h && h !== st.tab) showTab(h); });
  window.MicroClima = { st, run, analyse: () => st.A, openGuide };
  setTimeout(run, 30);
})();
