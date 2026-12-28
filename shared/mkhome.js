/* Writes the home page (index.html) and its strip of drawings (shared/home/strips.js), all from data in the repository:
   the bundled weather files, the calculations of Macro Clima (sun, UTCI, future climate), budget/preview.json, the station list, and
   shared/home/room-light.json (useful daylight on 63 points of the floor of a south office in Mannheim, from the engine of Room Clima;
   one letter a point, A to J in steps of 10 %). Usage: node shared/mkhome.js && python3 shared/seo.py */
const fs = require("fs"), path = require("path"), zlib = require("zlib"), { execFileSync } = require("child_process"), png = require("./png.js");
const root = path.join(__dirname, ".."), rd = (f, e) => fs.readFileSync(path.join(root, f), e || "utf8");
global.window = global; for (const f of ["core", "anchors", "kit", "future", "regions"]) (0, eval)(rd(`macro/${f}.js`));
const C = window.Clima, K = window.K, AX = require("./home/axon.js"), T = K.fine("temp", 0.5), MN = C.MONTHS, f1 = (x) => +x.toFixed(1), REL = rd("VERSION").trim() + (rd("VERSION").startsWith("0.") ? " beta" : "");
const cls = (c, v) => { let i = 0; while (i < c.at.length && v >= c.at[i]) i++; return i; };
const FILES = Object.fromEntries([...rd("macro/app.js").matchAll(/\["(data\/epw\/[^"]+)", "([^",]+)/g)].map((m) => [m[2], m[1]])), cache = {};
const epw = (c) => cache[c] || (cache[c] = C.parseEPW(rd("macro/" + FILES[c], "latin1"), FILES[c]));
const img = (buf, h) => `<img src="data:image/png;base64,${buf.toString("base64")}" alt="" style="height:${h || 100}%">`;
const plate = (val, cols, k) => img(png(365, 24, (x, y) => k(val[x * 24 + y]), cols));
const temp = (a) => plate(a, T.cols, (v) => cls(T, v)), svg = (vb, b, x) => `<svg viewBox="${vb}" aria-hidden="true" ${x || ""}>${b}</svg>`;
// a phone shows only the first three: those named in "first" come first there
const cells = (a, first = []) => `<div class="cells" style="--n:${a.length}">${a.map(([n, b]) => `<div${first.includes(n) ? ' class="go"' : ""}>${b}<span>${n}</span></div>`).join("")}</div>`;
const YEAR = "Each column is a day of the year, each row an hour of the day.";

const B = epw("Berlin");
const utci = Float64Array.from({ length: 8760 }, (_, i) => C.utciLimited(B.dbt[i], B.dbt[i], B.ws[i], B.rh[i]).u); // in the shade: radiant temperature equals air temperature
function sun(c) { const W = epw(c), m = W.meta, g = T.cols.map(() => ""); for (let i = 0; i < 8760; i++) { if (((i / 24) | 0) % 9) continue; const s = C.sunPosition(m.lat, m.lon, m.tz, ((i / 24) | 0) + 1, (i % 24) + 0.5); if (s.alt <= 0) continue; const r = 46 * (1 - s.alt / 90), a = s.az * Math.PI / 180; g[cls(T, W.dbt[i])] += `M${f1(50 + r * Math.sin(a))} ${f1(50 - r * Math.cos(a))}h0`; } return svg("0 0 100 100", g.map((d, i) => (d ? `<path d="${d}" stroke="${T.cols[i]}" stroke-width="2.6" stroke-linecap="round"/>` : "")).join("") + '<circle cx="50" cy="50" r="46" fill="none" stroke="#000"/>'); }
function rose(m) { const ro = C.windRose(B, Uint8Array.from({ length: 8760 }, (_, i) => (C.T.month[i] === m + 1 ? 1 : 0))), R = 52, w = Math.PI / 16; let s = ""; for (const p of [10, 20, 30]) s += `<circle cx="53" cy="53" r="${f1(R * p / 30)}" fill="none" stroke="#000" stroke-width="${p === 30 ? 0.6 : 0.3}"/>`; // small drawings: thinner than the 1 px of the tools
  ro.counts.forEach((c, k) => { let a0 = 0; const t = k * Math.PI / 8, P = (r, a) => `${f1(53 + r * Math.sin(a))} ${f1(53 - r * Math.cos(a))}`; c.forEach((n, b) => { if (!n || !b) return; const r0 = R * a0 / ro.total / 0.3, r1 = R * (a0 += n) / ro.total / 0.3; s += `<path d="M${P(r0, t - w)}L${P(r1, t - w)}A${f1(r1)} ${f1(r1)} 0 0 1 ${P(r1, t + w)}L${P(r0, t + w)}Z" fill="${K.CLASS.wind.cols[b]}" stroke="#000" stroke-width="0.35"/>`; }); }); return svg("0 0 106 106", s); }
const LIGHT = JSON.parse(rd("shared/home/room-light.json")), rooms = [[0, 0, "light"], [1, 0, "light"], [2, 0, "medium"], [3, 0, "medium"], [4, 0, "medium"], [4, 1, "medium"], [4, 4, "medium"], [3, 3, "heavy"], [3, 2, "heavy"], [2, 2, "heavy"], [1, 1, "heavy"]].map(([w, f, m]) => [["20%", "35%", "50%", "65%", "80%"][w] + ["", ", overhang", ", overhang", ", fins", ", frame"][f], svg("0 0 164 146", AX.axon({ w: [0.2, 0.35, 0.5, 0.65, 0.8][w], f: ["none", "oh05", "oh10", "fin05", "box05"][f], u: 0.8, m, b: 0, n: 0 }, { px: 19, ox: 86, oy: 58, map: LIGHT[`${w}${f}4`], line: 0.6 }))]);
const reg = C.regionOf(B.meta.lat, B.meta.lon, window.CLIMA_REGIONS), per = B.meta.comments.join(" ").match(/Period of Record\s*=?\s*(\d{4})\s*-\s*(\d{4})/i), warm = Object.assign({}, B, C.morphWeather(B, C.futureDelta(window.CLIMA_FUTURE, reg.id, 3, (+per[1] + +per[2]) / 2)));
// and the heat of a dense city, as in Macro and Morph (preset "dense": sky view factor 0.4, vegetation 0.1), on top of the warmer year
const isle = C.urbanHeatIsland(warm, C.solarArrays(B.meta.lat, B.meta.lon, B.meta.tz), 0.4, 0.1), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
console.log("Berlin, annual mean:", mean([...B.dbt]).toFixed(2), "recorded,", mean([...warm.dbt]).toFixed(2), "+3 °C world,", mean([...isle.dbt]).toFixed(2), "with the heat island (nights", isle.nightMean.toFixed(1), "K, max", isle.max.toFixed(1), "K)");
// carbon budget: greys for embodied, blue for operational, as in Budget; the same 1 px black line as the bars in the tools
const BU = JSON.parse(rd("budget/preview.json")), PART = { structure: "#4d4d4d", envelope: "#808080", mep: "#adadad", interiors: "#dadada", op: "#3f6bbd" }, ORDER = ["op", "structure", "envelope", "mep", "interiors"], BY = 2030, TOP = 960, bw = 1392 / BU.length, by = (v) => f1(100 - v / TOP * 100);
const fine = 'vector-effect="non-scaling-stroke"';
// drawn as in Budget: grey grid, one year chosen, the others see-through
let bars = [200, 400, 600, 800].map((v) => `<path d="M0 ${by(v)}H1392" stroke="#c8c8c8" ${fine}/>`).join(""), chosen = "";
BU.forEach((b, i) => { let a = 0; bars += `<g opacity="${b.year === BY ? 1 : 0.45}">`; for (const k of ORDER) { bars += `<rect x="${f1(i * bw + bw * 0.14)}" y="${by(a + b[k])}" width="${f1(bw * 0.72)}" height="${f1(b[k] / TOP * 100)}" fill="${PART[k]}" stroke="#000" ${fine}/>`; a += b[k]; } bars += "</g>"; if (b.year === BY) chosen = `<b style="left:${((i + 0.5) / BU.length * 100).toFixed(2)}%;bottom:${(a / TOP * 100).toFixed(1)}%">${Math.round(a)}</b>`; });
chosen += [200, 400, 600, 800].map((v) => `<i style="bottom:${(v / TOP * 100).toFixed(1)}%">${v}</i>`).join("");
// the station list as small maps in true proportion: a strip is too narrow for the whole world, but a continent can be recognised by its outline
const sj = rd("macro/data/stations.js"), sites = JSON.parse(zlib.gunzipSync(Buffer.from(sj.slice(sj.indexOf('"') + 1, sj.lastIndexOf('"')), "base64"))).sites, LAND = JSON.parse(rd("shared/home/land.json")).rings, KG = { A: "#8c1d2f", B: "#e3a92b", C: "#5f9e6e", D: "#2f629e", E: "#828c96" };
let mapId = 0;
function map(lon0, lon1, lat0, lat1) {
  const q = Math.cos((lat0 + lat1) / 2 * Math.PI / 180), h = 112, k = h / (lat1 - lat0), w = Math.round((lon1 - lon0) * q * k), X = (x) => f1((x - lon0) * q * k), Y = (y) => f1((lat1 - y) * k), id = "m" + ++mapId, seen = new Set(), d = {};
  for (const s of sites) { const c = String(s[4] || "")[0]; if (!KG[c] || s[0] < lat0 || s[0] > lat1 || s[1] < lon0 || s[1] > lon1) continue; const x = Math.round(X(s[1]) / 2) * 2, y = Math.round(Y(s[0]) / 2) * 2, key = x + "," + y; if (seen.has(key)) continue; seen.add(key); d[c] = (d[c] || "") + `M${x} ${y}h0`; }
  const near = LAND.filter((r) => r.some((c) => c[0] > lon0 - 5 && c[0] < lon1 + 5 && c[1] > lat0 - 5 && c[1] < lat1 + 5));
  return svg(`0 0 ${w} ${h}`, `<clipPath id="${id}"><path d="M0 0H${w}V${h}H0z"/></clipPath><g clip-path="url(#${id})">${Object.entries(d).map(([c, p]) => `<path d="${p}" stroke="${KG[c]}" stroke-width="1.7" stroke-linecap="round"/>`).join("")}<path d="${near.map((r) => r.map((c, i) => (i && Math.abs(c[0] - r[i - 1][0]) < 180 && !(Math.abs(c[0]) > 179.9 && Math.abs(r[i - 1][0]) > 179.9) ? "L" : "M") + X(c[0]) + " " + Y(c[1])).join("")).join("")}" fill="none" stroke="#000" stroke-width=".8"/></g>`);
}
const MAPS = [["North America", -168, -52, 12, 73], ["South America", -83, -33, -56, 13], ["Europe", -12, 42, 35, 71], ["Africa", -19, 53, -36, 38], ["West and South Asia", 33, 98, 5, 44], ["East Asia", 98, 147, 18, 54], ["Australia and New Zealand", 110, 180, -48, -9]];

const scaleOf = (S, cls) => { const X = (t) => (t + 45) * S, G = K.gradient(K.scale({ ramp: "temp", own: true }), 0, 0, 100 * S, 0); return `<svg class="${cls}" width="${100 * S}" height="30" viewBox="0 0 ${100 * S} 30" role="img" aria-label="Temperature scale from below −40 to above 50 °C">${G.def}<rect width="${100 * S}" height="10" fill="url(#${G.id})"/>${[-40, -30, -20, -10, 0, 10, 20, 30, 40, 50].map((t) => `<path d="M${X(t)} 10v4" stroke="#000"/><text x="${X(t)}" y="27" text-anchor="middle">${String(t).replace("-", "−")}</text>`).join("")}</svg>`; }, scale = scaleOf(5.2, "w") + scaleOf(3.4, "n");
const months = MN.map((m, i) => [C.MSTART[i] / 3.65, m]), two = (a, b) => `<div class="two">${a}${b}</div>`;
const S = [
  { tool: "Macro", t: "Berlin, air temperature, °C", s: YEAR + " 8,760 hours in total.", ax: months, b: temp(B.dbt), l: 1 },
  { tool: "Macro", t: "Berlin, wind by month", s: "Where the wind comes from. Blue: light wind. Yellow to red: strong wind.", b: cells(MN.map((m, i) => [m, rose(i)])) },
  { tool: "Room", t: "A south room in Mannheim, daylight on the floor", s: "Eleven designs of one office, by window size and shading. The yellower the floor, the longer daylight is useful.", b: cells(rooms) },
  { tool: "Micro", t: "Berlin, outdoor thermal stress", s: YEAR + " Green: no stress. Blue: cold. Orange and red: heat. In the shade.", ax: months, b: plate(utci, K.UTCI_COLORS, (v) => C.utciClass(v)) },
  { tool: "Macro", t: "Eleven cities, sun and temperature, °C", s: "Where the sun stands in the sky, coloured by the air temperature at that hour.", b: cells(["Moscow", "Berlin", "London", "Madrid", "Rome", "Mexico City", "Shanghai", "Cairo", "Singapore", "Mumbai", "Dubai"].map((c) => [c, sun(c)]), ["Moscow", "Singapore", "Dubai"]), l: 1 },
  { tool: "Compare", t: "Berlin and Mexico City, air temperature, °C", s: YEAR + " Berlin above, Mexico City below.", ax: months, b: two(temp(B.dbt), temp(epw("Mexico City").dbt)), l: 1 },
  { tool: "Morph", t: "Berlin, air temperature in a warmer city, °C", s: "Above: as recorded. Below: the same year with 3 °C of global warming and the estimated heat island of a dense city.", ax: months, b: two(temp(B.dbt), temp(isle.dbt)), l: 1 },
  { tool: "Budget", t: "Office in Germany, carbon budget, kg CO₂e/m²", s: `Each bar is a year of completion, from ${BU[0].year} to ${BU[BU.length - 1].year}; ${BY} is chosen. Greys: embodied, in structure, envelope, services and interiors. Blue: operational, fifty years of use.`, ax: BU.filter((b) => b.year % 5 === 0 && b.year < 2050).map((b) => [(BU.indexOf(b) + 0.12) / BU.length * 100, b.year]), b: svg("0 0 1392 100", bars, 'preserveAspectRatio="none"') + chosen },
  { tool: "Map", t: "The world's weather stations, by climate", s: "Each point is a place with a weather file. Red: tropical. Yellow: dry. Green: temperate. Blue: continental. Grey: polar.", b: cells(MAPS.map(([n, ...b]) => [n, map(...b)])) }
].map((s) => ({ tool: s.tool, t: s.t, s: s.s, l: s.l ? scale : "", h: `<div>${s.ax ? `<div class="pl">${s.b}</div><div class="ax">${s.ax.map((z, i) => `<span${i % 2 ? ' class="od"' : ""} style="left:${(+z[0]).toFixed(2)}%">${z[1]}</span>`).join("")}</div>` : s.b}</div>` }));
fs.writeFileSync(path.join(root, "shared/home/strips.js"), "/* written by shared/mkhome.js */\nwindow.STRIPS = [\n" + S.map((s) => JSON.stringify(s)).join(",\n") + "\n];\n");

const TOOLS = [
  ["Map", "map/", "Find the right weather file", "Nearly 30,000 weather stations and 67,000 typical-year weather files worldwide. Search for a place, compare the nearest stations by elevation and climate, and download the file."],
  ["Morph", "morph/", "Create future climate files", "Changes a weather file to 1.5, 2 or 3 °C of global warming and adds the heat of the city and the cooling by its trees. The one place to change a weather file, read by all the others. The result is an EPW file for EnergyPlus, Ladybug and other simulation tools."],
  ["Compare", "compare/", "Compare climates side by side", "Two places, two periods, or today and the future, on the same scales. A written analysis says what stays the same, what changes and what it means for a building."],
  ["Macro", "macro/", "Understand the local climate", "Fourteen sheets of drawings from one weather file: temperature, humidity, sun, wind, sky, rain, outdoor comfort, passive strategies and the future climate."],
  ["Micro", "micro/", "Design comfortable outdoor spaces", "Shows how trees, canopies, ground, walls and courtyards change outdoor comfort, hour by hour, and which of them help for how many hours of the year."],
  ["Room", "room/build/", "Optimise rooms and facades", "Compares windows, glazing, shading, ventilation and thermal mass by daylight, overheating, energy use and whole-life carbon, and recommends a design for each orientation."],
  ["Budget", "budget/", "Set the carbon budget of a building", "How much a new building may emit, from construction and fifty years of use, to stay in line with 1.5 °C. By country, year of completion and use, split into its parts."]
];
const row = ([n, p, d]) => `<a class="row" href="${p}index.html" data-t="${n}"><span><b>${n}</b><i>${d}</i></span><span class="inv" aria-hidden="true"><b>${n}</b><i>${d}</i></span></a>`, s0 = S[0];
const page = `<!DOCTYPE html>
<html lang="en" data-release="${REL}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="icon" href="shared/icons/toolbox.svg" type="image/svg+xml">
<link rel="preload" href="shared/ui/ronzino-500.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="shared/ui/ui.css"><link rel="stylesheet" href="shared/home/home.css">
</head>
<body>
<div class="page first"><div class="frame">
<header class="top">
  <div class="name"><h1>Clima<br>Toolbox</h1><div><p class="lead">A collection of free, open-source tools for exploring the relationship between climate, place and architecture, developed by <a href="about.html">Giovanni Betti</a>.</p><p class="lead">All tools run directly in your browser.</p>
  <nav aria-label="About the toolbox"><a href="methods.html">Methods</a><a href="validation.html">Validation</a><a href="questions.html">Questions</a><a href="about.html">About</a><a href="https://github.com/gvnbetti/clima-toolbox">GitHub</a><a href="impressum.html">Impressum</a></nav></div></div>
  <nav class="tools" aria-label="The seven tools">${TOOLS.map(row).join("")}</nav>
</header>
<section class="strip" aria-label="Drawings from the tools">
  <div class="cap"><div><h3 id="ct">${s0.t}</h3><p class="note" id="cs">${s0.s}</p></div><div class="lg" id="lg">${s0.l}</div><div class="from"><span>From <span id="cf">${s0.tool}</span></span><button type="button" class="link" id="pause">Pause</button></div></div>
  <div class="st" id="st">${s0.h}</div>
  <div class="dots" id="dots">${S.map((s, i) => `<button type="button" aria-label="${s.t}"${i ? "" : ' aria-current="true"'}></button>`).join("")}</div>
</section>
</div></div>
<div class="page more"><div class="frame"><main>
${TOOLS.map(([n, p, d, x]) => `<section><h3><a href="${p}index.html">${n}</a></h3><p>${x}</p></section>`).join("\n")}
<section><h3>Checked</h3><p>The main models are checked against established tools: the room model against EnergyPlus and ASHRAE Standard 140, daylight against Radiance, outdoor comfort against Ladybug and SOLWEIG, the climate calculations against pvlib, pythermalcomfort and the IPCC Atlas data, and the carbon budget against its published workbook and carbonbudget.eu. The <a href="validation.html">validation page</a> has the results, their limits and what is not yet checked.</p></section>
<section><h3>Data</h3><p>Typical-year weather files from Climate.OneBuilding.org (Lawrie and Crawley) and the EnergyPlus collection. Future climate from the IPCC AR6 Atlas. Operational carbon pathways from CRREM v2.05, used with permission; embodied carbon pathways from SBTi Buildings. Your own EPW files work in every tool and never leave your computer.</p></section>
<section><h3>Open</h3><p>Code under the MIT licence, notes and validation under CC BY 4.0. Source, history and citation on <a href="https://github.com/gvnbetti/clima-toolbox">GitHub</a>.</p></section>
</main><footer class="note"><span>Release ${REL}. The tools are drafts in active development; check results that matter against a detailed simulation. Visits are counted without cookies.</span><a href="impressum.html#datenschutz">Datenschutz</a></footer></div></div>
<!-- count -->
<script src="shared/home/strips.js" defer></script><script src="shared/home/home.js" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, "index.html"), page);
execFileSync("python3", ["-c", "import sys; sys.path.insert(0, 'shared'); import seo, addbar as A; p = 'index.html'; s = open(p).read(); open(p, 'w').write(seo.apply(s.replace('<!-- count -->', A.COUNT), p))"], { cwd: root });
console.log("index.html and shared/home/strips.js written;", S.length, "drawings,", sites.length, "stations");
