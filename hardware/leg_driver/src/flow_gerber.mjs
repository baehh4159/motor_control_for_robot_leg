// 거버를 뽑아 다시 읽고, 구리 층마다 넷별 SVG 길을 낸다(전류 흐름 그림의 바탕).  node src/flow_gerber.mjs <판> <나올 json> [거버를 둘 폴더]
import fs from 'node:fs'; import path from 'node:path'; import { imp } from './engine.mjs';
const cam = await imp('cam/index.js'), { displayList, loadCam } = await imp('cam/preview.js'), { fillZones } = await imp('route/pour.js');
const [, , f, out, dir] = process.argv, e = JSON.parse(fs.readFileSync(f)), c = cam.exportCam(e, { fills: fillZones(e), name: 'LEG-DRV2', fab: 'jlc' });
if (dir) for (const q of c.files) { const p = path.join(dir, q.name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, q.data ?? q.bytes); }
const L = {}, holes = []; for (const q of loadCam(c.files)) { if (q.kind === 'drill') holes.push(...q.x.holes.filter(h => !h.to).map(h => [h.x, h.y, h.d])); if (q.kind !== 'copper') continue; const by = {}; for (const o of q.g.objs) (by[o.at.N || ''] ||= []).push(o); L[q.index] = { name: q.name, clear: q.g.objs.filter(o => !o.pol).length, nets: Object.fromEntries(Object.entries(by).map(([n, objs]) => [n, displayList({ objs }).map(d => [d.d, +(d.w || 0).toFixed(3), d.pol])])) }; }
fs.writeFileSync(out, JSON.stringify({ w: e.board.w, h: e.board.h, layers: L, holes, parts: Object.values(e.parts).map(p => [p.ref, p.pcb.x, p.pcb.y]) }));
for (const i in L) console.log(i, L[i].name, '넷', Object.keys(L[i].nets).length, '지우는 객체', L[i].clear);
