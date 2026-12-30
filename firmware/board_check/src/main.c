/* Step 1: check the wiring between the STM32G474 board and the BOOSTXL-DRV8323RS.
 * All six gate inputs stay low, so the motor never turns. Results go to the LED,
 * to USART3 (PB10, 115200 8N1) and to g_result for a debugger. */
#include "board.h"
#include "drv8323.h"

typedef enum {
    CHECK_PASS = 0,
    CHECK_NO_SPI = 1,       /* no answer: every register reads all ones or all zeros */
    CHECK_BAD_DEFAULTS = 2, /* an answer, but not the DRV8323RS power-up values */
    CHECK_BAD_WRITE = 3,    /* a written value did not read back */
    CHECK_FAULT = 4,        /* nFAULT low or a fault bit set */
    CHECK_BAD_OFFSET = 5,   /* a current sense output is not near half scale */
} check_t;

typedef struct {
    check_t  status;
    bool     crystal_ok;
    bool     nfault_high;
    uint16_t reg[DRV_REG_COUNT];
    uint16_t offset[3];     /* ADC counts at zero current, phases A, B, C */
    uint16_t vbus;          /* ADC counts */
} result_t;

volatile result_t g_result;

#define OFFSET_NOMINAL 2048
#define OFFSET_LIMIT   200   /* about 160 mV; allows for different 3.3 V supplies */

static uint16_t reg_read(unsigned addr)
{
    uint16_t rx = 0;
    drv_spi_transfer(drv_frame(true, addr, 0), &rx);
    return rx & 0x7FF;
}
static void reg_write(unsigned addr, uint16_t data)
{
    uint16_t rx;
    drv_spi_transfer(drv_frame(false, addr, data), &rx);
}

static check_t check(result_t *r)
{
    board_gates_off();
    delay_ms(5);                        /* long enough to sleep, so registers reset */
    board_drv_enable(true);
    delay_ms(5);                        /* datasheet: ready within 1 ms */
    reg_write(DRV_CTRL, DRV_CTRL_CLR_FLT);
    delay_ms(1);

    bool all_ones = true, all_zeros = true, defaults = true;
    for (unsigned a = 0; a < DRV_REG_COUNT; a++) {
        r->reg[a] = reg_read(a);
        all_ones  &= r->reg[a] == 0x7FF;
        all_zeros &= r->reg[a] == 0;
        if (a >= DRV_CTRL) defaults &= r->reg[a] == DRV_DEFAULTS[a];
    }
    r->nfault_high = board_nfault_high();
    analog_average(VBUS_SENSE, 256, &r->vbus);
    if (all_ones || all_zeros) return CHECK_NO_SPI;
    if (!defaults) return CHECK_BAD_DEFAULTS;

    uint16_t trial = (DRV_DEFAULTS[DRV_CSA] & ~DRV_CSA_GAIN_MASK) | DRV_CSA_GAIN_10;
    reg_write(DRV_CSA, trial);
    bool wrote = reg_read(DRV_CSA) == trial;
    reg_write(DRV_CSA, DRV_DEFAULTS[DRV_CSA]);
    if (!wrote || reg_read(DRV_CSA) != DRV_DEFAULTS[DRV_CSA]) return CHECK_BAD_WRITE;

    if (!r->nfault_high || r->reg[DRV_FAULT1] || r->reg[DRV_VGS2]) return CHECK_FAULT;

    reg_write(DRV_CSA, DRV_DEFAULTS[DRV_CSA] | DRV_CSA_CAL_ALL);
    delay_ms(1);
    bool centred = true;
    for (unsigned p = 0; p < 3; p++) {
        bool ok = analog_average((analog_t)p, 1024, &r->offset[p]);
        int32_t error = (int32_t)r->offset[p] - OFFSET_NOMINAL;
        centred &= ok && error > -OFFSET_LIMIT && error < OFFSET_LIMIT;
    }
    reg_write(DRV_CSA, DRV_DEFAULTS[DRV_CSA]);
    return centred ? CHECK_PASS : CHECK_BAD_OFFSET;
}

static int32_t millivolts(uint16_t counts) { return ((int32_t)counts * 3300 + 2048) / 4096; }

static void report(const result_t *r)
{
    static const char *const text[] = {
        "PASS", "FAIL 1: no SPI answer", "FAIL 2: unexpected register defaults",
        "FAIL 3: register write failed", "FAIL 4: driver fault", "FAIL 5: current sense offset",
    };
    uart_puts("\nDRV8323RS check: ");
    uart_puts(text[r->status]);
    uart_puts(r->crystal_ok ? "\nclock: 8 MHz crystal\n" : "\nclock: internal RC (crystal failed)\n");
    for (unsigned a = 0; a < DRV_REG_COUNT; a++) {
        uart_puts("reg ");
        uart_put_hex(a, 2);
        uart_puts(" = ");
        uart_put_hex(r->reg[a], 3);
        uart_puts(" expected ");
        uart_put_hex(DRV_DEFAULTS[a], 3);
        uart_puts("\n");
    }
    uart_puts(r->nfault_high ? "nFAULT high\n" : "nFAULT LOW\n");
    for (unsigned p = 0; p < 3; p++) {
        uart_puts("ISEN");
        uart_puts((const char *[]){ "A ", "B ", "C " }[p]);
        uart_put_dec(millivolts(r->offset[p]));
        uart_puts(" mV\n");
    }
    uart_puts("VSENVM pin ");
    uart_put_dec(millivolts(r->vbus));
    uart_puts(" mV\n");
}

static bool wait_or_key(uint32_t ms)
{
    while (ms--) {
        if (board_key_pressed()) return true;
        delay_ms(1);
    }
    return false;
}

/* PASS: 1 s on, 1 s off. FAIL n: n short blinks, then a pause. Returns on the user key. */
static void blink_until_key(check_t status)
{
    for (;;) {
        unsigned n = status == CHECK_PASS ? 1 : (unsigned)status;
        uint32_t t = status == CHECK_PASS ? 1000 : 150;
        while (n--) {
            board_led(true);
            if (wait_or_key(t)) return;
            board_led(false);
            if (wait_or_key(t)) return;
        }
        if (status != CHECK_PASS && wait_or_key(1500)) return;
    }
}

int main(void)
{
    bool crystal_ok = board_init();
    for (;;) {
        result_t r = { .crystal_ok = crystal_ok };
        r.status = check(&r);
        board_gates_off();
        g_result = r;
        report(&r);
        blink_until_key(r.status);
        board_led(false);
        delay_ms(50);
        while (board_key_pressed()) { }
        delay_ms(50);
    }
}
