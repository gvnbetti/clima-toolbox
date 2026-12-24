/* The room as an axonometric drawing. Same function for the page and for the small strip.
   d: {w: share of glass, f: none|oh05|oh10|fin05|box05, u: 1.3|0.8, m: light|medium|heavy, b: 0|1|2, n: 0|1}
   o: {px, map: 63 letters A to J (tenths), dims, labels, line} */
(function (root) {
  const A = Math.cos(Math.PI / 6), W = 4.05, D = 5, H = 3, r1 = (x) => Math.round(x * 10) / 10;
  const LIGHT = ["#5a5f66", "#8f8c80", "#c4b680", "#ecd672", "#fff0a0"];
  function win(s) { const a = s * W * H * 0.7, head = H - 0.2; let sill = 0.85, h = head - sill, w = a / h; if (w > W - 0.2) { w = W - 0.2; h = a / w; sill = Math.max(0.05, head - h); h = head - sill; } return { x0: (W - w) / 2, x1: (W + w) / 2, z0: sill, z1: head }; }
  function axon(d, o) {
    const px = o.px, ox = o.ox, oy = o.oy, k = o.line || 1;
    const Q = (x, y, z) => [ox + (x - y) * A * px, oy + (x + y) * 0.5 * px - z * px], q = (v) => { const p = Q(v[0], v[1], v[2]); return r1(p[0]) + " " + r1(p[1]); };
    const pl = (v, fill, sw, x) => `<path d="M${v.map(q).join("L")}Z" fill="${fill}" stroke="#000" stroke-width="${sw * k}" stroke-linejoin="round"${x || ""}/>`, ln = (v, sw, x) => `<path d="M${v.map(q).join("L")}" fill="none" stroke="#000" stroke-width="${sw * k}"${x || ""}/>`;
    const g = win(d.w), y = D; let s = "";
    // floor slab, thicker with more thermal mass
    const t = { light: 0.08, medium: 0.2, heavy: 0.36 }[d.m];
    s += pl([[0, D, 0], [W, D, 0], [W, D, -t], [0, D, -t]], d.m === "light" ? "#fff" : "#000", 1) + pl([[W, 0, 0], [W, D, 0], [W, D, -t], [W, 0, -t]], d.m === "light" ? "#fff" : d.m === "medium" ? "#777" : "#000", 1);
    s += pl([[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]], "#fff", 1);
    if (o.map) for (let j = 0; j < 9; j++) for (let i = 0; i < 7; i++) {
      const c = LIGHT[Math.max(0, Math.min(4, o.map.charCodeAt(j * 7 + i) - 68))], xa = i * W / 7, xb = (i + 1) * W / 7, ya = D - j * D / 9, yb = D - (j + 1) * D / 9;
      s += `<path d="M${q([xa, ya, 0])}L${q([xb, ya, 0])}L${q([xb, yb, 0])}L${q([xa, yb, 0])}Z" fill="${c}" stroke="${k < 1 ? c : "#000"}" stroke-width="${k < 1 ? 0.3 : 0.4}"/>`;
    } else { for (let i = 1; i < 5; i++) s += ln([[0, i, 0], [W, i, 0]], 0.3); for (let i = 1; i <= 4; i++) s += ln([[i, 0, 0], [i, D, 0]], 0.3); }
    s += ln([[0, 0, 0], [0, 0, H]], 1) + ln([[W, 0, 0], [W, 0, H]], 1.8) + ln([[0, D, H], [0, 0, H], [W, 0, H], [W, D, H]], 1.8);
    // blinds behind the glass
    const slats = (yy) => { let z = g.z1, p = ""; for (; z > g.z0 + (g.z1 - g.z0) * 0.45; z -= 0.11) p += ln([[g.x0, yy, z], [g.x1, yy, z]], 1); return p; };
    if (d.b === 1) s += slats(y - 0.12);
    const wall = ' fill-opacity=".9"';
    s += pl([[0, y, 0], [W, y, 0], [W, y, g.z0], [0, y, g.z0]], "#fff", 0.8, wall) + pl([[0, y, g.z1], [W, y, g.z1], [W, y, H], [0, y, H]], "#fff", 0.8, wall) + pl([[0, y, g.z0], [g.x0, y, g.z0], [g.x0, y, g.z1], [0, y, g.z1]], "#fff", 0.8, wall) + pl([[g.x1, y, g.z0], [W, y, g.z0], [W, y, g.z1], [g.x1, y, g.z1]], "#fff", 0.8, wall);
    s += pl([[g.x0, y, g.z0], [g.x1, y, g.z0], [g.x1, y, g.z1], [g.x0, y, g.z1]], "#fff", 1.8, ' fill-opacity=".25"');
    if (k >= 1) for (let i = 1; i < (d.u < 1 ? 3 : 2); i++) { const e = i * 0.045; s += pl([[g.x0 + e, y, g.z0 + e], [g.x1 - e, y, g.z0 + e], [g.x1 - e, y, g.z1 - e], [g.x0 + e, y, g.z1 - e]], "none", 0.7); }
    const sw = Math.min(0.9, (g.x1 - g.x0) / 2), xs = g.x1 - sw; s += ln([[xs, y, g.z0], [xs, y, g.z1]], 1);
    if (d.n && k >= 1) s += pl([[xs, y, g.z0], [g.x1, y, g.z0], [g.x1, y - 0.2, g.z1], [xs, y - 0.2, g.z1]], "#fff", 1.4, ' fill-opacity=".6"');
    if (d.b === 2) s += slats(y + 0.12);
    s += pl([[0, y, 0], [W, y, 0], [W, y, H], [0, y, H]], "none", 1.8);
    const SH = "#c9cdd1", fo = ' fill-opacity=".92"', dep = { none: [0, 0], oh05: [0.5, 0, 0.3], oh10: [1, 0, 0.3], fin05: [0, 0.5], box05: [0.5, 0.5, 0] }[d.f];
    const e = Math.min(dep[2] || 0, g.x0);
    if (dep[1]) s += pl([[g.x0, y, g.z0], [g.x0, y + dep[1], g.z0], [g.x0, y + dep[1], g.z1], [g.x0, y, g.z1]], SH, 1.4, fo);
    if (dep[1]) s += pl([[g.x1, y, g.z0], [g.x1, y + dep[1], g.z0], [g.x1, y + dep[1], g.z1], [g.x1, y, g.z1]], SH, 1.4, fo);
    if (dep[0]) s += pl([[g.x0 - e, y, g.z1], [g.x1 + e, y, g.z1], [g.x1 + e, y + dep[0], g.z1], [g.x0 - e, y + dep[0], g.z1]], SH, 1.8, fo);
    if (o.dims) {
      const dim = (a, b, n) => { const p = Q(...a), z = Q(...b), an = Math.atan2(z[1] - p[1], z[0] - p[0]) * 180 / Math.PI, m = [(p[0] + z[0]) / 2, (p[1] + z[1]) / 2]; return ln([a, b], 0.8) + [p, z].map((c) => `<path d="M${r1(c[0] - 4)} ${r1(c[1] + 4)}l8 -8" stroke="#000"/>`).join("") + `<text transform="translate(${r1(m[0])} ${r1(m[1])}) rotate(${r1(an > 90 ? an - 180 : an < -90 ? an + 180 : an)})" y="17" text-anchor="middle">${n}</text>`; };
      s += dim([0, D + 1.15, -t], [W, D + 1.15, -t], "4.05 m") + dim([W + 0.6, D, -t], [W + 0.6, 0, -t], "5.00 m"); const h = Q(W, 0, 1.5); s += `<text x="${r1(h[0] + 10)}" y="${r1(h[1] + 4)}">3.00 m</text>`;
    }
    // the build-up as a plain list, lined on one side
    if (o.label) s += `<g class="lab">` + o.label.lines.map((t, k) => `<text x="${o.label.x}" y="${o.label.y + k * o.label.step}">${t}</text>`).join("") + "</g>";
    return s;
  }
  root.Axon = { axon, win, LIGHT };
  if (typeof module !== "undefined") module.exports = root.Axon;
})(typeof window !== "undefined" ? window : globalThis);
