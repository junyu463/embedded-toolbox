<script setup lang="ts">
/**
 * 串口循环发送。
 * 按固定间隔重复发送同一帧，支持序号占位符与自动追加 CRC-16/MODBUS。
 */
import { onBeforeUnmount, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex, parseBytes } from '@/core/hex'
import { CRC_PRESETS, crcCompute } from '@/tools/crc-calc/crc'
import type { SerialPortInfo } from '@/core/capabilities/serial'

const host = useToolHost()
const ui = useUiStore()
const serial = host.serial

const CRC16 = CRC_PRESETS.find((p) => p.name.startsWith('CRC-16/MODBUS'))!

const ports = ref<SerialPortInfo[]>([])
const port = ref('COM3')
const baud = ref(115200)
const interval = ref(1000)
const template = ref('AA 55 {n} 00')
const withSeq = ref(true)
const withCrc = ref(false)
const limit = ref(0)
const connected = ref(false)
const sent = ref(0)
const logLines = ref<string[]>([])

let timer: number | null = null
let seq = 0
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

function buildFrame(): Uint8Array {
  let text = template.value
  if (withSeq.value) text = text.replace(/\{n\}/gi, seq.toString(16).padStart(2, '0').toUpperCase())
  const base = parseBytes(text, 'hex').bytes
  if (!withCrc.value) return base
  const crc = crcCompute(base, CRC16)
  return new Uint8Array([...base, crc & 0xff, (crc >> 8) & 0xff])
}

async function tick() {
  if (!serial) return
  const bytes = buildFrame()
  if (!bytes.length) return
  await serial.write(bytes)
  sent.value += 1
  seq = (seq + 1) & 0xff
  logLines.value = [`${new Date().toLocaleTimeString('zh-CN', { hour12: false })}  ${formatHex(bytes)}`, ...logLines.value].slice(0, 30)
  host.setStatus(`已发送 ${sent.value} 帧`)
  if (limit.value > 0 && sent.value >= limit.value) stopLoop()
}

function startLoop() {
  stopLoop()
  timer = window.setInterval(() => {
    void tick().catch((e: unknown) => {
      ui.toast(e instanceof Error ? e.message : String(e))
      stopLoop()
    })
  }, Math.max(10, interval.value))
}

function stopLoop() {
  if (timer !== null) {
    window.clearInterval(timer)
    timer = null
  }
}

async function connect() {
  if (!serial) throw new Error('缺少串口能力')
  await serial.open({ port: port.value, baud: baud.value })
  connected.value = true
  offClose = serial.onClose(() => {
    connected.value = false
    stopLoop()
    host.setRunning(false)
  })
  sent.value = 0
  seq = 0
  startLoop()
  host.setStatus(`循环发送中 · 间隔 ${interval.value} ms`)
  host.log(`已连接 ${port.value}，开始循环发送`)
}

async function disconnect() {
  stopLoop()
  offClose?.()
  offClose = null
  connected.value = false
  if (serial) await serial.close()
  host.setStatus('已停止')
}

function sendOnce() {
  void tick()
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
        <option v-for="b in [9600, 19200, 38400, 57600, 115200, 230400, 460800]" :key="b" :value="b">{{ b }}</option>
      </select>
      <button class="btn sm" @click="refresh">刷新</button>
      <button class="btn sm" :disabled="!connected" @click="sendOnce">单次发送</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ connected ? `已发送 ${sent} 帧` : '未连接' }}</span>
    </div>

    <div class="calc-cols" style="grid-template-columns: minmax(280px, 0.9fr) minmax(300px, 1.1fr)">
      <section class="calc-pane">
        <h3>发送设置</h3>
        <div class="calc-params">
          <label>间隔 (ms)<input v-model.number="interval" type="number" min="10" class="ctl mono" /></label>
          <label>次数上限（0 = 不限）<input v-model.number="limit" type="number" min="0" class="ctl mono" /></label>
        </div>
        <label class="chk" style="font-size: 12px">帧模板（HEX，{n} 为序号占位符）</label>
        <input v-model="template" class="ctl mono" style="width: 100%; height: 30px" spellcheck="false" />
        <div class="calc-flags">
          <label class="chk"><input v-model="withSeq" type="checkbox" />递增序号</label>
          <label class="chk"><input v-model="withCrc" type="checkbox" />追加 CRC-16/MODBUS</label>
        </div>
        <p class="crc-note">
          模板按 HEX 解析，允许空格与 0x 前缀；勾选递增时 {n} 会依次替换为 00、01…FF。
          CRC 按小端追加在帧尾，与 Modbus 从机一致。
        </p>
      </section>

      <section class="calc-pane">
        <h3>最近发送</h3>
        <pre class="codebox" style="max-height: none; flex: 1">{{ logLines.join('\n') || '暂无发送记录' }}</pre>
        <button class="btn sm" @click="logLines = []; sent = 0">清空记录</button>
      </section>
    </div>
  </div>
</template>
