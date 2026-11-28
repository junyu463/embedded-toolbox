<script setup lang="ts">
/**
 * CAN 位时序计算。
 * 按时钟、位速率与目标采样点搜索 Prescaler / BS1 / BS2 组合，
 * 用于手写 BTR 寄存器或核对 CubeMX 生成的参数。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const clock = ref(45)
const baud = ref(500000)
const samplePoint = ref(87.5)

interface Candidate {
  prescaler: number
  tq: number
  bs1: number
  bs2: number
  sample: number
  actual: number
  err: number
}

const candidates = computed<Candidate[]>(() => {
  const clk = clock.value * 1e6
  if (!clk || !baud.value) return []
  const out: Candidate[] = []
  for (let p = 1; p <= 1024; p++) {
    const tq = Math.round(clk / (baud.value * p))
    if (tq < 8 || tq > 25) continue
    const bs1 = Math.round(tq * (samplePoint.value / 100)) - 1
    const bs2 = tq - bs1 - 1
    if (bs1 < 1 || bs1 > 16 || bs2 < 1 || bs2 > 8) continue
    const actual = clk / (p * tq)
    out.push({
      prescaler: p,
      tq,
      bs1,
      bs2,
      sample: ((1 + bs1) / tq) * 100,
      actual,
      err: (actual / baud.value - 1) * 100
    })
  }
  return out
    .sort((a, b) => Math.abs(a.err) - Math.abs(b.err) || Math.abs(a.sample - samplePoint.value) - Math.abs(b.sample - samplePoint.value))
    .slice(0, 6)
})

const best = computed(() => candidates.value[0])
const bitTimeNs = computed(() => (baud.value ? 1e9 / baud.value : 0))

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function compute() {
  host.setStatus(best.value ? `Prescaler ${best.value.prescaler} · ${best.value.tq} tq` : '无可行组合')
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
      <label class="chk">CAN 时钟 (MHz)<input v-model.number="clock" type="number" class="ctl mono" style="width: 92px; margin-left: 6px" /></label>
      <label class="chk">位速率<input v-model.number="baud" type="number" class="ctl mono" style="width: 110px; margin-left: 6px" /></label>
      <label class="chk">目标采样点 (%)<input v-model.number="samplePoint" type="number" step="0.5" class="ctl mono" style="width: 80px; margin-left: 6px" /></label>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>推荐参数</h3>
        <div v-if="best" class="readouts" style="margin-top: 0">
          <div class="readout"><span>Prescaler</span><b>{{ best.prescaler }}</b></div>
          <div class="readout"><span>时间段 1 (BS1)</span><b>{{ best.bs1 }} tq</b></div>
          <div class="readout"><span>时间段 2 (BS2)</span><b>{{ best.bs2 }} tq</b></div>
          <div class="readout"><span>采样点</span><b>{{ best.sample.toFixed(2) }}%</b></div>
        </div>
        <table class="table">
          <tbody>
            <tr><td style="width: 42%; color: var(--muted-2)">每 tq</td><td class="mono">{{ (best ? (best.prescaler * 1000) / clock : 0).toFixed(2) }} ns</td></tr>
            <tr><td style="color: var(--muted-2)">总 tq 数</td><td class="mono">{{ best?.tq ?? '—' }}（同步段 1 + BS1 + BS2）</td></tr>
            <tr><td style="color: var(--muted-2)">实际位速率</td><td class="mono">{{ best ? best.actual.toFixed(0) : '—' }} bit/s（误差 {{ best?.err.toFixed(3) ?? '—' }}%）</td></tr>
            <tr><td style="color: var(--muted-2)">位时间</td><td class="mono">{{ bitTimeNs.toFixed(1) }} ns</td></tr>
            <tr><td style="color: var(--muted-2)">BTR</td><td class="mono">SJW=1，BS1={{ best?.bs1 ?? 0 }}，BS2={{ best?.bs2 ?? 0 }}</td></tr>
          </tbody>
        </table>
        <p class="crc-note">
          约束：总 tq 8–25，BS1 1–16，BS2 1–8；采样点建议 75%–87.5%（CAN 与 CAN FD 仲裁段）。
        </p>
      </section>

      <section class="calc-pane">
        <h3>可行组合</h3>
        <table class="table">
          <thead>
            <tr><th>Prescaler</th><th>BS1</th><th>BS2</th><th>采样点</th><th>误差</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in candidates" :key="c.prescaler">
              <td class="mono">{{ c.prescaler }}</td>
              <td class="mono">{{ c.bs1 }}</td>
              <td class="mono">{{ c.bs2 }}</td>
              <td class="mono">{{ c.sample.toFixed(1) }}%</td>
              <td class="mono" :style="Math.abs(c.err) < 0.05 ? '' : 'color: var(--danger)'">{{ c.err.toFixed(3) }}%</td>
            </tr>
            <tr v-if="!candidates.length">
              <td colspan="5" class="crc-note">该时钟下找不到满足约束的组合，调整时钟或位速率</td>
            </tr>
          </tbody>
        </table>
        <button class="btn sm" :disabled="!best" @click="copy(`Prescaler=${best?.prescaler} BS1=${best?.bs1} BS2=${best?.bs2} SJW=1`)">
          复制参数
        </button>
      </section>
    </div>
  </div>
</template>
