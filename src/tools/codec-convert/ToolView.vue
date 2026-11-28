<script setup lang="ts">
/**
 * 格式互转。
 * 文本 / HEX / C 数组 / Base64 / URL / JSON 六种格式任意互转，
 * 用于把抓包数据转成代码数组、或把报文还原成可读文本。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { FORMATS, convert, type Fmt } from './codec'

const host = useToolHost()
const ui = useUiStore()

const from = ref<Fmt>('hex')
const to = ref<Fmt>('carray')
const pretty = ref(true)
const input = ref('01 03 04 00 0A 00 0B')

const result = computed(() => convert(input.value, from.value, to.value, pretty.value))

async function copy() {
  if (!result.value.output) return
  try {
    await navigator.clipboard.writeText(result.value.output)
    ui.toast('已复制结果')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function swap() {
  if (!result.value.output) return
  const text = result.value.output
  const prevFrom = from.value
  from.value = to.value
  to.value = prevFrom
  input.value = text
}

function compute() {
  host.setStatus(result.value.error ? '转换失败' : `${FORMATS.find((f) => f.value === to.value)?.label ?? ''} 已生成`)
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})

host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时转换', 'info')
})

host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <span class="muted" style="font-size: 12px">源</span>
      <select v-model="from" class="ctl" aria-label="源格式">
        <option v-for="f in FORMATS" :key="f.value" :value="f.value">{{ f.label }}</option>
      </select>
      <button class="btn sm" @click="swap">交换</button>
      <span class="muted" style="font-size: 12px">目标</span>
      <select v-model="to" class="ctl" aria-label="目标格式">
        <option v-for="f in FORMATS" :key="f.value" :value="f.value">{{ f.label }}</option>
      </select>
      <label class="chk"><input v-model="pretty" type="checkbox" />JSON 美化</label>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ input.length }} 字符</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>输入</h3>
        <textarea v-model="input" class="calc-input" spellcheck="false" placeholder="粘贴要转换的内容" />
        <p class="crc-note">
          HEX 允许空格、逗号与 0x 前缀；C 数组会忽略花括号与逗号；URL 编码按 UTF-8 处理，
          解码时 + 视为空格。
        </p>
      </section>

      <section class="calc-pane">
        <h3>输出</h3>
        <pre class="codebox" style="max-height: none; flex: 1">{{ result.output || '—' }}</pre>
        <div style="display: flex; gap: 8px; flex-wrap: wrap">
          <button class="btn sm primary" :disabled="!result.output" @click="copy">复制</button>
          <button class="btn sm" :disabled="!result.output" @click="swap">把结果作为输入</button>
        </div>
        <p v-if="result.error" class="crc-check" data-ok="false">{{ result.error }}</p>
      </section>
    </div>
  </div>
</template>
