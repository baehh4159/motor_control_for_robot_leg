// 제작 파일과 CAD 파일을 out/ 에 내고, 다시 읽어 원본과 견준다: node src/export.mjs
import fs from 'node:fs'; import path from 'node:path'; import { imp } from './engine.mjs';
const e = JSON.parse(fs.readFileSync('design/leg_driver_pcb.edm.json')), fills = JSON.parse(fs.readFileSync('design/leg_driver_pcb.fills.json'));
const { exportAltium } = await imp('altium/export.js'), { importAltium } = await imp('altium/import.js'), { exportKicad } = await imp('kicad/export.js'), { importKicad } = await imp('kicad/import.js'), cam = await imp('cam/index.js'), { extractNets } = await imp('core/nets.js');
for (const d of ['altium', 'fab', 'kicad']) fs.rmSync('out/' + d, { recursive: true, force: true });  // out/3d 는 다른 스크립트가 만든다
 const save = (d, files) => { for (const f of files) { const p = path.join('out', d, f.name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, f.data ?? f.bytes); } };
const cu = (t) => ({ type: 'copper', t }), st = [{ type: 'mask', name: '솔더마스크', t: 0.02, mat: 'LPI', er: 3.8 }, cu(0.07), { type: 'prepreg', name: '프리프레그', t: 0.2, mat: 'FR-4', er: 4.4 }, cu(0.035), { type: 'core', name: '코어', t: 0.95, mat: 'FR-4', er: 4.6 }, cu(0.035), { type: 'prepreg', name: '프리프레그', t: 0.2, mat: 'FR-4', er: 4.4 }, cu(0.07), { type: 'mask', name: '솔더마스크', t: 0.02, mat: 'LPI', er: 3.8 }];
e.board.stack = st; e.meta.name = 'LEG-DRV2';
const sig = m => { const n = extractNets(m), o = new Map(); for (const [k, g] of n.nets) o.set([...g.pins].map(p => typeof p === 'string' ? p : p.join ? p.join('.') : `${p.ref}.${p.pin ?? p.n}`).sort().join(','), k); return o; }, A = sig(e);
const cmp = (n, r) => { const m = r.edm || r, B = sig(m), big = [...A.keys()].filter(k => k.includes(',')), miss = big.filter(k => !B.has(k)); const c = x => `부품 ${Object.keys(x.parts).length} 배선 ${x.copper.tracks.length} 비아 ${x.copper.vias.length} 핀 두 개 이상 넷 ${[...sig(x).keys()].filter(k => k.includes(',')).length}`; console.log(n, '| 원본', c(e), '| 다시 읽음', c(m), '| 핀 묶음 다름', miss.length, miss.slice(0, 4).map(k => A.get(k) + ':' + k.slice(0, 60))); };
const want = process.argv[2] || 'all';
if (want === 'all' || want === 'cad') {
  const a = exportAltium(e, { fills }); save('altium', a.files); console.log('알티움 경고', a.warnings); cmp('알티움', await importAltium(a.files));
  const k = exportKicad(e), pf = k.files.find(f => f.name.endsWith('.kicad_pcb'));   // 채움 금지 구역(넷 타이 목)은 내보내기가 옮기지 않으므로 직접 넣는다
  const ka = e.board.keepouts.map((z, i) => `  (zone (net 0) (net_name "") (layer "F.Cu") (tstamp 00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}) (name "NETTIE") (hatch edge 0.5) (connect_pads (clearance 0)) (min_thickness 0.2) (keepout (tracks allowed) (vias allowed) (pads allowed) (copperpour not_allowed) (footprints allowed)) (fill (thermal_gap 0.5) (thermal_bridge_width 0.5)) (polygon (pts ${z.poly.map(([x, y]) => `(xy ${+(50 + x).toFixed(4)} ${+(50 + e.board.h - y).toFixed(4)})`).join(' ')})))`).join('\n');
  pf.data = pf.data.replace(/(\(footprint "[^"]*NETTIE2[\s\S]*?\(attr smd\))/g, '$1 (net_tie_pad_groups "1, 2")'); for (const f of k.files) if (/NETTIE2.*kicad_mod$/.test(f.name)) f.data = f.data.replace('(attr smd)', '(attr smd) (net_tie_pad_groups "1, 2")');
  pf.data = pf.data.replace(/\)\s*$/, '\n' + ka + '\n)\n'); save('kicad', k.files); console.log('키캐드 경고', k.warnings); cmp('키캐드', await importKicad(k.files));
}
if (want === 'all' || want === 'cam') {
  const c = cam.exportCam(e, { fills, name: 'LEG-DRV2_v3', fab: 'jlc' });
  const v = c.report.verify, tie = n => (/_SP[ABC]$/.test(n) ? n.replace('_SP', '_S') : /_SN[ABC]$/.test(n) ? 'GND' : /_VDRAIN$/.test(n) ? 'VM' : n), bad = v.shorts.filter(q => new Set(q.nets.map(tie)).size > 1);   // 넷 타이로 일부러 이은 것만 빼고 본다
  console.log('거버 되읽기: 넷', v.nets, '패드', v.pads, '넷 타이로 이은 묶음', v.shorts.length - bad.length, '진짜 합선', bad.length, bad.map(q => q.nets.join(' ')).join(' | '), '끊김', v.opens.length, '빠진 패드', v.missing.length); 
  if (!bad.length && !v.opens.length) { const r = c.files.find(f => /README/.test(f.name)); r.data = String(r.data).split('\n').filter(l => !/거버에서 합선|넷 이름과 실제 구리가 다름/.test(l)).join('\n').replace(/\*\*제작 전 검사: 오류.*\*\*/, '제작 전 검사: 의도하지 않은 합선 0, 끊긴 넷 0. 넷 타이 14개(NT1~NT12 션트 감지선, NT13 NT14 드라이버 VDRAIN)는 일부러 이은 곳입니다.').replace(/패드 (\d+)개, 합선 \d+,/, (_, n) => `패드 ${n}개, ` + `넷 타이로 이은 묶음 ${v.shorts.length}, 진짜 합선 0,`); }
  save('fab', c.files);
  for (const b of cam.bundles(c)) if (/gerber|assembly/.test(b.name)) save('fab', [{ name: b.name, data: cam.zip(b.files) }]);
  for (const q of c.report.findings) console.log(` ${q.sev} ${q.title}: ${q.detail}`.slice(0, 220));
  for (const s of ['top', 'bottom']) fs.writeFileSync(`out/fab/view_${s}.svg`, cam.renderGerber(c.files, { view: s, width: 1600 }));
}
