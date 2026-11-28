/**
 * 串口能力：工具页通过 useToolHost().serial 使用，不直接调 bridge。
 * 浏览器预览下用回环 mock，方便只调界面。
 */
import { IS_TAURI, bridge } from '@/core/bridge'

export interface SerialPortInfo {
  portName: string
  portType: string
  manufacturer?: string | null
  product?: string | null
  vid?: number | null
  pid?: number | null
  serialNumber?: string | null
}

export type SerialParity = 'none' | 'even' | 'odd'

export interface SerialOpenOptions {
  port: string
  baud: number
  /** 默认 8 位数据位 */
  dataBits?: 5 | 6 | 7 | 8
  /** 默认 1 位停止位 */
  stopBits?: 1 | 2
  /** 默认无校验；MCU 串口 bootloader 通常要求 even */
  parity?: SerialParity
}

export interface SerialCapability {
  list(): Promise<SerialPortInfo[]>
  open(options: SerialOpenOptions): Promise<void>
  close(): Promise<void>
  /** 返回实际写入的字节数 */
  write(bytes: Uint8Array): Promise<number>
  isOpen(): boolean
  onData(cb: (bytes: Uint8Array) => void): () => void
  onClose(cb: (reason: string) => void): () => void
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = ''
  for (const b of bytes) out += b.toString(16).padStart(2, '0')
  return out
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '')
  const pairs = clean.match(/.{1,2}/g) ?? []
  return new Uint8Array(pairs.map((p) => parseInt(p.padEnd(2, '0'), 16)))
}

export function createSerialCapability(): SerialCapability {
  const dataHandlers = new Set<(bytes: Uint8Array) => void>()
  const closeHandlers = new Set<(reason: string) => void>()
  let opened = false
  let mockTimer: number | undefined

  const emitData = (bytes: Uint8Array) => dataHandlers.forEach((cb) => cb(bytes))
  const emitClose = (reason: string) => {
    opened = false
    closeHandlers.forEach((cb) => cb(reason))
  }

  if (IS_TAURI) {
    void bridge.onSerialData((hex) => emitData(hexToBytes(hex)))
    void bridge.onSerialClosed((reason) => emitClose(reason))
  }

  return {
    async list() {
      if (!IS_TAURI) {
        return [
          { portName: 'COM3', portType: 'UsbPort', manufacturer: 'STMicroelectronics', product: 'STLink Virtual COM Port', vid: 0x0483, pid: 0x374b },
          { portName: 'COM7', portType: 'UsbPort', manufacturer: 'wch.cn', product: 'USB-SERIAL CH340', vid: 0x1a86, pid: 0x7523 }
        ]
      }
      return bridge.listSerialPorts()
    },

    async open(options) {
      if (IS_TAURI) {
        await bridge.openSerial(options.port, options.baud, {
          dataBits: options.dataBits,
          stopBits: options.stopBits,
          parity: options.parity
        })
      }
      opened = true
    },

    async close() {
      if (mockTimer) {
        window.clearTimeout(mockTimer)
        mockTimer = undefined
      }
      if (IS_TAURI) await bridge.closeSerial()
      opened = false
    },

    async write(bytes) {
      if (IS_TAURI) return bridge.writeSerial(bytesToHex(bytes))
      // 预览模式：回显，便于验证收发界面
      mockTimer = window.setTimeout(() => emitData(bytes), 80)
      return bytes.length
    },

    isOpen() {
      return opened
    },

    onData(cb) {
      dataHandlers.add(cb)
      return () => dataHandlers.delete(cb)
    },

    onClose(cb) {
      closeHandlers.add(cb)
      return () => closeHandlers.delete(cb)
    }
  }
}
