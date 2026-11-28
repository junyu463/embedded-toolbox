/** 工具注册中心：合并内置工具与磁盘扫描结果，提供检索、收藏、最近使用。 */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { bridge } from '@/core/bridge'
import { normalizeManifest } from '@/core/manifest'
import { readLS, writeLS } from '@/core/storage'
import { builtinManifests } from '@/tools'
import type { CategoryKey, ToolEntry, ToolSource } from '@/types/tool'

export type CategoryFilter = 'all' | 'fav' | 'recent' | CategoryKey

const RECENT_LIMIT = 6

export const useRegistryStore = defineStore('registry', () => {
  const tools = ref<ToolEntry[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const favorites = ref<string[]>(readLS<string[]>('etb.favorites', []))
  const recent = ref<string[]>(readLS<string[]>('etb.recent', []))

  const byId = computed(() => new Map(tools.value.map((t) => [t.id, t])))

  function get(id: string): ToolEntry | undefined {
    return byId.value.get(id)
  }

  function countOf(cat: CategoryKey): number {
    return tools.value.filter((t) => t.category === cat).length
  }

  async function load(): Promise<void> {
    loading.value = true
    error.value = null

    const merged = new Map<string, ToolEntry>()
    for (const m of builtinManifests) merged.set(m.id, { ...m, source: 'builtin' })

    try {
      const scanned = await bridge.scanTools()
      for (const raw of scanned) {
        const source = ((raw as { source?: string }).source ?? 'external') as ToolSource
        const { entry, error: reason } = normalizeManifest(raw, source, raw.dir)
        if (entry) {
          // 磁盘工具覆盖同名内置工具：core < tools < user
          merged.set(entry.id, entry)
        } else {
          console.warn('[registry] 跳过无效 manifest:', reason, raw)
        }
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      console.warn('[registry] 扫描工具目录失败:', error.value)
    }

    tools.value = [...merged.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
    loading.value = false
  }

  function isFavorite(id: string): boolean {
    return favorites.value.includes(id)
  }

  function toggleFavorite(id: string): boolean {
    const on = isFavorite(id)
    favorites.value = on ? favorites.value.filter((x) => x !== id) : [...favorites.value, id]
    writeLS('etb.favorites', favorites.value)
    return !on
  }

  function touch(id: string): void {
    recent.value = [id, ...recent.value.filter((x) => x !== id)].slice(0, RECENT_LIMIT)
    writeLS('etb.recent', recent.value)
  }

  function list(cat: CategoryFilter): ToolEntry[] {
    if (cat === 'fav') return tools.value.filter((t) => isFavorite(t.id))
    if (cat === 'recent') {
      return recent.value.map((id) => get(id)).filter((t): t is ToolEntry => Boolean(t))
    }
    if (cat === 'all') return tools.value
    return tools.value.filter((t) => t.category === cat)
  }

  function search(query: string): ToolEntry[] {
    const q = query.trim().toLowerCase()
    if (!q) return tools.value
    return tools.value.filter((t) => {
      const hay = [t.name, ...(t.tags ?? []), t.description ?? '', t.id].join(' ').toLowerCase()
      return hay.includes(q)
    })
  }

  return {
    tools,
    loading,
    error,
    favorites,
    recent,
    get,
    countOf,
    load,
    isFavorite,
    toggleFavorite,
    touch,
    list,
    search
  }
})
