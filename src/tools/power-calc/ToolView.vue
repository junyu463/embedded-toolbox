<script setup lang="ts">
/**
 * 功耗与续航估算。
 * 按工作 / 休眠电流与占空比折算平均电流，估算电池可用时长。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const capacity = ref(1000)
const activeMa = ref(20)
const sleepUa = ref(10)
const duty = ref(1)
const derate = ref(20)

const avgMa = computed(() => (activeMa.value * duty.value) / 100 + (sleepUa.value / 1000) * (1 - duty.value / 100))
const usableMah = computed(() => capacity.value * (1 - derate.value / 100))
const hours = computed(() => (avgMa.value ? usableMah.value / avgMa.value : 0))

const table = computed(() =>
  [0.1, 1, 5, 10, 25, 50, 100].map((d) => {
    const avg = (activeMa.value * d) / 100 + (sleepUa.value / 1000) * (1 - d / 100)
    const h = avg ? usableMah.value / avg : 0
    return { duty: d, avg, hours: h, days: h / 24 }
  })
)

function fmt(v: number, digits = 2): string {
  return Number.isFinite(v) ? v.toFixed(digits) : '—'
}

function fmtDuration(h: number): string {
  if (!Number.isFinite(h) || h <= 0) return '—'
  if (h >= 24 * 365) return fmt(h / 24 / 365, 2) + ' 年'
  if (h >= 48) return fmt(h / 24, 1) + ' 天'
  return fmt(h, 1) + ' 小时'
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
  host.setStatus(`平均 ${fmt(avgMa.value, 3)} mA · ${fmtDuration(hours.value)}`)
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时估算', 'info')
})
host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <label class="chk">电池容量 (mAh)<input v-model.number="capacity" type="number" class="ctl mono" style="width: 96px; margin-left: 6px" /></label>
      <label class="chk">工作电流 (mA)<input v-model.number="activeMa" type="number" step="0.1" class="ctl mono" style="width: 90px; margin-left: 6px" /></label>
      <label class="chk">休眠电流 (µA)<input v-model.number="sleepUa" type="number" step="0.1" class="ctl mono" style="width: 90px; margin-left: 6px" /></label>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>估算结果</h3>
        <div class="calc-params">
          <label>工作时间占比 (%)<input v-model.number="duty" type="number" step="0.1" class="ctl mono" /></label>
          <label>电池折损 (%)<input v-model.number="derate" type="number" class="ctl mono" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>平均电流</span><b>{{ fmt(avgMa, 3) }} mA</b></div>
          <div class="readout"><span>可用容量</span><b>{{ fmt(usableMah, 0) }} mAh</b></div>
          <div class="readout"><span>续航</span><b>{{ fmtDuration(hours) }}</b></div>
          <div class="readout"><span>约合天数</span><b>{{ fmt(hours / 24, 1) }} 天</b></div>
        </div>
        <button class="btn sm" @click="copy(`平均 ${fmt(avgMa, 3)} mA，续航 ${fmtDuration(hours)}`)">复制结论</button>
        <p class="crc-note">
          平均电流 = 工作电流 × 占空比 + 休眠电流 × (1 − 占空比)；
          折损用于覆盖自放电、温度与 DC-DC 效率，低温或大电流脉冲场景建议取 30%。
        </p>
      </section>

      <section class="calc-pane">
        <h3>不同占空比</h3>
        <table class="table">
          <thead><tr><th>占空比</th><th>平均电流</th><th>续航</th><th>天数</th></tr></thead>
          <tbody>
            <tr v-for="row in table" :key="row.duty">
              <td class="mono">{{ row.duty }}%</td>
              <td class="mono">{{ fmt(row.avg, 3) }} mA</td>
              <td class="mono">{{ fmtDuration(row.hours) }}</td>
              <td class="mono">{{ fmt(row.days, 1) }}</td>
            </tr>
          </tbody>
        </table>
        <p class="crc-note">休眠电流往往决定长期续航：占空比 1% 时，休眠电流从 10 µA 降到 1 µA 可显著延长寿命。</p>
      </section>
    </div>
  </div>
</template>
