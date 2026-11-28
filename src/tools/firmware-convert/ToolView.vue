<script setup lang="ts">
/**
 * 固件格式转换：Intel HEX / SREC / 裸 BIN 互转，支持多文件合并、空洞填充与按段切分。
 */
import { computed, ref, watch } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex } from '@/core/hex'
import {
  FORMAT_LABEL,
  exportBin,
  exportIhex,
  exportSrec,
  mergeImages,
  parseImage,
  stats,
  type FwFormat,
  type Segment
} from '@/core/firmware'

interface LoadedItem {
  name: string
  format: FwFormat
  segments: Segment[]
}

const host = useToolHost()
const ui = useUiStore()
const files = host.files

const loaded = ref<LoadedItem[]>([])
const pasted = ref('')
const pasteFormat = ref<'auto' | FwFormat>('auto')
const baseText = ref('0x08000000')
const srcPath = ref('D:\\firmware\\app.hex')

const outFormat = ref<FwFormat>('bin')
const fillText = ref('FF')
const savePath = ref('D:\\firmware\\out.bin')

const EXT: Record<FwFormat, string> = { ihex: 'hex', srec: 'srec', bin: 'bin' }

const base = computed(() => {
  const v = Number(baseText.value.trim().replace(/^0x/i, '0x').replace(/[^0-9a-fA-Fx]/g, ''))
  return Number.isFinite(v) ? v : 0x08000000
})

const mergeSegments = computed(() =>
  loaded.value.reduce<Segment[]>((acc, item) => mergeImages(acc, item.segments), [])
)
const info = computed(() => stats(mergeSegments.value))

const fillByte = computed(() => {
  const v = parseInt(fillText.value.replace(/^0x/i, ''), 16)
  return Number.isFinite(v) ? v & 0xff : 0xff
})

const output = computed(() => {
  const segs = mergeSegments.value
  if (!segs.length) return { text: '', bytes: undefined as Uint8Array | undefined, size: 0 }

  if (outFormat.value === 'ihex') {
    const text = exportIhex(segs)
    return { text, bytes: undefined, size: text.length }
  }
  if (outFormat.value === 'srec') {
    const text = exportSrec(segs)
    return { text, bytes: undefined, size: text.length }
  }

  const bin = exportBin(segs, fillByte.value)
  return { text: formatHex(bin.bytes), bytes: bin.bytes, size: bin.bytes.length }
})

const preview = computed(() => {
  const text = output.value.text
  if (!text) return '—'
  return text.length > 4000 ? `${text.slice(0, 4000)}\n… 共 ${text.length} 字符` : text
})

function hex(n: number, width = 8): string {
  return '0x' + n.toString(16).toUpperCase().padStart(width, '0')
}

function human(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`
  if (n >= 1024) return `${(n / 1024).toFixed(2)} KB`
  return `${n} B`
}

function push(name: string, text: string, format: 'auto' | FwFormat): boolean {
  const image = parseImage(text, format, base.value)
  if (!image.segments.length) {
    ui.toast(`${name}：没有解析出数据，检查内容与格式`)
    return false
  }
  loaded.value = [...loaded.value, { name, format: image.format, segments: image.segments }]
  for (const w of image.warnings) host.log(w, 'error')
  host.log(`${name}：${image.segments.length} 段 / ${human(stats(image.segments).total)}`, 'ok')
  return true
}

function parsePasted() {
  if (!pasted.value.trim()) {
    ui.toast('先粘贴 HEX / SREC 内容')
    return
  }
  push('粘贴内容', pasted.value, pasteFormat.value)
}

async function readPath() {
  if (!files) {
    ui.toast('缺少文件能力')
    return
  }
  try {
    const blob = await files.read(srcPath.value)
    push(blob.name, formatHex(blob.bytes), 'bin')
    host.setStatus(`${blob.name} ${human(blob.size)}`)
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

function loadDemo() {
  const sample = new Uint8Array(0x120)
  for (let i = 0; i < sample.length; i++) sample[i] = (i * 3 + 0x40) & 0xff
  sample.set(new TextEncoder().encode('FW v1.0.0'), 0x40)
  const text = exportIhex([{ addr: base.value, data: sample }])
  push('示例固件', text, 'ihex')
}

function remove(index: number) {
  loaded.value = loaded.value.filter((_, i) => i !== index)
}

function clearAll() {
  loaded.value = []
}

async function copy(text: string, tip: string) {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    ui.toast(tip)
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

async function save() {
  if (!files) {
    ui.toast('缺少文件能力')
    return
  }
  const out = output.value
  if (!out.size) {
    ui.toast('没有可导出的数据')
    return
  }
  try {
    const bytes = out.bytes ?? new TextEncoder().encode(out.text)
    const n = await files.write(savePath.value, bytes)
    ui.toast(`已写入 ${savePath.value}（${human(n)}）`)
    host.log(`导出 ${FORMAT_LABEL[outFormat.value]}：${savePath.value}`, 'ok')
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

async function reveal() {
  if (!files) return
  try {
    await files.reveal(savePath.value)
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

async function copySegment(seg: Segment) {
  await copy(formatHex(seg.data), `已复制 ${hex(seg.addr)} 段 HEX`)
}

async function saveSegment(seg: Segment) {
  if (!files) {
    ui.toast('缺少文件能力')
    return
  }
  const dir = savePath.value.replace(/[\\/][^\\/]*$/, '')
  const target = `${dir}\\seg_${seg.addr.toString(16).toUpperCase().padStart(8, '0')}.bin`
  try {
    const n = await files.write(target, seg.data)
    ui.toast(`已写入 ${target}（${human(n)}）`)
  } catch (e) {
    ui.toast(e instanceof Error ? e.message : String(e))
  }
}

// 切换输出格式时同步保存路径的扩展名
watch(outFormat, (next, prev) => {
  const suffix = `.${EXT[prev]}`
  if (savePath.value.toLowerCase().endsWith(suffix)) {
    savePath.value = savePath.value.slice(0, -suffix.length) + `.${EXT[next]}`
  }
})
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="粘贴内容格式">
        <button :aria-pressed="pasteFormat === 'auto'" @click="pasteFormat = 'auto'">自动识别</button>
        <button :aria-pressed="pasteFormat === 'ihex'" @click="pasteFormat = 'ihex'">Intel HEX</button>
        <button :aria-pressed="pasteFormat === 'srec'" @click="pasteFormat = 'srec'">SREC</button>
        <button :aria-pressed="pasteFormat === 'bin'" @click="pasteFormat = 'bin'">BIN / HEX 文本</button>
      </div>
      <label class="chk">
        基址
        <input v-model="baseText" class="ctl mono" style="width: 118px; margin-left: 6px" />
      </label>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ loaded.length }} 个文件 · {{ info.count }} 段 · {{ human(info.total) }}
      </span>
    </div>

    <div class="calc-cols" style="grid-template-columns: minmax(300px, 1fr) minmax(320px, 1.05fr)">
      <section class="calc-pane">
        <h3>输入</h3>
        <textarea
          v-model="pasted"
          class="calc-input"
          spellcheck="false"
          placeholder="粘贴 Intel HEX（:10000000...）、SREC（S3...）或 HEX 字节文本"
        />

        <div class="calc-bar" style="padding: 0">
          <button class="btn sm primary" @click="parsePasted">解析粘贴内容</button>
          <button class="btn sm" @click="loadDemo">载入示例</button>
          <button class="btn sm" :disabled="!loaded.length" @click="clearAll">清空列表</button>
        </div>

        <h3>从文件读取</h3>
        <div class="calc-bar" style="padding: 0; flex-wrap: nowrap">
          <input v-model="srcPath" class="ctl mono" style="flex: 1; min-width: 0" placeholder="D:\firmware\app.bin" />
          <button class="btn sm" @click="readPath">读取</button>
        </div>
        <p class="crc-note">
          BIN 文件按上方基址放入地址空间；HEX / SREC 自带地址。读取多个文件即可合并，
          地址重叠时后载入的覆盖先载入的。
        </p>

        <h3 v-if="loaded.length">已载入</h3>
        <table v-if="loaded.length" class="table">
          <thead>
            <tr>
              <th>文件</th>
              <th>格式</th>
              <th>段</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, i) in loaded" :key="`${item.name}-${i}`">
              <td class="mono">{{ item.name }}</td>
              <td>{{ FORMAT_LABEL[item.format] }}</td>
              <td class="mono">{{ item.segments.length }}</td>
              <td style="text-align: right">
                <button class="btn sm" @click="remove(i)">移除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="calc-pane">
        <h3>导出</h3>
        <div class="calc-bar" style="padding: 0">
          <div class="seg" role="group" aria-label="输出格式">
            <button :aria-pressed="outFormat === 'bin'" @click="outFormat = 'bin'">裸 BIN</button>
            <button :aria-pressed="outFormat === 'ihex'" @click="outFormat = 'ihex'">Intel HEX</button>
            <button :aria-pressed="outFormat === 'srec'" @click="outFormat = 'srec'">SREC</button>
          </div>
          <label v-if="outFormat === 'bin'" class="chk">
            填充
            <input v-model="fillText" class="ctl mono" style="width: 56px; margin-left: 6px" />
          </label>
        </div>

        <pre class="codebox" style="max-height: none; flex: 1">{{ preview }}</pre>

        <div class="calc-bar" style="padding: 0">
          <input v-model="savePath" class="ctl mono" style="flex: 1; min-width: 0" placeholder="保存路径" />
          <button class="btn sm primary" :disabled="!output.size" @click="save">保存</button>
          <button class="btn sm" :disabled="!output.size" @click="copy(output.text, '已复制输出内容')">复制</button>
          <button class="btn sm" @click="reveal">目录</button>
        </div>

        <div class="readouts">
          <div class="readout"><span>段数</span><b>{{ info.count }}</b></div>
          <div class="readout"><span>数据量</span><b>{{ human(info.total) }}</b></div>
          <div class="readout"><span>地址范围</span><b>{{ info.count ? `${hex(info.min)} – ${hex(info.max)}` : '—' }}</b></div>
          <div class="readout"><span>空洞</span><b>{{ human(info.gaps) }}</b></div>
        </div>

        <h3 v-if="mergeSegments.length">按段切分</h3>
        <table v-if="mergeSegments.length" class="table">
          <thead>
            <tr>
              <th>起始地址</th>
              <th>大小</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="seg in mergeSegments" :key="seg.addr">
              <td class="mono">{{ hex(seg.addr) }}</td>
              <td class="mono">{{ human(seg.data.length) }}</td>
              <td style="text-align: right; white-space: nowrap">
                <button class="btn sm" @click="copySegment(seg)">复制</button>
                <button class="btn sm" style="margin-left: 6px" @click="saveSegment(seg)">存段</button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>
