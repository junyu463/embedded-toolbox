/**
 * 工具运行状态：驱动「启动 / 终止」同一个按钮的互切。
 * 内置工具的运行态 = 其页面处于打开状态；进程型工具的运行态 = 子进程存活。
 */
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export interface RunEntry {
  id: string
  kind: 'inline' | 'process'
  /** 进程型工具的句柄 */
  handle?: string
  since: number
}

export const useRunsStore = defineStore('runs', () => {
  const active = ref<Record<string, RunEntry>>({})

  const isRunning = computed(() => (id: string) => Boolean(active.value[id]))
  const list = computed(() => Object.values(active.value))

  function get(id: string): RunEntry | undefined {
    return active.value[id]
  }

  function start(entry: Omit<RunEntry, 'since'>): void {
    active.value = { ...active.value, [entry.id]: { ...entry, since: Date.now() } }
  }

  function stop(id: string): void {
    if (!active.value[id]) return
    const next = { ...active.value }
    delete next[id]
    active.value = next
  }

  return { active, isRunning, list, get, start, stop }
})
