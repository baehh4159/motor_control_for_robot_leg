#!/usr/bin/env python3
"""기판 정상 상태 온도 추정. 1 mm 격자, 네 층 구리를 한 장으로 합친 2차원 전도 + 양면 대류.
가정: 정지 공기, 대류+복사 10 W/m2K, FR4 0.3 W/mK. 시뮬레이션일 뿐 실측이 아니다."""
import json, sys, numpy as np
from scipy.sparse import lil_matrix, csr_matrix
from scipy.sparse.linalg import spsolve
SRC = next((a for a in sys.argv[1:] if a.endswith('.edm.json')), 'design/leg_driver_pcb.edm.json'); e = json.load(open(SRC)); f = json.load(open(SRC.replace('.edm', '.fills'))); W, H = 100, 90
def inside(p, X, Y):
    r = np.zeros(X.shape, bool); x, y = p[0::2], p[1::2]; n = len(x); j = n - 1
    for i in range(n):
        c = ((y[i] > Y) != (y[j] > Y)); d = (y[j] - y[i]) or 1e-12; r ^= c & (X < (x[j] - x[i]) * (Y - y[i]) / d + x[i]); j = i
    return r
X, Y = np.meshgrid(np.arange(W) + .5, np.arange(H) + .5); T = {'F.Cu': 70e-6, 'In1.Cu': 35e-6, 'In2.Cu': 35e-6, 'B.Cu': 70e-6}; kt = np.full(X.shape, 0.3 * 1.6e-3)
for l, t in T.items():
    cov = np.zeros(X.shape, bool)
    for z in f:
        if z['l'] != l: continue
        for p in z['polys']:
            m = inside(p['outer'], X, Y)
            for h in p['holes']: m &= ~inside(h, X, Y)
            cov |= m
    kt += np.where(cov, 380 * t, 0.15 * 380 * t)      # 구리가 없는 칸은 배선만 있다고 본다
FET, GATE, QG = 'ISC025N08NM6', (.12, .24), 55e-9    # 브리지 FET, 게이트 전류(켤 때, 끌 때 A), 게이트 전하(드라이버 손실)
def loss(I, V, fs=20e3):
    """브리지 FET 하나의 손실 W. 식은 src/optimize_drive.py 한 곳에만 둔다: 도통(뜨거울 때 1.6배), 스위칭, 역회복, 출력 용량, 데드타임"""
    from optimize_drive import ev
    return ev(FET, V, I, *GATE)[0] if I else 0
def loss_q1(I, V): return min(10, 2 * 3 * I * I * .5 / V + 1) ** 2 * 6.1e-3      # 이상 다이오드 Q1(CSD19502Q5B)
def solve(I, V, Ta, plate, motors=2):
    q = np.zeros(X.shape); P = {}
    for r, p in e['parts'].items():
        c, s = p['pcb'], 0.; n = int(''.join(ch for ch in r if ch.isdigit()) or 0)
        if p['fp'].startswith('SON8') and r != 'Q1': s = loss(I, V) if (motors == 2 or n <= 8) else 0
        elif r == 'Q1': s = loss_q1(I, V)
        elif p['fp'] == 'R2512': s = I * I * 6e-3 / 2
        elif r in ('U7', 'U8'): s = V * .010 + V * 6 * QG * 20e3
        elif r == 'U2': s = .25
        elif r == 'U3': s = 1.7 * .22
        elif r == 'U6': s = .4
        if s: w = 2.5 if p['fp'].startswith(('SON', 'WQFN', 'R2512')) else 2; m = (abs(X - c['x']) < w) & (abs(Y - c['y']) < w); q[m] += s / m.sum(); P[r] = (s, m)
    N = W * H; layers = 2 if plate else 1; idx = lambda i, j, k=0: k * N + i * W + j; A = lil_matrix((N * layers, N * layers)); b = np.zeros(N * layers); h = 10.; a = 1e-6
    for i in range(H):
        for j in range(W):
            n = idx(i, j); b[n] += q[i, j]
            for di, dj in ((0, 1), (1, 0)):
                if i + di < H and j + dj < W:
                    m = idx(i + di, j + dj); g = 2 / (1 / kt[i, j] + 1 / kt[i + di, j + dj]); A[n, n] += g; A[m, m] += g; A[n, m] -= g; A[m, n] -= g
                    if plate: n2, m2, g2 = n + N, m + N, 160 * 3e-3; A[n2, n2] += g2; A[m2, m2] += g2; A[n2, m2] -= g2; A[m2, n2] -= g2
            G = h * a * (1 if plate else 2); A[n, n] += G; b[n] += G * Ta
            if plate:
                pad = 51 < Y[i, j] < 69; gp = (3 / 3e-3 if pad else 0.03 / 3e-3) * a; n2 = n + N; A[n, n] += gp; A[n2, n2] += gp; A[n, n2] -= gp; A[n2, n] -= gp; G = h * a * 1.3; A[n2, n2] += G; b[n2] += G * Ta
    t = spsolve(csr_matrix(A), b); tb = t[:N].reshape(H, W); fets = [r for r in P if r[0] == 'Q' and r != 'Q1']; Rloc = 3.0   # 접합-케이스 0.8 + 격자보다 작은 곳의 퍼짐 약 2 K/W
    tj = max(tb[P[r][1]].mean() + Rloc * P[r][0] for r in fets); td = max(tb[P[r][1]].mean() + 3 * P[r][0] for r in ('U7', 'U8')); return sum(p[0] for p in P.values()), P[fets[0]][0], tj, td, tb[P['U6'][1]].mean(), tb
if __name__ == '__main__':
    print('  I[Arms] V  판  전체W  FET W  Tj  DRV  MCU밑  (주위 25 C, 두 모터 동시, 계속)')
    for V in (24, 48):
        for I in ((9,) if 'quick' in sys.argv else (3, 5, 7, 9)):
            for pl in (0, 1): s = solve(I, V, 25, pl); print(f'  {I:4} {V:4}  {"O" if pl else "X"} {s[0]:6.1f} {s[1]:6.2f} {s[2]:6.0f} {s[3]:5.0f} {s[4]:5.0f}')
