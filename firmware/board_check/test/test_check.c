/* Host test: runs check() from main.c against a simulated DRV8323RS. */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#define main firmware_main
#include "../src/main.c"
#undef main

static struct {
    uint16_t reg[DRV_REG_COUNT], offset[3];
    bool enabled, powered, nfault, sdo_stuck_low, ignore_writes, gates_low;
} sim;

static void sim_reset(void)
{
    memset(&sim, 0, sizeof sim);
    sim.powered = sim.nfault = true;
    for (int i = 0; i < 3; i++) sim.offset[i] = 2048;
    memcpy(sim.reg, DRV_DEFAULTS, sizeof sim.reg);
}
bool drv_spi_transfer(uint16_t tx, uint16_t *rx)
{
    unsigned a = (tx >> 11) & 0xF;
    if (sim.sdo_stuck_low) { *rx = 0; return true; }
    if (!sim.powered || !sim.enabled) { *rx = 0xFFFF; return true; }
    assert(a < DRV_REG_COUNT);
    *rx = 0xF800 | sim.reg[a];                          /* top five bits are "don't care" */
    if (!(tx & 0x8000) && !sim.ignore_writes) {
        assert(a >= DRV_CTRL);                          /* never write a status register */
        sim.reg[a] = a == DRV_CTRL ? (tx & 0x7FE) : (tx & 0x7FF);   /* CLR_FLT clears itself */
    }
    return true;
}
bool analog_average(analog_t ch, uint32_t n, uint16_t *c) { (void)n; *c = ch == VBUS_SENSE ? 800 : sim.offset[ch]; return true; }
void board_gates_off(void) { sim.enabled = false; sim.gates_low = true; }
void board_drv_enable(bool on) { assert(sim.gates_low); sim.enabled = on; }
bool board_nfault_high(void) { return sim.nfault; }
bool board_init(void) { return true; }
void board_led(bool on) { (void)on; }
bool board_key_pressed(void) { return true; }
void delay_us(uint32_t us) { (void)us; }
void delay_ms(uint32_t ms) { (void)ms; }
void uart_puts(const char *s) { (void)s; }
void uart_put_dec(int32_t v) { (void)v; }
void uart_put_hex(uint32_t v, unsigned d) { (void)v; (void)d; }

#define EXPECT(setup, want) do { sim_reset(); setup; result_t r = {0}; check_t got = check(&r); \
    printf("%-34s -> %d\n", #setup, got); assert(got == (want)); } while (0)

int main(void)
{
    assert(drv_frame(true, DRV_CSA, 0) == 0xB000);
    assert(drv_frame(false, DRV_CSA, 0x283) == 0x3283);
    EXPECT((void)0, CHECK_PASS);
    assert(sim.reg[DRV_CSA] == DRV_DEFAULTS[DRV_CSA]);  /* left as found */
    EXPECT(sim.powered = false, CHECK_NO_SPI);
    EXPECT(sim.sdo_stuck_low = true, CHECK_NO_SPI);
    EXPECT(sim.reg[DRV_OCP] = 0x2B2, CHECK_BAD_DEFAULTS);
    EXPECT(sim.ignore_writes = true, CHECK_BAD_WRITE);
    EXPECT(sim.nfault = false, CHECK_FAULT);
    EXPECT(sim.reg[DRV_FAULT1] = 0x480, CHECK_FAULT);
    EXPECT(sim.offset[2] = 0, CHECK_BAD_OFFSET);
    puts("ok");
    return 0;
}
