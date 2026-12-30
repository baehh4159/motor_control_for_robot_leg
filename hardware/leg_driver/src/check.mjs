// 채움을 다시 만들고 규칙 검사. node src/check.mjs <파일> [자세히]
import fs from 'node:fs'; import { imp } from './engine.mjs'; const { runDrc } = await imp('core/drc.js'), { fillZones } = await imp('route/pour.js'), { routeStats } = await imp('route/ratsnest.js');
const f = process.argv[2], e = JSON.parse(fs.readFileSync(f)), fills = fillZones(e); fs.writeFileSync(f.replace('.edm.json', '.fills.json'), JSON.stringify(fills));
const d = runDrc(e, { fills }), L = Array.isArray(d) ? d : d.items || d.issues, by = {}; for (const q of L) (by[q.rule || q.code] ||= []).push(q);
console.log('배선', JSON.stringify(routeStats(e, fills)), '선', e.copper.tracks.length, '비아', e.copper.vias.length);
for (const k in by) { const er = by[k].filter(q => q.sev === 'error').length; console.log(k, by[k].length, '오류', er); if (process.argv[3] || (er && k !== 'courtyard')) for (const q of by[k].filter(q => !/NT\d+ 와/.test(q.detail || '')).slice(0, 25)) console.log('   ', q.sev, q.msg || q.title || '', (q.detail || '').slice(0, 260)); }
