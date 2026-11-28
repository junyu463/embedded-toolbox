/** manifest 的校验、归一化与占位符解析。新增字段时先改这里。 */
import type { ToolEntry, ToolManifest, ToolSource } from '@/types/tool'

export interface ResolveContext {
  /** 当前工程目录，由工程上下文提供 */
  workspace?: string
  chip?: string
  serial?: string
  /** 允许工具自定义占位符，例如 ${port} 由 manifest.params 提供 */
  [key: string]: string | undefined
}

const REQUIRED = ['id', 'name', 'category', 'type', 'entry'] as const

/** 校验并补齐默认值；不合法时返回 null 并给出原因，调用方只记日志不阻塞启动。 */
export function normalizeManifest(
  raw: unknown,
  source: ToolSource,
  dir?: string
): { entry: ToolEntry | null; error?: string } {
  if (!raw || typeof raw !== 'object') return { entry: null, error: 'manifest 不是对象' }
  const data = raw as Record<string, unknown>

  for (const key of REQUIRED) {
    if (!data[key]) return { entry: null, error: `缺少必填字段 ${key}` }
  }

  const manifest = data as unknown as ToolManifest
  const entry: ToolEntry = {
    ...manifest,
    version: manifest.version || '0.0.0',
    tags: manifest.tags ?? [],
    permissions: manifest.permissions ?? [],
    params: manifest.params ?? [],
    source,
    dir
  }
  return { entry }
}

/** 用 %VAR% 与 ~ 展开路径；仅处理 Windows 常见写法。 */
export function expandPath(input: string, env: Record<string, string> = {}): string {
  return input
    .replace(/%([^%]+)%/g, (whole, name: string) => env[name] ?? whole)
    .replace(/^~(?=$|[\\/])/, env.USERPROFILE ?? '~')
}

/** 解析 ${workspace} / ${chip} / ${serial} 占位符。 */
export function resolveTemplate(input: string, ctx: ResolveContext): string {
  return input.replace(/\$\{(\w+)\}/g, (whole, key: string) => {
    const value = ctx[key as keyof ResolveContext]
    return value ?? whole
  })
}

/** 参数表转成 { key: value }，便于 providers 拼命令行。 */
export function paramMap(manifest: ToolEntry, ctx: ResolveContext): Record<string, string> {
  const out: Record<string, string> = {}
  for (const p of manifest.params ?? []) out[p.key] = resolveTemplate(p.value, ctx)
  return out
}
