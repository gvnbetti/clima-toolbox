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
    const jobs = [];
    svg.querySelectorAll(SEL).forEach((e) => {
      if (e.closest("defs") || e.dataset.lines === "own") return;
      if (e._even) { e.style.strokeWidth = ""; e._even = 0; }
      const c = getComputedStyle(e), w = parseFloat(c.strokeWidth);
      if (c.stroke === "none" || !w || (c.strokeLinecap === "round" && /h0/.test(e.getAttribute("d") || ""))) return; // dots drawn as strokes
      const m = e.getScreenCTM(); if (!m) return;
      const k = c.vectorEffect === "non-scaling-stroke" ? 1 : Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
      const g = (a) => e.getAttribute(a), sharp = Math.abs(m.b) < 1e-6 && (e.tagName === "rect" ? !g("rx") : e.tagName === "line" && (g("x1") === g("x2") || g("y1") === g("y2")));
      jobs.push([e, want(w) / k, sharp]);
    });
    for (const [e, w, sharp] of jobs) { e.style.strokeWidth = w.toFixed(3).replace(/\.?0+$/, ""); e._even = 1; if (sharp) e.style.shapeRendering = "crispEdges"; }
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
