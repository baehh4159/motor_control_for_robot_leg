#!/bin/bash
# 조립과 감사를 마친 판에서 제조 파일, 검사 결과, 그림을 낸다.  bash src/build.sh && bash src/release.sh
set -eo pipefail; cd "$(dirname "$0")/.."; P=design/leg_driver_pcb.edm.json; mkdir -p build/img
node src/export.mjs > build/export.log; grep '되읽기\|다시 읽음' build/export.log | cut -c1-200
(python3 check/kicad_drc.py out/kicad/LEG-DRV2.kicad_pcb check > build/kicad.log) & (python3 src/thermal.py > check/thermal.txt) & (python3 src/cooling.py > check/cooling.txt) & (python3 check/hot.py > check/hot.txt) & (node check/neck.mjs > check/neck.txt) &
(node src/flow_gerber.mjs $P build/gerber.json build/gerber > /dev/null; node src/flow_draw.mjs docs/power_flow.png 38 v3=build/gerber.json=build/flow.json) & wait
cat build/kicad.log
TAG=_all node src/render.mjs $P build/img pcb 1.8 & for l in F In1 In2 B; do TAG=_$l node src/render.mjs $P build/img pcb 1.2 "" $l.Cu & done; node src/view.mjs & node src/wiring.mjs & TAG=_hd node src/render.mjs $P build/img sch 2 & wait
python3 - <<'PY'
import glob; from PIL import Image
I=[Image.open(f'build/img/pcb_{l}.png').convert('RGB') for l in ('F','In1','In2','B')]; w,h=I[0].size; g=20; o=Image.new('RGB',(2*w+g,2*h+g),(11,15,17))
for i,q in enumerate(I): o.paste(q,((i%2)*(w+g),(i//2)*(h+g)))
S=[Image.open(f).convert('RGB') for f in sorted(glob.glob('build/img/0*_hd.png'))]; assert len(S)==6; S[0].save('docs/LEG-DRV2_schematic.pdf',save_all=True,append_images=S[1:],resolution=220)
o.save('docs/board_layers.png',optimize=True); Image.open('build/img/pcb_all.png').convert('RGB').save('docs/board_routing.png',optimize=True)
PY
cd out/fab && rm -f *.g[tbm]* *.g1 *.g2 *.gbr *.gbrjob *.drl *.ipc *.rpt view_*.svg && ls
