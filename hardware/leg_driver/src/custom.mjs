// 이 보드에만 쓰는 회로: 입력, 제동, 스너버, 커넥터, 온도/전압 측정
import { imp } from './engine.mjs';
const { icSym, mosfet, twoPin } = await imp('blocks/symbols.js'), { getFootprint } = await imp('lib/library.js'), { IC } = await imp('blocks/parts.js');
const FP = {}; const fp = async id => (FP[id] ||= { ...(await getFootprint(id)), id });
const [XT30, MR30, PH8, PH3, PH2, HDR7, TB2, TO252, HOLE] = await Promise.all(['AMASS_XT30PW-M_1x02_P2.50mm_Horizontal', 'AMASS_MR30PW-M_1x03_P3.50mm_Horizontal', 'JST_PH_B8B-PH-K_1x08_P2.00mm_Vertical', 'JST_PH_B3B-PH-K_1x03_P2.00mm_Vertical', 'JST_PH_B2B-PH-K_1x02_P2.00mm_Vertical', 'PinHeader_1x07_P2.54mm_Vertical', 'TerminalBlock_Phoenix_MKDS-1,5-2-5.08_1x02_P5.08mm_Horizontal', 'TO-252-2', 'MountingHole_3.2mm_M3_Pad_Via'].map(fp));
const fps = Object.fromEntries([XT30, MR30, PH8, PH3, PH2, HDR7, TB2, TO252, HOLE].map(f => [f.id, f]));
/** 커넥터 심볼: 핀이 오른쪽으로 나간다 */
const conn = (id, names, f, desc) => icSym(id, Object.fromEntries(names.map((n, i) => [i + 1, [n, 'pas']])), { prefix: 'J', right: names.map((_, i) => i + 1), plen: 200, minW: 400, kind: 'CONN', fps: [f.id], desc, src: f.src });
const P = s => Object.fromEntries(s.split(',').map(t => { const [n, name, et] = t.trim().split(/\s+/); return [n, [name, et]]; }));
const TLV = icSym('TLV3012', P('1 OUT out,2 V- pwr,3 IN+ in,4 IN- in,5 REF out,6 V+ pwr'), { left: [6, null, 3, 4, 5], right: [null, null, 1, null, 2], fps: ['SOT23-6'], desc: 'push-pull comparator with 1.242V reference', src: 'TI TLV3012 Table 5-1 DBV' });
const TPD = icSym('TPD4E1U06', P('1 D1+ io,2 GND pwr,3 D2+ io,4 D2- io,5 NC nc,6 D1- io'), { prefix: 'D', left: [1, 6, 3, 4], right: [null, 5, null, 2], fps: ['SOT23-6'], desc: '4-channel ESD array 5.5V', src: 'TI SLVSBQ9E Table 4-1 DBV' });
const BAT = icSym('BAT54C', P('1 A1 pas,2 A2 pas,3 K pas'), { prefix: 'D', left: [1, 2], right: [3], plen: 200, fps: ['SOT23'], desc: 'dual Schottky, common cathode', src: 'BAT54C SOT-23: 1/2 anode, 3 cathode' });
const QBR = mosfet('IRLR3110Z', { g: 1, d: 2, s: 3, desc: '100V 14mohm logic-level N-MOSFET', src: 'Infineon IRLR3110ZPbF', fps: ['TO-252-2'] });
const N = 'NET_TIE';

/** 전원 입력: XT30 + 양방향 TVS + 고주파 세라믹 */
export const input = { id: 'xt30_in', tag: 'IN', title: 'POWER INPUT  24~48 V', params: {}, fps, draw(k, p) { k.def_('GND', 'gnd', 0);
  k.def_('VIN_RAW', 'power', 48);
  k.part('J', conn('XT30_M', ['-', '+'], XT30, 'AMASS XT30PW-M, pin 1 = minus, pin 2 = plus'), 'XT30PW-M', 0, 0, { MPN: 'XT30PW-M', Manufacturer: 'AMASS', Edge: 'any' });
  const [x, y1] = k.at('J.1'), y2 = k.at('J.2')[1];
  k.w('J.1', [x + 200, y1], [x + 200, y1 + 300], [x + 400, y1 + 300]).gnd(x + 400, y1 + 300, 0).w('J.2', [x + 3400, y2]).pwr('VIN_RAW', x + 3400, y2);
  k.part('D', 'TVS_SMB_BI', 'SMBJ51CA', x + 1000, y2 - 500, { MPN: 'SMBJ51CA', Manufacturer: 'Littelfuse', Vrwm: '51V', Vclamp: '82.4V' }).w('D.1', [x + 1000, y2]).gnd(x + 1000, y2 - 700);
  k.hang('C1', 100e-9, 100, x + 1800, y2, 'VIN_RAW').hang('C2', 1e-6, 100, x + 2600, y2, 'VIN_RAW');
  k.net('GND', 'J.1 D.2').net('VIN_RAW', 'J.2 D.1').amp('VIN_RAW', 10);
  k.basis('Bidirectional TVS: reversed supply is blocked by the ideal diode, not shorted.').basis('Put a 15 A inline fuse and the E-stop contact in the supply cable.');
  k.near('C1', 'J.2', 12, '커넥터 바로 뒤 고주파 바이패스').near('D', 'J.2', 12, 'TVS 는 커넥터 바로 뒤').edge('J', '뒤쪽(기둥 쪽) 모서리');
} };

/** 회생 제동: 비교기가 53 V 에서 스스로 켜고, MCU 도 켤 수 있다 */
export const brake = { id: 'brake', tag: 'BR', title: 'REGEN BRAKE  ON 52.9 V / OFF 50.8 V', params: {}, fps, draw(k, p) { k.def_('GND', 'gnd', 0);
  const ref = 1.242, R1 = 100e3, R2 = 2430, R3 = 249e3, par = 1 / (1 / R2 + 1 / R3), von = ref * (1 + R1 / par), voff = ref + R1 * (ref / R2 - (5 - ref) / R3);
  k.def_('VM', 'power', 48).def_('5V', 'power', 5);
  k.part('U1', TLV, 'TLV3012AIDBVR', 0, 0, { MPN: 'TLV3012AIDBVR', Manufacturer: 'TI', Vmin: '1.8V', Vmax: '5.5V' });
  const Y = q => k.at('U1.' + q)[1], [xl] = k.at('U1.V+'), [xr] = k.at('U1.OUT'), sns = k.n('VSNS'), rf = k.n('REF'), out = k.n('OVP'), gi = k.n('DRV');
  k.tap('U1.V+', '5V', 200).net('5V', 'U1.V+').w('U1.IN-', [xl - 200, Y('IN-')], [xl - 200, Y('REF')], 'U1.REF').net(rf, 'U1.IN- U1.REF').lab(rf, xl - 600, Y('REF')).w([xl - 600, Y('REF')], [xl - 200, Y('REF')]);
  const xd = xl - 1500, ys = Y('IN+'); k.w('U1.IN+', [xd, ys]).lab(sns, xl - 1450, ys).r('R1', R1, xd, ys + 300, { size: '0603', lab: 'l' }).w('R1.2', [xd, ys]).pwr('VM', xd, ys + 500).r('R2', R2, xd, ys - 300, { lab: 'l' }).w('R2.1', [xd, ys]).gnd(xd, ys - 500);
  k.cap('C1', 1e-9, 50, xd + 500, ys - 300, { lab: 'r' }).w('C1.1', [xd + 500, ys]).gnd(xd + 500, ys - 500);
  k.w('U1.V-', [xr + 100, Y('V-')], [xr + 100, Y('V-') - 100]).gnd(xr + 100, Y('V-') - 100);
  const yo = Y('OUT'); k.part('D1', BAT, 'BAT54C', xr + 1700, yo - 100, { MPN: 'BAT54C', Manufacturer: 'Nexperia' }); const a1 = k.at('D1.A1'), a2 = k.at('D1.A2'), kk = k.at('D1.K');
  k.w('U1.OUT', [xr + 500, yo], [xr + 500, a1[1]], 'D1.A1').lab(out, xr + 150, a1[1]).w('D1.A2', [a2[0] - 300, a2[1]], [a2[0] - 300, a2[1] - 700], [a2[0] - 500, a2[1] - 700]).port('BRAKE', a2[0] - 500, a2[1] - 700, 180, 'in');
  k.r('R3', R3, xr + 500, ys + 700, { rot: 90, lab: 't' }).w('R3.1', [xl - 400, ys + 700], [xl - 400, ys]).w('R3.2', [xr + 900, ys + 700], [xr + 900, a1[1]]);
  const xg = kk[0] + 700; k.r('R4', 10e3, xg, kk[1] - 400, { lab: 'l' }).w('D1.K', [xg, kk[1]]).w('R4.1', [xg, kk[1]]).gnd(xg, kk[1] - 600);
  k.part('U2', IC.UCC27517A(), 'UCC27517ADBVR', xg + 1500, kk[1], { MPN: 'UCC27517ADBVR', Manufacturer: 'TI', Vmin: '4.5V', Vmax: '18V', InputTol: '3.3V tolerant input' });
  const u = q => k.at('U2.' + q); k.tap('U2.VDD', '5V', 200).net('5V', 'U2.VDD').w([xg, kk[1]], [u('IN+')[0] - 300, kk[1]], [u('IN+')[0] - 300, u('IN+')[1]], 'U2.IN+').lab(gi, xg + 100, kk[1]).w('U2.IN-', [u('IN-')[0] - 100, u('IN-')[1]], [u('IN-')[0] - 100, u('IN-')[1] - 200]).gnd(u('IN-')[0] - 100, u('IN-')[1] - 200).w('U2.GND', [u('GND')[0] + 100, u('GND')[1]], [u('GND')[0] + 100, u('GND')[1] - 200]).gnd(u('GND')[0] + 100, u('GND')[1] - 200);
  const [xo, yg] = u('OUT'), xq = xo + 1800; k.r('R5', 10, xo + 700, yg, { rot: 90, size: '0603' }).w('U2.OUT', 'R5.1').lab(k.n('GO'), xo + 50, yg).part('Q1', QBR, 'IRLR3110ZPbF', xq, yg, { MPN: 'IRLR3110ZPbF', Manufacturer: 'Infineon', fp: TO252.id }).w('R5.2', 'Q1.G').lab(k.n('G'), xo + 1000, yg).w('Q1.S', [xq, yg - 400]).gnd(xq, yg - 400);
  k.part('J1', conn('BRAKE_RES', ['VM', 'SW'], TB2, 'screw terminal for the brake resistor'), 'MKDS 1,5/2-5,08', xq + 2400, yg + 800, { rot: 180, MPN: '1715721', Manufacturer: 'Phoenix Contact', Edge: 'any' });
  const j1 = k.at('J1.1'), j2 = k.at('J1.2'), sw = k.n('SW'); k.w('Q1.D', [xq, j2[1]], 'J1.2').lab(sw, xq + 100, j2[1]).part('D2', 'DIODE_SMC', 'SS510C 100V 5A', xq + 1000, j2[1] + 500, { MPN: 'SS510C', Spec: 'Schottky 100V 5A SMC' }).w('D2.A', [xq + 1000, j2[1]]).w('D2.K', [xq + 1000, j2[1] + 900]).pwr('VM', xq + 1000, j2[1] + 900).w('J1.1', [j1[0] - 100, j1[1]], [j1[0] - 100, j2[1] + 900], [xq + 1000, j2[1] + 900]);
  k.bank([['C2', 100e-9, 16], ['C3', 100e-9, 16], ['C4', 1e-6, 16]], '5V', xg - 1200, kk[1] - 1700);
  k.net('VM', 'R1.1 D2.K J1.1').net('GND', 'R2.2 C1.2 U1.V- R4.2 U2.IN- U2.GND Q1.S').net(sns, 'U1.IN+ R1.2 R2.1 C1.1 R3.1').net(out, 'U1.OUT D1.A1 R3.2').net('BRAKE', 'D1.A2').net(gi, 'D1.K R4.1 U2.IN+').net(k.n('GO'), 'U2.OUT R5.1').net(k.n('G'), 'R5.2 Q1.G').net(sw, 'Q1.D D2.A J1.2').amp(sw, 5.3);
  k.basis(`Von = 1.242 x (1 + 100k / (2.43k || 249k)) = ${von.toFixed(1)} V, Voff = ${voff.toFixed(1)} V, runs without firmware`).basis('External resistor 10 ohm / 50 W: 5.3 A, 280 W peak at 53 V. MCU can brake earlier (24 V supply).');
  k.chk(von * 1.02 < 60, '제동 시작 전압', `${von.toFixed(1)} V +2 % < DRV8323 권장 60 V`, 'TI TLV3012, DRV8323', { refs: ['U1'] }).chk(voff * 0.98 > 48 * 1.03, '제동 해제 전압', `${voff.toFixed(1)} V -2 % > 전원 48 V +3 %`, '계산', { refs: ['U1'] });
  k.near('C2', 'U1.V+', 4, '비교기').near('C3', 'U2.VDD', 4, '드라이버').near('R5', 'Q1.G', 6, '게이트').near('D2', 'Q1.D', 15, '환류').edge('J1', '뒤쪽 모서리');
} };

/** 상마다 RC 스너버(기본 미실장)와 모터 커넥터 */
export const motor = { id: 'motor_out', tag: 'MO', title: 'MOTOR CONNECTOR + RC SNUBBER (DNP)', params: {}, fps, draw(k, p) { k.def_('GND', 'gnd', 0);
  const m = p.motor; k.part('J', conn('MR30_M', ['1', '2', '3'], MR30, 'AMASS MR30PW-M motor connector'), 'MR30PW-M', 0, 0, { MPN: 'MR30PW-M', Manufacturer: 'AMASS', Edge: 'any', Role: 'load' });
  ['C', 'B', 'A'].forEach((h, i) => { const [x, y] = k.at('J.' + (i + 1)), n = `${m}_${h}`, X = 2500 + 1300 * i; k.w(`J.${i + 1}`, [x + 500, y]).port(n, x + 500, y, 0).net(n, `J.${i + 1}`).amp(n, 9);
    k.r('RS' + h, 4.7, X, 400, { size: '1206', dnp: true }).cap('CS' + h, 1e-9, 100, X, -200, { size: '0603', dnp: true }).w('RS' + h + '.1', [X, 700], [X - 600, 700]).port(n, X - 600, 700, 180).w('RS' + h + '.2', 'CS' + h + '.1').w([X, 100], [X + 100, 100]).lab(k.n('SN' + h), X, 100).gnd(X, -400).net(n, 'RS' + h + '.1').net(k.n('SN' + h), `RS${h}.2 CS${h}.1`).net('GND', `CS${h}.2`); });
  k.basis('Fit the snubbers only if ringing above 60 V or an EMI peak is seen on the scope. Start: 4.7R + 1nF.'); k.edge('J', '앞쪽(다리 쪽) 모서리');
} };

/** 엔코더 + 모터 온도: 직렬 저항, ESD, 비드 */
export const encoder = { id: 'encoder', tag: 'ENC', title: 'ENCODER MT6816 / AS5047P (SPI) + MOTOR NTC', params: {}, fps, draw(k, p) { k.def_('GND', 'gnd', 0);
  const m = p.motor, v = k.n('VS'); k.def_('3V3', 'power', 3.3).def_('3V3A', 'power', 3.3).def_(v, 'power', 3.3);
  k.part('J', conn('ENC8', ['3V3', 'GND', 'CS', 'SCK', 'MISO', 'MOSI', 'GND', 'NTC'], PH8, 'JST PH 8-pin: encoder SPI and motor thermistor'), 'B8B-PH-K', 0, 0, { MPN: 'B8B-PH-K-S(LF)(SN)', Manufacturer: 'JST', Edge: 'any' });
  const Y = n => k.at('J.' + n)[1], [x] = k.at('J.1'); k.w('J.1', [x + 300, Y(1)], [x + 300, Y(1) + 500], [x + 2600, Y(1) + 500]).lab(v, x + 400, Y(1) + 500).net(v, 'J.1');
  k.hang('C1', 100e-9, 16, x + 1100, Y(1) + 1600, v).hang('C2', 10e-6, 16, x + 1800, Y(1) + 1600, v).w([x + 1100, Y(1) + 1600], [x + 2600, Y(1) + 1600], [x + 2600, Y(1) + 500]).part('FB', 'FERRITE_0603', '600R@100MHz', x + 3200, Y(1) + 1600, { rot: 90, Imax: '0.5A', Spec: '600R 0603' }).w([x + 2600, Y(1) + 1600], 'FB.1').w('FB.2', [x + 3700, Y(1) + 1600]).pwr('3V3', x + 3700, Y(1) + 1600).net(v, 'FB.1').net('3V3', 'FB.2');
  k.w('J.2', [x + 200, Y(2)], [x + 200, Y(7)], 'J.7').w([x + 200, Y(7)], [x + 200, Y(8) - 300]).gnd(x + 200, Y(8) - 300).net('GND', 'J.2 J.7');
  const S = [[3, 'CS', `${m}_ENC_CS`, 'in'], [4, 'SCK', 'ENC_SCK', 'in'], [5, 'MISO', 'ENC_MISO', 'out'], [6, 'MOSI', 'ENC_MOSI', 'in']];
  S.forEach(([n, s, net, io], i) => { const jn = k.n('J_' + s), y = Y(n), yy = Y(3) - 300 * i; k.w('J.' + n, [x + 1000 - 100 * i, y], [x + 1000 - 100 * i, yy], [x + 2300, yy]).lab(jn, x + 1100, yy).r('R' + n, 47, x + 2500, yy, { rot: 90, lab: 't' }).w([x + 2300, yy], `R${n}.1`).w(`R${n}.2`, [x + 3300, yy]).port(net, x + 3300, yy, 0, io).net(jn, `J.${n} R${n}.1`).net(net, `R${n}.2`); });
  const xt = x + 1700, yt = Y(8) - 1700; k.w('J.8', [x + 400, Y(8)], [x + 400, yt], [x + 2300, yt]).lab(k.n('J_NTC'), x + 500, yt).r('R8', 1e3, x + 2500, yt, { rot: 90, lab: 't' }).w('R8.2', [x + 3300, yt]).port(`${m}_MTEMP`, x + 3300, yt, 0, 'out').r('RP', 10e3, xt, yt + 400, { lab: 'l' }).w('RP.2', [xt, yt]).pwr('3V3A', xt, yt + 600).cap('C3', 100e-9, 16, x + 3000, yt - 400, { lab: 'r' }).w('C3.1', [x + 3000, yt]).gnd(x + 3000, yt - 600);
  k.net(k.n('J_NTC'), 'J.8 RP.2 R8.1').net('3V3A', 'RP.1').net(`${m}_MTEMP`, 'R8.2 C3.1').net('GND', 'C3.2');
  k.part('D', TPD, 'TPD4E1U06DBVR', 0, yt - 1200, { MPN: 'TPD4E1U06DBVR', Manufacturer: 'TI' }); [['1', 'CS'], ['6', 'SCK'], ['3', 'MOSI'], ['4', 'MISO']].forEach(([q, s]) => { const [a, b] = k.at('D.' + q); k.w('D.' + q, [a - 900, b]).lab(k.n('J_' + s), a - 900, b).net(k.n('J_' + s), 'D.' + q); }); k.nc('D.5').tap('D.2', 'GND', 200).net('GND', 'D.2');
  k.basis('47R in series + ESD array at the connector, bead on the sensor supply. HVPP is tied to 3V3 on the MT6816 module.').basis('Motor NTC 10k glued to the stator: MN4004 is limited to 9 A for 180 s by winding heat.');
  k.near('D', 'J.4', 8, 'ESD 는 커넥터 바로 뒤').near('C1', 'J.1', 6, '센서 전원').edge('J', '앞쪽 모서리');
} };

/** 발 로드셀 앰프 입력, CAN 커넥터, SWD/UART, 케이스 접지 */
export const io = { id: 'io', tag: 'IO', title: 'FOOT LOAD CELL  CAN  SWD/UART  CHASSIS', params: {}, fps, draw(k) { k.def_('GND', 'gnd', 0);
  k.def_('3V3', 'power', 3.3).def_('3V3A', 'power', 3.3); const fv = k.n('FOOT_V'); k.def_(fv, 'power', 3.3);
  k.part('J1', conn('FOOT3', ['3V3A', 'GND', 'SIG'], PH3, 'JST PH 3-pin: load cell amplifier'), 'B3B-PH-K', 0, 0, { MPN: 'B3B-PH-K-S(LF)(SN)', Manufacturer: 'JST', Edge: 'any' });
  const [x] = k.at('J1.1'), Y = (j, n) => k.at(`${j}.${n}`)[1], fs = k.n('J_FOOT'), cy = Y('J1', 1) + 400;
  k.w('J1.1', [x + 200, Y('J1', 1)], [x + 200, cy], [x + 1700, cy]).lab(fv, x + 300, cy).part('FB1', 'FERRITE_0603', '600R@100MHz', x + 1900, cy, { rot: 90, Imax: '0.5A', Spec: '600R 0603' }).w([x + 1700, cy], 'FB1.1').w('FB1.2', [x + 2400, cy]).pwr('3V3A', x + 2400, cy).net(fv, 'J1.1 FB1.1').net('3V3A', 'FB1.2');
  k.w('J1.2', [x + 300, Y('J1', 2)], [x + 300, Y('J1', 3) - 300]).gnd(x + 300, Y('J1', 3) - 300);
  const yf = Y('J1', 3) - 500; k.w('J1.3', [x + 200, Y('J1', 3)], [x + 200, yf - 100], [x + 1900, yf - 100]).lab(fs, x + 500, yf - 100).r('R1', 1e3, x + 2100, yf - 100, { rot: 90, lab: 't' }).w([x + 1900, yf - 100], 'R1.1').w('R1.2', [x + 3100, yf - 100]).port('FOOT', x + 3100, yf - 100, 0, 'out').cap('C1', 10e-9, 50, x + 2700, yf - 500, { lab: 'r' }).w('C1.1', [x + 2700, yf - 100]).gnd(x + 2700, yf - 700).cap('C2', 1e-6, 16, x + 1300, cy - 400 + 0, { lab: 'r' }).w('C2.1', [x + 1300, cy]).gnd(x + 1300, cy - 600);
  k.net('GND', 'J1.2 C1.2 C2.2').net(fs, 'J1.3 R1.1').net('FOOT', 'R1.2 C1.1').net(fv, 'C2.1');
  k.part('D1', TPD, 'TPD4E1U06DBVR', 5600, 0, { MPN: 'TPD4E1U06DBVR', Manufacturer: 'TI' }); const d = q => k.at('D1.' + q); k.w('D1.1', [d(1)[0] - 900, d(1)[1]]).lab(fs, d(1)[0] - 900, d(1)[1]).net(fs, 'D1.1'); [['6', 'J_TX'], ['3', 'J_RX'], ['4', 'J_RST']].forEach(([q, s]) => k.w('D1.' + q, [d(q)[0] - 900, d(q)[1]]).lab(s === 'J_RST' ? 'NRST' : k.n(s), d(q)[0] - 900, d(q)[1])); k.nc('D1.5').tap('D1.2', 'GND', 200).net('GND', 'D1.2').net(k.n('J_TX'), 'D1.6').net(k.n('J_RX'), 'D1.3').net('NRST', 'D1.4');
  const y2 = -2200; k.part('J2', conn('CAN3', ['CANH', 'CANL', 'GND'], PH3, 'JST PH 3-pin: CAN FD bus'), 'B3B-PH-K', 0, y2, { MPN: 'B3B-PH-K-S(LF)(SN)', Manufacturer: 'JST', Edge: 'any' });
  ['CAN_H', 'CAN_L'].forEach((n, i) => { const y = Y('J2', i + 1); k.w(`J2.${i + 1}`, [x + 900, y]).port(n, x + 900, y, 0).net(n, `J2.${i + 1}`); }); k.w('J2.3', [x + 200, Y('J2', 3)], [x + 200, Y('J2', 3) - 200]).gnd(x + 200, Y('J2', 3) - 200).net('GND', 'J2.3');
  const x3 = 3000; k.part('J3', conn('DEBUG7', ['3V3', 'GND', 'SWDIO', 'SWCLK', 'NRST', 'TX', 'RX'], HDR7, 'SWD + UART 2.54 mm header'), 'HDR 1x7 2.54mm', x3, y2, { Edge: 'any', Role: 'load' });
  const [xj] = k.at('J3.1'), yj = n => k.at('J3.' + n)[1]; k.w('J3.1', [xj + 200, yj(1)], [xj + 200, yj(1) + 200]).pwr('3V3', xj + 200, yj(1) + 200).w('J3.2', [xj + 300, yj(2)]).gnd(xj + 300, yj(2), 0).net('3V3', 'J3.1').net('GND', 'J3.2');
  ['SWDIO', 'SWCLK', 'NRST'].forEach((n, i) => k.w(`J3.${3 + i}`, [xj + 900, yj(3 + i)]).lab(n, xj + 500, yj(3 + i)).net(n, `J3.${3 + i}`));
  [['TX', 'UART_TX'], ['RX', 'UART_RX']].forEach(([s, n], i) => { const y = yj(6 + i), yy = y - 300 * i - 100, jn = k.n('J_' + s); k.w(`J3.${6 + i}`, [xj + 300 - 100 * i, y], [xj + 300 - 100 * i, yy], [xj + 1300, yy]).lab(jn, xj + 400, yy).r('R' + (2 + i), 100, xj + 1500, yy, { rot: 90, lab: i ? 'b' : 't' }).w([xj + 1300, yy], `R${2 + i}.1`).w(`R${2 + i}.2`, [xj + 2200, yy]).port(n, xj + 2200, yy, 0).net(jn, `J3.${6 + i} R${2 + i}.1`).net(n, `R${2 + i}.2`); });
  const xc = 7400, yc = y2 + 200, ch = 'CHASSIS'; k.part('H1', icSym('CHASSIS_HOLE', { 1: ['CH', 'pas'] }, { prefix: 'H', right: [1], plen: 200, minW: 300, kind: 'other', fps: [HOLE.id], desc: 'M3 plated mounting hole, chassis', src: HOLE.src }), 'M3 CHASSIS', xc, yc, { BOM: 'no' });
  const [xh, yh] = k.at('H1.1'); k.w('H1.1', [xh + 1700, yh]).lab(ch, xh + 100, yh).cap('C3', 1e-9, 100, xh + 900, yh - 400, { size: '0805', lab: 'r' }).w('C3.1', [xh + 900, yh]).r('R4', 1e6, xh + 1700, yh - 400, { size: '0805' }).w('R4.1', [xh + 1700, yh]).gnd(xh + 900, yh - 600).gnd(xh + 1700, yh - 600).net(ch, 'H1.1 C3.1 R4.1').net('GND', 'C3.2 R4.2');
  k.basis('FOOT: external INA amplifier on the shank, RC 1k + 10nF = 16 kHz.').basis('CHASSIS: one plated M3 hole to the aluminium plate, 1nF // 1M to GND. The other holes are not plated.');
  for (const j of ['J1', 'J2', 'J3']) k.edge(j, '모서리'); k.near('D1', 'J1.3', 25, 'ESD');
} };

/** 버스 전압과 브리지 온도, 상태 LED */
export const fan = { id: 'fan', tag: 'FAN', title: 'COOLING FAN 5V', params: {}, fps, draw(k) { k.def_('GND', 'gnd', 0).def_('5V', 'power', 5);
  k.part('J1', conn('FAN2', ['5V', 'GND'], PH2, 'JST PH 2-pin: 40x40x10 mm 5V fan'), 'B2B-PH-K', 0, 0, { MPN: 'B2B-PH-K-S(LF)(SN)', Manufacturer: 'JST', Edge: 'any' });
  const [x, y] = k.at('J1.1'), y2 = k.at('J1.2')[1], t = y + 400; k.w('J1.1', [x + 200, y], [x + 200, t], [x + 1500, t]).pwr('5V', x + 1500, t).cap('C1', 10e-6, 16, x + 900, t - 400, { size: '0805', lab: 'r' }).w('C1.1', [x + 900, t]).gnd(x + 900, t - 600).w('J1.2', [x + 300, y2]).gnd(x + 300, y2 - 200).w([x + 300, y2], [x + 300, y2 - 200]).net('5V', 'J1.1 C1.1').net('GND', 'J1.2 C1.2');
  k.basis('Always on with 5V: cooling does not depend on firmware. 0.2 A max, buck is sized for 0.6 A.'); k.edge('J1', '모서리').near('C1', 'J1.1', 8, '팬 모터의 전류 리플');
} };

/** VBUS, 온도, LED */
export const sense = { id: 'sense', tag: 'SNS', title: 'VBUS  BRIDGE NTC  LED', params: {}, fps, draw(k) { k.def_('GND', 'gnd', 0);
  k.def_('VM', 'power', 48).def_('3V3A', 'power', 3.3).def_('3V3', 'power', 3.3);
  k.r('R1', 100e3, 0, 300, { size: '0603' }).r('R2', 5600, 0, -300).w('R1.2', 'R2.1').pwr('VM', 0, 500).gnd(0, -500).w([0, 0], [1500, 0]).port('VBUS', 1500, 0, 0, 'out').cap('C1', 10e-9, 50, 900, -300, { lab: 'r' }).w('C1.1', [900, 0]).gnd(900, -500).net('VM', 'R1.1').net('VBUS', 'R1.2 R2.1 C1.1').net('GND', 'R2.2 C1.2');
  ['M1', 'M2'].forEach((m, i) => { const X = 3200 + 2700 * i; k.r('RP' + (i + 1), 10e3, X, 300).part('TH' + (i + 1), 'RES_0603', 'NTC 10k B3435', X, -300, { Type: 'NTC', MPN: 'NCU18XH103F6SRB', Manufacturer: 'Murata' }).w(`RP${i + 1}.2`, `TH${i + 1}.1`).pwr('3V3A', X, 500).gnd(X, -500).w([X, 0], [X + 1500, 0]).port(`${m}_TEMP`, X + 1500, 0, 0, 'out').cap('C' + (i + 2), 100e-9, 16, X + 900, -300, { lab: 'r' }).w(`C${i + 2}.1`, [X + 900, 0]).gnd(X + 900, -500).net('3V3A', `RP${i + 1}.1`).net(`${m}_TEMP`, `RP${i + 1}.2 TH${i + 1}.1 C${i + 2}.1`).net('GND', `TH${i + 1}.2 C${i + 2}.2`); });
  [['LED_RUN', 'GREEN'], ['LED_ERR', 'RED'], ['GND', 'YELLOW']].forEach(([n, c], i) => { const X = 600 + 1900 * i, y = -1700, a = k.n('L' + (i + 1)); k.r('RL' + (i + 1), i === 2 ? 1e3 : 680, X, y).part('D' + (i + 1), 'LED_0603', c, X, y - 600, { rot: 180, Color: c, Spec: '0603', MPN: { GREEN: 'TLMG1100-GS08', RED: 'TLMS1100-GS08', YELLOW: 'TLMY1100-GS08' }[c], Manufacturer: 'Vishay' }).w(`RL${i + 1}.1`, [X, y + 200]).pwr('3V3', X, y + 200).w(`RL${i + 1}.2`, `D${i + 1}.A`).w([X, y - 300], [X - 500, y - 300]).lab(a, X - 500, y - 300).net('3V3', `RL${i + 1}.1`).net(a, `RL${i + 1}.2 D${i + 1}.A`); if (i < 2) k.w(`D${i + 1}.K`, [X, y - 1000], [X + 300, y - 1000]).port(n, X + 300, y - 1000, 0, 'in'); else k.gnd(X, y - 800); k.net(n, `D${i + 1}.K`); });
  k.basis('VBUS: 5.6k / 105.6k -> 60 V reads 3.18 V.').basis('Bridge NTC next to the FETs: firmware limits current from 90 C and stops at 110 C.');
} };

/** 전류 신호 RC 필터: ADC 핀 바로 앞. 스위칭 노이즈가 샘플에 들어오는 것을 줄인다 */
export const isense = { id: 'isense', tag: 'ISF', title: 'CURRENT SENSE FILTER (AT THE ADC PINS)', params: {}, fps, draw(k) {
  k.def_('GND', 'gnd', 0); let i = 0;
  for (const m of ['M1', 'M2']) for (const h of ['A', 'B', 'C']) { const X = 3300 * (i % 2), y = -900 * Math.floor(i / 2), n = `${m}_IS${h}`; i++;
    k.r('R' + i, 330, X, y, { rot: 90, lab: 't' }).w([X - 700, y], `R${i}.1`).port(n, X - 700, y, 180, 'in').w(`R${i}.2`, [X + 900, y]).port(n + 'F', X + 900, y, 0, 'out').cap('C' + i, 220e-12, 50, X + 500, y - 300, { lab: 'r' }).w(`C${i}.1`, [X + 500, y]).gnd(X + 500, y - 500).net(n, `R${i}.1`).net(n + 'F', `R${i}.2 C${i}.1`).net('GND', `C${i}.2`); }
  k.basis('330R + 220pF: 2.2 MHz corner, settles to 0.1 % in 0.5 us. Sample at the PWM centre (all low-side FETs on).');
} };

/** TI BOOSTXL-DRV8323RS 에서 가져온 것: 상마다 위쪽 드레인과 아래쪽 소스 사이 10 nF(션트를 지나지 않는 가장 짧은 스위칭 고리), 감지 입력 1 nF, VDRAIN 켈빈 */
export const loopcaps = { id: 'loopcaps', tag: 'LC', title: 'SWITCHING LOOP + KELVIN SENSE PARTS', params: {}, fps, draw(k, p) { k.def_('VM', 'power', 48); const q = p.pre;
  ['A', 'B', 'C'].forEach((h, i) => { const X = 1500 * i, s = `${q}_S${h}`, sp = `${q}_SP${h}`, sn = `${q}_SN${h}`;
    k.cap('CX' + h, 10e-9, 100, X, 0, { lab: 'r' }).pwr('VM', X, 200).w(`CX${h}.1`, [X, 200]).w(`CX${h}.2`, [X, -400], [X + 400, -400]).lab(s, X, -400).net('VM', `CX${h}.1`).net(s, `CX${h}.2`);
    k.cap('CF' + h, 1e-9, 50, X, -1400, { size: '0402', lab: 'r' }).w(`CF${h}.1`, [X, -1000], [X + 400, -1000]).lab(sp, X, -1000).w(`CF${h}.2`, [X, -1800], [X + 400, -1800]).lab(sn, X, -1800).net(sp, `CF${h}.1`).net(sn, `CF${h}.2`); });
  k.part('NT', N, 'NET-TIE closed', 4900, 0, { rot: 90 }); const L = k.at('NT.1'), R = k.at('NT.2'), [a, b] = L[0] < R[0] ? ['NT.1', 'NT.2'] : ['NT.2', 'NT.1'], xa = Math.min(L[0], R[0]), xb = Math.max(L[0], R[0]); k.w(a, [xa - 200, L[1]]).pwr('VM', xa - 200, L[1]).w(b, [xb + 700, L[1]]).lab(q + '_VDRAIN', xb + 100, L[1]).net('VM', a).net(q + '_VDRAIN', b);
  k.basis('CX: closes the commutation loop at the FETs without passing the shunt. CF: 1 nF at the DRV8323 sense pins.').basis('NT: VDRAIN is sensed at the phase A high-side drain, so VDS monitoring does not see the VM plane drop.');
} };
