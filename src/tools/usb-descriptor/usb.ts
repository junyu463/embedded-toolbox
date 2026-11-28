/** USB 描述符链解析：设备、配置、接口、端点、字符串。 */

export interface UsbRow {
  offset: number
  length: number
  type: string
  detail: string
}

export interface UsbParse {
  rows: UsbRow[]
  device: { label: string; value: string }[]
  error?: string
}

const TYPE_NAMES: Record<number, string> = {
  0x01: '设备描述符',
  0x02: '配置描述符',
  0x03: '字符串描述符',
  0x04: '接口描述符',
  0x05: '端点描述符',
  0x06: '设备限定符',
  0x07: '其他速度配置',
  0x0b: '接口关联（IAD）',
  0x21: 'HID 描述符',
  0x22: 'HID 报告描述符',
  0x24: 'CS 接口描述符',
  0x25: 'CS 端点描述符'
}

const CLASS_NAMES: Record<number, string> = {
  0x00: '由接口定义',
  0x01: '音频',
  0x02: 'CDC 通信',
  0x03: 'HID',
  0x05: '物理',
  0x06: '图像',
  0x07: '打印机',
  0x08: '大容量存储',
  0x09: 'Hub',
  0x0a: 'CDC 数据',
  0x0b: '智能卡',
  0x0d: '内容安全',
  0x0e: '视频',
  0xdc: '诊断设备',
  0xe0: '无线控制器',
  0xef: '杂类',
  0xfe: '应用特定',
  0xff: '厂商自定义'
}

const TRANSFER: Record<number, string> = { 0: '控制', 1: '等时', 2: '批量', 3: '中断' }

const hex2 = (v: number) => '0x' + v.toString(16).toUpperCase().padStart(2, '0')
const hex4 = (v: number) => '0x' + v.toString(16).toUpperCase().padStart(4, '0')

function u16le(bytes: Uint8Array, i: number): number {
  return bytes[i] | ((bytes[i + 1] ?? 0) << 8)
}

function utf16le(bytes: Uint8Array, start: number, end: number): string {
  let out = ''
  for (let i = start; i + 1 < end; i += 2) out += String.fromCharCode(u16le(bytes, i))
  return out
}

export function parseUsbDescriptors(bytes: Uint8Array): UsbParse {
  const rows: UsbRow[] = []
  const device: { label: string; value: string }[] = []
  let offset = 0

  while (offset + 2 <= bytes.length) {
    const length = bytes[offset]
    const type = bytes[offset + 1]
    if (length < 2) {
      return { rows, device, error: `偏移 ${offset} 处描述符长度为 ${length}，无法继续解析` }
    }
    if (offset + length > bytes.length) {
      return { rows, device, error: `偏移 ${offset} 处描述符声明 ${length} 字节，超出数据长度` }
    }
    const body = bytes.subarray(offset, offset + length)
    const typeName = TYPE_NAMES[type] ?? '未知类型'
    let detail = ''

    switch (type) {
      case 0x01: {
        const bcdUsb = u16le(body, 2)
        const bcdDevice = u16le(body, 12)
        detail =
          `USB ${(bcdUsb >> 8)}.${(bcdUsb & 0xff).toString(16).padStart(2, '0')} · ` +
          `VID ${hex4(u16le(body, 8))} PID ${hex4(u16le(body, 10))} · ` +
          `类 ${hex2(body[4])}/${hex2(body[5])}/${hex2(body[6])} · 端点0 ${body[7]} 字节 · 配置数 ${body[17]}`
        device.push(
          { label: 'USB 版本', value: `${(bcdUsb >> 8)}.${(bcdUsb & 0xff).toString(16).padStart(2, '0')}` },
          { label: '厂商 ID', value: hex4(u16le(body, 8)) },
          { label: '产品 ID', value: hex4(u16le(body, 10)) },
          { label: '设备版本', value: `${(bcdDevice >> 8)}.${(bcdDevice & 0xff).toString(16).padStart(2, '0')}` },
          { label: '设备类', value: `${hex2(body[4])} ${CLASS_NAMES[body[4]] ?? '未知'}` },
          { label: '配置数量', value: `${body[17]}` }
        )
        break
      }
      case 0x02: {
        const total = u16le(body, 2)
        const power = body[8] * 2
        const attributes = body[7]
        detail =
          `总长 ${total} · ${body[4]} 个接口 · 配置值 ${body[5]} · ` +
          `${attributes & 0x80 ? '总线供电' : '自供电'} · 最大 ${power} mA`
        device.push({ label: '配置总长', value: `${total} 字节` }, { label: '最大电流', value: `${power} mA` })
        break
      }
      case 0x03: {
        if (length > 2 && body[2] === 0x04 && body[3] === 0x03) {
          detail = '语言 ID 列表'
        } else if (length > 2) {
          detail = `"${utf16le(body, 2, length)}"`
        } else {
          detail = '空字符串'
        }
        break
      }
      case 0x04: {
        detail =
          `接口 ${body[2]}（备用 ${body[3]}）· 端点 ${body[4]} · ` +
          `类 ${hex2(body[5])} ${CLASS_NAMES[body[5]] ?? ''} · 子类 ${hex2(body[6])} · 协议 ${hex2(body[7])}`
        break
      }
      case 0x05: {
        const addr = body[2]
        const attrs = body[3]
        detail =
          `端点 ${hex2(addr)}（${addr & 0x80 ? 'IN' : 'OUT'}${addr & 0x0f}）· ` +
          `${TRANSFER[attrs & 0x03]} · ${transfers(u16le(body, 4) & 0x7ff)} · 间隔 ${body[6]}`
        break
      }
      case 0x0b: {
        detail = `接口 ${body[2]}–${body[3]} · 类 ${hex2(body[4])} ${CLASS_NAMES[body[4]] ?? ''}`
        break
      }
      case 0x21: {
        detail = `HID ${(body[2] << 8) | body[3]} · 报告描述符长度 ${u16le(body, 5)}`
        break
      }
      default:
        detail = Array.from(body.subarray(2), (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')
        break
    }

    rows.push({ offset, length, type: `${hex2(type)} ${typeName}`, detail })
    offset += length
  }

  if (!rows.length) return { rows, device, error: '没有可解析的描述符，请检查 HEX 数据' }
  return { rows, device }
}

/** wMaxPacketSize 的低 11 位为包长，高 4 位为每微帧附加事务数 */
function transfers(wMaxPacketSize: number): string {
  return `${wMaxPacketSize} 字节/包`
}
