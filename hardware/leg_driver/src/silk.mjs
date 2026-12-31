// 실크: 부품번호를 패드와 다른 글자, 이웃 부품 몸체를 피해 놓고, 커넥터 이름을 적는다
import { imp } from './engine.mjs'; const { boardItems, gap, shape } = await imp('route/shape.js');
const fixed = [
  ['LEG-DRV2 v2', 76, 33.2, 1.5], ['2x BLDC FOC  VM 12-48V  9A/phase', 76, 31.4, 0.8], ['<- KNEE (down)', 71, 17.6, 1], ['HIP (up) ->', 87, 28.6, 1],
  ['M1 HIP', 69.6, 77, 1.2], ['M2 KNEE', 22.2, 77, 1.2], ['C', 79.6, 78.5, 0.9], ['B', 83.1, 78.5, 0.9], ['A', 86.6, 78.5, 0.9], ['C', 12.6, 78.5, 0.9], ['B', 16.1, 78.5, 0.9], ['A', 19.6, 78.5, 0.9],
  ['VIN 12-48V 10A', 3.6, 16.6, 0.9], ['BRAKE 10R 50W', 24.4, 11.5, 0.9],
];
const enc = ['3V', 'G', 'CS', 'CK', 'MI', 'MO', 'G', 'TH']; const spot = e => { const at = r => e.parts[r].pcb.x, labels = []; for (const x0 of [at('J6'), at('J4')]) enc.forEach((t, i) => { const s = i === (x0 < 50 ? 3 : 4); labels.push([t, x0 + 2 * i - (s ? 0.28 : 0.34) * t.length, s ? 83.9 : 83.1, s ? 0.65 : 0.8]); });
  const c = at('J8'), f = at('J7'), g = at('J9'); [['CAN', c - 1.6, 6.9, 0.9], ['H', c - 0.3, 5.75, 0.8], ['L', c + 1.7, 5.75, 0.8], ['G', c + 3.7, 5.75, 0.8], ['FOOT', f - 3.6, 5.9, 0.8]].forEach(l => labels.push(l)); ['3V', 'G', 'IO', 'CK', 'RS', 'TX', 'RX'].forEach((t, i) => labels.push([t, g + 2.54 * i - 0.34 * t.length, 5.1, 0.8])); return labels.map(([t, x, y, h]) => [t, +x.toFixed(2), y, h]); }; // 커넥터 글자는 커넥터를 따라간다
export function silk(e, run) { const labels = [...fixed, ...spot(e)];
  e.board.texts = (e.board.texts || []).filter(t => !/Silk/.test(t.layer)); run(labels.map(([t, x, y, h]) => ({ op: 'pcb.text', layer: 'F.Silk', x, y, t, h })));
  const B = boardItems(e), pads = B.items.filter(q => q.k === 'pad'), done = [], rect = (x, y, w, h, r) => { const [a, b] = r ? [h / 2, w / 2] : [w / 2, h / 2]; return shape([x - a, y - b, x + a, y - b, x + a, y + b, x - a, y + b], 0, true); };
  for (const [t, x, y, h] of labels) done.push(rect(x + t.length * h * 0.425, y + h / 2, t.length * h * 0.85, h, 0));
  const body = {}; for (const p of Object.values(e.parts)) { const q = p.pcb, c = e.fps[p.fp].crt, a = q.rot * Math.PI / 180, m = q.side === 'B' ? -1 : 1, P = [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]].map(([x, y]) => [q.x + m * (x * Math.cos(a) - y * Math.sin(a)), q.y + x * Math.sin(a) + y * Math.cos(a)]), X = P.map(v => v[0]), Y = P.map(v => v[1]); body[p.ref] = { side: q.side, b: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }; }
  const H = 0.8, hard = [], order = Object.values(e.parts).filter(p => !/^NT/.test(p.ref)).sort((a, b) => a.ref.localeCompare(b.ref)); const ops = [];
  for (const p of order) { const { side, b } = body[p.ref], w = p.ref.length * H * 0.85, lm = side === 'B' ? 8 : 1, C = []; const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; let hit;
    for (const g of [0.05, 0.25, 0.5, 0.9, 1.4, 2, 2.7, 3.5]) for (const s of [0, 0.5, -0.5, 1, -1, 1.7, -1.7]) for (const rot of [0, 90]) { const [a, c] = rot ? [H / 2, w / 2] : [w / 2, H / 2]; C.push([cx + s, b[3] + c + g, rot, g + Math.abs(s) * 0.4], [cx + s, b[1] - c - g, rot, g + Math.abs(s) * 0.4], [b[2] + a + g, cy + s, rot, g + Math.abs(s) * 0.4], [b[0] - a - g, cy + s, rot, g + Math.abs(s) * 0.4]); }
    if (Math.min(b[2] - b[0], b[3] - b[1]) > 6) C.unshift([cx, cy, 0, -1]);
    for (const loose of [0, 1]) { for (const [x, y, rot] of C.sort((a, c) => a[3] - c[3])) { const s = rect(x, y, w, H, rot); if (s.bb[0] < 0.4 || s.bb[1] < 0.4 || s.bb[2] > e.board.w - 0.4 || s.bb[3] > e.board.h - 0.4) continue;
        if (pads.some(q => (q.lm & lm) && gap(q, s) < 0.1) || done.some(q => (q.sd || 'T') === side && gap(q, s) < 0.08) || B.holes.some(q => !q.own && q.r > 1 && gap(q, s) < 0.3)) continue;
        if (!loose && Object.entries(body).some(([r, o]) => r !== p.ref && !/^NT/.test(r) && o.side === side && s.bb[0] < o.b[2] - 0.1 && s.bb[2] > o.b[0] + 0.1 && s.bb[1] < o.b[3] - 0.1 && s.bb[3] > o.b[1] + 0.1)) continue; hit = [x, y, rot, s]; break; } if (hit) break; }
    if (!hit) { hard.push(p.ref); continue; } hit[3].sd = side; done.push(hit[3]); ops.push({ op: 'pcb.place', ref: p.ref, tx: +(hit[0] - p.pcb.x).toFixed(2), ty: +(hit[1] - p.pcb.y).toFixed(2), trot: hit[2], th: H }); }
  run(ops); console.log('부품번호 자리 없음', hard.join(' ') || '없음');
}
