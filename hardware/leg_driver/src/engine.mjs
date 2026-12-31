// 회로 스튜디오 엔진을 불러온다. 엔진 폴더는 환경 변수 CS_ENGINE 으로 준다(js/ 와 libdata/ 가 있는 폴더).
// 블록의 FET 은 60 V CSD18540Q5B 로 고정돼 있어, 48 V 버스용 80 V FET 값을 넣은 사본을 만들어 쓴다.
// 모터 브리지 12개는 ISC025N08NM6(src/optimize_drive.py 에서 고름), 이상 다이오드 Q1 은 CSD19502Q5B 그대로다: LM74700 은 문턱 전압이 낮고 Rds(on) 이 2 mohm 보다 큰 FET 을 권하고, Q1 은 스위칭하지 않는다.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
export const ENGINE = process.env.CS_ENGINE; if (!ENGINE) throw new Error('CS_ENGINE 환경 변수에 회로 스튜디오 엔진 폴더를 적으세요');
export const imp = p => import(pathToFileURL(path.join(ENGINE, 'js', p)).href);
function patched(src, dst, reps) {
  let t = fs.readFileSync(path.join(ENGINE, 'js/blocks', src), 'utf8');
  for (const [a, b] of reps) { if (!t.includes(a)) throw new Error(`${src}: 바꿀 글자가 없음: ${a}`); t = t.split(a).join(b); }
  const f = path.join(ENGINE, 'js/blocks', dst); if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === t) return; // 여러 개를 한꺼번에 돌려도 반쯤 쓰인 파일을 읽지 않게 한다
  fs.writeFileSync(f + '.' + process.pid, t); fs.renameSync(f + '.' + process.pid, f);
}
const FET = "mosfet('CSD19502Q5B', { g: 4, d: 5, s: [1, 2, 3], desc: '80V 4.1mohm N-MOSFET', src: 'TI SLPS413B', fps: ['SON8_TI_Q5B'] })";
const FET_M = "mosfet('ISC025N08NM6', { g: 4, d: 5, s: [1, 2, 3], desc: '80V 2.5mohm N-MOSFET, Qgd 9.3nC', src: 'Infineon ISC025N08NM6 Rev 1.0', fps: ['SON8_PG-TDSON-8'] })";
patched('drive.js', '_drive80.js', [
  ["import { IC, SRC } from './parts.js';", `import { IC, SRC } from './parts.js';\nimport { mosfet } from './symbols.js';\nconst FET80 = ${FET_M};`],
  ['rds: 2.2e-3, rds45: 3.3e-3, qg: 53e-9, qgt: 41e-9, qgd: 6.7e-9, vds: 60, th: 50, vpl: 3', 'rds: 2.5e-3, rds45: 3.15e-3, qg: 55e-9, qgt: 46e-9, qgd: 9.3e-9, vds: 80, th: 50, vpl: 4.9'],
  ['IC.CSD18540()', 'FET80'], ["'CSD18540Q5B', x, y, { MPN: 'CSD18540Q5B', Manufacturer: 'TI'", "'ISC025N08NM6', x, y, { MPN: 'ISC025N08NM6ATMA1', Manufacturer: 'Infineon', Alt: 'ISC019N08NM7ATMA1 (same land, IDRIVE 120/240 mA)'"],
  ['set ${id} mA source (tr', 'set ${id} mA source, ${2 * id} mA sink (tr'], ["(limit ${ilim} mA)`)", "(limit ${ilim} mA)`).basis('IDRIVE resets to 1000 / 2000 mA: write it before the first PWM. Raise to 190 / 240 mA only after checking the overshoot.')"],
  ['IDRIVE ${id} mA, CSA', 'IDRIVE 켤 때 ${id} mA / 끌 때 ${2 * id} mA(전원을 켠 직후에는 1000 / 2000 mA 이니 PWM 전에 먼저 쓸 것), CSA'],["'2.2mohm'", "'2.5mohm'"], ['SRC.CSD18540', "'Infineon ISC025N08NM6 Rev 1.0'"],
  [".tap('U.VREF', p.rail, 200).net(p.rail, 'U.VREF')", ".def_('3V3A', 'power', 3.3).tap('U.VREF', '3V3A', 200).net('3V3A', 'U.VREF')"], [".bank([['CR', 100e-9, 16]], p.rail", ".bank([['CR', 100e-9, 16]], '3V3A'"],
  ['3 x 53 nC', '3 x 55 nC'], ['p.i * 3.96e-3', 'p.i * 4.5e-3'], ['x 2.2 mohm x 1.8', 'x 2.5 mohm x 1.8'], ['60 V N-FET 6개', '80 V N-FET 6개'],
  ["'CAPPOL_D10', '470uF', X, y, { Rating: Math.max(35, vRate(p.vm, 1.5)) + 'V'", "'CAPPOL_D10', '220uF', X, y, { Rating: '63V'"],
  // VDRAIN 은 VM 핀에 묶지 않고 위쪽 FET 드레인에서 켈빈으로 가져온다(TI BOOSTXL-DRV8323RS 의 NT1 과 같다). 넷 타이는 custom.mjs 의 loopcaps 에 있다
  ["k.w('U.VM', [x - 200, Y('VM')])", "k.w('U.VM', [x - 1000, Y('VM')])"], [".pwr(p.railM, x - 200, Y('VM'), 180)", ".pwr(p.railM, x - 1000, Y('VM'), 180)"],
  [".w('U.VDRAIN', [x - 100, Y('VDRAIN')], [x - 100, Y('VM')])", ".w('U.VDRAIN', [x - 700, Y('VDRAIN')]).lab(k.n('VDRAIN'), x - 700, Y('VDRAIN')).net(k.n('VDRAIN'), 'U.VDRAIN')"], [".net(p.railM, 'U.VM U.VDRAIN')", ".net(p.railM, 'U.VM')"],
  ['회생으로 전원 전압이 60 V 를 넘지 않는지 확인하세요', '회생은 보드의 제동 회로가 53 V 에서 받아 냅니다'],
]);
patched('power.js', '_power80.js', [
  ["import { IC, SRC } from './parts.js';", `import { IC, SRC } from './parts.js';\nimport { mosfet } from './symbols.js';\nconst FET80 = ${FET};`],
  ["IC.CSD18540(), 'CSD18540Q5B', 0, 0, { rot: 90, mir: true, MPN: 'CSD18540Q5B', Manufacturer: 'TI', Rdson: '2.2mohm'", "FET80, 'CSD19502Q5B', 0, 0, { rot: 90, mir: true, MPN: 'CSD19502Q5B', Manufacturer: 'TI', Rdson: '4.1mohm'"],
  ['rds = 2.2, P = p.i', 'rds = 4.1, P = p.i'], ['10 * 4230e-12', '10 * 4870e-12'], ['Ciss(4.23nF) = 42nF', 'Ciss(4.87nF) = 49nF'],
  ['정격 60 V`, SRC.CSD18540', "정격 80 V`, 'TI SLPS413B'"], ['p.vin * 2 <= 60 || p.vin < 48', 'p.vin <= 64'],
]);
const { Kit } = await imp('blocks/kit.js'), drive = (await imp('blocks/_drive80.js')).default, power = (await imp('blocks/_power80.js')).default, blocks = await imp('blocks/index.js');
const { FPS } = await imp('blocks/footprints.js'), O = FPS.SON8_TI_Q5B; // 외곽선은 같은 5x6 mm 라 빌려 쓰고 패드와 페이스트는 Infineon Figure 2(Rev 1.0)대로
const pad = (n, x, y, w, h, paste) => ({ n, x, y, w, h, s: 'r', l: 'F', pl: 1, paste }), win = (x, y) => ['p', 'F.Paste', [x - .7, y - .75, x + .7, y - .75, x + .7, y + .75, x - .7, y + .75], true];
export const TDSON8 = { ...O, id: 'SON8_PG-TDSON-8', desc: 'Infineon PG-TDSON-8 5x6 mm', src: 'Infineon ISC025N08NM6 Rev 1.0 Figure 2', pads: [
  ...[1.905, .635, -.635].map((y, i) => pad(String(i + 1), -2.7725, y, 1.035, .5, 1)), pad('2', -2.555, .7, .6, 3.26, 0), pad('4', -2.7725, -1.905, 1.035, .5, 1),
  pad('5', 1.0325, 0, 4.515, 3.86, 0), ...[1.905, .635, -.635, -1.905].map(y => pad('5', 2.8925, y, .795, .5, 1))],
  items: [...O.items.filter(q => q[1] !== 'F.Paste'), win(1.325, .85), win(1.325, -.85), win(-.275, .85), win(-.275, -.85)] };
const own = new Map([...drive, ...power].map(b => [b.id, b]));
export { Kit };
/** 블록을 만들어 도면에 넣는다. own 에 있으면 80 V 사본을, 함수면 직접 그린 블록을 쓴다 */
export async function place(edm, apply, id, params, opt) {
  let r;
  if (typeof id === 'object' || own.has(id)) {
    const def = typeof id === 'object' ? id : own.get(id), p = { gnd: 'GND' };
    for (const [k, d] of Object.entries(def.params || {})) p[k] = d.default; Object.assign(p, params);
    const k = new Kit(def, p, { ...opt, edm }); k.given = q => params?.[q] != null; k.xfps = { [TDSON8.id]: TDSON8, ...def.fps }; await def.draw(k, p); r = k.done();
  } else r = await blocks.build(id, params, { ...opt, edm });
  const a = apply(edm, r.ops); if (!a.ok) throw new Error(`${def_(id)}: ${JSON.stringify(a.errors).slice(0, 800)}`);
  return r;
}
const def_ = id => typeof id === 'string' ? id : id.id;
