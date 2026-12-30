/* Reset handler and vector table. This firmware uses no peripheral interrupts. */
#include "board.h"

extern uint32_t _estack, _sidata, _sdata, _edata, _sbss, _ebss;
int main(void);

void Default_Handler(void)
{
    __disable_irq();
    board_gates_off();
    for (;;) { }
}

void Reset_Handler(void)
{
    SCB->CPACR |= 0xFUL << 20;      /* FPU on */
    __DSB();
    __ISB();
    uint32_t *src = &_sidata;
    for (uint32_t *dst = &_sdata; dst < &_edata; ) *dst++ = *src++;
    for (uint32_t *dst = &_sbss; dst < &_ebss; ) *dst++ = 0;
    main();
    Default_Handler();
}

#define VECTORS (16 + 102)
__attribute__((section(".isr_vector"), used))
void (*const g_vectors[VECTORS])(void) = {
    [0] = (void (*)(void))&_estack,
    [1] = Reset_Handler,
    [2 ... VECTORS - 1] = Default_Handler,
};
