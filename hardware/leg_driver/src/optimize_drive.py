#!/usr/bin/env python3
"""FET, 게이트 전류(켤 때, 끌 때), PWM 방식을 함께 고른다.  python3 src/optimize_drive.py > check/optimize_drive.txt
손실은 fet_select.py 에 di/dt 에 따라 커지는 Qrr 과 데드타임 다이오드 손실을 더했다. 튀는 전압은 감쇠 없는 LC(고리 L, 데이터시트 Coss)에 전류 기울기를 넣은 최대값이라 실제보다 크게 나온다.
고리 L 은 배치에서 어림: 둘레 27 mm, GND 면까지 0.2 mm, 폭 4.5 mm -> 1.5 nH + FET 둘 1.2 + 션트 1.0 + 세라믹 0.9 = 4.6 nH. 나쁜 경우 8 nH. 
시험 전류가 부품마다 달라 Qgs2 는 전류의 제곱근으로 환산한다(제곱 법칙 FET). 끝의 흔들기는 데이터시트 값과 L 을 무작위로 바꿔도 순위가 남는지 본다. 실측이 아니다."""
import sys, os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, 'src')
import math, thermal as t, cooling as c
from fet_select import F
SRC = [10, 30, 60, 80, 120, 140, 170, 190, 260, 330, 370, 440, 570, 680, 820, 1000]; SNK = [20, 60, 120, 160, 240, 280, 340, 380, 520, 660, 740, 880, 1140, 1360, 1640, 2000]   # DRV8323S 표, mA
X = {'CSD19502Q5B (지금)': (14, 925, 1.2), 'ISC014N08NM6': (27, 1900, .8), 'ISC016N08NM8': (29, 2230, .95), 'ISC019N08NM7': (19.5, 1757, 1.3), 'NTMFS6H800N': (26, 760, 1), 'ISC025N08NM6': (16, 1100, .65),
     'BSC026N08NS5': (24, 840, 1.9), 'ISC031N08NM6': (13, 880, .65), 'NTMFS6H818N': (15, 440, 3), 'BSC037N08NS5': (15, 530, 1.3), 'BSC040N08NS5': (14.3, 500, 1.1)}   # Qgs nC, Coss pF(40 V), Rg
FS, LT, LW, SOFT = 20e3, 4.6e-9, 8e-9, .5; BUS = 53; LIM_T, LIM_W, LIM_DV = 64, 72, 1.5   # 보통 80 V 의 80 %, 나쁠 때 90 %, 전압 기울기 V/ns 목표(노이즈, 정한 값)
def kick(L, C, i, s): w = 1 / math.sqrt(L * C); a = w * i / s / 2; return 2 * L * s * (1 if a >= math.pi / 2 else math.sin(a))
def ev(n, V, I, ion, ioff, clamp=0):
    r, gd, g2, it, qg, qo, qr = F[n]; gs, co, rg = X[n]; pk = I * 2 ** .5; ion = min(ion, 6 / (rg + .5)); ioff = min(ioff, 4.8 / (rg + .5)); ia = pk / math.pi; C = co * 1e-12
    u = g2 * math.sqrt(pk / it) * 1e-9; u9 = g2 * math.sqrt(9 * 2 ** .5 / it) * 1e-9; son, sof = 12.73 * ion / u9, 12.73 * ioff / u9; q2 = gd * 1e-9 + u; Q = qr * 1e-9 * (son / 3e8) ** .75; k, m = (.567, 2 / 3) if clamp else (1, 1)   # 가장 낮은 상을 아래로 붙이면 한 주기의 1/3 은 스위칭이 없다
    td = 100e-9 + gs * 1e-9 / ion; P = dict(cond=I * I * r * 1.6e-3 / 2, sw=.5 * V * ia * q2 * (1 / ion + 1 / ioff) * FS * k, rr=Q * V * FS / 2 * min(1, I / 9) * m, oss=qo * 1e-9 * V * FS / 2 * m, dead=.8 * 2 * ia * 2 * td * FS / 2 * m)
    irr = math.sqrt(2 * Q * son / (1 + SOFT)); v = [max(kick(L, C, pk, sof), kick(L, C, irr, son / SOFT)) for L in (LT, LW)]
    return sum(P.values()), P, BUS + v[0], BUS + v[1], max(BUS * ion, BUS * ioff) / gd, 3 * qg * FS * 1e-6, qg / ion, v
def ok(z): return z[2] <= LIM_T and z[3] <= LIM_W and z[4] <= LIM_DV and z[5] <= 25
def best(n, V, I, clamp=0): return min((ev(n, V, I, a / 1e3, b / 1e3, clamp) + (a, b) for a in SRC for b in SNK if ok(ev(n, V, 9, a / 1e3, b / 1e3))), default=None, key=lambda z: z[0])
def row(n, z): p = z[1]; return f'{n:20} 켬 {z[8]:3} 끔 {z[9]:3} mA  ' + ' + '.join(f'{p[k]:.2f}' for k in p) + f' = {z[0]:.3f} W  최대 {z[2]:.0f} / {z[3]:.0f} V  {z[4]:.2f} V/ns  게이트 {z[6]:.0f} ns'
def temp(n, V, I, a, b, cl, k): t.loss = lambda i, v, fs=0: ev(n, v, i, a / 1e3, b / 1e3, cl)[0] if i else 0; return c.solve(I, V, 25, *k)[2]
if __name__ == '__main__':
    print(f'한계: 53 V 회생 중 최대 전압 {LIM_T} V(4.6 nH), {LIM_W} V(8 nH), {LIM_DV} V/ns 이하\n손실 = 도통 + 스위칭 + 역회복 + 출력용량 + 데드타임, FET 하나')
    B = {}
    for V, I in ((48, 9), (24, 9), (48, 4)):
        print(f'\n-- {V} V {I} A 최적 게이트 전류, 20 kHz SVPWM'); z = ev('CSD19502Q5B (지금)', V, I, .06, .12) + (60, 120); print('  기준', row('CSD19502Q5B (지금)', z))
        for z, n in sorted(((best(n, V, I), n) for n in F if best(n, V, I)), key=lambda q: q[0][0]): B[n, V, I] = z; print('      ', row(n, z))
    print('\n-- 한계를 바꾸면 48 V 9 A 1~3 위')
    for lim in ((64, 72, .7), (64, 72, 1.0), (64, 72, 1.5), (64, 72, 3), (60, 64, 1.5), (72, 76, 6)):
        LIM_T, LIM_W, LIM_DV = lim; s = sorted((best(n, 48, 9), n) for n in F if best(n, 48, 9)); print(f'  {lim}', ' | '.join(f'{n} {z[8]}/{z[9]} {z[0]:.2f} W' for z, n in s[:3]), '| 지금 FET', next((f'{z[8]}/{z[9]} {z[0]:.2f} W' for z, n in s if n.startswith('CSD')), '없음'))
    LIM_T, LIM_W, LIM_DV = 64, 72, 1.5
    print('\n-- 온도 C, 두 모터 계속, 주위 25: 보드만 / 판 / 판+방열판+팬')
    D = 'CSD19502Q5B (지금)'; a = B[D, 48, 9][8:]; w = [(D, 60, 120, 0), (D, *a, 0), (D, *a, 1)] + [(n, *B[n, 48, 9][8:], cl) for n in ('ISC019N08NM7', 'ISC025N08NM6', 'ISC031N08NM6') for cl in (0, 1)]
    for V, I in ((48, 9), (24, 9), (48, 4)):
        for n, x, y, cl in w: print(f'  {V} V {I} A {n:20} {x}/{y} {"DPWM" if cl else "SVPWM":5} {ev(n, V, I, x/1e3, y/1e3, cl)[0]*12:5.1f} W  ' + ' / '.join(f'{temp(n, V, I, x, y, cl, k):.0f}' for k in ((0, 0, 0), (1, 0, 0), (1, 1, 1))))
    import random; random.seed(1); F0, X0, L0 = dict(F), dict(X), (LT, LW); win, top3, gap, N = {}, {}, {}, 150
    for _ in range(N):
        g = lambda e: math.exp(random.gauss(0, e)); l = g(.3); LT, LW = L0[0] * l, L0[1] * l
        for n in F0: f = F0[n]; F[n] = (f[0] * g(.05), f[1] * g(.15), f[2] * g(.25), f[3], f[4], f[5] * g(.1), f[6] * g(.3)); X[n] = (X0[n][0], X0[n][1] * g(.1), X0[n][2])
        s = sorted((z[0], n) for n in F if (z := best(n, 48, 9)))
        for i, (w_, n) in enumerate(s): win[n] = win.get(n, 0) + (i == 0); top3[n] = top3.get(n, 0) + (i < 3); gap.setdefault(n, []).append(w_ / s[0][0] - 1)
    F.update(F0); X.update(X0); LT, LW = L0; print(f'\n-- 값 흔들기 {N} 번, 48 V 9 A (Rds 5, Qgd 15, Qgs2 25, Qoss 10, Qrr 30, L 30 %): 1위 / 3위 안 / 1위보다 평균 몇 % 큰가')
    for n in sorted(gap, key=lambda n: sum(gap[n])): print(f'  {n:20} {win[n]*100//N:3} % {top3[n]*100//N:4} % {100*sum(gap[n])/len(gap[n]):5.0f} %')
