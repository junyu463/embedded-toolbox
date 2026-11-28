<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { CATEGORIES } from '@/types/tool'
import { useRegistryStore, type CategoryFilter } from '@/stores/registry'

defineProps<{ active: CategoryFilter }>()
const emit = defineEmits<{ (e: 'update:active', value: CategoryFilter): void }>()

const registry = useRegistryStore()

const categories = computed(() => [
  { key: 'all' as CategoryFilter, label: '全部工具', icon: 'grid', count: registry.tools.length },
  ...CATEGORIES.map((c) => ({
    key: c.key as CategoryFilter,
    label: c.label,
    icon: c.icon,
    count: registry.countOf(c.key)
  }))
])
</script>

<template>
  <aside class="sidebar" aria-label="分类导航">
    <div class="side-label">工具分类</div>
    <button
      v-for="item in categories"
      :key="item.key"
      class="nav-item"
      :aria-current="active === item.key"
      @click="emit('update:active', item.key)"
    >
      <AppIcon :name="item.icon" />
      {{ item.label }}<span class="count">{{ item.count }}</span>
    </button>

    <div class="side-label">快捷</div>
    <button class="nav-item" :aria-current="active === 'fav'" @click="emit('update:active', 'fav')">
      <AppIcon name="star" />
      我的收藏<span class="count">{{ registry.favorites.length }}</span>
    </button>
    <button class="nav-item" :aria-current="active === 'recent'" @click="emit('update:active', 'recent')">
      <AppIcon name="pin" />
      最近使用<span class="count">{{ registry.recent.length }}</span>
    </button>

    <div class="side-foot">
      <p>快捷操作<br /><b>Ctrl K</b> 搜索 · <b>Esc</b> 关闭<br /><b>↑ ↓</b> 选择 · <b>Enter</b> 打开</p>
    </div>
  </aside>
</template>
