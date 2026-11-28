/** HEX / 文本与字节的互转，协议类工具共用。 */

export interface ParsedInput {
  bytes: Uint8Array
  error?: string
}

const encoder = new TextEncoder()

/** HEX 模式接受空格、逗号、0x 前缀；文本模式按 UTF-8 编码 */
export function parseBytes(text: string, mode: 'hex' | 'text'): ParsedInput {
  if (mode === 'text') return { bytes: encoder.encode(text) }
  const clean = text.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '')
  if (clean.length % 2 !== 0) return { bytes: new Uint8Array(), error: 'HEX 位数为奇数，缺少半个字节' }
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return { bytes }
}

/** 转成大写 HEX，sep 默认为空格 */
export function formatHex(bytes: Uint8Array, sep = ' '): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(sep)
}

/** 数值按字节展开，返回大端与小端两种写法 */
export function valueToBytes(value: number, width: 8 | 16 | 32): { be: string; le: string } {
  const count = width / 8
  const list: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    list.push(((value >>> (i * 8)) & 0xff).toString(16).padStart(2, '0').toUpperCase())
  }
  return { be: list.join(' '), le: [...list].reverse().join(' ') }
}
