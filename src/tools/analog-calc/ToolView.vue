<script setup lang="ts">
/**
 * 模拟电路速算。
 * 电阻分压、运放增益、RC 滤波三组常用公式，用于选型与快速验算。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const mode = ref<'divider' | 'opamp' | 'rc'>('divider')

const vin = ref(5)
const r1 = ref(10)
const r2 = ref(10)

const opMode = ref<'invert' | 'noninvert'>('invert')
const rf = ref(10)
const rin = ref(1)

const rcR = ref(10)
const rcC = ref(100)

const divider = computed(() => {
  const vout = r1.value + r2.value ? (vin.value * r2.value) / (r1.value + r2.value) : 0
  const current = r1.value + r2.value ? vin.value / ((r1.value + r2.value) * 1000) : 0
  return { vout, current: current * 1000, ratio: vin.value ? vout / vin.value : 0 }
})

const gain = computed(() => (rin.value ? (opMode.value === 'invert' ? -rf.value / rin.value : 1 + rf.value / rin.value) : 0))
const opVout = computed(() => vin.value * gain.value)

const rc = computed(() => {
  const ohms = rcR.value * 1000
  const farads = rcC.value * 1e-9
  if (!ohms || !farads) return { fc: 0, tau: 0, rise: 0 }
  const tau = ohms * farads
  return { fc: 1 / (2 * Math.PI * tau), tau, rise: 2.2 * tau }
})

function fmt(v: number, digits = 3): string {
  return Number.isFinite(v) ? v.toFixed(digits).replace(/\.?0+$/, '') : '—'
}

function fmtFreq(v: number): string {
  if (!v) return '—'
  if (v >= 1e6) return fmt(v / 1e6) + ' MHz'
  if (v >= 1e3) return fmt(v / 1e3) + ' kHz'
  return fmt(v) + ' Hz'
}

function fmtTime(v: number): string {
  if (!v) return '—'
  if (v >= 1) return fmt(v) + ' s'
  if (v >= 1e-3) return fmt(v * 1e3) + ' ms'
  if (v >= 1e-6) return fmt(v * 1e6) + ' µs'
  return fmt(v * 1e9) + ' ns'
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
  host.setStatus(
    mode.value === 'divider' ? `Vout ${fmt(divider.value.vout)} V`
      : mode.value === 'opamp' ? `增益 ${fmt(gain.value)}`
        : `fc ${fmtFreq(rc.value.fc)}`
  )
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
      <div class="seg" role="group" aria-label="电路类型">
        <button :aria-pressed="mode === 'divider'" @click="mode = 'divider'">电阻分压</button>
        <button :aria-pressed="mode === 'opamp'" @click="mode = 'opamp'">运放增益</button>
        <button :aria-pressed="mode === 'rc'" @click="mode = 'rc'">RC 滤波</button>
      </div>
    </div>

    <div class="calc-cols">
      <section v-if="mode === 'divider'" class="calc-pane">
        <h3>分压参数</h3>
        <div class="calc-params">
          <label>输入电压 (V)<input v-model.number="vin" type="number" step="0.1" class="ctl mono" /></label>
          <label>R1 上臂 (kΩ)<input v-model.number="r1" type="number" step="0.1" class="ctl mono" /></label>
          <label>R2 下臂 (kΩ)<input v-model.number="r2" type="number" step="0.1" class="ctl mono" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>输出</span><b>{{ fmt(divider.vout) }} V</b></div>
          <div class="readout"><span>分压比</span><b>{{ fmt(divider.ratio * 100) }}%</b></div>
          <div class="readout"><span>分压电流</span><b>{{ fmt(divider.current, 4) }} mA</b></div>
          <div class="readout"><span>R1 功耗</span><b>{{ fmt(divider.current * divider.current * r1, 4) }} mW</b></div>
        </div>
        <button class="btn sm" @click="copy(`${fmt(divider.vout)} V`)">复制输出电压</button>
        <p class="crc-note">Vout = Vin × R2 / (R1 + R2)；ADC 采样时注意源阻抗与采样电容的影响。</p>
      </section>

      <section v-else-if="mode === 'opamp'" class="calc-pane">
        <h3>运放参数</h3>
        <div class="calc-bar" style="padding: 0">
          <div class="seg">
            <button :aria-pressed="opMode === 'invert'" @click="opMode = 'invert'">反相</button>
            <button :aria-pressed="opMode === 'noninvert'" @click="opMode = 'noninvert'">同相</button>
          </div>
        </div>
        <div class="calc-params">
          <label>输入电压 (V)<input v-model.number="vin" type="number" step="0.1" class="ctl mono" /></label>
          <label>反馈电阻 Rf (kΩ)<input v-model.number="rf" type="number" step="0.1" class="ctl mono" /></label>
          <label>输入电阻 Rin (kΩ)<input v-model.number="rin" type="number" step="0.1" class="ctl mono" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>增益</span><b>{{ fmt(gain) }} ×</b></div>
          <div class="readout"><span>输出</span><b>{{ fmt(opVout) }} V</b></div>
          <div class="readout"><span>公式</span><b>{{ opMode === 'invert' ? '-Rf / Rin' : '1 + Rf / Rin' }}</b></div>
        </div>
        <p class="crc-note">输出超出供电轨时运放会饱和，选型时确认供电与轨到轨能力。</p>
      </section>

      <section v-else class="calc-pane">
        <h3>RC 低通</h3>
        <div class="calc-params">
          <label>电阻 (kΩ)<input v-model.number="rcR" type="number" step="0.1" class="ctl mono" /></label>
          <label>电容 (nF)<input v-model.number="rcC" type="number" step="0.1" class="ctl mono" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>截止频率</span><b>{{ fmtFreq(rc.fc) }}</b></div>
          <div class="readout"><span>时间常数 τ</span><b>{{ fmtTime(rc.tau) }}</b></div>
          <div class="readout"><span>上升时间 (10–90%)</span><b>{{ fmtTime(rc.rise) }}</b></div>
        </div>
        <p class="crc-note">fc = 1 / (2πRC)；上升时间 ≈ 2.2τ。ADC 前端 RC 需保证采样窗口内建立到 1/2 LSB。</p>
      </section>

      <section class="calc-pane">
        <h3>公式速查</h3>
        <table class="table">
          <tbody>
            <tr><td style="color: var(--muted-2)">分压</td><td class="mono">Vout = Vin·R2/(R1+R2)</td></tr>
            <tr><td style="color: var(--muted-2)">反相放大</td><td class="mono">Vout = -Vin·Rf/Rin</td></tr>
            <tr><td style="color: var(--muted-2)">同相放大</td><td class="mono">Vout = Vin·(1+Rf/Rin)</td></tr>
            <tr><td style="color: var(--muted-2)">RC 截止</td><td class="mono">fc = 1/(2πRC)</td></tr>
            <tr><td style="color: var(--muted-2)">RC 上升</td><td class="mono">tr ≈ 2.2RC</td></tr>
          </tbody>
        </table>
        <p class="crc-note">分压后接 ADC 时，建议 R1+R2 不超过 10 kΩ，或加电压跟随器。</p>
      </section>
    </div>
  </div>
</template>
