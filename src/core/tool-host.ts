/**
 * 内置工具页与宿主页之间的上下文。
 * 工具实现只依赖这个接口，不直接碰 store / IPC，便于以后换实现。
 */
import { inject, provide, type InjectionKey, type Ref } from 'vue'
import type { ToolEntry } from '@/types/tool'
import type { ResolveContext } from '@/core/manifest'
import type { SerialCapability } from '@/core/capabilities/serial'
import type { NetCapability } from '@/core/capabilities/net'
import type { FileCapability } from '@/core/capabilities/filesystem'
import type { ProcCapability } from '@/core/capabilities/proc'
import type { UsbCapability } from '@/core/capabilities/usb'

export type LogLevel = 'info' | 'ok' | 'error'

export interface ToolHostContext {
  manifest: ToolEntry
  /** 工程上下文 + 参数合并后的变量表 */
  vars: ResolveContext

  log(line: string, level?: LogLevel): void
  setStatus(text: string): void

  /** 运行态：驱动宿主页顶部的启动 / 终止按钮 */
  running: Ref<boolean>
  setRunning(value: boolean): void
  /** 工具页注册启动与终止逻辑，按钮由宿主页统一渲染 */
  onStart(handler: () => unknown): void
  onStop(handler: () => unknown): void

  /** 声明了 serial 权限时可用 */
  serial?: SerialCapability
  /** 声明了 network 权限时可用 */
  net?: NetCapability
  /** 声明了 filesystem 权限时可用 */
  files?: FileCapability
  /** 声明了 usb 权限时可用 */
  usb?: UsbCapability
  /** 声明了 process 权限时可用 */
  proc?: ProcCapability
}

const KEY: InjectionKey<ToolHostContext> = Symbol('tool-host')

export function provideToolHost(ctx: ToolHostContext): void {
  provide(KEY, ctx)
}

export function useToolHost(): ToolHostContext {
  const ctx = inject(KEY)
  if (!ctx) throw new Error('useToolHost() 只能在 ToolHostView 内使用')
  return ctx
}
