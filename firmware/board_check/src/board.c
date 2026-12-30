#include "board.h"

/* Port A */
#define PIN_ISENA   0   /* ADC1_IN1 */
#define PIN_ISENB   1   /* ADC2_IN2 */
#define PIN_VBUS    2   /* ADC1_IN3 */
#define PIN_INHA    8   /* later TIM1_CH1 */
#define PIN_INHB    9   /* later TIM1_CH2 */
#define PIN_INHC   10   /* later TIM1_CH3 */
/* Port B */
#define PIN_ENABLE  0
#define PIN_ISENC   1   /* ADC3_IN1 */
#define PIN_NSCS    2
#define PIN_CC2     4   /* tied to PA10 when solder bridge SB4 is closed: keep analog */
#define PIN_MOSI    5   /* SPI3, AF6 */
#define PIN_CC1     6   /* tied to PA9 when solder bridge SB3 is closed: keep analog */
#define PIN_UART_TX 10  /* USART3, AF7 */
#define PIN_NFAULT  12  /* later TIM1_BKIN */
#define PIN_INLA    13  /* later TIM1_CH1N */
#define PIN_INLB    14  /* later TIM1_CH2N */
#define PIN_INLC    15  /* later TIM1_CH3N */
/* Port C */
#define PIN_LED     6
#define PIN_SCK     10  /* SPI3, AF6 */
#define PIN_MISO    11  /* SPI3, AF6 */
#define PIN_KEY     13

#define GATES_A ((1U << PIN_INHA) | (1U << PIN_INHB) | (1U << PIN_INHC))
#define GATES_B ((1U << PIN_INLA) | (1U << PIN_INLB) | (1U << PIN_INLC))
#define TIMEOUT 1000000UL

enum { IN = 0, OUT = 1, AF = 2, AN = 3 };
enum { NOPULL = 0, PULLUP = 1, PULLDOWN = 2 };

static void pin(GPIO_TypeDef *p, unsigned n, unsigned mode, unsigned pull, unsigned af)
{
    p->AFR[n >> 3] = (p->AFR[n >> 3] & ~(0xFUL << ((n & 7) * 4))) | ((uint32_t)af << ((n & 7) * 4));
    p->PUPDR = (p->PUPDR & ~(3UL << (n * 2))) | ((uint32_t)pull << (n * 2));
    p->MODER = (p->MODER & ~(3UL << (n * 2))) | ((uint32_t)mode << (n * 2));
}

static bool wait_set(volatile uint32_t *reg, uint32_t mask)
{
    for (uint32_t i = 0; i < TIMEOUT; i++)
        if ((*reg & mask) == mask) return true;
    return false;
}

void delay_us(uint32_t us)
{
    while (us) {
        uint32_t step = us > 1000 ? 1000 : us;
        uint32_t start = DWT->CYCCNT, ticks = step * (SYSCLK_HZ / 1000000UL);
        while (DWT->CYCCNT - start < ticks) { }
        us -= step;
    }
}
void delay_ms(uint32_t ms) { while (ms--) delay_us(1000); }

/* 170 MHz from the 8 MHz crystal, or from the internal 16 MHz RC if it does not start. */
static bool clock_init(void)
{
    RCC->APB1ENR1 |= RCC_APB1ENR1_PWREN;
    (void)RCC->APB1ENR1;
    PWR->CR3 |= PWR_CR3_UCPD_DBDIS;         /* no USB-C pull-downs on PA9/PA10/PB4/PB6 */
    PWR->CR5 &= ~PWR_CR5_R1MODE;            /* range 1 boost, needed above 150 MHz */
    FLASH->ACR = FLASH_ACR_LATENCY_4WS | FLASH_ACR_PRFTEN | FLASH_ACR_ICEN | FLASH_ACR_DCEN;
    while ((FLASH->ACR & FLASH_ACR_LATENCY) != FLASH_ACR_LATENCY_4WS) { }

    RCC->CR |= RCC_CR_HSEON;
    bool hse = wait_set(&RCC->CR, RCC_CR_HSERDY);
    uint32_t src = hse ? RCC_PLLCFGR_PLLSRC_HSE : RCC_PLLCFGR_PLLSRC_HSI;
    uint32_t m = hse ? 2 : 4;               /* 4 MHz into the PLL either way */
    RCC->PLLCFGR = src | ((m - 1) << RCC_PLLCFGR_PLLM_Pos) | (85UL << RCC_PLLCFGR_PLLN_Pos)
                 | RCC_PLLCFGR_PLLREN;      /* VCO 340 MHz, R = 2 */
    RCC->CR |= RCC_CR_PLLON;
    while (!(RCC->CR & RCC_CR_PLLRDY)) { }

    RCC->CFGR = RCC_CFGR_HPRE_DIV2;         /* the manual asks for a half-speed step */
    RCC->CFGR = RCC_CFGR_HPRE_DIV2 | RCC_CFGR_SW_PLL;
    while ((RCC->CFGR & RCC_CFGR_SWS) != RCC_CFGR_SWS_PLL) { }
    CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;
    DWT->CYCCNT = 0;
    DWT->CTRL |= DWT_CTRL_CYCCNTENA_Msk;
    delay_us(2);
    RCC->CFGR = RCC_CFGR_SW_PLL;
    return hse;
}

static void adc_start(ADC_TypeDef *adc)
{
    adc->CR &= ~ADC_CR_DEEPPWD;
    adc->CR |= ADC_CR_ADVREGEN;
    delay_us(30);
    adc->CR |= ADC_CR_ADCAL;
    for (uint32_t i = 0; i < TIMEOUT && (adc->CR & ADC_CR_ADCAL); i++) { }
    delay_us(1);
    adc->ISR = ADC_ISR_ADRDY;
    adc->CR |= ADC_CR_ADEN;
    wait_set(&adc->ISR, ADC_ISR_ADRDY);
    adc->SMPR1 = 5UL << (3 * 1) | 5UL << (3 * 2) | 5UL << (3 * 3);  /* 92.5 cycles, IN1..3 */
}

bool board_init(void)
{
    /* Gate signals first: outputs low before anything else runs. */
    RCC->AHB2ENR |= RCC_AHB2ENR_GPIOAEN | RCC_AHB2ENR_GPIOBEN | RCC_AHB2ENR_GPIOCEN;
    (void)RCC->AHB2ENR;
    board_gates_off();
    pin(GPIOB, PIN_ENABLE, OUT, NOPULL, 0);
    pin(GPIOA, PIN_INHA, OUT, NOPULL, 0);
    pin(GPIOA, PIN_INHB, OUT, NOPULL, 0);
    pin(GPIOA, PIN_INHC, OUT, NOPULL, 0);
    pin(GPIOB, PIN_INLA, OUT, NOPULL, 0);
    pin(GPIOB, PIN_INLB, OUT, NOPULL, 0);
    pin(GPIOB, PIN_INLC, OUT, NOPULL, 0);
    pin(GPIOB, PIN_CC1, AN, NOPULL, 0);
    pin(GPIOB, PIN_CC2, AN, NOPULL, 0);

    bool hse = clock_init();
    RCC->AHB2ENR |= RCC_AHB2ENR_ADC12EN | RCC_AHB2ENR_ADC345EN;
    RCC->APB1ENR1 |= RCC_APB1ENR1_SPI3EN | RCC_APB1ENR1_USART3EN;
    (void)RCC->APB1ENR1;

    pin(GPIOC, PIN_LED, OUT, NOPULL, 0);
    pin(GPIOC, PIN_KEY, IN, PULLDOWN, 0);       /* the button connects to 3.3 V */
    pin(GPIOB, PIN_NFAULT, IN, PULLUP, 0);      /* open drain */

    /* SPI3: 16 bit, mode 1 (CPOL 0, CPHA 1), 170 MHz / 128 = 1.33 MHz */
    GPIOB->BSRR = 1UL << PIN_NSCS;
    pin(GPIOB, PIN_NSCS, OUT, NOPULL, 0);
    pin(GPIOC, PIN_SCK, AF, NOPULL, 6);
    pin(GPIOC, PIN_MISO, AF, PULLUP, 6);        /* SDO is open drain */
    pin(GPIOB, PIN_MOSI, AF, NOPULL, 6);
    SPI3->CR2 = 0xFUL << SPI_CR2_DS_Pos;
    SPI3->CR1 = SPI_CR1_MSTR | SPI_CR1_SSM | SPI_CR1_SSI | SPI_CR1_CPHA | (6UL << SPI_CR1_BR_Pos);
    SPI3->CR1 |= SPI_CR1_SPE;

    pin(GPIOB, PIN_UART_TX, AF, NOPULL, 7);
    USART3->BRR = (SYSCLK_HZ + 57600) / 115200;
    USART3->CR1 = USART_CR1_TE | USART_CR1_UE;

    pin(GPIOA, PIN_ISENA, AN, NOPULL, 0);
    pin(GPIOA, PIN_ISENB, AN, NOPULL, 0);
    pin(GPIOA, PIN_VBUS, AN, NOPULL, 0);
    pin(GPIOB, PIN_ISENC, AN, NOPULL, 0);
    ADC12_COMMON->CCR = 3UL << ADC_CCR_CKMODE_Pos;   /* HCLK / 4 = 42.5 MHz */
    ADC345_COMMON->CCR = 3UL << ADC_CCR_CKMODE_Pos;
    adc_start(ADC1);
    adc_start(ADC2);
    adc_start(ADC3);
    return hse;
}

void board_gates_off(void)
{
    GPIOB->BSRR = (1UL << PIN_ENABLE | GATES_B) << 16;
    GPIOA->BSRR = GATES_A << 16;
}

void board_drv_enable(bool on) { GPIOB->BSRR = on ? 1UL << PIN_ENABLE : 1UL << (PIN_ENABLE + 16); }
bool board_nfault_high(void)   { return GPIOB->IDR & (1UL << PIN_NFAULT); }
void board_led(bool on)        { GPIOC->BSRR = on ? 1UL << PIN_LED : 1UL << (PIN_LED + 16); }
bool board_key_pressed(void)   { return GPIOC->IDR & (1UL << PIN_KEY); }

bool drv_spi_transfer(uint16_t tx, uint16_t *rx)
{
    GPIOB->BSRR = 1UL << (PIN_NSCS + 16);
    delay_us(1);
    SPI3->DR = tx;
    bool ok = wait_set(&SPI3->SR, SPI_SR_RXNE);
    *rx = (uint16_t)SPI3->DR;
    delay_us(1);                            /* SCLK back low before nSCS rises */
    GPIOB->BSRR = 1UL << PIN_NSCS;
    delay_us(1);                            /* at least 400 ns between words */
    return ok;
}

bool analog_average(analog_t ch, uint32_t samples, uint16_t *counts)
{
    static const struct { ADC_TypeDef *adc; uint8_t in; } map[] = {
        [ISEN_A] = { ADC1, 1 }, [ISEN_B] = { ADC2, 2 }, [ISEN_C] = { ADC3, 1 }, [VBUS_SENSE] = { ADC1, 3 },
    };
    ADC_TypeDef *adc = map[ch].adc;
    uint32_t sum = 0;
    adc->SQR1 = (uint32_t)map[ch].in << ADC_SQR1_SQ1_Pos;
    for (uint32_t i = 0; i < samples; i++) {
        adc->CR |= ADC_CR_ADSTART;
        if (!wait_set(&adc->ISR, ADC_ISR_EOC)) return false;
        sum += adc->DR;                     /* reading DR clears EOC */
    }
    *counts = (uint16_t)((sum + samples / 2) / samples);
    return true;
}

static void uart_putc(char c)
{
    wait_set(&USART3->ISR, USART_ISR_TXE_TXFNF);
    USART3->TDR = (uint8_t)c;
}
void uart_puts(const char *s)
{
    for (; *s; s++) {
        if (*s == '\n') uart_putc('\r');
        uart_putc(*s);
    }
}
void uart_put_dec(int32_t v)
{
    char buf[11];
    unsigned n = 0;
    uint32_t u = v < 0 ? 0U - (uint32_t)v : (uint32_t)v;
    if (v < 0) uart_putc('-');
    do buf[n++] = (char)('0' + u % 10); while (u /= 10);
    while (n) uart_putc(buf[--n]);
}
void uart_put_hex(uint32_t v, unsigned digits)
{
    uart_puts("0x");
    while (digits--) uart_putc("0123456789ABCDEF"[(v >> (4 * digits)) & 0xF]);
}
