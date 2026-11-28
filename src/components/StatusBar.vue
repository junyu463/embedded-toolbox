<script setup lang="ts">
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()

function toggle() {
  const on = ui.toggleSerial()
  ui.toast(on ? `已连接 ${ui.serialLabel}` : `已断开 ${ui.serialLabel}`)
}
</script>

<template>
  <footer class="statusbar">
    <button class="status-btn" aria-label="切换串口连接状态" @click="toggle">
      <span class="dot" :class="{ on: ui.serialConnected }" />
      <span>串口 {{ ui.serialLabel }} · {{ ui.serialConnected ? '已连接' : '未连接' }}</span>
    </button>
    <span>USB 设备 <b class="mono" style="color: var(--muted)">0</b></span>
    <button class="status-btn" @click="ui.toast('工程选择器待实现')">工程：未打开</button>
    <div class="right">
      <span>{{ ui.serialConnected ? '数据链路就绪' : '宿主就绪' }}</span>
      <span class="mono">v0.1.0</span>
    </div>
  </footer>
</template>
