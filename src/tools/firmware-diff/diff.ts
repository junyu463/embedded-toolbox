/**
 * 固件比对的纯计算部分：MD5、CRC、逐字节差异、可读字符串与版本字段提取。
 */
import { CRC_PRESETS, crcCompute, formatCrc } from '@/tools/crc-calc/crc'

const CRC32_SPEC = CRC_PRESETS.find((c) => c.check === 0xcbf43926)!
const CRC16_SPEC = CRC_PRESETS.find((c) => c.check === 0x4b37)!

const K = new Uint32Array(64)
for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0

const SHIFT = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]

function leHex(value: number): string {
  let out = ''
  for (let i = 0; i < 4; i++) out += ((value >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')
  return out
}

export function md5Hex(bytes: Uint8Array): string {
  const len = bytes.length
  const padded = new Uint8Array(Math.ceil((len + 9) / 64) * 64)
  padded.set(bytes)
  padded[len] = 0x80

  const bits = len * 8
  const tail = padded.length - 8
  for (let i = 0; i < 4; i++) padded[tail + i] = (bits >>> (i * 8)) & 0xff
  const high = Math.floor(bits / 0x100000000)
  for (let i = 0; i < 4; i++) padded[tail + 4 + i] = (high >>> (i * 8)) & 0xff

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476
  const m = new Uint32Array(16)

  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4
      m[i] = (padded[j] | (padded[j + 1] << 8) | (padded[j + 2] << 16) | (padded[j + 3] << 24)) >>> 0
    }

    let a = a0
    let b = b0
    let c = c0
    let d = d0

    for (let i = 0; i < 64; i++) {
      let f: number
      let g: number
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }

      const sum = (a + f + K[i] + m[g]) >>> 0
      const shift = SHIFT[i]
      const rotated = ((sum << shift) | (sum >>> (32 - shift))) >>> 0
      a = d
      d = c
      c = b
      b = (b + rotated) >>> 0
    }

    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }

  return leHex(a0) + leHex(b0) + leHex(c0) + leHex(d0)
}

export interface FileSummary {
  size: number
  crc32: string
  crc16: string
  md5: string
  /** 首 16 字节，快速看中断向量表是否一致 */
  head: string
}

export function summarize(bytes: Uint8Array): FileSummary {
  return {
    size: bytes.length,
    crc32: formatCrc(crcCompute(bytes, CRC32_SPEC), 32),
    crc16: formatCrc(crcCompute(bytes, CRC16_SPEC), 16),
    md5: md5Hex(bytes),
    head: Array.from(bytes.subarray(0, 16), (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')
  }
}

export interface DiffRange {
  start: number
  end: number
  count: number
}

export interface DiffResult {
  ranges: DiffRange[]
  total: number
  first: number
  /** 只在较长的文件里出现的尾部长度 */
  extra: number
  truncated: boolean
}

export function diffBytes(a: Uint8Array, b: Uint8Array, limit = 200): DiffResult {
  const span = Math.min(a.length, b.length)
  const ranges: DiffRange[] = []
  let total = 0
  let first = -1
  let truncated = false

  let runStart = -1
  let runCount = 0

  const flush = () => {
    if (runStart < 0) return
    if (ranges.length >= limit) {
      truncated = true
    } else {
      ranges.push({ start: runStart, end: runStart + runCount, count: runCount })
    }
    runStart = -1
    runCount = 0
  }

  for (let i = 0; i < span; i++) {
    if (a[i] === b[i]) {
      flush()
      continue
    }
    if (first < 0) first = i
    total++
    if (runStart < 0) runStart = i
    runCount++
  }
  flush()

  const extra = Math.abs(a.length - b.length)
  if (first < 0 && extra > 0) first = span

  return { ranges, total, first, extra, truncated }
}

export interface ReadableString {
  offset: number
  text: string
}

const VERSION_LIKE = /(?:v(?:er(?:sion)?)?\s*)?\d+\.\d+(?:\.\d+){0,2}/i

/** 提取长度 ≥ minLen 的可打印 ASCII 串，便于找版本号与编译时间 */
export function extractStrings(bytes: Uint8Array, minLen = 5, limit = 80): ReadableString[] {
  const out: ReadableString[] = []
  let start = -1
  let buf = ''

  for (let i = 0; i <= bytes.length; i++) {
    const c = i < bytes.length ? bytes[i] : 0
    const printable = c >= 0x20 && c <= 0x7e
    if (printable) {
      if (start < 0) start = i
      buf += String.fromCharCode(c)
      continue
    }
    if (start >= 0 && buf.length >= minLen && out.length < limit) out.push({ offset: start, text: buf })
    start = -1
    buf = ''
  }

  return out
}

/** 从可读串里挑出像版本号或编译时间的行 */
export function versionFields(list: ReadableString[]): ReadableString[] {
  return list.filter((s) => VERSION_LIKE.test(s.text) || /\b(?:build|ver|rev|date|time)\b/i.test(s.text))
}
