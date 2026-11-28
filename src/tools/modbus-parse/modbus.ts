/** Modbus RTU 帧解析：地址、功能码、数据域与 CRC 校验。 */
import { CRC_PRESETS, crcCompute } from '@/tools/crc-calc/crc'

const CRC16 = CRC_PRESETS.find((p) => p.name.startsWith('CRC-16/MODBUS'))!

const FUNC_NAMES: Record<number, string> = {
  0x01: '读线圈',
  0x02: '读离散输入',
  0x03: '读保持寄存器',
  0x04: '读输入寄存器',
  0x05: '写单个线圈',
  0x06: '写单个寄存器',
  0x0f: '写多个线圈',
  0x10: '写多个寄存器',
  0x16: '屏蔽写寄存器',
  0x17: '读写多个寄存器'
}

const NRC_NAMES: Record<number, string> = {
  0x01: '非法功能',
  0x02: '非法数据地址',
  0x03: '非法数据值',
  0x04: '从站设备故障',
  0x05: '确认（命令处理中）',
  0x06: '从站设备忙',
  0x08: '存储奇偶性差错',
  0x0a: '网关路径不可用',
  0x0b: '网关目标设备无响应'
}

export interface ModbusField {
  name: string
  value: string
}

export interface ModbusFrame {
  kind: '请求' | '响应' | '异常响应' | '未知'
  slave: string
  func: string
  funcName: string
  crcOk: boolean
  crcText: string
  fields: ModbusField[]
  values: { label: string; items: string[] }[]
  notes: string[]
}

const hex2 = (v: number) => '0x' + v.toString(16).toUpperCase().padStart(2, '0')
const hex4 = (v: number) => '0x' + v.toString(16).toUpperCase().padStart(4, '0')

export function parseModbusFrame(bytes: Uint8Array): ModbusFrame {
  const n = bytes.length
  const u16 = (i: number) => (bytes[i] << 8) | bytes[i + 1]
  const fields: ModbusField[] = []
  const values: ModbusFrame['values'] = []
  const notes: string[] = []

  if (n < 4) {
    return {
      kind: '未知', slave: '—', func: '—', funcName: '—', crcOk: false, crcText: '帧太短',
      fields, values, notes: ['RTU 帧至少包含 地址 + 功能码 + 2 字节 CRC']
    }
  }

  const slave = bytes[0]
  const func = bytes[1]
  const crcGot = bytes[n - 2] | (bytes[n - 1] << 8)
  const crcCalc = crcCompute(bytes.slice(0, n - 2), CRC16)
  const crcOk = crcGot === crcCalc

  fields.push({ name: '从站地址', value: `${hex2(slave)}（${slave}）` })
  fields.push({ name: '功能码', value: `${hex2(func & 0x7f)}` })
  fields.push({
    name: 'CRC',
    value: `${hex4(crcGot)} ${crcOk ? '校验通过' : `应为 ${hex4(crcCalc)}`}`
  })
  if (!crcOk) notes.push('CRC 不匹配：可能帧未接收完整、或者并非 RTU 格式')

  if (func & 0x80) {
    const nrc = bytes[2] ?? 0
    fields.push({ name: '异常码', value: `${hex2(nrc)}（${NRC_NAMES[nrc] ?? '未知异常码'}）` })
    notes.push(`从站返回异常响应，原因：${NRC_NAMES[nrc] ?? '未知'}`)
    return {
      kind: '异常响应',
      slave: `${slave}`,
      func: `${hex2(func & 0x7f)}`,
      funcName: FUNC_NAMES[func & 0x7f] ?? '未知功能码',
      crcOk,
      crcText: crcOk ? '通过' : '不匹配',
      fields,
      values,
      notes
    }
  }

  const funcName = FUNC_NAMES[func] ?? '未知功能码'
  let kind: ModbusFrame['kind'] = '请求'
  const payload = bytes.slice(2, -2)

  switch (func) {
    case 0x01:
    case 0x02: {
      if (payload.length === 4) {
        const start = u16(2)
        const count = u16(4)
        fields.push({ name: '起始地址', value: `${start}（${hex4(start)}）` })
        fields.push({ name: '数量', value: `${count}` })
      } else if (payload.length >= 1) {
        kind = '响应'
        const count = payload[0]
        fields.push({ name: '字节数', value: `${count}` })
        const items: string[] = []
        for (let i = 0; i < count * 8; i++) {
          const byteIndex = 3 + (i >> 3)
          if (byteIndex >= n - 2) break
          items.push(`#${i}: ${(bytes[byteIndex] >> (i & 7)) & 1}`)
        }
        values.push({ label: '线圈状态', items })
      }
      break
    }
    case 0x03:
    case 0x04: {
      if (payload.length === 4) {
        const start = u16(2)
        const count = u16(4)
        fields.push({ name: '起始地址', value: `${start}（${hex4(start)}）` })
        fields.push({ name: '寄存器数量', value: `${count}` })
      } else if (payload.length >= 1) {
        kind = '响应'
        const count = payload[0]
        fields.push({ name: '字节数', value: `${count}` })
        const items: string[] = []
        for (let i = 0; i < Math.floor(count / 2); i++) {
          const addr = i
          const value = u16(3 + i * 2)
          items.push(`#${addr}: ${hex4(value)}（${value}）`)
        }
        values.push({ label: '寄存器值', items })
      }
      break
    }
    case 0x05: {
      const addr = u16(2)
      const raw = u16(4)
      fields.push({ name: '线圈地址', value: `${addr}（${hex4(addr)}）` })
      fields.push({ name: '写入值', value: `${hex4(raw)}（${raw === 0xff00 ? 'ON' : raw === 0 ? 'OFF' : '非法值'}）` })
      break
    }
    case 0x06: {
      const addr = u16(2)
      const raw = u16(4)
      fields.push({ name: '寄存器地址', value: `${addr}（${hex4(addr)}）` })
      fields.push({ name: '写入值', value: `${hex4(raw)}（${raw}）` })
      break
    }
    case 0x0f: {
      const start = u16(2)
      const count = u16(4)
      const byteCount = payload[4] ?? 0
      fields.push({ name: '起始地址', value: `${start}（${hex4(start)}）` })
      fields.push({ name: '线圈数量', value: `${count}` })
      fields.push({ name: '字节数', value: `${byteCount}` })
      const items: string[] = []
      for (let i = 0; i < count; i++) {
        const byteIndex = 7 + (i >> 3)
        if (byteIndex >= n - 2) break
        items.push(`#${i}: ${(bytes[byteIndex] >> (i & 7)) & 1}`)
      }
      values.push({ label: '写入线圈', items })
      break
    }
    case 0x10: {
      const start = u16(2)
      const count = u16(4)
      const byteCount = payload[4] ?? 0
      fields.push({ name: '起始地址', value: `${start}（${hex4(start)}）` })
      fields.push({ name: '寄存器数量', value: `${count}` })
      fields.push({ name: '字节数', value: `${byteCount}` })
      const items: string[] = []
      for (let i = 0; i < Math.floor(byteCount / 2); i++) {
        const value = u16(7 + i * 2)
        items.push(`#${i}: ${hex4(value)}（${value}）`)
      }
      values.push({ label: '写入寄存器', items })
      break
    }
    default: {
      kind = '未知'
      fields.push({ name: '数据域', value: '+ ' + Array.from(payload, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ') })
      notes.push('未收录该功能码的字段定义，仅列出原始数据域')
      break
    }
  }

  if (kind === '请求') notes.push('按长度推断为请求帧（数据域 4 字节）')
  if (kind === '响应') notes.push('按长度推断为响应帧')

  return {
    kind,
    slave: `${slave}`,
    func: `${hex2(func)}`,
    funcName,
    crcOk,
    crcText: crcOk ? '通过' : '不匹配',
    fields,
    values,
    notes
  }
}
