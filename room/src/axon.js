/* The room as an axonometric drawing, seen from outside above facade A: walls, glass, shading, blinds, the floor coloured by
   useful daylight, dimensions, and the build-up as a plain list lined on one side.
   root.RoomAxon.draw(m, d, o): m = {room: engine geometry (W, D, H, windows, sensors), ua: useful daylight per sensor or null},
   d = the design (wwr, fixed, uglass, mass, shading, dayAch, nightAch, fans), o = {az, light, lines, small} */
(function (root) {
  "use strict";
  const A = Math.cos(Math.PI / 6), r1 = (x) => Math.round(x * 10) / 10;
  const LIGHT = ["#5a5f66", "#8f8c80", "#c4b680", "#ecd672", "#fff0a0"], LIM = [0.4, 0.5, 0.6, 0.7], NAMES = ["below 40 %", "40 to 50", "50 to 60", "60 to 70", "above 70"];
  function draw(m, d, o) {
    const c = m.room, W = c.W, D = c.D, H = c.H, small = !!o.small, k = small ? 0.6 : 1, slim = !small && o.w && o.w < 480, px = small ? Math.min(26, 210 / ((W + D) * A)) : Math.min(50, 414 / ((W + D) * A), o.w ? (o.w - (slim ? 84 : 130)) / ((W + D + 0.2) * A) : 50), t = { light: 0.08, medium: 0.2, heavy: 0.36, vheavy: 0.5 }[d.mass] || 0.2;
    const mg = small ? 6 : slim ? 20 : 64, ox = (D + 0.2) * A * px + mg, oy = H * px + 10;
    const Q = (x, y, z) => [ox + (x - y) * A * px, oy + (x + y) * 0.5 * px - z * px], q = (v) => { const p = Q(v[0], v[1], v[2]); return r1(p[0]) + " " + r1(p[1]); };
    const pl = (v, fill, sw, x) => `<path d="M${v.map(q).join("L")}Z" fill="${fill}" stroke="#000" stroke-width="${r1(sw * k)}" stroke-linejoin="round"${x || ""}/>`, ln = (v, sw, x) => `<path d="M${v.map(q).join("L")}" fill="none" stroke="#000" stroke-width="${r1(sw * k)}"${x || ""}/>`;
    let s = "";
    // floor slab, thicker with more thermal mass
    const mass = { light: ["#fff", "#fff"], medium: ["#000", "#777"], heavy: ["#000", "#000"], vheavy: ["#000", "#000"] }[d.mass] || ["#fff", "#fff"];
    s += pl([[0, D, 0], [W, D, 0], [W, D, -t], [0, D, -t]], mass[0], 1) + pl([[W, 0, 0], [W, D, 0], [W, D, -t], [W, 0, -t]], mass[1], 1) + pl([[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]], "#fff", 1);
    if (o.light && m.ua) {
      const S = c.sensors, sx = Math.abs(S[1][0] - S[0][0]) || 0.5; let sy = 0.5; for (let i = 1; i < S.length; i++) if (S[i][1] !== S[0][1]) { sy = Math.abs(S[i][1] - S[0][1]); break; }
      const xs = [...new Set(S.map((p) => p[0]))].sort((a, b) => a - b), ys = [...new Set(S.map((p) => p[1]))].sort((a, b) => a - b), edge = (v, a, L) => { const i = a.indexOf(v); return [i ? (a[i - 1] + v) / 2 : 0, i < a.length - 1 ? (a[i + 1] + v) / 2 : L]; };
      S.forEach((p, i) => { const [xa, xb] = edge(p[0], xs, W), [ya, yb] = edge(p[1], ys, D), u = m.ua[i]; let j = 0; while (j < 4 && u >= LIM[j]) j++; const f = LIGHT[j];
        s += `<path d="M${q([xa, D - ya, 0])}L${q([xb, D - ya, 0])}L${q([xb, D - yb, 0])}L${q([xa, D - yb, 0])}Z" fill="${f}" stroke="${f}" stroke-width="1"><title>Useful daylight in ${Math.round(100 * u)} % of the hours</title></path>`; });
    } else if (!small) { for (let i = 1; i < D; i++) s += ln([[0, i, 0], [W, i, 0]], 1).replace("#000", "#c8c8c8"); for (let i = 1; i < W; i++) s += ln([[i, 0, 0], [i, D, 0]], 1).replace("#000", "#c8c8c8"); }
    // one facade: P(a, z, out) gives the point at a metres along the wall, z high, out metres outside
    const facade = (g, P, L, seenInside) => {
      const F = (a, b, z0, z1, e) => [P(a, z0, e || 0), P(b, z0, e || 0), P(b, z1, e || 0), P(a, z1, e || 0)], slats = (e) => { let z = g.z1, p = ""; for (; z > g.z0 + (g.z1 - g.z0) * 0.45; z -= small ? 0.22 : 0.11) p += ln([P(g.x0, z, e), P(g.x1, z, e)], 1); return p; };
      let u = ""; const wall = ' fill-opacity=".9"';
      const [ho, fi, ex] = { none: [0, 0, 0], oh05: [0.5, 0, 0.3], oh10: [1, 0, 0.3], fin05: [0, 0.5, 0], box05: [0.5, 0.5, 0] }[d.fixed] || [0, 0, 0], e = Math.min(ex, g.x0, L - g.x1), G = "#c9cdd1", fo = ' fill-opacity=".92"';
      const dev = () => { let v = ""; for (const x of fi ? [g.x0, g.x1] : []) v += pl([P(x, g.z0, 0), P(x, g.z0, fi), P(x, g.z1, fi), P(x, g.z1, 0)], G, 1.4, fo); if (ho) v += pl([P(g.x0 - e, g.z1, 0), P(g.x1 + e, g.z1, 0), P(g.x1 + e, g.z1, ho), P(g.x0 - e, g.z1, ho)], G, 1.8, fo); return v; };
      const outer = d.shading === 2 ? slats(0.12) : "", inner = d.shading === 1 ? slats(-0.12) : "";
      if (seenInside) u += outer + dev(); else u += inner;
      u += pl(F(0, L, 0, g.z0), "#fff", 0.8, wall) + pl(F(0, L, g.z1, H), "#fff", 0.8, wall) + pl(F(0, g.x0, g.z0, g.z1), "#fff", 0.8, wall) + pl(F(g.x1, L, g.z0, g.z1), "#fff", 0.8, wall);
      u += pl(F(g.x0, g.x1, g.z0, g.z1), "#fff", 1.8, ' fill-opacity=".25"');
      if (!small) for (let i = 1; i < (d.uglass < 1 ? 3 : 2); i++) { const w = i * 0.045; u += pl(F(g.x0 + w, g.x1 - w, g.z0 + w, g.z1 - w), "none", 0.7); }
      const sw = Math.min(0.9, (g.x1 - g.x0) / 2), xs = g.x1 - sw; u += ln([P(xs, g.z0, 0), P(xs, g.z1, 0)], 1);
      if (!small && d.dayAch === 2) u += pl([P(xs, g.z0, 0), P(xs + sw * 0.6, g.z0, -sw * 0.7), P(xs + sw * 0.6, g.z1, -sw * 0.7), P(xs, g.z1, 0)], "#fff", 1.4, ' fill-opacity=".6"');
      else if (!small && (d.nightAch || d.dayAch)) u += pl([P(xs, g.z0, 0), P(g.x1, g.z0, 0), P(g.x1, g.z1, -0.2), P(xs, g.z1, -0.2)], "#fff", 1.4, ' fill-opacity=".6"');
      if (seenInside) u += inner; else u += outer;
      u += pl(F(0, L, 0, H), "none", 1.8); if (!seenInside) u += dev();
      return u;
    };
    const wA = c.windows.find((w) => w.wall === "A"), wB = c.windows.find((w) => w.wall === "B");
    if (wB) s += facade(wB, (a, z, e) => [-e, D - a, z], D, true); else s += ln([[0, 0, 0], [0, 0, H]], 1);
    s += ln([[W, 0, 0], [W, 0, H]], 1.8) + ln([[0, D, H], [0, 0, H], [W, 0, H], [W, D, H]], 1.8);
    if (d.fans && !small) { const a = W / 2, b = D / 2, z = H - 0.3; s += ln([[a, b, H], [a, b, z]], 1.4) + ln([[a - 0.7, b, z], [a + 0.7, b, z]], 4) + ln([[a, b - 0.7, z], [a, b + 0.7, z]], 4); }
    if (wA) s += facade(wA, (a, z, e) => [a, D + e, z], W, false);
    let bottom = oy + (W + D) * 0.5 * px + t * px, right = ox + W * A * px, label = "";
    if (!small) {
      const dim = (a, b, n) => { const p = Q(...a), z = Q(...b), an = Math.atan2(z[1] - p[1], z[0] - p[0]) * 180 / Math.PI, h = [(p[0] + z[0]) / 2, (p[1] + z[1]) / 2]; return ln([a, b], 0.8) + [p, z].map((v) => `<path d="M${r1(v[0] - 4)} ${r1(v[1] + 4)}l8 -8" stroke="#000"/>`).join("") + `<text transform="translate(${r1(h[0])} ${r1(h[1])}) rotate(${r1(an > 90 ? an - 180 : an < -90 ? an + 180 : an)})" y="17" text-anchor="middle">${n}</text>`; };
      const M = (v) => (Math.round(v * 100) / 100).toFixed(2) + " m", y = D + 1.2; s += dim([0, y, -t], [W, y, -t], M(W)) + dim([W + 0.6, D, -t], [W + 0.6, 0, -t], M(D)); const h = Q(W, 0, H / 2); s += `<text x="${r1(h[0] + 10)}" y="${r1(h[1] + 4)}">${M(H)}</text>`;
      right += 64; bottom += 1.2 * 0.5 * px + 24;
      // north
      const n = o.az * Math.PI / 180, nx = Math.sin(n), ny = Math.cos(n), v = [(nx - ny) * A * 22, (nx + ny) * 0.5 * 22], b0 = [right - 34, bottom - 40], e = [b0[0] + v[0], b0[1] + v[1]], l = Math.hypot(v[0], v[1]), un = [v[0] / l, v[1] / l];
      s += `<path d="M${r1(b0[0] - v[0])} ${r1(b0[1] - v[1])}L${r1(e[0])} ${r1(e[1])}M${r1(e[0] - un[0] * 7 - un[1] * 4)} ${r1(e[1] - un[1] * 7 + un[0] * 4)}L${r1(e[0])} ${r1(e[1])}L${r1(e[0] - un[0] * 7 + un[1] * 4)} ${r1(e[1] - un[1] * 7 - un[0] * 4)}" fill="none" stroke="#000" stroke-width="1.4"/><text x="${r1(e[0] + un[0] * 11)}" y="${r1(e[1] + un[1] * 11 + 4)}" text-anchor="middle">N</text>`;
      if (o.lines) { label = o.lines.map((x, i) => `<text x="0" y="${r1(bottom + 22 + i * 18)}">${x}</text>`).join(""); bottom += 22 + (o.lines.length - 1) * 18 + 8; }
    } else { bottom += 6; right += 6; }
    return `<svg viewBox="0 0 ${Math.ceil(right)} ${Math.ceil(bottom)}" role="img" aria-label="The room as an axonometric drawing">${s}${label}</svg>`;
  }
  root.RoomAxon = { draw, LIGHT, NAMES };
})(typeof window !== "undefined" ? window : globalThis);
