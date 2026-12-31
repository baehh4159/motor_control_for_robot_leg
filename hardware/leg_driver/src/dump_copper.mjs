// 판의 구리(채운 면, 패드, 선, 비아)를 파이썬 해석기가 읽을 JSON 하나로 낸다.  node src/dump_copper.mjs <판> <나올 파일>
import fs from 'node:fs'; import { imp } from './engine.mjs'; const { boardItems } = await imp('route/shape.js'), { fillZones } = await imp('route/pour.js');
const e = JSON.parse(fs.readFileSync(process.argv[2])), B = boardItems(e); const r = v => +v.toFixed(3);
fs.writeFileSync(process.argv[3], JSON.stringify({ w: e.board.w, h: e.board.h, pads: B.items.filter(q => q.k === 'pad').map(q => ({ ref: q.ref, n: q.n, net: q.net, lm: q.lm, bb: q.bb.map(r) })), tracks: e.copper.tracks.map(t => [t.net, t.l, r(t.x1), r(t.y1), r(t.x2), r(t.y2), t.w]), vias: e.copper.vias.map(v => [v.net, r(v.x), r(v.y), v.d, v.h]),
  fills: fillZones(e).map(z => ({ l: z.l, net: z.net, polys: z.polys.map(p => ({ outer: p.outer.flat().map(r), holes: (p.holes || []).map(h => h.flat().map(r)) })) })) }));
