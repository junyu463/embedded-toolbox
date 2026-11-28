<script setup lang="ts">
/**
 * 错误码速查。
 * 汇总 HAL 状态、外设错误位、HardFault 标志、errno 与 FreeRTOS 返回码。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { CODES } from './data'

const host = useToolHost()
const ui = useUiStore()

const query = ref('')
const group = ref('all')

const groups = Array.from(new Set(CODES.map((c) => c.group)))

const rows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return CODES.filter((c) => {
    if (group.value !== 'all' && c.group !== group.value) return false
    if (!q) return true
    return `${c.code} ${c.value} ${c.meaning} ${c.note} ${c.group}`.toLowerCase().includes(q)
  })
})

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.setStatus(`${rows.value.length} 条`)
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="分类">
        <button :aria-pressed="group === 'all'" @click="group = 'all'">全部</button>
        <button v-for="g in groups" :key="g" :aria-pressed="group === g" @click="group = g">{{ g }}</button>
      </div>
      <input v-model="query" class="ctl" style="min-width: 180px" placeholder="搜索 HAL_OK / 0x04 / 段错误" />
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ rows.length }} 条</span>
    </div>

    <section class="calc-pane" style="min-height: 0">
      <h3>返回码与标志位</h3>
      <div style="flex: 1; min-height: 0; overflow: auto">
        <table class="table">
          <thead>
            <tr>
              <th style="width: 240px">名称</th>
              <th style="width: 80px">值</th>
              <th style="width: 90px">分类</th>
              <th style="width: 190px">含义</th>
              <th>说明 / 排查方向</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in rows" :key="c.code" @click="copy(c.code)">
              <td class="mono" style="color: var(--accent); word-break: break-all">{{ c.code }}</td>
              <td class="mono">{{ c.value }}</td>
              <td class="crc-note">{{ c.group }}</td>
              <td>{{ c.meaning }}</td>
              <td class="crc-note">{{ c.note }}</td>
            </tr>
            <tr v-if="!rows.length">
              <td colspan="5" class="crc-note">没有匹配的条目，换个关键词</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="crc-note" style="white-space: pre-line">
        点击行首名称可复制。HAL 的返回值判断要用「等于」而不是「非零」——HAL_ERROR 为 1、HAL_BUSY 为 2，都算真。
        HardFault 的排查顺序：先在 HardFault_Handler 里把 CFSR / HFSR / MMFAR / BFAR 与入栈的 PC 打出来，再对照本表定位是取指、取数还是栈出了问题。
        errno 的数值是 Newlib 的定义，与桌面 Linux 一致，但嵌入式里常见的是 ENOSYS（桩函数没写）与 ENOENT（文件系统没挂载）。
      </p>
    </section>
  </div>
</template>
