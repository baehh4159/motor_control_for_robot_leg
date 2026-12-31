#!/usr/bin/env python3
"""하프 브리지 스위칭 고리의 인덕턴스 어림.  python3 src/loop_l.py <구리.json> [이름]
부품과 앞면 구리는 한 겹의 판으로 보고, 바로 밑(0.2 mm) 끊기지 않은 GND 면에 거울 전류가 흐른다고 놓는다. 전류 퍼짐은 앞면 구리 모양에서 라플라스 방정식으로 푼다.
L = 거울 전류를 넣은 자기 에너지에서 구한다. 콘덴서, 션트, FET 패키지의 높이는 넣는다. 절댓값보다 같은 방법으로 견준 비를 본다."""
import sys, numpy as np; from scipy.sparse import coo_matrix; from scipy.sparse.linalg import spsolve; from scipy.signal import fftconvolve; from copper import *
D = 0.15; HD = 0.2 + 0.0525  # 칸 크기, 앞면 구리 가운데에서 GND 면까지 (mm)
def loop(b, net_vm, net_ph, net_sl, hs, ls, sh, cap, via_shunt=True):
    """cap: 고리를 닫는 콘덴서. via_shunt=False 면 CX(드레인-소스 직결)로 닫는다. 부품은 두 패드 사이를 잇는 판(높이 h)으로 놓는다"""
    bbs = [q['bb'] for r in (hs, ls, sh, cap) for q in b['pads'] if q['ref'] == r]; x0, y0 = min(q[0] for q in bbs) - 3, min(q[1] for q in bbs) - 3; x1, y1 = max(q[2] for q in bbs) + 3, max(q[3] for q in bbs) + 3
    nx, ny = int((x1 - x0) / D), int((y1 - y0) / D); X, Y = np.meshgrid(x0 + (np.arange(nx) + .5) * D, y0 + (np.arange(ny) + .5) * D); I = lambda bb: (X >= bb[0] - 1e-6) & (X <= bb[2] + 1e-6) & (Y >= bb[1] - 1e-6) & (Y <= bb[3] + 1e-6)
    J = []  # (층 높이, Jx, Jy)
    def sheet(mask, src, snk):
        idx = -np.ones(mask.shape, int); n = mask.sum(); idx[mask] = np.arange(n); I_, J_, G = [], [], []
        for a, c in ((idx[:, :-1], idx[:, 1:]), (idx[:-1], idx[1:])): ok = (a >= 0) & (c >= 0); a, c = a[ok], c[ok]; I_ += [*a, *c, *a, *c]; J_ += [*a, *c, *c, *a]; G += [1.] * (2 * len(a)) + [-1.] * (2 * len(a))
        rhs = np.zeros(n); s, t = idx[src & mask], idx[snk & mask]; rhs[s] += 1 / len(s); rhs[t] -= 1 / len(t); A = coo_matrix((G + [1e-9] * n, (I_ + list(range(n)), J_ + list(range(n)))), shape=(n, n)).tocsc(); v = np.zeros(mask.shape); v[mask] = spsolve(A, rhs)
        jx, jy = np.zeros(mask.shape), np.zeros(mask.shape); ok = mask[:, :-1] & mask[:, 1:]; q = np.where(ok, v[:, :-1] - v[:, 1:], 0); jx[:, :-1] += q / 2; jx[:, 1:] += q / 2; ok = mask[:-1] & mask[1:]; q = np.where(ok, v[:-1] - v[1:], 0); jy[:-1] += q / 2; jy[1:] += q / 2; return jx, jy
    def rect_sheet(a, c, w):  # 부품 몸통: 두 패드 가운데를 잇는 폭 w 의 판
        (ax, ay), (cx, cy) = a, c; L = np.hypot(cx - ax, cy - ay); u = ((X - ax) * (cx - ax) + (Y - ay) * (cy - ay)) / L; v = np.abs((X - ax) * (cy - ay) - (Y - ay) * (cx - ax)) / L; m = (u > -D / 2) & (u < L + D / 2) & (v <= w / 2); k = max(1, m.sum() / (L / D + 1)); return np.where(m, (cx - ax) / L / k, 0), np.where(m, (cy - ay) / L / k, 0)
    ctr = lambda bb: ((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2); P = lambda r, n: next(q['bb'] for q in b['pads'] if q['ref'] == r and q['net'] == n)
    U = lambda bs: np.any([I(q) for q in bs], axis=0); big = lambda r: max(pad(b, r, '5'), key=lambda q: (q[2] - q[0]) * (q[3] - q[1])); srcs = lambda r: pad(b, r, '1', '2', '3'); mid = lambda bs: tuple(np.mean([ctr(q) for q in bs], axis=0))
    cn = [q['net'] for q in b['pads'] if q['ref'] == cap]; other = net_sl if not via_shunt else 'GND'
    vm, ph, sl = mask(b, 'F.Cu', net_vm, X, Y), mask(b, 'F.Cu', net_ph, X, Y), mask(b, 'F.Cu', net_sl, X, Y)
    J.append((0, *sheet(vm, I(P(cap, net_vm)), I(big(hs))))); J.append((0.25, *rect_sheet(ctr(big(hs)), mid(srcs(hs)), 4.4))); J.append((0, *sheet(ph, U(srcs(hs)), I(big(ls))))); J.append((0.25, *rect_sheet(ctr(big(ls)), mid(srcs(ls)), 4.4)))
    if via_shunt:
        g = mask(b, 'F.Cu', 'GND', X, Y); J.append((0, *sheet(sl, U(srcs(ls)), I(P(sh, net_sl))))); J.append((0.6, *rect_sheet(ctr(P(sh, net_sl)), ctr(P(sh, 'GND')), 3.2))); J.append((0, *sheet(g, I(P(sh, 'GND')), I(P(cap, 'GND')))))
    else: J.append((0, *sheet(sl, U(srcs(ls)), I(P(cap, net_sl)))))
    a, c = P(cap, other), P(cap, net_vm); wc = min(a[3] - a[1], a[2] - a[0]) if False else (abs(a[3] - a[1]) if abs(ctr(a)[0] - ctr(c)[0]) > abs(ctr(a)[1] - ctr(c)[1]) else abs(a[2] - a[0])); J.append((0.5, *rect_sheet(ctr(a), ctr(c), wc)))
    # 자기 에너지: 층마다 직접 항 - 거울 항. 칸 자기 자신은 등가 반지름으로
    kx = (np.arange(-nx + 1, nx)) * D; ky = (np.arange(-ny + 1, ny)) * D; KX, KY = np.meshgrid(kx, ky); W = 0.
    for i, (z1, ax, ay) in enumerate(J):
        for j, (z2, cx, cy) in enumerate(J):
            if j < i: continue
            R = np.sqrt(KX ** 2 + KY ** 2 + (z1 - z2) ** 2); R[R < 0.3 * D] = 0.3363 * D; Ri = np.sqrt(KX ** 2 + KY ** 2 + (z1 + z2 + 2 * HD) ** 2); K = 1 / R - 1 / Ri
            for p, q in ((ax, cx), (ay, cy)):
                if p.any() and q.any(): W += (1 if i == j else 2) * np.sum(p * fftconvolve(q, K, 'same') if K.shape == q.shape else p * fftconvolve(q, K, 'valid' if False else 'full')[ny - 1:2 * ny - 1, nx - 1:2 * nx - 1])
    return MU0 / (4 * np.pi) * W * (D ** 2 * 1e-3) * 1e9  # 칸 전류(A) x 길이 D 끼리의 곱
FET = {'M1': (('C', 'Q7', 'Q8', 'R17', 'C42', 'C41', 'C91'), ('B', 'Q5', 'Q6', 'R16', 'C40', 'C39', 'C89'), ('A', 'Q3', 'Q4', 'R15', 'C38', 'C37', 'C87'))}
def report(b, name):
    refs = {q['ref'] for q in b['pads']}
    for h, hs, ls, sh, c1, c2, cx in FET['M1']:
        t = [f'{c1} {loop(b, "VM", f"M1_{h}", f"DRV_S{h}", hs, ls, sh, c1):.2f}', f'{c2} {loop(b, "VM", f"M1_{h}", f"DRV_S{h}", hs, ls, sh, c2):.2f}'] + ([f'{cx}(CX) {loop(b, "VM", f"M1_{h}", f"DRV_S{h}", hs, ls, sh, cx, False):.2f}'] if cx in refs else [])
        print(name, h, '상 고리 nH:', ' / '.join(t))
if __name__ == '__main__': report(load(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else '')
