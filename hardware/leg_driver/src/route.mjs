// 접지/전원 비아를 먼저 놓고 나머지를 자동 배선한 뒤, 접지 면을 비아로 꿰맨다
import fs from 'node:fs'; import { imp } from './engine.mjs'; import { W, H } from './place.mjs';
const { apply } = await imp('core/ops.js'), { runDrc } = await imp('core/drc.js'), { fillZones } = await imp('route/pour.js'), { autoroute } = await imp('route/router.js');
const { boardItems, gap, shape, inPoly, polyFlat, layerInfo } = await imp('route/shape.js');
const e = JSON.parse(fs.readFileSync('design/placed.edm.json')), keep = JSON.parse(fs.readFileSync(process.env.S + '/keep.json')), effort = process.argv[2] || 'normal';
const run = ops => { const r = apply(e, ops); if (!r.ok) throw new Error(JSON.stringify(r.errors.slice(0, 5)).slice(0, 1200)); return r; };
const zonesOf = (l, net) => e.zones.filter(z => [].concat(z.l).includes(l) && z.net === net).map(z => polyFlat(z.poly)), foreign = (net, x, y) => e.zones.some(z => z.net !== net && z.net !== 'GND' && [].concat(z.l).some(l => l === 'F.Cu') && inPoly(polyFlat(z.poly), x, y));
const CLR = 0.2; let IT, HO;
const refresh = () => { const B = boardItems(e); IT = B.items; HO = B.holes; };
const okShape = (s, lm, net, c = CLR) => IT.every(q => q.net === net || !(q.lm & lm) || Math.abs((q.bb[0] + q.bb[2]) / 2 - s.p[0]) > 15 && false || gap(q, s) >= c - 1e-6);
const okVia = (x, y, net, d = 0.56, h = 0.3) => x > 1 && y > 1 && x < W - 1 && y < H - 1 && okShape(shape([x, y], d / 2, false), 0xff, net) && HO.every(o => gap(o, shape([x, y], h / 2, false)) >= 0.25);
refresh();
const add = (net, x, y, tr) => { const o = [{ op: 'pcb.via', net, x, y, d: 0.56, h: 0.3, lock: true }]; if (tr) o.push({ op: 'pcb.track', l: 'F.Cu', net, p: tr, w: 0.3, lock: true }); run(o); refresh(); };
// ---- 1. SMD 패드마다 가까운 비아
const miss = []; let made = 0; const inner = { GND: null, VM: 'In2.Cu', '3V3': 'In2.Cu', '5V': 'In2.Cu' };
const pads = IT.filter(q => q.k === 'pad' && q.net in inner && !q.q?.d).sort((a, b) => (a.ref === 'U6' ? 0 : 1) - (b.ref === 'U6' ? 0 : 1));
for (const q of pads) {
  const x0 = q.x ?? (q.bb[0] + q.bb[2]) / 2, y0 = q.y ?? (q.bb[1] + q.bb[3]) / 2; const solid = e.zones.some(z => z.net === q.net && z.conn === 'solid' && [].concat(z.l).includes('F.Cu') && inPoly(polyFlat(z.poly), x0, y0)); if (solid) continue;
  if (IT.some(v => v.k === 'via' && v.net === q.net && gap(v, q) < -0.05)) continue; const lay = q.lm & 1 ? 'F.Cu' : 'B.Cu';
  const mcu = q.ref === 'U6', C = []; for (let r = 0.5; r <= 2.2; r += 0.1) for (let a = 0; a < 360; a += 15) C.push([r, a]);
  const cost = ([r, a]) => { const x = x0 + r * Math.cos(a * Math.PI / 180), y = y0 + r * Math.sin(a * Math.PI / 180); return (mcu ? Math.abs(r - 1.75) : r) + (mcu ? 0.8 * (Math.hypot(x - 50, y - 33) - Math.hypot(x0 - 50, y0 - 33)) : 0) + (a % 45 ? 0.15 : 0); };
  const w = mcu || (q.bb[2] - q.bb[0] < 0.7 && q.bb[3] - q.bb[1] < 0.4) ? 0.22 : 0.3; let hit;
  for (const [r, a] of C.sort((a, b) => cost(a) - cost(b))) { const x = +(x0 + r * Math.cos(a * Math.PI / 180)).toFixed(3), y = +(y0 + r * Math.sin(a * Math.PI / 180)).toFixed(3); if (foreign(q.net, x, y)) continue; const il = inner[q.net]; if (il && !zonesOf(il, q.net).some(p => inPoly(p, x, y))) continue;
    if (okVia(x, y, q.net) && okShape(shape([x0, y0, x, y], w / 2, false), q.lm, q.net)) { hit = [x, y]; break; } }
  if (!hit) { miss.push(`${q.ref}.${q.n}(${q.net})`); continue; } made++; run([{ op: 'pcb.via', net: q.net, x: hit[0], y: hit[1], d: 0.56, h: 0.3, lock: true }, { op: 'pcb.track', l: lay, net: q.net, p: [x0, y0, ...hit], w, lock: true }]); refresh();
}
console.log('패드 비아', made, '못 놓음', miss.join(' ') || '없음');
// ---- 2. 자동 배선: 안쪽 층은 막고, 큰 전류 면은 피한다
const L = e.board.layers, save = JSON.parse(JSON.stringify(L)), all = Object.keys(e.nets).filter(n => !/^(GND|VM|VIN_RAW|BR_SW|M[12]_[ABC]|DRV2?_(G[HL]|S|S[PN])[ABC]|DRV2?_(CPH|CPL|VCP))$/.test(n));
const slow = n => /_(TEMP|MTEMP)$|^(LED|VBUS|BOOT0|NRST|UART|FOOT|BRAKE|SW|IO_|3V3|5V|SNS)/.test(n) && !/ENC|M1_TEMP|M1_MTEMP/.test(n);
if (process.argv[4] === 'stitch') { fs.writeFileSync('design/stitched.edm.json', JSON.stringify(e)); process.exit(); }
const KF = keep.map(poly => ({ l: ['F.Cu'], poly, tracks: true, vias: true, pour: false })), RC = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
// 느린 신호만 안쪽 전원 층(3V3 구역)을 지난다. VM 과 5V 구역은 막는다
const KI = [RC(0, 42, 100, 90), RC(0, 0, 41, 42), RC(34, 25.7, 69.6, 27.9), RC(65.8, 22.8, 69.6, 27.9), RC(76.8, 38, 81.2, 42.2)].map(poly => ({ l: ['In2.Cu'], poly, tracks: true, vias: false, pour: false }));
const pass = async (nets, inner, eff) => { { const Y = e.board.layers; Y[2].type = inner ? 'signal' : 'plane'; if (inner) delete Y[2].net; else Y[2].net = 'VM'; } e.board.keepouts = inner ? [...KF, ...KI] : KF;
  const R = await autoroute(e, { nets, effort: eff, zones: false, viaCost: +(process.env.VC || 2), seed: +(process.argv[3] || 0) }); e.board.layers.splice(0, 9, ...JSON.parse(JSON.stringify(save))); delete e.board.keepouts; console.log(R.summary.slice(0, 160), JSON.stringify(R.stats)); for (const o of R.open || []) console.log('   열림', o.net, JSON.stringify(o.a), JSON.stringify(o.b), o.x, o.y, o.mm); return R; };
const E1 = { iter: 14, polish: 1, smooth: 1, squeeze: 3, time: 45, tries: 1 };
const OUT = process.env.OUT || 'design/routed.edm.json', stage = process.argv[4], E2 = { ...E1, iter: +(process.env.IT || 11) }, s0 = +(process.argv[3] || 0);
// 단계 a: 빠른 신호를 두 바깥층에. 단계 b: 느린 신호. 시작값을 바꿔 가며 모두 이어질 때까지 되풀이한다
{ const base = stage === 'b' ? fs.readFileSync(process.env.IN, 'utf8') : JSON.stringify(e), T0 = Date.now(); let best = 1e9;
  for (let k = 0; Date.now() - T0 < 1000 * +(process.env.TL || 200); k++) { const o = JSON.parse(base); for (const q in o) e[q] = o[q]; process.argv[3] = s0 + 10 * k; process.env.VC = [1, 1.5, 2, 3][(s0 + k) % 4];
    const R = stage === 'b' ? await pass(all.filter(slow), true, E2) : await pass(all.filter(n => !slow(n)), !!process.env.INNER, E2); run(R.ops); const n = R.open.length; if (n < best) { best = n; fs.writeFileSync(OUT, JSON.stringify(e)); } if (!n) break; }
  console.log('가장 나은 결과', best); if (process.env.TL2 === undefined) process.exit(); { const o = JSON.parse(fs.readFileSync(OUT)); for (const q in o) e[q] = o[q]; } }
// ---- 3. 안 이어진 넷: 끝점 둘레의 넷까지 함께 뜯어 다시 깐다. 나아질 때만 받아들인다
const { ratsnest } = await imp('route/ratsnest.js'), openNow = d => ratsnest(d, fillZones(d)).filter(o => all.includes(o.net)); let cur = openNow(e); const t0 = Date.now(); fs.writeFileSync(OUT, JSON.stringify(e));
for (let k = 0; cur.length && k < 40 && Date.now() - t0 < 1000 * +(process.env.TL2 || 150); k++) {
  const f = cur[k % cur.length], rad = 1.2 + 0.6 * (k % 4), set = new Set(cur.filter((_, i) => i === k % cur.length || k % 3 === 2).map(o => o.net)); const D = (p, x, y) => { let m = 1e9; for (let i = 0; i + 3 < p.length; i += 2) { const [a, b, c, d] = p.slice(i, i + 4), L2 = (c - a) ** 2 + (d - b) ** 2, u = L2 ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / L2)) : 0; m = Math.min(m, Math.hypot(a + u * (c - a) - x, b + u * (d - b) - y)); } return m; };
  for (const o of cur.filter(o => set.has(o.net))) for (const t of e.copper.tracks) if (!t.lock && all.includes(t.net) && Math.min(D([t.x1, t.y1, t.x2, t.y2], o.x1, o.y1), D([t.x1, t.y1, t.x2, t.y2], o.x2, o.y2)) < rad) set.add(t.net); if (set.size > 14) for (const n of [...set].slice(14)) set.delete(n);
  const bak = JSON.stringify(e), inner = [...set].some(slow) || k % 2 === 1; e.board.layers[2].type = inner ? 'signal' : 'plane'; if (!inner) e.board.layers[2].net = 'VM'; e.board.keepouts = inner ? [...KF, ...KI] : KF;
  const R3 = await autoroute(e, { nets: [...set], rip: true, zones: false, viaCost: 1 + (k % 3), seed: k, effort: { iter: 20, polish: 1, smooth: 1, squeeze: 4, time: 20, tries: 1 } }); e.board.layers.splice(0, 9, ...JSON.parse(JSON.stringify(save))); delete e.board.keepouts; run(R3.ops); const nw = openNow(e);
  console.log(k, f.net, '함께', set.size, '열림', cur.length, '->', nw.length); if (nw.length < cur.length || (nw.length === cur.length && k % 5 === 4)) { cur = nw; fs.writeFileSync(OUT, JSON.stringify(e)); } else { const o = JSON.parse(bak); for (const q in o) e[q] = o[q]; delete e.board.keepouts; e.board.layers = JSON.parse(JSON.stringify(save)); }
}
console.log('남은 열림', cur.length, cur.map(o => `${o.net} ${o.a}-${o.b}`).join('; '));
