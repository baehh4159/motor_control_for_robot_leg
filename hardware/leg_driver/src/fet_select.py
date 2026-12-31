#!/usr/bin/env python3
"""MOSFET 후보 비교: 도통, 스위칭, 역회복, 출력 용량 손실과 접합 온도.  python3 src/fet_select.py > check/fet_select.txt
값은 데이터시트(80 V, 5x6 mm). 뜨거울 때 저항 = 최대값 x 1.6. Qrr 은 측정 di/dt 가 제각각이라 300 A/us 로 환산한다: 두 점이 있으면 그 기울기, 한 점이면 0.75 승(어림).
Qoss 손실은 데이터시트 Qoss x V 로 잡아 thermal.py 의 700 pF 보다 엄격하다. 절대값보다 후보 사이의 차이를 본다. 실측이 아니다."""
import sys, os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, 'src')
import math, thermal as t, cooling as c
def q(a, b=None, da=100, db=1000): s = math.log(b / a) / math.log(db / da) if b else .75; return a * (300 / da) ** s
# 이름: Rds 최대 mohm, Qgd, Qgs2(시험 전류에서), 시험 전류 A, Qg 최대 nC, Qoss, Qrr@300 A/us
F = {'CSD19502Q5B (지금)': (4.1, 8.6, 4, 19, 62, 130, 275), 'ISC014N08NM6': (1.45, 15.8, 10.2, 25, 95, 159, q(65, 327)), 'ISC016N08NM8': (1.6, 15, 12, 50, 99, 147, q(162, 209, 100, 500)),
 'ISC019N08NM7': (1.9, 10.7, 7.4, 50, 78, 116, q(27)), 'NTMFS6H800N': (2.1, 16, 11, 50, 106, 116, q(82)), 'ISC025N08NM6': (2.5, 9.3, 6.7, 25, 55, 91, q(72, 302)), 'BSC026N08NS5': (2.6, 16, 9, 50, 92, 88, q(92)),
 'ISC031N08NM6': (3.1, 7.6, 5.4, 25, 44, 73, q(34, 202)), 'NTMFS6H818N': (3.7, 8, 6, 50, 58, 66, q(55)), 'BSC037N08NS5': (3.7, 10, 6, 50, 58, 56, q(36)), 'BSC040N08NS5': (4.0, 9.3, 5.7, 50, 54, 52, q(43))}
def parts(f, I, V, ig, fs=20e3):
    r, gd, gs2, it, qg, qo, qr = f; ia = I * 2 ** .5 / math.pi; qs = (gd + gs2 * min(1, I * 2 ** .5 / it)) * 1e-9
    return I * I * r * 1.6e-3 / 2, .5 * V * ia * (qs / ig + qs / (2 * ig)) * fs, qr * 1e-9 * V * fs / 2 * min(1, I / 9), qo * 1e-9 * V * fs / 2
if __name__ == '__main__':
    full = 'all' in sys.argv; base = F['CSD19502Q5B (지금)']; ig0 = .06
    print('FET 하나의 손실 W: 도통 + 스위칭 + 역회복 + 출력용량 = 합.  게이트 구동 mA 는 켤 때(끌 때는 두 배)\n')
    for V, I in ((24, 9), (48, 4), (48, 9)):
        for how in ('60 mA 그대로', '120 mA', '지금과 같은 dV/dt'):
            print(f'-- {V} V {I} A, {how}'); rows = []
            for n, f in F.items():
                ig = {'6': .06, '1': .12}.get(how[0], ig0 * f[1] / base[1]); p = parts(f, I, V, ig); rows.append((sum(p), n, p, ig, V * f[1] ** -1 * ig * 1e3 * 1e-3))
            for s, n, p, ig, sl in sorted(rows): print(f'  {n:20} {p[0]:.3f} + {p[1]:.3f} + {p[2]:.3f} + {p[3]:.3f} = {s:.3f} W   x12 = {s*12:5.1f} W   {ig*1e3:3.0f} mA {sl:.2f} V/ns')
    print('\n-- 접합 온도(C), 두 모터 계속, 주위 25 C: 보드만 / 판 / 판+방열판+팬')
    for V, I in ((24, 9), (48, 9)):
        for n in ('CSD19502Q5B (지금)', 'ISC014N08NM6', 'ISC019N08NM7', 'ISC031N08NM6', 'BSC037N08NS5'):
            for ig in (.06, .12):
                t.loss = lambda I_, V_, fs=20e3: sum(parts(F[n], I_, V_, ig)) if I_ else 0
                print(f'  {V} V {I} A {n:20} {ig*1e3:3.0f} mA  ' + ' / '.join(f'{c.solve(I, V, 25, *k)[2]:.0f}' for k in ((0, 0, 0), (1, 0, 0), (1, 1, 1))))
