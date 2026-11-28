/** 界面状态：主题、视图、抽屉、命令面板、提示。与业务数据无关。 */
import { ref } from 'vue'
import { defineStore } from 'pinia'
import { readLS, writeLS } from '@/core/storage'

export type Theme = 'dark' | 'light'
export type ViewMode = 'grid' | 'list'

export interface ToastItem {
  id: number
  text: string
}

let seq = 0

export const useUiStore = defineStore('ui', () => {
  const theme = ref<Theme>(readLS<Theme>('etb.theme', 'dark'))
  const view = ref<ViewMode>('grid')
  const paletteOpen = ref(false)
  const drawerToolId = ref<string | null>(null)
  const serialConnected = ref(false)
  const serialLabel = ref('COM3')
  const toasts = ref<ToastItem[]>([])

  function applyTheme(): void {
    document.documentElement.dataset.theme = theme.value
  }

  function init(): void {
    applyTheme()
  }

  function setTheme(next: Theme): void {
    theme.value = next
    writeLS('etb.theme', next)
    applyTheme()
  }

  function toggleTheme(): void {
    setTheme(theme.value === 'dark' ? 'light' : 'dark')
    toast(theme.value === 'dark' ? '已切换到深色主题' : '已切换到浅色主题')
  }

  function setView(next: ViewMode): void {
    view.value = next
  }

  function openDrawer(id: string): void {
    drawerToolId.value = id
  }

  function closeDrawer(): void {
    drawerToolId.value = null
  }

  function openPalette(): void {
    paletteOpen.value = true
  }

  function closePalette(): void {
    paletteOpen.value = false
  }

  function toggleSerial(): boolean {
    serialConnected.value = !serialConnected.value
    return serialConnected.value
  }

  /** 由串口工具在连接/断开时调用，保证底栏与工具内状态一致 */
  function setSerial(connected: boolean, label?: string): void {
    serialConnected.value = connected
    if (label) serialLabel.value = label
  }

  function toast(text: string): void {
    const id = ++seq
    toasts.value = [...toasts.value, { id, text }]
    window.setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id)
    }, 2200)
  }

  return {
    theme,
    view,
    paletteOpen,
    drawerToolId,
    serialConnected,
    serialLabel,
    toasts,
    init,
    setTheme,
    toggleTheme,
    setView,
    openDrawer,
    closeDrawer,
    openPalette,
    closePalette,
    toggleSerial,
    setSerial,
    toast
  }
})
