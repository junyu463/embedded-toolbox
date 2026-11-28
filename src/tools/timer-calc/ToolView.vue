<script setup lang="ts">
/**
 * 定时器与 PWM 计算。
 * 已知时钟、PSC、ARR 算更新频率与占空比；也可由目标频率反推 PSC / ARR 组合。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const clock = ref(72)
const psc = ref(71)
const arr = ref(999)
const duty = ref(50)
const target = ref(1000)

const updateHz = computed(() => {
  const clk = clock.value * 1e6
  const total = (psc.value + 1) * (arr.value + 1)
  return total > 0 ? clk / total : 0
})
const tickNs = computed(() => ((psc.value + 1) / (clock.value * 1e6)) * 1e9)
const ccr = computed(() => Math.round((arr.value + 1) * (duty.value / 100)))

const candidates = computed(() => {
  const clk = clock.value * 1e6
  if (!clk || !target.value) return []
  const total = Math.round(clk / target.value)
  const out: { psc: number; arr: number; actual: number; err: number }[] = []
  for (let p = 1; p <= 65536; p++) {
    const a = Math.round(total / p) - 1
    if (a < 0 || a > 65535) continue
    const actual = clk / (p * (a + 1))
    out.push({ psc: p - 1, arr: a, actual, err: (actual / target.value - 1) * 100 })
    if (out.length > 8192) break
  }
  return out.sort((a, b) => Math.abs(a.err) - Math.abs(b.err)).slice(0, 5)
})

function fmtHz(v: number): string {
  if (!v) return '—'
  if (v >= 1000) return (v / 1000).toFixed(3) + ' kHz'
  return v.toFixed(2) + ' Hz'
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
  host.setStatus(`${fmtHz(updateHz.value)} · CCR ${ccr.value}`)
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
      <label class="chk">时钟 (MHz)<input v-model.number="clock" type="number" class="ctl mono" style="width: 92px; margin-left: 6px" /></label>
      <label class="chk">PSC<input v-model.number="psc" type="number" class="ctl mono" style="width: 82px; margin-left: 6px" /></label>
      <label class="chk">ARR<input v-model.number="arr" type="number" class="ctl mono" style="width: 82px; margin-left: 6px" /></label>
      <label class="chk">占空比 (%)<input v-model.number="duty" type="number" class="ctl mono" style="width: 76px; margin-left: 6px" /></label>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>当前配置</h3>
        <div class="readouts" style="margin-top: 0">
          <div class="readout"><span>更新频率</span><b>{{ fmtHz(updateHz) }}</b></div>
          <div class="readout"><span>周期</span><b>{{ updateHz ? (1e6 / updateHz).toFixed(3) + ' µs' : '—' }}</b></div>
          <div class="readout"><span>计数步长</span><b>{{ tickNs.toFixed(2) }} ns</b></div>
          <div class="readout"><span>CCR（占空比）</span><b>{{ ccr }}</b></div>
        </div>
        <table class="table">
          <tbody>
            <tr><td style="width: 42%; color: var(--muted-2)">分频系数</td><td class="mono">{{ psc + 1 }}</td></tr>
            <tr><td style="color: var(--muted-2)">计数上限</td><td class="mono">{{ arr + 1 }}</td></tr>
            <tr><td style="color: var(--muted-2)">实际占空比</td><td class="mono">{{ arr >= 0 ? ((ccr / (arr + 1)) * 100).toFixed(2) : '0' }}%</td></tr>
          </tbody>
        </table>
        <p class="crc-note">更新频率 = 时钟 / ((PSC + 1) × (ARR + 1))；PWM 模式下 CCR 越小占空比越低。</p>
      </section>

      <section class="calc-pane">
        <h3>反推 PSC / ARR</h3>
        <div class="calc-params">
          <label>
            目标频率 (Hz)
            <input v-model.number="target" type="number" class="ctl mono" />
          </label>
        </div>
        <table class="table">
          <thead>
            <tr><th>PSC</th><th>ARR</th><th>实际频率</th><th>误差</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in candidates" :key="c.psc + '-' + c.arr">
              <td class="mono">{{ c.psc }}</td>
              <td class="mono">{{ c.arr }}</td>
              <td class="mono">{{ fmtHz(c.actual) }}</td>
              <td class="mono" :style="Math.abs(c.err) < 1 ? '' : 'color: var(--danger)'">{{ c.err.toFixed(4) }}%</td>
            </tr>
            <tr v-if="!candidates.length">
              <td colspan="4" class="crc-note">目标频率超出 16 位 PSC / ARR 可表达范围</td>
            </tr>
          </tbody>
        </table>
        <button class="btn sm" :disabled="!candidates.length" @click="copy(`PSC = ${candidates[0].psc}, ARR = ${candidates[0].arr}`)">
          复制首选组合
        </button>
      </section>
    </div>
  </div>
</template>
