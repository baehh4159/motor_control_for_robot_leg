// 회로도를 만든다: node src/schematic.mjs [출력.json]
import fs from 'node:fs'; import { imp, place } from './engine.mjs'; import * as C from './custom.mjs';
const { newEdm } = await imp('core/edm.js'), { apply } = await imp('core/ops.js'), { runErc } = await imp('core/erc.js');
const e = newEdm('LEG-DRV2'), out = process.argv[2] || new URL('../design/leg_driver.edm.json', import.meta.url).pathname;
const run = ops => { const r = apply(e, ops); if (!r.ok) throw new Error(JSON.stringify(r.errors).slice(0, 900)); return r; };
run([{ op: 'meta.set', name: 'LEG-DRV2', title: 'Two-motor FOC driver for a one-leg robot', rev: 'v3' }]);
for (const id of e.sheets.map(s => s.id)) run([{ op: 'sheet.del', sheet: id, force: true }]);
const SH = [['s1', '01_POWER', 'POWER  INPUT  BRAKE', 'A3'], ['s2', '02_MCU', 'MCU  STM32G474RET6', 'A3'], ['s3', '03_MOTOR1_HIP', 'MOTOR 1  HIP', 'A3'], ['s4', '04_MOTOR2_KNEE', 'MOTOR 2  KNEE', 'A3'], ['s5', '05_IO', 'SENSORS  CAN  DEBUG', 'A2'], ['s6', '06_BRAKE', 'REGENERATIVE BRAKE', 'A3']];
run(SH.map(([id, name, title, size]) => ({ op: 'sheet.add', id, name, title, size })));
const info = {}, log = [];
async function add(key, sheet, id, params = {}, opt = {}) { const r = await place(e, apply, id, params, { sheet, ...opt }); info[key] = { refs: r.refs, pcb: r.pcb, checks: r.checks.map(c => c.text), notes: r.notes }; for (const w of r.warnings) log.push(`${key}: ${w}`); if (r.placed.sheet !== sheet) log.push(`${key}: 시트가 바뀜 ${r.placed.sheet}`); return r; }

await add('IN', 's1', C.input);
await add('ID', 's1', 'rev_ideal', { vin: 48, i: 10, bulk: 0, railIn: 'VIN_RAW', railOut: 'VM' });
await add('BUCK', 's1', 'buck_6s', { vin: 60, vmin: 18, vout: 5, iout: 0.6, railIn: 'VM', railOut: '5V' });
await add('LDO', 's1', 'ldo', { vin: 5, vmin: 4.8, iout: 350, railIn: '5V', railOut: '3V3' });
await add('BR', 's6', C.brake);

const pins = { // 타이머와 ADC 핀은 고정, 나머지 GPIO 는 배선에 맞춰 바꿀 수 있다
  // DRV8323 는 3x PWM 모드: INH 가 PWM, INL 셋은 한 선으로 묶은 출력 허용. 오른쪽(고관절)은 TIM8, 왼쪽(무릎)은 TIM1. 채널과 상의 짝은 선이 엇갈리지 않게 뒤집었다
  PC8: 'M1_INHA', PC7: 'M1_INHB', PC6: 'M1_INHC', PB15: 'M1_INL', PB13: 'M1_EN', PB12: 'M1_NFAULT', PB11: 'M1_CS',
  PA10: 'M2_INHA', PA9: 'M2_INHB', PA8: 'M2_INHC', PC10: 'M2_INL', PC11: 'M2_EN', PC12: 'M2_CS', PA15: 'M2_NFAULT',
  PA0: 'M1_ISAF', PA1: 'M1_ISBF', PB1: 'M1_ISCF', PA2: 'M2_ISAF', PC4: 'M2_ISBF', PB0: 'M2_ISCF',
  PC0: 'VBUS', PA4: 'FOOT', PB2: 'M1_TEMP', PC1: 'M2_TEMP', PB14: 'M1_MTEMP', PC3: 'M2_MTEMP',
  PA5: 'ENC_SCK', PA6: 'ENC_MISO', PA7: 'ENC_MOSI', PC9: 'M1_ENC_CS', PD2: 'M2_ENC_CS',
  PB3: 'DRV_SCK', PB4: 'DRV_MISO', PB5: 'DRV_MOSI',
  PA11: 'CAN_RX', PA12: 'CAN_TX', PB6: 'UART_TX', PB7: 'UART_RX', PB9: 'BRAKE', PC13: 'LED_RUN', PC15: 'LED_ERR', PA13: 'SWDIO', PA14: 'SWCLK',
};
await add('MCU', 's2', 'stm32', { part: 'STM32G474RET6', pins: Object.entries(pins).map(([p, n]) => `${p}=${n}`).join(' '), hse: 24, cl: 10, swd: 'none' });
await add('ISF', 's2', C.isense);
for (const [i, s] of [[1, 's3'], [2, 's4']]) {
  const m = 'M' + i, nets = { [m + '_SCK']: 'DRV_SCK', [m + '_MISO']: 'DRV_MISO', [m + '_MOSI']: 'DRV_MOSI', [m + '_INLA']: m + '_INL', [m + '_INLB']: m + '_INL', [m + '_INLC']: m + '_INL' };
  await add(m, s, 'gate_drv8323', { vm: 48, i: 20, irms: 10, f: 20, tr: 130, railM: 'VM', rail: '3V3', name: m }, { nets });
  await add(m + 'OUT', s, C.motor, { motor: m });
  await add(m + 'ENC', s === 's3' ? 's5' : 's5', C.encoder, { motor: m });
}
await add('CAN', 's5', 'can', { phy: '3.3V', rate: 5, conn: 'none', stb: 'gnd', term: 'split' });
await add('IO', 's5', C.io); await add('SNS', 's5', C.sense);
for (const [i, s] of [[1, 's3'], [2, 's4']]) await add(`M${i}LC`, s, C.loopcaps, { pre: i === 1 ? 'DRV' : 'DRV2' });
// DRV8323 의 SDO 풀업은 두 칩이 한 버스를 쓰므로 하나만 단다
run([{ op: 'part.set', ref: info.M2.refs.RSO, dnp: true }]);
const erc = runErc(e); const L = Array.isArray(erc) ? erc : erc.items || erc.list || erc.issues;
fs.mkdirSync(new URL('../design/', import.meta.url), { recursive: true }); fs.writeFileSync(out, JSON.stringify(e)); fs.writeFileSync(out.replace('.edm.json', '.info.json'), JSON.stringify(info, null, 1));
console.log('부품', Object.keys(e.parts).length, '넷', Object.keys(e.nets).length, '시트', e.sheets.map(s => s.name).join(' ')); console.log(log.join('\n'));
const by = {}; for (const q of L) (by[q.sev || q.level] ||= []).push(q); for (const s in by) { console.log(`ERC ${s}: ${by[s].length}`); for (const q of by[s].slice(0, 40)) console.log('  -', q.rule || q.code || q.id || '', q.msg || q.text || q.title, q.detail || ''); }
