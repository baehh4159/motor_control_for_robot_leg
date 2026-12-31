// 손으로 정한 구리: 큰 전류 면, 게이트와 션트 감지선, 방열/접지 비아. 모두 잠근다
import { W, H, YF, PITCH, HALF, DRV, PLACE, MCU, phases } from './place.mjs';
export const RECT = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function power(e, I) {
  let unit = null; const ops = [], pre = m => m === 'M1' ? 'DRV' : 'DRV2';
  const T = (net, l, w, ...p) => ops.push({ op: 'pcb.track', l, net, p: p.flat(), w, lock: true, ...(unit ? { u: unit } : {}) }), V = (net, x, y, d = 0.6, h = 0.3) => ops.push({ op: 'pcb.via', net, x: +x.toFixed(3), y: +y.toFixed(3), d, h, lock: true });
  const G = (net, x, y) => opt.push([net, +x.toFixed(3), +y.toFixed(3)]), opt = [], Z = (net, l, poly, prio, o = {}) => { ops.push({ op: 'pcb.zone', l, net, poly, prio, conn: 'solid', clr: 0.25, minw: 0.25, ...o }); };
  // ---- 층마다 바탕 면
  const TH = { conn: 'thermal', gap: 0.25, spoke: 0.4, clr: 0.2 }, b0 = 53.85, b1 = YF - 7.95, xl = 0.4, xr = W - 0.4;
  Z('GND', 'B.Cu', RECT(xl, 0.4, xr, H - 0.4), 0, TH);
  Z('GND', 'F.Cu', [[xl, 0.4], [xr, 0.4], [xr, b0], [55, b0], [55, b1], [xr, b1], [xr, H - 0.4], [xl, H - 0.4], [xl, b1], [45, b1], [45, b0], [xl, b0]], 0, TH);
  Z('GND', 'In2.Cu', RECT(0.4, 0.4, W - 0.4, H - 0.4), 0);
  const [mx, my] = PLACE?.MCU || MCU, cT = Math.max(42.3, my + 9.6), cR = Math.min(DRV.M1[0] - 5, mx + 11.5), [lx, ly0] = PLACE?.LDO || [71.5, 25]; // 가운데 로직 구역은 MCU 를 따라 올라간다
  Z('VM', 'In2.Cu', [[2, 42.3], [2, 64.6], [98, 64.6], [98, 41.4], [DRV.M1[0] + 8, 41.4], [DRV.M1[0] + 8, 38.2], [DRV.M1[0] + 3.6, 38.2], [DRV.M1[0] + 3.6, 42.3], [cR, 42.3], [cR, cT], [40.5, cT], [40.5, 33.2], [25.9, 33.2], [25.9, 27.2], [34, 27.2], [34, 25.5], [43.6, 25.5], [43.6, 19.4], [36, 19.4], [36, 3], [25.4, 3], [25.4, 8], [20.5, 8], [20.5, 22], [15.6, 22], [15.6, 29.5], [2, 29.5]], 3);
  if (!PLACE) Z('5V', 'In2.Cu', [[26.4, 27.8], [34.6, 27.8], [34.6, 26.1], [42.0, 26.1], [42.6, 25.2], [45.2, 25.2], [45.2, 26.1], [66.4, 26.1], [66.4, 23.2], [69.2, 23.2], [69.2, 27.5], [36, 27.5], [36, 32.7], [26.4, 32.7]], 4);
  else Z('5V', 'In2.Cu', [[26.4, 27.8], [34.6, 27.8], [34.6, 26.1], [lx + 1, 26.1], [lx + 1, Math.max(30, ly0 + 3)], [36, Math.max(30, ly0 + 3)], [36, 32.7], [26.4, 32.7]], 4);
  Z('3V3', 'In2.Cu', [[40.7, cT - 0.3], [cR - 0.3, cT - 0.3], [cR - 0.3, 41.8], [97, 41.8], [97, 5], [37, 5], [37, 24.5], [40.7, 24.5]], 2);
  Z('3V3', 'In2.Cu', RECT(41, 65.2, 59, 88.4), 2);
  for (const m of ['M1', 'M2']) {
    const L = m === 'M2', cx = HALF[m], ph = phases(m), n = s => `${pre(m)}_${s}`, [dx, dy] = DRV[m], pads = L ? { C: 13, B: 16.5, A: 20 } : { C: 80, B: 83.5, A: 87 };
    for (const { h, x, hs, ls } of ph) {
      const net = `${m}_${h}`, s = h === 'B' ? -1 : 1, lo = Math.min(hs, ls) - 2.75, hi = Math.max(hs, ls) + 2.75, mid = (hs + ls) / 2;
      // 상 구리: 위쪽 FET 소스 + 아래쪽 FET 드레인 -> 모터 커넥터
      const yh = YF + 1.6, yl = YF - 1.35, base = s > 0 ? [[lo, yl], [mid - 0.1, yl], [mid - 0.1, yh], [hi, yh]] : [[lo, yh], [mid + 0.1, yh], [mid + 0.1, yl], [hi, yl]];
      const top = { M2: { C: [[hi, 71.2], [14.5, 71.2], [14.5, 78], [5.6, 78], [5.6, 72], [lo, 71]], B: [[hi, 73.95], [19.25, 73.95], [18.25, 74.95], [18.25, 78], [14.75, 78], [14.75, 71.45], [lo, 71.45]], A: [[hi, 81], [18.5, 81], [18.5, 75.2], [19.5, 74.2], [lo, 74.2]] },
        M1: { C: [[hi, 74.2], [80.5, 74.2], [81.5, 75.2], [81.5, 81], [lo, 81]], B: [[hi, 71.45], [85.25, 71.45], [85.25, 78], [81.75, 78], [81.75, 74.95], [80.75, 73.95], [lo, 73.95]], A: [[hi, 71], [94.4, 72], [94.4, 78], [85.5, 78], [85.5, 71.2], [lo, 71.2]] } }[m][h];
      Z(net, 'F.Cu', [...base, ...top], 5);
      if (h === 'B') { Z(net, 'B.Cu', L ? [[31, 69.9], [31, 74.6], [18.25, 74.6], [18.25, 78], [14.75, 78], [14.75, 69.9]] : [[69, 69.9], [69, 74.6], [81.75, 74.6], [81.75, 78], [85.25, 78], [85.25, 69.9]], 5); for (let k = 0; k < 5; k++) for (const y of [71.9, 73.4]) V(net, (L ? 27.7 : 69.9) + 0.8 * k, y); }
      Z('VM', 'F.Cu', RECT(hs - 2.75, YF - 6.35, hs + 2.75, YF + 1.2), 5);
      Z(n('S' + h), 'F.Cu', RECT(ls - 2.4, YF - 5.5, ls + 2.3, YF - 1.75), 5);
      for (const y of [YF - 3.95, YF - 4.68]) for (let k = 0; k < 6; k++) V('VM', hs - 1.25 + 0.72 * k, y);
      for (let k = 0; k < 5; k++) G('GND', ls - 1.7 + 0.85 * k, YF - 11.85); for (let j = 0; j < 3; j++) for (let k = 0; k < 7; k++) G('GND', hs - 2.4 + 0.8 * k, YF - 9.75 - 0.8 * j);
      // 게이트와 감지선: 뒷면으로 내려온다
      const gn = h => h, B = 'B.Cu', F = 'F.Cu', gy = YF + 2.77, ly = YF - 2.77, bus = { C: { SN: 50.35, SP: 50.85, GL: 51.35, SH: 51.85, GH: 52.35 }, B: L ? { SN: 50.35, SP: 50.85, GL: 51.35, GH: 52.85, SH: 53.35 } : { SN: 50.35, SP: 50.85, GL: 51.35, SH: 51.85, GH: 52.35 }, A: { SN: 53.35, SP: 52.85, GL: 52.35, SH: 51.85, GH: 51.35 } }[h];
      let jog = 0; const lane = {}; const gh = n('GH' + h), gl = n('GL' + h), sp = n('SP' + h), sn = n('SN' + h), vs = 0.56, vh = 0.3;
      if (s > 0) {
        const g = (hs + ls) / 2; lane.GH = g + 1.0; lane.SH = g + 0.3; lane.GL = g - 0.38; lane.SP = ls + 0.3; lane.SN = ls - 1.35;
        T(gh, F, 0.3, hs - 1.905, gy, g, gy); V(gh, g, gy, vs, vh); T(gh, B, 0.4, g, gy, lane.GH, gy - 1.0, lane.GH, bus.GH);
        V(net, g - 0.75, YF + 4.35, vs, vh); T(net, B, 0.4, g - 0.75, YF + 4.35, g - 0.75, gy - 0.3, lane.SH, gy - 1.35, lane.SH, bus.SH);
        T(gl, F, 0.3, ls + 1.905, ly, lane.GL, ly); V(gl, lane.GL, ly, vs, vh); T(gl, B, 0.4, lane.GL, ly, lane.GL, bus.GL);
      } else {
        lane.GH = hs - 3.05; lane.SH = hs - 2.35; lane.GL = ls - 1.1; lane.SP = ls - 0.3; lane.SN = ls + 1.35;
        T(gh, F, 0.3, hs - 1.905, gy, lane.GH - 0.1, gy); V(gh, lane.GH - 0.1, gy, vs, vh); T(gh, B, 0.4, lane.GH - 0.1, gy, lane.GH, gy - 0.1, lane.GH, bus.GH);
        V(net, lane.SH, YF + 4.5, vs, vh); T(net, B, 0.4, lane.SH, YF + 4.5, lane.SH, bus.SH);
        T(gl, F, 0.3, ls + 1.905, ly, ls + 2.8, ly); V(gl, ls + 2.8, ly, vs, vh); jog = Math.max(0, dx + 1.36 - lane.GL); T(gl, B, 0.4, ls + 2.8, ly, ls - 0.35, ly, lane.GL, ly - 0.75, lane.GL, 52 + jog, lane.GL + jog, 52, lane.GL + jog, bus.GL);
      }
      const J = (n, w, x, y0, y1) => jog ? T(n, B, w, x, y0, x, 52 + jog, x + jog, 52, x + jog, y1) : T(n, B, w, x, y0, x, y1);
      const nx = ls - s * 0.55; T(sp, F, 0.25, nx, YF - 7.0, lane.SP, YF - 7.0); V(sp, lane.SP, YF - 7.0, vs, vh); J(sp, 0.25, lane.SP, YF - 7.0, bus.SP);
      T(sn, F, 0.25, nx, YF - 8.5, lane.SN, YF - 8.5); V(sn, lane.SN, YF - 8.5, vs, vh); J(sn, 0.25, lane.SN, YF - 8.5, bus.SN); if (jog) for (const k of ['GL', 'SP', 'SN']) lane[k] += jog;
      const N = { GH: gh, SH: net, GL: gl, SP: sp, SN: sn }; for (const k in N) V(N[k], lane[k], bus[k] + 0.1, vs, vh);
      // DRV8323 핀까지 앞면
      const px = { C: { SN: -2.25, SP: -1.75, GL: -1.25, SH: -0.75, GH: -0.25 }, B: { GH: 0.25, SH: 0.75, GL: 1.25, SP: 1.75, SN: 2.25 } }[h];
      if (px) for (const k in N) T(N[k], F, 0.22, dx + px[k], dy + 2.9, dx + px[k], bus[k], lane[k], bus[k]);
      else { const py = { SN: 2.25, SP: 1.75, GL: 1.25, SH: 0.75, GH: 0.25 }; for (const k in N) { const y = dy + py[k], up = L ? 0 : 0.45; T(N[k], F, 0.22, dx + 2.9, y, ...(up ? [dx + 7.2 - 0.4 * py[k], y, dx + 7.2 - 0.4 * py[k] + up, y + up] : []), lane[k], y + up, lane[k], bus[k]); } } // 옆 핀에서 곧장 가서 올라간다. M1 은 전해 콘덴서 핀 위로 지난다
    }
    // 브리지 아래쪽 GND 띠(션트와 콘덴서): 바로 붙인다
    Z('GND', 'F.Cu', RECT(L ? 0.4 : 55, 53.85, L ? 45 : W - 0.4, YF - 7.95), 3, { clr: 0.2 });
    // DRV8323 의 차지펌프와 전원
    const F = 'F.Cu'; T(n('CPH'), F, 0.22, dx + 2.9, dy - 1.75, dx + 3.3, dy - 1.75, dx + 4.15, dy - 2.6, dx + 5.1, dy - 2.6); T(n('CPL'), F, 0.22, dx + 2.9, dy - 2.25, dx + 3.3, dy - 2.65, dx + 3.3, dy - 3.6, dx + 3.875, dy - 4.175, dx + 5.1, dy - 4.175);
    T(n('VCP'), F, 0.22, dx + 2.9, dy - 1.25, dx + 3.45, dy - 1.25, dx + 3.8, dy - 1.625, dx + 8.3, dy - 1.625);
    T('VM', F, 0.22, dx + 2.9, dy - 0.25, dx + 3.6, dy - 0.25, dx + 4.1, dy - 0.75, dx + 5.2, dy - 0.75); T('VM', F, 0.22, dx + 2.9, dy - 0.75, dx + 5.2, dy - 0.75); V('VM', dx + 4.3, dy - 0.66, vsm, vhm);
    V('VM', dx + 9.3 - 1.0, dy - 4.25, vsm, vhm); T('VM', F, 0.5, dx + 8.3, dy - 3.175, dx + 8.3, dy - 4.25);
    T(n('DVDD'), F, 0.25, dx - 1.25, dy - 2.9, dx - 1.25, dy - 3.32, dx - 1.7, dy - 3.77, dx - 1.7, dy - 4.8); T('3V3A', F, 0.22, dx - 2.9, dy + 0.75, dx - 4.6, dy + 0.75, dx - 4.9, dy + 1.0);
    { const y0 = dy - 2.9, y1 = dy - 3.25, bus = dy - 4.68, il = `${m}_INL`, hb = `${m}_INHB`, hc = `${m}_INHC`; // INL 셋을 묶고 INH 는 비아로 빼낸다
      T(il, F, 0.2, dx - 0.25, y0, dx - 0.25, y1 - 0.4, dx - 0.45, y1 - 0.6, dx - 0.45, bus, dx + 1.95, bus, dx + 1.95, y1 - 0.2, dx + 1.75, y1, dx + 1.75, y0); T(il, F, 0.2, dx + 0.75, y0, dx + 0.75, bus);
      for (const [q, x, v] of [[hb, 0.25, 0.15], [hc, 1.25, 1.35]]) { T(q, F, 0.2, dx + x, y0, dx + x, y1, dx + v, y1 - 0.2, dx + v, dy - 4.1); V(q, dx + v, dy - 4.1, 0.56, 0.3); }
      T(`${m}_INHA`, F, 0.2, dx - 0.75, y0, dx - 0.75, y1 - 0.2, dx - 0.95, y1 - 0.4, dx - 0.95, bus); }
    // 전류 출력 셋과 기준 전압 비아
    [['A', 1.25, [[-3.35, 1.25], [-3.9, 1.36]]], ['B', 1.75, [[-3.3, 1.75], [-3.95, 2.4], [-4.5, 2.5]]], ['C', 2.25, [[-3.2, 2.25], [-3.6, 2.65], [-3.6, 2.95]]]].forEach(([h, y, p]) => { T(`${m}_IS${h}`, F, 0.2, dx - 2.9, dy + y, ...p.flatMap(([a, b]) => [dx + a, dy + b])); V(`${m}_IS${h}`, dx + p.at(-1)[0], dy + p.at(-1)[1], 0.56, 0.3); });
    T('3V3A', F, 0.3, dx - 5.1, dy + 1.0, dx - 5.1, dy + 1.85); V('3V3A', dx - 5.1, dy + 1.85, 0.56, 0.3);
    if (!PLACE) [[`${m}_EN`, -2.25, -4.25], [`${m}_CS`, -1.75, -4.75], ['DRV_SCK', -1.25, -5.25], ['DRV_MOSI', -0.75, -5.75], ['DRV_MISO', -0.25, -6.25], [`${m}_NFAULT`, 0.25, -6.75]].forEach(([q, y, x]) => T(q, F, 0.2, dx - 2.9, dy + y, dx + x + 0.3, dy + y, dx + x, dy + y - 0.3, dx + x, dy - 5.6));
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) V('GND', dx + 1.35 * a, dy + 1.35 * b, 0.56, 0.3);
  }
  // ---- 입력, 이상 다이오드
  Z('VIN_RAW', 'F.Cu', [[6.5, 16.3], [16.2, 16.3], [16.2, 11], [21.2, 11], [21.2, 16.4], [25.9, 16.4], [25.9, 20.0], [24.0, 20.0], [24.0, 18.9], [22.4, 18.9], [22.4, 20.65], [6.5, 20.65]], 5);
  Z('VM', 'F.Cu', [[16.7, 21.4], [22.5, 21.4], [22.5, 25.2], [25.0, 25.2], [25.0, 27.6], [23, 29.6], [16.7, 29.6]], 5);
  for (const y of [26.4, 27.2, 28.0, 28.8]) for (let k = 0; k < 7; k++) V('VM', 17.4 + 0.8 * k, y);
  T('ID_GATE', 'F.Cu', 0.3, 21.505, 19.83, 23.1, 19.83, 23.1, 24.5, 28.9, 24.5, 28.9, 20.6, 27.34, 20.6); T('ID_VCAP', 'F.Cu', 0.3, 25.72, 23.6, 25.06, 22.9, 25.06, 21.55);
  T('VIN_RAW', 'F.Cu', 0.3, 25.06, 19.65, 25.7, 19.65, 26.2, 20.15, 26.2, 21.1, 26.65, 21.55, 27.34, 21.55, 27.34, 22.9, 26.68, 23.56);
  // ---- 제동
  Z('BR_SW', 'F.Cu', [[30.4, 11.6], [31.6, 11.6], [31.6, 3.4], [35.6, 3.4], [35.6, 11.6], [43.4, 11.6], [43.4, 17.6], [36.4, 17.6], [36.4, 20.4], [30.4, 20.4]], 5);
  Z('VM', 'F.Cu', RECT(38.4, 19.3, 42.9, 25.2), 5); for (let k = 0; k < 5; k++) for (const y of [23.6, 24.5]) V('VM', 39 + 0.8 * k, y);
  Z('VM', 'F.Cu', RECT(26.6, 3.4, 30.2, 7.4), 5);
  // ---- 벅
  Z('BUCK_SW', 'F.Cu', [[7.9, 33.1], [11.6, 33.1], [11.6, 34.4], [13.05, 34.4], [13.05, 35.8], [10.4, 36.4], [10.4, 38], [7.9, 38]], 5);
  Z('VM', 'F.Cu', [[12.4, 36.45], [13.9, 36.45], [13.9, 41.9], [12.4, 41.9]], 5); for (const [x, y] of [[12.7, 41.4], [13.5, 41.4]]) V('VM', x, y);
  T('VM', 'F.Cu', 0.4, 13.6, 35.14, 13.6, 36.9); T('VM', 'F.Cu', 0.3, 14.55, 35.14, 14.55, 35.75, 13.6, 35.75);
  T('BUCK_CB', 'F.Cu', 0.3, 12.65, 32.86, 12.2, 32.4, 11.15, 32.42);
  Z('5V', 'F.Cu', [[3.6, 28.8], [6.1, 28.8], [6.1, 38.4], [3.6, 38.4]], 5);
  // 다른 넷의 선, 비아, 패드와 겹치지 않는 자리에만 놓는 비아
  const near = (x, y, r, net) => ops.some(o => { if (o.op === 'pcb.via') return Math.hypot(o.x - x, o.y - y) < Math.max(o.net === net ? 0 : r + o.d / 2 + 0.2, 0.56); if (o.op !== 'pcb.track' || o.net === net) return false;
    for (let i = 0; i + 3 < o.p.length; i += 2) { const [a, b, c, d] = o.p.slice(i, i + 4), L2 = (c - a) ** 2 + (d - b) ** 2, u = L2 ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / L2)) : 0; if (Math.hypot(a + u * (c - a) - x, b + u * (d - b) - y) < r + o.w / 2 + 0.2) return true; } return false; });
  for (const [net, x, y] of opt) if (!near(x, y, 0.3, net)) V(net, x, y);
  T('5V', 'F.Cu', 0.8, 5.2, 31.75, 9.2, 31.75, 10.3, 30.65, 26.8, 30.65); for (const x of [26.9, 27.65]) for (const y of [29.1, 29.9]) V('5V', x, y); T('5V', 'F.Cu', 0.8, 26.8, 30.65, 26.9, 29.9, 27.65, 29.9); T('5V', 'F.Cu', 0.8, 26.9, 29.9, 26.9, 29.1, 27.65, 29.1);
  T('5V', 'F.Cu', 0.3, 19.2, 30.65, 19.2, 33.3, 17.91, 33.3);
  if (PLACE) { V('5V', 27.2, 32.45, 0.56, 0.3); V('5V', 27.2, 35.05, 0.56, 0.3); T('5V', 'B.Cu', 0.3, 27.2, 32.45, 27.2, 35.05); T('5V', 'F.Cu', 0.3, 27.2, 35.05, 27.2, 36.12); T('5V', 'F.Cu', 0.2, 27.2, 36.12, 28.05, 36.12, 28.05, 37.2, 28.23, 37.38, 30.2, 37.38, 30.83, 36.75, 31.338, 36.75); T('MO_SNB', 'B.Cu', 0.4, 77.063, 71.4, 79.025, 71.4); T('MO2_SNB', 'B.Cu', 0.4, 22.938, 71.4, 20.975, 71.4); } unit = 'LDO'; T('5V', 'F.Cu', 0.3, 67.8, 24.65, 66.6, 24.1, 66.6, 22.12, 67.8, 22.12); unit = null;
  // 전류 필터와 크리스털
  unit = 'MCU'; const D = 'F.Cu', w = 0.2; const pin = n => n <= 16 ? [46.25 + 0.5 * (n - 1), 27.325] : [55.675, 29.25 + 0.5 * (n - 17)];
  for (const [net, n, cx, px] of [['M1_ISAF', 12, 51.0, 51.75], ['M1_ISBF', 13, 52.5, 53.25], ['M2_ISAF', 14, 54.0, 54.75]]) { const [x] = pin(n), g = Math.abs(cx - x) < 0.3 ? 0 : cx - x, k = Math.min(0.9, Math.abs(g)); T(net, D, w, x, 27.325, x, 26.4, x + Math.sign(g) * k, 26.4 - k, g ? cx : x, 26.4 - k, g ? cx : x, 25.48); T(net, D, w, cx, 25.48, cx + 0.45, 25.48, px, 25.18, px, 22.91); }
  for (const [net, n, cy, py] of [['M2_ISBF', 22, 30.7, 29.95], ['M2_ISCF', 24, 32.2, 31.45], ['M1_ISCF', 25, 33.7, 32.95]]) { const [, y] = pin(n), g = cy - y, k = Math.min(0.72, Math.abs(g)); T(net, D, w, 55.675, y, 56.6, y, 56.6 + k, y + Math.sign(g) * k, 57.32, y + Math.sign(g) * k, 57.32, cy); T(net, D, w, 57.32, cy, 57.32, cy - 0.45, 57.62, py, 59.69, py); }
  T('HSE_IN', D, w, 48.25, 27.325, 48.25, 26.5, 45.0, 23.25, 45.0, 21.2, 45.25, 20.95, 46.2, 20.95); T('HSE_IN', D, w, 46.12, 20.95, 46.12, 19.3); T('HSE_OUT', D, w, 48.75, 27.325, 48.75, 23.0, 48.4, 22.65); T('HSE_OUT', D, w, 48.4, 22.65, 50.3, 22.65); T('NRST', D, w, 49.25, 27.325, 49.25, 26.13, 49.9, 25.48);
  unit = null;
  // 넷타이와 스너버
  for (const m of ['M1', 'M2']) { const P = pre(m), O = m === 'M1' ? 'MO' : 'MO2', L = m === 'M2'; for (const { h, ls } of phases(m)) { const s = h === 'B' ? -1 : 1, nx = ls - s * 0.55; T(`${P}_S${h}`, 'F.Cu', 0.6, nx, YF - 4.8, nx, YF - 6.0); }
    for (const [h, x, y] of L ? [['C', 6.8, 73.6], ['A', 33.5, 77.7]] : [['C', 66.5, 77.7], ['A', 93.2, 73.6]]) T(`${O}_SN${h}`, 'F.Cu', 0.6, x, y + 1.46, x, y + 3.4); }
  return { ops };
}
const vsm = 0.6, vhm = 0.3;
