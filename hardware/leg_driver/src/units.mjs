// 함께 움직이는 묶음과 낱개 부품. 좌표의 기준은 place.mjs(v1.0 자리)이고, design/place.json 이 묶음마다 [x, y, 더 돌릴 각도]를 준다
export const L = [41.6, 1.5, 98, 41.4], TOP = [42, 63, 58, 88.6], ANY = [2, 1.5, 98, 88.6]; // L: 3층 3V3 면이 깔리는 로직 구역
const R4 = [0, 1, 2, 3], one = (ref, reg = ANY, o = {}) => ({ n: ref, refs: [ref], reg, rots: R4, ...o });
export const UNITS = [
  { n: 'MCU', refs: ['U6', 'C18', 'C19', 'C20', 'C21', 'C22', 'C24', 'C26', 'Y1', 'C28', 'C29', 'C30', 'R9', 'C31', 'R10', 'C32', 'R12', 'C34', 'R13', 'C35', 'R14', 'C36', 'R11', 'C33'], reg: [44, 22, 62, 49], rots: R4, ring: 0.7 },
  { n: 'U7', refs: ['U7', 'C45', 'C46', 'C47', 'C48', 'C49', 'C50'], reg: [64, 46.6, 67.9, 46.6], rots: [0], pad: 1 }, { n: 'U8', refs: ['U8', 'C65', 'C66', 'C67', 'C68', 'C69', 'C70'], reg: [24.5, 46.6, 29.7, 46.6], rots: [0], pad: 1 },
  ...[['C43', 55, 91.4, 45.8, 47.1], ['C44', 55, 91.4, 45.8, 47.1], ['C63', 4, 38, 48, 49.6], ['C64', 4, 38, 48, 49.6]].map(([n, a, b, y, cut]) => ({ n, refs: [n], reg: [a, y, b, y], rots: [0], cut })), // cut: 그 위로는 게이트 선이 몸통 밑을 지난다
  { n: 'LDO', refs: ['U3', 'C10', 'C11', 'C12', 'C13'], reg: L, rots: R4 }, { n: 'CAN', refs: ['U9', 'C78', 'C79', 'C80'], reg: L, rots: R4 }, { n: 'CANJ', refs: ['J8', 'D6'], reg: [41, 3.4, 96, 3.4], rots: [0] }, { n: 'CANT', refs: ['JP1', 'R43', 'C77', 'R44', 'JP2'], reg: [41, 2, 98, 20], rots: R4 },
  { n: 'J7', refs: ['J7'], reg: [41, 3.4, 96, 3.4], rots: [0] }, { n: 'J9', refs: ['J9'], reg: [41, 3, 96, 3], rots: [0] },
  { n: 'LEDR', refs: ['D9', 'R56'], reg: L, rots: R4 }, { n: 'LEDB', refs: ['D10', 'R57'], reg: L, rots: R4 }, { n: 'LEDG', refs: ['D8', 'R55'], reg: L, rots: R4 },
  { n: 'J4', refs: ['J4'], reg: [50, 87.4, 64, 87.4], rots: [0] }, { n: 'J6', refs: ['J6'], reg: [20, 87.4, 44, 87.4], rots: [0] },
  ...['D4', 'D5', 'R23', 'R24', 'R25', 'R26', 'R37', 'R38', 'R39', 'R40'].map(r => one(r, [40, 24, 60, 88.6])), ...['FB2', 'FB3'].map(r => one(r, TOP)), ...['C54', 'C55', 'C74', 'C75'].map(r => one(r, [30, 70, 70, 88.6])), ...['R27', 'R28', 'C56', 'R41', 'R42', 'C76'].map(r => one(r)),
  ...['R51', 'C85', 'R53', 'C86', 'R50', 'C84', 'R45', 'C81', 'FB4', 'C82', 'D7', 'R46', 'R47'].map(r => one(r)), one('R49', [27, 28, 40, 41.4]), one('R8', [36, 1.5, 98, 42]),
  ...['R18', 'R19', 'R32', 'R33', 'FB1'].map(r => one(r, L)), one('C23', [41.6, 24, 57, 47]), ...['C25', 'C27'].map(r => one(r, [34, 26, 62, 52])) ];
/** 넷이 아닌 끌림: [묶음의 부품.핀, 부품.핀 또는 [x, y], 무게] */
export const PULL = [['U3.4', [27.6, 29.5], 0.8], ['U3.1', 'U6.33', 0.1], ['D4.2', 'J4.4', 0.6], ['D5.2', 'J6.4', 0.6], ['D7.2', 'J9.5', 0.5], ['C54.1', 'J4.1', 0.4], ['C55.1', 'J4.1', 0.4], ['C74.1', 'J6.1', 1], ['C75.1', 'J6.1', 0.4], ['C56.1', 'U6.36', 0.6], ['C76.1', 'U6.11', 0.6], ['C85.1', 'U6.26', 0.3], ['C86.1', 'U6.9', 0.6], ['C84.1', 'U6.8', 0.3], ['C81.1', 'U6.18', 0.5], ['C23.1', 'U6.32', 1.5], ['C25.1', 'U6.29', 4], ['C27.1', 'U6.28', 4], ['C82.1', 'J7.1', 0.3], ['FB4.2', 'U6.28', 0.05], ['D9.1', 'U6.4', 0.02], ['D9.1', 'D8.1', 0.3], ['D10.1', 'D9.1', 0.4], ['R33.1', 'U8.26', 0.1]];
export const GATE = /^DRV2?_(G[HL]|S[PN])[ABC]$/;
export const WEIGHT = n => GATE.test(n) || /^SH_/.test(n) ? 1.5 : /^M[12]_IS[ABC]$/.test(n) ? 1.3 : /^(3V3A)$/.test(n) ? 0.9 : /_VS$|FOOT_V/.test(n) ? 0.6 : 1;
/** 배치와 손배선 명령을 묶음마다 옮긴다. u 표시가 붙은 선은 그 묶음을 따라간다 */
export function moveOps(ops, place) { if (!place) return ops.map(({ u, ...z }) => z); const at = {}, piv = {}; for (const o of ops) if (o.op === 'pcb.place') at[o.ref] = o; for (const u of UNITS) piv[u.n] = [at[u.refs[0]].x, at[u.refs[0]].y]; const of = {}; for (const u of UNITS) for (const r of u.refs) of[r] = u.n;
  const mv = (n, x, y) => { const [X, Y, d] = place[n], [px, py] = piv[n], k = ((d / 90) % 4 + 4) % 4, a = x - px, b = y - py, [p, q] = [[a, b], [-b, a], [-a, -b], [b, -a]][k]; return [+(X + p).toFixed(3), +(Y + q).toFixed(3)]; };
  return ops.map(o => { const n = o.op === 'pcb.place' ? of[o.ref] : o.u; if (!n || !place[n] || /^(U[78]|C[46][34])$/.test(n)) { const { u, ...z } = o; return z; } const { u, ...z } = o; if (o.p) { z.p = []; for (let i = 0; i < o.p.length; i += 2) z.p.push(...mv(n, o.p[i], o.p[i + 1])); } else [z.x, z.y] = mv(n, o.x, o.y); if (o.op === 'pcb.place') z.rot = (o.rot + place[n][2]) % 360; return z; }); }
