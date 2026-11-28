/** Provider 契约：新增一种工具形态 = 新增一个 provider + 一个 type。 */
import type { ToolEntry, ToolType } from '@/types/tool'
import type { ResolveContext } from '@/core/manifest'

export interface LaunchContext {
  manifest: ToolEntry
  /** 工程上下文 + 参数合并后的占位符字典 */
  vars: ResolveContext
}

export interface LaunchResult {
  /** inline：切到内置工具页；process：已拉起子进程；none：已交给系统处理 */
  kind: 'inline' | 'process' | 'none'
  handle?: string
  message: string
}

export interface ToolProvider {
  readonly type: ToolType
  launch(input: LaunchContext): Promise<LaunchResult>
  stop?(handle: string): Promise<void>
}
