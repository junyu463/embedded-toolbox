<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import ToolCard from './ToolCard.vue'
import type { ToolEntry } from '@/types/tool'
import type { ViewMode } from '@/stores/ui'

defineProps<{ tools: ToolEntry[]; view: ViewMode; favorites: string[] }>()
const emit = defineEmits<{
  (e: 'open', id: string): void
  (e: 'favorite', id: string): void
}>()
</script>

<template>
  <div class="grid" :class="{ list: view === 'list' }">
    <div v-if="!tools.length" class="empty">
      <AppIcon name="star" />
      这里还没有工具
    </div>
    <ToolCard
      v-for="(tool, i) in tools"
      :key="tool.id"
      :tool="tool"
      :index="i"
      :favorite="favorites.includes(tool.id)"
      @open="emit('open', $event)"
      @favorite="emit('favorite', $event)"
    />
  </div>
</template>
