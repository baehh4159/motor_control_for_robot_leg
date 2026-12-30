#!/usr/bin/env python3
"""진짜 KiCad 로 면을 다시 채우고 DRC 를 돌린다: python3 check/kicad_drc.py out/kicad/LEG-DRV2.kicad_pcb <결과 폴더>   (KiCad 7 이상, pcbnew 모듈 필요)
채운 판은 원본 자리에 다시 저장해, 열자마자 구리 면이 보이게 한다."""
import pcbnew, sys, collections, re, os
f, d = sys.argv[1], sys.argv[2]; b = pcbnew.LoadBoard(f); pcbnew.ZONE_FILLER(b).Fill(b.Zones()); b.BuildConnectivity(); b.Save(f)
r = os.path.join(d, 'kicad_drc.rpt'); pcbnew.WriteDRCReport(b, r, pcbnew.EDA_UNITS_MILLIMETRES, True)
print('KiCad', pcbnew.Version(), '| 면', len(b.Zones()), '| 미배선', b.GetConnectivity().GetUnconnectedCount(True), '|', dict(collections.Counter(re.findall(r'^\[(\w+)\]', open(r).read(), re.M))))
