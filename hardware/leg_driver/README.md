# LEG-DRV2 v2: 한 다리 로봇용 2모터 FOC 드라이버

MN4004 두 개(엉덩이 M1, 무릎 M2)를 STM32G474 하나로 돌리는 보드. 100 x 90 mm, 4층, 바깥 구리 70 µm(2 oz), 안쪽 35 µm.

**아직 만들거나 재 보지 않은 설계다.** 아래 숫자는 계산과 파일 검사 결과다.

## 파일

| 무엇 | 어디 |
|---|---|
| 회로도 6장 | `docs/LEG-DRV2_schematic.pdf` |
| 전장 배선도, 부착 도면 | `docs/LEG-DRV2_wiring.pdf` |
| 기판 그림 | `docs/board_top.png`, `board_bottom.png`, `board_routing.png`, `board_layers.png`(L1 L2 / L3 L4) |
| 제조 파일(거버, 드릴) | `out/fab/LEG-DRV2_v2_gerber.zip` |
| 조립 파일(BOM, 좌표) | `out/fab/LEG-DRV2_v2_assembly.zip` |
| KiCad, 알티움 | `out/kicad/`, `out/altium/` |
| 알루미늄 판 | `mechanical/adapter_plate.dxf` |
| 검사 결과 | `check/kicad_drc.rpt`, `check/thermal.txt` |

## 버전

| | v1.0 | v2 |
|---|---|---|
| 무엇이 다른가 | 손으로 놓고 배선한 첫 판 | 회로는 같다. 부품을 옮겨 배선을 줄였다 |
| 신호 길이(최단의 몇 배) | 2923 mm (1.16) | 2375 mm (1.16) |
| 신호 비아 | 175개 | 173개 |
| 뒷면을 지나는 신호 | 1313 mm | 1090 mm |
| ADC 기준 콘덴서에서 핀까지 | 3.1~3.2 mm | 3.3~3.4 mm |
| 모터 전류가 MCU 밑 접지에 만드는 전압(10 A) | 3.4 mV | 0.8 mV |
| VM 저항, Q1 에서 M1 FET 까지 | 2.2 mΩ | 2.6 mΩ |
| 파일 | `releases/v1.0/` | 이 폴더 |

v2 가 진 것도 있다. MCU 가 브리지 쪽으로 올라가 VM 면이 좁아졌고, 48 V 9 A 를 계속 낼 때 MCU 자리의 기판이 알루미늄 판이 있으면 3 °C, 없으면 6 °C 더 뜨겁다.

## 구성

XT30 → TVS → 이상 다이오드(LM74700) → VM → 벅 5 V → LDO 3.3 V. 모터마다 DRV8323S + CSD19502Q5B(80 V) 6개 + 6 mΩ 션트 3개(±23 A). 회생 제동은 52.9 V 에서 스스로 켜지고 MCU 도 켤 수 있다. 엔코더 SPI, 모터·FET 온도, CAN FD, 발 로드셀, SWD/UART.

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

- L2 는 끊기지 않은 GND 면. 스위칭 전류 고리는 FET 옆 4.7 µF + 100 nF 로 닫는다.
- L3 는 브리지 밑 VM 면, 로직 밑 3.3 V 면. 상 구리는 L1 에 모으고 B 상만 뒷면을 거친다.
- 게이트 전류를 60 mA 로 낮춰 상 전압 기울기를 늦춘다. 상마다 RC 스너버 자리(비실장).
- 입력 TVS, CAN TVS, 엔코더·발·디버그 ESD 어레이, 엔코더 선 47 Ω, 센서 전원 비드.
- 섀시는 H1 한 곳에서 1 nF 와 1 MΩ 으로 GND 에 잇는다. 가장자리 접지 비아 약 5 mm 간격.

방사, 전도, ESD 시험은 하지 않았다.

## 발열 (계산)

두 모터가 같은 전류를 계속 낼 때 FET 접합 온도. 주위 25 °C, 정지 공기, 20 kHz.

| 상 전류 | 24 V, 판 없음 | 24 V, 알루미늄 판 | 48 V, 판 없음 | 48 V, 알루미늄 판 |
|---|---|---|---|---|
| 5 Arms | 60 °C | 54 °C | 80 °C | 69 °C |
| 7 Arms | 77 °C | 67 °C | 101 °C | 86 °C |
| 9 Arms | 98 °C | 83 °C | 127 °C | 106 °C |

`src/thermal.py` 의 2차원 어림이라 ±20 °C 는 틀릴 수 있다. STM32G474RET6 은 주위 85 °C 까지라 48 V 에서 두 모터에 9 A 를 계속 흘리면 MCU 가 먼저 한계를 넘는다(기판이 약 99 °C). 이 조건은 짧게만 쓴다. 보드의 NTC 로 90 °C 부터 전류를 줄이고 110 °C 에서 멈추게 한다.

## 검사

| 검사 | 결과 |
|---|---|
| 회로도 ERC | 오류 0, 경고 15 |
| 배선 | 미배선 0. 신호 길이 2375 mm(최단의 1.16배), 신호 비아 173개, 3층을 지나는 신호 없음 |
| 안쪽 면의 목 (`check/neck.mjs`) | GND 0.9 mm, VM 1.0 mm, 5V 0.9 mm. 3V3 비아 3개는 따로 떨어진 섬이고 바깥층 선으로 이어진다 |
| 감지선 옆 0.3 mm 안을 나란히 가는 PWM, SPI | 0 mm |
| 거버 되읽기 도통 검사 | 뜻하지 않은 합선 0, 끊김 0 |
| KiCad 7.0.11 에서 면을 다시 채운 DRC | 미배선 0. 간격 6건은 넷 타이의 GND 쪽 목과 GND 면이 닿는 곳(같은 넷). 나머지는 실크 |
| KiCad, 알티움 파일 되읽기 | 부품 206, 넷 146, 핀 묶음 같음 |

거버 되읽기에서 큰 잘못을 하나 찾아 고쳤다. 션트 감지선의 넷 타이 목에 GND 면이 닿아 션트 6개가 모두 단락될 뻔했다. DRC 는 이것을 보지 못했다. 지금은 넷 타이 둘레에 채움 금지 구역이 있다. **KiCad 나 알티움에서 면을 다시 채울 때 이 구역을 지우면 안 된다.**

VM 면의 전류 폭 지적 1건(7.9 A)은 제동 저항으로 가는 가지다. 그 길의 전류는 5.3 A 라 그대로 두었다.

## 주문 전에 할 일

1. 커넥터(XT30PW, MR30PW, JST PH, 단자대)와 인덕터 등 풋프린트를 제조사 도면과 1:1 로 견준다. 9종은 데이터시트와 대조하지 않았다.
2. BOM 의 저항, 콘덴서에 주문 번호를 정한다. 전해 콘덴서는 지름 10 mm, 리드 간격 5 mm, 63 V, 저 ESR.
3. 제조사의 2 oz 최소 선폭과 간격을 확인한다. 이 판은 선 0.2 mm, 간격 0.2 mm, 비아 0.3/0.56 mm.
4. 패드에 구멍이 걸친 비아 4개(U7, U8, C49, C69)는 납을 조금 더 준다.
5. 알티움에서 한 번 열어 본다. 알티움 파일은 실제 프로그램으로 열어 보지 못했다.

## 다시 만들기

`CS_ENGINE` 에 회로 스튜디오 엔진 폴더를 준다(이 저장소에는 없다).

```bash
node src/schematic.mjs && node src/layout.mjs && node src/finish.mjs && node src/export.mjs && python3 check/kicad_drc.py out/kicad/LEG-DRV2.kicad_pcb check
```

`finish.mjs` 는 다듬은 배선 `design/optimized.edm.json` 에서 시작한다. 부품을 옮길 때만 아래를 쓴다.

1. `REF=1 node src/layout.mjs && node src/placeopt.mjs design/ref.edm.json design/place.json <시작값> <초> 90`: 배치를 담금질로 찾는다. 함께 움직이는 묶음과 끌림은 `src/units.mjs` 에 있다. 시작값을 바꿔 여러 번 돌린다
2. `bash src/reroute.sh <협상 초> <다듬기 초>`: 전원 비아부터 다시 깔고, 네 시작값으로 동시에 배선해 가장 나은 것을 `design/optimized.edm.json` 으로 둔다
3. `node check/neck.mjs`: 비아가 안쪽 전원 면을 자르지 않았는지 본다
4. `node src/dump_copper.mjs <판> <구리.json> && python3 src/dc_drop.py <구리.json>`: 전원과 접지의 저항, MCU 밑 접지 전압을 잰다
