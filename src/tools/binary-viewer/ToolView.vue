<script setup lang="ts">
/**
 * 二进制 / HEX 查看器。
 * 只读加载文件，按地址分页显示 HEX 与 ASCII，支持跳转与按字对齐查看。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const ROWS = 32

const path = ref('')
const fileName = ref('')
const bytes = ref<Uint8Array | null>(null)
const offset = ref(0)
const perLine = ref(16)
const wordSize = ref(1)
const jumpText = ref('')
const loading = ref(false)

const total = computed(() => bytes.value?.length ?? 0)
const pageSize = computed(() => ROWS * perLine.value)
const pageCount = computed(() => (total.value ? Math.ceil(total.value / pageSize.value) : 0))
const pageIndex = computed(() => Math.floor(offset.value / pageSize.value))

const rows = computed(() => {
  const data = bytes.value
  if (!data) return []
  const out: { addr: string; hex: string; ascii: string }[] = []
  for (let r = 0; r < ROWS; r++) {
    const start = offset.value + r * perLine.value
    if (start >= data.length) break
    const slice = data.subarray(start, Math.min(start + perLine.value, data.length))
    out.push({
      addr: start.toString(16).toUpperCase().padStart(8, '0'),
      hex: formatHex(slice, wordSize.value),
      ascii: Array.from(slice, (b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.')).join('')
    })
  }
  return out
})

const ascii = computed(() => wordSize.value === 1)

function formatHex(slice: Uint8Array, word: number): string {
  const parts: string[] = []
  if (word === 1) {
    for (const b of slice) parts.push(b.toString(16).padStart(2, '0').toUpperCase())
    return parts.join(' ')
  }
  for (let i = 0; i + word <= slice.length; i += word) {
    let value = 0
    for (let k = word - 1; k >= 0; k--) value = (value << 8) | slice[i + k]
    parts.push(value.toString(16).padStart(word * 2, '0').toUpperCase())
  }
  return parts.join(' ')
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : text + ' '.repeat(width - text.length)
}

async function load() {
  if (!host.files) {
    host.log('缺少 filesystem 权限，无法读取文件', 'error')
    return
  }
  const target = path.value.trim()
  if (!target) {
    ui.toast('请先填写文件路径')
    return
  }
  loading.value = true
  try {
    const blob = await host.files.read(target)
    bytes.value = blob.bytes
    fileName.value = blob.name
    offset.value = 0
    jumpText.value = ''
    host.log(`已加载 ${blob.name}，${blob.size} 字节`, 'ok')
    host.setStatus(`${blob.name} · ${blob.size} 字节`)
  } catch (e) {
    host.log(e instanceof Error ? e.message : String(e), 'error')
    host.setStatus('读取失败')
  } finally {
    loading.value = false
  }
}

function goto(address: number) {
  const len = total.value
  if (!len) return
  const clamped = Math.max(0, Math.min(address, len - 1))
  offset.value = Math.floor(clamped / pageSize.value) * pageSize.value
  host.setStatus(`偏移 0x${offset.value.toString(16).toUpperCase()} · ${fileName.value}`)
}

function jump() {
  const text = jumpText.value.trim().replace(/^0x/i, '')
  const value = Number.parseInt(text, 16)
  if (!Number.isFinite(value)) {
    ui.toast('地址按十六进制填，例如 0x08000000')
    return
  }
  goto(value)
}

function prevPage() {
  goto(Math.max(0, offset.value - pageSize.value))
}

function nextPage() {
  goto(offset.value + pageSize.value)
}

async function copyPage() {
  const text = rows.value.map((r) => `${r.addr}  ${pad(r.hex, perLine.value * 3)}  ${r.ascii}`).join('\n')
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('当前页已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.onStart(() => {
  host.setRunning(true)
  if (bytes.value) host.setStatus(`${fileName.value} · ${total.value} 字节`)
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止查看', 'info')
})
host.setRunning(true)
host.setStatus('就绪')
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <input v-model="path" class="ctl" style="flex: 1; min-width: 240px" placeholder="固件 / 镜像路径，例如 D:\\build\\app.bin" spellcheck="false" />
      <button class="btn sm primary" :disabled="loading" @click="load">{{ loading ? '读取中…' : '加载' }}</button>
    </div>

    <div class="calc-bar">
      <label class="chk" style="gap: 8px">
        跳转地址
        <input v-model="jumpText" class="ctl mono" style="width: 130px" placeholder="0x08000000" spellcheck="false" />
      </label>
      <button class="btn sm" :disabled="!bytes" @click="jump">跳转</button>
      <label class="chk" style="gap: 8px">
        每行
        <select v-model.number="perLine" class="ctl" style="width: 76px">
          <option :value="8">8 字节</option>
          <option :value="16">16 字节</option>
          <option :value="32">32 字节</option>
        </select>
      </label>
      <label class="chk" style="gap: 8px">
        按
        <select v-model.number="wordSize" class="ctl" style="width: 96px">
          <option :value="1">字节</option>
          <option :value="2">16 位字</option>
          <option :value="4">32 位字</option>
        </select>
      </label>
      <span class="spacer" />
      <button class="btn sm" :disabled="!bytes || pageIndex === 0" @click="prevPage">上一页</button>
      <button class="btn sm" :disabled="!bytes || pageIndex >= pageCount - 1" @click="nextPage">下一页</button>
      <button class="btn sm" :disabled="!rows.length" @click="copyPage">复制本页</button>
    </div>

    <section class="calc-pane" style="min-height: 0">
      <h3>
        {{ fileName || '未加载文件' }}
        <span v-if="bytes" class="crc-note" style="text-transform: none; letter-spacing: 0">
          · {{ total }} 字节 · 第 {{ pageIndex + 1 }} / {{ pageCount }} 页 · 起始 0x{{ offset.toString(16).toUpperCase() }}
        </span>
      </h3>
      <div v-if="bytes" class="codebox" style="flex: 1; min-height: 0; max-height: none">
        <div v-for="r in rows" :key="r.addr" style="white-space: pre">
          <span class="muted">{{ r.addr }}</span>  {{ pad(r.hex, perLine * 3) }}<span v-if="ascii" class="muted">  {{ r.ascii }}</span>
        </div>
      </div>
      <div v-else class="crc-note" style="padding: 40px 0; text-align: center">
        填路径后点「加载」：只读打开，不会修改文件。浏览器预览模式返回 256 字节假数据。
      </div>
      <p class="crc-note">
        地址列是文件内偏移（不是芯片地址）；HEX 记录里的地址需要先转成 BIN 再看。
        「按 16 / 32 位字」把小端字节组合成字显示，方便对照寄存器 dump。
        宿主一次最多读 64 MB，超过会直接报错，可先用固件格式转换裁出需要的段。
      </p>
    </section>
  </div>
</template>
