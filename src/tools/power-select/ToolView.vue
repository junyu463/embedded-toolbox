<script setup lang="ts">
/**
 * 电源选型。
 * 同一个输入 / 输出条件下，比较 LDO 与 DCDC 的功耗、温升、效率，判断是否必须换方案。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'

const host = useToolHost()

const vin = ref(12)
const vout = ref(3.3)
const iout = ref(0.5)
const iq = ref(5)
const vdo = ref(0.3)
const theta = ref(60)
const tamb = ref(40)
const eff = ref(88)

function num(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const calc = computed(() => {
  const vi = Math.max(0, num(vin.value))
  const vo = Math.max(0, num(vout.value))
  const io = Math.max(0, num(iout.value))
  const q = Math.max(0, num(iq.value)) / 1000
  const do_ = Math.max(0, num(vdo.value))
  const th = Math.max(1, num(theta.value))
  const ta = num(tamb.value)
  const ef = Math.min(99, Math.max(1, num(eff.value))) / 100

  const pout = vo * io
  const ldoLoss = Math.max(0, vi - vo) * io + vi * q
  const ldoEta = pout + ldoLoss > 0 ? (pout / (pout + ldoLoss)) * 100 : 0
  const rise = ldoLoss * th
  const tj = ta + rise
  const margin = vi - vo - do_

  const dcdcPin = pout / ef
  const dcdcIin = vi > 0 ? dcdcPin / vi : 0
  const dcdcLoss = dcdcPin - pout

  const issues: string[] = []
  if (margin < 0) issues.push(`压差不够：需要 ≥ ${(vo + do_).toFixed(2)} V 输入，现在只有 ${vi.toFixed(2)} V`)
  if (tj > 125) issues.push(`结温 ${tj.toFixed(0)} ℃ 超过 125 ℃，LDO 会热保护或烧毁`)
  if (ldoLoss > 1) issues.push(`LDO 自身耗散 ${ldoLoss.toFixed(2)} W，效率只有 ${ldoEta.toFixed(1)}%`)
  if (io > 1 && vi - vo > 2) issues.push('大电流 + 大压差，应改用 DCDC')

  return {
    pout,
    ldoLoss,
    ldoEta,
    rise,
    tj,
    margin,
    dcdcPin,
    dcdcIin,
    dcdcLoss,
    issues,
    ldoOk: issues.length === 0
  }
})

function preset(name: 'ldo' | 'dcdc' | 'usb') {
  if (name === 'ldo') {
    vin.value = 5
    vout.value = 3.3
    iout.value = 0.3
    iq.value = 5
    vdo.value = 0.3
    theta.value = 60
    tamb.value = 40
    eff.value = 85
  } else if (name === 'dcdc') {
    vin.value = 24
    vout.value = 5
    iout.value = 2
    iq.value = 5
    vdo.value = 0.3
    theta.value = 40
    tamb.value = 40
    eff.value = 90
  } else {
    vin.value = 12
    vout.value = 3.3
    iout.value = 0.5
    iq.value = 5
    vdo.value = 0.3
    theta.value = 60
    tamb.value = 40
    eff.value = 88
  }
  sync()
}

function sync() {
  host.setStatus(
    `LDO ${calc.value.ldoLoss.toFixed(2)} W · 温升 ${calc.value.rise.toFixed(0)} ℃ · DCDC 输入 ${calc.value.dcdcIin.toFixed(3)} A`
  )
}

host.onStart(() => {
  host.setRunning(true)
  sync()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止计算', 'info')
})
host.setRunning(true)
sync()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm" @click="preset('ldo')">5 V → 3.3 V / 0.3 A</button>
      <button class="btn sm" @click="preset('dcdc')">24 V → 5 V / 2 A</button>
      <button class="btn sm" @click="preset('usb')">12 V → 3.3 V / 0.5 A</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">LDO 热耗与 DCDC 输入电流对照</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>输入条件</h3>
        <div class="calc-params">
          <label>输入电压 Vin (V)<input v-model.number="vin" type="number" step="0.1" /></label>
          <label>输出电压 Vout (V)<input v-model.number="vout" type="number" step="0.1" /></label>
          <label>负载电流 Iout (A)<input v-model.number="iout" type="number" step="0.05" /></label>
          <label>静态电流 Iq (mA)<input v-model.number="iq" type="number" step="0.1" /></label>
          <label>LDO 压差 (V)<input v-model.number="vdo" type="number" step="0.05" /></label>
          <label>封装 θJA (℃/W)<input v-model.number="theta" type="number" step="5" /></label>
          <label>环境温度 (℃)<input v-model.number="tamb" type="number" step="5" /></label>
          <label>DCDC 效率 (%)<input v-model.number="eff" type="number" step="1" /></label>
        </div>
        <p class="crc-note" style="white-space: pre-line">
          θJA 参考：SOT-23 约 250，SOT-223 约 60（大焊盘铺铜），SOP-8 带散热焊盘约 50，TO-252 约 40，单位 ℃/W。
          实际值取决于铜箔面积，保守可按 datasheet 的 1 inch² 铜箔值再乘 1.5。
        </p>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>结果</h3>
        <div class="readouts" style="margin-top: 0">
          <div class="readout">
            <span>LDO 效率</span>
            <b :style="{ color: calc.ldoEta < 60 ? 'var(--danger)' : 'var(--accent)' }">{{ calc.ldoEta.toFixed(1) }}%</b>
          </div>
          <div class="readout">
            <span>LDO 热耗</span>
            <b :style="{ color: calc.ldoLoss > 1 ? 'var(--danger)' : 'var(--text)' }">{{ calc.ldoLoss.toFixed(2) }} W</b>
          </div>
          <div class="readout"><span>温升 / 结温</span><b :style="{ color: calc.tj > 125 ? 'var(--danger)' : 'var(--text)' }">{{ calc.rise.toFixed(0) }} ℃ / {{ calc.tj.toFixed(0) }} ℃</b></div>
          <div class="readout">
            <span>压差余量</span>
            <b :style="{ color: calc.margin < 0 ? 'var(--danger)' : 'var(--text)' }">{{ calc.margin.toFixed(2) }} V</b>
          </div>
          <div class="readout"><span>DCDC 输入电流</span><b>{{ calc.dcdcIin.toFixed(3) }} A</b></div>
          <div class="readout"><span>DCDC 损耗</span><b>{{ calc.dcdcLoss.toFixed(2) }} W</b></div>
        </div>

        <table class="table">
          <thead>
            <tr><th>方案</th><th>损耗</th><th>效率</th><th>结论</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>LDO</td>
              <td class="mono">{{ calc.ldoLoss.toFixed(2) }} W</td>
              <td class="mono">{{ calc.ldoEta.toFixed(1) }}%</td>
              <td class="crc-note">{{ calc.ldoOk ? '可用，注意铜箔散热' : '不推荐' }}</td>
            </tr>
            <tr>
              <td>DCDC</td>
              <td class="mono">{{ calc.dcdcLoss.toFixed(2) }} W</td>
              <td class="mono">{{ (num(eff) || 0).toFixed(0) }}%</td>
              <td class="crc-note">压差大 / 电流大时首选，注意电感与布局</td>
            </tr>
          </tbody>
        </table>

        <p v-if="calc.issues.length" class="crc-note" style="color: var(--danger)">
          {{ calc.issues.join('；') }}
        </p>
        <p v-else class="crc-note">
          压差、温升、效率都在合理范围，用 LDO 即可；实际布板时仍要给大焊盘铺铜，并把输出电容贴近器件。
        </p>
      </section>
    </div>
  </div>
</template>
