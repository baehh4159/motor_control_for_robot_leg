/* DRV8323RS registers used here (TI datasheet SLVSDJ3D, section 8.6). */
#pragma once
#include <stdbool.h>
#include <stdint.h>

enum {
    DRV_FAULT1 = 0, DRV_VGS2, DRV_CTRL, DRV_GATE_HS, DRV_GATE_LS, DRV_OCP, DRV_CSA, DRV_REG_COUNT
};
#define DRV_CTRL_CLR_FLT   (1U << 0)
#define DRV_CSA_GAIN_MASK  (3U << 6)
#define DRV_CSA_GAIN_10    (1U << 6)
#define DRV_CSA_CAL_ALL    (7U << 2)

/* Values after power-up; the two status registers read 0 without a fault. */
static const uint16_t DRV_DEFAULTS[DRV_REG_COUNT] = { 0x000, 0x000, 0x000, 0x3FF, 0x7FF, 0x159, 0x283 };

static inline uint16_t drv_frame(bool read, unsigned addr, uint16_t data)
{
    return (uint16_t)((read ? 0x8000U : 0U) | ((addr & 0xFU) << 11) | (data & 0x7FFU));
}
