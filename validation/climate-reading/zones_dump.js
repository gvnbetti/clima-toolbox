// Strategy zones (Macro Clima), step 1: every zone in every hour from macro/core.js, for zones_verify.py (which calls this script).
// Usage: node zones_dump.js output.json file.epw ...
const fs = require('fs'), path = require('path'), C = require(path.join(__dirname, '..', '..', 'macro', 'core.js'));
const [out, ...files] = process.argv.slice(2), a = (x) => Array.from(x), res = { criteria: C.CC_DEFAULT, keys: C.CC_KEYS, files: {} };
for (const f of files) {
  const W = C.parseEPW(fs.readFileSync(f, 'latin1'), path.basename(f)), X = C.processWeather(W, {}), Z = X.zones;
  res.files[path.basename(f)] = { lat: W.meta.lat, lon: W.meta.lon, tz: W.meta.tz, dbt: a(W.dbt), dpt: a(W.dpt), rh: a(W.rh), p: a(W.p), ws: a(W.ws), ghi: a(W.ghi), dni: a(W.dni), dhi: a(W.dhi), alb: a(W.alb),
    hours: Z.hours, warm: Z.warm, zones: Object.fromEntries(C.CC_KEYS.map(([k]) => [k, a(Z.S[k]).join('')])) };
}
fs.writeFileSync(out, JSON.stringify(res));
