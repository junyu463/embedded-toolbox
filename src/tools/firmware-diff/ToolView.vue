<script setup lang="ts">
/**
 * 固件比对与校验：两版镜像的 MD5 / CRC 对照、逐字节差异区间、版本字段提取。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex } from '@/core/hex'
import { diffBytes, extractStrings, summarize, versionFields } from './diff'

interface Loaded {
  name: string
  bytes: Uint8Array
}

const host = useToolHost()
const ui = useUiStore()
const files = host.files

const pathA = ref('D:\\firmware\\v1\\app.bin')
const pathB = ref('D:\\firmware\\v2\\app.bin')
const fileA = ref<Loaded | null>(null)
const fileB = ref<Loaded | null>(null)

const sumA = computed(() => (fileA.value ? summarize(fileA.value.bytes) : null))
const sumB = computed(() => (fileB.value ? summarize(fileB.value.bytes) : null))

const diff = computed(() => {
  if (!fileA.value || !fileB.value) return null
  return diffBytes(fileA.value.bytes, fileB.value.bytes)
})

const identical = computed(() => Boolean(sumA.value && sumB.value && sumA.value.md5 === sumB.value.md5))
const diffRatio = computed(() => {
  if (!diff.value || !fileA.value || !fileB.value) return '—'
  const span = Math.min(fileA.value.bytes.length, fileB.value.bytes.length) || 1
  return `${((diff.value.total / span) * 100).toFixed(3)} %`
})

const headB = computed(() => {
  if (!fileB.value) return ''
  return formatHex(fileB.value.bytes.subarray(0, 64))
})

const strings = computed(() => {
  const src = fileB.value ?? fileA.value
  if (!src) return []
  return versionFields(extractStrings(src.bytes))
})

function human(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`
  if (n >= 1024) return `${(n / 1024).toFixed(2)} KB`
  return `${n} B`
}

function hex(n: number, width = 8): string {
  return '0x' + n.toString(16).toUpperCase().padStart(width, '0')
}

async function read(slot: 'A' | 'B') {
  if (!files) {
    ui.toast('缺少文件能力')
    return
  }
  const path = slot === 'A' ? pathA.value : pathB.value
  try {
    const blob = await files.read(path)
    const item: Loaded = { name: blob.name, bytes: blob.bytes }
    if (slot === 'A') fileA.value = item
    else fileB.value = item
    host.log(`载入 ${slot}：${blob.name} ${human(blob.size)}`, 'ok')
    host.setStatus(`${slot} ${blob.name}`)
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

function buildDemo(version: string, extraDiffs: boolean): Uint8Array {
  const bytes = new Uint8Array(512)
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 11 + 0x1f) & 0xff
  bytes.set(new TextEncoder().encode(`BOOT ${version} build 2026-11-20`), 0x20)
  if (extraDiffs) {
    bytes[0x100] = 0xaa
    bytes[0x101] = 0xbb
    for (let i = 0x180; i < 0x1a0; i++) bytes[i] = 0x5a
  }
  return bytes
}

function loadDemo() {
  fileA.value = { name: 'demo_v1.bin', bytes: buildDemo('v1.2.0', false) }
  fileB.value = { name: 'demo_v1.2.1.bin', bytes: buildDemo('v1.2.1', true) }
  host.log('已载入示例镜像（两版差异 3 处）', 'ok')
}

async function copy(text: string, tip: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast(tip)
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <span class="muted" style="font-size: 11.5px">A</span>
      <input v-model="pathA" class="ctl mono" style="width: 240px" placeholder="旧版本固件路径" />
      <button class="btn sm" @click="read('A')">读取</button>
      <span class="muted" style="font-size: 11.5px">B</span>
      <input v-model="pathB" class="ctl mono" style="width: 240px" placeholder="新版本固件路径" />
      <button class="btn sm" @click="read('B')">读取</button>
      <button class="btn sm" @click="loadDemo">载入示例</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ identical ? '两版完全一致' : diff ? `差异 ${diff.total} B（${diffRatio}）` : '等待载入两个文件' }}
      </span>
    </div>

    <div class="calc-cols" style="grid-template-columns: minmax(300px, 0.9fr) minmax(320px, 1.1fr)">
      <section class="calc-pane">
        <h3>校验值</h3>
        <table class="table">
          <thead>
            <tr>
              <th>项目</th>
              <th>A{{ fileA ? ` · ${fileA.name}` : '' }}</th>
              <th>B{{ fileB ? ` · ${fileB.name}` : '' }}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>大小</td>
              <td class="mono">{{ sumA ? human(sumA.size) : '—' }}</td>
              <td class="mono">{{ sumB ? human(sumB.size) : '—' }}</td>
            </tr>
            <tr>
              <td>CRC-32</td>
              <td class="mono">{{ sumA?.crc32 || '—' }}</td>
              <td class="mono">{{ sumB?.crc32 || '—' }}</td>
            </tr>
            <tr>
              <td>CRC-16/MODBUS</td>
              <td class="mono">{{ sumA?.crc16 || '—' }}</td>
              <td class="mono">{{ sumB?.crc16 || '—' }}</td>
            </tr>
            <tr>
              <td>MD5</td>
              <td class="mono" style="word-break: break-all">{{ sumA?.md5 || '—' }}</td>
              <td class="mono" style="word-break: break-all">{{ sumB?.md5 || '—' }}</td>
            </tr>
            <tr>
              <td>首 16 字节</td>
              <td class="mono">{{ sumA?.head || '—' }}</td>
              <td class="mono">{{ sumB?.head || '—' }}</td>
            </tr>
          </tbody>
        </table>

        <div class="readouts">
          <div class="readout"><span>首个差异</span><b>{{ diff && diff.first >= 0 ? hex(diff.first) : '无' }}</b></div>
          <div class="readout"><span>差异区间</span><b>{{ diff ? diff.ranges.length : 0 }}</b></div>
          <div class="readout"><span>长度差</span><b>{{ diff ? `${diff.extra} B` : '—' }}</b></div>
        </div>

        <p class="crc-note">
          逐字节比较时以较短的一方为准，长度差单独列出。MD5 与 CRC 均为纯前端计算，
          不依赖外部命令；两个文件完全一致时两者 MD5 相同。
        </p>
      </section>

      <section class="calc-pane">
        <h3>差异区间</h3>
        <pre class="codebox" style="max-height: 168px">{{ diff
          ? (diff.ranges.length
            ? diff.ranges.map((r) => `${'0x' + r.start.toString(16).toUpperCase().padStart(8, '0')}  ${'0x' + r.end.toString(16).toUpperCase().padStart(8, '0')}  ${r.count} B`).join('\n') + (diff.truncated ? '\n… 区间过多，仅显示前 200 段' : '')
            : '两版内容一致')
          : '载入两个文件后显示' }}</pre>

        <h3>版本 / 编译信息</h3>
        <table v-if="strings.length" class="table">
          <thead>
            <tr>
              <th>偏移</th>
              <th>内容</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in strings.slice(0, 24)" :key="s.offset">
              <td class="mono">{{ hex(s.offset) }}</td>
              <td class="mono">{{ s.text }}</td>
              <td style="text-align: right">
                <button class="btn sm" @click="copy(s.text, '已复制')">复制</button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else class="crc-note">
          未在镜像中找到版本号或编译时间，说明固件里没有留可读字符串。
          可用固件格式转换工具查看完整段分布。
        </p>

        <div style="display: flex; gap: 8px">
          <button class="btn sm" :disabled="!sumA" @click="copy(sumA?.md5 || '', '已复制 A 的 MD5')">复制 A MD5</button>
          <button class="btn sm" :disabled="!sumB" @click="copy(sumB?.md5 || '', '已复制 B 的 MD5')">复制 B MD5</button>
          <button
            class="btn sm"
            :disabled="!fileB"
            @click="copy(headB, '已复制 B 的前 64 字节')"
          >
            复制 B 头部
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
