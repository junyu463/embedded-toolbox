<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { useRegistryStore } from '@/stores/registry'
import { useUiStore } from '@/stores/ui'
import { TYPE_LABEL, categoryLabel } from '@/types/tool'

const ui = useUiStore()
const registry = useRegistryStore()

const inputRef = ref<HTMLInputElement | null>(null)
const query = ref('')
const index = ref(0)

const results = computed(() => registry.search(query.value))

watch(
  () => ui.paletteOpen,
  (open) => {
    if (!open) return
    query.value = ''
    index.value = 0
    void nextTick(() => inputRef.value?.focus())
  }
)

function move(delta: number) {
  if (!results.value.length) return
  const next = index.value + delta
  index.value = Math.min(Math.max(next, 0), results.value.length - 1)
}

function choose() {
  const tool = results.value[index.value]
  if (!tool) return
  ui.openDrawer(tool.id)
  ui.closePalette()
}

function onInput() {
  index.value = 0
}

function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    ui.paletteOpen ? ui.closePalette() : ui.openPalette()
    return
  }
  if (!ui.paletteOpen) return
  if (e.key === 'Escape') {
    e.preventDefault()
    ui.closePalette()
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    move(1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    move(-1)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    choose()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="palette-wrap" :class="{ open: ui.paletteOpen }" @click.self="ui.closePalette()">
    <div class="palette" role="dialog" aria-modal="true" aria-label="命令面板">
      <div class="palette-input">
        <AppIcon name="search" />
        <input
          ref="inputRef"
          v-model="query"
          placeholder="搜索工具、标签或分类…"
          autocomplete="off"
          spellcheck="false"
          @input="onInput"
        />
        <kbd>Esc</kbd>
      </div>

      <div class="palette-list" role="listbox">
        <div v-if="!results.length" class="palette-empty">没有匹配的工具</div>
        <button
          v-for="(tool, i) in results"
          :key="tool.id"
          class="palette-item"
          role="option"
          :aria-selected="i === index"
          @mouseenter="index = i"
          @click="ui.openDrawer(tool.id), ui.closePalette()"
        >
          <AppIcon :name="tool.icon || 'plug'" />
          <span class="t">{{ tool.name }}</span>
          <span class="c">{{ categoryLabel(tool.category) }} · {{ TYPE_LABEL[tool.type] }}</span>
        </button>
      </div>

      <div class="palette-foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>Enter</kbd> 打开</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </div>
    </div>
  </div>
</template>
