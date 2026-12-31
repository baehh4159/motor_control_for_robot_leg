import fs from 'node:fs'; import { imp } from './engine.mjs'; import { placement, holes, W, H, PLACE } from './place.mjs'; import { moveOps } from './units.mjs'; import { power } from './power.mjs'; import { hand } from './hand.mjs';
const { apply } = await imp('core/ops.js'), { runDrc } = await imp('core/drc.js'), { fillZones } = await imp('route/pour.js');
const f = 'design/leg_driver.edm.json', e = JSON.parse(fs.readFileSync(f)), I = JSON.parse(fs.readFileSync(f.replace('.edm', '.info')));
const run = ops => { const r = apply(e, ops); if (!r.ok) throw new Error(JSON.stringify(r.errors.slice(0, 5)).slice(0, 1500)); return r; };
run([{ op: 'pcb.board', w: W, h: H, layers: [{ id: 'F.Cu', name: 'Top', type: 'signal' }, { id: 'In1.Cu', name: 'GND', type: 'plane', net: 'GND' }, { id: 'In2.Cu', name: 'PWR', type: 'signal' }, { id: 'B.Cu', name: 'Bottom', type: 'signal' }], thick: 1.6, stack: [{ id: 'F.Cu', t: 70 }, { id: 'In1.Cu', t: 35 }, { id: 'In2.Cu', t: 35 }, { id: 'B.Cu', t: 70 }] },
  ...moveOps(placement(I), PLACE), ...holes.map(([x, y]) => ({ op: 'pcb.hole', x, y, d: 3.2 }))]);
e.nets.VM.amps = 10; run([{ op: 'net.set', net: 'VBUS', cls: 'Default' }, { op: 'class.set', name: 'Supply', w: 0.3, clr: 0.2, via: [0.56, 0.3] }, ...['3V3A', '3V3', 'FOOT_3V3', 'ENC_VS', 'ENC2_VS', 'IO_FOOT_V', 'DRV_DVDD', 'DRV2_DVDD', '5V'].filter(n => e.nets[n]).map(net => ({ op: 'net.set', net, cls: 'Supply' }))]);
const { ops, why } = power(e, I); fs.writeFileSync('design/why.json', JSON.stringify(why)); run(moveOps([...placement(I), ...ops], PLACE).slice(placement(I).length));
if (PLACE) { const h = hand(); why.push(...h.why); fs.writeFileSync('design/why.json', JSON.stringify(why)); run(h.ops); } // 손으로 그린 신호: 접지 비아보다 먼저 놓아 자리를 잡는다
fs.writeFileSync(process.env.REF ? 'design/ref.edm.json' : 'design/placed.edm.json', JSON.stringify(e)); const fills = fillZones(e);
const d = runDrc(e, { fills }), L = Array.isArray(d) ? d : d.items || d.issues; const by = {}; for (const q of L) (by[q.rule || q.code] ||= []).push(q);
for (const k in by) { const er = by[k].filter(q => q.sev === 'error'); console.log(k, by[k].length, 'err', er.length); if (!/silk|part-out|decap/.test(k)) for (const q of by[k].slice(0, k === 'clearance' ? 60 : 12)) console.log('   ', q.sev, q.msg || q.title || '', q.detail || ''); }
