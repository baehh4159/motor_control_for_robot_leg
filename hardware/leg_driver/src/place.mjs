import fs from 'node:fs';
// 부품 배치. 좌표는 mm, 왼쪽 아래 원점. 위쪽 모서리 = 다리 쪽, 왼쪽 = 로봇에서 아래(무릎), 오른쪽 = 위(고관절)
export const W = 100, H = 90, YF = 65.4, PITCH = 13, DX = 3.05, HALF = { M2: 25.5, M1: 74.5 }, MCU = [50, 33];
/** 배치 최적화 결과(src/placeopt.mjs). REF=1 이면 손으로 놓은 v1.0 자리, 곧 최적화의 기준 판을 만든다 */
export const PLACE = !process.env.REF && fs.existsSync('design/place.json') ? JSON.parse(fs.readFileSync('design/place.json')) : null;
/** 게이트 드라이버 중심. v1.0 은 하프 브리지 가운데였고, v1.1 은 MCU 쪽으로 당기고 전해 콘덴서를 바깥으로 보냈다 */
export const DRV = { M1: [PLACE?.U7?.[0] ?? 66, 46.6], M2: [PLACE?.U8?.[0] ?? 29.4, 46.6] }, BULK = { y: { M1: 45.8, M2: 48 }, M1: [PLACE?.C43?.[0] ?? 90, PLACE?.C44?.[0] ?? 79.4], M2: [PLACE?.C63?.[0] ?? 4.9, PLACE?.C64?.[0] ?? 15.6] };
/** 상마다 [상, 중심 x, 위쪽 FET x, 아래쪽 FET x]. DRV8323 핀 순서에 맞춰 왼쪽부터 C, B, A */
export const phases = m => ['C', 'B', 'A'].map((h, i) => { const x = HALF[m] + PITCH * (i - 1), s = h === 'B' ? -1 : 1; return { h, x, hs: x + s * DX, ls: x - s * DX }; });
export function placement(I) {
  const out = []; const P = (ref, x, y, rot = 0, side = 'T', o = {}) => out.push({ op: 'pcb.place', ref, x: +x.toFixed(3), y: +y.toFixed(3), rot, side, lock: true, ...o });
  for (const m of ['M1', 'M2']) {
    const r = I[m].refs, o = I[m + 'OUT'].refs, e = I[m + 'ENC'].refs, cx = HALF[m], left = m === 'M2';
    for (const { h, hs, ls } of phases(m)) {
      P(r['QH' + h], hs, YF, 270); P(r['QL' + h], ls, YF, 90); P(r['RS' + h], ls, YF - 7.75, 270);
      P(r['CV' + h + '2'], hs - 0.95, YF - 7.2, 270); P(r['CV' + h + '1'], hs + 1.75, YF - 6.4, 270);
      const s = h === 'B' ? -1 : 1; P(r['NP' + h], ls - s * 0.55, YF - 6.5, 270); P(r['NN' + h], ls - s * 0.55, YF - 9.0, 90);
    }
    const [dx, dy] = DRV[m]; P(r.U, dx, dy, 180);
    P(r.CP, dx + 5.1, dy - 3.4, 270); P(r.CU1, dx + 6.0, dy - 0.75, 0); P(r.CC, dx + 8.3, dy - 2.4, 90); P(r.CU2, dx + 6.7, dy - 6.9, 0);
    P(r.CD, dx - 2.6, dy - 4.9, 180); P(r.CR, dx - 5.6, dy + 1.0, 180); P(r.RFL, left ? 42.2 : 63.4, 40.2, left ? 180 : 0); P(r.RSO, left ? 42.2 : 63.4, 39.0, left ? 180 : 0);
    P(r.CE1, BULK[m][0], BULK.y[m], 0); P(r.CE2, BULK[m][1], BULK.y[m], 0);
    const jx = left ? 13 : 80; P(o.J, jx, 76.5, 0); const ex = left ? 27.6 : 58.4; P(e.J, ex, 87.4, 0);
    // 스너버: 상 구리 위쪽에서 GND 로
    const sn = left ? { C: [6.8, 73.6], B: [24.4, 71.4], A: [33.5, 77.7] } : { C: [66.5, 77.7], B: [75.6, 71.4], A: [93.2, 73.6] };
    for (const h of 'AC') { const [x, y] = sn[h]; P(o['RS' + h], x, y, 90); P(o['CS' + h], x, y + 4.2, 90); }
    P(o.RSB, sn.B[0], sn.B[1], left ? 0 : 180, 'B'); P(o.CSB, sn.B[0] + (left ? -4.2 : 4.2), sn.B[1], left ? 0 : 180, 'B');
    // 엔코더: ESD, 직렬 저항, 비드는 가운데 통로 위쪽
    const g = left ? 1 : -1, c = left ? 46.8 : 53.2; P(e.D, c, 79.8, left ? 0 : 180); ['R3', 'R4', 'R5', 'R6'].forEach((q, i) => P(e[q], c, 76.6 - 1.05 * i, left ? 0 : 180));
    P(e.C1, c - 0.3 * g, 83.0, 90); P(e.FB, c + 1.6 * g, 84.4, 90); P(e.C2, c, 87.2, 0);
    P(e.RP, c, 71.9, 0); P(e.R8, c, 70.8, 0); P(e.C3, c, 69.7, 0);
  }
  // 전원 입력 (왼쪽 아래)
  const N = I.IN.refs, D = I.ID.refs, B = I.BUCK.refs, L = I.LDO.refs, R = I.BR.refs, M = I.MCU.refs, F = I.ISF.refs, C = I.CAN.refs, O = I.IO.refs, S = I.SNS.refs;
  P(N.J, 13.6, 13.6, 180); P(N.D, 8.2, 22.0, 90); P(N.C1, 11.9, 21.2, 90); P(N.C2, 14.6, 21.9, 90); P(D.Q, 19.6, 22.6, 90); P(D.U, 26.2, 20.6, 0); P(D.CV, 26.2, 23.6, 180); P(D.CI, 26.2, 17.6, 0); P(D.CO1, 25.6, 26.4, 0);
  // 벅: 입력 콘덴서 - IC - 인덕터
  P(B.L, 6.6, 35.6, 180); P(B.U, 13.6, 34.0, 90); P(B.CB, 11.15, 32.9, 90); P(B.CI2, 14.2, 37.0, 0); P(B.CI1, 14.6, 39.4, 0); P(B.CO1, 6.6, 30.2, 0); P(B.RF1, 17.4, 33.3, 180); P(B.RF2, 17.4, 32.0, 0);
  // 제동
  P(R.J1, 28.4, 5.3, 0); P(R.Q1, 33.2, 18.2, 270); P(R.D2, 40.6, 17.8, 270); P(R.R5, 35.5, 26.2, 90); P(R.U2, 32.4, 27.6, 0); P(R.C3, 29.0, 27.4, 90); P(R.D1, 32.4, 31.6, 270); P(R.R4, 35.0, 30.6, 90);
  P(R.U1, 30.2, 35.8, 0); P(R.C2, 27.2, 36.6, 90); P(R.R2, 33.6, 34.6, 90); P(R.C1, 34.8, 34.6, 90); P(R.R1, 36.2, 35.0, 270); P(R.R3, 33.6, 37.4, 0); P(R.C4, 28.4, 31.0, 90);
  // MCU
  const [mx, my] = MCU, Q = (ref, x, y, rot) => P(ref, mx + x, my + y, rot); P(M.U, mx, my, 90);
  Q(M.CD1, -4.6, -7.8, 90 + 180); Q(M.CD2, 5.6, -7.8, 270); Q(M.CD3, 7.8, 4.3, 0); Q(M.CD4, -4.2, 7.8, 90); Q(M.CD5, -7.8, -4.3, 180); Q(M.CB, 8.6, 6.4, 0);
  Q(M.CA11, 7.8, 2.9, 0); Q(M.CA21, 7.8, 1.8, 0); Q(M.CA12, 10.8, 3.5, 0); Q(M.CA22, 10.8, 1.95, 0); Q(M.FB, 14.2, 2.7, 180);
  Q(M.Y, -2.7, -11.2, 0); Q(M.CX1, -3.4, -13.7, 0); Q(M.CX2, 0.3, -10.8, 270); Q(M.CR, -0.1, -8.0, 270); Q(M.RB, -8.2, -2.4, 180);
  // 전류 필터: 핀 -> 콘덴서 -> 옆으로 돌아 저항. 콘덴서 사이 1.5 mm
  Q(F.C1, 1.0, -8.0, 270); Q(F.C2, 2.5, -8.0, 270); Q(F.C4, 4.0, -8.0, 270); Q(F.R1, 1.75, -10.6, 90); Q(F.R2, 3.25, -10.6, 90); Q(F.R4, 4.75, -10.6, 90);
  Q(F.C5, 7.8, -2.3, 0); Q(F.C6, 7.8, -0.8, 0); Q(F.C3, 7.8, 0.7, 0); Q(F.R5, 10.2, -3.05, 180); Q(F.R6, 10.2, -1.55, 180); Q(F.R3, 10.2, -0.05, 180);
  // LDO, CAN, 발, SWD (오른쪽 아래)
  P(L.U, 71.5, 25.0, 180); P(L.CI1, 67.8, 25.6, 90); P(L.CI2, 67.8, 22.6, 90); P(L.CO1, 75.2, 25.2, 270); P(L.CO2, 75.2, 22.4, 270);
  P(C.U, 55.0, 14.2, 270); P(C.C1, 54.4, 19.0, 90); P(C.C2, 50.9, 11.4, 90); P(C.C3, 49.9, 15.0, 90); P(C.DE, 47.4, 8.0, 90); P(C.RT1, 53.0, 8.4, 0); P(C.JP1, 53.0, 5.9, 0); P(C.RT2, 57.6, 8.4, 0); P(C.JP2, 57.6, 5.9, 0); P(C.CT, 55.3, 3.6, 0);
  P(O.J2, 43.2, 3.4, 0); P(O.J1, 63.4, 3.4, 0); P(O.FB1, 65.5, 7.4, 0); P(O.C2, 62.0, 7.4, 180); P(O.R1, 69.0, 7.4, 0); P(O.C1, 71.4, 7.4, 90); P(O.D1, 70.6, 11.4, 0); P(O.J3, 74.4, 3.0, 90); P(O.R2, 88.0, 6.4, 90); P(O.R3, 90.0, 6.4, 90);
  P(O.H1, 96, 4, 0); P(O.C3, 92.4, 9.6, 90); P(O.R4, 94.6, 9.6, 90);
  P(S.R1, 38.6, 37.2, 270); P(S.R2, 40.0, 33.2, 270); P(S.C1, 41.1, 33.2, 270);
  [['M1', 'TH1', 'RP1', 'C2'], ['M2', 'TH2', 'RP2', 'C3']].forEach(([m, t, p, c]) => { const b = phases(m)[1]; P(S[t], b.x + 6.5, YF - 6.4, 90); P(S[p], HALF[m] + 16.4, 41.6, 180); P(S[c], HALF[m] + 13.6, 41.6, 180); });
  P(S.RL1, 42.0, 26.9, 180); P(S.D1, 38.9, 26.9, 0);
  [['RL2', 'D2'], ['RL3', 'D3']].forEach(([a, b], i) => { P(S[a], 84 + 4 * i, 20, 90); P(S[b], 84 + 4 * i, 16.6, 270); });
  return out;
}
/** 도금하지 않는 고정 구멍. H1(오른쪽 아래)만 도금 구멍으로 알루미늄 판과 이어진다 */
export const holes = [[4, 4], [4, 86], [96, 86]];
