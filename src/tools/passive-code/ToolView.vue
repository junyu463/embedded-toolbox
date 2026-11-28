<script setup lang="ts">
/**
 * 无源元件代码速查。
 * 电阻色环、贴片丝印（含 R 记法）与电容三位代码，输入即出阻值 / 容值。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const mode = ref<'bands' | 'smd' | 'cap'>('bands')

const DIGIT_COLORS = [
  { name: '黑', digit: 0 },
  { name: '棕', digit: 1 },
  { name: '红', digit: 2 },
  { name: '橙', digit: 3 },
  { name: '黄', digit: 4 },
  { name: '绿', digit: 5 },
  { name: '蓝', digit: 6 },
  { name: '紫', digit: 7 },
  { name: '灰', digit: 8 },
  { name: '白', digit: 9 }
]

const MULTIPLIERS = [
  { name: '黑 ×1', value: 1 },
  { name: '棕 ×10', value: 10 },
  { name: '红 ×100', value: 100 },
  { name: '橙 ×1k', value: 1e3 },
  { name: '黄 ×10k', value: 1e4 },
  { name: '绿 ×100k', value: 1e5 },
  { name: '蓝 ×1M', value: 1e6 },
  { name: '紫 ×10M', value: 1e7 },
  { name: '金 ×0.1', value: 0.1 },
  { name: '银 ×0.01', value: 0.01 }
]

const TOLERANCES = [
  { name: '棕 ±1%', value: 1 },
  { name: '红 ±2%', value: 2 },
  { name: '绿 ±0.5%', value: 0.5 },
  { name: '蓝 ±0.25%', value: 0.25 },
  { name: '紫 ±0.1%', value: 0.1 },
  { name: '金 ±5%', value: 5 },
  { name: '银 ±10%', value: 10 }
]

const d1 = ref(1)
const d2 = ref(0)
const mult = ref(2)
const tol = ref(5)
const smd = ref('103')
const cap = ref('104')

function fmtOhm(v: number): string {
  if (!Number.isFinite(v) || v <= 0) return '—'
  if (v >= 1e6) return (v / 1e6).toFixed(3).replace(/\.?0+$/, '') + ' MΩ'
  if (v >= 1e3) return (v / 1e3).toFixed(3).replace(/\.?0+$/, '') + ' kΩ'
  return v.toFixed(3).replace(/\.?0+$/, '') + ' Ω'
}

function fmtFarad(pf: number): string {
  if (!Number.isFinite(pf) || pf <= 0) return '—'
  if (pf >= 1e6) return (pf / 1e6).toFixed(4).replace(/\.?0+$/, '') + ' µF'
  if (pf >= 1e3) return (pf / 1e3).toFixed(4).replace(/\.?0+$/, '') + ' nF'
  return pf.toFixed(2).replace(/\.?0+$/, '') + ' pF'
}

const bandValue = computed(() => (d1.value * 10 + d2.value) * MULTIPLIERS[mult.value].value)

const smdValue = computed(() => {
  const text = smd.value.trim().toUpperCase()
  if (!text) return null
  if (text.includes('R')) return Number(text.replace('R', '.'))
  if (!/^\d+$/.test(text)) return null
  if (text.length === 3) return Number(text.slice(0, 2)) * Math.pow(10, Number(text[2]))
  if (text.length === 4) return Number(text.slice(0, 3)) * Math.pow(10, Number(text[3]))
  return null
})

const capValue = computed(() => {
  const text = cap.value.trim().toLowerCase()
  if (!text) return null
  const unit = text.match(/^([\d.]+)([npu])$/)
  if (unit) {
    const n = Number(unit[1])
    return unit[2] === 'u' ? n * 1e6 : unit[2] === 'n' ? n * 1e3 : n
  }
  if (!/^\d+$/.test(text)) return null
  if (text.length === 3) return Number(text.slice(0, 2)) * Math.pow(10, Number(text[2]))
  return null
})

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
    mode.value === 'bands' ? `${fmtOhm(bandValue.value)} ±${TOLERANCES[tol.value].value}%`
      : mode.value === 'smd' ? fmtOhm(smdValue.value ?? 0)
        : fmtFarad(capValue.value ?? 0)
  )
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时查表', 'info')
})
host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="元件类型">
        <button :aria-pressed="mode === 'bands'" @click="mode = 'bands'">色环电阻</button>
        <button :aria-pressed="mode === 'smd'" @click="mode = 'smd'">贴片电阻</button>
        <button :aria-pressed="mode === 'cap'" @click="mode = 'cap'">电容代码</button>
      </div>
    </div>

    <div class="calc-cols">
      <section v-if="mode === 'bands'" class="calc-pane">
        <h3>四环电阻</h3>
        <div class="calc-params">
          <label>
            第 1 环（十位）
            <select v-model.number="d1" class="ctl">
              <option v-for="c in DIGIT_COLORS" :key="c.name" :value="c.digit">{{ c.name }}</option>
            </select>
          </label>
          <label>
            第 2 环（个位）
            <select v-model.number="d2" class="ctl">
              <option v-for="c in DIGIT_COLORS" :key="c.name" :value="c.digit">{{ c.name }}</option>
            </select>
          </label>
          <label>
            第 3 环（倍率）
            <select v-model.number="mult" class="ctl">
              <option v-for="(m, i) in MULTIPLIERS" :key="m.name" :value="i">{{ m.name }}</option>
            </select>
          </label>
          <label>
            第 4 环（误差）
            <select v-model.number="tol" class="ctl">
              <option v-for="(t, i) in TOLERANCES" :key="t.name" :value="i">{{ t.name }}</option>
            </select>
          </label>
        </div>
        <div class="readouts">
          <div class="readout"><span>阻值</span><b>{{ fmtOhm(bandValue) }}</b></div>
          <div class="readout"><span>误差</span><b>±{{ TOLERANCES[tol].value }}%</b></div>
          <div class="readout"><span>范围</span><b>{{ fmtOhm(bandValue * (1 - TOLERANCES[tol].value / 100)) }} ~ {{ fmtOhm(bandValue * (1 + TOLERANCES[tol].value / 100)) }}</b></div>
        </div>
        <button class="btn sm" @click="copy(fmtOhm(bandValue))">复制阻值</button>
      </section>

      <section v-else-if="mode === 'smd'" class="calc-pane">
        <h3>贴片电阻丝印</h3>
        <div class="calc-params">
          <label>丝印<input v-model="smd" class="ctl mono" placeholder="103 / 4R7 / 1002" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>阻值</span><b>{{ smdValue === null ? '无法识别' : fmtOhm(smdValue) }}</b></div>
        </div>
        <p class="crc-note">
          三位：前两位为有效数字，第三位为 10 的幂（103 → 10 kΩ）；四位同理（1002 → 10 kΩ）。
          带 R 表示小数点（4R7 → 4.7 Ω，R22 → 0.22 Ω）。
        </p>
      </section>

      <section v-else class="calc-pane">
        <h3>电容代码</h3>
        <div class="calc-params">
          <label>代码<input v-model="cap" class="ctl mono" placeholder="104 / 223 / 4n7" /></label>
        </div>
        <div class="readouts">
          <div class="readout"><span>容值</span><b>{{ capValue === null ? '无法识别' : fmtFarad(capValue) }}</b></div>
          <div class="readout"><span>pF</span><b>{{ capValue === null ? '—' : capValue.toFixed(0) }}</b></div>
        </div>
        <p class="crc-note">
          代码单位为 pF：104 → 100 nF（0.1 µF），223 → 22 nF，102 → 1 nF。
          也支持直接写 4n7 / 100p / 1u 这类标注。
        </p>
      </section>

      <section class="calc-pane">
        <h3>常用对照</h3>
        <table class="table">
          <thead><tr><th>标注</th><th>阻值 / 容值</th></tr></thead>
          <tbody>
            <tr><td class="mono">100 / 101 / 102</td><td class="mono">10 Ω / 100 Ω / 1 kΩ</td></tr>
            <tr><td class="mono">103 / 104 / 105</td><td class="mono">10 kΩ / 100 kΩ / 1 MΩ</td></tr>
            <tr><td class="mono">4R7 / 0R22</td><td class="mono">4.7 Ω / 0.22 Ω</td></tr>
            <tr><td class="mono">104 / 223 / 474</td><td class="mono">100 nF / 22 nF / 470 nF</td></tr>
            <tr><td class="mono">102 / 221</td><td class="mono">1 nF / 220 pF</td></tr>
          </tbody>
        </table>
        <p class="crc-note">贴片电阻丝印 01C 这类 EIA-96 记法暂未收录，遇到时按手册查表。</p>
      </section>
    </div>
  </div>
</template>
