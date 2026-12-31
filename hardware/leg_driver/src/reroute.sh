#!/bin/bash
# design/place.json 의 배치를 처음부터 다시 배선한다.  bash src/reroute.sh [협상 초 130] [다듬기 초 400]
set -e; cd "$(dirname "$0")/.."; mkdir -p build
for p in placer router; do [ build/$p -nt src/$p.cpp ] || g++ -O3 -march=native -o build/$p src/$p.cpp; done
node src/layout.mjs > build/layout.log; node src/stitch.mjs; STAGE=prep node src/finish.mjs; node src/fast.mjs dump design/prepared.edm.json build/p.bin 새로
for s in 1 2 3 4; do build/router build/p.bin build/r$s.json $s 3 ${1:-130} ${2:-400} 1.1 > build/r$s.log || true & done; wait
# 협상이 끝난(넷이 겹치지 않는) 것 가운데 값이 가장 작은 것
b=$(for s in 1 2 3 4; do awk -v s=$s '/^다듬기/ { for (i = 1; i < NF; i++) if ($i == "->") print $(i + 1), s }' build/r$s.log; done | sort -n | head -1 | cut -d' ' -f2)
[ -n "$b" ] || { echo '협상이 끝난 것이 없다. 협상 시간을 늘린다'; exit 1; }
tail -qn 1 build/r?.log; echo "고른 시작값 $b"; node src/fast.mjs apply design/prepared.edm.json build/r$b.json design/optimized.edm.json
