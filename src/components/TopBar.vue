<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <header class="topbar">
    <div class="brand">
      <span class="brand-mark">ET</span>
      嵌入式工具箱
      <small>v0.1.0</small>
    </div>

    <button class="search" aria-label="搜索工具" @click="ui.openPalette()">
      <AppIcon name="search" />
      <span>搜索工具、命令、标签…</span>
      <kbd>Ctrl K</kbd>
    </button>

    <div class="top-right">
      <button
        class="icon-btn"
        :aria-label="ui.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'"
        @click="ui.toggleTheme()"
      >
        <AppIcon :name="ui.theme === 'dark' ? 'sun' : 'moon'" />
      </button>
      <button class="icon-btn" aria-label="设置" @click="ui.toast('设置面板待实现')">
        <AppIcon name="sliders" />
      </button>
    </div>
  </header>
</template>
