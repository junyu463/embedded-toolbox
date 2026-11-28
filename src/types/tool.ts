/** 工具模型：所有工具（内置 / 外部 / 脚本 / 在线）共用的契约。 */

export type ToolType = 'builtin' | 'external' | 'script' | 'web'
export type ToolSource = 'builtin' | 'external' | 'user'
export type CategoryKey = 'serial' | 'flash' | 'proto' | 'calc' | 'hw' | 'doc' | 'sys'
export type ToolPermission = 'serial' | 'usb' | 'filesystem' | 'network' | 'process' | 'admin'
export type ScriptRuntime = 'python' | 'node' | 'powershell' | 'cmd'

/** 抽屉里可编辑的运行参数；值支持 ${workspace} 等占位符。 */
export interface ToolParam {
  key: string
  label: string
  value: string
  placeholder?: string
}

/** tool.json 的结构，字段改动需同步 src-tauri/src/manifest.rs 与 AGENT.md。 */
export interface ToolManifest {
  id: string
  name: string
  version: string
  category: CategoryKey
  type: ToolType
  /** builtin 为页面标识，external 为可执行文件路径，script 为脚本路径，web 为网址 */
  entry: string
  icon?: string
  /** 一句话简介，卡片与抽屉顶部展示 */
  description?: string
  /** 详细介绍，抽屉内默认折叠。仅前端使用，Rust 结构忽略该字段 */
  detail?: string
  tags?: string[]
  permissions?: ToolPermission[]
  params?: ToolParam[]
  /** external / script 的固定参数，支持占位符 */
  args?: string[]
  /** 外部工具的探测规则：registry: / glob: / env: */
  detect?: string[]
  /** script 类型使用哪个解释器 */
  runtime?: ScriptRuntime
  requires?: { admin?: boolean; os?: string[] }
}

/** 注册中心里的运行态条目：manifest + 来源信息 */
export interface ToolEntry extends ToolManifest {
  source: ToolSource
  /** 工具目录；外部工具用于解析相对路径与「打开目录」 */
  dir?: string
}

export interface CategoryMeta {
  key: CategoryKey
  label: string
  icon: string
}

export const CATEGORIES: CategoryMeta[] = [
  { key: 'serial', label: '串口与通信', icon: 'term' },
  { key: 'flash', label: '烧录与下载', icon: 'burn' },
  { key: 'proto', label: '协议与解析', icon: 'wave' },
  { key: 'calc', label: '计算与换算', icon: 'calc' },
  { key: 'hw', label: '硬件与 BOM', icon: 'chip' },
  { key: 'doc', label: '资料与文档', icon: 'book' },
  { key: 'sys', label: '系统与设备', icon: 'env' }
]

export const TYPE_LABEL: Record<ToolType, string> = {
  builtin: '内置',
  external: '外部',
  script: '脚本',
  web: '在线'
}

export function categoryLabel(key: CategoryKey): string {
  return CATEGORIES.find((c) => c.key === key)?.label ?? key
}
