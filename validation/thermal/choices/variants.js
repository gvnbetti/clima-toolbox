// Two choices inside the six changes, and the changes that were chosen without the held-out climates, tested on the rooms of ../room-types/ with the
// same hourly operation. Run through ../room-types/replay.js:  CHOICES=1 [CURVE=energyplus] [SET=holdout] node ../room-types/replay.js
//   station    the wind of the weather station on the facade, as Room Clima had it until release 0.30, in place of the wind at the height of the facade in a suburb
//   tarp       change 6 with the correlation that EnergyPlus uses by default (Walton), in place of Alamdari and Hammond
//   three      changes 3 to 6 only: the standard's fixed convection and constant 0.9 on the g-value
//   epcurve    the angle curve that EnergyPlus gives each glazing (glazing.json), in place of the one curve of Room Clima
const fs = require('fs'), path = require('path');
const ALL = { wind: { terrain: 'suburbs' }, fw: 'angle', solOnWindows: false, skySplit: true, skyShade: true, hci: 'alamdari' };
// CHOICES=hci: three descriptions of the convection inside, compared in the calibration climates only
exports.VARIANTS = process.env.CHOICES === 'hci' ? { hci_iso: Object.assign({}, ALL, { hci: 'iso' }), hci_tarp: Object.assign({}, ALL, { hci: 'tarp' }), hci_alamdari: Object.assign({}, ALL, { hci: 'alamdari' }) }
  : process.env.CURVE === 'energyplus' ? { epcurve: ALL }
  : { tarp: Object.assign({}, ALL, { hci: 'tarp' }), station: Object.assign({}, ALL, { wind: { terrain: 'station' } }), three: Object.assign({}, ALL, { wind: null, fw: 0.9 }) };
// The engine holds one curve. For epcurve a copy of the built engine is written that reads the curve by g-value (the U-value changes it by less than 0.003).
exports.patch = (build, out) => {
  const J = JSON.parse(fs.readFileSync(path.join(__dirname, 'glazing.json'))), T = {};
  for (const g of ['0.6', '0.45', '0.3']) { const e = J.energyplus[`U 1.3, g ${g}`]; T[g] = { c: J.angles.map((a, i) => [a, e.curve[i]]), d: e.diffuse }; }
  let s = fs.readFileSync(path.join(build, 'worker.js'), 'utf8');
  const sub = (a, b) => { if (s.split(a).length !== 2) throw new Error('not found once: ' + a); s = s.replace(a, () => b); };
  sub('function iam(cosT) {', `const EPC = ${JSON.stringify(T)}; function iam(cosT, g) { const IAM = EPC[g].c;`);
  sub('e.g * iam(I.cosT[i])', 'e.g * iam(I.cosT[i], e.g)'); sub('gd + e.g * IAM_DIF', 'gd + e.g * EPC[e.g].d');
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'worker.js'), s); return out;
};
