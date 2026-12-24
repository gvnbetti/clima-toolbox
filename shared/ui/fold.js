/* On a phone the settings column of a tool folds away behind one button, so that the results come first. Used by the tools with .wideside. */
(function () {
  "use strict";
  const a = document.getElementById("aside"), h = a && a.querySelector("h1"); if (!h) return;
  const b = document.createElement("button"), set = (open) => { a.classList.toggle("folded", !open); b.setAttribute("aria-expanded", open); b.textContent = open ? "Close the settings" : "Settings"; };
  b.type = "button"; b.className = "foldbtn"; b.setAttribute("aria-controls", "aside"); b.onclick = () => set(a.classList.contains("folded")); h.after(b); set(false);
})();
