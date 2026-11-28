<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from './AppIcon.vue'
import { bridge } from '@/core/bridge'
import { launchTool, stopTool } from '@/core/providers'
import { useRegistryStore } from '@/stores/registry'
import { useRunsStore } from '@/stores/runs'
import { useUiStore } from '@/stores/ui'
import { TYPE_LABEL, categoryLabel } from '@/types/tool'

const ui = useUiStore()
const registry = useRegistryStore()
const runs = useRunsStore()
const router = useRouter()

const tool = computed(() => (ui.drawerToolId ? registry.get(ui.drawerToolId) : undefined))
const isFavorite = computed(() => (tool.value ? registry.isFavorite(tool.value.id) : false))
const running = computed(() => (tool.value ? runs.isRunning(tool.value.id) : false))
const procEntry = computed(() => (tool.value ? runs.get(tool.value.id) : undefined))
const isProcess = computed(() => procEntry.value?.kind === 'process')
const params = reactive<Record<string, string>>({})
const detailOpen = ref(false)
const busy = ref(false)
const procOutput = ref('')

let outputTimer: number | undefined

/** 进程型工具的输出靠轮询宿主，停下或离开时一并清理 */
function stopPolling() {
  if (outputTimer) {
    window.clearInterval(outputTimer)
    outputTimer = undefined
  }
}

function startPolling(handle: string) {
  stopPolling()
  procOutput.value = ''
  const tick = async () => {
    try {
      procOutput.value = await bridge.readProcessOutput(handle)
    } catch {
      // 进程可能已退出，下一轮自然停止
    }
  }
  void tick()
  outputTimer = window.setInterval(tick, 600)
}

watch(
  tool,
  (t) => {
    for (const key of Object.keys(params)) delete params[key]
    for (const p of t?.params ?? []) params[p.key] = p.value
    detailOpen.value = false
  },
  { immediate: true }
)

async function start() {
  const t = tool.value
  if (!t) return
  registry.touch(t.id)

  if (t.type === 'builtin') {
    runs.start({ id: t.id, kind: 'inline' })
    ui.closeDrawer()
    void router.push(`/tool/${t.id}`)
    return
  }

  const result = await launchTool({
    manifest: t,
    vars: { workspace: '', chip: '', serial: params.port ?? '', ...params }
  })
  if (result.kind === 'process' && result.handle) {
    runs.start({ id: t.id, kind: 'process', handle: result.handle })
    startPolling(result.handle)
    ui.toast(result.message)
    // 进程型工具保留抽屉，便于直接看输出
    return
  }
  ui.toast(result.message)
  ui.closeDrawer()
}

async function terminate() {
  const t = tool.value
  if (!t) return
  const entry = runs.get(t.id)
  if (entry?.kind === 'process' && entry.handle) {
    await stopTool(entry.handle, t.type)
  }
  stopPolling()
  runs.stop(t.id)
  ui.toast(`已终止「${t.name}」`)
}

async function toggleRun() {
  if (busy.value) return
  busy.value = true
  try {
    running.value ? await terminate() : await start()
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  } finally {
    busy.value = false
  }
}

async function openFolder() {
  if (!tool.value?.dir) {
    ui.toast('该工具没有独立目录')
    return
  }
  try {
    await bridge.openInExplorer(tool.value.dir)
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

function toggleFavorite() {
  if (!tool.value) return
  const on = registry.toggleFavorite(tool.value.id)
  ui.toast(on ? `已收藏「${tool.value.name}」` : `已取消收藏「${tool.value.name}」`)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || ui.paletteOpen) return
  if (tool.value) ui.closeDrawer()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  stopPolling()
})
</script>

<template>
  <div class="scrim" :class="{ open: Boolean(tool) }" @click="ui.closeDrawer()" />

  <aside class="drawer" :class="{ open: Boolean(tool) }" aria-hidden="false" aria-label="工具详情">
    <template v-if="tool">
      <div class="drawer-head">
        <span class="tile-icon"><AppIcon :name="tool.icon || 'plug'" /></span>
        <div>
          <h2>{{ tool.name }}</h2>
          <div class="meta">
            <span class="badge" :data-type="tool.type">{{ TYPE_LABEL[tool.type] }}</span>
            <span class="ver mono">v{{ tool.version }}</span>
            <span class="muted" style="font-size: 11.5px">{{ categoryLabel(tool.category) }}</span>
          </div>
        </div>
        <button class="icon-btn drawer-close" aria-label="关闭详情" @click="ui.closeDrawer()">
          <AppIcon name="x" />
        </button>
      </div>

      <div class="drawer-body">
        <section>
          <h3>简介</h3>
          <p class="desc">{{ tool.description || '暂无说明' }}</p>
        </section>

        <section v-if="tool.detail">
          <button class="detail-toggle" :aria-expanded="detailOpen" @click="detailOpen = !detailOpen">
            <AppIcon name="back" class="chev" :data-open="detailOpen" />
            详细介绍
          </button>
          <div v-show="detailOpen" class="detail-body">
            <p class="desc">{{ tool.detail }}</p>
          </div>
        </section>

        <section v-if="tool.params?.length">
          <h3>运行参数</h3>
          <div v-for="p in tool.params" :key="p.key" class="field">
            <label :for="`param-${p.key}`">{{ p.label }}</label>
            <input :id="`param-${p.key}`" v-model="params[p.key]" :placeholder="p.placeholder || ''" />
          </div>
        </section>

        <section>
          <h3>权限</h3>
          <div class="chips">
            <span v-for="perm in tool.permissions?.length ? tool.permissions : ['none']" :key="perm" class="chip">
              {{ perm }}
            </span>
          </div>
        </section>

        <section v-if="tool.entry">
          <h3>入口</h3>
          <p class="desc mono" style="font-size: 11.5px">{{ tool.entry }}</p>
        </section>

        <section v-if="isProcess">
          <h3>运行输出</h3>
          <pre class="codebox" style="max-height: 220px">{{ procOutput || '（等待进程输出…）' }}</pre>
        </section>
      </div>

      <div class="drawer-foot">
        <button
          class="btn"
          :class="running ? 'danger' : 'primary'"
          :disabled="busy"
          @click="toggleRun"
        >
          <AppIcon :name="running ? 'stop' : 'play'" />
          <span>{{ running ? '终止' : '启动' }}</span>
        </button>
        <div class="foot-right">
          <button class="btn" @click="openFolder"><AppIcon name="folder" />目录</button>
          <button
            class="btn"
            :style="isFavorite ? 'color:var(--accent);border-color:var(--accent)' : ''"
            @click="toggleFavorite"
          >
            <AppIcon name="star" />收藏
          </button>
        </div>
      </div>
    </template>
  </aside>
</template>
