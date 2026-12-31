/* "Quick tour": a short tour of a tool. It outlines the real control and says in a sentence or two what it does.
   It starts only when the person presses the button under the tool's name (#tourBtn), and the page can be used while it runs.
   A step: at = one or more selectors (outlined together), t = title, x = text, open = a group of settings to open for the step.
   Steps whose control is not on the page at that moment are left out, so one list serves the opening sheet and the results. */
(function () {
  "use strict";
  const TOURS = {
    map: [
      { at: "#q", t: "Find a place", x: "Type a city or a place. The nearest stations appear below, and on the map." },
      { at: "#map", t: "Or use the map", x: "Every dot is a weather station. Zoom in and press one to see its files." },
      { at: ["#site", "#near"], t: "Choose a file", x: "Stations near your place, with distance and height. Prefer a similar height and recent years." },
      { at: "#legend", t: "Climates", x: "The colours are the main climate groups. Press one to hide or show it." },
      { at: ".steps", t: "Then", x: "Download the ZIP and drop it into one of the other tools. There is no need to unpack it." }],
    morph: [
      { at: "#aside .scr > section:nth-of-type(1)", t: "Weather file", x: "Start with your own file, or with one of the cities that come with Morph." },
      { at: "#aside .scr > section:nth-of-type(2)", t: "Future climate", x: "Shift the file to a level of global warming. Present leaves it as recorded." },
      { at: "#aside .scr > section:nth-of-type(3)", t: "Urban context", x: "Move the climate into the city. Choose a neighbourhood first, then set the sky in view, the vegetation and the tree canopy." },
      { at: "#main .part > header", t: "What changes", x: "The result in one sentence. The drawings below show it hour by hour and month by month." },
      { at: "#act", t: "Download", x: "Saves the new weather file. Open it in Compare, Macro, Micro or Room, or in your simulation program." }],
    compare: [
      { at: "#open .ways > section:nth-child(1)", t: "File A", x: "The climate you know. Drop a file here, or press one of the cities." },
      { at: "#open .ways > section:nth-child(2)", t: "File B", x: "The climate you design for. It can also be the same place, changed in Morph." },
      { at: "#goon", t: "Compare", x: "Once both files are chosen, this opens the comparison." },
      { at: ["#toc", ".sheetbar"], t: "The sheets", x: "Each sheet compares one part of the climate. A is always blue, B always orange." },
      { at: "#main .part:not([hidden]) > header", t: "In words", x: "What stays the same and what changes. Press an underlined number to see the drawing it comes from." },
      { at: "#main .part:not([hidden]) .drawing .save", t: "Save a drawing", x: "SVG and PNG save the drawing with its title and units, CSV saves the numbers. The question mark explains it." },
      { at: "#settingsBtn", t: "Settings", x: "Look at some months or hours only, align the seasons of the two hemispheres, or change the comfort model." }],
    macro: [
      { at: "#open .ways > section:nth-child(1)", t: "Your own file", x: "Drop a weather file here, as an EPW or a ZIP. It stays in your browser." },
      { at: "#open .ways > section:nth-child(2)", t: "No file yet?", x: "Map finds the right file for your place." },
      { at: "#open .ready", t: "Or start with a city", x: "Press a city to open its climate." },
      { at: ["#toc", ".sheetbar"], t: "The sheets", x: "Fourteen sheets, from temperature and sun to design strategies. Overview is a good start." },
      { at: "#main .part:not([hidden]) > header", t: "In words", x: "What this climate means for a building. Press an underlined number to see the drawing it comes from." },
      { at: "#main .part:not([hidden]) .drawing .save", t: "Save a drawing", x: "SVG and PNG save the drawing with its title and units, CSV saves the numbers. The question mark explains it." },
      { at: "#settingsBtn", t: "Settings", x: "Look at some months or hours only, or change units and colour scales." },
      { at: "#changeFile", t: "Another climate", x: "Open another file. For a warmer future or a city, change the file in Morph first." }],
    micro: [
      { at: "#aside .scr > section", t: "Climate", x: "Choose a place, or drop your own weather file." },
      { at: "#s_opt", open: "#s_opt", t: "Options to compare", x: "Shade, ground, wind and walls. A black option is included. Press it to leave it out." },
      { at: "#act", t: "Compute", x: "Press this after you change the climate or the options." },
      { at: "#d-measures", t: "What each measure brings", x: "Hours that get better to the right, hours that get worse to the left. Press a row to take the measure into your space." },
      { at: "#tabs", t: "More results", x: "The best combination, every hour of the year, and all combinations in one table." }],
    room: [
      { at: "#inputs > section:first-child", t: "Climate", x: "Choose a place, or drop your own weather file.", when: () => !results() },
      { at: ["#s_use", "#s_room", "#s_build"], t: "Describe the room", x: "Each line shows the present choice. Press a line to change it.", when: () => !results() },
      { at: "#s_strat", t: "Strategies to test", x: "Leave out what you cannot build. Everything else is searched for you.", when: () => !results() },
      { at: "#act", t: "Run", x: "Starts the search. It takes a few minutes on a computer, longer on a phone.", when: () => !results() },
      { at: "#exrun", t: "Or look first", x: "Opens a finished example, without waiting.", when: () => !results() },
      { at: "#rtabs", t: "The rooms", x: "All rooms side by side, or one room at a time.", when: results },
      { at: "#ptop", t: "What matters most", x: "Give more weight to daylight, comfort, energy or carbon. The recommendations follow.", when: results },
      { at: "#ovcards", t: "Recommendations", x: "The best design for each facade. Press a card to open the room.", when: results },
      { at: ".sw", t: "Change the design", x: "The heavy outline is the recommendation, black is your own choice. Press an option to see what it does.", when: results },
      { at: ".sidefoot", t: "Inputs and saving", x: "Show the inputs again for a new run, save the results, or write a report.", when: results }],
    budget: [
      { at: ["#s_ctry", "#s_area", "#aside .scr > section"], t: "Your building", x: "Country, year of completion, and floor area by use. Press a line to change it." },
      { at: "#figs", t: "Two budgets", x: "Left, what the pathways of the building sector allow. Right, a share of what remains of the global budget. Press one to see it in the drawing." },
      { at: "#s_alloc", open: "#s_alloc", t: "How the global budget is shared out", x: "The temperature limit, the probability and the country's share. They change the allocated budget only." },
      { at: "#d-main", t: "Year by year", x: "Each bar is a year of completion. Press one to choose its year." },
      { at: "#tabs", t: "More sheets", x: "The budget by use and by component, and a check of your own LCA." }],
  };
  const $ = (q) => document.querySelector(q), btn = $("#tourBtn"), tool = document.currentScript.dataset.tour, narrow = () => innerWidth <= 900;
  function results() { return !!$("#results") && !$("#results").hidden && !document.body.classList.contains("rc-running"); }
  if (!btn || !TOURS[tool]) return;
  const aside = $("#aside"), sel = (s) => [].concat(s.at), shown = (e) => e.getClientRects().length > 0;
  const els = (s) => sel(s).flatMap((q) => { const a = [...document.querySelectorAll(q)]; return q.startsWith("#main") ? a.filter(shown).slice(0, 1) : a.slice(0, 1); }).filter(shown);
  // the column or box that scrolls round a control, if it does
  const scroller = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return null; };
  let steps = [], n = -1, opened = null, unfolded = false, lost = 0, frame = 0, box, card, last = "";

  /* the settings column folds away on a phone, and groups of settings are closed: opened for a step, closed after it */
  const fold = (open) => { const b = $("#aside .foldbtn"); if (b && aside.classList.contains("folded") === open) b.click(); };
  function enter(s) {
    const inScr = sel(s).some((q) => { const e = $(q); return e && e.closest(".scr") && e.closest("section, .set"); });
    if (narrow() && $("#aside .foldbtn")) { if (inScr && aside.classList.contains("folded")) { fold(true); unfolded = true; } else if (!inScr && unfolded) { fold(false); unfolded = false; } }
    if (opened && s.open !== opened) { $(opened).open = false; opened = null; }
    if (s.open && !$(s.open).open) { $(s.open).open = true; opened = s.open; }
  }
  function leave() { if (opened) { $(opened).open = false; opened = null; } if (unfolded) { fold(false); unfolded = false; } }
  function list() { // the steps that exist on the page as it is now
    const f = aside && aside.classList.contains("folded"); if (f) aside.classList.remove("folded");
    const l = TOURS[tool].filter((s) => (!s.when || s.when()) && els(s).length);
    if (f) aside.classList.add("folded"); return l;
  }
  function start() {
    steps = list(); if (!steps.length) return;
    if (!box) build();
    box.hidden = card.hidden = false; lost = 0; go(0); cancelAnimationFrame(frame); follow();
  }
  function end() { if (n < 0) return; n = -1; cancelAnimationFrame(frame); leave(); box.hidden = card.hidden = true; btn.focus({ preventScroll: !narrow() }); }
  function go(i) {
    if (i >= steps.length) return end();
    n = Math.max(0, i); const s = steps[n]; enter(s);
    card.querySelector(".tn").textContent = `${n + 1} of ${steps.length}`; card.querySelector("h4").textContent = s.t; card.querySelector(".tx").textContent = s.x;
    card.querySelector("[data-go='-1']").disabled = n === 0; card.querySelector("[data-go='1']").textContent = n === steps.length - 1 ? "Done" : "Next";
    show(s); last = ""; place(); card.querySelector("[data-go='1']").focus({ preventScroll: true });
  }
  function show(s) { // brings the control into view, clear of the bars and of the card
    const e = els(s)[0]; if (!e || e.closest(".act")) return;
    const scr = scroller(e), r = rect(s, true);
    if (scr) { const c = scr.getBoundingClientRect(); if (r.top < c.top || r.bottom > c.bottom) scr.scrollTop += r.top - c.top - (r.height > c.height ? 0 : Math.max(0, (c.height - r.height) / 2)); }
    const q = rect(s, true), top = narrow() ? 72 : 24, room = narrow() ? innerHeight * 0.5 : innerHeight - 24;
    if (q.top < top || q.bottom > room) scrollBy(0, q.top - top);
  }
  function rect(s, whole) { // the outline round all controls of a step; whole = also what is scrolled away
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const e of els(s)) {
      let r = e.getBoundingClientRect(), t = r.top, m = r.bottom; const scr = whole ? null : scroller(e);
      if (scr) { const k = scr.getBoundingClientRect(); t = Math.max(t, k.top); m = Math.min(m, k.bottom); if (m <= t) continue; }
      a = Math.min(a, r.left); b = Math.min(b, t); c = Math.max(c, r.right); d = Math.max(d, m);
    }
    return { left: a, top: b, right: c, bottom: d, width: c - a, height: d - b };
  }
  function place() {
    const r = rect(steps[n]); if (!isFinite(r.left)) return;
    const w = card.offsetWidth, h = card.offsetHeight, key = [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight, w, h].map(Math.round).join(); if (key === last) return; last = key;
    const g = 16, top = Math.max(5, r.top), bot = Math.min(innerHeight - 5, r.bottom), lef = Math.max(5, r.left), rig = Math.min(innerWidth - 5, r.right);
    Object.assign(box.style, { left: lef + "px", top: top + "px", width: Math.max(0, rig - lef) + "px", height: Math.max(0, bot - top) + "px" });
    const midY = Math.max(g, Math.min(innerHeight - h - g, top));
    let x, y;
    if (narrow()) { x = 8; y = innerHeight - bot > h + g ? innerHeight - h - 8 : top > h + g ? top - h - g : innerHeight - h - 8; }
    else if (innerWidth - rig > w + 2 * g) { x = rig + g; y = midY; }
    else if (innerHeight - bot > h + 2 * g) { x = Math.min(lef, innerWidth - w - g); y = bot + g; }
    else if (top > h + 2 * g) { x = Math.min(lef, innerWidth - w - g); y = top - h - g; }
    else if (lef > w + 2 * g) { x = lef - w - g; y = midY; }
    else { x = rig - w - g; y = bot - h - g; }
    card.style.left = Math.max(8, x) + "px"; card.style.top = Math.max(8, y) + "px";
  }
  function follow() { // keeps to the control while the page moves; if the page changed under the tour, it goes on with the steps of the new page
    if (n < 0) return;
    if ($(".drawer.open") || document.body.classList.contains("rc-running")) return end();
    if (els(steps[n]).length && !(steps[n].when && !steps[n].when())) { lost = 0; place(); }
    else if (++lost > 90) { const l = list(); if (!l.length || l.every((s) => steps.includes(s))) return end(); steps = l; lost = 0; go(0); }
    frame = requestAnimationFrame(follow);
  }
  function build() {
    box = document.createElement("div"); box.id = "tourBox";
    card = document.createElement("div"); card.id = "tourCard"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", "Quick tour"); card.setAttribute("aria-live", "polite");
    card.innerHTML = `<p class="tn"></p><h4></h4><p class="tx"></p><div class="tb"><button type="button" class="btn" data-go="-1">Back</button><button type="button" class="btn next" data-go="1">Next</button><button type="button" class="link" data-go="0">Close</button></div>`;
    document.body.append(box, card);
    card.onclick = (e) => { const b = e.target.closest("[data-go]"); if (!b) return; e.stopPropagation(); const d = +b.dataset.go; if (d) go(n + d); else end(); };
    addEventListener("keydown", (e) => { if (n < 0 || e.target.matches("input, select, textarea")) return; if (e.key === "Escape") end(); else if (e.key === "ArrowRight") go(n + 1); else if (e.key === "ArrowLeft") go(n - 1); });
  }
  btn.onclick = start;
})();
