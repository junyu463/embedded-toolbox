<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { TYPE_LABEL, type ToolEntry } from '@/types/tool'

defineProps<{ tool: ToolEntry; index: number; favorite: boolean }>()
const emit = defineEmits<{
  (e: 'open', id: string): void
  (e: 'favorite', id: string): void
}>()
</script>

<template>
  <button
    class="tile"
    :style="{ '--i': index }"
    :aria-label="`打开 ${tool.name}`"
    @click="emit('open', tool.id)"
  >
    <div class="tile-top">
      <span class="tile-icon"><AppIcon :name="tool.icon || 'plug'" /></span>
      <span
        class="fav"
        role="button"
        tabindex="0"
        :aria-pressed="favorite"
        :aria-label="`收藏 ${tool.name}`"
        @click.stop="emit('favorite', tool.id)"
        @keydown.enter.stop.prevent="emit('favorite', tool.id)"
        @keydown.space.stop.prevent="emit('favorite', tool.id)"
      >
        <AppIcon name="star" />
      </span>
    </div>
    <span class="tile-name">{{ tool.name }}</span>
    <span class="tile-meta">
      <span class="badge" :data-type="tool.type">{{ TYPE_LABEL[tool.type] }}</span>
      <span class="ver">v{{ tool.version }}</span>
    </span>
  </button>
</template>
