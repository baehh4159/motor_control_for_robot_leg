# LEG-DRV2 v3: 한 다리 로봇용 2모터 FOC 드라이버

MN4004 두 개(엉덩이 M1, 무릎 M2)를 STM32G474 하나로 돌리는 보드. 100 x 90 mm, 4층, 바깥 구리 70 µm(2 oz), 안쪽 35 µm.

**아직 만들거나 재 보지 않은 설계다.** 아래 숫자는 계산과 파일 검사 결과다.

## 파일

| 무엇 | 어디 |
|---|---|
| 회로도 6장 | `docs/LEG-DRV2_schematic.pdf` |
| 전장 배선도, 부착 도면 | `docs/LEG-DRV2_wiring.pdf` |
| 부품을 얹은 3D | `out/3d/LEG-DRV2_v3_step.zip`(STEP), `docs/board_3d.png`, `docs/board_3d_cooled.png`(방열판과 팬), `docs/board_3d_heat.png`, 뷰어 `out/3d/view/` |
| 기판 그림 | `docs/board_top.png`, `board_bottom.png`, `board_routing.png`, `board_layers.png`(L1 L2 / L3 L4) |
| 제조 파일(거버, 드릴) | `out/fab/LEG-DRV2_v3_gerber.zip` |
| 조립 파일(BOM, 좌표) | `out/fab/LEG-DRV2_v3_assembly.zip` |
| 전력 흐름(거버 위에 그린 전류) | `docs/power_flow.png` |
| 설계 의도, 비아와 선 하나하나의 까닭 | `docs/intent.md`, `check/intent.csv` |
| KiCad, 알티움 | `out/kicad/`, `out/altium/` |
| 방열 구조 | `docs/3_cooling.png`(단면, 조립 순서, 살 것), `mechanical/adapter_plate.dxf`(판), `mechanical/fan_duct.stl`(인쇄할 덕트), `out/3d/LEG-DRV2_v3_cooled_step.zip`(보드까지 조립한 STEP) |
| MOSFET 비교 | `src/fet_select.py` → `check/fet_select.txt`(후보 11개의 손실과 온도) |
| 최적 조합 | `src/optimize_drive.py` → `check/optimize_drive.txt`(FET, 게이트 전류, PWM 방식을 튀는 전압과 전압 기울기 한계 안에서 탐색. 1위 ISC019N08NM7 170/280 mA, 값싼 대안 ISC025N08NM6 190/240 mA, 지금 FET 는 140/240 mA. 계산값) |
| 검사 결과 | `check/kicad_drc.rpt`, `check/thermal.txt`, `check/cooling.txt`(방열판과 팬), `check/hot.txt`(부품마다 온도 여유), `check/neck.txt` |

## 버전

| | v1.0 | v3 |
|---|---|---|
| 무엇이 다른가 | 손으로 놓고 배선한 첫 판 | 전력 길을 먼저 정하고 나머지를 맞췄다 |
| 구리에서 잃는 전력(두 모터 9 A) | 0.63 W | 0.39 W |
| Q1 → 위쪽 FET 저항, M1 / M2 | 2.16 / 1.09 mΩ | 0.61 / 0.58 mΩ |
| 션트 → J1(−) 저항, M1 / M2 | 0.51 / 0.39 mΩ | 0.28 / 0.32 mΩ |
| 모터 전류가 MCU 밑 접지에 만드는 전압(10 A), M1 / M2 | 3.43 / 2.50 mV | 0.22 / 0.33 mV |
| 스위칭 고리의 어림 인덕턴스(구리만) | 3.4~3.8 nH | 2.1~2.7 nH |
| 신호 길이(최단의 몇 배) | 2923 mm (1.16) | 2650 mm (1.15) |
| 신호 비아 | 175개 | 155개 |
| 파일 | `releases/v1.0/` | 이 폴더 |

회로도 조금 바뀌었다. 상마다 10 nF 스위칭 콘덴서와 감지선 1 nF, 드라이버마다 VDRAIN 감지선을 더했다(부품 206 → 220). 뒤에 팬 커넥터 J10 과 콘덴서 C99 를 더해 222개다.

v2 는 버렸다. 신호 길이를 줄이려고 MCU 를 브리지 쪽으로 올린 판이라 모터 전류가 MCU 밑을 지났고, 구리 손실도 0.68 W 로 v1.0 보다 컸다. 견준 그림은 `docs/power_flow_v2_v3.png`, 파일은 git 기록 1ea6b5b 에 있다.

v3 가 진 것: 신호 길이가 v2 보다 12 % 길고, 엔코더 커넥터가 모터 반대쪽이라 엔코더선이 약 10 cm 길어진다.

## 구성

XT30 → TVS → 이상 다이오드(LM74700) → VM → 벅 5 V → LDO 3.3 V. 모터마다 DRV8323S + ISC025N08NM6(80 V, 2.5 mΩ) 6개(회로도만 바꿈. 보드와 `out/` 의 제조 파일은 아직 CSD19502Q5B 이니 주문하지 말 것) + 6 mΩ 션트 3개(±23 A). 회생 제동은 52.9 V 에서 스스로 켜지고 MCU 도 켤 수 있다. 엔코더 SPI, 모터·FET 온도, CAN FD, 발 로드셀, SWD/UART.

- 입력 12~48 V. DRV8323S 의 상한은 60 V 라 그 위로는 여유가 없다.
- 상 전류 9 Arms(모터 한계). 연속 조건은 아래 발열 표를 따른다.

## 펌웨어 핀

| 기능 | M1 엉덩이 (TIM8) | M2 무릎 (TIM1) |
|---|---|---|
| INHA / B / C | PC8 / PC7 / PC6 (CH3 / 2 / 1) | PA10 / PA9 / PA8 (CH3 / 2 / 1) |
| INL (세 상 공통) | PB15 | PC10 |
| EN / nFAULT / CS | PB13 / PB12 / PB11 | PC11 / PA15 / PC12 |
| 전류 A / B / C | PA0 / PA1 / PB1 | PA2 / PC4 / PB0 |
| FET 온도 / 모터 온도 | PB2 / PB14 | PC1 / PC3 |
| 엔코더 CS | PC9 | PD2 |

공통: 엔코더 SPI1 PA5/6/7, DRV SPI3 PB3/4/5, CAN PA11/12, UART PB6/7, VBUS PC0, 발 PA4, BRAKE PB9, LED PC13/PC15, HSE 24 MHz.

**PWM 을 내기 전에 DRV8323S 를 3x PWM 모드(PWM_MODE = 01b)로 바꿔야 한다.** 켠 직후는 6x 모드다. 3x 에서는 INHx 가 PWM, INL 이 공통 켜기이고 데드타임은 DRV 가 넣는다.

모터 커넥터 핀은 1 = C, 2 = B, 3 = A 다.

## EMI · EMS

- L2 는 끊기지 않은 GND 면. 스위칭 전류 고리는 상마다 드레인과 소스를 잇는 10 nF, 그 밑의 4.7 µF + 100 nF 로 닫는다.
- L3 는 위와 오른쪽이 VM, 아래가 3.3 V. 상 구리는 모두 L1 한 층에 있다. 빠른 신호는 뒷면에서 L3 의 경계를 넘지 않는다.
- 게이트 전류를 켤 때 120 mA, 끌 때 240 mA 로 낮춰(전원을 켠 직후에는 1000/2000 mA 이니 PWM 전에 먼저 쓴다) 상 전압 기울기를 늦춘다. 상마다 RC 스너버 자리(비실장).
- 입력 TVS, CAN TVS, 엔코더·발·디버그 ESD 어레이, 엔코더 선 47 Ω, 센서 전원 비드.
- 섀시는 H1 한 곳에서 1 nF 와 1 MΩ 으로 GND 에 잇는다. 가장자리 접지 비아 약 8 mm 간격.

방사, 전도, ESD 시험은 하지 않았다.

## 발열 (계산)

두 모터가 같은 전류를 계속 낼 때 FET 접합 온도. 주위 25 °C, 정지 공기, 20 kHz.

| 상 전류 | 24 V, 판 없음 | 24 V, 알루미늄 판 | 48 V, 판 없음 | 48 V, 알루미늄 판 |
|---|---|---|---|---|
| 5 Arms | 60 °C | 53 °C | 79 °C | 69 °C |
| 7 Arms | 77 °C | 67 °C | 100 °C | 86 °C |
| 9 Arms | 98 °C | 83 °C | 126 °C | 106 °C |

`src/thermal.py` 의 2차원 어림이라 ±20 °C 는 틀릴 수 있다. 보드의 NTC 로 90 °C 부터 전류를 줄이고 110 °C 에서 멈추게 한다.

48 V 9 A 에서 보드 발열은 14.4 W 다. FET 하나의 0.83 W 가운데 도통이 0.27, 스위칭이 0.42, 역회복과 출력 용량이 0.15 W 다. 전류보다 전압과 스위칭이 크다. 게이트 전류를 올려 스위칭 시간을 반으로 줄이면 FET 접합이 126 → 107 °C 로 내려간다(대신 링잉과 노이즈가 는다. 파형을 보고 정한다).

### 방열 구조

FET → 비아 → 무른 패드 3 mm → 알루미늄 판 3 mm → 방열판 100 x 25 x 10 mm. 위쪽 끝의 40 x 40 x 10 mm 5 V 팬이 인쇄한 덕트를 거쳐 기판 위와 방열판 핀 사이로 함께 분다. 방열판은 캐리지 옆의 빈 곳에 들어간다. 팬은 J10(5 V 0.2 A)에 꽂으며 늘 돈다.

| 두 모터 연속, FET 접합 | 보드만 | + 판 | + 판, 방열판 | + 판, 방열판, 팬 |
|---|---|---|---|---|
| 24 V 9 A | 98 °C | 83 °C | 76 °C | 57 °C |
| 48 V 4 A | 70 °C | 61 °C | 57 °C | 45 °C |
| 48 V 7 A | 100 °C | 86 °C | 78 °C | 59 °C |
| 48 V 9 A | 126 °C | 106 °C | 95 °C | 70 °C |

`src/cooling.py` 의 어림이다(±20 °C). 팬은 최대 풍량의 60 % 만 흐른다고 보았다. 덕트에서 캐리지까지 1.6 mm, 기판까지 1.2 mm 이고, 3D 로 냉각 부품과 보드, 캐리지의 겹침이 없는 것을 확인했다(`src/cooler3d.py check`). 실물로 재지 않았다.

### 온도 등급

자리의 기판 온도보다 한계가 높은 부품으로 골랐다. 한계는 BOM 의 `Tmax`, 여유는 `check/hot.txt`(`python3 check/hot.py`)에 있다.

| 부품 | 전 | 지금 | 한계 |
|---|---|---|---|
| U6 | STM32G474RET6, 85 °C | STM32G474RET3 | 125 °C |
| C43 C44 C63 C64 | 등급 없음 | Rubycon 63PZK220M10X20 (하이브리드, 125 °C 4000 시간) | 125 °C |
| Y1, C28 C29 | TXC 7M-24.000MEEQ-T, 12 pF | Abracon ABM8AIG-24.000MHZ-8-2Z-T(CL 8 pF), 8.2 pF | 125 °C |
| D8 D9 D10 | 등급 없음 | Vishay TLMG1100, TLMS1100, TLMY1100. 전원 LED 가 파랑에서 노랑으로 바뀌었다 | 105 °C |
| FB1~FB4 | 등급 없음 | Murata BLM18KG601SN1D | 125 °C |

세라믹 콘덴서는 전부터 X7R, C0G(125 °C)다. X5R(85 °C)로 바꾸면 안 된다.

**남은 약점은 J4, J6, J7, J8, J10(JST PH, 85 °C)이다.** 48 V 두 모터 9 A 를 계속 흘리면 자리가 88~90 °C 로 3~5 °C 넘는다. 24 V 에서는 11 °C 넘게 남는다. 같은 2.0 mm 간격의 Molex Micro-Latch 53253 이 105 °C 지만 구멍 치수를 도면으로 확인하지 못해 바꾸지 않았다. 48 V 에서는 연속 7 A 까지만 쓴다. 방열판과 팬까지 달면 이 자리가 61 °C 로 내려가 이 제한이 없어진다.

## 검사

| 검사 | 결과 |
|---|---|
| 회로도 ERC | 오류 0, 경고 15 |
| 까닭 없는 비아와 선 (`src/audit.mjs`) | 비아 653개, 선 1247개 가운데 0 |
| 배선 | 미배선 0. 신호 길이 2650 mm(최단의 1.15배), 신호 비아 155개, 3층을 지나는 신호 없음 |
| 혼자 다시 깔면 나아지는 신호 | 0 |
| 전원 비아 하나의 최대 전류 | 1.23 A (한계 1.6 A 로 잡음) |
| 안쪽 면의 목 (`check/neck.txt`) | VM 1.9 mm, 3V3 1.3 mm. GND 는 판 모서리 0.4 mm 를 빼면 1.1 mm. 끊긴 곳 0 |
| 감지선 옆 0.3 mm 안을 나란히 가는 선 | PWM, SPI 0 mm. 모터 온도 신호가 상 감지선 옆을 1.2 mm 지난다 |
| 거버 되읽기 도통 검사 | 뜻하지 않은 합선 0, 끊김 0 |
| KiCad 7.0.11 에서 면을 다시 채운 DRC | 미배선 0. 간격 8건은 넷 타이의 GND, VM 쪽 목이 같은 넷의 면과 닿는 곳. 나머지는 실크와 풋프린트 이름 |
| KiCad, 알티움 파일 되읽기 | 부품 222, 넷 148, 핀 묶음 같음 |

v1.0 을 만들 때 거버 되읽기에서 큰 잘못을 하나 찾아 고쳤다. 션트 감지선의 넷 타이 목에 GND 면이 닿아 션트 6개가 모두 단락될 뻔했다. DRC 는 이것을 보지 못했다. 지금은 넷 타이 둘레에 채움 금지 구역이 있다. **KiCad 나 알티움에서 면을 다시 채울 때 이 구역을 지우면 안 된다.**

M1_A, M2_A 의 상 구리에 폭 지적이 있다(가장 좁은 곳 4.3 mm, 외층 9.4 A). 설계 전류가 9 A 라 그대로 두었다.

## 주문 전에 할 일

1. 커넥터(XT30PW, MR30PW, JST PH, 단자대)와 인덕터 등 풋프린트를 제조사 도면과 1:1 로 견준다. XT30PW 와 MR30PW 는 핀과 고정 구멍의 간격이 AMASS 도면과 맞는 것을 확인했고, 나머지 8종은 대조하지 않았다.
2. BOM 의 저항, 콘덴서에 주문 번호를 정한다. 세라믹은 X7R 또는 C0G 만. 63PZK220M10X20 은 재고가 드물다(납기 약 22주로 나온 곳이 있다). KEMET A7C3MW227M1JAAS013 이 같은 125 °C 다. 일반 전해로 바꾸지 않는다. 모터 하나에 9 A 를 흘리면 콘덴서 하나에 리플이 최대 약 2.9 A 걸리는데 63PZK 는 4.3 A, 105 °C 급 63YXJ220M10X20 은 1.2 A 까지다(연속 약 3.7 A 로 제한하면 쓸 수 있다).
3. 제조사의 2 oz 최소 선폭과 간격을 확인한다. 이 판은 선 0.2 mm, 간격 0.2 mm, 비아 0.3/0.56 mm.
4. 알티움에서 한 번 열어 본다. 알티움 파일은 실제 프로그램으로 열어 보지 못했다.

## 다시 만들기

`CS_ENGINE` 에 회로 스튜디오 엔진 폴더를 준다(이 저장소에는 없다).

```bash
bash src/build.sh && bash src/release.sh
```

`build.sh` 는 배치(`design/place.json`)와 신호 배선(`design/route.json`)에서 판을 조립하고 검사, 전력 흐름, 까닭 감사를 돌린다. `release.sh` 는 제조 파일, KiCad DRC, 발열, 그림을 낸다. 회로를 바꿨으면 먼저 `node src/schematic.mjs`.

| 바꿀 것 | 할 일 |
|---|---|
| 큰 전류 구리, 게이트, 전원 비아 | `src/power.mjs`. 비아마다 까닭을 함께 적는다 |
| 전력 부품의 자리 | `src/place.mjs` |
| 신호 부품의 자리 | `REF=1 node src/layout.mjs && node src/placeopt.mjs design/ref.edm.json design/place.json <시작값> <초> 90 2.2`. 시작값을 바꿔 여러 번 |
| 신호 배선 | 위의 어느 것이든 바꿨으면 `bash src/reroute.sh`. 네 시작값으로 동시에 돌려 가장 나은 것을 고른다(약 6분) |

3D 는 `KICAD_3D=<kicad-packages3d 의 3dmodels> <cadquery 가 있는 python> src/model3d.py` 와 `python3 src/heat3d.py`, 냉각 부품은 `src/cooler3d.py`(STEP, STL, 겹침 검사). 부품 모양은 KiCad 라이브러리의 것이고 XT30PW-M, MR30PW-M, Q5B, 전해 콘덴서는 도면 치수로 그렸다. DNP 부품은 없다.

재는 도구: `python3 src/dc_drop.py build/copper.json`(저항, MCU 밑 접지 전압), `python3 src/loop_l.py build/copper.json`(스위칭 고리), `node check/neck.mjs`(안쪽 면의 목).
