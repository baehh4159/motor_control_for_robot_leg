#!/usr/bin/env python3
"""방열판, 판, 팬 덕트의 3D 와 가공 파일.  KICAD_3D=... <cadquery 가 있는 python> src/cooler3d.py
좌표는 기판과 같다: x, y 는 기판 왼쪽 아래, z = 0 은 기판 윗면(부품이 위). 캐리지 옆면은 z = -13.6, y 30~60 (사용자의 3D 조립에서 가져온 치수)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from model3d import *
PT, PB = -4.6, -7.6; CAR = -13.6; FY = 68; FZ = 10; FX = 114      # 판 윗면/아랫면, 캐리지 면, 팬 가운데 y z, 팬이 닿는 면 x
EAR = [(106, 40), (106, 96)]; SINK = [(8, 74.5), (92, 74.5)]; OUT = [(0, 0), (100, 0), (100, 34), (112, 34), (112, 45.5), (100.6, 45.5), (100.6, 90.5), (112, 90.5), (112, 102), (88, 102), (88, 90), (0, 90)]
def wp(z): return cq.Workplane('XY', origin=(0, 0, z))
def plate():
    b = wp(PB).polyline(OUT).close().extrude(3).edges('|Z').fillet(.6)
    b = b.cut(wp(PB - 1).pushPoints([(4, 4), (96, 4), (4, 86), (96, 86)] + EAR + SINK).circle(1.25).extrude(5)).cut(wp(PB - 1).pushPoints([(x, y) for x in (25, 75) for y in (33, 57)]).circle(1.7).extrude(5))
    for x in (25, 75):
        for y in (33, 57): b = b.cut(cq.Workplane('XY', origin=(x, y, PT - 1.65)).circle(1.6).workplane(offset=1.66).circle(3.25).loft())
    return b
def sink():   # 100 x 25 x 10 mm 압출 방열판(흔한 규격). 바닥 3, 핀 1 mm 여덟 장
    z = PB - .1; b = box(0, 62, z - 3, 100, 87, z)
    for i in range(8): y = 62 + i * 24 / 7; b = b.union(box(0, y, z - 10, 100, y + 1, z - 3))
    for x, y in SINK: b = b.cut(cq.Workplane('XY', origin=(x, y, z - 11)).circle(3).extrude(8)).cut(cq.Workplane('XY', origin=(x, y, z - 4)).circle(1.7).extrude(5))
    return b
def fan():
    b = box(FX, FY - 20, FZ - 20, FX + 10, FY + 20, FZ + 20).edges('|X').fillet(3); yz = lambda x: cq.Workplane('YZ', origin=(x, FY, FZ)); b = b.cut(yz(FX - 1).circle(19).extrude(12)).cut(yz(FX - 1).rect(32, 32, forConstruction=True).vertices().circle(1.6).extrude(12)); b = b.union(yz(FX).circle(12).extrude(9.5))
    for i in range(3): b = b.union(box(FX, FY - .8, FZ + 11, FX + 1.6, FY + .8, FZ + 19.5).rotate((0, FY, FZ), (1, FY, FZ), 60 + 120 * i))
    r = None
    for i in range(7): q = box(FX + 2.5, FY - 5, FZ + 11, FX + 3.7, FY + 5, FZ + 18).rotate((FX + 3, FY, FZ), (FX + 3, FY, FZ + 1), 35).intersect(cq.Workplane('YZ', origin=(FX + 1.8, FY, FZ)).circle(18.2).extrude(7)).rotate((0, FY, FZ), (1, FY, FZ), i * 360 / 7); r = q if r is None else r.union(q)
    return b, r
def loft(x0, a, x1, b):   # (y0, z0, y1, z1) 네모에서 네모로
    f = lambda x, r: cq.Wire.makePolygon([cq.Vector(x, r[0], r[1]), cq.Vector(x, r[2], r[1]), cq.Vector(x, r[2], r[3]), cq.Vector(x, r[0], r[3])], close=True); return cq.Workplane(obj=cq.Solid.makeLoft([f(x0, a), f(x1, b)], True))
def duct():   # 팬 바람을 셋으로 나눈다: 기판 위 14 mm, 기판과 판 사이, 판 뒤의 핀 사이
    Y0, Y1 = FY - 20, FY + 20; X0 = 101.2; w = 1.8; low = -18.1
    o = loft(X0, (Y0 - w, -11.8, Y1 + w, 14 + w), FX - 3, (Y0 - w, -11.8, Y1 + w, FZ + 20 + w)).union(box(FX - 3, Y0 - w, -11.8, FX, Y1 + w, FZ + 20 + w)).union(loft(X0, (61.6, low - w, Y1 + w, -11), FX - 3, (61.6, -11.8, Y1 + w, -11)))
    i = loft(X0 - .01, (Y0, -10, Y1, 14), FX - 3, (Y0, -10, Y1, FZ + 20)).union(loft(X0 - .01, (63.4, low, Y1, -9.9), FX - 3.2, (63.4, -10, Y1, -9.9)))
    b = o.cut(i).cut(cq.Workplane('YZ', origin=(FX - 4, FY, FZ)).circle(19).extrude(6))
    for sy in (-16, 16):
        for sz in (-16, 16): b = b.union(cq.Workplane('YZ', origin=(FX - 7, FY + sy, FZ + sz)).circle(3.6).extrude(7).intersect(box(X0, Y0 - w, -11.8, FX, Y1 + w, FZ + 20 + w))).cut(cq.Workplane('YZ', origin=(FX - 6.2, FY + sy, FZ + sz)).circle(1.25).extrude(8))
    for y0, y1, (ex, ey) in ((35, Y0 - w + .5, EAR[0]), (Y1 + w - .5, 101, EAR[1])): b = b.union(box(X0, y0, PT, FX, y1, PT + 4)).cut(cq.Workplane('XY', origin=(ex, ey, PT - 1)).circle(1.7).extrude(8))
    return b
def screw(x, y, z, l, up=1): return cq.Workplane('XY', origin=(x, y, z)).circle(2.75).extrude(1.65 * up).union(cq.Workplane('XY', origin=(x, y, z)).circle(1.48).extrude(-l * up))
def items():
    f, r = fan(); S = [('알루미늄 판', plate(), '#b9bec6'), ('방열판 100x25x10', sink(), '#7e8794'), ('열전도 테이프', box(0, 62, PB - .1, 100, 87, PB).cut(wp(PB - 1).pushPoints(SINK).circle(1.7).extrude(2)), '#f0f0f0'), ('방열 패드', box(4, 51, PT, 96, 69, -T), '#e58fb0'),
         ('팬 덕트', duct(), '#e8e4da'), ('팬 40x40x10', f, '#2f3136'), ('팬 날개', r, '#8a5a3c')]
    for i, (x, y) in enumerate([(4, 4), (96, 4), (4, 86), (96, 86)]): S += [(f'스페이서{i + 1}', wp(PT).pushPoints([(x, y)]).circle(2.75).circle(1.6).extrude(3), '#d8b24a'), (f'나사{i + 1}', screw(x, y, 0, 7), '#54585f')]
    for i, (x, y) in enumerate(EAR): S.append((f'덕트 나사{i + 1}', screw(x, y, PT + 4, 6.8), '#54585f'))
    for i, (x, y) in enumerate(SINK): S.append((f'방열판 나사{i + 1}', screw(x, y, PB - 3.1, 5.8, -1), '#54585f'))
    return S
if __name__ == '__main__':
    S = items(); b, _ = board(); job = sys.argv[1:] or ['step', 'check']   # 둘을 따로 돌리면 빠르다
    if 'step' in job:
        asm = cq.Assembly(name='LEG-DRV2_v3_cooled'); asm.add(b, name='PCB', color=C('#14693f'))
        for r, p, c in parts(): asm.add(model(p['fp']), name=r, loc=loc(c))
        for n, s, c in S: asm.add(s, name=n, color=C(c))
        asm.export('out/3d/LEG-DRV2_v3_cooled.step'); zipfile.ZipFile('out/3d/LEG-DRV2_v3_cooled_step.zip', 'w', zipfile.ZIP_DEFLATED).write('out/3d/LEG-DRV2_v3_cooled.step', 'LEG-DRV2_v3_cooled.step')
        D = duct(); os.makedirs('mechanical', exist_ok=True); cq.exporters.export(D, 'mechanical/fan_duct.step'); cq.exporters.export(D.rotate((0, 0, 0), (0, 1, 0), 90), 'mechanical/fan_duct.stl', tolerance=.05, angularTolerance=.2)
        print('덕트 입체', D.solids().size(), '유효', D.val().isValid(), '부피 cm3', round(D.val().Volume() / 1000, 1)); dens = {'알루미늄 판': 2.7, '방열판 100x25x10': 2.7, '팬 덕트': 1.27, '방열 패드': 2.8}
        print('무게 g', {n: round(s.val().Volume() / 1000 * dens[n]) for n, s, _ in S if n in dens})
        json.dump([{'n': n, 'c': c, **pack(*mesh(cq.Compound.makeCompound(s.vals()), .06, .3))} for n, s, c in S], open('out/3d/view/cooler.json', 'w'), separators=(',', ':'))
    if 'check' in job:
        # 간섭: 냉각 부품끼리, 기판과 부품, 플러그, 캐리지
        U = [(n, s.val()) for n, s, _ in S]; E = [('기판', b.val())] + [(r, model(p['fp']).toCompound().moved(loc(c))) for r, p, c in parts()]
        E += [('캐리지', box(-25, 30, CAR - 150, 155, 60, CAR).val()), ('모터 전원 플러그와 선', box(10, 90.2, 0, 87, 125, 12).val())] + [('캐리지 기둥', wp(CAR).pushPoints([(x, y) for x in (25, 75) for y in (33, 57)]).circle(3).extrude(6).val())]
        bx = lambda s: s.BoundingBox(); hit = []
        for i, (n, s) in enumerate(U):
            for m, u in U[:i] + E:
                p, q = bx(s), bx(u)
                if all(getattr(p, a + 'min') < getattr(q, a + 'max') - .01 and getattr(q, a + 'min') < getattr(p, a + 'max') - .01 for a in 'xyz'):
                    v = sum(k.Volume() for x in s.Solids() for y in u.Solids() for k in [x.intersect(y)] if k)
                    if v > .01 and not ('나사' in n and m == '알루미늄 판') and (n, m) != ('팬 날개', '팬 40x40x10'): hit.append((n, m, round(v, 2)))   # 나사산과 팬 날개의 뿌리는 뺀다
        print('겹침', hit or 0); d = dict(U); print('덕트에서 캐리지까지', round(d['팬 덕트'].distance(E[-3][1]), 2), '팬에서 캐리지까지', round(d['팬 40x40x10'].distance(E[-3][1]), 2), '덕트에서 부품까지', min((round(d['팬 덕트'].distance(u), 2), m) for m, u in E if m != '캐리지' and bx(u).xmax > 92), '방열판에서 기둥까지', round(d['방열판 100x25x10'].distance(E[-1][1]), 2))
