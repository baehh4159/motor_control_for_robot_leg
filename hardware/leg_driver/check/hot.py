#!/usr/bin/env python3
"""부품 자리의 기판 온도와 부품의 온도 한계를 견준다. 두 모터에 9 Arms 를 계속, 주위 25 C.  python3 check/hot.py > check/hot.txt
Ta 한계는 부품 밑 기판의 가장 뜨거운 칸과, Tj 한계는 거기에 부품 자신의 발열(손실 x 접합에서 기판까지)을 더한 값과 견준다. 온도는 src/thermal.py 의 어림이다."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from concurrent.futures import ProcessPoolExecutor
import thermal as t, cooling as k
C = [(24, 0), (24, 1), (48, 0), (48, 1), (48, 2)]; RISE = {'CSD19502Q5B': 3.0, t.FET: 3.0, 'LMR51610XDBVR': 60, 'TLV76733DRVR': 40, 'UCC27517ADBVR': 0, 'TCAN3413DR': 40}
def one(c): return k.solve(9, c[0], 25, 1, 1, 1) if c[1] == 2 else t.solve(9, c[0], 25, c[1])   # 2 = 판 + 방열판 + 팬
if __name__ == '__main__':
    with ProcessPoolExecutor(5) as ex: S = list(ex.map(one, C))
    g = {}
    for r, p in t.e['parts'].items():
        m = p['params'].get('Tmax')
        if not m or p.get('dnp'): continue
        lim, kind = m.split(); lim = int(lim[:-1]); x, y = int(p['pcb']['x']), int(p['pcb']['y']); v = []
        for (V, pl), s in zip(C, S):
            tb = s[5][max(0, y - 1):y + 2, max(0, x - 1):x + 2].max(); w = {'U2': .25, 'U3': 1.7 * .22, 'U9': .1}.get(r, t.loss_q1(9, V) if r == 'Q1' else s[1] if p['value'] == t.FET else 0)
            v.append(tb + (RISE.get(p['value'], 0) * w if kind == 'Tj' else 0))
        k = (p['params'].get('MPN') or p['fp'], lim, kind); o = g.setdefault(k, [[], [0] * 5]); o[0].append(r); o[1] = [max(a, b) for a, b in zip(o[1], v)]
    print('9 Arms x 2 계속, 주위 25 C. 괄호는 한계까지 남은 온도. X 는 넘음\n한계      24V판없음   24V판있음   48V판없음   48V판있음   48V팬까지   부품')
    for (n, lim, kind), (refs, v) in sorted(g.items(), key=lambda q: q[0][1] - q[1][1][2]):
        print(f'{lim:4}{kind}  ' + ''.join(f'{a:5.0f}({lim - a:+4.0f}){"X" if a > lim else " "} ' for a in v) + f' {n}  {" ".join(refs[:6])}{" ..." if len(refs) > 6 else ""}')
