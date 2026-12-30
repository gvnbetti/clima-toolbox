/* The switch between SI and imperial units, one for Macro, Compare, Morph and Micro. The choice is kept in the browser under
   "newclima.units", so it holds in every tool. Calculations, weather files and CSV downloads stay in SI; macro/kit.js (K.U) converts
   what is shown. Load it after kit.js.
     ClimaUnits.init(section, redraw)   writes the switch into a <section> of the settings (without its title into any other element); redraw() draws the page again
     ClimaUnits.text(element)           a text of the page that holds SI values: shown in the chosen units from then on */
(function (root) {
  "use strict";
  const U = root.K.U, KEY = "newclima.units", texts = new Map(); let box = null, redraw = () => {};
  function read() { try { const u = JSON.parse(localStorage.getItem(KEY) || "null"); if (u) { U.sys = u.sys === "ip" ? "ip" : "si"; U.wind = u.wind === "kmh" ? "kmh" : "ms"; } } catch (e) { /* storage unavailable: SI */ } }
  function sync() {
    if (box) { for (const b of box.querySelectorAll("[data-v]")) b.setAttribute("aria-pressed", String(b.dataset.v === U.sys)); const w = box.querySelector("input"); w.disabled = U.sys === "ip"; w.checked = U.wind === "kmh"; w.parentNode.style.opacity = U.sys === "ip" ? 0.5 : 1; }
    for (const [el, html] of texts) el.innerHTML = U.text(html);
  }
  function apply() { try { localStorage.setItem(KEY, JSON.stringify({ sys: U.sys, wind: U.wind })); } catch (e) { /* storage unavailable */ } sync(); redraw(); }
  root.ClimaUnits = {
    init(section, fn) {
      box = section; redraw = fn;
      box.innerHTML = (box.tagName === "SECTION" ? "<h3>Units</h3>" : "") + '<div class="seg" id="unitSeg"><button type="button" data-v="si">International (SI)</button><button type="button" data-v="ip">Imperial (IP)</button></div><label class="chk" id="windlab"><input type="checkbox" id="windkmh"> Wind speed in km/h</label><p class="note">Calculations run in SI; only what is shown changes. Weather files and CSV files stay in SI.</p>';
      box.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b && b.dataset.v !== U.sys) { U.sys = b.dataset.v; apply(); } });
      box.querySelector("input").addEventListener("change", (e) => { U.wind = e.target.checked ? "kmh" : "ms"; apply(); });
      addEventListener("storage", (e) => { if (e.key === KEY) { read(); sync(); redraw(); } }); // changed in another tab
      sync();
    },
    text(el) { if (el && !texts.has(el)) { texts.set(el, el.innerHTML); el.innerHTML = U.text(el.innerHTML); } }
  };
  read();
})(window);
