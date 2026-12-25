/* One line under a weather file, the same in every tool: is this climate as recorded, or changed in Morph?
   Morph is the only tool that changes a weather file. mi: ClimaMods.morphedInfo of the file, or null; base: path to the site's root. */
window.climateLine = (mi, base) => mi
  ? `<span class="state">Modified climate: ${mi.short}</span>${mi.short === "unknown" ? "" : " Set in Morph. For another setting, start again from the original file."}`
  : `As recorded. For a warmer future or a city, change the file in <a href="${base}morph/index.html">Morph</a> first.`;
