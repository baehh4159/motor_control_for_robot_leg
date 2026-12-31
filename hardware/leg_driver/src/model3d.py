#!/usr/bin/env python3
"""부품을 얹은 보드의 3D: out/3d/LEG-DRV2_v3_step.zip 과 뷰어용 자료 out/3d/view/model.json 을 만든다.
  KICAD_3D=<kicad-packages3d 의 3dmodels 폴더> <cadquery 가 있는 python> src/model3d.py
부품 모양은 KiCad 7.0.11 의 STEP, 없는 것(XT30PW-M, MR30PW-M, TI Q5B, Infineon TDSON-8)은 제조사 도면 치수로 여기서 그린다. DNP 부품은 얹지 않는다."""
import json, os, sys, zipfile, base64, numpy as np, cadquery as cq
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); LIB = os.environ['KICAD_3D']; e = json.load(open('design/leg_driver_pcb.edm.json')); T = 1.6
C = lambda h: cq.Color(*[(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)])
YEL, GOLD, TIN, BLK = '#e8a90c', '#d9b24c', '#c9c9c4', '#26272a'
def box(x0, y0, z0, x1, y1, z1): return cq.Workplane('XY').box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))
def amass(xs, w, L, holes, hh):   # 누운 플러그: 몸통 9 mm, 핀은 뒤로 나와 아래로 꺾인다. 몸통 높이 hh, 납땜 다리 2 mm
    c = (xs[0] + xs[-1]) / 2; y0, y1 = 4.1, 13.1; z = hh / 2
    b = box(c - w / 2, y0, 0, c + w / 2, y1, hh).edges('|Y').fillet(1.1).cut(box(c - w / 2 + .9, y1 - 7, .8, c + w / 2 - .9, y1 + 1, hh - .8).edges('|Y').fillet(.7))
    for h in holes: b = b.union(cq.Workplane('XY').center(h, 10).circle(1.15).extrude(1.6)).union(box(min(h, c), 9, 0, max(h, c), 11, 1.6).cut(box(c - w / 2 + .5, 8, -1, c + w / 2 - .5, 12, 3)))
    p = None
    for x in xs:
        q = cq.Workplane('XZ', origin=(x, 12, 0)).center(0, z).circle(.85).extrude(12 - .85).union(cq.Workplane('XY', origin=(x, 0, -2)).circle(.8).extrude(2 + z)).union(cq.Workplane('XY').sphere(.85).translate((x, 0, z)))
        p = q if p is None else p.union(q)
    for h in holes: p = p.union(cq.Workplane('XY', origin=(h, 10, -2)).circle(.45).extrude(2.2))
    a = cq.Assembly(); a.add(b, name='body', color=C(YEL)); a.add(p, name='pins', color=C(GOLD)); return a
def q5b():
    a = cq.Assembly(); a.add(box(-2.95, -2.45, .05, 2.95, 2.45, 1.0).faces('>Z').edges().chamfer(.08).cut(cq.Workplane('XY', origin=(-2.3, 1.8, .95)).circle(.3).extrude(1)), name='body', color=C(BLK)); l = box(-.9, -2.2, 0, 2.95, 2.2, .06)
    for y in (1.905, .635, -.635, -1.905): l = l.union(box(-3.05, y - .2, 0, -2.4, y + .2, .25)).union(box(2.6, y - .2, 0, 3.05, y + .2, .25))
    a.add(l, name='leads', color=C(TIN)); return a
def tdson8():   # Infineon PG-TDSON-8: 데이터시트 Rev 1.0 Figure 1 의 가운데 값, 몸통 5.08 x 5.9, 높이 1.05
    a = cq.Assembly(); a.add(box(-2.95, -2.54, .05, 2.95, 2.54, 1.05).faces('>Z').edges().chamfer(.08).cut(cq.Workplane('XY', origin=(-2.3, 1.9, 1.0)).circle(.3).extrude(1)), name='body', color=C(BLK)); l = box(-1.1, -2.1, 0, 2.95, 2.1, .06)
    for y in (1.905, .635, -.635, -1.905): l = l.union(box(-3.08, y - .2, 0, -2.4, y + .2, .25)).union(box(2.6, y - .2, 0, 3.08, y + .2, .25))
    a.add(l, name='leads', color=C(TIN)); return a
def cap10():   # Rubycon 63PZK220M10X20: 지름 10, 높이 20(최대 21.5), 다리 0.6
    a = cq.Assembly(); a.add(cq.Workplane('XY', origin=(2.5, 0, .2)).circle(5).extrude(20.3).faces('>Z').edges().fillet(.8).cut(cq.Workplane('XY', origin=(2.5, 0, 1.9)).circle(5.2).circle(4.75).extrude(.7)), name='can', color=C('#3a2f5c'))
    a.add(cq.Workplane('XY', origin=(2.5, 0, 3)).circle(5.03).circle(4.9).extrude(16.5).intersect(box(6, -2.2, 0, 9, 2.2, 30)), name='minus', color=C('#d9d9e2')); a.add(cq.Workplane('XY', origin=(2.5, 0, 20.4)).circle(4).extrude(.13), name='top', color=C(TIN))
    a.add(cq.Workplane('XY', origin=(0, 0, -2.2)).pushPoints([(0, 0), (5, 0)]).circle(.3).extrude(2.5), name='leads', color=C(TIN)); return a
S = 'Capacitor_SMD/C_%s_%sMetric Resistor_SMD/R_%s_%sMetric'.split(); SZ = {'0402': '1005', '0603': '1608', '0805': '2012', '1206': '3216', '1210': '3225', '2512': '6332'}
M = {**{'C' + a: S[0] % (a, b) for a, b in SZ.items()}, **{'R' + a: S[1] % (a, b) for a, b in SZ.items()}, 'FB0603': 'Inductor_SMD/L_0603_1608Metric', 'LED0603': 'LED_SMD/LED_0603_1608Metric', 'SMB': 'Diode_SMD/D_SMB', 'SMC': 'Diode_SMD/D_SMC',
     'SOT23': 'Package_TO_SOT_SMD/SOT-23', 'SOT23-5': 'Package_TO_SOT_SMD/SOT-23-5', 'SOT23-6': 'Package_TO_SOT_SMD/SOT-23-6', 'TO-252-2': 'Package_TO_SOT_SMD/TO-252-2', 'SOIC8': 'Package_SO/SOIC-8_3.9x4.9mm_P1.27mm', 'WSON6_DRV0006A': 'Package_SON/WSON-6-1EP_2x2mm_P0.65mm_EP1x1.6mm',
     'LQFP-64_10x10mm_P0.5mm': 'Package_QFP/LQFP-64_10x10mm_P0.5mm', 'WQFN40_RTA0040B': 'Package_DFN_QFN/QFN-40-1EP_6x6mm_P0.5mm_EP4.6x4.6mm', 'XTAL3225': 'Crystal/Crystal_SMD_3225-4Pin_3.2x2.5mm', 'L_XAL6060': 'Inductor_SMD/L_Coilcraft_XAL6060-XXX'}
MADE = {'AMASS_XT30PW-M_1x02_P2.50mm_Horizontal': lambda: amass([-5, 0], 9.9, 9, [-8, 3], 5.0), 'AMASS_MR30PW-M_1x03_P3.50mm_Horizontal': lambda: amass([0, 3.5, 7], 11.5, 9, [-3, 10], 4.9), 'SON8_TI_Q5B': q5b, 'SON8_PG-TDSON-8': tdson8, 'CP_D10_P5': cap10}
NOBODY = ('NETTIE', 'SJ_OPEN', 'MountingHole'); made = {}; FACE = {}
def load(path):   # STEP 의 입체마다 색을 붙여 읽는다. KiCad 모델은 색이 입체나 면에 붙어 있다
    from OCP.STEPCAFControl import STEPCAFControl_Reader; from OCP.TDocStd import TDocStd_Document; from OCP.TCollection import TCollection_ExtendedString as X; from OCP.XCAFDoc import XCAFDoc_DocumentTool as D, XCAFDoc_ColorType as K
    from OCP.TDF import TDF_LabelSequence; from OCP.Quantity import Quantity_Color, Quantity_TOC_sRGB
    doc = TDocStd_Document(X('x')); rd = STEPCAFControl_Reader(); rd.SetColorMode(True); assert int(rd.ReadFile(path)) == 1, path; rd.Transfer(doc); st, ct = D.ShapeTool_s(doc.Main()), D.ColorTool_s(doc.Main()); q = TDF_LabelSequence(); st.GetFreeShapes(q); q0 = Quantity_Color()
    def col(s):
        for k in (K.XCAFDoc_ColorSurf, K.XCAFDoc_ColorGen):
            if ct.GetColor(s.wrapped, k, q0): return q0.Values(Quantity_TOC_sRGB)
    a = cq.Assembly(); n = 0
    for i in range(1, q.Length() + 1):
        w = cq.Shape.cast(st.GetShape_s(q.Value(i)))
        for s in w.Solids() or [w]:
            F = [(f, col(f)) for f in s.Faces()]; d0 = col(s) or col(w) or (.5, .5, .5); area = {}
            for f, c in F: area[c or d0] = area.get(c or d0, 0) + f.Area()
            m = max(area, key=area.get); a.add(s, name=f's{n}', color=cq.Color(*m))   # 입체의 색은 넓이가 가장 큰 색, 다른 색인 면은 따로 적는다
            for j, (f, c) in enumerate(F):
                if (c or d0) != m: a.addSubshape(f, name=f's{n}f{j}', color=cq.Color(*(c or d0)))
            FACE[id(a), n] = [c or d0 for _, c in F]; n += 1
    return a
def model(fp):
    if fp in made: return made[fp]
    if fp in MADE: a = MADE[fp]()
    else:
        n = M.get(fp) or e['fps'][fp]['mdl']; d, f = n.split('/'); a = load(f'{LIB}/{d}.3dshapes/{f}.step')
    made[fp] = a; return a
def parts():
    for r, p in e['parts'].items():
        if p.get('dnp') or p['fp'].startswith(NOBODY): continue
        yield r, p, p['pcb']
def loc(c):   # 아랫면 부품은 y 축으로 뒤집은 뒤 돌린다(edm.js 의 pcbPt 와 같다)
    if c.get('side') == 'B': return cq.Location((c['x'], c['y'], -T), (0, 0, 1), c.get('rot') or 0) * cq.Location((0, 0, 0), (0, 1, 0), 180)
    return cq.Location((c['x'], c['y'], 0), (0, 0, 1), c.get('rot') or 0)
def board():
    H = []
    for p in e['parts'].values():
        c = p['pcb']; a = np.radians(c.get('rot') or 0); s = -1 if c.get('side') == 'B' else 1
        for q in e['fps'][p['fp']]['pads']:
            if q.get('d'): x, y = s * q['x'], q['y']; H.append((c['x'] + x * np.cos(a) - y * np.sin(a), c['y'] + x * np.sin(a) + y * np.cos(a), q['d']))
    for h in e['board']['holes']: H.append((h['x'], h['y'], h['d']))
    b = cq.Workplane('XY', origin=(0, 0, -T)).rect(e['board']['w'], e['board']['h'], centered=False).extrude(T)
    for d in sorted({round(h[2], 3) for h in H}): b = b.cut(cq.Workplane('XY', origin=(0, 0, -T - 1)).pushPoints([h[:2] for h in H if round(h[2], 3) == d]).circle(d / 2).extrude(T + 2))
    return b, H
def mesh(shape, tol=.04, ang=.35):   # 면마다 따로 잘라 모서리가 살아 있는 삼각형
    P, I, n = [], [], 0
    for f in shape.Faces():
        v, t = f.tessellate(tol, ang)
        if t: P += [(q.x, q.y, q.z) for q in v]; I += [(a + n, b + n, c + n) for a, b, c in t]; n += len(v)
    return np.array(P), np.array(I)
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def pack(P, I): return {'n': len(P), 'p': b64((P * 200).round().astype('<i2')), 'i': b64(I.astype('<u2' if len(P) < 65536 else '<u4')), 'w': 2 if len(P) < 65536 else 4}   # 단위 5 um
def groups(a):   # 색마다 삼각형을 모은다. STEP 에서 읽은 것은 면마다 색이 다를 수 있다
    G = {}
    for k, ch in enumerate(a.children):
        o = ch.obj; s = o if isinstance(o, cq.Shape) else cq.Compound.makeCompound(o.vals()); F = s.Faces(); L = FACE.get((id(a), k)) or [ch.color.toTuple()[:3]] * len(F)
        for f, c in zip(F, L): G.setdefault('#%02x%02x%02x' % tuple(min(255, max(0, round(x * 255))) for x in c), []).append(f)
    return [{'c': c, **pack(*mesh(cq.Compound.makeCompound(L)))} for c, L in G.items()]
if __name__ == '__main__':
    b, H = board(); A = cq.Assembly(name='LEG-DRV2_v3'); A.add(b, name='PCB', color=C('#14693f')); n = 0
    for r, p, c in parts(): A.add(model(p['fp']), name=r, loc=loc(c)); n += 1
    A.export('out/3d/LEG-DRV2_v3.step'); zipfile.ZipFile('out/3d/LEG-DRV2_v3_step.zip', 'w', zipfile.ZIP_DEFLATED).write('out/3d/LEG-DRV2_v3.step', 'LEG-DRV2_v3.step'); print('부품', n, '모양', len(made), '구멍', len(H))
    L = [[r, p['fp'], p['pcb']['x'], p['pcb']['y'], p['pcb'].get('rot') or 0, 1 if p['pcb'].get('side') == 'B' else 0, p['value'], p['params'].get('MPN') or '', p['params'].get('Tmax') or '', p['params'].get('Block') or ''] for r, p, _ in parts()]
    bb = {k: (lambda q: [round(x, 2) for x in (q.xmin, q.ymin, q.zmin, q.xmax, q.ymax, q.zmax)])(a.toCompound().BoundingBox()) for k, a in made.items()}
    os.makedirs('out/3d/view', exist_ok=True); json.dump({'board': pack(*mesh(b.val())), 'models': {k: groups(a) for k, a in made.items()}, 'parts': L, 'box': bb}, open('out/3d/view/model.json', 'w'), separators=(',', ':'))
    for k, q in bb.items():   # 몸체가 풋프린트 바깥선(courtyard)을 벗어나는지
        o = e['fps'][k]['crt']; m = max(o[0] - q[0], o[1] - q[1], q[3] - o[2], q[4] - o[3]); print(f'{k[:40]:40} 높이 {q[5]:5.2f} 바닥 {q[2]:5.2f}', f'바깥선 {m:.2f} mm 넘음' if m > .05 else '')
    B = [(r, loc(c), model(p['fp']).toCompound()) for r, p, c in parts()]; B = [(r, s.moved(l)) for r, l, s in B]; bx = [s.BoundingBox() for _, s in B]; hit = []
    for i in range(len(B)):
        for j in range(i):
            p, q = bx[i], bx[j]
            if all(getattr(p, a + 'min') < getattr(q, a + 'max') - .01 and getattr(q, a + 'min') < getattr(p, a + 'max') - .01 for a in 'xyz'):
                v = sum(x.intersect(y).Volume() for x in B[i][1].Solids() for y in B[j][1].Solids())
                if v > .001: hit.append((B[i][0], B[j][0], round(v, 3)))
    print('몸체끼리 겹침', hit or 0)
