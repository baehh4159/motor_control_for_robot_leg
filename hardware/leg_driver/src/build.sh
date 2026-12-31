#!/bin/bash
# design/place.json(배치), src/power.mjs(전력 구리), src/hand.mjs(손으로 그린 신호 배선)에서 판을 조립하고 검사와 감사까지 한다. design/route.json 은 배선기가 채운 나머지인데 지금은 비어 있다.  bash src/build.sh
set -eo pipefail; cd "$(dirname "$0")/.."; mkdir -p build; [ build/router -nt src/router.cpp ] || g++ -O3 -march=native -o build/router src/router.cpp
P=design/leg_driver_pcb.edm.json; node src/layout.mjs > build/layout.log; node src/stitch.mjs; STAGE=prep node src/finish.mjs; node src/fast.mjs apply design/prepared.edm.json design/route.json design/optimized.edm.json; node src/finish.mjs
node src/check.mjs $P > build/check.log & (node src/fast.mjs dump $P build/aud.bin 이어서 > /dev/null; build/router build/aud.bin build/aud_r.json 1 3 0 0 1 5 design/route_audit.json) & (node src/dump_copper.mjs $P build/copper.json; Y0=0 JOBS=1 python3 src/flow.py build/copper.json build/flow.json > build/flow.log) & wait
grep -v "^ " build/check.log; tail -n1 build/flow.log; node src/audit.mjs
