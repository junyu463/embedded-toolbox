<script setup lang="ts">
import { onMounted } from 'vue'
import IconSprite from '@/components/IconSprite.vue'
import ToolDrawer from '@/components/ToolDrawer.vue'
import CommandPalette from '@/components/CommandPalette.vue'
import ToastHost from '@/components/ToastHost.vue'
import { useRegistryStore } from '@/stores/registry'
import { useUiStore } from '@/stores/ui'

const registry = useRegistryStore()
const ui = useUiStore()

onMounted(() => {
  ui.init()
  void registry.load()
})
</script>

<template>
  <IconSprite />
  <router-view :key="$route.fullPath" />
  <ToolDrawer />
  <CommandPalette />
  <ToastHost />
</template>
