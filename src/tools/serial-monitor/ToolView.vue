<script setup lang="ts">
/**
 * 串口调试助手。
 * 功能对标 Serial Studio / Serial Debug Assistant / tuiserial：
 * 端口枚举、连接互切、HEX / 文本双视图、时间戳、自动滚动、行尾控制、收发计数。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { hexToBytes, type SerialPortInfo } from '@/core/capabilities/serial'

const host = useToolHost()
const ui = useUiStore()

const BAUD_RATES = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600, 1500000, 2000000]

const ports = ref<SerialPortInfo[]>([])
const port = ref(host.vars.port ?? '')
const baud = ref(Number(host.vars.baud ?? 115200))
const connected = ref(false)
const busy = ref(false)

const hexView = ref(false)
const hexSend = ref(false)
const showTs = ref(true)
const autoScroll = ref(true)
const lineEnding = ref<'none' | 'lf' | 'crlf'>('none')

const logs = ref<{ ts: string; dir: 'rx' | 'tx'; text: string }[]>([])
const rxBytes = ref(0)
const txBytes = ref(0)
const sendText = ref('')
const logEl = ref<HTMLElement | null>(null)

const decoder = new TextDecoder()
const encoder = new TextEncoder()
const LINE_ENDINGS = { none: '', lf: '\n', crlf: '\r\n' } as const

let pending = ''
let flushTimer: number | undefined
let offData: (() => void) | undefined
let offClose: (() => void) | undefined

const canConnect = computed(() => Boolean(port.value) && !busy.value)

function now(): string {
  const d = new Date()
  const p = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`
}

function push(dir: 'rx' | 'tx', text: string) {
  logs.value = [...logs.value, { ts: now(), dir, text }].slice(-800)
  if (!autoScroll.value) return
  void nextTick(() => {
    if (logEl.value) logEl.value.scrollTop = logEl.value.scrollHeight
  })
}

function pushText(dir: 'rx' | 'tx', bytes: Uint8Array) {
  if (hexView.value) {
    push(dir, Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' '))
    return
  }
  pending += decoder.decode(bytes, { stream: true })
  const parts = pending.split(/\r?\n/)
  pending = parts.pop() ?? ''
  for (const line of parts) push(dir, line)
  // 无换行设备：空闲 60ms 后把半截数据也显示出来
  if (pending) {
    if (flushTimer) window.clearTimeout(flushTimer)
    flushTimer = window.setTimeout(() => {
      if (pending) {
        push(dir, pending)
        pending = ''
      }
    }, 60)
  }
}

async function refreshPorts() {
  try {
    ports.value = await host.serial!.list()
    if (!port.value && ports.value.length) port.value = ports.value[0].portName
    host.log(`枚举到 ${ports.value.length} 个串口`, 'info')
  } catch (e) {
    host.log(`枚举串口失败：${e instanceof Error ? e.message : String(e)}`, 'error')
  }
}

async function connect() {
  const serial = host.serial
  if (!serial) throw new Error('未授予串口权限')
  if (!port.value) throw new Error('请先选择串口')
  busy.value = true
  try {
    await serial.open({ port: port.value, baud: baud.value })
    connected.value = true
    host.setStatus(`${port.value} · ${baud.value}`)
    ui.setSerial(true, `${port.value} · ${baud.value}`)
    host.log(`打开 ${port.value} @ ${baud.value} 8N1`, 'ok')
    offData = serial.onData((bytes) => {
      rxBytes.value += bytes.length
      pushText('rx', bytes)
    })
    offClose = serial.onClose((reason) => {
      connected.value = false
      ui.setSerial(false)
      host.setStatus('已断开')
      host.log(`串口关闭：${reason}`, 'error')
    })
  } finally {
    busy.value = false
  }
}

async function disconnect() {
  const serial = host.serial
  if (!serial) return
  offData?.()
  offClose?.()
  offData = undefined
  offClose = undefined
  await serial.close()
  connected.value = false
  ui.setSerial(false)
  host.setStatus('已断开')
  host.log('已断开串口', 'info')
}

async function toggleConnect() {
  if (busy.value) return
  try {
    connected.value ? await disconnect() : await connect()
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    ui.toast(msg)
    host.log(msg, 'error')
  }
}

async function send() {
  const serial = host.serial
  if (!serial || !connected.value || !sendText.value) return
  const payload = hexSend.value
    ? hexToBytes(sendText.value)
    : encoder.encode(sendText.value + LINE_ENDINGS[lineEnding.value])
  if (!payload.length) {
    ui.toast('没有可发送的数据')
    return
  }
  try {
    await serial.write(payload)
    txBytes.value += payload.length
    pushText('tx', payload)
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

function clearLog() {
  logs.value = []
  rxBytes.value = 0
  txBytes.value = 0
  pending = ''
}

async function copyLog() {
  const text = logs.value
    .map((l) => `${showTs.value ? `[${l.ts}] ` : ''}${l.dir === 'rx' ? 'RX' : 'TX'} ${l.text}`)
    .join('\n')
  try {
    await navigator.clipboard.writeText(text)
    ui.toast(`已复制 ${logs.value.length} 行`)
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

watch(connected, (v) => host.setRunning(v))

host.onStart(connect)
host.onStop(disconnect)

onMounted(() => {
  void refreshPorts()
})

onBeforeUnmount(() => {
  if (flushTimer) window.clearTimeout(flushTimer)
  offData?.()
  offClose?.()
  if (connected.value) void disconnect()
})
</script>

<template>
  <div class="serial">
    <div class="serial-bar">
      <select v-model="port" class="ctl" aria-label="串口" :disabled="connected">
        <option v-if="!ports.length" value="">未检测到串口</option>
        <option v-for="p in ports" :key="p.portName" :value="p.portName">
          {{ p.portName }}{{ p.product ? ` · ${p.product}` : '' }}
        </option>
      </select>
      <button class="icon-btn" aria-label="刷新串口" :disabled="connected" @click="refreshPorts">
        <AppIcon name="refresh" />
      </button>
      <select v-model.number="baud" class="ctl" aria-label="波特率" :disabled="connected">
        <option v-for="b in BAUD_RATES" :key="b" :value="b">{{ b }}</option>
      </select>
      <span class="muted" style="font-size: 11.5px">8N1</span>
      <button
        class="btn"
        :class="connected ? 'danger' : 'primary'"
        :disabled="!connected && !canConnect"
        @click="toggleConnect"
      >
        <AppIcon :name="connected ? 'stop' : 'play'" />
        <span>{{ connected ? '断开' : '连接' }}</span>
      </button>
      <span class="dot" :class="{ on: connected }" style="margin-left: 4px" />
      <span class="serial-stat mono">RX {{ rxBytes }} B · TX {{ txBytes }} B</span>
    </div>

    <div class="serial-view">
      <div class="serial-toolbar">
        <div class="seg" role="group" aria-label="显示格式">
          <button :aria-pressed="!hexView" @click="hexView = false">文本</button>
          <button :aria-pressed="hexView" @click="hexView = true">HEX</button>
        </div>
        <label class="chk"><input v-model="showTs" type="checkbox" />时间戳</label>
        <label class="chk"><input v-model="autoScroll" type="checkbox" />自动滚动</label>
        <span class="spacer" />
        <button class="btn sm" @click="copyLog">复制</button>
        <button class="btn sm" @click="clearLog">清空</button>
      </div>

      <div ref="logEl" class="serial-log">
        <div v-if="!logs.length" class="serial-empty">
          等待数据… 连接串口后，收到的内容会显示在这里
        </div>
        <div v-for="(l, i) in logs" :key="i" class="serial-line">
          <span v-if="showTs" class="ts">{{ l.ts }}</span>
          <span class="dir" :data-dir="l.dir">{{ l.dir === 'rx' ? 'RX' : 'TX' }}</span>
          <span class="txt">{{ l.text }}</span>
        </div>
      </div>
    </div>

    <div class="serial-send">
      <textarea
        v-model="sendText"
        class="send-input"
        placeholder="输入要发送的内容，Ctrl + Enter 发送"
        spellcheck="false"
        @keydown.ctrl.enter.prevent="send"
      />
      <div class="send-side">
        <label class="chk"><input v-model="hexSend" type="checkbox" />HEX</label>
        <select v-model="lineEnding" class="ctl" aria-label="行尾符" :disabled="hexSend">
          <option value="none">无行尾</option>
          <option value="lf">LF (\n)</option>
          <option value="crlf">CRLF (\r\n)</option>
        </select>
        <button class="btn primary" :disabled="!connected" @click="send">
          <AppIcon name="play" /><span>发送</span>
        </button>
      </div>
    </div>
  </div>
</template>
