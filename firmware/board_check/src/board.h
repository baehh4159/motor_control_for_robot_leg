/* WeAct STM32G474CEU6 core board (L, V1.0) <-> BOOSTXL-DRV8323RS.
 * The wiring table is in README.md; change both together. */
#pragma once
#include "stm32g4xx.h"
#include <stdbool.h>
#include <stdint.h>

#define SYSCLK_HZ 170000000UL

typedef enum { ISEN_A, ISEN_B, ISEN_C, VBUS_SENSE } analog_t;

bool     board_init(void);                 /* false: 8 MHz crystal failed, running from HSI */
void     board_gates_off(void);            /* DRV8323 ENABLE low, all six gate inputs low */
void     board_drv_enable(bool on);
bool     board_nfault_high(void);
void     board_led(bool on);
bool     board_key_pressed(void);
void     delay_us(uint32_t us);
void     delay_ms(uint32_t ms);
bool     drv_spi_transfer(uint16_t tx, uint16_t *rx);
bool     analog_average(analog_t ch, uint32_t samples, uint16_t *counts);
void     uart_puts(const char *s);
void     uart_put_dec(int32_t v);
void     uart_put_hex(uint32_t v, unsigned digits);
