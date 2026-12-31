#!/usr/bin/env python3
"""방열판과 팬을 단 온도 어림. src/thermal.py 의 격자와 손실에 판 뒤 방열판, 팬 바람을 더한다.  python3 src/cooling.py > check/cooling.txt
바람은 넉넉히 잡지 않는다: Noctua NF-A4x10 5V(최대 8.2 m3/h)의 60 % 만 흐르고, 덕트 앞 y 48~88 mm 띠에만 닿으며, 핀 사이는 데워진 공기가 나르는 열로 막힌다. 실측이 아니다."""
import sys, os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, 'src')
import numpy as np, thermal as t; from scipy.sparse import coo_matrix; from scipy.sparse.linalg import splu
FAN_Q = 8.2 / 3600 * .6; STRIP = (48, 88); SINK = (62, 87); PAD = (51, 69)     # m3/s, 기판 y mm
def film():   # 노즐에서 나오는 바람의 속도와 열전달
    top, gap, fin = 40 * 14e-6, 40 * 3e-6, 7 * 3e-6 * 8          # 기판 위, 기판과 판 사이, 핀 사이(3.1 mm 간격 8칸 x 깊이 7) 넓이 m2
    v = FAN_Q / (top + gap + fin); re = v * .1 / 1.6e-5; h = .664 * .026 / .1 * re ** .5 * .89 + 5   # 층류 평판 평균 + 복사 5
    ha = 26 * (16 * .1 * .007 + .0025) * .9; c = 1200 * v * fin; return v, h, c * (1 - np.exp(-ha / c)) # 핀: 층류 관 h 약 26, 공기 열용량으로 제한 (W/K)
V_AIR, H_TOP, G_FIN = film(); G_FIN0 = 5 * (16 * .1 * .007 + .0025)              # 바람이 없을 때 핀 자연 대류 h 5
def solve(I, V, Ta=25, plate=1, sink=0, fan=0, motors=2):
    e, X, Y, W, H = t.e, t.X, t.Y, t.W, t.H; N = W * H; q = np.zeros((H, W)); P = {}
    for r, p in e['parts'].items():
        c, s = p['pcb'], 0.; n = int(''.join(k for k in r if k.isdigit()) or 0)
        if p['fp'].startswith('SON8') and r != 'Q1': s = t.loss(I, V) if motors == 2 or n <= 8 else 0
        elif r == 'Q1': s = min(10, 2 * 3 * I * I * .5 / V + 1) ** 2 * 6.1e-3
        elif p['fp'] == 'R2512': s = I * I * 6e-3 / 2
        elif r in ('U7', 'U8'): s = V * .010 + V * 6 * 62e-9 * 20e3
        elif r == 'U2': s = .25 + (.05 if fan else 0)
        elif r == 'U3': s = 1.7 * .22
        elif r == 'U6': s = .4
        if s: w = 2.5 if p['fp'].startswith(('SON', 'WQFN', 'R2512')) else 2; m = (abs(X - c['x']) < w) & (abs(Y - c['y']) < w); q[m] += s / m.sum(); P[r] = (s, m)
    L = 2 if plate else 1; D = np.zeros((L, H, W)); b = np.zeros((L, H, W)); b[0] = q; R, C, G = [], [], []; id = np.arange(L * N).reshape(L, H, W)
    def link(a, c, g): R.extend((a, c)); C.extend((c, a)); G.extend((-g, -g)); np.add.at(D.reshape(-1), a, g); np.add.at(D.reshape(-1), c, g)
    for k in range(L):
        kt = t.kt if k == 0 else np.full((H, W), 160 * 3e-3)
        link(id[k, :, :-1].ravel(), id[k, :, 1:].ravel(), (2 / (1 / kt[:, :-1] + 1 / kt[:, 1:])).ravel()); link(id[k, :-1].ravel(), id[k, 1:].ravel(), (2 / (1 / kt[:-1] + 1 / kt[1:])).ravel())
    strip = (Y > STRIP[0]) & (Y < STRIP[1]); ht = np.where(strip & bool(fan), H_TOP, 10.) * 1e-6
    air = [ht if plate else ht + 10e-6]
    if plate:
        pad = (Y > PAD[0]) & (Y < PAD[1]); link(id[0].ravel(), id[1].ravel(), (np.where(pad, 3 / 3e-3, .03 / 3e-3) * 1e-6).ravel()); back = np.full((H, W), 13e-6)
        if sink: s = (Y > SINK[0]) & (Y < SINK[1]); g = G_FIN if fan else G_FIN0; g = 1 / (1 / g + 1e-4 / .6 / .0025); back[s] = g / s.sum()
        air.append(back)
    for k, a in enumerate(air): D[k] += a; b[k] += a * Ta
    A = coo_matrix((np.concatenate(G + [D.ravel()]), (np.concatenate(R + [id.ravel()]), np.concatenate(C + [id.ravel()]))), (L * N, L * N)).tocsc(); T = splu(A).solve(b.ravel()).reshape(L, H, W); tb = T[0]
    f = [r for r in P if r[0] == 'Q' and r != 'Q1' and P[r][0]]; return sum(p[0] for p in P.values()), P[f[0]][0], max(tb[P[r][1]].mean() + 3 * P[r][0] for r in f), max(tb[P[r][1]].mean() + 3 * P[r][0] for r in ('U7', 'U8') if r in P), tb[P['U6'][1]].mean(), tb
CFG = [('보드만', 0, 0, 0), ('판', 1, 0, 0), ('판+방열판', 1, 1, 0), ('보드+팬', 0, 0, 1), ('판+방열판+팬', 1, 1, 1)]
if __name__ == '__main__':
    a, b = t.solve(9, 48, 25, 1), solve(9, 48, 25, 1); assert abs(a[2] - b[2]) < .1 and abs(a[5] - b[5]).max() < .1, 'thermal.py 와 다르다'
    print(f'두 모터 동시, 계속, 주위 25 C. 노즐 바람 {V_AIR:.1f} m/s, 기판 위 {H_TOP:.0f} W/m2K, 방열판 {G_FIN0:.2f} -> {G_FIN:.2f} W/K. 어림 ±20 C\n칸: FET 접합 / 드라이버 / MCU 밑 / 아래 모서리 커넥터 J4 J6 J7 J8')
    J = [t.e['parts'][r]['pcb'] for r in ('J4', 'J6', 'J7', 'J8')]
    for V, I in ((24, 9), (48, 4), (48, 7), (48, 9)):
        for n, *c in CFG: s = solve(I, V, 25, *c); print(f'{V} V {I} A  {n:12} {s[0]:5.1f} W  {s[2]:4.0f} {s[3]:4.0f} {s[4]:4.0f} {max(s[5][int(j["y"]), int(j["x"])] for j in J):4.0f}')
