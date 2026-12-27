/* The year plates of the bundled weather files on Macro Clima's opening sheet: air temperature, 365 days by 24 hours, one pixel an hour,
   in the smooth temperature scale of macro/kit.js (steps of 0.5 K). Writes macro/data/strips/0.png to 10.png. Usage: node shared/mkstrips.js */
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), png = require("./png.js");
global.window = global; for (const f of ["core", "anchors", "kit"]) (0, eval)(fs.readFileSync(path.join(root, "macro", f + ".js"), "utf8"));
const T = window.K.fine("temp", 0.5), cls = (v) => { let i = 0; while (i < T.at.length && v >= T.at[i]) i++; return i; };
const files = [...fs.readFileSync(path.join(root, "macro/app.js"), "utf8").matchAll(/\["(data\/epw\/[^"]+)"/g)].map((m) => m[1]), out = path.join(root, "macro/data/strips"); fs.mkdirSync(out, { recursive: true });
files.forEach((f, i) => { const W = window.Clima.parseEPW(fs.readFileSync(path.join(root, "macro", f), "latin1"), f); fs.writeFileSync(path.join(out, i + ".png"), png(365, 24, (x, y) => cls(W.dbt[x * 24 + 23 - y]), T.cols)); });
console.log(files.length + " plates");
