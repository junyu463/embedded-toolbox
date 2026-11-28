<script setup lang="ts">
/**
 * 串口 ISP 烧写：按 STM32 串口 bootloader（AN3155）协议同步、擦除、写入、跳转。
 * 需要 BOOT0 拉高后复位进入 bootloader；bootloader 串口固定 8E1。
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex, parseBytes } from '@/core/hex'
import { exportBin, parseImage } from '@/core/firmware'
import type { SerialParity, SerialPortInfo } from '@/core/capabilities/serial'

const ACK = 0x79
const NACK = 0x1f

interface Firmware {
  name: string
  bytes: Uint8Array
  base: number
}

const host = useToolHost()
const ui = useUiStore()
const serial = host.serial
const files = host.files

const ports = ref<SerialPortInfo[]>([])
const port = ref(host.vars.serial || 'COM3')
const baud = ref(115200)
const parity = ref<SerialParity>('even')
const family = ref<'extended' | 'standard'>('extended')
const baseText = ref('0x08000000')
const chunkSize = ref(256)

const firmwarePath = ref('D:\\firmware\\app.bin')
const pasteHex = ref('')
const loaded = ref<Firmware | null>(null)

const connected = ref(false)
const busy = ref(false)
const progress = ref(0)
const lines = ref<{ ts: number; kind: 'SYS' | 'TX' | 'RX' | 'OK' | 'ERR'; text: string }[]>([])
const txBytes = ref(0)
const rxBytes = ref(0)

let buffer: number[] = []
let notify: (() => void) | null = null

const baseAddr = computed(() => {
  const v = Number(baseText.value.trim())
  return Number.isFinite(v) ? v >>> 0 : 0x08000000
})

const firmware = computed<Firmware | null>(() => {
  const text = pasteHex.value.trim()
  if (!text) return loaded.value
  const image = parseImage(text, 'auto', baseAddr.value)
  if (!image.segments.length) return null
  const bin = exportBin(image.segments, 0xff)
  return { name: '粘贴内容', bytes: bin.bytes, base: bin.base }
})

const logText = computed(() =>
  lines.value
    .map((l) => `${new Date(l.ts).toLocaleTimeString('zh-CN', { hour12: false })} ${l.kind.padEnd(3)} ${l.text}`)
    .join('\n')
)

function log(kind: 'SYS' | 'TX' | 'RX' | 'OK' | 'ERR', text: string) {
  lines.value = [...lines.value, { ts: Date.now(), kind, text }].slice(-400)
}

if (serial) {
  serial.onData((bytes) => {
    rxBytes.value += bytes.length
    for (const b of bytes) buffer.push(b)
    log('RX', formatHex(bytes))
    notify?.()
  })
}

async function refreshPorts() {
  if (!serial) return
  ports.value = await serial.list()
}

void refreshPorts()

/** 等够 count 个字节，超时抛错；超时后清空缓冲避免拖累下一次 */
function take(count: number, timeout = 1200): Promise<number[]> {
  return new Promise<number[]>((resolve, reject) => {
    if (buffer.length >= count) {
      resolve(buffer.splice(0, count))
      return
    }

    const timer = window.setTimeout(() => {
      notify = null
      const got = buffer.length ? formatHex(new Uint8Array(buffer)) : '无'
      buffer = []
      reject(new Error(`应答超时（${timeout} ms）：期望 ${count} 字节，实收 ${got}`))
    }, timeout)

    notify = () => {
      if (buffer.length < count) return
      window.clearTimeout(timer)
      notify = null
      resolve(buffer.splice(0, count))
    }
  })
}

async function send(bytes: number[] | Uint8Array) {
  if (!serial) throw new Error('缺少串口能力')
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  await serial.write(data)
  txBytes.value += data.length
  // 短帧逐字节记录，长数据块只记长度，避免日志刷屏
  log('TX', data.length <= 32 ? formatHex(data) : `${data.length} B 数据块`)
}

async function expectAck(label: string, timeout = 1200) {
  const [b] = await take(1, timeout)
  if (b === ACK) return
  if (b === NACK) throw new Error(`${label}：设备返回 NACK`)
  throw new Error(`${label}：收到非应答字节 0x${b.toString(16)}, 期望 ACK 0x79`)
}

function checksum(bytes: number[]): number {
  return bytes.reduce((a, b) => a ^ b, 0)
}

async function syncDevice() {
  log('SYS', '发送同步字节 0x7F')
  await send([0x7f])
  await expectAck('同步')
  log('OK', '同步成功，bootloader 就绪')
}

async function readInfo() {
  await send([0x00, 0xff])
  await expectAck('Get')
  const [n] = await take(1)
  const payload = await take(n + 1)
  await expectAck('Get 结束')
  const version = payload[0]
  log('OK', `bootloader 版本 ${version >> 4}.${version & 0x0f}，命令表 ${n} 字节`)
}

async function readId() {
  await send([0x02, 0xfd])
  await expectAck('Get ID')
  const [n] = await take(1)
  const pid = await take(n + 1)
  await expectAck('Get ID 结束')
  log('OK', `芯片 PID ${pid.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join('')}`)
}

async function eraseChip() {
  log('SYS', `全片擦除（${family.value === 'extended' ? '0x44 扩展' : '0x43 标准'}）`)

  if (family.value === 'extended') {
    await send([0x44, 0xbb])
    await expectAck('擦除命令')
    await send([0xff, 0xff, 0x00])
    const [b] = await take(1, 30000)
    if (b !== ACK) throw new Error(`擦除失败：0x${b.toString(16)}`)
  } else {
    await send([0x43, 0xbc])
    await expectAck('擦除命令')
    await send([0x00, 0xff])
    const [b] = await take(1, 30000)
    if (b !== ACK) throw new Error(`擦除失败：0x${b.toString(16)}`)
  }

  log('OK', '擦除完成')
}

async function writeMemory(fw: Firmware) {
  const total = fw.bytes.length
  const step = chunkSize.value
  log('SYS', `写入 ${total} B 到 0x${fw.base.toString(16).toUpperCase()}`)
  progress.value = 0

  for (let off = 0; off < total; off += step) {
    const size = Math.min(step, total - off)
    const chunk = new Uint8Array(size).fill(0xff)
    chunk.set(fw.bytes.subarray(off, off + size))

    const addr = fw.base + off
    const addrBytes = [(addr >>> 24) & 0xff, (addr >>> 16) & 0xff, (addr >>> 8) & 0xff, addr & 0xff]

    await send([0x31, 0xce])
    await expectAck('写命令')
    await send([...addrBytes, checksum(addrBytes)])
    await expectAck('写地址')
    await send([size - 1, ...chunk, checksum([size - 1, ...chunk])])
    await expectAck(`写数据 0x${addr.toString(16).toUpperCase()}`, 3000)

    progress.value = Math.min(total, off + size)
    host.setStatus(`写入 ${progress.value} / ${total} B`)
  }

  progress.value = total
  log('OK', `写入完成 ${total} B`)
}

async function jumpTo(addr: number) {
  const addrBytes = [(addr >>> 24) & 0xff, (addr >>> 16) & 0xff, (addr >>> 8) & 0xff, addr & 0xff]
  await send([0x21, 0xde])
  await expectAck('Go 命令')
  await send([...addrBytes, checksum(addrBytes)])
  await expectAck('Go 地址')
  log('OK', `已跳转到 0x${addr.toString(16).toUpperCase()} 运行`)
}

async function connect() {
  if (!serial) throw new Error('缺少串口能力')
  buffer = []
  await serial.open({ port: port.value, baud: baud.value, dataBits: 8, stopBits: 1, parity: parity.value })
  connected.value = true
  const p = parity.value === 'even' ? 'E' : parity.value === 'odd' ? 'O' : 'N'
  log('SYS', `打开 ${port.value} @ ${baud.value} 8${p}1`)
  await syncDevice()
  await readInfo()
  try {
    await readId()
  } catch (e) {
    log('ERR', e instanceof Error ? e.message : String(e))
  }
  host.setStatus('已同步')
}

async function disconnect() {
  connected.value = false
  buffer = []
  if (serial) await serial.close()
  log('SYS', '串口已关闭')
  host.setStatus('已断开')
}

async function guard(task: () => Promise<void>, tip: string) {
  if (busy.value) return
  busy.value = true
  try {
    await task()
    ui.toast(tip)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    log('ERR', message)
    ui.toast(message)
  } finally {
    busy.value = false
  }
}

function onlyErase() {
  void guard(async () => {
    await eraseChip()
    host.setStatus('已擦除')
  }, '擦除完成')
}

function onlyWrite() {
  void guard(async () => {
    const fw = firmware.value
    if (!fw) throw new Error('先载入固件')
    await writeMemory(fw)
  }, '写入完成')
}

function onlyJump() {
  void guard(async () => {
    await jumpTo(firmware.value?.base ?? baseAddr.value)
  }, '已跳转运行')
}

function flashAll() {
  void guard(async () => {
    const fw = firmware.value
    if (!fw) throw new Error('先载入固件')
    if (fw.base % 4 !== 0) throw new Error('起始地址需按 4 字节对齐')
    await eraseChip()
    await writeMemory(fw)
    await jumpTo(fw.base)
    host.setStatus('烧写完成')
  }, '烧写完成')
}

async function loadFile() {
  if (!files) {
    ui.toast('缺少文件能力')
    return
  }
  try {
    const blob = await files.read(firmwarePath.value)
    const lower = blob.name.toLowerCase()
    const textual = ['.hex', '.ihx', '.srec', '.s19', '.mot'].some((ext) => lower.endsWith(ext))
    if (textual) {
      const image = parseImage(new TextDecoder().decode(blob.bytes), 'auto', baseAddr.value)
      if (!image.segments.length) throw new Error('文件中没有可解析的记录')
      const bin = exportBin(image.segments, 0xff)
      loaded.value = { name: blob.name, bytes: bin.bytes, base: bin.base }
    } else {
      loaded.value = { name: blob.name, bytes: blob.bytes, base: baseAddr.value }
    }
    pasteHex.value = ''
    log('OK', `载入 ${blob.name}：${loaded.value.bytes.length} B @ 0x${loaded.value.base.toString(16).toUpperCase()}`)
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

function usePasted() {
  const res = parseBytes(pasteHex.value, 'hex')
  if (res.error) {
    ui.toast(res.error)
    return
  }
  loaded.value = { name: '粘贴 HEX', bytes: res.bytes, base: baseAddr.value }
  pasteHex.value = ''
  log('OK', `载入粘贴内容：${res.bytes.length} B`)
}

onBeforeUnmount(() => {
  void disconnect()
})

host.onStart(async () => {
  try {
    await connect()
  } catch (e) {
    log('ERR', e instanceof Error ? e.message : String(e))
    try {
      await disconnect()
    } catch {
      // 关闭失败不影响错误上报
    }
    throw e
  }
})

host.onStop(async () => {
  await disconnect()
})
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <select v-model="port" class="ctl mono" style="width: 132px">
        <option v-if="!ports.some((p) => p.portName === port)" :value="port">{{ port }}</option>
        <option v-for="p in ports" :key="p.portName" :value="p.portName">
          {{ p.portName }}{{ p.product ? ` · ${p.product}` : '' }}
        </option>
      </select>
      <input v-model.number="baud" type="number" class="ctl mono" style="width: 92px" />
      <select v-model="parity" class="ctl" style="width: 96px">
        <option value="even">偶校验</option>
        <option value="none">无校验</option>
        <option value="odd">奇校验</option>
      </select>
      <select v-model="family" class="ctl" style="width: 132px">
        <option value="extended">扩展擦除 0x44</option>
        <option value="standard">标准擦除 0x43</option>
      </select>
      <label class="chk">
        基址
        <input v-model="baseText" class="ctl mono" style="width: 116px; margin-left: 6px" />
      </label>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ connected ? 'bootloader 已同步' : '未连接' }}</span>
    </div>

    <div class="calc-cols" style="grid-template-columns: minmax(280px, 0.9fr) minmax(320px, 1.1fr)">
      <section class="calc-pane">
        <h3>固件</h3>
        <div class="calc-bar" style="padding: 0; flex-wrap: nowrap">
          <input v-model="firmwarePath" class="ctl mono" style="flex: 1; min-width: 0" placeholder="D:\firmware\app.bin" />
          <button class="btn sm" @click="loadFile">读取</button>
        </div>
        <textarea
          v-model="pasteHex"
          class="calc-input"
          style="min-height: 64px"
          spellcheck="false"
          placeholder="或粘贴 HEX / Intel HEX 文本"
        />
        <button class="btn sm" @click="usePasted">用粘贴内容</button>

        <div class="readouts">
          <div class="readout"><span>载入</span><b>{{ firmware ? firmware.name : '—' }}</b></div>
          <div class="readout"><span>大小</span><b>{{ firmware ? `${firmware.bytes.length} B` : '—' }}</b></div>
          <div class="readout"><span>地址</span><b>{{ firmware ? `0x${firmware.base.toString(16).toUpperCase()}` : '—' }}</b></div>
          <div class="readout"><span>写入进度</span><b>{{ firmware ? `${progress} / ${firmware.bytes.length}` : '—' }}</b></div>
        </div>

        <h3>操作</h3>
        <div class="calc-bar" style="padding: 0">
          <button class="btn sm primary" :disabled="!connected || busy || !firmware" @click="flashAll">一键烧写</button>
          <button class="btn sm" :disabled="!connected || busy" @click="onlyErase">仅擦除</button>
          <button class="btn sm" :disabled="!connected || busy || !firmware" @click="onlyWrite">仅写入</button>
          <button class="btn sm" :disabled="!connected || busy" @click="onlyJump">跳转运行</button>
        </div>

        <p class="crc-note">
          需要 BOOT0 拉高后复位进入 bootloader，串口为 8E1（默认偶校验，与 bootloader 一致）。
          写入按 256 B 分块，末块补 0xFF；起始地址需 4 字节对齐。
          扩展擦除 0x44 适用于 F4 / F7 / L4 等，老款 F1 若不支持请切到标准擦除。
        </p>
      </section>

      <section class="calc-pane">
        <h3>协议日志</h3>
        <pre class="codebox" style="max-height: none; flex: 1">{{ logText || '点击顶部启动按钮连接串口并同步' }}</pre>
        <div class="calc-bar" style="padding: 0">
          <span class="muted" style="font-size: 11.5px">TX {{ txBytes }} B · RX {{ rxBytes }} B</span>
          <span class="spacer" />
          <button class="btn sm" @click="lines = []">清空日志</button>
          <button class="btn sm" @click="refreshPorts">刷新端口</button>
        </div>
      </section>
    </div>
  </div>
</template>
