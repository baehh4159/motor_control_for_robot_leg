# Two-motor FOC driver for a one-leg robot 제조 파일

Rev A · 2026-12-30T17:09:27+00:00 · 회로 스튜디오

제작 전 검사: 의도하지 않은 합선 0, 끊긴 넷 0. 션트 감지선 넷 타이 12개(NT1~NT12)는 일부러 이은 곳입니다.

## 주문 값

| 항목 | 값 |
|---|---|
| 크기 | 100 x 90 mm |
| 층 수 | 4 |
| 두께 | 1.6 mm |
| 최소 선폭 / 규칙 간격 | 0.2 / 0.2 mm (한계 0.09 / 0.09) |
| 최소 홀 | 0.3 mm (한계 0.15), 종횡비 5.3:1 |
| 홀 | 878개 (비아 813, 슬롯 0) |
| 비아 | 솔더마스크로 덮음 |
| 실장 | 윗면 178, 아랫면 0 (SMD 165, 홀 13), 미실장 13: C51, C52, C53, C71, C72, C73, R20, R21, R22, R33, R34, R35, R36 |
| BOM | 109항목 |

## 적층

| 층 | 재료 | 두께 mm | εr | 넷 |
|---|---|---|---|---|
| 솔더마스크 | LPI | 0.02 | 3.8 |  |
| F.Cu | 구리 | 0.07 |  |  |
| 프리프레그 | FR-4 | 0.2 | 4.4 |  |
| In1.Cu | 구리 | 0.035 |  | GND |
| 코어 | FR-4 | 0.95 | 4.6 |  |
| In2.Cu | 구리 | 0.035 |  |  |
| 프리프레그 | FR-4 | 0.2 | 4.4 |  |
| B.Cu | 구리 | 0.07 |  |  |
| 솔더마스크 | LPI | 0.02 | 3.8 |  |

## 파일

- `LEG-DRV2_revA-F_Cu.gtl` 구리 L1 Top
- `LEG-DRV2_revA-In1_Cu.g1` 구리 L2 GND
- `LEG-DRV2_revA-In2_Cu.g2` 구리 L3 PWR
- `LEG-DRV2_revA-B_Cu.gbl` 구리 L4 Bottom
- `LEG-DRV2_revA-F_Mask.gts` 솔더마스크 윗면
- `LEG-DRV2_revA-B_Mask.gbs` 솔더마스크 아랫면
- `LEG-DRV2_revA-F_Paste.gtp` 솔더 페이스트 윗면
- `LEG-DRV2_revA-B_Paste.gbp` 솔더 페이스트 아랫면
- `LEG-DRV2_revA-F_Silkscreen.gto` 실크 윗면
- `LEG-DRV2_revA-B_Silkscreen.gbo` 실크 아랫면
- `LEG-DRV2_revA-Edge_Cuts.gm1` 기판 외곽
- `LEG-DRV2_revA-PTH.drl` 드릴 도금 875홀
- `LEG-DRV2_revA-NPTH.drl` 드릴 비도금 3홀
- `LEG-DRV2_revA-job.gbrjob` 거버 작업 파일 (적층, 파일 목록)
- `LEG-DRV2_revA-BOM.csv` BOM 109항목
- `LEG-DRV2_revA-BOM-DNP.csv` 미실장 부품 5항목
- `LEG-DRV2_revA-CPL.csv` 부품 좌표 178개
- `LEG-DRV2_revA-Fab.gbr` 제작 도면 (거버)
- `LEG-DRV2_revA-Fab.pdf` 제작 도면 (PDF)
- `LEG-DRV2_revA-Assembly.pdf` 조립도 (PDF)
- `LEG-DRV2_revA-F_Fab.gbr` 조립층 윗면 (거버)
- `LEG-DRV2_revA-B_Fab.gbr` 조립층 아랫면 (거버)
- `LEG-DRV2_revA-IPC356.ipc` 전기 검사 넷리스트 IPC-D-356A
- `LEG-DRV2_revA-DrillReport.rpt` 드릴 보고서

`*_gerber.zip`을 기판 제조사에, `*-BOM.csv`와 `*-CPL.csv`를 조립 업체에 보냅니다. 좌표 원점은 기판 왼쪽 아래, 단위 mm, 회전은 반시계(아랫면 부품은 아래에서 본 방향)입니다. 조립 업체의 미리보기에서 1번 핀 방향을 꼭 확인하세요. 방향이 다르면 부품 속성 CPL_ROT에 보정 각도를 넣습니다.

## 검사 결과

기준: JLCPCB (표준 FR-4, 1 oz) https://jlcpcb.com/capabilities/pcb-capabilities

생성한 거버와 드릴 파일을 다시 읽어 도통 검사: 넷 146개, 패드 724개, 넷 타이로 이은 묶음 7, 진짜 합선 0, 끊긴 넷 0 (해상도 32 µm)

- [경고] 납땜 패드 안의 비아 (7개): 납이 홀로 빠집니다. 비아를 옮기거나 수지 메움+도금(POFV) 옵션으로 주문하세요.
- [경고] 패드나 기판 끝에 걸려 잘린 글자 10개: CK 21%, MI 11%, C26 12%, C31 8%, NT1 100%, NT3 100%, NT5 100%, NT7 100% 외 2개
- [참고] 실크 글자가 작음 (14개): 최소 높이 0.6 mm (선 폭 0.108 mm), 제조사 보장 1 mm / 0.15 mm. 번질 수 있습니다.
- [참고] 주문 번호가 없는 BOM 항목 86/109개: C1 100nF, C2 1uF, C3 100nF, C4 100nF, C5 1uF, C6 2.2uF, C7 100nF, C8 100nF, C9 22uF, C10 10uF 외 76개
- [참고] 중심을 다시 계산한 부품: C43, C44, C63, C64, J1, J2, J3, J4 외 5개: 풋프린트 원점이 부품 중심이 아니어서 패드 중심을 썼습니다.
