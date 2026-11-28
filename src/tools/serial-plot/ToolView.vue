<script setup lang="ts">
/**
 * 串口波形绘制。
 * 把每行文本里的数字当作采样值（支持逗号 / 空格 / 制表符分隔的多通道），实时绘制曲线。
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import type { SerialPortInfo } from '@/core/capabilities/serial'

const host = useToolHost()
const ui = useUiStore()
const serial = host.serial

const MAX_POINTS = 600
const ports = ref<SerialPortInfo[]>([])
const port = ref('COM3')
const baud = ref(115200)
const connected = ref(false)
const paused = ref(false)
const series = ref<number[][]>([[], [], [], []])
const channelCount = ref(1)
const sampleCount = ref(0)

let buffer = ''
let offData: (() => void) | null = null
let offClose: (() => void) | null = null

async function refresh() {
  if (!serial) return
  try {
    ports.value = await serial.list()
    if (ports.value.length && !ports.value.some((p) => p.portName === port.value)) port.value = ports.value[0].portName
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

function feed(text: string) {
  buffer += text
  const rows = buffer.split(/\r?\n/)
  buffer = rows.pop() ?? ''
  if (buffer.length > 4096) buffer = ''

  for (const row of rows) {
    const nums = row.match(/-?\d+(?:\.\d+)?/g)
    if (!nums) continue
    const next = series.value.map((s) => s.slice())
    nums.forEach((n, i) => {
      if (i >= next.length) return
      next[i].push(Number(n))
      if (next[i].length > MAX_POINTS) next[i].shift()
    })
    series.value = next
    channelCount.value = Math.max(channelCount.value, nums.length)
    sampleCount.value += 1
  }
}

async function connect() {
  if (!serial) throw new Error('缺少串口能力')
  await serial.open({ port: port.value, baud: baud.value })
  connected.value = true
  offData = serial.onData((bytes) => {
    if (!paused.value) feed(new TextDecoder().decode(bytes))
  })
  offClose = serial.onClose(() => {
    connected.value = false
    host.setRunning(false)
    ui.toast('串口已断开')
  })
  host.setStatus(`${port.value} · ${baud.value}`)
  host.log(`已连接 ${port.value}`)
}

async function disconnect() {
  offData?.()
  offClose?.()
  offData = null
  offClose = null
  connected.value = false
  if (serial) await serial.close()
  host.setStatus('已断开')
}

const bounds = computed(() => {
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < channelCount.value; i++) {
    for (const v of series.value[i]) {
      if (v < min) min = v
      if (v > max) max = v
    }
  }
  if (!Number.isFinite(min)) return { min: 0, max: 1 }
  if (min === max) return { min: min - 1, max: max + 1 }
  const pad = (max - min) * 0.08
  return { min: min - pad, max: max + pad }
})

const paths = computed(() => {
  const { min, max } = bounds.value
  const span = max - min || 1
  return series.value.slice(0, channelCount.value).map((values) => {
    if (values.length < 2) return ''
    return values
      .map((v, i) => {
        const x = (i / (MAX_POINTS - 1)) * 600
        const y = 200 - ((v - min) / span) * 200
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(' ')
  })
})

function clear() {
  series.value = [[], [], [], []]
  sampleCount.value = 0
  channelCount.value = 1
}

function fmt(v: number): string {
  return Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(3).replace(/\.?0+$/, '')
}

onBeforeUnmount(() => {
  void disconnect()
})

host.onStart(async () => {
  await connect()
})
host.onStop(async () => {
  await disconnect()
})

void refresh()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <select v-model="port" class="ctl" aria-label="串口">
        <option v-for="p in ports" :key="p.portName" :value="p.portName">{{ p.portName }}</option>
        <option v-if="!ports.length" :value="port">{{ port }}</option>
      </select>
      <select v-model.number="baud" class="ctl" aria-label="波特率">
        <option v-for="b in [9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600]" :key="b" :value="b">{{ b }}</option>
      </select>
      <button class="btn sm" @click="refresh">刷新</button>
      <button class="btn sm" :disabled="!connected" @click="paused = !paused">{{ paused ? '继续' : '暂停' }}</button>
      <button class="btn sm" @click="clear">清空</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ sampleCount }} 个采样 · {{ channelCount }} 通道</span>
    </div>

    <div class="calc-cols" style="grid-template-columns: 1fr;">
      <section class="calc-pane">
        <h3>波形</h3>
        <svg class="plot" viewBox="0 0 600 200" preserveAspectRatio="none">
          <line v-for="i in 4" :key="i" x1="0" :y1="i * 40" x2="600" :y2="i * 40" class="grid-line" />
          <path v-for="(d, i) in paths" :key="i" :d="d" class="plot-line" :style="{ stroke: `var(--chart-${i + 1})` }" />
        </svg>
        <div class="chips">
          <span v-for="(s, i) in series.slice(0, channelCount)" :key="i" class="chip mono">
            通道 {{ i + 1 }}：{{ s.length ? fmt(s[s.length - 1]) : '—' }}
          </span>
        </div>
        <p class="crc-note">
          每行文本里的数字即采样值，逗号 / 空格 / 制表符分隔可多通道；最多保留最近 {{ MAX_POINTS }} 个点。
          ADC 上报 "1.65,0.32" 这类格式即可直接看曲线。
        </p>
      </section>
    </div>
  </div>
</template>
