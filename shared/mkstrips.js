/* The year plates of the bundled weather files on Macro Clima's opening sheet: air temperature, 365 days by 24 hours, one pixel an hour,
   in the fixed colour classes of macro/kit.js. Writes macro/data/strips/0.png to 10.png. Usage: node shared/mkstrips.js */
const fs = require("fs"), zlib = require("zlib"), path = require("path"), root = path.join(__dirname, "..");
global.window = global; for (const f of ["core", "anchors", "kit"]) (0, eval)(fs.readFileSync(path.join(root, "macro", f + ".js"), "utf8"));
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]); let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); const l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([l, b, e]); };
function png(w, h, rows, cols) { const H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 3; const raw = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = rows(x, y); return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", H), chunk("PLTE", Buffer.from(cols.map((c) => c.slice(1)).join(""), "hex")), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]); }
const T = window.K.CLASS.temp, cls = (v) => { let i = 0; while (i < T.at.length && v >= T.at[i]) i++; return i; };
const files = [...fs.readFileSync(path.join(root, "macro/app.js"), "utf8").matchAll(/\["(data\/epw\/[^"]+)"/g)].map((m) => m[1]), out = path.join(root, "macro/data/strips"); fs.mkdirSync(out, { recursive: true });
files.forEach((f, i) => { const W = window.Clima.parseEPW(fs.readFileSync(path.join(root, "macro", f), "latin1"), f); fs.writeFileSync(path.join(out, i + ".png"), png(365, 24, (x, y) => cls(W.dbt[x * 24 + 23 - y]), T.cols)); });
console.log(files.length + " plates");
