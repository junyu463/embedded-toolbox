<script setup lang="ts">
import { computed, ref } from 'vue'
import TopBar from '@/components/TopBar.vue'
import CategoryNav from '@/components/CategoryNav.vue'
import ToolGrid from '@/components/ToolGrid.vue'
import StatusBar from '@/components/StatusBar.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useRegistryStore, type CategoryFilter } from '@/stores/registry'
import { useUiStore } from '@/stores/ui'
import { CATEGORIES } from '@/types/tool'

const registry = useRegistryStore()
const ui = useUiStore()

const active = ref<CategoryFilter>('all')
const tools = computed(() => registry.list(active.value))

const title = computed(() => {
  if (active.value === 'all') return '全部工具'
  if (active.value === 'fav') return '我的收藏'
  if (active.value === 'recent') return '最近使用'
  return CATEGORIES.find((c) => c.key === active.value)?.label ?? '工具'
})

function openTool(id: string) {
  ui.openDrawer(id)
}

function toggleFavorite(id: string) {
  const on = registry.toggleFavorite(id)
  ui.toast(on ? `已收藏「${registry.get(id)?.name}」` : `已取消收藏「${registry.get(id)?.name}」`)
}
</script>

<template>
  <div class="app">
    <TopBar />

    <div class="body">
      <CategoryNav v-model:active="active" />

      <main class="content">
        <div class="content-head">
          <h1>{{ title }}</h1>
          <span class="sub">{{ tools.length }} 项</span>
          <div class="head-right">
            <button class="icon-btn" aria-label="重新扫描工具目录" @click="registry.load()">
              <AppIcon name="refresh" />
            </button>
            <div class="seg" role="group" aria-label="视图切换">
              <button :aria-pressed="ui.view === 'grid'" @click="ui.setView('grid')">
                <AppIcon name="grid" />网格
              </button>
              <button :aria-pressed="ui.view === 'list'" @click="ui.setView('list')">
                <AppIcon name="list" />列表
              </button>
            </div>
          </div>
        </div>

        <div class="scroll">
          <ToolGrid
            :tools="tools"
            :view="ui.view"
            :favorites="registry.favorites"
            @open="openTool"
            @favorite="toggleFavorite"
          />
        </div>
      </main>
    </div>

    <StatusBar />
  </div>
</template>
