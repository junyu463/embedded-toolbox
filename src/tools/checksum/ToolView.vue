<script setup lang="ts">
/**
 * 校验和工具。
 * 一次算出累加和（8/16 位）、BCC、LRC、异或、字累加和、Fletcher、Adler，
 * 用于对照协议文档或手工填帧尾校验字段。
 */
import { computed, ref, watch } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { parseBytes } from '@/core/hex'
import { computeSums, formatSum, type SumRow } from './sums'

const host = useToolHost()
const ui = useUiStore()

const mode = ref<'hex' | 'text'>('hex')
const input = ref('01 03 00 00 00 0A')
const rows = ref<SumRow[]>([])

const parsed = computed(() => parseBytes(input.value, mode.value))

function compute() {
  if (parsed.value.error) {
    rows.value = []
    return
  }
  rows.value = computeSums(parsed.value.bytes)
  host.setStatus(`${parsed.value.bytes.length} 字节 · ${rows.value.length} 种校验`)
}

function loadSample() {
  mode.value = 'hex'
  input.value = '01 03 00 00 00 0A'
}

async function copy(row: SumRow) {
  const text = formatSum(row.value, row.width)
  try {
    await navigator.clipboard.writeText(text)
    ui.toast(`已复制 ${row.label} ${text}`)
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

watch([input, mode], () => {
  if (host.running.value) compute()
})

host.onStart(() => {
  host.setRunning(true)
  compute()
  host.log('恢复实时计算', 'info')
})

host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时计算，输入变化不再重算', 'info')
})

host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="输入格式">
        <button :aria-pressed="mode === 'hex'" @click="mode = 'hex'">HEX</button>
        <button :aria-pressed="mode === 'text'" @click="mode = 'text'">文本</button>
      </div>
      <button class="btn sm" @click="loadSample">示例</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ parsed.error || `${parsed.bytes.length} 字节` }}
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>数据</h3>
        <textarea
          v-model="input"
          class="calc-input"
          spellcheck="false"
          :placeholder="mode === 'hex' ? '01 03 00 00 00 0A' : '任意 ASCII 文本'"
        />
        <p class="crc-note">
          校验对象为输入的全部字节，不含帧头与帧尾的占位长度。点击结果即可复制，
          数值按该算法的位宽补零。
        </p>
      </section>

      <section class="calc-pane">
        <h3>校验结果</h3>
        <table class="sum-table">
          <thead>
            <tr>
              <th>算法</th>
              <th>结果</th>
              <th>十进制</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.label">
              <td>{{ row.label }}</td>
              <td class="val">
                <button class="mono" @click="copy(row)">{{ formatSum(row.value, row.width) }}</button>
              </td>
              <td class="dec">{{ row.value }}</td>
              <td class="note">{{ row.note }}</td>
            </tr>
            <tr v-if="!rows.length">
              <td colspan="4" class="note">输入为空或 HEX 格式有误</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>
