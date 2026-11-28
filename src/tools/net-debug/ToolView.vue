<script setup lang="ts">
/**
 * TCP / UDP 调试。
 * 支持 TCP 客户端、TCP 服务端（多连接）与 UDP，收发文本或 HEX，底部保留通信日志。
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex, parseBytes } from '@/core/hex'
import type { NetMode } from '@/core/capabilities/net'

const host = useToolHost()
const ui = useUiStore()
const net = host.net

const mode = ref<NetMode>('tcp-client')
const hostName = ref('127.0.0.1')
const port = ref(8080)
const remote = ref('127.0.0.1:9000')

const connId = ref('')
const peers = ref<{ id: string; peer: string }[]>([])
const activeId = ref('')
const hexMode = ref(false)
const input = ref('hello')
const lines = ref<{ ts: number; dir: 'TX' | 'RX' | 'SYS'; text: string }[]>([])
const rxBytes = ref(0)
const txBytes = ref(0)

const connected = computed(() => connId.value !== '')
const logText = computed(() =>
  lines.value.map((l) => `${new Date(l.ts).toLocaleTimeString('zh-CN', { hour12: false })} ${l.dir.padEnd(3)} ${l.text}`).join('\n')
)

function log(dir: 'TX' | 'RX' | 'SYS', text: string) {
  lines.value = [...lines.value, { ts: Date.now(), dir, text }].slice(-400)
}

if (net) {
  net.onData((e) => {
    if (!connId.value) return
    rxBytes.value += e.bytes.length
    log('RX', `${e.peer ? e.peer + ' ' : ''}${hexMode.value ? formatHex(e.bytes) : new TextDecoder().decode(e.bytes)}`)
  })
  net.onAccept((e) => {
    peers.value = [...peers.value, e]
    activeId.value = e.id
    log('SYS', `客户端接入 ${e.peer}`)
  })
  net.onClosed((e) => {
    if (e.id === connId.value) {
      log('SYS', `连接关闭：${e.reason}`)
      connId.value = ''
      peers.value = []
      host.setRunning(false)
    } else {
      peers.value = peers.value.filter((p) => p.id !== e.id)
      if (activeId.value === e.id) activeId.value = ''
      log('SYS', `${e.id} 断开：${e.reason}`)
    }
  })
}

async function connect() {
  if (!net) throw new Error('缺少网络能力')
  peers.value = []
  const id = await net.open(mode.value, hostName.value, port.value)
  connId.value = id
  activeId.value = id
  log('SYS', mode.value === 'tcp-server' ? `监听 ${hostName.value}:${port.value}` : `已连接 ${hostName.value}:${port.value}`)
  host.setStatus(mode.value === 'tcp-server' ? `监听 ${port.value}` : `连接 ${hostName.value}:${port.value}`)
  host.setRunning(true)
}

async function disconnect() {
  const id = connId.value
  connId.value = ''
  peers.value = []
  if (net && id) await net.close(id)
  log('SYS', '已断开')
  host.setStatus('已断开')
}

async function send() {
  if (!net || !connected.value) return
  const bytes = hexMode.value ? parseBytes(input.value, 'hex').bytes : new TextEncoder().encode(input.value)
  if (!bytes.length) {
    ui.toast('发送内容为空')
    return
  }
  const target = mode.value === 'udp' ? remote.value : undefined
  await net.send(activeId.value || connId.value, bytes, target)
  txBytes.value += bytes.length
  log('TX', `${target ? target + ' ' : ''}${hexMode.value ? formatHex(bytes) : input.value}`)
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
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="模式">
        <button :aria-pressed="mode === 'tcp-client'" @click="mode = 'tcp-client'">TCP 客户端</button>
        <button :aria-pressed="mode === 'tcp-server'" @click="mode = 'tcp-server'">TCP 服务端</button>
        <button :aria-pressed="mode === 'udp'" @click="mode = 'udp'">UDP</button>
      </div>
      <label class="chk">地址<input v-model="hostName" class="ctl mono" style="width: 118px; margin-left: 6px" /></label>
      <label class="chk">端口<input v-model.number="port" type="number" class="ctl mono" style="width: 84px; margin-left: 6px" /></label>
      <label v-if="mode === 'udp'" class="chk">目标<input v-model="remote" class="ctl mono" style="width: 132px; margin-left: 6px" /></label>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ connected ? (mode === 'tcp-server' ? `监听中 · ${peers.length} 个连接` : '已连接') : '未连接' }}</span>
    </div>

    <div class="calc-cols" style="grid-template-columns: minmax(280px, 0.85fr) minmax(320px, 1.15fr)">
      <section class="calc-pane">
        <h3>发送</h3>
        <div class="calc-bar" style="padding: 0">
          <div class="seg">
            <button :aria-pressed="!hexMode" @click="hexMode = false">文本</button>
            <button :aria-pressed="hexMode" @click="hexMode = true">HEX</button>
          </div>
          <button class="btn sm primary" :disabled="!connected" @click="send">发送</button>
        </div>
        <textarea v-model="input" class="calc-input" spellcheck="false" placeholder="文本或 HEX，例如 01 03 00 00 00 01" />

        <div v-if="mode === 'tcp-server' && peers.length">
          <h3>客户端连接</h3>
          <table class="table">
            <tbody>
              <tr v-for="p in peers" :key="p.id">
                <td>
                  <button class="btn sm" :class="activeId === p.id ? 'primary' : ''" @click="activeId = p.id">{{ p.peer }}</button>
                </td>
                <td class="mono">{{ p.id }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="readouts">
          <div class="readout"><span>已发送</span><b>{{ txBytes }} B</b></div>
          <div class="readout"><span>已接收</span><b>{{ rxBytes }} B</b></div>
        </div>
        <p class="crc-note">
          TCP 服务端监听本机端口，客户端接入后可选中目标再发送；UDP 需填写目标地址，
          格式为 IP:端口。启动 / 终止按钮控制连接。
        </p>
      </section>

      <section class="calc-pane">
        <h3>通信日志</h3>
        <pre class="codebox" style="max-height: none; flex: 1">{{ logText || '暂无数据' }}</pre>
        <div style="display: flex; gap: 8px">
          <button class="btn sm" @click="lines = []">清空日志</button>
          <button class="btn sm" @click="rxBytes = 0; txBytes = 0">计数清零</button>
        </div>
      </section>
    </div>
  </div>
</template>
