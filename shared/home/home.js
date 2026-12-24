/* The strip of drawings on the home page: changes every six seconds, stops under the pointer or on "Pause", and shows a tool's own drawing while its row is pointed at */
(function () {
  const $ = (id) => document.getElementById(id), S = window.STRIPS, dots = [...$("dots").children], still = matchMedia("(prefers-reduced-motion: reduce)").matches; let k = 0, timer = 0, play = !still, held = false;
  const show = (i) => {
    if (i < 0 || i === k) return; k = i; const s = S[k], b = $("st"); while (b.children.length > 1) b.firstElementChild.remove();
    b.insertAdjacentHTML("beforeend", s.h); const n = b.lastElementChild, clear = () => { while (n.previousElementSibling) n.previousElementSibling.remove(); }; if (still) clear(); else { n.className = "new"; n.addEventListener("animationend", clear); }
    $("ct").textContent = s.t; $("cs").textContent = s.s; $("lg").innerHTML = s.l; $("cf").textContent = s.tool; dots.forEach((d, j) => (j === k ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
  };
  const next = () => { clearTimeout(timer); if (play && !held) timer = setTimeout(() => { if (!document.hidden) show((k + 1) % S.length); next(); }, 6000); };
  const of = (t) => (S[k].tool === t ? k : S.findIndex((s) => s.tool === t));
  if (matchMedia("(hover: hover)").matches) document.querySelectorAll(".row").forEach((r) => { let w = 0; const on = () => { held = true; clearTimeout(timer); w = setTimeout(() => show(of(r.dataset.t)), 140); }, off = () => { clearTimeout(w); held = false; next(); }; r.addEventListener("mouseenter", on); r.addEventListener("mouseleave", off); r.addEventListener("focus", on); r.addEventListener("blur", off); });
  dots.forEach((d, i) => d.addEventListener("click", () => { show(i); next(); }));
  const lab = () => { $("pause").textContent = play ? "Pause" : "Play"; }; $("pause").addEventListener("click", () => { play = !play; lab(); next(); }); lab(); next();
})();
