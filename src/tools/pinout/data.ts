/** 常用接口 / 连接器的引脚定义。引脚编号以厂商 datasheet 的正面视图为准。 */

export interface PinRow {
  no: string
  name: string
  kind: string
  note: string
}

export interface Connector {
  id: string
  name: string
  pitch: string
  pins: PinRow[]
  tips: string
}

export const CONNECTORS: Connector[] = [
  {
    id: 'usb-a',
    name: 'USB-A 母座',
    pitch: '2.0 mm',
    pins: [
      { no: '1', name: 'VBUS', kind: '电源', note: '5 V，红线' },
      { no: '2', name: 'D-', kind: '数据', note: '白线' },
      { no: '3', name: 'D+', kind: '数据', note: '绿线' },
      { no: '4', name: 'GND', kind: '地', note: '黑线' }
    ],
    tips: '线色顺序是最容易记的口诀：红白绿黑。4 脚母座没有 ID 脚，OTG 识别要靠 Micro / Type-C。'
  },
  {
    id: 'usb-micro',
    name: 'USB Micro-B',
    pitch: '0.65 mm',
    pins: [
      { no: '1', name: 'VBUS', kind: '电源', note: '5 V' },
      { no: '2', name: 'D-', kind: '数据', note: '与 D+ 差分' },
      { no: '3', name: 'D+', kind: '数据', note: '与 D- 差分' },
      { no: '4', name: 'ID', kind: '控制', note: '设备端悬空，OTG 主机端接地' },
      { no: '5', name: 'GND', kind: '地', note: '外壳另有大焊盘接地' }
    ],
    tips: 'ID 脚悬空表示从设备（Device），接地表示主机（Host）。PADS / AD 里常见 5 脚 + 2 个固定脚共 7 个焊盘。'
  },
  {
    id: 'usb-mini',
    name: 'USB Mini-B',
    pitch: '0.8 mm',
    pins: [
      { no: '1', name: 'VBUS', kind: '电源', note: '5 V' },
      { no: '2', name: 'D-', kind: '数据', note: '' },
      { no: '3', name: 'D+', kind: '数据', note: '' },
      { no: '4', name: 'ID', kind: '控制', note: '悬空 / 接地区分 Device / Host' },
      { no: '5', name: 'GND', kind: '地', note: '' }
    ],
    tips: '老款 MP3、开发板常用，插拔寿命比 Micro 差，新设计不要再用。'
  },
  {
    id: 'usb-c-16p',
    name: 'USB Type-C 16P',
    pitch: '0.5 mm',
    pins: [
      { no: 'A1 / B12', name: 'GND', kind: '地', note: '插座两端' },
      { no: 'A4 / A9 / B4 / B9', name: 'VBUS', kind: '电源', note: '四个脚并联，走 1.5 A 以上' },
      { no: 'A5', name: 'CC1', kind: '控制', note: '设备端各接 5.1 kΩ 下拉到 GND' },
      { no: 'B5', name: 'CC2', kind: '控制', note: '同上，漏接会不识别或不能反向插' },
      { no: 'A6 / B6', name: 'D+', kind: '数据', note: '两组并联，只做 USB 2.0' },
      { no: 'A7 / B7', name: 'D-', kind: '数据', note: '两组并联' },
      { no: 'A8', name: 'SBU1', kind: '空脚', note: '16P 座通常无引出，悬空' },
      { no: 'B8', name: 'SBU2', kind: '空脚', note: '悬空' },
      { no: 'SHELL', name: 'SHIELD', kind: '地', note: '外壳，经 1 MΩ + 并联 1 nF 接 GND 可选' }
    ],
    tips: '16P 只出 USB 2.0，没有 TX/RX 超高速对。做受电设备时 CC1、CC2 必须各接 5.1 kΩ 下拉，否则多数充电器不供电；要 5 V 输入不做 PD 时可以只并 VBUS + 两个 CC 下拉。'
  },
  {
    id: 'swd-4p',
    name: 'SWD 4P（2.54 排针）',
    pitch: '2.54 mm',
    pins: [
      { no: '1', name: 'VCC / VTref', kind: '电源', note: '3.3 V，ST-Link 可对外供电' },
      { no: '2', name: 'SWDIO', kind: '数据', note: '对应 PA13 / TMS' },
      { no: '3', name: 'GND', kind: '地', note: '' },
      { no: '4', name: 'SWCLK', kind: '控制', note: '对应 PA14 / TCK' }
    ],
    tips: 'ST-Link V2 小辫子的常见顺序就是这四根（3.3V / SWDIO / GND / SWCLK）。板上建议加 4 脚排针并在 VCC 与 GND 间放 100 nF，同时把 NRST 单独引出更稳。有些板把顺序做成 VCC / SWCLK / GND / SWDIO，接错不烧片但连不上，接线前先用万用表量 GND。'
  },
  {
    id: 'swd-20p',
    name: 'SWD 20P（1.27 mm 标准）',
    pitch: '1.27 mm',
    pins: [
      { no: '1', name: 'VTref', kind: '电源', note: '目标板参考电压，必接' },
      { no: '2', name: 'SWDIO', kind: '数据', note: 'TMS' },
      { no: '3', name: 'GND', kind: '地', note: '' },
      { no: '4', name: 'SWCLK', kind: '控制', note: 'TCK' },
      { no: '5', name: 'GND', kind: '地', note: '' },
      { no: '6', name: 'SWO', kind: '数据', note: '可选，ITM 跟踪' },
      { no: '7', name: 'KEY', kind: '空脚', note: '防呆，座子上堵死' },
      { no: '8', name: 'NC / TDI', kind: '空脚', note: 'SWD 模式下不用' },
      { no: '9', name: 'GNDDetect', kind: '地', note: '' },
      { no: '10', name: 'nRESET', kind: '控制', note: '接目标 NRST' },
      { no: '11–19（奇数）', name: 'GND', kind: '地', note: '奇数脚几乎全是地' },
      { no: '12 / 14 / 16 / 18 / 20', name: 'NC', kind: '空脚', note: 'SWD 模式不用；JTAG 模式下 8 = TDI' }
    ],
    tips: '20P 是 Arm Cortex Debug 标准座，SWD 只用到 1/2/4/6/10 加若干地。注意 7 脚是 KEY（堵孔），插反插不进去；自己画板时别把 7 脚做成通孔，否则防呆失效。'
  },
  {
    id: 'jtag-20p',
    name: 'JTAG 20P（1.27 mm）',
    pitch: '1.27 mm',
    pins: [
      { no: '1', name: 'VTref', kind: '电源', note: '目标板参考电压' },
      { no: '2', name: 'TMS', kind: '数据', note: '即 SWDIO' },
      { no: '3', name: 'GND', kind: '地', note: '' },
      { no: '4', name: 'TCK', kind: '控制', note: '即 SWCLK' },
      { no: '5', name: 'GND', kind: '地', note: '' },
      { no: '6', name: 'TDO', kind: '数据', note: '即 SWO' },
      { no: '7', name: 'KEY', kind: '空脚', note: '防呆' },
      { no: '8', name: 'TDI', kind: '数据', note: 'JTAG 必需' },
      { no: '9', name: 'GND', kind: '地', note: '' },
      { no: '10', name: 'nRESET', kind: '控制', note: '' },
      { no: '11–19（奇数）', name: 'GND', kind: '地', note: '' },
      { no: '12 / 14 / 16 / 18 / 20', name: 'NC', kind: '空脚', note: '保留' }
    ],
    tips: '同一个 20P 座，SWD 与 JTAG 共用大部分脚：TMS = SWDIO、TCK = SWCLK、TDO = SWO、TDI 仅 JTAG 用。用 J-Link 时选 JTAG 还是 SWD 只影响固件里的调试口配置。'
  },
  {
    id: 'uart-4p',
    name: 'UART 4P 排针',
    pitch: '2.54 mm',
    pins: [
      { no: '常见 1', name: 'VCC', kind: '电源', note: '3.3 V 或 5 V，先量再插' },
      { no: '常见 2', name: 'TXD', kind: '数据', note: '模块发 → MCU 收' },
      { no: '常见 3', name: 'RXD', kind: '数据', note: 'MCU 发 → 模块收' },
      { no: '常见 4', name: 'GND', kind: '地', note: '' }
    ],
    tips: '排针顺序没有统一标准，VCC / TX / RX / GND 与 GND / VCC / TX / RX 两种都常见（后者多见于蓝牙模块）。接线原则：TX 接对方 RX、RX 接对方 TX、GND 必须共地；不确定时先只接 GND 和 RX 用示波器看波形。'
  },
  {
    id: 'ftdi-6p',
    name: 'FTDI 6P（下载口）',
    pitch: '2.54 mm',
    pins: [
      { no: '1', name: 'DTR', kind: '控制', note: '常经 0.1 µF 接 ESP32 EN / STM32 NRST' },
      { no: '2', name: 'RXD', kind: '数据', note: 'FTDI 收' },
      { no: '3', name: 'TXD', kind: '数据', note: 'FTDI 发' },
      { no: '4', name: 'VCC', kind: '电源', note: '可选 3.3 V / 5 V' },
      { no: '5', name: 'CTS', kind: '控制', note: '多数场合悬空' },
      { no: '6', name: 'GND', kind: '地', note: '' }
    ],
    tips: 'FTDI 标准 6 脚定义：DTR / RX / TX / VCC / CTS / GND（从上到下）。ESP32 自动下载需要 DTR 与 RTS 两路，6P 只有 DTR，另一路要用 RTS 单独引；STM32 ISP 只需 DTR 控复位 + TX/RX。'
  },
  {
    id: 'jst-xh',
    name: 'JST-XH 电池座',
    pitch: '2.5 mm',
    pins: [
      { no: '1', name: '正极', kind: '电源', note: '红线' },
      { no: '2', name: '负极', kind: '地', note: '黑线' }
    ],
    tips: 'JST-XH 2P 的 1 脚位置随厂商和座子方向会镜像，插之前先看壳体上的三角形标记（Pin1）。反接锂电会直接烧板，建议在板上加防反接 MOS 或肖特基。'
  },
  {
    id: 'can-4p',
    name: 'CAN 4P 接线端子',
    pitch: '3.5 / 3.81 mm',
    pins: [
      { no: '常见 1', name: 'VCC', kind: '电源', note: '12 V / 24 V 供电' },
      { no: '常见 2', name: 'GND', kind: '地', note: '' },
      { no: '常见 3', name: 'CAN_H', kind: '数据', note: '' },
      { no: '常见 4', name: 'CAN_L', kind: '数据', note: '' }
    ],
    tips: '工业端子常见两种顺序：VCC / GND / H / L 或 H / L / GND / VCC（后者多见于驱动器）。CAN_H 空闲约 2.5 V、显性 3.5 V，CAN_L 反之，上电量电平就能判断有没有接反。'
  }
]
