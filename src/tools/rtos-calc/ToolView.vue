<script setup lang="ts">
/**
 * RTOS 参数换算。
 * tick 与时间互转、任务栈换算、tick 溢出时间与调度开销估算。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const tickHz = ref(1000)
const ticks = ref(100)
const ms = ref(50)
const stackWords = ref(256)
const stackWordBytes = ref(4)
const taskCount = ref(8)

const msPerTick = computed(() => (tickHz.value ? 1000 / tickHz.value : 0))
const ticksToMs = computed(() => ticks.value * msPerTick.value)
const msToTicks = computed(() => (tickHz.value ? Math.ceil((ms.value * tickHz.value) / 1000) : 0))
const stackBytes = computed(() => stackWords.value * stackWordBytes.value)
const totalStack = computed(() => stackBytes.value * taskCount.value)
const overflowHours = computed(() => {
  if (!tickHz.value) return 0
  return Math.pow(2, 32) / tickHz.value / 3600
})

function fmt(v: number, digits = 3): string {
  return Number.isFinite(v) ? v.toFixed(digits).replace(/\.?0+$/, '') : '—'
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function compute() {
  host.setStatus(`1 tick = ${fmt(msPerTick.value, 3)} ms`)
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时换算', 'info')
})
host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <label class="chk">tick 频率 (Hz)<input v-model.number="tickHz" type="number" class="ctl mono" style="width: 96px; margin-left: 6px" /></label>
      <span class="muted" style="font-size: 11.5px">1 tick = {{ fmt(msPerTick) }} ms</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>时间换算</h3>
        <div class="calc-params">
          <label>tick 数<input v-model.number="ticks" type="number" class="ctl mono" /></label>
          <label>换算结果 (ms)<input class="ctl mono" :value="fmt(ticksToMs, 3)" readonly /></label>
          <label>目标时间 (ms)<input v-model.number="ms" type="number" class="ctl mono" /></label>
          <label>需要 tick 数（向上取整）<input class="ctl mono" :value="msToTicks" readonly /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>tick 周期</span><b>{{ fmt(msPerTick, 4) }} ms</b></div>
          <div class="readout"><span>延时误差</span><b>±{{ fmt(msPerTick, 3) }} ms</b></div>
          <div class="readout"><span>32 位 tick 溢出</span><b>{{ fmt(overflowHours / 24, 2) }} 天</b></div>
        </div>
        <p class="crc-note">FreeRTOS 的 vTaskDelay 单位是 tick，不是毫秒；换算时务必向上取整，否则可能少延时。</p>
      </section>

      <section class="calc-pane">
        <h3>任务栈估算</h3>
        <div class="calc-params">
          <label>单任务栈 (word)<input v-model.number="stackWords" type="number" class="ctl mono" /></label>
          <label>word 字节数<input v-model.number="stackWordBytes" type="number" class="ctl mono" /></label>
          <label>任务数量<input v-model.number="taskCount" type="number" class="ctl mono" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>单任务栈</span><b>{{ stackBytes }} B</b></div>
          <div class="readout"><span>全部任务</span><b>{{ totalStack }} B（{{ (totalStack / 1024).toFixed(1) }} KB）</b></div>
        </div>
        <p class="crc-note">
          FreeRTOS 传入的是 word 数（32 位 MCU 上 1 word = 4 字节），不是字节数。
          留 20% 余量，并用 uxTaskGetStackHighWaterMark 实测水位再调。
        </p>
        <button class="btn sm" @click="copy(`stack: ${stackWords} words = ${stackBytes} B`)">复制栈大小</button>
      </section>
    </div>
  </div>
</template>
