/* Clima Toolbox: one set of line weights for every drawing, on every screen size.
   1 px: frames, axes, grid (grey), outlines of bars and areas, second lines. 2 px: the data and its limits.
   3 px: only what the tool has chosen. The page itself has 1 px lines and 5 px walls.
   A drawing may ask for any width up to 1.4, up to 2.6, or more; it gets 1, 2 or 3 px as seen, also when it is scaled to fit.
   Leave a drawing out with data-lines="own". The export takes over the widths set here. */
(function () {
  "use strict";
  const SEL = "line,path,rect,circle,polyline,polygon,ellipse", want = (w) => (w <= 1.4 ? 1 : w <= 2.6 ? 2 : 3);
  function even(svg) {
    if (!svg.getClientRects().length || svg.dataset.lines === "own") return;
    const vb = svg.viewBox && svg.viewBox.baseVal, was = svg.getBoundingClientRect().width;
    if (vb && vb.width && was > vb.width + 1 && !svg.style.maxWidth && svg.querySelector("text")) svg.style.maxWidth = vb.width + "px"; // text keeps its size
    // elements with the same parent, class and stroke look the same: each kind is read once, not every element
    const jobs = [], kinds = new Map(), scale = new Map();
    svg.querySelectorAll(SEL).forEach((e) => {
      const g = (a) => e.getAttribute(a), st = g("stroke"); if (st === "none" && !g("class")) return;
      const pa = e.parentNode, own = e._even ? "" : g("style") || "", id = e.tagName + "|" + (g("class") || "") + "|" + st + "|" + g("stroke-width") + "|" + g("vector-effect") + "|" + g("stroke-linecap") + "|" + own;
      let m = kinds.get(pa); if (!m) kinds.set(pa, (m = new Map()));
      let q = m.get(id);
      if (q === undefined) {
        const had = e._even && e.style.strokeWidth; if (had) e.style.strokeWidth = "";
        const c = getComputedStyle(e), w = parseFloat(c.strokeWidth);
        q = c.stroke === "none" || !w || e.closest("defs") || e.dataset.lines === "own" ? null : { w: want(w), fix: c.vectorEffect === "non-scaling-stroke", round: c.strokeLinecap === "round" };
        if (had) e.style.strokeWidth = had;
        m.set(id, q);
      }
      if (!q || (q.round && /h0/.test(g("d") || ""))) return; // dots drawn as strokes
      let k = 1, flat = true;
      if (g("transform")) { const t = e.getScreenCTM(); if (!t) return; k = Math.sqrt(Math.abs(t.a * t.d - t.b * t.c)); flat = Math.abs(t.b) < 1e-6; }
      else { let t = scale.get(pa); if (!t) { const n = e.getScreenCTM(); if (!n) return; scale.set(pa, (t = [Math.sqrt(Math.abs(n.a * n.d - n.b * n.c)), Math.abs(n.b) < 1e-6])); } k = t[0]; flat = t[1]; }
      const w = +(q.w / (q.fix ? 1 : k || 1)).toFixed(3), sharp = flat && (e.tagName === "rect" ? !g("rx") : e.tagName === "line" && (g("x1") === g("x2") || g("y1") === g("y2")));
      if (e._even !== w) jobs.push([e, w, sharp]);
    });
    for (const [e, w, sharp] of jobs) { e._even = w; e.style.strokeWidth = w; if (sharp) e.style.shapeRendering = "crispEdges"; }
  }
  const size = new ResizeObserver((l) => l.forEach((x) => even(x.target))), top = (e) => { let s = e.closest && e.closest("svg"), t = s; while (s) { t = s; s = s.parentElement && s.parentElement.closest("svg"); } return t; };
  const seen = new WeakSet(), add = (s) => { if (!seen.has(s)) { seen.add(s); size.observe(s); } };
  function scan(list) {
    const todo = new Set();
    for (const r of list) { const s = r.target.nodeType === 1 && top(r.target); if (s) todo.add(s); else r.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; if (n.tagName === "svg") todo.add(n); else n.querySelectorAll("svg").forEach((x) => todo.add(top(x))); }); }
    todo.forEach((s) => { add(s); even(s); });
  }
  const start = () => { document.querySelectorAll("svg").forEach((s) => { const t = top(s); add(t); even(t); }); new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start);
})();
