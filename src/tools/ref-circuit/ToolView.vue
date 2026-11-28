<script setup lang="ts">
/**
 * 参考电路参数速算。
 * 复位、BOOT0、晶振、I2C、CAN、RS485、USB、ADC 滤波的常用取值与计算，附踩坑要点。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'

const host = useToolHost()

const ITEMS = [
  { id: 'reset', name: '复位电路' },
  { id: 'boot0', name: 'BOOT0 启动' },
  { id: 'xtal', name: '晶振负载电容' },
  { id: 'i2c', name: 'I2C 上拉' },
  { id: 'can', name: 'CAN 终端' },
  { id: 'rs485', name: 'RS485 偏置' },
  { id: 'usb', name: 'USB 接口' },
  { id: 'adcrc', name: 'ADC RC 滤波' }
] as const

type ItemId = (typeof ITEMS)[number]['id']

const TIPS: Record<ItemId, string> = {
  reset:
    'STM32 的 NRST 内部已有约 40 kΩ 上拉，外部只需对地 100 nF 就能获得毫秒级复位延时；再并 10 kΩ 上拉只是加快上升沿，不是必需。\n' +
    '复位脚要单独走线，不要和大电流或 SWD 时钟并排长距离平行；附近不要挂 LED 或大电容，否则调试器复位会失败。\n' +
    '如果板上还有手动复位按键，按键串 100 Ω 限流、并在 NRST 与按键之间加二极管给电容快速放电，可以避免连续按压时复位不干净。',
  boot0:
    'BOOT0 只在复位上升沿被采样，之后随便改都不影响运行；下拉电阻 10 kΩ 到地是默认从 Flash 启动，串口下载时用跳线短接到 3.3 V 再复位。\n' +
    '跳线帽容易忘记拔回，量产后建议直接焊死下拉，把 BOOT0 引到一个测试点即可。\n' +
    '部分型号（如 STM32F0/F1 小容量）还要注意 BOOT1 / nBOOT1 选项字节，改错了会进不了主程序。',
  xtal:
    '有源晶振不用算负载电容，四脚直接供电即可；这里算的是无源晶体配两个对地电容。\n' +
    '公式：CL = C1·C2/(C1+C2) + Cstray，两个电容相等时 C1 = C2 = 2(CL − Cstray)。Cstray 是 PCB 走线与引脚寄生电容，通常取 2–5 pF。\n' +
    '算出来的值要落到 E12 标准值上，宁可小一档：容值偏大会让起振变慢、频率偏低，偏小则频偏为正。\n' +
    '晶振尽量贴着 MCU 放，走线等长、包地、不要跨分割；32.768 kHz 晶振对负载电容更敏感，起振不良时先减电容。',
  i2c:
    '上拉电阻的取值是一条区间：太大上升沿变慢，太小拉低时灌电流超标。\n' +
    '上限由总线电容和允许上升时间决定：Rp(max) = tr / (0.8473 · Cb)。下限由 VOL 与灌电流决定：Rp(min) = (VDD − VOL) / IOL。\n' +
    '100 kHz 标准模式 tr ≤ 1000 ns，400 kHz 快速模式 tr ≤ 300 ns，1 MHz 快速+ 只有 120 ns。\n' +
    '多主多从、长排线时总线电容会到 200–400 pF，此时必须减小上拉或改用 I2C 缓冲器；用 10 kΩ 硬扛是最常见的通信失败原因。',
  can:
    'CAN 总线两端各接一个 120 Ω 终端电阻，中间节点不接，等效负载 60 Ω；只在两端接才能吸收反射。\n' +
    '短距离、低速率（125 kbps 以下）单节点调试时，一个 120 Ω 也能通，但正式产品必须两端都有。\n' +
    '分裂终端用两个 60 Ω 串联、中点经 4.7 nF 对地，能给共模干扰提供泄放路径，抗干扰更好，成本只多一点。\n' +
    'CAN_H / CAN_L 要成对走线、阻抗 120 Ω 差分，不要和电源或 PWM 并排；TVS 选电容小的（如 PESD1CAN）。',
  rs485:
    '总线空闲时 A、B 之间的差分电压不确定，收发器可能输出随机电平，所以需要偏置电阻把 A 拉高、B 拉低。\n' +
    '偏置只在总线一端加，两端都加会让等效偏置电阻减半、驱动电流翻倍。\n' +
    '偏置电流要大于收发器输入阈值所需的电流，一般保证空闲差分电压 ≥ 200 mV；常用 560 Ω–1 kΩ 上拉 / 下拉配 120 Ω 终端。\n' +
    '偏置太强会加重驱动负担、缩短节点数；节点多、线长时改用带 fail-safe 的收发器（如 MAX3485E 类）更省事。',
  usb:
    '全速设备（12 Mbps）在 D+ 上接 1.5 kΩ 上拉到 3.3 V，低速设备在 D− 上接；上拉必须接 3.3 V，不能接 5 V。\n' +
    'D+ / D− 串 22 Ω 电阻是为了阻抗匹配与抑制振铃，放在靠近 MCU 一侧；很多内置 USB 的 MCU 可省，但长线或外置座子建议保留。\n' +
    '差分阻抗按 90 Ω 设计，走线等长、平行、不跨分割，长度差控制在 5 mm 内；ESD 器件选低电容型（< 1 pF）。\n' +
    'Type-C 受电必须两个 CC 各接 5.1 kΩ 下拉，只接一个会出现「一面能充一面不能充」。',
  adcrc:
    'ADC 采样前的 RC 有两个作用：限制源阻抗、滤掉高频噪声；但它同时会拖慢建立时间。\n' +
    '截止频率 fc = 1/(2πRC)，一般取采样率的 1/10 以下；建立到 0.5 LSB 约需 (n+1)·ln2 个 τ，12 位约 9τ。\n' +
    'STM32 要求采样期间源阻抗足够低（手册给的是随采样周期变化的最大 Rain 曲线），R 取 1–10 kΩ、C 取 1–100 nF 是稳妥区间。\n' +
    '注意 ADC 引脚本身的采样电容只有几 pF，C 太大会让相邻通道串扰（电荷共享），多通道扫描时建议每通道单独 RC 并加模拟开关。'
}

const active = ref<ItemId>('reset')

const resetR = ref(10)
const resetC = ref(100)
const resetTau = computed(() => Math.max(0, resetR.value) * Math.max(0, resetC.value) / 1000) // ms
const resetDelay = computed(() => resetTau.value * 1.2)

const clTarget = ref(8)
const cstray = ref(3)
const xtalC = computed(() => Math.max(0, 2 * (clTarget.value - cstray.value)))
const xtalReal = computed(() => xtalC.value / 2 + cstray.value)

const i2cVdd = ref(3.3)
const i2cCb = ref(100)
const i2cTr = ref(300)
const i2cIol = ref(3)
const i2cVol = ref(0.4)
const i2cMax = computed(() => (i2cCb.value > 0 ? i2cTr.value / (0.8473 * i2cCb.value) : 0))
const i2cMin = computed(() => (i2cIol.value > 0 ? (i2cVdd.value - i2cVol.value) / i2cIol.value : 0))

const canR = ref(120)
const canN = ref(2)
const canZ = computed(() => (canN.value > 0 ? canR.value / canN.value : 0))

const rsVdd = ref(3.3)
const rsRt = ref(120)
const rsVab = ref(0.2)
const rsCurrent = computed(() => (rsRt.value > 0 ? (rsVab.value / rsRt.value) * 1000 : 0)) // mA
const rsBias = computed(() => {
  if (rsCurrent.value <= 0) return 0
  const total = (rsVdd.value / rsCurrent.value) * 1000
  return Math.max(0, (total - rsRt.value) / 2)
})

const adcR = ref(1)
const adcC = ref(10)
const adcTau = computed(() => adcR.value * adcC.value) // µs
const adcFc = computed(() => (adcTau.value > 0 ? 1 / (2 * Math.PI * adcTau.value * 1e-6) : 0))
const adcSettle = computed(() => adcTau.value * 9)

function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(digits).replace(/\.?0+$/, '')
}

function fmtHz(hz: number): string {
  if (!Number.isFinite(hz) || hz <= 0) return '—'
  if (hz >= 1e6) return `${fmt(hz / 1e6)} MHz`
  if (hz >= 1e3) return `${fmt(hz / 1e3)} kHz`
  return `${fmt(hz, 1)} Hz`
}

function sync() {
  const map: Record<ItemId, string> = {
    reset: `复位延时约 ${fmt(resetDelay.value, 3)} ms`,
    boot0: 'BOOT0 10 kΩ 下拉',
    xtal: `对地电容 ${fmt(xtalC.value, 1)} pF × 2`,
    i2c: `上拉 ${fmt(i2cMin.value)} – ${fmt(i2cMax.value)} kΩ`,
    can: `等效终端 ${fmt(canZ.value)} Ω`,
    rs485: `偏置电阻 ${fmt(rsBias.value, 0)} Ω`,
    usb: 'D+ 1.5 kΩ 上拉 / 22 Ω 串阻',
    adcrc: `fc ${fmtHz(adcFc.value)} · τ ${fmt(adcTau.value, 1)} µs`
  }
  host.setStatus(map[active.value])
}

host.onStart(() => {
  host.setRunning(true)
  sync()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止参考电路计算', 'info')
})
host.setRunning(true)
sync()
</script>

<template>
  <div class="calc">
    <div class="calc-cols">
      <section class="calc-pane">
        <h3>电路</h3>
        <div style="display: flex; flex-direction: column; gap: 2px; overflow: auto; min-height: 0">
          <button
            v-for="item in ITEMS"
            :key="item.id"
            class="nav-item"
            style="flex: none"
            :aria-current="item.id === active"
            @click="active = item.id; sync()"
          >
            {{ item.name }}
          </button>
        </div>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>{{ ITEMS.find((i) => i.id === active)?.name }}</h3>

        <template v-if="active === 'reset'">
          <div class="calc-params">
            <label>上拉 / 串阻 R (kΩ)<input v-model.number="resetR" type="number" step="1" /></label>
            <label>对地电容 C (nF)<input v-model.number="resetC" type="number" step="10" /></label>
          </div>
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>时间常数 τ</span><b>{{ fmt(resetTau, 3) }} ms</b></div>
            <div class="readout"><span>复位低电平时间</span><b>{{ fmt(resetDelay, 3) }} ms</b></div>
          </div>
        </template>

        <template v-else-if="active === 'xtal'">
          <div class="calc-params">
            <label>晶振负载电容 CL (pF)<input v-model.number="clTarget" type="number" step="0.5" /></label>
            <label>寄生电容 Cstray (pF)<input v-model.number="cstray" type="number" step="0.5" /></label>
          </div>
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>两端电容 C1 = C2</span><b>{{ fmt(xtalC, 1) }} pF</b></div>
            <div class="readout"><span>配该电容的实际 CL</span><b>{{ fmt(xtalReal, 1) }} pF</b></div>
          </div>
        </template>

        <template v-else-if="active === 'i2c'">
          <div class="calc-params">
            <label>VDD (V)<input v-model.number="i2cVdd" type="number" step="0.1" /></label>
            <label>总线电容 Cb (pF)<input v-model.number="i2cCb" type="number" step="10" /></label>
            <label>允许上升时间 tr (ns)<input v-model.number="i2cTr" type="number" step="50" /></label>
            <label>灌电流 IOL (mA)<input v-model.number="i2cIol" type="number" step="0.5" /></label>
            <label>低电平 VOL (V)<input v-model.number="i2cVol" type="number" step="0.05" /></label>
          </div>
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>Rp 上限</span><b>{{ fmt(i2cMax) }} kΩ</b></div>
            <div class="readout"><span>Rp 下限</span><b>{{ fmt(i2cMin) }} kΩ</b></div>
          </div>
          <p class="crc-note">推荐在这个区间内取标准值，通常 2.2 kΩ / 4.7 kΩ 能覆盖多数场景。</p>
        </template>

        <template v-else-if="active === 'can'">
          <div class="calc-params">
            <label>单个终端电阻 (Ω)<input v-model.number="canR" type="number" step="10" /></label>
            <label>终端数量<input v-model.number="canN" type="number" step="1" /></label>
          </div>
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>总线等效负载</span><b>{{ fmt(canZ) }} Ω</b></div>
            <div class="readout"><span>分裂终端单只</span><b>{{ fmt(canR / 2) }} Ω × 2</b></div>
          </div>
        </template>

        <template v-else-if="active === 'rs485'">
          <div class="calc-params">
            <label>VDD (V)<input v-model.number="rsVdd" type="number" step="0.1" /></label>
            <label>终端电阻 Rt (Ω)<input v-model.number="rsRt" type="number" step="10" /></label>
            <label>空闲差分电压 (V)<input v-model.number="rsVab" type="number" step="0.05" /></label>
          </div>
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>偏置电流</span><b>{{ fmt(rsCurrent, 2) }} mA</b></div>
            <div class="readout"><span>A 上拉 / B 下拉</span><b>{{ fmt(rsBias, 0) }} Ω</b></div>
          </div>
        </template>

        <template v-else-if="active === 'adcrc'">
          <div class="calc-params">
            <label>串联电阻 R (kΩ)<input v-model.number="adcR" type="number" step="0.5" /></label>
            <label>对地电容 C (nF)<input v-model.number="adcC" type="number" step="1" /></label>
          </div>
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>时间常数 τ</span><b>{{ fmt(adcTau, 2) }} µs</b></div>
            <div class="readout"><span>截止频率</span><b>{{ fmtHz(adcFc) }}</b></div>
            <div class="readout"><span>12 位建立时间</span><b>{{ fmt(adcSettle, 1) }} µs</b></div>
          </div>
        </template>

        <template v-else-if="active === 'usb'">
          <table class="table">
            <thead>
              <tr><th>位置</th><th>取值</th><th>说明</th></tr>
            </thead>
            <tbody>
              <tr><td>D+ 上拉（全速）</td><td class="mono">1.5 kΩ → 3.3 V</td><td class="crc-note">告诉主机有设备接入</td></tr>
              <tr><td>D− 上拉（低速）</td><td class="mono">1.5 kΩ → 3.3 V</td><td class="crc-note">低速设备，很少用</td></tr>
              <tr><td>D+ / D− 串阻</td><td class="mono">22 Ω</td><td class="crc-note">靠近 MCU，抑制振铃</td></tr>
              <tr><td>Type-C CC 下拉</td><td class="mono">5.1 kΩ × 2</td><td class="crc-note">受电设备必需，两个 CC 都要</td></tr>
              <tr><td>差分阻抗</td><td class="mono">90 Ω</td><td class="crc-note">等长走线，长度差 ≤ 5 mm</td></tr>
            </tbody>
          </table>
        </template>

        <template v-else>
          <table class="table">
            <thead>
              <tr><th>BOOT0</th><th>BOOT1 / nBOOT1</th><th>启动区域</th></tr>
            </thead>
            <tbody>
              <tr><td class="mono">0</td><td class="mono">x</td><td>主 Flash（正常运行）</td></tr>
              <tr><td class="mono">1</td><td class="mono">0</td><td>系统存储器（串口 / USB ISP）</td></tr>
              <tr><td class="mono">1</td><td class="mono">1</td><td>内置 SRAM（调试用）</td></tr>
            </tbody>
          </table>
          <p class="crc-note">跳线拉高后必须复位一次才生效，采样发生在复位上升沿。</p>
        </template>

        <p class="crc-note" style="white-space: pre-line">{{ TIPS[active] }}</p>
      </section>
    </div>
  </div>
</template>
