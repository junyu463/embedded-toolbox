/**
 * 固件镜像解析与导出：Intel HEX / Motorola SREC / 裸 BIN 三种格式互转。
 * 地址模型为「段列表」，重叠时后写入覆盖先写入，导出 BIN 时空洞按填充值补齐。
 */

export type FwFormat = 'ihex' | 'srec' | 'bin'

export interface Segment {
  addr: number
  data: Uint8Array
}

export interface FirmwareImage {
  segments: Segment[]
  format: FwFormat
  /** 解析过程中的告警，最多保留 5 条 */
  warnings: string[]
}

export interface ImageStats {
  total: number
  count: number
  min: number
  max: number
  span: number
  gaps: number
}

const HEX_DIGITS = /^[0-9a-fA-F]+$/

function warn(list: string[], text: string): void {
  if (list.length < 5) list.push(text)
}

function ascii(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join('')
}

function bytesOf(data: Uint8Array): number[] {
  return Array.from(data)
}

/* ---------------- 解析 ---------------- */

/** Intel HEX：逐记录解析，支持 02 / 04 扩展地址记录 */
export function parseIhex(text: string, warnings: string[] = []): Segment[] {
  const raw: Segment[] = []
  let base = 0

  for (const line of text.split(/\r?\n/)) {
    const row = line.trim()
    if (!row) continue
    if (!row.startsWith(':')) {
      warn(warnings, `跳过非记录行：${row.slice(0, 24)}`)
      continue
    }

    const body = row.slice(1)
    if (!HEX_DIGITS.test(body) || body.length < 10 || body.length % 2 !== 0) {
      warn(warnings, `记录长度非法：${row.slice(0, 24)}`)
      continue
    }

    const bytes = []
    for (let i = 0; i < body.length; i += 2) bytes.push(parseInt(body.slice(i, i + 2), 16))

    const len = bytes[0]
    const addr = (bytes[1] << 8) | bytes[2]
    const type = bytes[3]
    const data = bytes.slice(4, 4 + len)
    if (data.length !== len) {
      warn(warnings, `数据长度与记录头不符：${row.slice(0, 24)}`)
      continue
    }

    const sum = bytes.slice(0, 4 + len).reduce((a, b) => a + b, 0)
    const check = (0x100 - (sum & 0xff)) & 0xff
    if (check !== bytes[4 + len]) {
      warn(warnings, `校验和不匹配：偏移 ${raw.length} 行`)
      continue
    }

    if (type === 0x00) raw.push({ addr: base + addr, data: new Uint8Array(data) })
    else if (type === 0x02) base = ((data[0] << 8) | data[1]) << 4
    else if (type === 0x04) base = ((data[0] << 8) | data[1]) << 16
    else if (type === 0x01) break
  }

  return normalize(raw)
}

/** Motorola SREC：S1 / S2 / S3 为数据记录，S7 / S8 / S9 为结束记录 */
export function parseSrec(text: string, warnings: string[] = []): Segment[] {
  const raw: Segment[] = []

  for (const line of text.split(/\r?\n/)) {
    const row = line.trim()
    if (!row) continue
    if (!/^S[0-9]/.test(row)) {
      warn(warnings, `跳过非记录行：${row.slice(0, 24)}`)
      continue
    }

    const body = row.slice(2)
    if (!HEX_DIGITS.test(body) || body.length % 2 !== 0) {
      warn(warnings, `记录长度非法：${row.slice(0, 24)}`)
      continue
    }

    const bytes = []
    for (let i = 0; i < body.length; i += 2) bytes.push(parseInt(body.slice(i, i + 2), 16))

    const count = bytes[0]
    if (bytes.length !== count + 1) {
      warn(warnings, `字节数与计数不符：${row.slice(0, 24)}`)
      continue
    }

    const sum = bytes.slice(0, count).reduce((a, b) => a + b, 0)
    if ((~sum & 0xff) !== bytes[count]) {
      warn(warnings, `校验和不匹配：${row.slice(0, 24)}`)
      continue
    }

    const type = Number(row[1])
    const addrLen = type === 1 || type === 9 ? 2 : type === 2 || type === 8 ? 3 : 4
    let addr = 0
    for (let i = 0; i < addrLen; i++) addr = (addr << 8) | bytes[1 + i]
    const data = bytes.slice(1 + addrLen, count)

    if (type >= 1 && type <= 3) raw.push({ addr, data: new Uint8Array(data) })
    else if (type >= 7) break
  }

  return normalize(raw)
}

/** 裸 BIN（或直接粘贴的 HEX 文本），整体放在 base 地址 */
export function parseBin(input: Uint8Array | string, base: number): Segment[] {
  const bytes = typeof input === 'string' ? hexTextToBytes(input) : input
  return bytes.length ? [{ addr: base, data: bytes }] : []
}

export function hexTextToBytes(text: string): Uint8Array {
  const clean = text.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '')
  const pairs = clean.match(/.{1,2}/g) ?? []
  return new Uint8Array(pairs.map((p) => parseInt(p.padEnd(2, '0'), 16)))
}

/** 自动识别格式：冒号开头为 Intel HEX，S 开头为 SREC，其余按 HEX 文本当 BIN */
export function detectFormat(text: string): FwFormat {
  const rows = text.split(/\r?\n/).map((r) => r.trim()).filter(Boolean)
  if (rows.some((r) => r.startsWith(':'))) return 'ihex'
  if (rows.some((r) => /^S[0-9]/.test(r))) return 'srec'
  return 'bin'
}

export function parseImage(text: string, format: FwFormat | 'auto', base: number): FirmwareImage {
  const warnings: string[] = []
  const kind = format === 'auto' ? detectFormat(text) : format
  let segments: Segment[] = []

  if (kind === 'ihex') segments = parseIhex(text, warnings)
  else if (kind === 'srec') segments = parseSrec(text, warnings)
  else segments = parseBin(text, base)

  if (!segments.length && kind !== 'bin') warn(warnings, '没有解析出任何数据段，检查文件内容与格式选择')
  return { segments, format: kind, warnings }
}

/* ---------------- 合并 ---------------- */

/** 后写入的段覆盖重叠部分，返回未排序结果 */
function applySegment(list: Segment[], add: Segment): Segment[] {
  const aStart = add.addr
  const aEnd = add.addr + add.data.length
  const out: Segment[] = []

  for (const seg of list) {
    const sStart = seg.addr
    const sEnd = seg.addr + seg.data.length
    if (sEnd <= aStart || sStart >= aEnd) {
      out.push(seg)
      continue
    }
    if (sStart < aStart) out.push({ addr: sStart, data: seg.data.subarray(0, aStart - sStart) })
    if (sEnd > aEnd) out.push({ addr: aEnd, data: seg.data.subarray(aEnd - sStart) })
  }

  out.push(add)
  return out
}

/** 合并相邻段，按地址升序返回 */
export function normalize(list: Segment[]): Segment[] {
  let acc: Segment[] = []
  for (const seg of list) acc = applySegment(acc, seg)

  acc.sort((a, b) => a.addr - b.addr)

  const merged: Segment[] = []
  for (const seg of acc) {
    const last = merged[merged.length - 1]
    if (last && last.addr + last.data.length === seg.addr) {
      const joined = new Uint8Array(last.data.length + seg.data.length)
      joined.set(last.data)
      joined.set(seg.data, last.data.length)
      merged[merged.length - 1] = { addr: last.addr, data: joined }
    } else {
      merged.push(seg)
    }
  }
  return merged
}

export function mergeImages(a: Segment[], b: Segment[]): Segment[] {
  return normalize([...a, ...b])
}

/* ---------------- 统计 ---------------- */

export function stats(segments: Segment[]): ImageStats {
  if (!segments.length) return { total: 0, count: 0, min: 0, max: 0, span: 0, gaps: 0 }
  const total = segments.reduce((a, s) => a + s.data.length, 0)
  const min = segments[0].addr
  const last = segments[segments.length - 1]
  const max = last.addr + last.data.length
  const span = max - min
  return { total, count: segments.length, min, max, span, gaps: span - total }
}

/* ---------------- 导出 ---------------- */

function ihexLine(addr: number, type: number, data: number[]): string {
  const head = [data.length, (addr >> 8) & 0xff, addr & 0xff, type]
  const sum = [...head, ...data].reduce((a, b) => a + b, 0)
  return ':' + ascii([...head, ...data, (-sum) & 0xff])
}

export function exportIhex(segments: Segment[]): string {
  const lines: string[] = []
  let upper = -1

  for (const seg of segments) {
    let off = 0
    while (off < seg.data.length) {
      const addr = seg.addr + off
      const hi = Math.floor(addr / 0x10000)
      if (hi !== upper) {
        upper = hi
        lines.push(ihexLine(0, 0x04, [(hi >> 8) & 0xff, hi & 0xff]))
      }
      // 记录不跨 64K 边界，单行最多 16 字节
      const room = Math.min(16, seg.data.length - off, 0x10000 - (addr & 0xffff))
      lines.push(ihexLine(addr & 0xffff, 0x00, bytesOf(seg.data.subarray(off, off + room))))
      off += room
    }
  }

  lines.push(':00000001FF')
  return lines.join('\n')
}

function srecLine(type: string, addr: number, data: number[], addrLen: number): string {
  const addrBytes: number[] = []
  for (let i = addrLen - 1; i >= 0; i--) addrBytes.push((addr >>> (i * 8)) & 0xff)
  const body = [addrLen + data.length + 1, ...addrBytes, ...data]
  const sum = body.reduce((a, b) => a + b, 0)
  return 'S' + type + ascii([...body, ~sum & 0xff])
}

export function exportSrec(segments: Segment[], header = 'firmware'): string {
  const lines: string[] = [srecLine('0', 0, bytesOf(new TextEncoder().encode(header)).slice(0, 32), 2)]

  for (const seg of segments) {
    let off = 0
    while (off < seg.data.length) {
      const room = Math.min(32, seg.data.length - off)
      lines.push(srecLine('3', seg.addr + off, bytesOf(seg.data.subarray(off, off + room)), 4))
      off += room
    }
  }

  const start = segments.length ? segments[0].addr : 0
  lines.push(srecLine('7', start, [], 4))
  return lines.join('\n')
}

export interface BinResult {
  bytes: Uint8Array
  base: number
}

/** 导出裸镜像：按最低地址对齐，空洞填 fill */
export function exportBin(segments: Segment[], fill = 0xff): BinResult {
  const s = stats(segments)
  if (!segments.length) return { bytes: new Uint8Array(), base: 0 }

  const bytes = new Uint8Array(s.span).fill(fill & 0xff)
  for (const seg of segments) bytes.set(seg.data, seg.addr - s.min)
  return { bytes, base: s.min }
}

export const FORMAT_LABEL: Record<FwFormat, string> = {
  ihex: 'Intel HEX',
  srec: 'Motorola SREC',
  bin: '裸 BIN'
}
