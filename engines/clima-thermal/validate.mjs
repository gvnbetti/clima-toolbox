// The validated runs again, with the library: the 432 rooms of validation/thermal/room-types/ (calibration climates), free-running and heated, against the temperatures and the heating that the
// comparison with EnergyPlus used. Needs WORK of that study (dump.js, replay.js). WORK=... node engines/clima-thermal/validate.mjs
import fs from 'node:fs'; import * as L from './dist/clima-thermal.mjs'; import { createRequire } from 'node:module'; const req = createRequire(import.meta.url), app = req('../../validation/lib/app.js'), { WORK } = req('../../validation/lib/paths.js');
const CITY={mannheim:'Mannheim',bologna:'Bologna',san_francisco:'San Francisco',phoenix:'Phoenix',dubai:'Dubai',ho_chi_minh_city:'Ho Chi Minh City'};
const C=JSON.parse(fs.readFileSync(`${WORK}/room_types/cases.json`)),W={},X={};let n=0,worst=0,wh=0,se=0,N=0,se2=0;
for(const c of C){const w=W[c.wx]||=app.wx(CITY[c.wx]),k=c.wx+c.use,x=X[k]||=app.S.context(w,c.use,{}),d={scenario:c.scenario,azimuth:c.az,...c.design},shd=app.S.shadeOf(x,d),h=JSON.parse(fs.readFileSync(`${WORK}/room_types/js/${c.id}.json`)),z=app.sb.SweepZone.buildZone(app.S.zoneParams(x,d));
const f=m=>L.simulate(z,w,{airChange:h[m].ach,gains:h[m].q,heating:m=='heat'?x.use.tHeat:null,blind:shd.fc<1?{ratio:shd.fc,dR:shd.dR,down:h[m].mask}:null});
const a=f('free'),b=f('heat'),r=JSON.parse(fs.readFileSync(`${WORK}/room_types/replay/room/${c.id}.json`));const t=r.top||r.free;let m=0;for(let i=0;i<8760;i++){m=Math.max(m,Math.abs(a.operative[i]-t[i]));}worst=Math.max(worst,m);wh=Math.max(wh,Math.abs(b.heating/b.floorArea-r.qh));n++}
console.log(n,'rooms, largest hourly difference',worst.toFixed(3),'K, heating',wh.toFixed(3),'kWh/m2a');
