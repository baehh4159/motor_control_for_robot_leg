#!/usr/bin/env python3
"""전원과 접지의 직류 저항, 그리고 모터 전류가 MCU 접지에 만드는 전압.  python3 src/dc_drop.py <구리.json> [이름]
네 층을 0.5 mm 칸 저항망으로 푼다. 바깥층 70 um, 안쪽 35 um, 비아 벽 20 um, 20 도 기준. 커넥터 핀에서 FET, 션트 패드까지."""
import sys, numpy as np; from scipy.sparse import coo_matrix; from scipy.sparse.linalg import spsolve; from copper import *
RHO, D = 1.72e-8, 0.5; T = dict(zip(LAY, (70e-6, 35e-6, 35e-6, 70e-6))); ZL = 1.6e-3
def net_solve(b, net, src, sinks, probe=()):
    """src 패드에서 넣고 sinks(패드마다 [bb, 전류])에서 뺀다. 칸 전위를 돌려준다"""
    nx, ny = int(b['w'] / D), int(b['h'] / D); X, Y = np.meshgrid((np.arange(nx) + .5) * D, (np.arange(ny) + .5) * D); M = [mask(b, l, net, X, Y) for l in LAY]; idx = -np.ones((4, ny, nx), int); n = 0
    for k in range(4): c = M[k].sum(); idx[k][M[k]] = np.arange(n, n + c); n += c
    I, J, G = [], [], []
    def link(a, c, g): I.extend((a, c, a, c)); J.extend((a, c, c, a)); G.extend((g, g, -g, -g))
    for k, l in enumerate(LAY):
        g = T[l] / RHO
        for a, c in ((idx[k][:, :-1], idx[k][:, 1:]), (idx[k][:-1], idx[k][1:])):
            ok = (a >= 0) & (c >= 0); a, c = a[ok], c[ok]; I += [*a, *c, *a, *c]; J += [*a, *c, *c, *a]; G += [g] * (2 * len(a)) + [-g] * (2 * len(a))
    holes = [(x, y, h, d) for q, x, y, d, h in b['vias'] if q == net] + [((q['bb'][0] + q['bb'][2]) / 2, (q['bb'][1] + q['bb'][3]) / 2, 1.8, q['bb'][2] - q['bb'][0]) for q in b['pads'] if q['net'] == net and q['lm'] == 15]
    for x, y, h, d in holes:
        i, j = min(ny - 1, int(y / D)), min(nx - 1, int(x / D)); at = [k for k in range(4) if idx[k][i, j] >= 0]; g = np.pi * h * 1e-3 * 20e-6 / RHO / (ZL / 3)
        for a, c in zip(at, at[1:]): link(idx[a][i, j], idx[c][i, j], g / (c - a))
    def cells(bb): m = (X >= bb[0]) & (X <= bb[2]) & (Y >= bb[1]) & (Y <= bb[3]) & M[0]; return idx[0][m]
    A = coo_matrix((G, (I, J)), shape=(n, n)).tocsr(); rhs = np.zeros(n); s = np.concatenate([cells(q) for q in src])
    for bb, i in sinks: c = cells(bb); rhs[c] -= i / len(c)
    # src 를 0 V 로 묶고, 떨어진 섬은 접지로 살짝 당겨 특이 행렬을 막는다
    P = np.zeros(n); P[s] = 1e9; A = A + coo_matrix((P + 1e-9, (range(n), range(n))), shape=(n, n)); v = spsolve(A.tocsc(), rhs); V = [np.where(idx[k] >= 0, v[np.maximum(idx[k], 0)], np.nan) for k in range(4)]
    return V, X, Y, (lambda bb: float(np.mean(v[cells(bb)])))
def report(b, name):
    fet = {'M1': (('C', 'Q7', 'R17'), ('B', 'Q5', 'R16'), ('A', 'Q3', 'R15')), 'M2': (('C', 'Q13', 'R31'), ('B', 'Q11', 'R30'), ('A', 'Q9', 'R29'))}; q1d, gnd = pad(b, 'Q1', '5'), pad(b, 'J1', '1'); out = []
    for m, ph in fet.items():
        hs = [(pad(b, q, '5')[0], 10 / 3) for _, q, _ in ph]; V, X, Y, at = net_solve(b, 'VM', q1d, [(bb, i) for bb, i in hs]); up = -np.mean([at(bb) for bb, _ in hs]) / 10
        sh = [(pad(b, r, '2')[0], 10 / 3) for _, _, r in ph]; V, X, Y, at = net_solve(b, 'GND', gnd, sh); dn = -np.mean([at(bb) for bb, _ in sh]) / 10
        u = pad(b, 'U6'); x0, y0, x1, y1 = min(q[0] for q in u), min(q[1] for q in u), max(q[2] for q in u), max(q[3] for q in u); k = (X > x0) & (X < x1) & (Y > y0) & (Y < y1); g = V[1][k]; g = g[np.isfinite(g)]
        out.append((m, up * 1e3, dn * 1e3, (g.max() - g.min()) * 1e3)); print(f'{name} {m}: Q1→위쪽 FET {up*1e3:.2f} mΩ, 션트→J1(−) {dn*1e3:.2f} mΩ, 10 A 손실 {100*(up+dn):.2f} W, MCU 밑 접지 전압차 {(g.max()-g.min())*1e3:.2f} mV')
    return out
if __name__ == '__main__': report(load(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else '')
