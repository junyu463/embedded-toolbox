/** 常用外设初始化与驱动片段，基于 STM32 HAL；复制后按自己的句柄名替换即可。 */

export interface Snippet {
  id: string
  title: string
  group: string
  tags: string[]
  note: string
  code: string
}

export const SNIPPETS: Snippet[] = [
  {
    id: 'gpio-out',
    title: 'GPIO 推挽输出与翻转',
    group: 'GPIO',
    tags: ['gpio', '输出', 'led', '翻转'],
    note: 'CubeMX 已生成初始化时只需 HAL_GPIO_WritePin / TogglePin；注意先确认引脚在 MX_GPIO_Init 里配成了 OUTPUT_PP。',
    code: `HAL_GPIO_WritePin(LED_GPIO_Port, LED_Pin, GPIO_PIN_SET);
HAL_Delay(100);
HAL_GPIO_TogglePin(LED_GPIO_Port, LED_Pin);`
  },
  {
    id: 'gpio-in-pullup',
    title: 'GPIO 输入 + 上拉 + 消抖',
    group: 'GPIO',
    tags: ['gpio', '输入', '上拉', '按键', '消抖'],
    note: '按键一端接 GND 时用内部上拉，按下读到 RESET。软件消抖只需在中断里打时间戳，别在中断里 HAL_Delay。',
    code: `GPIO_InitTypeDef gpio = {0};
gpio.Pin = GPIO_PIN_0;
gpio.Mode = GPIO_MODE_INPUT;
gpio.Pull = GPIO_PULLUP;
gpio.Speed = GPIO_SPEED_FREQ_LOW;
HAL_GPIO_Init(GPIOA, &gpio);

/* 主循环里 10 ms 轮询一次 */
static uint8_t last = 1;
uint8_t now = HAL_GPIO_ReadPin(GPIOA, GPIO_PIN_0);
if (last == 1 && now == 0) {
    /* 下降沿：按下 */
}
last = now;`
  },
  {
    id: 'exti',
    title: '外部中断回调',
    group: 'GPIO',
    tags: ['exti', '中断', '回调'],
    note: 'HAL 的 EXTI 回调只区分引脚号，不区分端口；PA0 与 PB0 会进同一个 HAL_GPIO_EXTI_Callback(0)，需要自己判断端口。',
    code: `void HAL_GPIO_EXTI_Callback(uint16_t pin)
{
    if (pin == KEY_Pin) {
        /* 中断里只置标志，耗时逻辑放主循环 */
        key_pressed = 1;
    }
}`
  },
  {
    id: 'uart-irq',
    title: 'UART 中断单字节接收',
    group: 'UART',
    tags: ['uart', '串口', '中断', '接收'],
    note: 'HAL_UART_Receive_IT 用一次只收一次，必须在回调里重新挂起，否则只会收到第一帧。',
    code: `uint8_t rx_byte;

HAL_UART_Receive_IT(&huart1, &rx_byte, 1);

void HAL_UART_RxCpltCallback(UART_HandleTypeDef *huart)
{
    if (huart->Instance == USART1) {
        ring_push(&rx_ring, rx_byte);
        HAL_UART_Receive_IT(&huart1, &rx_byte, 1);   /* 重新挂起 */
    }
}`
  },
  {
    id: 'uart-idle-dma',
    title: 'UART DMA + 空闲中断收不定长',
    group: 'UART',
    tags: ['uart', 'dma', 'idle', '不定长', 'modbus'],
    note: 'IDLE 中断要先清标志再算长度；DMA 计数是递减的，长度 = 缓冲区大小 − NDTR。下次接收前重新 Start_Receive_DMA。',
    code: `uint8_t uart_buf[256];

HAL_UARTEx_ReceiveToIdle_DMA(&huart1, uart_buf, sizeof(uart_buf));

void HAL_UARTEx_RxEventCallback(UART_HandleTypeDef *huart, uint16_t size)
{
    if (huart->Instance == USART1) {
        on_frame(uart_buf, size);
        HAL_UARTEx_ReceiveToIdle_DMA(&huart1, uart_buf, sizeof(uart_buf));
    }
}`
  },
  {
    id: 'printf-retarget',
    title: 'printf 重定向到串口',
    group: 'UART',
    tags: ['printf', 'fputc', '重定向', '串口'],
    note: 'GCC 下用 _write，Keil 下用 fputc；要保证 ulTaskNotify 之类不冲突，微库/半主机设置也要对。',
    code: `/* Keil (ARMCC / AC6) */
int fputc(int ch, FILE *f)
{
    (void)f;
    HAL_UART_Transmit(&huart1, (uint8_t *)&ch, 1, 10);
    return ch;
}

/* GCC + newlib */
int _write(int fd, char *ptr, int len)
{
    (void)fd;
    HAL_UART_Transmit(&huart1, (uint8_t *)ptr, len, 1000);
    return len;
}`
  },
  {
    id: 'spi-xfer',
    title: 'SPI 阻塞收发',
    group: 'SPI',
    tags: ['spi', '收发', '传感器'],
    note: 'CS 必须自己拉，HAL 不会管片选；收发共用一个缓冲时注意 HAL_SPI_TransmitReceive 会覆盖 rx。',
    code: `uint8_t tx[2] = { reg | 0x80, 0x00 };
uint8_t rx[2] = { 0 };

HAL_GPIO_WritePin(CS_GPIO_Port, CS_Pin, GPIO_PIN_RESET);
HAL_SPI_TransmitReceive(&hspi1, tx, rx, 2, 10);
HAL_GPIO_WritePin(CS_GPIO_Port, CS_Pin, GPIO_PIN_SET);

uint8_t value = rx[1];`
  },
  {
    id: 'i2c-scan',
    title: 'I2C 总线扫描',
    group: 'I2C',
    tags: ['i2c', '扫描', '地址', '排查'],
    note: '扫不到设备先量上拉和地址：7 位地址要左移一位再传；HAL 超时建议给 5–20 ms，太短会误判。',
    code: `for (uint8_t addr = 1; addr < 0x7F; addr++) {
    if (HAL_I2C_IsDeviceReady(&hi2c1, addr << 1, 3, 10) == HAL_OK) {
        printf("found 0x%02X\\r\\n", addr);
    }
}`
  },
  {
    id: 'i2c-reg',
    title: 'I2C 读写寄存器',
    group: 'I2C',
    tags: ['i2c', '寄存器', '读', '写'],
    note: '写寄存器时寄存器地址前不要带读写位；读操作用 Mem_Read 时第二个参数就是寄存器地址并自动重复起始。',
    code: `uint8_t reg = 0x0F;

uint8_t write_reg(uint8_t addr, uint8_t reg, uint8_t val)
{
    return HAL_I2C_Mem_Write(&hi2c1, addr << 1, reg, I2C_MEMADD_SIZE_8BIT, &val, 1, 20);
}

uint8_t read_reg(uint8_t addr, uint8_t reg, uint8_t *out)
{
    return HAL_I2C_Mem_Read(&hi2c1, addr << 1, reg, I2C_MEMADD_SIZE_8BIT, out, 1, 20);
}`
  },
  {
    id: 'adc-avg',
    title: 'ADC 单次采样 + 多次平均',
    group: 'ADC',
    tags: ['adc', '采样', '平均', '滤波'],
    note: '每次启动后必须等转换完成；16 次平均能压掉大部分噪声，但要给足采样时间，源阻抗大时更明显。',
    code: `uint16_t adc_read_avg(uint32_t ch, uint8_t times)
{
    uint32_t sum = 0;
    ADC_ChannelConfTypeDef cfg = {0};
    cfg.Channel = ch;
    cfg.Rank = 1;
    cfg.SamplingTime = ADC_SAMPLETIME_84CYCLES;
    HAL_ADC_ConfigChannel(&hadc1, &cfg);

    for (uint8_t i = 0; i < times; i++) {
        HAL_ADC_Start(&hadc1);
        if (HAL_ADC_PollForConversion(&hadc1, 10) == HAL_OK) {
            sum += HAL_ADC_GetValue(&hadc1);
        }
        HAL_ADC_Stop(&hadc1);
    }
    return (uint16_t)(sum / times);
}`
  },
  {
    id: 'adc-dma',
    title: 'ADC + DMA 连续采样',
    group: 'ADC',
    tags: ['adc', 'dma', '连续', '多通道'],
    note: '连续模式下 DMA 会一直刷新缓冲；读数据前建议先 __disable_irq 或做双缓冲，避免读到半更新的数组。',
    code: `#define ADC_CH 4
uint16_t adc_dma_buf[ADC_CH];

HAL_ADC_Start_DMA(&hadc1, (uint32_t *)adc_dma_buf, ADC_CH);

/* 任意时刻读到的都是最近一轮的值 */
uint16_t raw = adc_dma_buf[0];`
  },
  {
    id: 'tim-1ms',
    title: '定时器 1 ms 中断',
    group: '定时器',
    tags: ['tim', '定时器', '中断', 'tick'],
    note: '更新频率 = 时钟 / ((PSC+1)(ARR+1))；中断里只做计数和置标志，别放打印。',
    code: `void HAL_TIM_PeriodElapsedCallback(TIM_HandleTypeDef *htim)
{
    if (htim->Instance == TIM3) {
        tick_ms++;
    }
}

HAL_TIM_Base_Start_IT(&htim3);`
  },
  {
    id: 'pwm-duty',
    title: 'PWM 占空比设置',
    group: '定时器',
    tags: ['pwm', '占空比', 'ccr'],
    note: '占空比 = CCR / (ARR+1)；改 CCR 用 __HAL_TIM_SET_COMPARE 立即生效，改 ARR 需等更新事件，否则波形会抖。',
    code: `/* 50 Hz, 20 ms 周期, 1000 步 */
__HAL_TIM_SET_AUTORELOAD(&htim2, 1999);
__HAL_TIM_SET_COMPARE(&htim2, TIM_CHANNEL_1, 1500);   /* 1.5 ms */

HAL_TIM_PWM_Start(&htim2, TIM_CHANNEL_1);`
  },
  {
    id: 'iwdg',
    title: '独立看门狗',
    group: '系统',
    tags: ['iwdg', '看门狗', '复位'],
    note: 'IWDG 一旦启动无法关闭，调试时容易被复位；把喂狗放在主循环最外层，别放在定时器中断里——中断卡死时狗就失效了。',
    code: `IWDG_HandleTypeDef hiwdg = {0};
hiwdg.Instance = IWDG;
hiwdg.Init.Prescaler = IWDG_PRESCALER_64;
hiwdg.Init.Reload = 1250;      /* LSI 40 kHz / 64 → 约 2 s */
HAL_IWDG_Init(&hiwdg);

/* 主循环 */
HAL_IWDG_Refresh(&hiwdg);`
  },
  {
    id: 'dwt-delay',
    title: 'DWT 周期计数做微秒延时',
    group: '系统',
    tags: ['dwt', '延时', 'us', '微秒'],
    note: 'DWT 在 Cortex-M3 以上才有，且要先使能 TRCENA。比循环空转准得多，但中断会拉长实际延时。',
    code: `void dwt_init(void)
{
    CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;
    DWT->CYCCNT = 0;
    DWT->CTRL |= DWT_CTRL_CYCCNTENA_Msk;
}

void delay_us(uint32_t us)
{
    uint32_t start = DWT->CYCCNT;
    uint32_t ticks = us * (SystemCoreClock / 1000000U);
    while ((DWT->CYCCNT - start) < ticks) { }
}`
  },
  {
    id: 'freertos-task',
    title: 'FreeRTOS 任务 + 队列',
    group: 'RTOS',
    tags: ['freertos', '任务', '队列', 'rtos'],
    note: '任务栈单位是字（4 字节），不是字节；中断里发队列用 FromISR 版本并检查 xHigherPriorityTaskWoken。',
    code: `static QueueHandle_t q;

void app_main(void *arg)
{
    uint32_t msg;
    for (;;) {
        if (xQueueReceive(q, &msg, portMAX_DELAY) == pdTRUE) {
            handle(msg);
        }
    }
}

q = xQueueCreate(8, sizeof(uint32_t));
xTaskCreate(app_main, "app", 512, NULL, 3, NULL);
vTaskStartScheduler();`
  },
  {
    id: 'critical',
    title: '关中断 / 恢复中断的临界区',
    group: '系统',
    tags: ['临界区', '中断', 'primask'],
    note: '保存并恢复 PRIMASK 比直接 __enable_irq 安全——嵌套调用时不会提前开中断。临界区里别做长耗时操作。',
    code: `uint32_t primask = __get_PRIMASK();
__disable_irq();

/* 只有这里不可被打断 */

__set_PRIMASK(primask);`
  },
  {
    id: 'stop-mode',
    title: '进入 STOP 低功耗并唤醒',
    group: '系统',
    tags: ['低功耗', 'stop', '唤醒', 'rtc'],
    note: '进 STOP 前要把未用的 GPIO 配成模拟输入、关掉外设时钟，否则漏电流会远超手册值；唤醒后系统时钟会切回 HSI，需要重新配置。',
    code: `HAL_SuspendTick();
HAL_PWR_EnterSTOPMode(PWR_LOWPOWERREGULATOR_ON, PWR_STOPENTRY_WFI);
SystemClock_Config();     /* 唤醒后重配时钟 */
HAL_ResumeTick();`
  }
]
