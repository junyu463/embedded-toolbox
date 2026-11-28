<script setup lang="ts">
/**
 * ADC / DAC 换算。
 * 码值与电压互算，含 LSB、满量程、分压还原与分流电阻电流换算。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const bits = ref(12)
const vref = ref(3.3)
const code = ref(2048)
const voltage = ref(1.65)
const r1 = ref(10)
const r2 = ref(10)
const shunt = ref(0.1)
const gain = ref(50)

const maxCode = computed(() => Math.pow(2, bits.value) - 1)
const lsb = computed(() => vref.value / Math.pow(2, bits.value))
const vFromCode = computed(() => (code.value * vref.value) / Math.pow(2, bits.value))
const codeFromV = computed(() => Math.round((voltage.value * Math.pow(2, bits.value)) / vref.value))
const fullScale = computed(() => (maxCode.value * vref.value) / Math.pow(2, bits.value))
const inputVoltage = computed(() => (r2.value ? (vFromCode.value * (r1.value + r2.value)) / r2.value : 0))
const currentMa = computed(() => (shunt.value && gain.value ? (vFromCode.value / gain.value / shunt.value) * 1000 : 0))

function fmt(v: number, digits = 4): string {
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
  host.setStatus(`${vFromCode.value.toFixed(3)} V · LSB ${lsb.value.toFixed(6)} V`)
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
      <label class="chk">分辨率 (bit)<input v-model.number="bits" type="number" class="ctl mono" style="width: 72px; margin-left: 6px" /></label>
      <label class="chk">参考电压 (V)<input v-model.number="vref" type="number" step="0.001" class="ctl mono" style="width: 88px; margin-left: 6px" /></label>
      <label class="chk">分压 R1 (kΩ)<input v-model.number="r1" type="number" class="ctl mono" style="width: 82px; margin-left: 6px" /></label>
      <label class="chk">R2 (kΩ)<input v-model.number="r2" type="number" class="ctl mono" style="width: 82px; margin-left: 6px" /></label>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>码值 ↔ 电压</h3>
        <div class="calc-params">
          <label>ADC 码值<input v-model.number="code" type="number" class="ctl mono" /></label>
          <label>目标电压 (V)<input v-model.number="voltage" type="number" step="0.001" class="ctl mono" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>码值 → 电压</span><b>{{ fmt(vFromCode) }} V</b></div>
          <div class="readout"><span>电压 → 码值</span><b>{{ codeFromV }}</b></div>
          <div class="readout"><span>1 LSB</span><b>{{ fmt(lsb, 6) }} V</b></div>
          <div class="readout"><span>满量程</span><b>{{ fmt(fullScale) }} V（最大码 {{ maxCode }}）</b></div>
          <div class="readout"><span>分压前电压</span><b>{{ fmt(inputVoltage) }} V</b></div>
          <div class="readout"><span>分流电流</span><b>{{ fmt(currentMa, 2) }} mA</b></div>
        </div>
        <p class="crc-note">
          分压前电压 = ADC 电压 × (R1 + R2) / R2；分流电流 = ADC 电压 / 增益 / 分流电阻。
        </p>
      </section>

      <section class="calc-pane">
        <h3>电流检测参数</h3>
        <div class="calc-params">
          <label>分流电阻 (Ω)<input v-model.number="shunt" type="number" step="0.001" class="ctl mono" /></label>
          <label>放大倍数<input v-model.number="gain" type="number" class="ctl mono" /></label>
        </div>
        <table class="table">
          <tbody>
            <tr><td style="color: var(--muted-2)">采样电压</td><td class="mono">{{ fmt(vFromCode) }} V</td></tr>
            <tr><td style="color: var(--muted-2)">放大前电压</td><td class="mono">{{ fmt(gain ? vFromCode / gain : 0, 6) }} V</td></tr>
            <tr><td style="color: var(--muted-2)">电流</td><td class="mono">{{ fmt(currentMa, 2) }} mA</td></tr>
            <tr><td style="color: var(--muted-2)">每 LSB 对应电流</td><td class="mono">{{ fmt(shunt && gain ? (lsb / gain / shunt) * 1000 : 0, 4) }} mA</td></tr>
          </tbody>
        </table>
        <button class="btn sm" @click="copy(`${fmt(vFromCode)} V`)">复制电压值</button>
        <p class="crc-note">按 V = code × Vref / 2^n 计算，未含增益误差与失调；实际标定建议用两点法。</p>
      </section>
    </div>
  </div>
</template>
