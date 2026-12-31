"""판의 실제 구리(면 채움, 패드, 선, 비아)를 칸으로 옮기는 공통 도구. loop_l.py 와 dc_drop.py 가 쓴다. 입력은 src/dump_copper.mjs 의 결과"""
import json, numpy as np
LAY = ['F.Cu', 'In1.Cu', 'In2.Cu', 'B.Cu']; BIT = {'F.Cu': 1, 'In1.Cu': 2, 'In2.Cu': 4, 'B.Cu': 8}; MU0 = 4e-7 * np.pi
def load(f): return json.load(open(f))
def inside(p, X, Y):
    r = np.zeros(X.shape, bool); x, y = p[0::2], p[1::2]; j = len(x) - 1
    for i in range(len(x)):
        if y[i] != y[j]: r ^= ((y[i] > Y) != (y[j] > Y)) & (X < (x[j] - x[i]) * (Y - y[i]) / (y[j] - y[i]) + x[i])
        j = i
    return r
def mask(b, layer, net, X, Y, tracks=True):
    """그 층, 그 넷의 구리가 있는 칸"""
    m = np.zeros(X.shape, bool)
    for z in b['fills']:
        if z['l'] == layer and z['net'] == net:
            for p in z['polys']:
                k = inside(p['outer'], X, Y)
                for h in p['holes']: k &= ~inside(h, X, Y)
                m |= k
    for q in b['pads']:
        if q['net'] == net and q['lm'] & BIT[layer]: m |= (X >= q['bb'][0]) & (X <= q['bb'][2]) & (Y >= q['bb'][1]) & (Y <= q['bb'][3])
    if tracks:
        for n, l, x1, y1, x2, y2, w in b['tracks']:
            if n == net and l == layer:
                L = (x2 - x1) ** 2 + (y2 - y1) ** 2 or 1e-9; t = np.clip(((X - x1) * (x2 - x1) + (Y - y1) * (y2 - y1)) / L, 0, 1); m |= np.hypot(X - x1 - t * (x2 - x1), Y - y1 - t * (y2 - y1)) <= w / 2
    return m
def pad(b, ref, *ns): return [q['bb'] for q in b['pads'] if q['ref'] == ref and (not ns or q['n'] in ns)]
