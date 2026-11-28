<script setup lang="ts">
/**
 * Modbus RTU 主站。
 * 按从站地址与功能码组装请求，校验响应 CRC，解析寄存器值，可定时轮询。
 */
import { onBeforeUnmount, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex } from '@/core/hex'
import { CRC_PRESETS, crcCompute, formatCrc } from '@/tools/crc-calc/crc'
import type { SerialPortInfo } from '@/core/capabilities/serial'

const host = useToolHost()
const ui = useUiStore()
const serial = host.serial

const CRC16 = CRC_PRESETS.find((p) => p.name.startsWith('CRC-16/MODBUS'))!

const FUNCS = [
  { value: 1, label: '01 读线圈' },
  { value: 2, label: '02 读离散输入' },
  { value: 3, label: '03 读保持寄存器' },
  { value: 4, label: '04 读输入寄存器' },
  { value: 6, label: '06 写单寄存器' }
]

const ports = ref<SerialPortInfo[]>([])
const port = ref('COM3')
const baud = ref(115200)
const slave = ref(1)
const func = ref(3)
const startAddr = ref(0)
const count = ref(10)
const interval = ref(1000)
const autoPoll = ref(false)
const connected = ref(false)
const registers = ref<{ addr: number; value: number }[]>([])
const logLines = ref<string[]>([])

let buffer: number[] = []
let timer: number | null = null
let offData: (() => void) | null = null
let offClose: (() => void) | null = null

function log(text: string) {
  logLines.value = [`${new Date().toLocaleTimeString('zh-CN', { hour12: false })}  ${text}`, ...logLines.value].slice(0, 60)
}

async function refresh() {
  if (!serial) return
  try {
    ports.value = await serial.list()
    if (ports.value.length && !ports.value.some((p) => p.portName === port.value)) port.value = ports.value[0].portName
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

function buildRequest(): Uint8Array {
  const body = [
    slave.value & 0xff,
    func.value & 0xff,
    (startAddr.value >> 8) & 0xff,
    startAddr.value & 0xff,
    (count.value >> 8) & 0xff,
    count.value & 0xff
  ]
  const crc = crcCompute(new Uint8Array(body), CRC16)
  return new Uint8Array([...body, crc & 0xff, (crc >> 8) & 0xff])
}

async function request() {
  if (!serial || !connected.value) return
  const frame = buildRequest()
  await serial.write(frame)
  log(`TX ${formatHex(frame)}`)
}

function handleData(bytes: Uint8Array) {
  for (const byte of bytes) buffer.push(byte)

  while (buffer.length >= 5) {
    const f = buffer[1]
    const total = f & 0x80 ? 5 : f <= 4 ? 5 + buffer[2] : 8
    if (buffer.length < total) break
    const frame = buffer.slice(0, total)
    buffer = buffer.slice(total)
    log(`RX ${formatHex(new Uint8Array(frame))}`)

    const crcGot = frame[total - 2] | (frame[total - 1] << 8)
    const crcCalc = crcCompute(new Uint8Array(frame.slice(0, total - 2)), CRC16)
    if (crcGot !== crcCalc) {
      log(`CRC 不匹配：收到 ${formatCrc(crcGot, 16)}，应为 ${formatCrc(crcCalc, 16)}`)
      continue
    }
    if (f & 0x80) {
      log(`从站异常响应，异常码 0x${(frame[2] ?? 0).toString(16).toUpperCase()}`)
      continue
    }
    if (f === 3 || f === 4) {
      const rows: { addr: number; value: number }[] = []
      for (let i = 0; i < frame[2] / 2; i++) {
        rows.push({ addr: startAddr.value + i, value: (frame[3 + i * 2] << 8) | frame[4 + i * 2] })
      }
      registers.value = rows
      host.setStatus(`读到 ${rows.length} 个寄存器`)
    } else if (f === 1 || f === 2) {
      const bits: { addr: number; value: number }[] = []
      for (let i = 0; i < frame[2] * 8; i++) {
        bits.push({ addr: startAddr.value + i, value: (frame[3 + (i >> 3)] >> (i & 7)) & 1 })
      }
      registers.value = bits.slice(0, count.value)
      host.setStatus(`读到 ${registers.value.length} 个线圈`)
    } else {
      log('写入成功')
      host.setStatus('写入成功')
    }
  }
}

function startPoll() {
  stopPoll()
  if (!autoPoll.value) return
  timer = window.setInterval(() => void request().catch((e: unknown) => {
    ui.toast(e instanceof Error ? e.message : String(e))
    stopPoll()
  }), Math.max(100, interval.value))
}

function stopPoll() {
  if (timer !== null) {
    window.clearInterval(timer)
    timer = null
  }
}

async function connect() {
  if (!serial) throw new Error('缺少串口能力')
  await serial.open({ port: port.value, baud: baud.value })
  connected.value = true
  buffer = []
  offData = serial.onData(handleData)
  offClose = serial.onClose(() => {
    connected.value = false
    stopPoll()
    host.setRunning(false)
  })
  host.setStatus(`${port.value} · 从站 ${slave.value}`)
  log(`已连接 ${port.value}`)
  await request()
  startPoll()
}

async function disconnect() {
  stopPoll()
  offData?.()
  offClose?.()
  offData = null
  offClose = null
  connected.value = false
  if (serial) await serial.close()
  host.setStatus('已断开')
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
        <option v-for="b in [9600, 19200, 38400, 57600, 115200]" :key="b" :value="b">{{ b }}</option>
      </select>
      <button class="btn sm" @click="refresh">刷新</button>
      <label class="chk">从站<input v-model.number="slave" type="number" class="ctl mono" style="width: 58px; margin-left: 6px" /></label>
      <select v-model.number="func" class="ctl" aria-label="功能码">
        <option v-for="f in FUNCS" :key="f.value" :value="f.value">{{ f.label }}</option>
      </select>
      <label class="chk">起始<input v-model.number="startAddr" type="number" class="ctl mono" style="width: 70px; margin-left: 6px" /></label>
      <label class="chk">数量<input v-model.number="count" type="number" class="ctl mono" style="width: 62px; margin-left: 6px" /></label>
      <label class="chk"><input v-model="autoPoll" type="checkbox" @change="startPoll" />轮询</label>
      <label class="chk">间隔<input v-model.number="interval" type="number" class="ctl mono" style="width: 72px; margin-left: 6px" /></label>
      <span class="spacer" />
      <button class="btn sm" :disabled="!connected" @click="request">读一次</button>
    </div>

    <div class="calc-cols" style="grid-template-columns: minmax(300px, 1fr) minmax(300px, 1fr)">
      <section class="calc-pane">
        <h3>寄存器 / 线圈</h3>
        <table class="table">
          <thead><tr><th>地址</th><th>值</th><th>HEX</th></tr></thead>
          <tbody>
            <tr v-for="r in registers" :key="r.addr">
              <td class="mono">{{ r.addr }}</td>
              <td class="mono">{{ r.value }}</td>
              <td class="mono">0x{{ r.value.toString(16).toUpperCase().padStart(4, '0') }}</td>
            </tr>
            <tr v-if="!registers.length">
              <td colspan="3" class="crc-note">还没有数据，连接后自动发送一次请求</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="calc-pane">
        <h3>通信日志</h3>
        <pre class="codebox" style="max-height: none; flex: 1">{{ logLines.join('\n') || '暂无记录' }}</pre>
        <button class="btn sm" @click="logLines = []">清空日志</button>
      </section>
    </div>
  </div>
</template>
