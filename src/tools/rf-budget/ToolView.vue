<script setup lang="ts">
/**
 * 无线链路预算。
 * 自由空间损耗、接收功率、链路余量与最大通信距离，另附 λ/4 天线长度。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const txPower = ref(14)
const freq = ref(868)
const distance = ref(1000)
const gainTx = ref(2)
const gainRx = ref(2)
const sensitivity = ref(-137)

const fsplConstant = computed(() => 32.44 + 20 * Math.log10(freq.value))
const fspl = computed(() => fsplConstant.value + 20 * Math.log10(Math.max(distance.value, 1) / 1000))
const rxPower = computed(() => txPower.value + gainTx.value + gainRx.value - fspl.value)
const margin = computed(() => rxPower.value - sensitivity.value)
const maxDistance = computed(() => {
  const budget = txPower.value + gainTx.value + gainRx.value - sensitivity.value - fsplConstant.value
  return Math.pow(10, budget / 20) * 1000
})
const wavelength = computed(() => (freq.value ? 300 / freq.value : 0))

function fmt(v: number, digits = 2): string {
  return Number.isFinite(v) ? v.toFixed(digits) : '—'
}

function fmtDistance(m: number): string {
  if (!Number.isFinite(m)) return '—'
  if (m >= 1000) return fmt(m / 1000, 2) + ' km'
  return fmt(m, 1) + ' m'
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
  host.setStatus(`余量 ${fmt(margin.value, 1)} dB`)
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
      <label class="chk">频率 (MHz)<input v-model.number="freq" type="number" class="ctl mono" style="width: 90px; margin-left: 6px" /></label>
      <label class="chk">发射功率 (dBm)<input v-model.number="txPower" type="number" class="ctl mono" style="width: 80px; margin-left: 6px" /></label>
      <label class="chk">距离 (m)<input v-model.number="distance" type="number" class="ctl mono" style="width: 90px; margin-left: 6px" /></label>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>链路参数</h3>
        <div class="calc-params">
          <label>发射天线增益 (dBi)<input v-model.number="gainTx" type="number" step="0.5" class="ctl mono" /></label>
          <label>接收天线增益 (dBi)<input v-model.number="gainRx" type="number" step="0.5" class="ctl mono" /></label>
          <label>接收灵敏度 (dBm)<input v-model.number="sensitivity" type="number" class="ctl mono" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>自由空间损耗</span><b>{{ fmt(fspl, 1) }} dB</b></div>
          <div class="readout"><span>接收功率</span><b>{{ fmt(rxPower, 1) }} dBm</b></div>
          <div class="readout">
            <span>链路余量</span>
            <b :style="margin >= 10 ? 'color: var(--accent)' : margin >= 0 ? '' : 'color: var(--danger)'">{{ fmt(margin, 1) }} dB</b>
          </div>
          <div class="readout"><span>理论最大距离</span><b>{{ fmtDistance(maxDistance) }}</b></div>
        </div>
        <p class="crc-note">
          FSPL = 32.44 + 20lg(f<sub>MHz</sub>) + 20lg(d<sub>km</sub>)；余量建议 ≥ 10 dB，
          实际受遮挡、天线方向与多径影响，室内通常再打 10–20 dB 折扣。
        </p>
      </section>

      <section class="calc-pane">
        <h3>天线与常数</h3>
        <table class="table">
          <tbody>
            <tr><td style="color: var(--muted-2)">波长 λ</td><td class="mono">{{ fmt(wavelength, 3) }} m</td></tr>
            <tr><td style="color: var(--muted-2)">λ/4 单极天线</td><td class="mono">{{ fmt(wavelength * 0.25 * 100, 1) }} cm</td></tr>
            <tr><td style="color: var(--muted-2)">λ/2 偶极天线</td><td class="mono">{{ fmt(wavelength * 0.5 * 100, 1) }} cm</td></tr>
            <tr><td style="color: var(--muted-2)">频率常数</td><td class="mono">{{ fmt(fsplConstant, 2) }} dB</td></tr>
            <tr><td style="color: var(--muted-2)">每增加 6 dB</td><td class="mono">距离约翻倍</td></tr>
          </tbody>
        </table>
        <button class="btn sm" @click="copy(`FSPL ${fmt(fspl, 1)} dB，余量 ${fmt(margin, 1)} dB，最大距离 ${fmtDistance(maxDistance)}`)">
          复制结论
        </button>
      </section>
    </div>
  </div>
</template>
