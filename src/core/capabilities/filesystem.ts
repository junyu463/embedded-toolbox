/**
 * 文件能力：固件类工具读取与导出二进制文件。
 * 工具页通过 useToolHost().files 使用，不直接调 bridge。
 * 浏览器预览下读取返回一段假固件，写入只统计字节数、不落盘。
 */
import { IS_TAURI, bridge } from '@/core/bridge'
import { bytesToHex, hexToBytes } from '@/core/capabilities/serial'

export interface FileBlob {
  name: string
  size: number
  bytes: Uint8Array
}

export interface FileCapability {
  read(path: string): Promise<FileBlob>
  /** 返回实际写入的字节数；目录不存在时宿主自动创建 */
  write(path: string, bytes: Uint8Array): Promise<number>
  reveal(path: string): Promise<void>
}

const encoder = new TextEncoder()

/** 预览用的假固件：256 字节，含可读版本串，便于验证解析 / 导出界面 */
function previewBlob(path: string): FileBlob {
  const bytes = new Uint8Array(256)
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 7 + 0x20) & 0xff
  bytes.set(encoder.encode('FW v0.1.0 preview'), 0x40)
  return {
    name: path.split(/[\\/]/).pop() || 'preview.bin',
    size: bytes.length,
    bytes
  }
}

export function createFileCapability(): FileCapability {
  return {
    async read(path) {
      if (!IS_TAURI) return previewBlob(path)
      const payload = await bridge.readFileHex(path)
      return { name: payload.name, size: payload.size, bytes: hexToBytes(payload.hex) }
    },

    async write(path, bytes) {
      if (!IS_TAURI) return bytes.length
      return bridge.writeFileHex(path, bytesToHex(bytes))
    },

    async reveal(path) {
      if (!IS_TAURI) throw new Error('预览模式无法打开资源管理器')
      await bridge.openInExplorer(path)
    }
  }
}
