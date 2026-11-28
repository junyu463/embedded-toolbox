/** 文本与常见编码格式互转：文本 / HEX / C 数组 / Base64 / URL / JSON。 */
import { formatHex, parseBytes } from '@/core/hex'

export type Fmt = 'text' | 'hex' | 'carray' | 'base64' | 'url' | 'json'

export const FORMATS: { value: Fmt; label: string }[] = [
  { value: 'text', label: '文本（UTF-8）' },
  { value: 'hex', label: 'HEX' },
  { value: 'carray', label: 'C 数组' },
  { value: 'base64', label: 'Base64' },
  { value: 'url', label: 'URL 编码' },
  { value: 'json', label: 'JSON' }
]

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function base64ToBytes(text: string): Uint8Array {
  const bin = atob(text.replace(/\s/g, ''))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function toBytes(input: string, from: Fmt): Uint8Array {
  switch (from) {
    case 'text':
      return encoder.encode(input)
    case 'hex': {
      const { bytes, error } = parseBytes(input, 'hex')
      if (error) throw new Error(error)
      return bytes
    }
    case 'carray': {
      const clean = input.replace(/[{};]/g, ' ')
      const { bytes, error } = parseBytes(clean, 'hex')
      if (error) throw new Error(error)
      return bytes
    }
    case 'base64':
      return base64ToBytes(input)
    case 'url':
      return encoder.encode(decodeURIComponent(input.replace(/\+/g, ' ')))
    case 'json': {
      JSON.parse(input)
      return encoder.encode(input)
    }
  }
}

function fromBytes(bytes: Uint8Array, to: Fmt, pretty: boolean): string {
  const text = decoder.decode(bytes)
  switch (to) {
    case 'text':
      return text
    case 'hex':
      return formatHex(bytes)
    case 'carray':
      return '{ ' + Array.from(bytes, (b) => '0x' + b.toString(16).padStart(2, '0').toUpperCase()).join(', ') + ' }'
    case 'base64':
      return bytesToBase64(bytes)
    case 'url':
      return encodeURIComponent(text)
    case 'json':
      return JSON.stringify(JSON.parse(text), null, pretty ? 2 : 0)
  }
}

export function convert(input: string, from: Fmt, to: Fmt, pretty: boolean): { output: string; error?: string } {
  if (!input.trim()) return { output: '' }
  try {
    const bytes = toBytes(input, from)
    return { output: fromBytes(bytes, to, pretty) }
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : String(e) }
  }
}
