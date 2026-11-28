/** UDS（ISO 14229）报文解析：服务、子功能、DID 与否定响应码。 */

export interface UdsField {
  name: string
  value: string
}

export interface UdsParse {
  kind: '请求' | '肯定响应' | '否定响应' | '未知'
  service: string
  serviceName: string
  fields: UdsField[]
  notes: string[]
}

const SERVICES: Record<number, string> = {
  0x10: '诊断会话控制',
  0x11: 'ECU 复位',
  0x14: '清除诊断信息',
  0x19: '读取 DTC 信息',
  0x22: '按标识符读数据',
  0x23: '按地址读内存',
  0x27: '安全访问',
  0x28: '通信控制',
  0x2e: '按标识符写数据',
  0x2f: '输入输出控制',
  0x31: '例程控制',
  0x34: '请求下载',
  0x35: '请求上传',
  0x36: '传输数据',
  0x37: '请求传输退出',
  0x3e: '保持连接',
  0x85: '控制 DTC 设置'
}

const NRC: Record<number, string> = {
  0x10: '一般拒绝',
  0x11: '服务不支持',
  0x12: '子功能不支持',
  0x13: '报文长度或格式错误',
  0x21: '忙，请重试',
  0x22: '条件不满足',
  0x24: '请求序列错误',
  0x25: '请求序列无响应',
  0x31: '请求超出范围',
  0x33: '安全访问被拒绝',
  0x35: '密钥无效',
  0x36: '超过尝试次数',
  0x37: '延时未到',
  0x70: '上传下载不被接受',
  0x71: '传输数据中止',
  0x72: '编程失败',
  0x73: '块序号错误',
  0x78: '响应挂起（请求已收到）',
  0x7e: '当前会话不支持该子功能',
  0x7f: '当前会话不支持该服务'
}

const SUBS: Record<number, Record<number, string>> = {
  0x10: { 0x01: '默认会话', 0x02: '编程会话', 0x03: '扩展会话', 0x04: '安全系统会话' },
  0x11: {
    0x01: '硬复位',
    0x02: '点火开关关闭再打开',
    0x03: '软复位',
    0x04: '使能快速断电',
    0x05: '禁用快速断电'
  },
  0x19: {
    0x01: '按掩码统计 DTC 数量',
    0x02: '按状态掩码上报 DTC',
    0x04: '读 DTC 快照',
    0x06: '读 DTC 扩展数据'
  },
  0x27: { 0x01: '请求种子', 0x02: '发送密钥' },
  0x28: {
    0x00: '使能接收与发送',
    0x01: '使能接收、禁止发送',
    0x02: '禁止接收、使能发送',
    0x03: '禁止接收与发送'
  },
  0x31: { 0x01: '启动例程', 0x02: '停止例程', 0x03: '请求例程结果' },
  0x3e: { 0x00: '保持连接' },
  0x85: { 0x01: '打开 DTC 设置', 0x02: '关闭 DTC 设置' }
}

const DIDS: Record<number, string> = {
  0xf186: '当前诊断会话',
  0xf187: '应用软件标识',
  0xf188: '应用数据标识',
  0xf18a: '系统供应商标识',
  0xf18c: 'ECU 序列号',
  0xf190: 'VIN 车架号',
  0xf195: '系统供应商硬件号',
  0xf19e: 'ODX 文件标识'
}

const hex2 = (v: number) => '0x' + v.toString(16).toUpperCase().padStart(2, '0')
const hex4 = (v: number) => '0x' + v.toString(16).toUpperCase().padStart(4, '0')

export function parseUdsFrame(bytes: Uint8Array): UdsParse {
  const fields: UdsField[] = []
  const notes: string[] = []
  const n = bytes.length

  if (!n) return { kind: '未知', service: '—', serviceName: '—', fields, notes: ['没有数据'] }

  const sid = bytes[0]

  if (sid === 0x7f) {
    const reqSid = bytes[1] ?? 0
    const nrc = bytes[2] ?? 0
    fields.push({ name: '否定响应', value: `${hex2(sid)} ${hex2(reqSid)} ${hex2(nrc)}` })
    fields.push({ name: '请求服务', value: `${hex2(reqSid)} ${SERVICES[reqSid] ?? '未收录'}` })
    fields.push({ name: '否定响应码', value: `${hex2(nrc)} ${NRC[nrc] ?? '未收录'}` })
    notes.push(`ECU 拒绝请求：${NRC[nrc] ?? '未收录的否定响应码'}`)
    return { kind: '否定响应', service: hex2(reqSid), serviceName: SERVICES[reqSid] ?? '未收录', fields, notes }
  }

  const base = SERVICES[sid] ? sid : SERVICES[sid - 0x40] ? sid - 0x40 : undefined
  if (base === undefined) {
    fields.push({ name: '服务', value: hex2(sid) })
    fields.push({ name: '数据', value: Array.from(bytes.subarray(1), (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ') })
    notes.push('未收录该服务号，仅列出原始数据')
    return { kind: '未知', service: hex2(sid), serviceName: '未收录', fields, notes }
  }

  const isResponse = !SERVICES[sid]
  fields.push({ name: '服务', value: `${hex2(base)} ${SERVICES[base]}` })

  const sub = bytes[1]
  if (SUBS[base] && sub !== undefined) {
    const name = SUBS[base][sub & 0x7f]
    fields.push({ name: '子功能', value: `${hex2(sub & 0x7f)}${name ? ' ' + name : ' 未收录'}` })
  }

  const didOffset = 1
  if ((base === 0x22 || base === 0x2e || base === 0x2f) && n >= 3) {
    const did = (bytes[didOffset] << 8) | bytes[didOffset + 1]
    fields.push({ name: '标识符 DID', value: `${hex4(did)}${DIDS[did] ? ' ' + DIDS[did] : ''}` })
    const payload = bytes.subarray(3)
    if (payload.length) fields.push({ name: isResponse ? '数据' : '写入数据', value: asciiOrHex(payload) })
  } else if (base === 0x31 && n >= 4) {
    const rid = (bytes[2] << 8) | bytes[3]
    fields.push({ name: '例程标识', value: hex4(rid) })
    const payload = bytes.subarray(4)
    if (payload.length) fields.push({ name: '参数', value: asciiOrHex(payload) })
  } else if (n > 2) {
    fields.push({ name: '数据', value: asciiOrHex(bytes.subarray(2)) })
  }

  if (base === 0x27 && sub === 0x01) notes.push('安全访问：先请求种子，再发送对应密钥')
  if (base === 0x3e) notes.push('保持连接：防止 ECU 因超时退出当前会话')

  return {
    kind: isResponse ? '肯定响应' : '请求',
    service: hex2(base),
    serviceName: SERVICES[base],
    fields,
    notes
  }
}

function asciiOrHex(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')
  const text = Array.from(bytes, (b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '')).join('')
  return text.length >= 2 && text.length === bytes.length ? `${hex}  |  "${text}"` : hex
}
