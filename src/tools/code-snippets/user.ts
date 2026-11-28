/** 用户自定义片段与分类的本地存储。内置片段不写这里，保持只读。 */
import { readLS, writeLS } from '@/core/storage'

export interface UserSnippet {
  id: string
  title: string
  group: string
  note: string
  code: string
  readonly: boolean
}

const SNIPPET_KEY = 'tool.code-snippets.snippets'
const GROUP_KEY = 'tool.code-snippets.groups'

function isSnippet(value: unknown): value is UserSnippet {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return typeof item.id === 'string' && typeof item.title === 'string' && typeof item.code === 'string'
}

export function loadSnippets(): UserSnippet[] {
  const raw = readLS<unknown[]>(SNIPPET_KEY, [])
  if (!Array.isArray(raw)) return []
  return raw.filter(isSnippet).map((s) => ({
    id: s.id,
    title: s.title,
    group: typeof s.group === 'string' && s.group ? s.group : '我的片段',
    note: typeof s.note === 'string' ? s.note : '',
    code: s.code,
    readonly: s.readonly === true
  }))
}

export function saveSnippets(list: UserSnippet[]): void {
  writeLS(SNIPPET_KEY, list)
}

export function loadGroups(): string[] {
  const raw = readLS<unknown>(GROUP_KEY, [])
  if (!Array.isArray(raw)) return []
  return raw.filter((g): g is string => typeof g === 'string' && Boolean(g.trim()))
}

export function saveGroups(list: string[]): void {
  writeLS(GROUP_KEY, Array.from(new Set(list)))
}

export function newSnippetId(): string {
  return `u-${Date.now().toString(36)}`
}
