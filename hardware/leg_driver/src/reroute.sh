#!/bin/bash
# src/hand.mjs 에 없는 넷을 배선기로 이어 design/route.json 을 만든다. 지금은 모든 넷을 손으로 그려서 쓸 일이 없다. 넷 하나를 HAND 에서 지우고 돌리면 배선기의 답과 견줄 수 있다.  bash src/reroute.sh [협상 초 150] [다듬기 초 150] [비아 하나의 값 mm 5]
set -e; cd "$(dirname "$0")/.."; mkdir -p build
for p in placer router; do [ build/$p -nt src/$p.cpp ] || g++ -O3 -march=native -o build/$p src/$p.cpp; done
node src/layout.mjs > build/layout.log; node src/stitch.mjs; STAGE=prep node src/finish.mjs; node src/fast.mjs dump design/prepared.edm.json build/p.bin 새로
for s in 1 2 3 4; do build/router build/p.bin build/r$s.json $s 3 ${1:-150} ${2:-150} 1.1 ${3:-5} > build/r$s.log || true & done; wait
# 협상이 끝난(넷이 겹치지 않는) 것 가운데 값이 가장 작은 것
b=$(for s in 1 2 3 4; do awk -v s=$s '/^다듬기/ { for (i = 1; i < NF; i++) if ($i == "->") print $(i + 1), s }' build/r$s.log; done | sort -n | head -1 | cut -d' ' -f2)
[ -n "$b" ] || { echo '협상이 끝난 것이 없다. 협상 시간을 늘린다'; exit 1; }
tail -qn 1 build/r?.log; echo "고른 시작값 $b"; cp build/r$b.json design/route.json; bash src/build.sh
