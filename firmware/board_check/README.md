# 1단계: G474 ↔ DRV8323RS 배선 점검

WeAct STM32G474CEU6 보드(L, V1.0)와 BOOSTXL-DRV8323RS의 연결을 확인하는 펌웨어입니다.
**게이트 신호 6개를 계속 Low로 두므로 모터는 돌지 않습니다.** 모터는 연결하지 않고 시험하세요.

아직 실제 보드에서 돌려 보지 않았습니다. PC에서 가짜 DRV8323으로 판정 로직만 시험했습니다.

## 배선

| DRV8323RS | 신호 | G474 | G474 헤더 |
|---|---|---|---|
| J4-1 | INHA | PA8 | P1-10 |
| J4-3 | INLA | PB13 | P1-6 |
| J4-5 | INHB | PA9 | P1-11 |
| J4-7 | INLB | PB14 | P1-7 |
| J4-9 | INHC | PA10 | P1-12 |
| J4-11 | INLC | PB15 | P1-8 |
| J4-12 | SDI | PB5 | P1-20 |
| J4-14 | SDO | PC11 | P1-17 |
| J3-13 | SCLK | PC10 | P1-16 |
| J4-18 | nSCS | PB2 | P2-7 |
| J3-9 | ENABLE | PB0 | P2-9 |
| J3-15 | nFAULT | PB12 | P1-5 |
| J3-16 | ISENA | PA0 | P2-20 |
| J3-14 | ISENB | PA1 | P2-17 |
| J3-12 | ISENC | PB1 | P2-10 |
| J3-3 | VSENVM | PA2 | P2-18 |
| J3-4, J4-2 | GND | GND | P1-3, P2-3 |

- J3-1(3.3 V)은 **연결하지 마세요.** 두 보드가 각자 3.3 V를 만듭니다.
- J4-20(CAL)은 비워 둡니다. 보정은 SPI로 합니다.
- G474의 PB4, PB6은 비워 두세요. 솔더 브리지 SB3, SB4가 붙어 있으면 PA9, PA10과 이어져 있습니다.

## 다음 단계에 쓸 핀

| 용도 | 핀 |
|---|---|
| ABZ 엔코더 (HEDS-5540 등) | A PA15, B PB3 (TIM2), Z PB7. 셋 다 5 V 입력 가능 |
| AS5047P (SPI1) | SCK PA5, MISO PA6, MOSI PA7, CS PA4 |
| CAN FD | RX PB8, TX PB9. PB8은 BOOT0이라 옵션 바이트 설정이 필요 |
| 시리얼 출력 | TX PB10 (P2-5), 115200 8N1 |

## 빌드

```bash
make        # build/board_check.bin, .hex
make test   # PC에서 판정 로직 시험
```

`gcc-arm-none-eabi`와 `libnewlib-arm-none-eabi`가 필요합니다.

## 굽기 (ST-LINK 없이 USB로)

1. BOOT0 버튼을 누른 채 리셋 버튼을 눌렀다 놓고, BOOT0을 놓습니다.
2. STM32CubeProgrammer에서 USB로 연결하고 `build/board_check.hex`를 굽습니다.
3. 리셋 버튼을 누릅니다.

## 시험

1. 전원을 끈 상태에서 배선하고, VM과 GND가 합선되지 않았는지 잽니다.
2. DRV8323RS에 12 V, 전류 제한 0.3 A를 넣습니다.
3. G474를 USB로 켭니다.
4. 파란 LED(PC6)를 봅니다. 사용자 버튼을 누르면 다시 점검합니다.

| LED | 뜻 | 볼 곳 |
|---|---|---|
| 1초 간격으로 느리게 | 합격 | |
| 짧게 1번 | SPI 응답 없음 | 12 V, ENABLE, SCLK, SDO, nSCS, GND |
| 짧게 2번 | 레지스터 초깃값이 다름 | 배선 길이, SCLK, SDO 접촉 |
| 짧게 3번 | 쓰기가 안 됨 | SDI |
| 짧게 4번 | 드라이버 고장 신호 | nFAULT, 전원 전압 |
| 짧게 5번 | 전류 센서 영점 이상 | ISENA, ISENB, ISENC |

레지스터 값과 영점 전압은 시리얼로도 나옵니다. 디버거가 있으면 `g_result`를 보면 됩니다.

## 근거 자료

- [WeAct G474 보드 회로도](https://github.com/WeActStudio/WeActStudio.STM32G474CoreBoard)
- [BOOSTXL-DRV8323Rx 사용자 가이드 SLVUB01C](https://www.ti.com/lit/ug/slvub01c/slvub01c.pdf): 표 2, 표 3
- [DRV8323R 데이터시트 SLVSDJ3D](https://www.ti.com/lit/ds/symlink/drv8323r.pdf): 7.6, 8.5, 8.6
