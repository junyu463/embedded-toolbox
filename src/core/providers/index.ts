import type { ToolType } from '@/types/tool'
import type { LaunchContext, LaunchResult, ToolProvider } from './types'
import { builtinProvider } from './builtin'
import { externalProvider } from './external'
import { scriptProvider } from './script'
import { webProvider } from './web'

export type { LaunchContext, LaunchResult, ToolProvider } from './types'

const registry = new Map<ToolType, ToolProvider>()

export function registerProvider(provider: ToolProvider): void {
  registry.set(provider.type, provider)
}

export function getProvider(type: ToolType): ToolProvider | undefined {
  return registry.get(type)
}

export async function launchTool(input: LaunchContext): Promise<LaunchResult> {
  const provider = registry.get(input.manifest.type)
  if (!provider) throw new Error(`未注册的工具类型：${input.manifest.type}`)
  return provider.launch(input)
}

export async function stopTool(handle: string, type: ToolType = 'external'): Promise<void> {
  const provider = registry.get(type)
  await provider?.stop?.(handle)
}

registerProvider(builtinProvider)
registerProvider(externalProvider)
registerProvider(scriptProvider)
registerProvider(webProvider)
