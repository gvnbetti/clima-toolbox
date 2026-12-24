/* Tools with many sheets (Macro, Compare): on a phone a bar stays at the top with the name of the sheet, the list of all sheets behind it,
   the one before and after, and the settings. On every screen a line at the end of a sheet leads to the next. It drives #tocSel, which the
   tool fills and listens to. */
(function () {
  "use strict";
  const sel = document.getElementById("tocSel"), main = document.getElementById("main"), box = document.getElementById("read") || main; if (!sel || !main) return;
  const bar = document.createElement("div"); bar.className = "sheetbar";
  bar.innerHTML = '<button type="button" data-go="-1" aria-label="Previous sheet">←</button><label><span class="note"></span></label><button type="button" data-go="1" aria-label="Next sheet">→</button><button type="button" class="set">Settings</button>';
  bar.querySelector("label").append(sel); sel.setAttribute("aria-label", "Sheet"); (main.parentNode === box ? box : main.parentNode).insertBefore(bar, main);
  const old = document.querySelector(".tocsel"); if (old) old.remove();
  const next = document.createElement("button"); next.type = "button"; next.className = "nextsheet"; main.after(next);
  const go = (d) => { const i = sel.selectedIndex + d; if (i < 0 || i >= sel.options.length) return; sel.selectedIndex = i; sel.dispatchEvent(new Event("change")); if (innerWidth <= 900) bar.scrollIntoView(); };
  function show() { const i = sel.selectedIndex, n = sel.options.length; bar.querySelector(".note").textContent = `Sheet ${i + 1} of ${n}`; bar.querySelector('[data-go="-1"]').disabled = i <= 0; bar.querySelector('[data-go="1"]').disabled = i >= n - 1; next.hidden = i >= n - 1 || i < 0; if (i < n - 1) next.innerHTML = `<span>Next sheet</span>${sel.options[i + 1].textContent}`; }
  bar.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.go) go(+b.dataset.go); else document.getElementById("settingsBtn").click(); });
  next.addEventListener("click", () => go(1)); sel.addEventListener("change", () => { setTimeout(show, 0); if (innerWidth <= 900) setTimeout(() => bar.scrollIntoView(), 60); });
  new MutationObserver(() => setTimeout(show, 0)).observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] }); show();
})();
