<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <div class="toasts">
    <div v-for="t in ui.toasts" :key="t.id" class="toast">
      <AppIcon name="check" />
      <span>{{ t.text }}</span>
    </div>
  </div>
</template>
