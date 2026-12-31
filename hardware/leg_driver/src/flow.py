#!/usr/bin/env python3
"""전력 전류의 유선.  python3 src/flow.py <구리.json> <나올 json>
네 층의 실제 구리를 0.25 mm 칸 저항망으로 풀고(비아 포함), 전류를 따라 선을 긋는다. 선 하나가 같은 전류(LINE A)를 나르므로 선이 촘촘한 곳이 전류가 몰린 곳이다.
모터마다 평균 9 A, 세 상이 3 A 씩 나른다고 놓는다."""
import sys, os, json, numpy as np; from scipy.sparse import coo_matrix; from scipy.sparse.linalg import splu; from concurrent.futures import ProcessPoolExecutor; from copper import *
RHO, D, LINE, Y0 = 1.72e-8, 0.25, 0.5, float(os.environ.get('Y0', 40)); # Y0: 이 높이보다 위만 푼다
T = dict(zip(LAY, (70e-6, 35e-6, 35e-6, 70e-6))); ZL = 1.6e-3
PH = {'M1': (('C', 'Q7', 'Q8', 'R17', '1'), ('B', 'Q5', 'Q6', 'R16', '2'), ('A', 'Q3', 'Q4', 'R15', '3')), 'M2': (('C', 'Q13', 'Q14', 'R31', '1'), ('B', 'Q11', 'Q12', 'R30', '2'), ('A', 'Q9', 'Q10', 'R29', '3'))}; CON = {'M1': 'J3', 'M2': 'J5'}
def solve(b, net, ref, fixed):
    """ref: 0 V 로 묶는 패드들. fixed: [(패드 bb 목록, 전류 A, 선 개수, 이름표)]. fixed 에서 ref 로 흐르는 유선을 돌려준다"""
    nx, ny = int(b['w'] / D), int((b['h'] - Y0) / D); X, Y = np.meshgrid((np.arange(nx) + .5) * D, Y0 + (np.arange(ny) + .5) * D); M = [mask(b, l, net, X, Y) for l in LAY]; idx = -np.ones((4, ny, nx), int); n = 0
    for k in range(4): c = M[k].sum(); idx[k][M[k]] = np.arange(n, n + c); n += c
    I, J, G = [], [], []
    for k, l in enumerate(LAY):
        for a, c in ((idx[k][:, :-1], idx[k][:, 1:]), (idx[k][:-1], idx[k][1:])): ok = (a >= 0) & (c >= 0); a, c = a[ok], c[ok]; g = T[l] / RHO; I += [*a, *c, *a, *c]; J += [*a, *c, *c, *a]; G += [g] * (2 * len(a)) + [-g] * (2 * len(a))
    holes = [(x, y, h) for q, x, y, d, h in b['vias'] if q == net] + [((q['bb'][0] + q['bb'][2]) / 2 + ox, (q['bb'][1] + q['bb'][3]) / 2 + oy, 0.45) for q in b['pads'] if q['net'] == net and q['lm'] == 15 for ox, oy in ((.9, 0), (-.9, 0), (0, .9), (0, -.9))]; Z = {}
    for x, y, h in holes:
        i, j = int((y - Y0) / D), int(x / D)
        if not (0 <= i < ny and 0 <= j < nx): continue
        at = [k for k in range(4) if idx[k][i, j] >= 0]; g = np.pi * h * 1e-3 * 20e-6 / RHO / (ZL / 3)
        for a, c in zip(at, at[1:]): p, q = idx[a][i, j], idx[c][i, j]; I += [p, q, p, q]; J += [p, q, q, p]; G += [g / (c - a)] * 2 + [-g / (c - a)] * 2; Z.setdefault((a, i, j), []).append((c, g / (c - a))); Z.setdefault((c, i, j), []).append((a, g / (c - a)))
    box = lambda bb: (X >= bb[0]) & (X <= bb[2]) & (Y >= bb[1]) & (Y <= bb[3]); rhs = np.zeros(n); R = np.zeros((4, ny, nx), bool)
    for q in ref:
        for k in range(4):
            if q['lm'] & BIT[LAY[k]]: R[k] |= box(q['bb']) & M[k]
    for bbs, i, _, _ in fixed: c = np.concatenate([idx[0][box(bb) & M[0]] for bb in bbs]); rhs[c] += i / len(c)
    P = np.full(n, 1e-9); P[idx[R]] = 1e9; A = coo_matrix((G + list(P), (I + list(range(n)), J + list(range(n)))), shape=(n, n)).tocsc(); v = splu(A, permc_spec='MMD_AT_PLUS_A', options=dict(SymmetricMode=True), diag_pivot_thresh=0.0).solve(rhs)
    V = np.where(idx >= 0, v[np.maximum(idx, 0)], np.nan); fx = np.zeros((4, ny, nx + 1)); fy = np.zeros((4, ny + 1, nx))
    for k, l in enumerate(LAY): g = T[l] / RHO; fx[k][:, 1:-1] = np.nan_to_num(g * (V[k][:, :-1] - V[k][:, 1:])); fy[k][1:-1] = np.nan_to_num(g * (V[k][:-1] - V[k][1:]))
    acc, rot, out = {}, {}, []
    def pick(key, w):  # 오차 확산: 여러 갈래를 전류의 비대로 번갈아 고른다
        a = acc.setdefault(key, np.zeros(len(w))); a += np.array(w) / sum(w); q = int(np.argmax(a)); a[q] -= 1; return q
    for bbs, cur, nl, tag in fixed:
        bb = max(bbs, key=lambda q: (q[2] - q[0]) * (q[3] - q[1])) if len(bbs) == 1 or len(bbs) > 3 else None
        for s in range(nl):
            if bb: x, y = bb[0] + (s + .5) / nl * (bb[2] - bb[0]), (bb[1] + bb[3]) / 2
            else: q = bbs[s * len(bbs) // nl]; m = nl // len(bbs); x, y = q[0] + (s % m + .5) / m * (q[2] - q[0]), (q[1] + q[3]) / 2
            k, path, seg = 0, [], [[x, y]]; last, stuck = None, 0
            for _ in range(6000):
                i, j = int((y - Y0) / D), int(x / D)
                if R[k][i, j]: break
                if (k, i, j) != last and (k, i, j) in Z:
                    last = (k, i, j); dn = [(c, g * (V[k][i, j] - V[c][i, j])) for c, g in Z[last]]; dn = [q for q in dn if q[1] > 0]; lat = max(0, fx[k][i, j + 1]) + max(0, -fx[k][i, j]) + max(0, fy[k][i + 1, j]) + max(0, -fy[k][i, j])
                    if dn:
                        q = pick(('v',) + last, [lat + 1e-15] + [w for _, w in dn])
                        if q:
                            cx, cy = (j + .5) * D, Y0 + (i + .5) * D; seg.append([cx, cy]); path.append((k, seg)); k = dn[q - 1][0]; last = (k, i, j); o = [max(0, fx[k][i, j + 1]), max(0, -fx[k][i, j]), max(0, fy[k][i + 1, j]), max(0, -fy[k][i, j])]; seg = [[cx, cy]]
                            if R[k][i, j]: break
                            nx2 = [(c, g * (V[k][i, j] - V[c][i, j])) for c, g in Z[last]]; nx2 = [q for q in nx2 if q[1] > sum(o)]
                            if nx2: k = nx2[0][0]; last = (k, i, j); o = [max(0, fx[k][i, j + 1]), max(0, -fx[k][i, j]), max(0, fy[k][i + 1, j]), max(0, -fy[k][i, j])]
                            if sum(o) <= 0: break
                            q = pick(('o',) + last, o); r = rot.setdefault(last + (q,), [0.5]); u = r[0]; r[0] = (r[0] + 0.618034) % 1; e = 0.52 * D; x, y = [(cx + e, cy + (u - .5) * D), (cx - e, cy + (u - .5) * D), (cx + (u - .5) * D, cy + e), (cx + (u - .5) * D, cy - e)][q]; seg.append([x, y]); continue
                sx, sy = x / D - j, (y - Y0) / D - i; ux = (1 - sx) * fx[k][i, j] + sx * fx[k][i, j + 1]; uy = (1 - sy) * fy[k][i, j] + sy * fy[k][i + 1, j]; m = np.hypot(ux, uy)
                if stuck > 4:  # 구석을 맴돌면 가장 많이 나가는 칸으로만 간다. 전위가 내려가는 쪽이라 반드시 끝난다
                    o = [fx[k][i, j + 1], -fx[k][i, j], fy[k][i + 1, j], -fy[k][i, j]]; q = int(np.argmax(o))
                    if o[q] <= 0: last = None; stuck = 1; continue  # 비아로만 나가는 칸
                    x, y = (j + .5 + (1, -1, 0, 0)[q]) * D, Y0 + (i + .5 + (0, 0, 1, -1)[q]) * D; seg.append([x, y]); continue
                if m < 1e-12: break
                h = 0.08; a, c = x + ux / m * h, y + uy / m * h; ii, jj = int((c - Y0) / D), int(a / D)
                if not M[k][ii, jj]:  # 구리 끝에서는 끝을 따라 미끄러진다
                    if M[k][i, int(a / D)]: c = y
                    elif M[k][int((c - Y0) / D), j]: a = x
                    else:  # 구석에 끼면 가장 많이 나가는 쪽 칸으로 옮긴다
                        o = [fx[k][i, j + 1], -fx[k][i, j], fy[k][i + 1, j], -fy[k][i, j]]; q = int(np.argmax(o)); stuck += 1; a, c = (j + .5 + (1, -1, 0, 0)[q]) * D, Y0 + (i + .5 + (0, 0, 1, -1)[q]) * D
                if abs(a - x) + abs(c - y) < 0.02: stuck += 1
                x, y = a, c; seg.append([x, y])
            path.append((k, seg)); out.append({'net': net, 'tag': tag, 'ok': bool(R[k][int((y - Y0) / D), int(x / D)]), 'path': [{'l': k, 'p': smooth(s)} for k, s in path if len(s) > 1]})
    top = max(float(np.nanmax(V)), 0); via = {}
    for (k, i, j), L in Z.items():
        if R[k][i, j]: continue
        for c, g in L: via[(i, j)] = max(via.get((i, j), 0), abs(g * (V[k][i, j] - V[c][i, j])))
    W = sum(cur * float(np.mean(v[np.concatenate([idx[0][box(bb) & M[0]] for bb in bbs])])) for bbs, cur, _, _ in fixed); return {'net': net, 'mv': top * 1e3, 'W': W, 'vias': [[round((j + .5) * D, 3), round(Y0 + (i + .5) * D, 3), round(float(a), 3)] for (i, j), a in via.items()], 'lines': out}
def smooth(p):
    p = np.array(p)
    if len(p) > 12:
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.linspace(0, d[-1], max(3, int(d[-1] / 0.1))); q = np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]; w = 9; e = np.pad(q, ((w, w), (0, 0)), 'reflect', reflect_type='odd'); ker = np.hanning(2 * w + 1); ker /= ker.sum(); p = np.c_[np.convolve(e[:, 0], ker, 'valid'), np.convolve(e[:, 1], ker, 'valid')][::2]
    return p.round(3).tolist()
def jobs(b):
    N = lambda i: round(i / LINE); P = lambda r, *n: [q for q in b['pads'] if q['ref'] == r and q['n'] in n]; bb = lambda qs: [q['bb'] for q in qs]; J = [('VIN_RAW', P('J1', '2'), [(bb(P('Q1', '1', '2', '3')), 18, N(18), 'in')])]
    J.append(('VM', P('Q1', '5'), [(bb(P(h, '5')), 3, N(3), h) for m in PH for _, h, _, _, _ in PH[m]])); J.append(('GND', P('J1', '1'), [(bb(P(r, '2')), 3, N(3), r) for m in PH for _, _, _, r, _ in PH[m]]))
    for m in PH:
        for ph, h, l, r, pin in PH[m]: c = P(CON[m], pin); sn = P(r, '1'); J.append((c[0]['net'], c, [(bb(P(h, '1', '2', '3')), 3, N(3), h)])); J.append((c[0]['net'], c, [(bb(P(l, '5')), 3, N(3), l)])); J.append((sn[0]['net'], sn, [(bb(P(l, '1', '2', '3')), 3, N(3), l + 's')]))
    return J
if __name__ == '__main__':
    b = load(sys.argv[1]); j = jobs(b)
    with ProcessPoolExecutor(int(os.environ.get('JOBS', 2))) as ex: r = list(ex.map(solve, [b] * len(j), *zip(*j)))
    json.dump(r, open(sys.argv[2], 'w'))
    for q in r: print(q['net'], '선', len(q['lines']), '끝까지 닿음', sum(l['ok'] for l in q['lines']), f"전압 강하 {q['mv']:.1f} mV 손실 {q['W']:.3f} W")
    print('구리에서 잃는 전력 합', round(sum(q['W'] for q in r), 2), 'W')
