/**
 * 常用校验和算法。
 * 覆盖嵌入式协议里最常被要求手算的几种：累加和、BCC、LRC、异或、字累加和、Fletcher、Adler。
 */

export type SumWidth = 8 | 16 | 32

export interface SumRow {
  label: string
  width: SumWidth
  value: number
  note: string
}

function fletcher16(bytes: Uint8Array): number {
  let a = 0
  let b = 0
  for (const byte of bytes) {
    a = (a + byte) % 255
    b = (b + a) % 255
  }
  return ((b << 8) | a) >>> 0
}

function fletcher32(bytes: Uint8Array): number {
  let a = 0
  let b = 0
  for (let i = 0; i < bytes.length; i += 2) {
    const word = (bytes[i] | ((bytes[i + 1] ?? 0) << 8)) & 0xffff
    a = (a + word) % 65535
    b = (b + a) % 65535
  }
  return ((b * 0x10000 + a) >>> 0)
}

function adler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (const byte of bytes) {
    a = (a + byte) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

function wordSum(bytes: Uint8Array, littleEndian: boolean): number {
  let sum = 0
  for (let i = 0; i < bytes.length; i += 2) {
    const lo = bytes[i]
    const hi = bytes[i + 1] ?? 0
    sum = (sum + (littleEndian ? (lo | (hi << 8)) : ((lo << 8) | hi))) & 0xffff
  }
  return sum
}

export function computeSums(bytes: Uint8Array): SumRow[] {
  let total = 0
  let xor = 0
  for (const byte of bytes) {
    total += byte
    xor ^= byte
  }

  return [
    { label: '累加和 8 位', width: 8, value: total & 0xff, note: '字节求和取低 8 位' },
    { label: '累加和 16 位', width: 16, value: total & 0xffff, note: '字节求和取低 16 位' },
    { label: 'BCC（累加和取反）', width: 8, value: ~total & 0xff, note: '累加和按位取反，常见于帧尾' },
    { label: 'LRC（Modbus ASCII）', width: 8, value: -total & 0xff, note: '和的补码，整帧相加低 8 位为 0' },
    { label: '异或校验 8 位', width: 8, value: xor & 0xff, note: '逐字节异或' },
    { label: '字累加和（小端组字）', width: 16, value: wordSum(bytes, true), note: '按 16 位小端组字后求和' },
    { label: '字累加和（大端组字）', width: 16, value: wordSum(bytes, false), note: '按 16 位大端组字后求和' },
    { label: 'Fletcher-16', width: 16, value: fletcher16(bytes), note: '双累加器，比简单求和更易发现乱序' },
    { label: 'Fletcher-32', width: 32, value: fletcher32(bytes), note: '按 16 位字计算的 Fletcher' },
    { label: 'Adler-32', width: 32, value: adler32(bytes), note: 'zlib 所用，模 65521' }
  ]
}

export function formatSum(value: number, width: SumWidth): string {
  return '0x' + value.toString(16).toUpperCase().padStart(width / 4, '0')
}
