/* Clima Morph: page logic. The modifiers are the shared core's (ClimaMods.prepWeather); the file is written by epwout.js. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const C = window.Clima, Mods = window.ClimaMods, X = window.ClimaMorph, K = window.K, U = K.U;
  const VERSION = (document.documentElement.dataset.release || "").trim(); // the release, written by shared/addbar.py
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const SAMPLES = [ // the files bundled with Macro Clima
    ["DEU_BE_Berlin-Tegel.AP.103820_TMYx.epw.txt", "Berlin-Tegel Airport, Germany"], ["GBR_ENG_London.Wea.Ctr-St.James.Park.037700_TMYx.epw.txt", "London St James's Park, UK"],
    ["ESP_MD_Madrid.WS.082200_TMYx.epw.txt", "Madrid, Spain"], ["ITA_LZ_Rome.162400_TMYx.epw.txt", "Rome, Italy"], ["RUS_MOS_Moscow-Bibirevo.276120_TMYx.epw.txt", "Moscow-Bibirevo, Russia"],
    ["EGY_QH_Cairo.Intl.AP.623660_TMYx.epw.txt", "Cairo International Airport, Egypt"], ["ARE_DU_Dubai.Intl.AP.411940_TMYx.epw.txt", "Dubai International Airport, UAE"],
    ["IND_MH_Mumbai-Shivaji.Intl.AP.430030_TMYx.epw.txt", "Mumbai Airport, India"], ["SGP_SG_Singapore-Changi.Intl.AP.486980_Custom.epw.txt", "Singapore Changi Airport"],
    ["CHN_SH_Shanghai-Hongqiao.Intl.AP.583670_TMYx.epw.txt", "Shanghai Hongqiao Airport, China"], ["MEX_CMX_Ciudad.Mexico.Central.766800_TMYx.epw.txt", "Mexico City Central, Mexico"]];
  const STRIP = [0, 1, 3, 4, 2, 5, 6, 7, 8, 9, 10]; // the year plates of Macro Clima, in its order
  const PRESETS = Mods.UHI_PRESETS;
  const CAN = Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, p.canopy]));
  const st = { level: 0, ctx: "off", svf: 0.6, fveg: 0.2, can: 10 };
  let src = null, R = null; // source { text, name }, result of the last morph
  const f1 = (v, d = 1) => { const s = (+v).toFixed(d); return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s; };
  const sg = (v, d = 1) => (v > 0.0499 ? "+" : "") + f1(v, d);

  // a value and its unit in the chosen units; d: decimals in SI
  const dec = (unit, d) => d + (U.c(unit) ? U.c(unit)[3] : 0), show = (v, unit, d = 1) => f1(U.v(v, unit), dec(unit, d)), showD = (v, unit, d = 1) => sg(U.v(v, unit), dec(unit, d));

  /* ---------------- settings in the address ---------------- */
  function readHash() {
    const q = new URLSearchParams(location.hash.slice(1));
    const L = +q.get("fut"); if ([0, 1.5, 2, 3].includes(L)) st.level = L;
    const c = q.get("ctx"); if (c && (c === "off" || c === "custom" || PRESETS[c])) st.ctx = c;
    if (PRESETS[st.ctx]) { st.svf = PRESETS[st.ctx].svf; st.fveg = PRESETS[st.ctx].fveg; st.can = CAN[st.ctx]; }
    const cn = q.get("can"); if (cn !== null && +cn >= 0 && +cn <= 80) st.can = +cn;
    if (st.ctx === "custom") { const s = +q.get("svf"), v = +q.get("veg"); if (s >= 0.2 && s <= 1) st.svf = s; if (v >= 0 && v <= 0.8) st.fveg = v; }
  }
  function writeHash() {
    const q = new URLSearchParams(); if (st.level) q.set("fut", st.level); if (st.ctx !== "off") q.set("ctx", st.ctx);
    if (st.ctx === "custom") { q.set("svf", st.svf.toFixed(2)); q.set("veg", st.fveg.toFixed(2)); }
    if (st.ctx !== "off" && st.can !== CAN[st.ctx]) q.set("can", st.can);
    history.replaceState(null, "", location.pathname + location.search + (q.toString() ? "#" + q.toString() : ""));
  }

  /* ---------------- loading ---------------- */
  const showErr = (m) => { const e = $("loaderr"); e.textContent = m; e.hidden = !m; };
  async function loadFile(file) {
    showErr(""); $("wxinfo").textContent = `Reading ${file.name}`;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (/\.zip$/i.test(file.name) || (buf[0] === 0x50 && buf[1] === 0x4b)) {
        const z = window.fflate.unzipSync(buf), k = Object.keys(z).find((n) => /\.epw$/i.test(n));
        if (!k) { showErr("The ZIP holds no EPW file."); $("wxinfo").textContent = ""; return; }
        setSource(new TextDecoder("windows-1252").decode(z[k]), k.split("/").pop());
      } else setSource(new TextDecoder("windows-1252").decode(buf), file.name);
    } catch (e) { showErr("The file could not be read: " + e.message); $("wxinfo").textContent = ""; }
  }
  async function loadSample(i) {
    const [url] = SAMPLES[i]; $("wxinfo").textContent = "Loading the sample";
    const r = await fetch("../macro/data/epw/" + url); setSource(await r.text(), url.replace(/\.txt$/, ""));
  }
  function setSource(text, name) {
    let W; try { W = C.parseEPW(text, name); } catch (e) { showErr(e.message); $("wxinfo").textContent = ""; return; }
    src = { text, name, mi: Mods.morphedInfo(W.meta.comments) }; run();
    const f = document.querySelector("#aside.folded .foldbtn"); if (f && innerWidth <= 900 && R && !R.changed) f.click(); // on a phone the next step is in the settings
  }

  /* ---------------- run ---------------- */
  function run() {
    if (src && src.mi) { if (src.mi.fut) st.level = 0; if (src.mi.heat) st.ctx = "off"; } // already in the file
    syncControls(); writeHash();
    if (!src) return;
    try {
      R = X.morph(src.text, src.name, { level: st.level, uhi: st.ctx === "off" ? null : { svf: st.svf, fveg: st.fveg, canopy: st.can, key: st.ctx }, version: VERSION },
        { Clima: C, Mods, future: window.CLIMA_FUTURE, regions: window.CLIMA_REGIONS });
    } catch (e) { showErr(e.message); R = null; return; }
    showErr(""); notes(); view(true); render();
  }
  function notes() {
    const m = R.W0.meta, t = R.W0.dbt; let a = 0; for (let i = 0; i < t.length; i++) a += t[i];
    $("wxinfo").innerHTML = `<b>${esc(src.name)}</b><br>${esc([m.city, m.country].filter(Boolean).join(", "))}; ${m.lat.toFixed(2)}°, ${m.lon.toFixed(2)}°; mean ${show(a / t.length, "°C")} ${U.lab("°C")}` + (src.mi ? `<br><span class="warn">${U.text(esc(src.mi.note))}</span>` : "");
    const fn = [];
    if (R.region) fn.push(`IPCC region: ${esc(Mods.regName(R.region))} (${R.region.id}). Change measured from the file's years${R.years.known ? ` (${R.years.from} to ${R.years.to})` : ""}.`);
    if (!R.years.known) fn.push(`<span class="warn">The file does not state its years; they are taken to centre on 2010.</span>`);
    if (R.fut) fn.push(`Applied: ${f1(R.dAnn)} K on average over the year, ${f1(Math.min(...R.fut.dT))} to ${f1(Math.max(...R.fut.dT))} K by month.`);
    for (const n of R.notes) fn.push(`<span class="warn">${esc(n)}</span>`);
    $("futnote").innerHTML = U.text(fn.map((x) => `<span>${x}</span>`).join(""));
    const un = [];
    if (R.uhi) {
      un.push(`Heat island factor ${R.uhi.factor.toFixed(2)} (2 − sky view factor − vegetation fraction). Estimated heat island: ${f1(R.uhi.nightMean)} K on average with the sun down, up to ${f1(R.uhi.max)} K.`);
      un.push(R.canopy ? `Tree canopy ${st.can} %: the air is up to ${f1(R.canopy.max, 2)} K cooler by day, ${m.lat < 0 ? "October to April" : "April to October"}.` : `Tree canopy ${st.can} %: below 40 %, so it does not cool the air.`);
      if (!Mods.isNWEurope(m.lat, m.lon)) un.push(`<span class="warn">The model was calibrated on cities in north-western Europe. For this location the estimate is indicative.</span>`);
      if (st.svf < 0.2 || st.svf > 0.9 || st.fveg > 0.4) un.push(`<span class="warn">These settings lie outside the calibration range (sky view factor 0.2 to 0.9, vegetation up to 0.4).</span>`);
      if (!Mods.AIRPORT.test(`${src.name} ${m.city}`)) un.push(`<span class="warn">This station's name does not mark it as an airport. If it stands in a built-up area, its data already hold part of the heat island, and this estimate adds it again.</span>`);
    }
    $("uhinote").innerHTML = U.text(un.map((x) => `<span>${x}</span>`).join(""));
    $("dlBtn").disabled = !R.changed; $("act").classList.toggle("done", !R.changed);
    $("dlnote").innerHTML = R.changed ? `File name: <code>${esc(R.fileName)}</code>` : src.mi && src.mi.fut && src.mi.heat ? "This file is already morphed; there is nothing to add." : "Choose a future climate, an urban context or both. As recorded and present, the file would not change.";
  }
  function syncControls() {
    for (const b of document.querySelectorAll("#futSeg button")) { b.setAttribute("aria-pressed", +b.dataset.v === st.level); b.disabled = !!(src && src.mi && src.mi.fut) && b.dataset.v !== "0"; }
    for (const b of document.querySelectorAll("#uhiSeg button")) { b.setAttribute("aria-pressed", b.dataset.v === st.ctx); b.disabled = !!(src && src.mi && src.mi.heat) && b.dataset.v !== "off"; }
    const off = st.ctx === "off"; $("uhioff").hidden = !off || !!(src && src.mi && src.mi.heat); for (const k of ["svf", "fveg", "can"]) $(k).disabled = off; $("uhibox").classList.toggle("off", off);
    $("svf").value = st.svf; $("svfo").textContent = off ? "–" : st.svf.toFixed(2); $("fveg").value = st.fveg; $("fvego").textContent = off ? "–" : st.fveg.toFixed(2); $("can").value = st.can; $("cano").textContent = off ? "–" : st.can + " %";
    if (!src) { $("dlBtn").disabled = true; $("act").classList.add("done"); }
  }

  /* ---------------- results ---------------- */
  const view = (on) => { $("open").hidden = on; $("main").hidden = !on; $("again").hidden = !on; $("drop").hidden = on; };
  function monthly(a) { const o = []; let i = 0; for (let m = 0; m < 12; m++) { let s = 0; const n = MDAYS[m] * 24; for (let k = 0; k < n; k++) s += a[i++]; o.push(s / n); } return o; }
  const annual = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
  function render() {
    const W0 = R.W0, W = R.W, main = $("main");
    if (!R.changed && src.mi && src.mi.fut && src.mi.heat) { main.innerHTML = `<section class="part"><header><h2>Already morphed</h2><p>${U.text(esc(src.mi.note))}</p></header></section>`; return; }
    if (!R.changed) { main.innerHTML = `<section class="part"><header><h2>Nothing changes yet</h2><p>The file is loaded. Choose a level of future warming, an urban context or both.</p></header><div class="cards">${airDrawing()}</div></section>`; fit(); return; }
    const dT = annual(W.dbt) - annual(W0.dbt), dF = R.fut ? R.dAnn : 0, dU = R.uhi ? R.uhi.mean : 0, dC = R.canopy ? annual(R.canopy.cool) : 0;
    const tiles = [[dT, "K", "Air temperature, change over the year"]];
    if (R.fut) tiles.push([dF, "K", "of which future climate"]);
    if (R.uhi) tiles.push([dU, "K", "of which heat island"], [R.uhi.max, "K", "Largest hourly heat island", 1, 1]);
    if (R.canopy) tiles.push([dC, "K", "of which tree canopy", 2]);
    tiles.push([annual(W.dpt) - annual(W0.dpt), "K", "Dew point, change"], [annual(W.rh) - annual(W0.rh), "%", "Relative humidity, change", 0], [annual(W.hir) - annual(W0.hir), "W/m²", "Sky infrared, change"]);
    const what = [];
    if (R.fut) what.push(`Shifted to <b>+${st.level} °C</b> of global warming (${esc(Mods.futLab(st.level).replace(/^.*?global warming, /, ""))}) for the IPCC region ${esc(Mods.regName(R.region))}: the air is ${f1(dF)} K warmer on average, with relative humidity held.`);
    if (R.uhi) what.push(`Placed in a${st.ctx === "urban" ? "n" : ""} <b>${st.ctx === "custom" ? "custom" : st.ctx}</b> neighbourhood (sky view factor ${st.svf.toFixed(2)}, vegetation fraction ${st.fveg.toFixed(2)}): ${f1(R.uhi.nightMean)} K warmer on average at night, ${f1(dU)} K over the whole year, with dew point held.`);
    if (R.canopy) what.push(`Trees cover <b>${st.can} %</b> of the surrounding blocks: up to ${f1(R.canopy.max, 2)} K cooler by day, ${R.W0.meta.lat < 0 ? "October to April" : "April to October"}.`);
    main.innerHTML = `<section class="part"><header><h2>What changes</h2><div class="reading">${U.text(what.map((x) => `<p>${x}</p>`).join(""))}</div></header>
      <div class="tiles still">${tiles.map(([v, u, k, d, plain]) => `<div class="tile"><div class="v">${(plain ? show : showD)(v, u, d)} <small>${U.lab(u)}</small></div><div class="k">${k}</div></div>`).join("")}</div>
      <div class="cards">${airDrawing() + futureDrawing() + addedDrawing() + tableDrawing() + fileSection()}</div></section>`; fit();
  }
  function fileSection() {
    if (!R.changed) return "";
    const lines = [];
    lines.push(`Dry-bulb temperature, 0.1 °C: ${[R.fut && "future climate", R.uhi && "heat island", R.canopy && "tree canopy"].filter(Boolean).join(", ")}.`);
    if (R.fut) lines.push("Dew point, 0.1 °C; sky infrared, 1 W/m²; precipitation: future climate.", `Ground temperatures in the header: +${f1(R.dAnn, 2)} K.`);
    if (R.uhi) lines.push(`Relative humidity, 1 %: heat island${R.canopy ? " and tree canopy" : ""}.`);
    lines.push("Design conditions removed; typical and extreme periods kept as chosen on the present climate.", "Solar radiation, wind, pressure, cloud and dates unchanged.");
    if (R.leapRows) lines.push(`Leap year: the ${R.leapRows} hours of 29 February take the changes of 28 February.`);
    if (R.keptMissing) lines.push(`${R.keptMissing} values missing in the source stay missing.`);
    return `<article class="drawing wide" data-si="the file is in SI"><div class="head"><h3>What is written into the file</h3><div class="save"><button type="button" data-g="out" aria-label="About the file, in the guide">?</button></div></div><div class="body"><ul class="plain">${lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${U.sys === "ip" ? '<p class="note">Weather files are always in SI units, whatever is chosen here.</p>' : ""}<p class="note">Recorded in the file's second comment line: ${esc(R.provenance)}</p></div></article>`;
  }
  function tableDrawing() {
    const W0 = R.W0, W = R.W, a = {};
    for (const k of ["dbt", "dpt", "rh", "hir"]) { a[k] = [monthly(W0[k]), monthly(W[k])]; a[k][0].push(annual(W0[k])); a[k][1].push(annual(W[k])); }
    const rows = MONTHS.concat(["Year"]).map((m, i) => `<tr${i === 12 ? ' class="yr"' : ""}><td>${m}</td>` +
      `<td>${show(a.dbt[0][i], "°C")}</td><td>${show(a.dbt[1][i], "°C")}</td><td class="d">${showD(a.dbt[1][i] - a.dbt[0][i], "K")}</td>` +
      `<td>${show(a.dpt[0][i], "°C")}</td><td>${show(a.dpt[1][i], "°C")}</td><td>${f1(a.rh[0][i], 0)}</td><td>${f1(a.rh[1][i], 0)}</td>` +
      `<td>${show(a.hir[0][i], "W/m²", 0)}</td><td>${show(a.hir[1][i], "W/m²", 0)}</td></tr>`).join("");
    return shell("table", "month by month", "As recorded, and in the new file", `<div class="tscroll"><table class="t"><thead><tr><th>Month</th>${[["Air", "°C"], ["", "changed, °C"], ["", `difference, ${U.lab("K")}`], ["Dew point", "°C"], ["", "changed, °C"], ["Relative humidity", "%"], ["", "changed, %"], ["Sky infrared", "W/m²"], ["", "changed, W/m²"]].map(([a, b]) => `<th class="r">${a ? a + ", " : ""}${b}</th>`).join("")}</tr></thead><tbody>${rows.replace(/<td>(?=[−\-+\d])/g, '<td class="r">').replace(/<td class="d">/g, '<td class="r">')}</tbody></table></div>`);
  }
  const place = () => { const m = R.W0.meta, i = SAMPLES.findIndex((x) => x[0].replace(/\.txt$/, "") === src.name); return i >= 0 ? townOf(i) : (m.city || src.name).replace(/[_.]+/g, " ").split(/ (?:AP|Intl|Airport|Wea)\b/)[0].replace(/( [A-Z]{2,3}){1,3}$/, "").trim(); };
  const townOf = (i) => SAMPLES[i][1].split(/[ -](?:Airport|Tegel|St |International|Bibirevo|Changi|Hongqiao|Central)|,/)[0];
  const states = () => [R.fut ? `Future climate: ${Mods.futLab(st.level)}` : "", R.uhi ? `Estimated urban heat island: ${st.ctx} neighbourhood, sky view factor ${st.svf.toFixed(2)}, vegetation fraction ${st.fveg.toFixed(2)}` : "", R.canopy ? `Tree canopy: ${st.can} % of the surrounding blocks` : ""].filter(Boolean).map((t) => `<div class="state">${U.text(esc(t))}</div>`).join("");
  const shell = (id, title, sub, body, scale) => `<article class="drawing wide" data-sec="${id}"><div class="head"><h3>${esc(place())}, ${U.text(esc(title))}</h3><div class="save"><button type="button" data-exp="svg" data-sec="${id}">SVG</button><button type="button" data-exp="png" data-sec="${id}">PNG</button><button type="button" data-exp="csv" data-sec="${id}">CSV</button><button type="button" data-g="${{ air: "carpets", future: "future", added: "carpets", table: "table" }[id]}" aria-label="About this drawing, in the guide">?</button></div><div class="sub">${esc(sub)}</div><div class="scale">${scale || ""}</div><div class="states">${states()}</div></div><div class="body">${U.text(body)}</div></article>`;
  const width = () => Math.max(300, $("main").clientWidth - (innerWidth < 900 ? 16 : 32));
  function fit() { for (const s of $("main").querySelectorAll(".body svg")) { const v = (s.getAttribute("viewBox") || "").split(" "); if (v.length === 4) s.style.maxWidth = v[2] + "px"; } }
  /* year plates with Macro Clima's fixed temperature scale; the heat of the city has its own fixed scale in kelvin */
  const ADD0 = K.smooth({ nil: "#f4f4f4", at: [0.25, 0.5, 1, 2, 3, 4, 6], lo: 0, hi: 8, cols: ["#f4f4f4", "#fcf5db", "#f9dc9e", "#fbb460", "#f38b3d", "#e4642f", "#cb3a2e", "#a01f2b"], ticks: [0.5, 1, 2, 3, 4, 6], key: "" });
  // with the cooling by trees the same scale goes on below zero, in blue
  const ADDC = K.smooth(Object.assign({}, ADD0, { at: [-0.75, -0.5, -0.25, -0.05].concat(ADD0.at), lo: -1, cols: ["#3f7fc4", "#7db2de", "#b4d5ec", "#deeef6"].concat(ADD0.cols), ticks: [-0.5].concat(ADD0.ticks) }));
  const hourOf = (i) => { const d = Math.floor(i / 24), h = i % 24; let m = 0, dd = d; while (dd >= MDAYS[m]) dd -= MDAYS[m++]; return `${dd + 1} ${MONTHS[m]}, ${String(h).padStart(2, "0")}:00 to ${String(h + 1).padStart(2, "0")}:00`; };
  function airDrawing() {
    K.resetHover(); const sc = K.scale({ ramp: "temp", own: true, key: "" }), W = width(), a = R.W0.dbt, b = R.W.dbt;
    const one = (v) => K.carpet({ vals: v, scale: sc, unit: "°C", label: "Air temperature", W, colorOf: (x) => sc.color(x), tip: (i) => `<b>${hourOf(i)}</b><br>${f1(a[i])} °C as recorded, ${f1(b[i])} °C in the file` });
    return shell("air", "air temperature, °C", "Each column is a day of the year, each row an hour of the day.", R.changed ? `<div class="stack"><div><h4>As recorded</h4>${one(a)}</div><div><h4>In the new file</h4>${one(b)}</div></div>` : one(a), K.scaleBar(sc, "°C", Math.min(W, 520))).replace('<div class="states">' + states() + "</div>", R.changed ? '<div class="states">' + states() + "</div>" : "");
  }
  /* the future change is the same for all 24 hours of a day, so it is a line over the year: the chosen level, the other two, and the
     10th to 90th percentile of the models for the chosen one. The axis covers all three levels, so it does not move with the choice. */
  function futureDays() {
    if (R.futDays) return R.futDays;
    const day = (dT, d) => { const h = Mods.morphWeather(R.W0, Object.assign({}, d, { dT })).dh; return Array.from({ length: 365 }, (_, i) => h[i * 24]); };
    return (R.futDays = Mods.FUT_LEVELS.map(([L, lab]) => { const d = Mods.futureDelta(window.CLIMA_FUTURE, R.region.id, L, R.years.year); return { L, lab, mid: day(d.dT, d), lo: day(d.lo, d), hi: day(d.hi, d) }; }));
  }
  function futureDrawing() {
    if (!R.fut) return "";
    const A = futureDays(), on = A.find((x) => x.L === st.level), W = width(), H = 260, red = K.HUE.hot, all = A.flatMap((x) => x.lo.concat(x.hi));
    const lo = Math.min(0, Math.floor(2 * Math.min(...all)) / 2), hi = Math.ceil(2 * Math.max(...all)) / 2, Y = (v) => 16 + (H - 46) * (1 - (v - lo) / (hi - lo));
    let svg = K.lines({ W, height: H, right: 64, lo, hi, noOv: true, unit: "K", dec: 1, label: "Air temperature added by the future climate", areas: [{ lo: on.lo, hi: on.hi, fill: red, opacity: 0.14 }],
      series: A.filter((x) => x !== on).concat([on]).map((x) => ({ name: x.lab, vals: x.mid, color: x === on ? red : "#8c8c8c", width: x === on ? 3 : 1 })),
      tip: (i) => `<b>${hourOf(i * 24).split(",")[0]}</b><br>${A.map((x) => `${x === on ? "<b>" : ""}${x.lab}: ${sg(x.mid[i], 2)} K${x === on ? "</b>" : ""}`).join("<br>")}<br>Models at ${on.lab}: ${sg(on.lo[i], 2)} K to ${sg(on.hi[i], 2)} K` });
    let last = 1e9; const names = A.map((x) => { last = Math.min(last - 15, Y(x.mid[364]) + 4); return `<text x="${W - 58}" y="${last.toFixed(1)}"${x === on ? ` style="fill:${red}"` : ""}>${x.lab}</text>`; }).join("");
    svg = svg.replace(/<\/svg>$/, names + "</svg>").replace("<title>Click to set the axis range</title>", "").replace("cursor:pointer", "");
    return shell("future", `added by the future climate, ${U.lab("K")}`, "The same for every hour of a day. Lines: median of the climate models at each level of global warming.", `${svg}<div class="legend"><span><i style="background:${red}"></i>${on.lab}, chosen</span><span><i style="background:#f8dfdd"></i>10th to 90th percentile of the models at ${on.lab}</span><span><i style="background:#8c8c8c"></i>The other two levels</span></div>`);
  }
  function addedDrawing() {
    if (!R.uhi) return "";
    const ADD = R.canopy ? ADDC : ADD0, W = width(), a = R.W0.dbt, b = R.W.dbt, one = (v, what) => K.carpet({ vals: v, scale: ADD, unit: "K", label: what, W, colorOf: (x) => ADD.color(x), tip: (i) => `<b>${hourOf(i)}</b><br>${what}: ${sg(v[i], 2)} K<br>Air: ${f1(a[i])} °C as recorded, ${f1(b[i])} °C in the file` });
    return shell("added", `added by the city, ${U.lab("K")}`, "Each column is a day of the year, each row an hour of the day.", `<div class="stack"><div><h4>Heat island</h4>${one(R.uhi.uhi, "Heat island")}</div>${R.canopy ? `<div><h4>Trees of the surrounding blocks, cooler</h4>${one(R.canopy.cool, "Tree canopy")}</div>` : ""}</div>`, K.scaleBar(ADD, "K", Math.min(W, 520)));
  }

  /* ---------------- saving (shared/ui/export.js) ---------------- */
  function sourceLines() { const m = R.W0.meta, d = new Date(); return [`Weather file: ${src.name}, ${Math.abs(m.lat).toFixed(2)}° ${m.lat >= 0 ? "N" : "S"}, ${Math.abs(m.lon).toFixed(2)}° ${m.lon >= 0 ? "E" : "W"}${R.years.known ? `, years ${R.years.from}-${R.years.to}` : ""}.`, `Clima Morph, Clima Toolbox ${VERSION}, climatoolbox.org/morph, ${d.getDate()} ${C.MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}.`].map(U.text); }
  function csvOf(id) {
    if (id === "table") { // in SI, whatever the page shows
      const m = (k) => [R.W0, R.W].map((w) => monthly(w[k]).concat(annual(w[k]))), t = m("dbt"), d = m("dpt"), h = m("rh"), r = m("hir");
      return ["month,air (C),\"air, changed (C)\",difference (K),dew point (C),\"dew point, changed (C)\",relative humidity (%),\"relative humidity, changed (%)\",sky infrared (W/m2),\"sky infrared, changed (W/m2)\""].concat(MONTHS.concat(["Year"]).map((n, i) => [n, f1(t[0][i]), f1(t[1][i]), sg(t[1][i] - t[0][i]), f1(d[0][i]), f1(d[1][i]), f1(h[0][i], 0), f1(h[1][i], 0), f1(r[0][i], 0), f1(r[1][i], 0)].join(","))).join("\n");
    }
    if (id === "future") { const A = futureDays(), MO = (d) => { let m = 0; while (d >= MDAYS[m]) d -= MDAYS[m++]; return `${m + 1},${d + 1}`; }; return ["month,day," + A.map((x) => `${x.lab} median (K),${x.lab} 10th percentile (K),${x.lab} 90th percentile (K)`).join(",")].concat(Array.from({ length: 365 }, (_, d) => MO(d) + "," + A.map((x) => [x.mid[d], x.lo[d], x.hi[d]].map((v) => v.toFixed(3)).join(",")).join(","))).join("\n"); }
    const zero = new Float64Array(8760), fut = R.fut ? R.fut.dh : zero, uhi = R.uhi ? R.uhi.uhi : zero, can = R.canopy ? R.canopy.cool : zero;
    return ["hour of year,month,day,hour,future change (K),heat island (K),tree canopy (K),air temperature as recorded (C),air temperature in the file (C)"].concat(Array.from({ length: 8760 }, (_, i) => { const d = Math.floor(i / 24); let m = 0, dd = d; while (dd >= MDAYS[m]) dd -= MDAYS[m++]; return `${i + 1},${m + 1},${dd + 1},${i % 24 + 1},${fut[i].toFixed(3)},${uhi[i].toFixed(3)},${can[i].toFixed(3)},${R.W0.dbt[i].toFixed(1)},${R.W.dbt[i].toFixed(2)}`; })).join("\n");
  }
  async function doExport(kind, id) {
    const el = document.querySelector(`article[data-sec="${id}"]`), E = window.ClimaExport, name = E.name(el.querySelector("h3").textContent.replace(/,/g, "") + (st.level ? ` +${st.level}`.replace("+", "plus ") : "") + (R.uhi ? " " + st.ctx : "") + (R.canopy ? ` canopy ${st.can}` : ""));
    try { if (kind === "csv") E.download(name + ".csv", new Blob(["\ufeff" + csvOf(id)], { type: "text/csv" })); else await E.save(kind, el, { name, source: sourceLines() }); } catch (e) { toast(e.message || String(e)); }
  }
  function toast(m) { const t = $("tip"); t.innerHTML = esc(m); t.style.display = "block"; t.style.left = "50%"; t.style.top = "20px"; setTimeout(() => (t.style.display = "none"), 3500); }

  /* ---------------- tooltip, as in Macro Clima ---------------- */
  document.addEventListener("mousemove", (ev) => {
    const tip = $("tip"), el = ev.target.closest && ev.target.closest("[data-hov]");
    if (!el) { tip.style.display = "none"; return; }
    const fn = K.hov[el.dataset.hov], svg = el.ownerSVGElement || el; let html = null;
    if (fn && svg.getScreenCTM) { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const lp = pt.matrixTransform(svg.getScreenCTM().inverse()); html = fn(lp.x, lp.y); }
    if (!html) { tip.style.display = "none"; return; }
    tip.innerHTML = html; tip.style.display = "block";
    const r = tip.getBoundingClientRect(); let x = ev.clientX + 14, y = ev.clientY + 14; if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14; if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14; tip.style.left = x + "px"; tip.style.top = y + "px";
  });

  /* ---------------- download ---------------- */
  function download() {
    if (!R || !R.changed) return;
    const blob = new Blob([X.encode1252(R.text)], { type: "application/octet-stream" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = R.fileName; document.body.appendChild(a); a.click(); a.remove(); climaCount("morph-file-saved", "Morph: changed weather file saved");
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---------------- guide ---------------- */
  function buildGuide() {
    const G = window.MORPH_GUIDE || [];
    $("guide").innerHTML = `<div class="ghead"><h2>Guide</h2><button class="btn" id="gclose">Close</button></div><div class="gbody"><nav class="gtoc">${G.map((s) => `<a href="#g-${s.id}" data-goto="${s.id}">${esc(s.t)}</a>`).join("")}</nav>${G.map((s) => `<section id="g-${s.id}"><h3>${esc(s.t)}</h3>${s.h}</section>`).join("")}</div>`;
    $("gclose").onclick = closeGuide;
    $("guide").addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) { e.preventDefault(); openGuide(g.dataset.goto); } });
  }
  function openGuide(id) {
    $("guide").classList.add("open"); $("guide").setAttribute("aria-hidden", "false"); $("scrim").hidden = false;
    if (id) { const s = $("g-" + id); if (s) { s.scrollIntoView({ block: "start" }); s.classList.add("flash"); setTimeout(() => s.classList.remove("flash"), 1200); } }
  }
  function closeGuide() { $("guide").classList.remove("open"); $("guide").setAttribute("aria-hidden", "true"); $("scrim").hidden = true; }

  /* ---------------- wiring ---------------- */
  $("climates").innerHTML = SAMPLES.map((s, i) => [townOf(i), i]).sort((a, b) => a[0].localeCompare(b[0])).map(([n, i]) => `<a href="#" data-i="${i}"><b>${esc(n)}</b><img src="../macro/data/strips/${STRIP[i]}.png" width="365" height="24" alt=""></a>`).join("");
  $("climates").onclick = (e) => { const a = e.target.closest("a"); if (a) { e.preventDefault(); loadSample(+a.dataset.i); scrollTo(0, 0); } };
  $("again").onclick = () => view(false);
  let lastW = innerWidth; addEventListener("resize", () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(view.t); view.t = setTimeout(() => R && !$("main").hidden && render(), 200); });
  $("file").onchange = (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); };
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("over")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loadFile(f); });
  $("futSeg").onclick = (e) => { const b = e.target.closest("button"); if (b) { st.level = +b.dataset.v; run(); } };
  $("uhiSeg").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; st.ctx = b.dataset.v; if (PRESETS[st.ctx]) { st.svf = PRESETS[st.ctx].svf; st.fveg = PRESETS[st.ctx].fveg; st.can = CAN[st.ctx]; } run(); if (st.ctx !== "off") $("uhibox").scrollIntoView({ block: "nearest" }); }; // the sliders must not stay hidden behind the button below
  const slide = () => { st.svf = +$("svf").value; st.fveg = +$("fveg").value; const p = Object.keys(PRESETS).find((k) => PRESETS[k].svf === st.svf && PRESETS[k].fveg === st.fveg); st.ctx = p || "custom"; run(); };
  $("svf").oninput = slide; $("fveg").oninput = slide; $("can").oninput = () => { st.can = +$("can").value; run(); };
  $("dlBtn").onclick = download;
  $("main").addEventListener("click", (e) => { if (e.target.closest("[data-dl]")) download(); const x = e.target.closest("[data-exp]"); if (x) doExport(x.dataset.exp, x.dataset.sec); });
  $("linkBtn").onclick = async () => { writeHash(); try { await navigator.clipboard.writeText(location.href); $("linkBtn").textContent = "Link copied"; } catch (e) { $("linkBtn").textContent = "Copy the address bar"; } setTimeout(() => ($("linkBtn").textContent = "Copy a link to these settings"), 1800); };
  document.addEventListener("click", (e) => { const q = e.target.closest("[data-g]"); if (q) openGuide(q.dataset.g); });
  $("guideBtn").onclick = () => openGuide("what"); $("scrim").onclick = closeGuide;
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeGuide(); });
  addEventListener("hashchange", () => { if (location.hash.startsWith("#g-") || location.hash === "") return; readHash(); run(); });
  for (const b of $("futSeg").children) if (b.dataset.v !== "0") window.ClimaUnits.text(b); window.ClimaUnits.text($("futwhen"));
  window.ClimaUnits.init($("units"), () => { if (!R) return; const y = scrollY; notes(); if (!$("main").hidden) render(); scrollTo(0, y); });
  buildGuide(); readHash(); syncControls();
})();
