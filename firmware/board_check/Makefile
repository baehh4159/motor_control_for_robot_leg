CROSS  ?= arm-none-eabi-
CC      = $(CROSS)gcc
HOSTCC ?= cc
TARGET  = build/board_check
CMSIS   = ../lib/cmsis
SRCS    = $(wildcard src/*.c)
OBJS    = $(SRCS:src/%.c=build/%.o)
MCU     = -mcpu=cortex-m4 -mthumb -mfpu=fpv4-sp-d16 -mfloat-abi=hard
CFLAGS  = $(MCU) -std=c11 -Os -g3 -Wall -Wextra -Werror -ffunction-sections -fdata-sections \
          -ffreestanding -DSTM32G474xx -isystem $(CMSIS)/core -isystem $(CMSIS)/device -MMD -MP
LDFLAGS = $(MCU) -T stm32g474ceu6.ld -nostartfiles -Wl,--gc-sections -Wl,-Map=$(TARGET).map --specs=nano.specs

all: $(TARGET).bin $(TARGET).hex
	$(CROSS)size $(TARGET).elf

build:
	mkdir -p $@
build/%.o: src/%.c Makefile | build
	$(CC) $(CFLAGS) -c $< -o $@
$(TARGET).elf: $(OBJS) stm32g474ceu6.ld
	$(CC) $(LDFLAGS) $(OBJS) -o $@
$(TARGET).bin: $(TARGET).elf
	$(CROSS)objcopy -O binary $< $@
$(TARGET).hex: $(TARGET).elf
	$(CROSS)objcopy -O ihex $< $@

test: | build
	$(HOSTCC) -std=c11 -Wall -Wextra -Werror -Itest/stub -Isrc test/test_check.c -o build/test_check
	./build/test_check

clean:
	rm -rf build
.PHONY: all test clean
-include $(OBJS:.o=.d)
