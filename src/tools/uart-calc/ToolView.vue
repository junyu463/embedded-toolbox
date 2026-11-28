<script setup lang="ts">
/**
 * 串口参数计算。
 * 按 STM32 USART 的 BRR 规则算分频与误差，并列出常用波特率在当前主频下的误差表。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const BAUD_RATES = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600, 1500000]

const clock = ref(72000000)
const baud = ref(115200)
const ov = ref<16 | 8>(16)

function calc(clk: number, rate: number, oversampling: 16 | 8) {
  if (!clk || !rate) return { brr: 0, actual: 0, err: 0, div: 0, mant: 0, frac: 0 }
  if (oversampling === 16) {
    const div = clk / (16 * rate)
    let mant = Math.floor(div)
    let frac = Math.round((div - mant) * 16)
    if (frac >= 16) {
      mant += 1
      frac = 0
    }
    const actual = clk / (16 * (mant + frac / 16))
    return { brr: (mant << 4) | frac, actual, err: (actual / rate - 1) * 100, div, mant, frac }
  }
  const div = clk / (8 * rate)
  const brr = Math.round(div)
  const actual = brr ? clk / (8 * brr) : 0
  return { brr, actual, err: actual ? (actual / rate - 1) * 100 : 0, div, mant: 0, frac: 0 }
}

const main = computed(() => calc(clock.value, baud.value, ov.value))
const table = computed(() =>
  BAUD_RATES.map((rate) => ({ rate, ...calc(clock.value, rate, ov.value) }))
)

const brrHex = computed(() => '0x' + main.value.brr.toString(16).toUpperCase().padStart(4, '0'))
const ok = computed(() => main.value.brr > 0 && Math.abs(main.value.err) <= 2)

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function compute() {
  host.setStatus(`BRR ${brrHex.value} · 误差 ${main.value.err.toFixed(2)}%`)
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时计算', 'info')
})
host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <label class="chk">主频 (Hz)<input v-model.number="clock" type="number" class="ctl mono" style="width: 130px; margin-left: 6px" /></label>
      <label class="chk">波特率<input v-model.number="baud" type="number" class="ctl mono" style="width: 110px; margin-left: 6px" /></label>
      <div class="seg" role="group" aria-label="过采样">
        <button :aria-pressed="ov === 16" @click="ov = 16">16 倍</button>
        <button :aria-pressed="ov === 8" @click="ov = 8">8 倍</button>
      </div>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>结果</h3>
        <div class="readouts" style="margin-top: 0">
          <div class="readout"><span>BRR</span><b>{{ brrHex }}</b></div>
          <div class="readout"><span>实际波特率</span><b>{{ main.actual.toFixed(2) }}</b></div>
          <div class="readout">
            <span>误差</span>
            <b :style="ok ? '' : 'color: var(--danger)'">{{ main.err.toFixed(2) }}%</b>
          </div>
          <div class="readout"><span>USARTDIV</span><b>{{ main.div.toFixed(4) }}</b></div>
        </div>
        <table class="table">
          <tbody>
            <tr><td style="color: var(--muted-2)">尾数 / 小数</td><td class="mono">{{ main.mant }} / {{ main.frac }}（1/16 单位）</td></tr>
            <tr><td style="color: var(--muted-2)">每字节时间（8N1）</td><td class="mono">{{ main.actual ? (10 / main.actual * 1000).toFixed(3) : '—' }} ms</td></tr>
            <tr><td style="color: var(--muted-2)">建议</td><td>{{ ok ? '误差在 2% 以内，可稳定通信' : '误差偏大，换主频或改用 8 倍过采样' }}</td></tr>
          </tbody>
        </table>
        <div style="display: flex; gap: 8px">
          <button class="btn sm" @click="copy(brrHex)">复制 BRR</button>
          <button class="btn sm" @click="copy(`USART_BAUD = ${brrHex}`)">复制宏定义</button>
        </div>
      </section>

      <section class="calc-pane">
        <h3>常用波特率误差</h3>
        <table class="table">
          <thead>
            <tr><th>波特率</th><th>BRR</th><th>实际</th><th>误差</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in table" :key="row.rate">
              <td class="mono">{{ row.rate }}</td>
              <td class="mono">0x{{ row.brr.toString(16).toUpperCase().padStart(4, '0') }}</td>
              <td class="mono">{{ row.actual.toFixed(0) }}</td>
              <td class="mono" :style="Math.abs(row.err) <= 2 ? '' : 'color: var(--danger)'">{{ row.err.toFixed(2) }}%</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>
