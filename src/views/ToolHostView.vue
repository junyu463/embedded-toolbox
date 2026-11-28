<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import StatusBar from '@/components/StatusBar.vue'
import { findBuiltin } from '@/tools'
import { provideToolHost, type LogLevel } from '@/core/tool-host'
import { createSerialCapability } from '@/core/capabilities/serial'
import { createNetCapability } from '@/core/capabilities/net'
import { createFileCapability } from '@/core/capabilities/filesystem'
import { createProcCapability } from '@/core/capabilities/proc'
import { createUsbCapability } from '@/core/capabilities/usb'
import { useRunsStore } from '@/stores/runs'
import { useUiStore } from '@/stores/ui'
import type { ToolEntry } from '@/types/tool'

const props = defineProps<{ id: string }>()
const router = useRouter()
const runs = useRunsStore()
const ui = useUiStore()

const mod = findBuiltin(props.id)
const manifest = mod ? ({ ...mod.manifest, source: 'builtin' } as ToolEntry) : undefined
const viewer = mod ? defineAsyncComponent(mod.component) : null

const lines = ref<{ text: string; level: LogLevel }[]>([])
const status = ref('就绪')
const running = ref(false)
const busy = ref(false)

let startHandler: (() => unknown) | null = null
let stopHandler: (() => unknown) | null = null

if (manifest) {
  const defaults: Record<string, string> = {}
  for (const p of manifest.params ?? []) defaults[p.key] = p.value

  provideToolHost({
    manifest,
    vars: { workspace: '', chip: '', serial: 'COM3', ...defaults },
    log(text, level = 'info') {
      lines.value = [...lines.value, { text, level }].slice(-200)
    },
    setStatus(text) {
      status.value = text
    },
    running,
    setRunning(value) {
      running.value = value
    },
    onStart(handler) {
      startHandler = handler
    },
    onStop(handler) {
      stopHandler = handler
    },
    serial: manifest.permissions?.includes('serial') ? createSerialCapability() : undefined,
    net: manifest.permissions?.includes('network') ? createNetCapability() : undefined,
    files: manifest.permissions?.includes('filesystem') ? createFileCapability() : undefined,
    usb: manifest.permissions?.includes('usb') ? createUsbCapability() : undefined,
    proc: manifest.permissions?.includes('process') ? createProcCapability() : undefined
  })

  runs.start({ id: manifest.id, kind: 'inline' })
}

async function callStop() {
  try {
    await stopHandler?.()
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  } finally {
    running.value = false
  }
}

async function toggleRun() {
  if (busy.value) return
  busy.value = true
  try {
    if (running.value) {
      await callStop()
      status.value = '已停止'
      ui.toast('已终止运行')
    } else {
      await startHandler?.()
      running.value = true
      ui.toast('已启动')
    }
  } catch (e) {
    running.value = false
    ui.toast(e instanceof Error ? e.message : String(e))
  } finally {
    busy.value = false
  }
}

async function leave() {
  if (running.value) await callStop()
  void router.push('/')
}

watch(
  () => props.id,
  () => {
    running.value = false
  }
)

onBeforeUnmount(() => {
  if (manifest) runs.stop(manifest.id)
  if (running.value) void stopHandler?.()
})
</script>

<template>
  <div class="host">
    <div class="host-head">
      <button class="icon-btn" aria-label="返回启动器" @click="leave">
        <AppIcon name="back" />
      </button>
      <div class="host-title">
        <span class="tile-icon"><AppIcon :name="manifest?.icon || 'plug'" /></span>
        {{ manifest?.name || '未知工具' }}
      </div>
      <span class="muted" style="font-size: 12px">{{ status }}</span>
      <div class="top-right">
        <span class="badge" data-type="builtin">内置</span>
        <span class="ver mono">v{{ manifest?.version || '0.0.0' }}</span>
        <button
          class="btn"
          :class="running ? 'danger' : 'primary'"
          :disabled="busy"
          :aria-label="running ? '终止' : '启动'"
          @click="toggleRun"
        >
          <AppIcon :name="running ? 'stop' : 'play'" />
          <span>{{ running ? '终止' : '启动' }}</span>
        </button>
      </div>
    </div>

    <div class="host-main">
      <component :is="viewer" v-if="viewer" />
      <div v-else class="panel">
        <h2>无法打开该工具</h2>
        <p>「{{ id }}」不是内置工具，或尚未在 src/tools/index.ts 中注册。</p>
      </div>
    </div>

    <StatusBar />
  </div>
</template>
