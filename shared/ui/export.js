/* Clima Toolbox: one way to save any drawing, as SVG or PNG, for a report.
   The picture explains itself: title with place, variable and unit; what is shown; every filter or change to the weather file;
   the colour scale; the drawing; its key and notes; the source file, tool, release, address and date.
   A drawing is any element with this structure (all parts optional except .body):
     h3, .sub, .state (one per condition), .scale svg, .body (svg, .legend, table, .note)
   Use: ClimaExport.save("svg" | "png", element, { name, source: [lines], file: fn(name, blob) }) */
(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", PAD = 24, WORD = "Ronzino, Arial, sans-serif", FIG = "B612, Verdana, sans-serif";
  const HERE = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = (el) => { const c = el.cloneNode(true); c.querySelectorAll("button").forEach((b) => b.remove()); c.querySelectorAll("br").forEach((b) => b.replaceWith(" ")); return c.textContent.replace(/\s+/g, " ").trim(); };
  let fontCss = null;
  async function fonts() {
    if (fontCss != null) return fontCss;
    const one = async (family, weight, file) => { const b = new Uint8Array(await (await fetch(HERE + file)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${btoa(s)}) format("woff2")}`; };
    try { fontCss = (await Promise.all([one("Ronzino", 400, "ronzino-400.woff2"), one("Ronzino", 500, "ronzino-500.woff2"), one("B612", 400, "b612-400.woff2")])).join(""); } catch (e) { fontCss = ""; } // without the files the picture falls back to Arial
    return fontCss;
  }
  const pen = document.createElement("canvas").getContext("2d");
  function wrap(text, font, width) { pen.font = font; const out = []; let line = ""; for (const w of text.split(" ")) { const t = line ? line + " " + w : w; if (line && pen.measureText(t).width > width) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }

  // a chart with the look it has on the page written into it, so that it needs no style sheet
  const KEEP = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "opacity", "font-family", "font-size", "font-weight", "text-anchor", "display", "paint-order"];
  const PLAIN = { "fill-opacity": "1", "stroke-opacity": "1", opacity: "1", "stroke-dasharray": "none", "stroke-linecap": "butt", "stroke-linejoin": "miter", "text-anchor": "start", display: "inline", "paint-order": "normal" };
  async function standalone(svg) {
    const cl = svg.cloneNode(true), src = svg.querySelectorAll("*"), dst = cl.querySelectorAll("*"), jobs = [];
    src.forEach((el, i) => {
      const d = dst[i], cs = getComputedStyle(el), text = /^(text|tspan)$/.test(el.tagName), shape = /^(path|rect|circle|line|polyline|polygon|ellipse|text|tspan|use)$/.test(el.tagName);
      if (shape) KEEP.forEach((p) => { if (/^font|anchor/.test(p) && !text) return; const v = cs.getPropertyValue(p); if (v && v !== PLAIN[p] && !(p === "stroke-width" && cs.stroke === "none")) d.setAttribute(p, p === "stroke-width" || p === "font-size" ? parseFloat(v) : v.replace(/"/g, "")); });
      else if (cs.opacity !== "1") d.setAttribute("opacity", cs.opacity);
      d.removeAttribute("style"); d.removeAttribute("class"); [...d.attributes].forEach((a) => { if (/^data-|^role$|^aria-/.test(a.name)) d.removeAttribute(a.name); });
      if (el.tagName === "image") jobs.push(sharpen(d));
    });
    await Promise.all(jobs); cl.querySelectorAll("title").forEach((t) => t.remove());
    const vb = (svg.getAttribute("viewBox") || `0 0 ${svg.clientWidth} ${svg.clientHeight}`).split(/\s+/).map(Number);
    return { inner: cl.innerHTML, x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
  }
  // year plates are 365 by 24 pixels; enlarged here pixel by pixel, because other programs would blur them
  function sharpen(im) {
    return new Promise((done) => { const url = im.getAttribute("href"), p = new Image(); p.onload = () => { const k = p.width <= 400 ? 8 : 1; if (k > 1) { const c = document.createElement("canvas"); c.width = p.width * k; c.height = p.height * k; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(p, 0, 0, c.width, c.height); im.setAttribute("href", c.toDataURL("image/png")); } im.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", im.getAttribute("href")); done(); }; p.onerror = done; p.src = url; });
  }
  async function tableSvg(t) {
    const rows = [...t.rows].filter((r) => r.getClientRects().length).map((r) => [...r.cells].map((c) => ({ g: c.querySelector("svg"), t: c.querySelector("svg") ? "" : [...c.querySelectorAll("input")].length ? [...c.querySelectorAll("input")].map((i) => (i.type === "checkbox" ? (i.checked ? "×" : "") : i.value)).join(" ") + " " + clean(c) : clean(c), r: getComputedStyle(c).textAlign === "right" || getComputedStyle(c).textAlign === "end", h: c.tagName === "TH", bg: getComputedStyle(c).backgroundColor, ink: getComputedStyle(c).color, sw: (c.querySelector(".swatch") || { style: {} }).style.background })));
    if (!rows.length) return null;
    for (const r of rows) for (const c of r) if (c.g) c.g = await standalone(c.g); // small drawings inside a table
    const n = Math.max(...rows.map((r) => r.length)), F = `400 12px ${FIG}`; pen.font = F;
    const cw = Array.from({ length: n }, (_, k) => Math.min(340, Math.max(...rows.map((r) => (r[k] ? (r[k].g ? r[k].g.w : pen.measureText(r[k].t).width) + (r[k].sw ? 20 : 0) : 0)))) + 16), W = cw.reduce((a, b) => a + b, 0);
    let y = 0, s = "";
    for (const r of rows) { const cells = r.map((c, k) => wrap(c.t, F, cw[k] - 16 - (c.sw ? 20 : 0))), h = Math.max(Math.max(1, ...cells.map((c) => c.length)) * 16 + 8, ...r.map((c) => (c.g ? c.g.h + 4 : 0))); let x = 0;
      r.forEach((c, k) => { if (c.g) s += `<svg x="${x + 8}" y="${y + 2}" width="${c.g.w}" height="${c.g.h}" viewBox="${c.g.x} ${c.g.y} ${c.g.w} ${c.g.h}">${c.g.inner}</svg>`; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c.bg)) s += `<rect x="${x}" y="${y}" width="${cw[k]}" height="${h}" fill="${c.bg}"/>`; if (c.sw) s += `<rect x="${x + 8}" y="${y + 6}" width="12" height="12" fill="${c.sw}" stroke="#000"/>`; cells[k].forEach((l, i) => { s += `<text x="${c.r ? x + cw[k] - 8 : x + 8 + (c.sw ? 20 : 0)}" y="${y + 16 + i * 16}" font-family="${FIG}" font-size="12" fill="${c.ink}"${c.r ? ' text-anchor="end"' : ""}>${esc(l)}</text>`; }); x += cw[k]; });
      y += h; s += `<path d="M0 ${y}H${W}" stroke="${r[0] && r[0].h && r === rows[0] ? "#000" : "#c8c8c8"}"/>`; }
    return { inner: s, x: 0, y: 0, w: W, h: y + 1 };
  }

  async function plate(el, o) {
    const css = await fonts(); if (document.fonts && document.fonts.load) await Promise.all([`500 24px Ronzino`, `12px B612`].map((f) => document.fonts.load(f)));
    const B = el.querySelector(".body"), box = B.getBoundingClientRect(), top = (x) => !x.parentElement.closest("svg"), seen = (x) => x.getClientRects().length > 0;
    const svgs = [...B.querySelectorAll("svg")].filter((x) => top(x) && seen(x) && !x.closest("table")), tabs = [...B.querySelectorAll("table")].filter((t) => seen(t) && !t.closest("details"));
    const parts = []; for (const s of svgs) { const r = s.getBoundingClientRect(), d = await standalone(s); parts.push({ d, x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }); }
    for (const t of B.querySelectorAll("h4")) if (seen(t) && !t.closest("details, table")) { const r = t.getBoundingClientRect(), s = clean(t); pen.font = `500 16px ${WORD}`; parts.push({ d: { inner: `<text x="0" y="17" font-family="${WORD}" font-size="16" font-weight="500">${esc(s)}</text>`, x: 0, y: 0, w: Math.ceil(pen.measureText(s).width) + 4, h: 24 }, x: r.left - box.left, y: r.top - box.top, w: Math.ceil(pen.measureText(s).width) + 4, h: 24 }); } // the headings of paired drawings
    // charts keep the arrangement they have on the page; a phone page is saved at its own width
    const x0 = Math.min(0, ...parts.map((p) => p.x)), y0 = parts.length ? Math.min(...parts.map((p) => p.y)) : 0, bw = Math.max(0, ...parts.map((p) => p.x + p.w)) - x0, bh = parts.length ? Math.max(...parts.map((p) => p.y + p.h)) - y0 : 0;
    const T = (await Promise.all(tabs.map(tableSvg))).filter(Boolean);
    const inner = Math.max(592, bw, ...T.map((t) => t.w)), W = Math.ceil(inner + 2 * PAD); let y = PAD, s = "";
    const line = (t, size, lh, fam, wt, fill) => { for (const l of wrap(t, `${wt} ${size}px ${fam}`, inner)) { y += lh; s += `<text x="${PAD}" y="${y - lh * 0.28}" font-family="${fam}" font-size="${size}" font-weight="${wt}" fill="${fill || "#000"}"${size === 24 ? ' letter-spacing="-.48"' : ""}>${esc(l)}</text>`; } };
    const h3 = el.querySelector("h3"); if (h3) line(clean(h3), 24, 32, WORD, 500);
    const sub = el.querySelector(".sub"); if (sub && clean(sub)) line(clean(sub), 12, 16, FIG, 400);
    for (const c of el.querySelectorAll(".state")) if (seen(c) || "keep" in c.dataset) { y += 8; const t = wrap(clean(c), `400 12px ${FIG}`, inner - 16); pen.font = `400 12px ${FIG}`; const w = Math.max(...t.map((l) => pen.measureText(l).width)) + 16; s += `<rect x="${PAD}" y="${y}" width="${w.toFixed(1)}" height="${t.length * 16 + 4}"/>`; t.forEach((l, i) => { s += `<text x="${PAD + 8}" y="${y + 14 + i * 16}" font-family="${FIG}" font-size="12" fill="#fff">${esc(l)}</text>`; }); y += t.length * 16 + 4; }
    const sc = el.querySelector(".scale svg"); if (sc && seen(sc)) { const d = await standalone(sc); y += 16; s += `<svg x="${PAD}" y="${y}" width="${d.w}" height="${d.h}" viewBox="${d.x} ${d.y} ${d.w} ${d.h}">${d.inner}</svg>`; const u = el.querySelector(".scale").dataset.unit; if (u) s += `<text x="${PAD + d.w + 8}" y="${y + 11}" font-family="${FIG}" font-size="12">${esc(u)}</text>`; y += d.h; }
    y += 12;
    for (const p of parts) s += `<svg x="${(PAD + p.x - x0).toFixed(1)}" y="${(y + p.y - y0).toFixed(1)}" width="${p.w.toFixed(1)}" height="${p.h.toFixed(1)}" viewBox="${p.d.x} ${p.d.y} ${p.d.w} ${p.d.h}" overflow="visible">${p.d.inner}</svg>`; y += bh;
    for (const t of T) { y += 8; s += `<g transform="translate(${PAD} ${y})">${t.inner}</g>`; y += t.h; }
    const key = [...B.querySelectorAll(".legend > span")].filter(seen).map((k) => [k.querySelector("i") ? getComputedStyle(k.querySelector("i")).backgroundColor : null, clean(k), !!k.querySelector("i.k-rec")]);
    if (key.length) { y += 12; let x = 0; pen.font = `400 12px ${FIG}`; for (const [c, t, rec] of key) { const q = c ? 20 : 0, w = q + pen.measureText(t).width + 16; if (x && x + w > inner) { x = 0; y += 18; } s += (c ? `${rec ? `<rect x="${PAD + x + 1.5}" y="${y + 1.5}" width="9" height="9" fill="#fff" stroke="#000" stroke-width="3"/>` : `<rect x="${PAD + x + 0.5}" y="${y + 0.5}" width="11" height="11" fill="${c}" stroke="#000"/>`}` : "") + `<text x="${PAD + x + q}" y="${y + 10}" font-family="${FIG}" font-size="12">${esc(t)}</text>`; x += w; } y += 14; }
    const notes = [...B.querySelectorAll(".note")].filter((n) => seen(n) && !n.closest("table, details")); if (notes.length) y += 4; for (const n of notes) { y += 4; line(clean(n), 12, 16, FIG, 400); }
    y += 16; s += `<path d="M${PAD} ${y}H${W - PAD}" stroke="#000"/>`; y += 4; for (const t of o.source || []) line(t, 12, 16, FIG, 400, "#595959");
    const H = Math.ceil(y + PAD - 8);
    return { w: W, h: H, svg: `<svg xmlns="${NS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><title>${esc(h3 ? clean(h3) : o.name || "")}</title><style>${css}</style><rect width="${W}" height="${H}" fill="#fff"/>${s}</svg>` };
  }
  // writes the resolution (pixels per metre) into a PNG, after its header
  function dpi(b, ppm) {
    const c = new Uint8Array(21), v = new DataView(c.buffer); v.setUint32(0, 9); c.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); c[16] = 1;
    let r = 0xffffffff; for (let i = 4; i < 17; i++) { r ^= c[i]; for (let k = 0; k < 8; k++) r = r & 1 ? 0xedb88320 ^ (r >>> 1) : r >>> 1; } v.setUint32(17, (r ^ 0xffffffff) >>> 0);
    return new Blob([b.subarray(0, 33), c, b.subarray(33)], { type: "image/png" });
  }
  function png(p, scale) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = Math.round(p.w * scale); c.height = Math.round(p.h * scale); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); c.toBlob((b) => (b ? b.arrayBuffer().then((a) => res(dpi(new Uint8Array(a), 11339))) : rej(new Error("The picture could not be made."))), "image/png"); }; im.onerror = () => rej(new Error("The picture could not be made.")); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(p.svg); });
  }
  async function save(kind, el, o) {
    const p = await plate(el, o || {});
    const blob = kind === "svg" ? new Blob([p.svg], { type: "image/svg+xml" }) : await png(p, 3); // always three pixels for one, marked as 288 dpi, so that text has the same size in every picture of a report
    await (o.file || download)(o.name + "." + kind, blob);
  }
  function download(name, blob) { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  const name = (...t) => t.join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 .-]/g, " ").trim().replace(/\s+/g, "_").slice(0, 110);
  root.ClimaExport = { save, plate, png, download, name };
})(window);
