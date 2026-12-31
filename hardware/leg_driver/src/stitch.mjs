// 접지와 전원 패드마다 가까운 비아를 먼저 놓는다: design/placed.edm.json → design/stitched.edm.json
import fs from 'node:fs'; import { imp } from './engine.mjs'; import { W, H } from './place.mjs';
const { apply } = await imp('core/ops.js');
const { boardItems, gap, shape, inPoly, polyFlat } = await imp('route/shape.js');
const e = JSON.parse(fs.readFileSync('design/placed.edm.json')), { x: ux, y: uy } = e.parts.U6.pcb;
const run = ops => { const r = apply(e, ops); if (!r.ok) throw new Error(JSON.stringify(r.errors.slice(0, 5)).slice(0, 1200)); return r; };
const zonesOf = (l, net) => e.zones.filter(z => [].concat(z.l).includes(l) && z.net === net).map(z => polyFlat(z.poly)), foreign = (net, x, y) => e.zones.some(z => z.net !== net && z.net !== 'GND' && [].concat(z.l).some(l => l === 'F.Cu') && inPoly(polyFlat(z.poly), x, y));
const CLR = 0.2; let IT, HO;
const refresh = () => { const B = boardItems(e); IT = B.items; HO = B.holes; };
const okShape = (s, lm, net, c = CLR) => IT.every(q => q.net === net || !(q.lm & lm) || Math.abs((q.bb[0] + q.bb[2]) / 2 - s.p[0]) > 15 && false || gap(q, s) >= c - 1e-6);
const okVia = (x, y, net, d = 0.56, h = 0.3) => x > 1 && y > 1 && x < W - 1 && y < H - 1 && okShape(shape([x, y], d / 2, false), 0xff, net) && HO.every(o => gap(o, shape([x, y], h / 2, false)) >= 0.25);
refresh();
const add = (net, x, y, tr) => { const o = [{ op: 'pcb.via', net, x, y, d: 0.56, h: 0.3, lock: true }]; if (tr) o.push({ op: 'pcb.track', l: 'F.Cu', net, p: tr, w: 0.3, lock: true }); run(o); refresh(); };
// ---- 1. SMD 패드마다 가까운 비아
/** 짧은 선 몇 토막(4 mm 안)을 따라가 같은 넷의 비아에 닿는가: 손으로 그린 가지 */
const reaches = q => { const near = IT.filter(o => (o.k === 'track' || o.k === 'via') && o.net === q.net && gap(o, q) < 4), seen = new Set(), go = [q]; while (go.length) { const a = go.pop(); for (const o of near) if (!seen.has(o) && gap(o, a) < 0) { if (o.k === 'via') return true; seen.add(o); go.push(o); } } return false; };
const miss = []; let made = 0; const inner = { GND: null, VM: 'In2.Cu', '3V3': 'In2.Cu' }, why = JSON.parse(fs.readFileSync('design/why.json'));
const pads = IT.filter(q => q.k === 'pad' && q.net in inner && !q.q?.d).sort((a, b) => (a.ref === 'U6' ? 0 : 1) - (b.ref === 'U6' ? 0 : 1));
for (const q of pads) {
  const x0 = q.x ?? (q.bb[0] + q.bb[2]) / 2, y0 = q.y ?? (q.bb[1] + q.bb[3]) / 2; const solid = e.zones.some(z => z.net === q.net && z.conn === 'solid' && [].concat(z.l).includes('F.Cu') && inPoly(polyFlat(z.poly), x0, y0)); if (solid) continue;
  if (reaches(q)) continue; // 이미 비아가 붙어 있다
  if (q.ref && /^U[78]$/.test(q.ref) && q.net === 'GND') continue; // 드라이버의 접지 핀은 방열 패드로 간다
  const lay = q.lm & 1 ? 'F.Cu' : 'B.Cu';
  const mcu = q.ref === 'U6', C = []; for (let r = 0.5; r <= 2.2; r += 0.1) for (let a = 0; a < 360; a += 15) C.push([r, a]);
  const cost = ([r, a]) => { const x = x0 + r * Math.cos(a * Math.PI / 180), y = y0 + r * Math.sin(a * Math.PI / 180); return (mcu ? Math.abs(r - 1.75) : r) + (mcu ? 0.8 * (Math.hypot(x - ux, y - uy) - Math.hypot(x0 - ux, y0 - uy)) : 0) + (a % 45 ? 1.2 : 0); };
  const w = mcu || (q.bb[2] - q.bb[0] < 0.7 && q.bb[3] - q.bb[1] < 0.4) ? 0.22 : 0.3; let hit;
  for (const [r, a] of C.sort((a, b) => cost(a) - cost(b))) { const x = +(x0 + r * Math.cos(a * Math.PI / 180)).toFixed(3), y = +(y0 + r * Math.sin(a * Math.PI / 180)).toFixed(3); if (foreign(q.net, x, y)) continue; const il = inner[q.net]; if (il && !zonesOf(il, q.net).some(p => inPoly(p, x, y))) continue;
    if (okVia(x, y, q.net) && okShape(shape([x0, y0, x, y], w / 2, false), q.lm, q.net)) { hit = [x, y]; break; } }
  if (!hit) { miss.push(`${q.ref}.${q.n}(${q.net})`); continue; } made++; why.push({ net: q.net, x: hit[0], y: hit[1], r: `${q.ref}.${q.n} → ${q.net === 'GND' ? '2층 GND' : '3층 ' + q.net + ' 면'}` }); run([{ op: 'pcb.via', net: q.net, x: hit[0], y: hit[1], d: 0.56, h: 0.3, lock: true }, { op: 'pcb.track', l: lay, net: q.net, p: [x0, y0, ...hit], w, lock: true }]); refresh();
}
console.log('패드 비아', made, '못 놓음', miss.join(' ') || '없음');
fs.writeFileSync('design/why.json', JSON.stringify(why)); fs.writeFileSync('design/stitched.edm.json', JSON.stringify(e));
