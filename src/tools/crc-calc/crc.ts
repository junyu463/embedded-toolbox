/**
 * CRC 算法引擎。
 * 参数口径与 CRC RevEng 目录一致：width / poly / init / refin / refout / xorout，
 * check 为字符串 "123456789" 的标准校验值，用于自检。
 */

export interface CrcSpec {
  name: string
  width: 8 | 16 | 32
  poly: number
  init: number
  /** 输入字节按位反转（即 LSB 优先，等价于反射算法） */
  refin: boolean
  refout: boolean
  xorout: number
  check?: number
}

export const CRC_PRESETS: CrcSpec[] = [
  { name: 'CRC-8', width: 8, poly: 0x07, init: 0x00, refin: false, refout: false, xorout: 0x00, check: 0xf4 },
  { name: 'CRC-8/MAXIM（1-Wire、DS18B20）', width: 8, poly: 0x31, init: 0x00, refin: true, refout: true, xorout: 0x00, check: 0xa1 },
  { name: 'CRC-8/SAE-J1850（CAN）', width: 8, poly: 0x1d, init: 0xff, refin: false, refout: false, xorout: 0xff, check: 0x4b },
  { name: 'CRC-16/MODBUS（Modbus RTU）', width: 16, poly: 0x8005, init: 0xffff, refin: true, refout: true, xorout: 0x0000, check: 0x4b37 },
  { name: 'CRC-16/ARC（IBM，初值 0x0000）', width: 16, poly: 0x8005, init: 0x0000, refin: true, refout: true, xorout: 0x0000, check: 0xbb3d },
  { name: 'CRC-16/CCITT-FALSE', width: 16, poly: 0x1021, init: 0xffff, refin: false, refout: false, xorout: 0x0000, check: 0x29b1 },
  { name: 'CRC-16/XMODEM', width: 16, poly: 0x1021, init: 0x0000, refin: false, refout: false, xorout: 0x0000, check: 0x31c3 },
  { name: 'CRC-16/KERMIT', width: 16, poly: 0x1021, init: 0x0000, refin: true, refout: true, xorout: 0x0000, check: 0x2189 },
  { name: 'CRC-16/X-25（IBM-SDLC）', width: 16, poly: 0x1021, init: 0xffff, refin: true, refout: true, xorout: 0xffff, check: 0x906e },
  { name: 'CRC-16/USB', width: 16, poly: 0x8005, init: 0xffff, refin: true, refout: true, xorout: 0xffff, check: 0xb4c8 },
  { name: 'CRC-16/DNP', width: 16, poly: 0x3d65, init: 0x0000, refin: true, refout: true, xorout: 0xffff, check: 0xea82 },
  { name: 'CRC-32（ISO-HDLC、zlib）', width: 32, poly: 0x04c11db7, init: 0xffffffff, refin: true, refout: true, xorout: 0xffffffff, check: 0xcbf43926 },
  { name: 'CRC-32/MPEG-2', width: 32, poly: 0x04c11db7, init: 0xffffffff, refin: false, refout: false, xorout: 0x00000000, check: 0x0376e6e7 },
  { name: 'CRC-32C（Castagnoli）', width: 32, poly: 0x1edc6f41, init: 0xffffffff, refin: true, refout: true, xorout: 0xffffffff, check: 0xe3069283 }
]

function reverseBits(value: number, bits: number): number {
  let out = 0
  for (let i = 0; i < bits; i++) {
    out = ((out << 1) | (value & 1)) >>> 0
    value >>>= 1
  }
  return out >>> 0
}

export function specMask(width: 8 | 16 | 32): number {
  return width === 32 ? 0xffffffff : (1 << width) - 1
}

/** 逐位计算，支持任意 width / 反射组合 */
export function crcCompute(bytes: Uint8Array, spec: CrcSpec): number {
  const mask = specMask(spec.width)
  const top = Math.pow(2, spec.width - 1)
  const shift = spec.width - 8
  let reg = spec.init >>> 0

  for (const byte of bytes) {
    const b = spec.refin ? reverseBits(byte, 8) : byte
    reg = (reg ^ ((b << shift) & mask)) & mask
    for (let i = 0; i < 8; i++) {
      reg = reg & top ? (((reg << 1) >>> 0) ^ spec.poly) & mask : ((reg << 1) & mask) >>> 0
    }
  }

  const out = spec.refout ? reverseBits(reg, spec.width) : reg
  return ((out ^ spec.xorout) & mask) >>> 0
}

/** 按宽度格式化成 0x 开头的 HEX */
export function formatCrc(value: number, width: 8 | 16 | 32): string {
  return '0x' + value.toString(16).toUpperCase().padStart(width / 4, '0')
}

/** 生成位运算版 C 代码，逻辑与 crcCompute 一一对应 */
export function crcCode(spec: CrcSpec): string {
  const { width, poly, init, refin, refout, xorout } = spec
  const digits = width / 4
  const h = (v: number) => '0x' + v.toString(16).toUpperCase().padStart(digits, '0')
  const mask = width === 32 ? '0xFFFFFFFFu' : width === 16 ? '0xFFFFu' : '0xFFu'
  const top = '0x' + Math.pow(2, width - 1).toString(16).toUpperCase().padStart(digits, '0') + 'u'
  const type = width === 8 ? 'uint8_t' : width === 16 ? 'uint16_t' : 'uint32_t'
  const shift = width - 8
  const lines: string[] = [
    '#include <stdint.h>',
    '#include <stddef.h>',
    '',
    `/* ${spec.name}：宽 ${width}，多项式 ${h(poly)}，初值 ${h(init)}`,
    `   输入反转 ${refin ? '是' : '否'}，输出反转 ${refout ? '是' : '否'}，结果异或 ${h(xorout)} */`
  ]

  if (refin || refout) {
    lines.push(
      '',
      'static uint32_t rev(uint32_t v, int bits)',
      '{',
      '    uint32_t r = 0;',
      '',
      '    while (bits--) { r = (r << 1) | (v & 1u); v >>= 1; }',
      '    return r;',
      '}'
    )
  }

  lines.push(
    '',
    `${type} crc_calc(const uint8_t *data, size_t len)`,
    '{',
    `    uint32_t crc = ${h(init)}u;`,
    '',
    '    for (size_t i = 0; i < len; i++) {',
    '        uint32_t b = data[i];'
  )
  if (refin) lines.push('        b = rev(b, 8);')
  lines.push(
    shift === 0
      ? `        crc ^= b & ${mask};`
      : `        crc ^= (b << ${shift}) & ${mask};`,
    '        for (int k = 0; k < 8; k++)',
    `            crc = (crc & ${top}) ? (((crc << 1) ^ ${h(poly)}u) & ${mask})`,
    `                                : ((crc << 1) & ${mask});`,
    '    }',
    ''
  )
  if (refout) lines.push(`    crc = rev(crc, ${width});`)
  lines.push('', `    return (${type})(crc ^ ${h(xorout)}u);`, '}')
  return lines.join('\n')
}
