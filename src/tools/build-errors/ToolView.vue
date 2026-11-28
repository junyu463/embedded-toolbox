<script setup lang="ts">
/**
 * 编译链接报错速查。
 * 左侧列出报错片段，右侧给出原因与处理办法，可按工具链分类与关键词过滤。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { BUILD_ERRORS } from './data'

const host = useToolHost()
const ui = useUiStore()

const query = ref('')
const category = ref('all')
const currentId = ref(BUILD_ERRORS[0].id)

const categories = Array.from(new Set(BUILD_ERRORS.map((e) => e.category)))

const list = computed(() => {
  const q = query.value.trim().toLowerCase()
  return BUILD_ERRORS.filter((e) => {
    if (category.value !== 'all' && e.category !== category.value) return false
    if (!q) return true
    return `${e.pattern} ${e.title} ${e.cause} ${e.fix} ${e.category}`.toLowerCase().includes(q)
  })
})

const current = computed(() => BUILD_ERRORS.find((e) => e.id === currentId.value) ?? BUILD_ERRORS[0])

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.setStatus(`${list.value.length} 条 · ${current.value.title}`)
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="分类">
        <button :aria-pressed="category === 'all'" @click="category = 'all'">全部</button>
        <button v-for="c in categories" :key="c" :aria-pressed="category === c" @click="category = c">{{ c }}</button>
      </div>
      <input v-model="query" class="ctl" style="min-width: 180px" placeholder="搜索 L6218E / undefined / 溢出" />
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ list.length }} 条</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane" style="min-height: 0">
        <h3>报错</h3>
        <div style="display: flex; flex-direction: column; gap: 2px; overflow: auto; min-height: 0">
          <button
            v-for="e in list"
            :key="e.id"
            class="nav-item"
            style="flex: none; height: auto; padding: 6px 10px"
            :aria-current="e.id === currentId"
            @click="currentId = e.id; host.setStatus(e.title)"
          >
            <span style="flex: 1; min-width: 0">{{ e.title }}</span>
            <span class="count">{{ e.category }}</span>
          </button>
          <span v-if="!list.length" class="crc-note" style="padding: 12px 4px">没有匹配的条目</span>
        </div>
      </section>

      <section class="calc-pane" style="min-height: 0; overflow: auto">
        <h3>{{ current.title }} · {{ current.category }}</h3>
        <div class="codebox" style="max-height: 140px">{{ current.pattern }}</div>
        <div>
          <div class="crc-note" style="margin-bottom: 4px">原因</div>
          <p class="crc-note" style="color: var(--text)">{{ current.cause }}</p>
        </div>
        <div>
          <div class="crc-note" style="margin-bottom: 4px">处理</div>
          <p class="crc-note" style="color: var(--text); white-space: pre-line">{{ current.fix }}</p>
        </div>
        <div class="calc-bar" style="margin-top: auto">
          <button class="btn sm" @click="copy(current.pattern)">复制报错片段</button>
          <button class="btn sm" @click="copy(`${current.title}\n原因：${current.cause}\n处理：${current.fix}`)">复制全文</button>
        </div>
      </section>
    </div>
  </div>
</template>
