// 함께 움직이는 묶음과 낱개 부품. 좌표의 기준은 place.mjs(v1.0 자리)이고, design/place.json 이 묶음마다 [x, y, 더 돌릴 각도]를 준다
// v3: 움직이는 것은 신호 부품뿐이다. 전력 부품, 드라이버, 벅, 제동은 place.mjs 에서 손으로 정했고 여기 나오지 않는다. 모두 아래 절반(3층 3V3 면 위)에 둔다
export const ANY = [1.5, 1.5, 79.5, 50], L = ANY, LOW = [6, 5.5, 79.5, 22]; // LOW: 아래 모서리 커넥터의 뒤
const R4 = [0, 1, 2, 3], one = (ref, reg = ANY, o = {}) => ({ n: ref, refs: [ref], reg, rots: R4, ...o }), EDGE = [9, 3.4, 78, 3.4];
export const UNITS = [
  { n: 'MCU', refs: ['U6', 'C18', 'C19', 'C20', 'C21', 'C22', 'C24', 'C26', 'Y1', 'C28', 'C29', 'C30', 'R9', 'C31', 'R10', 'C32', 'R12', 'C34', 'R13', 'C35', 'R14', 'C36', 'R11', 'C33'], reg: [36, 18, 62, 40], rots: R4, ring: 0.7 },
  { n: 'LDO', refs: ['U3', 'C10', 'C11', 'C12', 'C13'], reg: L, rots: R4 }, { n: 'CAN', refs: ['U9', 'C78', 'C79', 'C80'], reg: L, rots: R4 }, { n: 'CANT', refs: ['JP1', 'R43', 'C77', 'R44', 'JP2'], reg: LOW, rots: R4 },
  { n: 'J4', refs: ['J4'], reg: EDGE, rots: [0] }, { n: 'J6', refs: ['J6'], reg: EDGE, rots: [0] }, { n: 'CANJ', refs: ['J8', 'D6'], reg: EDGE, rots: [0] }, { n: 'J7', refs: ['J7'], reg: EDGE, rots: [0] }, { n: 'J9', refs: ['J9'], reg: [2.6, 18, 2.6, 34], rots: [0] },
  { n: 'LEDR', refs: ['D9', 'R56'], reg: L, rots: R4 }, { n: 'LEDB', refs: ['D10', 'R57'], reg: L, rots: R4 }, { n: 'LEDG', refs: ['D8', 'R55'], reg: L, rots: R4 },
  ...['D4', 'D5', 'FB2', 'FB3', 'C54', 'C55', 'C74', 'C75', 'FB4', 'C82', 'R45', 'C81'].map(r => one(r, LOW)), ...['R23', 'R24', 'R25', 'R26', 'R37', 'R38', 'R39', 'R40', 'R27', 'R28', 'C56', 'R41', 'R42', 'C76'].map(r => one(r)),
  ...['R51', 'C85', 'R53', 'C86', 'R49', 'R50', 'C84', 'R46', 'R47', 'R8', 'R18', 'R19', 'R32', 'R33', 'FB1', 'C23', 'C25', 'C27'].map(r => one(r)) , one('D7', [5.5, 12, 14, 34]) ];
/** 넷이 아닌 끌림: [묶음의 부품.핀, 부품.핀 또는 [x, y], 무게] */
export const PULL = [['U3.4', [67.2, 21], 0.8], ['U3.1', 'U6.33', 0.1], ['D4.2', 'J4.4', 1], ['D5.2', 'J6.4', 1], ['D7.2', 'J9.5', 1], ['C54.1', 'J4.1', 0.4], ['C55.1', 'J4.1', 0.4], ['C74.1', 'J6.1', 1], ['C75.1', 'J6.1', 0.4], ['C56.1', 'U6.36', 0.6], ['C76.1', 'U6.11', 0.6], ['C85.1', 'U6.26', 0.3], ['C86.1', 'U6.9', 0.6], ['C84.1', 'U6.8', 0.3], ['C81.1', 'U6.18', 0.5], ['C23.1', 'U6.32', 1.5], ['C25.1', 'U6.29', 4], ['C27.1', 'U6.28', 4], ['C82.1', 'J7.1', 0.3], ['FB4.2', 'U6.28', 0.05], ['D9.1', 'U6.4', 0.02], ['D9.1', 'D8.1', 0.3], ['D10.1', 'D9.1', 0.4], ['R33.1', 'U8.26', 0.1]];
export const GATE = /^DRV2?_(G[HL]|S[PN])[ABC]$/;
export const WEIGHT = n => GATE.test(n) || /^SH_/.test(n) ? 1.5 : /^M[12]_IS[ABC]$/.test(n) ? 1.3 : /^(3V3A)$/.test(n) ? 0.9 : /_VS$|FOOT_V/.test(n) ? 0.6 : 1;
/** 배치와 손배선 명령을 묶음마다 옮긴다. u 표시가 붙은 선은 그 묶음을 따라간다 */
export function moveOps(ops, place) { if (!place) return ops.map(({ u, ...z }) => z); const at = {}, piv = {}; for (const o of ops) if (o.op === 'pcb.place') at[o.ref] = o; for (const u of UNITS) piv[u.n] = [at[u.refs[0]].x, at[u.refs[0]].y]; const of = {}; for (const u of UNITS) for (const r of u.refs) of[r] = u.n;
  const mv = (n, x, y) => { const [X, Y, d] = place[n], [px, py] = piv[n], k = ((d / 90) % 4 + 4) % 4, a = x - px, b = y - py, [p, q] = [[a, b], [-b, a], [-a, -b], [b, -a]][k]; return [+(X + p).toFixed(3), +(Y + q).toFixed(3)]; };
  return ops.map(o => { const n = o.op === 'pcb.place' ? of[o.ref] : o.u; if (!n || !place[n] ) { const { u, ...z } = o; return z; } const { u, ...z } = o; if (o.p) { z.p = []; for (let i = 0; i < o.p.length; i += 2) z.p.push(...mv(n, o.p[i], o.p[i + 1])); } else [z.x, z.y] = mv(n, o.x, o.y); if (o.op === 'pcb.place') z.rot = (o.rot + place[n][2]) % 360; return z; }); }
