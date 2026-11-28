/**
 * 网络能力封装：TCP 客户端 / TCP 服务端 / UDP。
 * 工具页只调用这里，不直接碰 bridge 或 IPC。
 */
import { bridge, IS_TAURI } from '@/core/bridge'
import { formatHex, parseBytes } from '@/core/hex'

export type NetMode = 'tcp-client' | 'tcp-server' | 'udp'

export interface NetDataEvent {
  id: string
  bytes: Uint8Array
  peer?: string
}

export interface NetAcceptEvent {
  id: string
  peer: string
}

export interface NetClosedEvent {
  id: string
  reason: string
}

export interface NetCapability {
  open(mode: NetMode, host: string, port: number): Promise<string>
  send(id: string, bytes: Uint8Array, to?: string): Promise<number>
  close(id: string): Promise<void>
  onData(cb: (e: NetDataEvent) => void): () => void
  onAccept(cb: (e: NetAcceptEvent) => void): () => void
  onClosed(cb: (e: NetClosedEvent) => void): () => void
}

function toHex(bytes: Uint8Array): string {
  return formatHex(bytes, '')
}

function build(): NetCapability {
  const dataCbs = new Set<(e: NetDataEvent) => void>()
  const acceptCbs = new Set<(e: NetAcceptEvent) => void>()
  const closedCbs = new Set<(e: NetClosedEvent) => void>()
  let bound = false

  function bind() {
    if (bound) return
    bound = true
    void bridge.onNetData((p) => {
      const evt: NetDataEvent = { id: p.id, bytes: parseBytes(p.hex, 'hex').bytes, peer: p.peer ?? undefined }
      dataCbs.forEach((cb) => cb(evt))
    })
    void bridge.onNetAccept((p) => acceptCbs.forEach((cb) => cb(p)))
    void bridge.onNetClosed((p) => closedCbs.forEach((cb) => cb(p)))
  }

  return {
    async open(mode, host, port) {
      if (!IS_TAURI) return 'mock'
      bind()
      return bridge.openNet(mode, host, port)
    },
    async send(id, bytes, target) {
      if (!IS_TAURI) {
        // 预览模式：80ms 后原样回显，方便调试界面
        window.setTimeout(() => {
          dataCbs.forEach((cb) => cb({ id, bytes, peer: target ?? 'echo' }))
        }, 80)
        return bytes.length
      }
      return bridge.sendNet(id, toHex(bytes), target)
    },
    async close(id) {
      if (!IS_TAURI) return
      return bridge.closeNet(id)
    },
    onData(cb) {
      bind()
      dataCbs.add(cb)
      return () => dataCbs.delete(cb)
    },
    onAccept(cb) {
      bind()
      acceptCbs.add(cb)
      return () => acceptCbs.delete(cb)
    },
    onClosed(cb) {
      bind()
      closedCbs.add(cb)
      return () => closedCbs.delete(cb)
    }
  }
}

let shared: NetCapability | null = null

/** 全局单例：事件监听只绑定一次 */
export function createNetCapability(): NetCapability {
  if (!shared) shared = build()
  return shared
}
