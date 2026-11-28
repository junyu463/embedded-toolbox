/**
 * 内置工具注册表：新增一个内置工具只需
 * 1. 在 src/tools/<id>/ 下写 ToolView.vue
 * 2. 在下面的数组里追加一项
 * 路由与启动器网格会按 manifest 自动生成。
 */
import type { Component } from 'vue'
import type { ToolManifest } from '@/types/tool'

export interface BuiltinToolModule {
  manifest: ToolManifest
  /** 懒加载，避免首屏加载所有工具 */
  component: () => Promise<Component>
}

export const builtinTools: BuiltinToolModule[] = [
  {
    manifest: {
      id: 'serial-monitor',
      name: '串口调试助手',
      version: '0.2.0',
      category: 'serial',
      type: 'builtin',
      entry: 'serial-monitor',
      icon: 'term',
      description: '端口枚举、文本 / HEX 双视图收发、时间戳与收发计数。',
      detail:
        '连接串口后可直接收发数据，界面分三块：顶部选择端口与波特率，中部为接收区，底部为发送区。\n\n' +
        '接收区支持文本与 HEX 两种显示格式，可叠加时间戳、开启自动滚动，最多保留最近 800 条记录；' +
        '无换行符的设备数据会在空闲 60ms 后自动断帧显示，不会一直卡着不输出。\n\n' +
        '发送区支持 ASCII 与 HEX 输入，可选无行尾 / LF / CRLF，快捷键 Ctrl + Enter 直接发送。' +
        '收发字节数实时统计，右下角可一键复制全部日志用于贴进 issue 或聊天。\n\n' +
        '当前固定 8N1 参数；数据位、停止位、校验与循环发送将在后续版本补上。',
      tags: ['uart', '串口', 'hex', '收发'],
      permissions: ['serial']
    },
    component: () => import('./serial-monitor/ToolView.vue')
  },
  {
    manifest: {
      id: 'bit-ops',
      name: '位运算助手',
      version: '0.2.0',
      category: 'calc',
      type: 'builtin',
      entry: 'bit-ops',
      icon: 'calc',
      description: '寄存器位可视化，点击翻转并同步 HEX / BIN / DEC。',
      detail:
        '把寄存器值按位铺开，点任意一位即可翻转，HEX、二进制、有符号与无符号十进制同步更新。\n\n' +
        '支持 16 位与 32 位字长切换，提供取反、循环左移、循环右移、清零四个常用操作，' +
        'HEX 结果可一键复制，适合对照手册位域定义手动构造寄存器值。\n\n' +
        '后续会加入位域命名、多字段拆分与常见外设寄存器模板。',
      tags: ['bit', '寄存器', '换算', 'hex'],
      permissions: [],
      params: [{ key: 'value', label: '初始值', value: '0x0000' }]
    },
    component: () => import('./bit-ops/ToolView.vue')
  },
  {
    manifest: {
      id: 'crc-calc',
      name: 'CRC 计算器',
      version: '0.1.0',
      category: 'proto',
      type: 'builtin',
      entry: 'crc-calc',
      icon: 'hash',
      description: 'CRC-8 / 16 / 32 常用预设，输入即算，可导出 C 代码。',
      detail:
        '内置 14 种嵌入式常见 CRC 预设，包含 Modbus RTU（初值 0xFFFF）、ARC、1-Wire（DS18B20）、CAN、' +
        'CCITT-FALSE、XMODEM、X-25、USB、DNP、CRC-32（zlib）、CRC-32C 等，切换即用。\n\n' +
        '参数可改：宽度、多项式、初值、结果异或，以及输入 / 输出反转，改完自动切到「自定义」，' +
        '此时仍可用标准字符串 "123456789" 做自检，结果与手册标准值不一致会直接标红。\n\n' +
        '输入支持 HEX 与文本两种模式，HEX 允许空格、逗号和 0x 前缀。结果同时给出 HEX、十进制、' +
        '大端与小端字节序列，方便直接粘进协议帧。\n\n' +
        '需要移植到固件时点「生成 C 代码」，会按当前参数输出位运算版实现，逻辑与本工具完全一致。',
      tags: ['crc', '校验', 'modbus', 'crc32', 'checksum'],
      permissions: []
    },
    component: () => import('./crc-calc/ToolView.vue')
  },
  {
    manifest: {
      id: 'checksum',
      name: '校验和工具',
      version: '0.1.0',
      category: 'proto',
      type: 'builtin',
      entry: 'checksum',
      icon: 'sum',
      description: '累加和、BCC、LRC、异或、字累加和、Fletcher、Adler 一次算全。',
      detail:
        '一次输入，同时给出 10 种校验结果：累加和 8 / 16 位、BCC（累加和取反）、LRC（Modbus ASCII）、' +
        '异或校验、按小端与大端组字的字累加和、Fletcher-16、Fletcher-32、Adler-32。\n\n' +
        '典型用途：对照协议文档确认帧尾校验字段、排查下位机算的校验和与上位机不一致、' +
        '给 bootloader 写升级包的字累加和校验。\n\n' +
        '点击任一结果即可复制，数值按对应位宽补零；支持 HEX 与文本输入，HEX 允许空格与 0x 前缀。',
      tags: ['校验和', 'checksum', 'bcc', 'lrc', 'fletcher', 'adler'],
      permissions: []
    },
    component: () => import('./checksum/ToolView.vue')
  },
  {
    manifest: {
      id: 'frame-builder',
      name: '帧构造器',
      version: '0.1.0',
      category: 'proto',
      type: 'builtin',
      entry: 'frame-builder',
      icon: 'list',
      description: '按字段拼二进制帧，长度与 CRC 自动计算。',
      detail:
        '把协议拆成字段逐行填写，支持 u8 / u16 / u32、HEX 原始字节、ASCII 文本，' +
        '整数可选小端或大端写入。\n\n' +
        '长度字段（len u8 / len u16）自动取当前已生成字节数，CRC 字段自动按前面的内容计算：' +
        'CRC-16 使用 Modbus 参数，CRC-32 使用标准 zlib 参数，两者都可选字节序，默认小端追加。\n\n' +
        '右侧实时给出 HEX 预览，可一键复制 HEX 或 C 数组，直接粘进固件代码或串口工具。' +
        '内置「Modbus 读寄存器」与「自定义帧」两个预设，可作为模板改字段。',
      tags: ['帧', '组包', '协议', 'crc', 'modbus'],
      permissions: []
    },
    component: () => import('./frame-builder/ToolView.vue')
  },
  {
    manifest: {
      id: 'modbus-parse',
      name: 'Modbus 报文解析',
      version: '0.1.0',
      category: 'proto',
      type: 'builtin',
      entry: 'modbus-parse',
      icon: 'sliders',
      description: 'RTU 帧拆解，校验 CRC 并解释功能码与数据域。',
      detail:
        '粘贴一整帧 Modbus RTU（含 CRC），自动判定请求 / 响应 / 异常响应，逐字段列出' +
        '从站地址、功能码、起始地址、数量、字节数与 CRC 校验结果。\n\n' +
        '覆盖常用功能码 01 / 02 / 03 / 04 / 05 / 06 / 0F / 10，响应帧会把寄存器值或线圈位' +
        '逐个列出，方便与点表对照；异常响应会翻译否定码含义。\n\n' +
        'CRC 不匹配时直接标红并给出正确值，常见于帧未收完或混入了 ASCII 模式的数据。',
      tags: ['modbus', 'rtu', '报文', '解析', 'crc'],
      permissions: []
    },
    component: () => import('./modbus-parse/ToolView.vue')
  },
  {
    manifest: {
      id: 'usb-descriptor',
      name: 'USB 描述符解析',
      version: '0.1.0',
      category: 'proto',
      type: 'builtin',
      entry: 'usb-descriptor',
      icon: 'usb',
      description: '粘贴描述符字节，拆出设备、配置、接口与端点。',
      detail:
        '输入 USB 描述符的原始字节（USBView、Bus Hound 里复制即可），按 bLength / bType ' +
        '链式解析，列出每一项的偏移、长度与字段含义。\n\n' +
        '支持设备描述符（VID / PID / 版本 / 设备类）、配置描述符（总长、供电方式、最大电流）、' +
        '接口描述符（类 / 子类 / 协议、端点数量）、端点描述符（方向、传输类型、包长、间隔）、' +
        '字符串描述符（UTF-16 解码）、IAD 与 HID 描述符。\n\n' +
        '写自定义 USB 设备、排查枚举失败或确认接口类型时，比对着手册数偏移快得多。',
      tags: ['usb', '描述符', '枚举', 'vid', 'pid'],
      permissions: []
    },
    component: () => import('./usb-descriptor/ToolView.vue')
  },
  {
    manifest: {
      id: 'codec-convert',
      name: '格式互转',
      version: '0.1.0',
      category: 'proto',
      type: 'builtin',
      entry: 'codec-convert',
      icon: 'refresh',
      description: '文本 / HEX / C 数组 / Base64 / URL / JSON 任意互转。',
      detail:
        '六种格式两两互转：文本（UTF-8）、HEX、C 数组、Base64、URL 编码、JSON。' +
        '抓包得到的 HEX 可以一键转成 C 数组贴进代码，也可以把 C 数组还原成可读文本。\n\n' +
        'JSON 目标格式可切换美化或压缩，同时会做语法校验，格式错误直接提示原因；' +
        'URL 编码按 UTF-8 处理，解码时把 + 视为空格。\n\n' +
        '「交换」按钮可把结果作为新的输入，方便连续转换。',
      tags: ['hex', 'base64', 'json', 'url', 'c 数组', '转义'],
      permissions: []
    },
    component: () => import('./codec-convert/ToolView.vue')
  },
  {
    manifest: {
      id: 'uds-parse',
      name: 'UDS 报文解析',
      version: '0.1.0',
      category: 'proto',
      type: 'builtin',
      entry: 'uds-parse',
      icon: 'chip',
      description: '解释 UDS 服务、子功能、DID 与否定响应码。',
      detail:
        '输入一帧 UDS 数据（不含 CAN ID 与 PCI 字节），自动区分请求、肯定响应与否定响应。\n\n' +
        '覆盖诊断会话控制、ECU 复位、安全访问、读 / 写数据标识符、例程控制、传输数据、' +
        '保持连接等常用服务，子功能会翻译成中文（如 10 03 → 扩展会话），' +
        'DID 会标出常见含义（如 F1 90 → VIN 车架号）。\n\n' +
        '否定响应会给出 NRC 解释，例如 7F 27 33 → 安全访问被拒绝，' +
        '调安全访问流程时可直接看出卡在哪一步。',
      tags: ['uds', '诊断', 'iso14229', 'nrc', 'did'],
      permissions: []
    },
    component: () => import('./uds-parse/ToolView.vue')
  },
  {
    manifest: {
      id: 'byte-order',
      name: '字节序转换',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'byte-order',
      icon: 'refresh',
      description: 'HEX 与整数 / IEEE754 浮点互转，支持大小端与定点 Q 格式。',
      detail:
        '粘贴一串字节，按当前字节序同时给出 u8 / i8 / u16 / i16 / u32 / i32 / float32、' +
        'u64 / i64 / float64 的全部解释，长度不够的类型自动隐藏。\n\n' +
        '反向输入数值并选择类型与字节序，立即得到 HEX，用于写寄存器或构造报文。' +
        '另带定点 Qm.n 换算：输入小数与小数位，得到原始值与 HEX，负数按补码输出。\n\n' +
        '调通信协议时把抓到的 4 个字节粘进来，就能判断对方发的是整数还是浮点。',
      tags: ['字节序', '大小端', 'float', 'ieee754', '定点'],
      permissions: []
    },
    component: () => import('./byte-order/ToolView.vue')
  },
  {
    manifest: {
      id: 'uart-calc',
      name: '串口参数计算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'uart-calc',
      icon: 'term',
      description: '按主频算 BRR、实际波特率与误差，并列出常用波特率误差表。',
      detail:
        '按 STM32 USART 规则计算：16 倍与 8 倍过采样都支持，输出 USARTDIV、尾数与小数、' +
        'BRR 寄存器值、实际波特率与误差百分比。\n\n' +
        '右侧表格列出 1200–1.5M 常用波特率在当前主频下的 BRR 与误差，误差超过 2% 标红，' +
        '换晶振或改主频前先看一眼这张表能省很多调试时间。\n\n' +
        '误差来自分频取整，8 倍过采样能减小偏差但要求时钟更准。',
      tags: ['uart', '串口', '波特率', 'brr', 'stm32'],
      permissions: []
    },
    component: () => import('./uart-calc/ToolView.vue')
  },
  {
    manifest: {
      id: 'timer-calc',
      name: '定时器 / PWM 计算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'timer-calc',
      icon: 'gear',
      description: 'PSC / ARR 算频率与占空比，也能按目标频率反推参数。',
      detail:
        '已知定时器时钟、PSC、ARR，直接得到更新频率、周期、计数步长与占空比对应的 CCR。\n\n' +
        '反过来输入目标频率，会在 16 位 PSC / ARR 范围内搜索可行组合，按误差排序给出前几组，' +
        '一键复制首选参数。\n\n' +
        '注意公式按「更新频率 = 时钟 / ((PSC+1)(ARR+1))」计算，中心对齐模式与重复计数器未计入。',
      tags: ['定时器', 'pwm', 'psc', 'arr', 'ccr'],
      permissions: []
    },
    component: () => import('./timer-calc/ToolView.vue')
  },
  {
    manifest: {
      id: 'can-timing',
      name: 'CAN 位时序计算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'can-timing',
      icon: 'link',
      description: '按时钟与位速率搜索 Prescaler / BS1 / BS2，核对采样点。',
      detail:
        '输入 CAN 外设时钟、目标位速率与期望采样点，按经典 CAN 约束（总 tq 8–25、' +
        'BS1 1–16、BS2 1–8）搜索可行组合，输出 Prescaler、BS1、BS2、每 tq 时间与位时间。\n\n' +
        '结果按误差与采样点偏差排序，可一键复制参数，用于手写 BTR 或核对 CubeMX 配置。\n\n' +
        'CAN FD 的数据段需要单独计算，本工具只覆盖仲裁段 / 经典 CAN。',
      tags: ['can', '位时序', 'prescaler', 'bs1', '采样点'],
      permissions: []
    },
    component: () => import('./can-timing/ToolView.vue')
  },
  {
    manifest: {
      id: 'adc-calc',
      name: 'ADC / DAC 换算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'adc-calc',
      icon: 'sliders',
      description: '码值与电压互算，带 LSB、分压还原与分流电流。',
      detail:
        '给定分辨率与参考电压，码值和电压双向换算，同时给出 1 LSB、满量程与最大码。\n\n' +
        '常配合分压电阻使用：填 R1 / R2 反算分压前的实际电压，避免高压采样时算错比例；' +
        '填分流电阻与放大倍数即可把 ADC 码值换算成电流，用于电流检测电路。\n\n' +
        '按理想公式计算，未含增益误差与失调，生产标定建议用两点法。',
      tags: ['adc', 'dac', 'lsb', '分压', '电流检测'],
      permissions: []
    },
    component: () => import('./adc-calc/ToolView.vue')
  },
  {
    manifest: {
      id: 'passive-code',
      name: '元件代码速查',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'passive-code',
      icon: 'hash',
      description: '电阻色环、贴片丝印与电容代码，输入即出实际值。',
      detail:
        '三种模式：四环电阻按颜色选阻值与误差、贴片电阻丝印（103 / 1002 / 4R7 / R22）反查阻值、' +
        '电容三位代码（104 / 223）与 4n7 这类直标反查容值。\n\n' +
        '结果自动换算成 Ω / kΩ / MΩ 与 pF / nF / µF，并给出一份常用对照表。\n\n' +
        '测板子、抄原理图或核对 BOM 时不用再背倍率。EIA-96 两位字母丝印暂未收录。',
      tags: ['电阻', '电容', '色环', '丝印', '104'],
      permissions: []
    },
    component: () => import('./passive-code/ToolView.vue')
  },
  {
    manifest: {
      id: 'struct-layout',
      name: '结构体对齐估算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'struct-layout',
      icon: 'grid',
      description: '按自然对齐算成员偏移、填充与 sizeof，可切 packed。',
      detail:
        '逐行添加成员（类型 + 数组长度），按 ARMCC / GCC 的自然对齐规则计算每个成员的偏移、' +
        '占用字节与前置填充，汇总总大小、有效数据与填充比例。\n\n' +
        '可切换 1 字节对齐（__attribute__((packed))）对比两种布局，' +
        '常用于排查通信结构体多了几个填充字节、或 Flash 存储结构体对不上。\n\n' +
        '指针按 4 字节计算；位域与 #pragma pack(n) 未细分。',
      tags: ['结构体', '对齐', 'sizeof', '填充', '内存'],
      permissions: []
    },
    component: () => import('./struct-layout/ToolView.vue')
  },
  {
    manifest: {
      id: 'analog-calc',
      name: '模拟电路速算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'analog-calc',
      icon: 'wave',
      description: '电阻分压、运放增益、RC 滤波三组公式，选型时随手算。',
      detail:
        '三种模式：电阻分压（输出电压、分压比、电流与 R1 功耗）、运放增益（反相 / 同相，' +
        '输入 Rf / Rin 得增益与输出）、RC 低通（截止频率、时间常数与上升时间）。\n\n' +
        'ADC 前端分压、电流转电压、按键消抖滤波这类场景，参数改一改就能看到影响，' +
        '不必再开仿真软件。\n\n' +
        '按理想元件计算，未考虑容差、源阻抗与运放带宽限制。',
      tags: ['分压', '运放', '增益', 'rc', '滤波'],
      permissions: []
    },
    component: () => import('./analog-calc/ToolView.vue')
  },
  {
    manifest: {
      id: 'rf-budget',
      name: '无线链路预算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'rf-budget',
      icon: 'pin',
      description: '自由空间损耗、接收功率、链路余量与最远距离。',
      detail:
        '输入频率、发射功率、天线增益与接收灵敏度，计算自由空间损耗（FSPL）、' +
        '接收功率、链路余量与理论最大通信距离，另附波长与 λ/4、λ/2 天线长度。\n\n' +
        '余量 ≥ 10 dB 用绿色标识，负值标红，可直接判断当前配置能不能通。' +
        '选 LoRa、BLE、Sub-1G 模块前先用它估一遍距离量级。\n\n' +
        '仅含自由空间模型，室内、遮挡与多径场景需另加余量（通常 10–20 dB）。',
      tags: ['无线', '链路预算', 'fspl', 'lora', '天线'],
      permissions: []
    },
    component: () => import('./rf-budget/ToolView.vue')
  },
  {
    manifest: {
      id: 'rtos-calc',
      name: 'RTOS 参数换算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'rtos-calc',
      icon: 'list',
      description: 'tick 与毫秒互转、任务栈换算与 tick 溢出时间。',
      detail:
        '按 tick 频率换算 tick 数与毫秒，给出单 tick 周期、延时误差与 32 位 tick 计数的溢出时间。\n\n' +
        '另含任务栈估算：输入 word 数与任务数量，换算成字节与总占用，提醒 FreeRTOS 的栈参数是 word 不是字节。\n\n' +
        'vTaskDelay 的单位是 tick，换算时向上取整；实际水位用 uxTaskGetStackHighWaterMark 实测。',
      tags: ['freertos', 'tick', '延时', '任务栈', 'rtos'],
      permissions: []
    },
    component: () => import('./rtos-calc/ToolView.vue')
  },
  {
    manifest: {
      id: 'power-calc',
      name: '功耗与续航估算',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'power-calc',
      icon: 'plug',
      description: '按工作 / 休眠电流与占空比估算平均电流与电池续航。',
      detail:
        '输入电池容量、工作电流、休眠电流与工作时间占比，折算平均电流与续航时长，' +
        '并给出不同占空比下的续航对照表。\n\n' +
        '电池折损系数用于覆盖自放电、DC-DC 效率与温度影响，低温或大电流脉冲场景建议取 30%。\n\n' +
        '低功耗设计里休眠电流往往决定长期寿命，改一个参数就能看到数量级差异。',
      tags: ['功耗', '续航', '电池', '低功耗', 'mah'],
      permissions: []
    },
    component: () => import('./power-calc/ToolView.vue')
  },
  {
    manifest: {
      id: 'serial-plot',
      name: '串口波形绘制',
      version: '0.1.0',
      category: 'serial',
      type: 'builtin',
      entry: 'serial-plot',
      icon: 'wave',
      description: '把串口上报的数字画成实时曲线，支持多通道。',
      detail:
        '每行文本里的数字就是采样值，逗号 / 空格 / 制表符分隔即多通道，' +
        '例如下位机打印 "1.65,0.32" 就能同时画两条曲线。\n\n' +
        '自动按数据范围缩放纵轴，最多保留最近 600 个点，可暂停刷新和清空；' +
        '每通道显示最新值，底部图例按颜色区分。\n\n' +
        '调 PID、看 ADC 波动、观察传感器趋势时，比在串口助手里盯数字直观得多。',
      tags: ['波形', '曲线', '串口', 'pid', '采样'],
      permissions: ['serial']
    },
    component: () => import('./serial-plot/ToolView.vue')
  },
  {
    manifest: {
      id: 'serial-send-loop',
      name: '串口循环发送',
      version: '0.1.0',
      category: 'serial',
      type: 'builtin',
      entry: 'serial-send-loop',
      icon: 'play',
      description: '按固定间隔重复发帧，支持序号占位符与自动 CRC。',
      detail:
        '设置间隔与帧模板后自动循环发送，模板按 HEX 解析，可用 {n} 表示递增序号' +
        '（依次替换为 00、01…FF），也可勾选自动追加 CRC-16/MODBUS（小端）。\n\n' +
        '可限制发送次数，右侧保留最近 30 帧的发送记录，用于压测下位机收包、' +
        '验证掉帧与超时重连逻辑。\n\n' +
        '启动 = 连接并开始循环，终止 = 停止并断开串口。',
      tags: ['循环发送', '压测', '串口', 'crc', '自动发送'],
      permissions: ['serial']
    },
    component: () => import('./serial-send-loop/ToolView.vue')
  },
  {
    manifest: {
      id: 'modbus-master',
      name: 'Modbus RTU 主站',
      version: '0.1.0',
      category: 'serial',
      type: 'builtin',
      entry: 'modbus-master',
      icon: 'sliders',
      description: '按从站 / 功能码读写寄存器，自动校验 CRC 并可轮询。',
      detail:
        '选择串口与从站地址，填起始地址与数量后自动组帧发送，响应按功能码长度切分、' +
        '校验 CRC 并把寄存器值列成表，异常响应会翻译异常码。\n\n' +
        '支持 01 / 02 读线圈、03 / 04 读寄存器、06 写单寄存器；勾选轮询可按间隔重复请求，' +
        '右侧日志保留收发原始帧，便于对照从机行为。\n\n' +
        '接线与参数（8N1、无流控）由本工具固定，波特率需与从站一致。',
      tags: ['modbus', 'rtu', '主站', '寄存器', '轮询'],
      permissions: ['serial']
    },
    component: () => import('./modbus-master/ToolView.vue')
  },
  {
    manifest: {
      id: 'net-debug',
      name: 'TCP / UDP 调试',
      version: '0.1.0',
      category: 'serial',
      type: 'builtin',
      entry: 'net-debug',
      icon: 'link',
      description: 'TCP 客户端 / 服务端与 UDP 收发，文本与 HEX 双视图。',
      detail:
        '三种模式：TCP 客户端连接远端、TCP 服务端监听本机端口（可接多个客户端并选择目标发送）、' +
        'UDP 绑定本地端口并向目标地址发包。\n\n' +
        '支持文本与 HEX 输入，日志按时间戳区分 TX / RX / 系统事件，' +
        '底部统计收发字节数，适合调试 ESP32 联网、WiFi 模块透传与上位机联调。\n\n' +
        '启动 = 建立连接或开始监听，终止 = 断开；服务端关闭时子连接一并释放。',
      tags: ['tcp', 'udp', 'socket', '网络', '透传'],
      permissions: ['network']
    },
    component: () => import('./net-debug/ToolView.vue')
  },
  {
    manifest: {
      id: 'firmware-convert',
      name: '固件格式转换',
      version: '0.1.0',
      category: 'flash',
      type: 'builtin',
      entry: 'firmware-convert',
      icon: 'refresh',
      description: 'Intel HEX / SREC / BIN 互转，支持合并、填充与按段切分。',
      detail:
        '三种格式互相转换：粘贴或读取 Intel HEX、Motorola SREC、裸 BIN，' +
        '自动识别输入格式并拆成地址段，右键导出目标格式。\n\n' +
        '多文件合并：连续读取多个镜像会合并成一张地址空间，重叠处后载入的覆盖先载入的；' +
        '导出 BIN 时按最低地址对齐，空洞用指定的填充值（默认 0xFF）补齐。\n\n' +
        '右侧给出段数、总数据量、地址范围与空洞大小，并可按段单独复制 HEX 或另存为独立 BIN，' +
        '适用于把 bootloader + app 合成一个烧写文件、或从整片镜像里切出配置区。\n\n' +
        '导出可选 Intel HEX（自动插入 0x04 扩展地址记录）、SREC（S3 记录 + S7 结束）或裸 BIN。',
      tags: ['hex', 'srec', 'bin', '固件', '合并', '转换'],
      permissions: ['filesystem']
    },
    component: () => import('./firmware-convert/ToolView.vue')
  },
  {
    manifest: {
      id: 'firmware-diff',
      name: '固件比对与校验',
      version: '0.1.0',
      category: 'flash',
      type: 'builtin',
      entry: 'firmware-diff',
      icon: 'hash',
      description: '两版固件 MD5 / CRC 对照、差异区间定位与版本字段提取。',
      detail:
        '同时载入两个镜像，逐项给出大小、CRC-32、CRC-16/MODBUS、MD5 与首 16 字节对照，' +
        '一眼确认升级包是不是真的变了。\n\n' +
        '差异定位按字节比较，把连续不同的字节合并成区间列出，给出首个差异偏移、区间数与差异占比；' +
        '两版长度不同时单独标出多出的长度。\n\n' +
        '版本字段提取会扫描镜像里的可打印字符串，挑出像 V1.2.3、build 时间、rev 之类的行，' +
        '并标出所在偏移，用于确认烧错版本或核对 OTA 包。\n\n' +
        'MD5 与 CRC 均为本地计算，不联网、不调用外部命令。',
      tags: ['固件', '比对', 'md5', 'crc', '版本', 'ota'],
      permissions: ['filesystem']
    },
    component: () => import('./firmware-diff/ToolView.vue')
  },
  {
    manifest: {
      id: 'serial-isp',
      name: '串口 ISP 烧写',
      version: '0.1.0',
      category: 'flash',
      type: 'builtin',
      entry: 'serial-isp',
      icon: 'burn',
      description: '按 STM32 串口 bootloader 协议同步、擦除、写入并跳转运行。',
      detail:
        '面向 BOOT0 拉高后进 bootloader 的 STM32：启动即发送 0x7F 同步，读取 bootloader 版本与芯片 PID，' +
        '随后可一键完成擦除、分块写入、跳转运行。\n\n' +
        '写入按 0x31 命令分块（默认 256 B），自动补 0xFF 对齐并计算地址与数据校验和，' +
        '右侧日志按 TX / RX / OK / ERR 逐条记录收发字节，写入进度实时更新。\n\n' +
        '擦除方式可选：扩展擦除 0x44（F4 / F7 / L4 等）或标准擦除 0x43（老款 F1），' +
        '芯片不支持时切另一种即可。串口按 bootloader 要求使用 8E1，可在顶部切换校验位。\n\n' +
        '固件可读取 BIN / HEX / SREC 文件，或直接粘贴 HEX 文本；读取 HEX 时会自动按记录地址还原。',
      tags: ['isp', 'bootloader', 'stm32', '烧写', '串口'],
      permissions: ['serial', 'filesystem']
    },
    component: () => import('./serial-isp/ToolView.vue')
  },
  {
    manifest: {
      id: 'package-size',
      name: '封装尺寸速查',
      version: '0.1.0',
      category: 'hw',
      type: 'builtin',
      entry: 'package-size',
      icon: 'grid',
      description: '0402–2512 与 SOT / SOIC / QFN / LQFP 尺寸、间距与手焊焊盘建议。',
      detail:
        '按「贴片无源 / IC 封装 / 功率器件」三类列出常用封装，给出典型体尺寸、引脚间距与手焊焊盘建议。\n\n' +
        '画板前核对 0402 与 0603 的焊盘间距差多少、SOT-23-5 与 SOT-23 是不是同一个体、' +
        'LQFP-48 到底几毫米见方，比翻 datasheet 快得多。\n\n' +
        '无源件另标额定功率，功率器件标散热焊盘做法。尺寸为常见厂商典型值，' +
        '画 land pattern 时仍应以实际器件 datasheet 为准。\n\n' +
        '顶部可按关键词过滤，例如输入 QFN 或 0603。',
      tags: ['封装', 'footprint', '0402', '0603', 'qfn', 'lqfp', 'sot', '焊盘'],
      permissions: []
    },
    component: () => import('./package-size/ToolView.vue')
  },
  {
    manifest: {
      id: 'smd-code',
      name: '丝印反查型号',
      version: '0.1.0',
      category: 'hw',
      type: 'builtin',
      entry: 'smd-code',
      icon: 'hash',
      description: '输入 SOT-23 / SOD-123 表面丝印，检索可能的器件型号。',
      detail:
        '维修、抄板时器件只剩两三个字符的丝印，输入 J3Y、702、662K、A09T 这类马克码，' +
        '即可从本地库查出可能的型号、封装与类别。\n\n' +
        '库内收 SOT-23 三极管（MMBT / BC846 / BC847 / S901x / S8050 系列）、' +
        '常见 MOS、二极管（BAV99 / BAT54 / 1N4148W）、TL431 基准与 XC6206 LDO。\n\n' +
        '同码多解会直接提示——例如 1A 既可能是 MMBT3904 也可能是 BC846A，' +
        '右侧给出「封装 → 引脚数 → 在路电压 → 周边电路」的确认顺序。\n\n' +
        '库覆盖有限，查不到时按封装与电路位置反推，或翻厂商 datasheet 的 marking 表。',
      tags: ['丝印', 'marking', 'smd', 'sot-23', '反查', '维修'],
      permissions: []
    },
    component: () => import('./smd-code/ToolView.vue')
  },
  {
    manifest: {
      id: 'pinout',
      name: '接口引脚定义',
      version: '0.1.0',
      category: 'hw',
      type: 'builtin',
      entry: 'pinout',
      icon: 'usb',
      description: 'USB、SWD、JTAG、UART、FTDI、JST 等常见接口的引脚定义。',
      detail:
        '左侧选连接器，右侧按引脚号列出名称、类型与说明，覆盖 USB-A / Micro-B / Mini-B / Type-C 16P、' +
        'SWD 4P、SWD 20P、JTAG 20P、UART 4P 排针、FTDI 6P、JST-XH 与 CAN 端子。\n\n' +
        '每页底部给出接线要点：TX 接 RX、Type-C 两个 CC 都要 5.1 kΩ 下拉、' +
        'SWD 20P 的 7 脚是防呆 KEY、CAN 端子两种顺序怎么分辨。\n\n' +
        '引脚编号统一按 datasheet 正面视图，并附「公母座镜像」提醒——' +
        '电源接反多数就是栽在编号方向上。',
      tags: ['引脚', 'pinout', 'usb', 'swd', 'jtag', 'uart', 'type-c', 'jst'],
      permissions: []
    },
    component: () => import('./pinout/ToolView.vue')
  },
  {
    manifest: {
      id: 'power-select',
      name: '电源选型',
      version: '0.1.0',
      category: 'hw',
      type: 'builtin',
      entry: 'power-select',
      icon: 'plug',
      description: '同一工况下比较 LDO 与 DCDC 的损耗、温升与效率。',
      detail:
        '填输入 / 输出电压、负载电流、静态电流、压差与封装热阻，一次算出 LDO 的热耗、温升、结温与效率，' +
        '同时给出 DCDC 方案的输入电流与损耗。\n\n' +
        '结论区会直接点出问题：压差不够、结温超过 125 ℃、损耗过大、或者「大电流 + 大压差应该改 DCDC」。\n\n' +
        '内置三组常用工况（5 V→3.3 V/0.3 A、24 V→5 V/2 A、12 V→3.3 V/0.5 A）可一键载入。' +
        'θJA 参考值写在参数下方，布板时按实际铜箔面积再留余量。',
      tags: ['电源', 'ldo', 'dcdc', '温升', '效率', '压差', '选型'],
      permissions: []
    },
    component: () => import('./power-select/ToolView.vue')
  },
  {
    manifest: {
      id: 'bom-organize',
      name: 'BOM 整理',
      version: '0.1.0',
      category: 'hw',
      type: 'builtin',
      entry: 'bom-organize',
      icon: 'list',
      description: '粘贴清单去重合并位号，汇总数量与成本，导出 CSV。',
      detail:
        '从 Excel / WPS 复制整块 BOM 粘进来，按「型号 + 封装」合并行：位号拼在一起，数量自动修正，' +
        '单价保留，算出小计与总价。\n\n' +
        '有表头时按名字认列（位号 / 型号 / 规格 / 封装 / 数量 / 单价，同义词已内置），' +
        '没有表头时按同样顺序取列；Tab、逗号、分号分隔都能识别。\n\n' +
        '「复制 CSV」得到标准逗号分隔文本，粘进 Excel 另存为 xlsx 即可交付。' +
        '右侧同时显示种类数、总数量、成本合计与缺单价的行数。',
      tags: ['bom', '物料', '去重', '位号', '成本', 'csv', 'excel'],
      permissions: []
    },
    component: () => import('./bom-organize/ToolView.vue')
  },
  {
    manifest: {
      id: 'ref-circuit',
      name: '参考电路速算',
      version: '0.1.0',
      category: 'hw',
      type: 'builtin',
      entry: 'ref-circuit',
      icon: 'wave',
      description: '复位、BOOT0、晶振、I2C、CAN、RS485、USB、ADC 滤波的取值与坑。',
      detail:
        '八类最常画错的接口电路，选中即给参数与结论：\n\n' +
        '复位 RC 延时、晶振两端负载电容、I2C 上拉允许区间（按上升时间与灌电流双向夹）、' +
        'CAN 终端等效阻抗、RS485 fail-safe 偏置电阻、ADC 前级 RC 的截止频率与建立时间。\n\n' +
        'BOOT0 与 USB 给引脚状态表与器件取值表。每页下方附实际布板要点：' +
        'NRST 不要挂 LED、晶振电容宁小勿大、偏置只在总线一端加、Type-C 两个 CC 都要下拉。',
      tags: ['参考电路', '复位', '晶振', 'i2c', 'can', 'rs485', 'usb', 'adc'],
      permissions: []
    },
    component: () => import('./ref-circuit/ToolView.vue')
  },
  {
    manifest: {
      id: 'env-check',
      name: '环境自检',
      version: '0.1.0',
      category: 'sys',
      type: 'builtin',
      entry: 'env-check',
      icon: 'check',
      description: '一键检测编译器、调试器、构建工具与烧录工具是否就绪。',
      detail:
        '点「启动」即开始检测，逐项列出 Arm GNU 工具链、arm-none-eabi-gdb、Python、Node.js、Git、' +
        'make、CMake、Ninja、OpenOCD、pyOCD、esptool、avrdude、J-Link、STM32CubeProgrammer CLI、' +
        'Keil 与 STM32CubeMX 的可用状态、版本与可执行文件路径。\n\n' +
        '命令行工具用 where 定位后跑版本参数；GUI 工具只按常见安装目录判断存在，不会弹窗。\n\n' +
        '右侧同时列出当前串口与 USB 设备，确认调试器有没有被系统识别。' +
        '缺失项会写进日志，方便贴给别人安排环境。',
      tags: ['环境', '自检', 'gcc', 'openocd', 'jlink', 'python', '工具链'],
      permissions: ['process', 'usb']
    },
    component: () => import('./env-check/ToolView.vue')
  },
  {
    manifest: {
      id: 'device-enum',
      name: '设备枚举',
      version: '0.1.0',
      category: 'sys',
      type: 'builtin',
      entry: 'device-enum',
      icon: 'usb',
      description: '列出 USB 设备与串口，显示 VID / PID、序列号与 COM 号。',
      detail:
        '枚举当前接入的 USB 设备，展示设备名、类别、VID:PID、序列号、COM 号与在线状态，' +
        '顶部单独列出可用串口，可按关键词过滤或只看带 COM 的设备。\n\n' +
        '插拔调试器后点「刷新」即可，用来确认是驱动问题还是接线问题：' +
        'ST-Link 是 0483、J-Link 是 1366、CH340 是 1A86、CP210x 是 10C4。\n\n' +
        '「复制列表」把当前结果按 Tab 分隔复制，可直接贴进表格或聊天。',
      tags: ['设备', 'usb', 'vid', 'pid', '串口', 'com', '驱动'],
      permissions: ['usb']
    },
    component: () => import('./device-enum/ToolView.vue')
  },
  {
    manifest: {
      id: 'port-owner',
      name: '端口占用排查',
      version: '0.1.0',
      category: 'sys',
      type: 'builtin',
      entry: 'port-owner',
      icon: 'link',
      description: '查某个 TCP / UDP 端口被哪个进程占用，给出 PID 与结束命令。',
      detail:
        '输入端口号后列出所有相关记录：协议、本地地址、远端地址、连接状态、PID 与进程名，' +
        '每行可一键复制 taskkill 命令。\n\n' +
        '数据来自 netstat -ano 与 tasklist，普通权限即可读取。' +
        '常用于「端口被占用起不来服务」「调试端口被旧进程占着」这类问题。\n\n' +
        '内置 1420 / 8080 / 3000 / 502 / 80 / 443 快捷按钮；空结果显示端口空闲。\n\n' +
        '注意串口不占 TCP 端口，串口打不开通常是别的串口工具抢先打开了，需另查。',
      tags: ['端口', '占用', 'netstat', 'pid', '进程', '调试'],
      permissions: ['process']
    },
    component: () => import('./port-owner/ToolView.vue')
  },
  {
    manifest: {
      id: 'binary-viewer',
      name: '二进制 / HEX 查看器',
      version: '0.1.0',
      category: 'sys',
      type: 'builtin',
      entry: 'binary-viewer',
      icon: 'doc',
      description: '只读查看固件字节，按地址跳转、按 16 / 32 位字对齐。',
      detail:
        '加载 bin / hex / 任意二进制文件，按 8 / 16 / 32 字节一行的 HEX + ASCII 视图分页显示，' +
        '地址列给出文件内偏移，可输入十六进制地址直接跳转（例如 0x08000000）。\n\n' +
        '「按 16 / 32 位字」把小端字节合成字显示，对照寄存器 dump 或查找向量表时更直观。\n\n' +
        '完全只读，不会修改文件；单文件上限 64 MB。当前页可一键复制成文本。',
      tags: ['hex', '二进制', '查看器', '固件', '偏移', 'dump'],
      permissions: ['filesystem']
    },
    component: () => import('./binary-viewer/ToolView.vue')
  },
  {
    manifest: {
      id: 'file-hash',
      name: '文件哈希校验',
      version: '0.1.0',
      category: 'sys',
      type: 'builtin',
      entry: 'file-hash',
      icon: 'hash',
      description: '批量计算 MD5 / SHA-256，可与官方校验值逐条比对。',
      detail:
        '把文件路径一行一个粘进来，批量算出大小、MD5 与 SHA-256，结果按行列出，点哈希值即可复制。\n\n' +
        '填了「期望校验值」后会自动比对，任一哈希一致即标「一致」，不一致标红——' +
        '烧录前对一遍能避免刷错升级包。\n\n' +
        '计算全部在本地完成，不上传文件；单个文件读取上限 64 MB，' +
        '读不到的文件单行标红，其余文件继续计算。',
      tags: ['哈希', 'md5', 'sha256', '校验', '固件', '完整性'],
      permissions: ['filesystem']
    },
    component: () => import('./file-hash/ToolView.vue')
  },
  {
    manifest: {
      id: 'log-filter',
      name: '日志过滤',
      version: '0.1.0',
      category: 'sys',
      type: 'builtin',
      entry: 'log-filter',
      icon: 'list',
      description: '关键字 / 正则过滤日志，支持取反、去重与高亮。',
      detail:
        '贴进编译输出、串口日志或 trace，按关键字（多个词任选其一）或正则筛出关心的行，' +
        '命中的部分直接高亮，行号保留原文行号。\n\n' +
        '四个开关：正则、忽略大小写、取反（保留不含关键字的行）、去重（按整行保留首次出现）。\n' +
        '去重后再配合取反，能快速把刷屏的调试打印剔掉，只留异常。\n\n' +
        '底部实时统计命中行数与去重数量，结果最多显示 2000 行，' +
        '「复制结果」给的是过滤后的纯文本，可直接贴进 issue。',
      tags: ['日志', '过滤', '正则', '去重', '高亮', '报错'],
      permissions: []
    },
    component: () => import('./log-filter/ToolView.vue')
  },
  {
    manifest: {
      id: 'code-snippets',
      name: '代码片段库',
      version: '0.2.0',
      category: 'doc',
      type: 'builtin',
      entry: 'code-snippets',
      icon: 'doc',
      description: '常用外设初始化与驱动片段，搜索后一键复制。',
      detail:
        '18 段基于 STM32 HAL 的常用代码：GPIO 输出 / 输入消抖 / 外部中断、UART 中断接收、UART DMA + 空闲中断收不定长、' +
        'printf 重定向（Keil 与 GCC 两版）、SPI 收发、I2C 扫描与读写寄存器、ADC 单次平均与 DMA 连续采样、' +
        '定时器 1 ms 中断、PWM 占空比、独立看门狗、DWT 微秒延时、FreeRTOS 任务与队列、临界区、STOP 低功耗。\n\n' +
        '每段都附一句注意事项：比如 Receive_IT 必须重新挂起、IDLE 中断长度要用 NDTR 反算、' +
        'DMA 的 ADC 缓冲要防半更新、IWDG 不能放在中断里喂。\n\n' +
        '左侧按外设分组，支持中英文关键词搜索，右侧一键复制整段代码。\n\n' +
        '内置片段固定只读；可以「复制为我的片段」后改成自己的，也可以直接新增片段：标题、分类、代码上方的一行注释都能自己填，' +
        '分类输入新名字即自动创建。自己的片段可以加只读锁防误改误删，数据存在本机，重装或清缓存会丢。',
      tags: ['代码', '片段', 'hal', 'stm32', 'uart', 'i2c', 'spi', 'adc', 'freertos'],
      permissions: []
    },
    component: () => import('./code-snippets/ToolView.vue')
  },
  {
    manifest: {
      id: 'error-codes',
      name: '错误码速查',
      version: '0.1.0',
      category: 'doc',
      type: 'builtin',
      entry: 'error-codes',
      icon: 'hash',
      description: 'HAL 状态、外设错误位、HardFault、errno、FreeRTOS 返回码对照。',
      detail:
        '一次查全五类返回码：HAL_StatusTypeDef（OK / ERROR / BUSY / TIMEOUT）、' +
        'UART / I2C / SPI / ADC 的 ErrorCode 位、Cortex-M 的 CFSR 故障位、Newlib errno、FreeRTOS 返回值。\n\n' +
        '每条给出含义与排查方向：I2C 的 AF（应答失败）先扫地址再查上拉，' +
        'CFSR 的 PRECISERR 要读 BFAR 定位出错地址，ENOSYS 通常是 newlib 桩函数没写。\n\n' +
        '可按分类筛选或直接搜 HAL_OK、0x04、除零，点行首名称复制。',
      tags: ['错误码', 'hal', 'cfsr', 'hardfault', 'errno', 'freertos', 'errorcode'],
      permissions: []
    },
    component: () => import('./error-codes/ToolView.vue')
  },
  {
    manifest: {
      id: 'build-errors',
      name: '编译链接报错速查',
      version: '0.1.0',
      category: 'doc',
      type: 'builtin',
      entry: 'build-errors',
      icon: 'term',
      description: 'Keil / GCC / ld / CMake 常见报错的成因与处理办法。',
      detail:
        '收 20 条最常撞到的报错：L6218E 未定义符号、L6200E 重复定义、L6406E 空间不足、L6915E 半主机冲突、' +
        'undefined reference、multiple definition、找不到头文件、newlib 桩函数缺失、FLASH / RAM 溢出、' +
        'cannot find -lxxx、CMake 找不到编译器；另含烧录类的「目标找不到」「Flash Download failed」。\n\n' +
        '每条给出报错原文片段、成因（为什么会出现）与具体处理步骤，' +
        '避免只知道「加 extern」却不知道为什么要加。\n\n' +
        '左侧按 Keil / GCC / ld / CMake / 烧录 分类，支持关键词搜索，报错原文与全文都能复制。',
      tags: ['报错', 'keil', 'gcc', 'ld', 'cmake', '链接', '编译', 'armlink'],
      permissions: []
    },
    component: () => import('./build-errors/ToolView.vue')
  },
  {
    manifest: {
      id: 'image-oled',
      name: '图片转 OLED 字模',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'image-oled',
      icon: 'grid',
      description: '图片缩放 + 二值化，按 M×N 像素输出 SSD1306 页格式 C 数组。',
      detail:
        '载入 PNG / JPG / BMP / GIF，按设定的 M×N 像素（默认 128×64）缩略并二值化，' +
        '结果按 SSD1306 页格式打包成 C 数组：每 8 行一页，同一列 8 个像素纵向装进一个字节。\n\n' +
        '宽高都可以改，8–256 × 8–128，改完立即重算；阈值用滑杆或数字微调，可反色把黑底白图翻成白底黑图。\n\n' +
        '实时点阵预览按像素放大显示，绿色就是要写 0x01 的点；底部给出字节数、页数与点亮像素数量，' +
        'C 数组一键复制即可贴进工程。\n\n' +
        '没准备图片时点「示例图案」，用内置图形先确认取模方向和字节序。',
      tags: ['oled', '字模', '取模', 'ssd1306', '图片', '点阵', 'c 数组'],
      permissions: ['filesystem']
    },
    component: () => import('./image-oled/ToolView.vue')
  },
  {
    manifest: {
      id: 'text-oled',
      name: '汉字转 OLED 字模',
      version: '0.1.0',
      category: 'calc',
      type: 'builtin',
      entry: 'text-oled',
      icon: 'doc',
      description: '按字体渲染汉字点阵，字格可配，支持导入 ttf / otf 字体。',
      detail:
        '输入最多 32 个字，选择字体与字号，设置字格宽高（默认 16×16），按 SSD1306 页格式输出每个字的 C 数组。\n\n' +
        '字体可选系统里的黑体、宋体、微软雅黑、楷体、仿宋、等线、Consolas，' +
        '也能填路径导入 .ttf / .otf 字体直接参与渲染；字号与字格分开设置，字格比字号大 1–2 px 更耐看。\n\n' +
        '文字上下偏移时用「垂直微调」修正；阈值可调，支持反色。点阵预览按字排开，' +
        '变量名带 Unicode 码位（如 han_4F60），方便按字查表。\n\n' +
        '导入的字体只在本机内存注册，重启后需重新导入。',
      tags: ['oled', '字模', '取模', '汉字', '字体', 'ssd1306', '点阵'],
      permissions: ['filesystem']
    },
    component: () => import('./text-oled/ToolView.vue')
  }
]

export const builtinManifests = builtinTools.map((t) => t.manifest)

export function findBuiltin(id: string): BuiltinToolModule | undefined {
  return builtinTools.find((t) => t.manifest.id === id)
}
