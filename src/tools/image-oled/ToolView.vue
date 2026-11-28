<script setup lang="ts">
/**
 * 图片转 OLED 字模。
 * 把图片缩放到指定 M×N 像素、二值化后按 SSD1306 页格式打包成 C 数组。
 */
import { computed, nextTick, ref, watch } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const path = ref('')
const fileName = ref('')
const width = ref(128)
const height = ref(64)
const threshold = ref(128)
const invert = ref(false)
const busy = ref(false)
const matrix = ref<boolean[][] | null>(null)
const preview = ref<HTMLCanvasElement | null>(null)

let source: HTMLCanvasElement | null = null

const size = computed(() => {
  const w = clamp(width.value, 8, 256)
  const h = clamp(height.value, 8, 128)
  return { w, h, pages: Math.ceil(h / 8), bytes: w * Math.ceil(h / 8) }
})

const scale = computed(() => Math.max(1, Math.min(8, Math.floor(420 / size.value.w))))

const litCount = computed(() => {
  if (!matrix.value) return 0
  let n = 0
  for (const row of matrix.value) for (const on of row) if (on) n++
  return n
})

const bytes = computed<number[]>(() => {
  const data = matrix.value
  if (!data) return []
  const { w, h, pages } = size.value
  const out: number[] = []
  for (let page = 0; page < pages; page++) {
    for (let x = 0; x < w; x++) {
      let value = 0
      for (let bit = 0; bit < 8; bit++) {
        const y = page * 8 + bit
        if (y < h && data[y][x]) value |= 1 << bit
      }
      out.push(value)
    }
  }
  return out
})

const cArray = computed(() => {
  const data = bytes.value
  if (!data.length) return ''
  const { w, h } = size.value
  const lines: string[] = []
  for (let i = 0; i < data.length; i += 16) {
    const chunk = data.slice(i, i + 16).map((b) => `0x${b.toString(16).padStart(2, '0').toUpperCase()}`)
    lines.push('    ' + chunk.join(', ') + ',')
  }
  return `/* ${w}x${h} · ${data.length} 字节 · SSD1306 页格式（每 8 行一页，纵向取位，bit0 在上） */\nconst uint8_t img_${w}x${h}[${data.length}] = {\n${lines.join('\n')}\n};`
})

function clamp(value: number, min: number, max: number): number {
  const n = Math.round(Number(value) || 0)
  return Math.min(max, Math.max(min, n))
}

function rebuild() {
  if (!source) return
  const { w, h } = size.value
  const tmp = document.createElement('canvas')
  tmp.width = w
  tmp.height = h
  const ctx = tmp.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = true
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(source, 0, 0, w, h)
  const pixels = ctx.getImageData(0, 0, w, h).data
  const rows: boolean[][] = []
  for (let y = 0; y < h; y++) {
    const row: boolean[] = []
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const lum = pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114
      const on = lum >= threshold.value
      row.push(invert.value ? !on : on)
    }
    rows.push(row)
  }
  matrix.value = rows
  void nextTick(drawPreview)
}

function drawPreview() {
  const canvas = preview.value
  const data = matrix.value
  if (!canvas || !data) return
  const { w, h } = size.value
  const scaleFactor = scale.value
  canvas.width = w * scaleFactor
  canvas.height = h * scaleFactor
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#0b0c0e'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#c6f24d'
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[y][x]) ctx.fillRect(x * scaleFactor, y * scaleFactor, scaleFactor, scaleFactor)
    }
  }
}

async function useCanvas(canvas: HTMLCanvasElement, name: string) {
  source = canvas
  fileName.value = name
  rebuild()
  host.setStatus(`${name} · ${size.value.w}×${size.value.h}`)
  host.log(`已载入 ${name}，输出 ${size.value.bytes} 字节`, 'ok')
}

function sample() {
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 80
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 160, 80)
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  ctx.arc(40, 40, 24, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(84, 16, 56, 48)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(40, 40, 12, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = 'bold 18px sans-serif'
  ctx.fillText('ET', 92, 48)
  void useCanvas(canvas, '示例图案')
}

async function load() {
  if (!host.files) {
    host.log('缺少 filesystem 权限，无法读取图片', 'error')
    return
  }
  const target = path.value.trim()
  if (!target) {
    ui.toast('请先填写图片路径')
    return
  }
  busy.value = true
  try {
    const blob = await host.files.read(target)
    const objectUrl = URL.createObjectURL(new Blob([blob.bytes]))
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('图片解码失败，确认是 PNG / JPG / BMP / GIF'))
      img.src = objectUrl
    })
    URL.revokeObjectURL(objectUrl)
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('无法创建画布')
    ctx.drawImage(img, 0, 0)
    await useCanvas(canvas, blob.name)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    host.log(message, 'error')
    ui.toast(message)
    host.setStatus('读取失败')
  } finally {
    busy.value = false
  }
}

async function copyC() {
  if (!cArray.value) {
    ui.toast('还没有可复制的字模')
    return
  }
  try {
    await navigator.clipboard.writeText(cArray.value)
    ui.toast('C 数组已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

watch([width, height, threshold, invert], () => rebuild())

host.onStart(() => {
  host.setRunning(true)
  host.setStatus(`${size.value.w}×${size.value.h} · ${size.value.bytes} 字节`)
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止图片取模', 'info')
})
host.setRunning(true)
host.setStatus(`${size.value.w}×${size.value.h} · ${size.value.bytes} 字节`)
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <input v-model="path" class="ctl" style="flex: 1; min-width: 220px" placeholder="图片路径，例如 D:\\logo.png" spellcheck="false" />
      <button class="btn sm primary" :disabled="busy" @click="load">{{ busy ? '读取中…' : '载入图片' }}</button>
      <button class="btn sm" @click="sample">示例图案</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ size.w }}×{{ size.h }} · {{ size.bytes }} 字节</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>取模参数</h3>
        <div class="calc-params">
          <label>宽度 M (像素)<input v-model.number="width" type="number" min="8" max="256" step="8" /></label>
          <label>高度 N (像素)<input v-model.number="height" type="number" min="8" max="128" step="8" /></label>
          <label>二值化阈值<input v-model.number="threshold" type="range" min="1" max="254" /></label>
          <label>阈值数值<input v-model.number="threshold" type="number" min="1" max="254" /></label>
        </div>
        <label class="chk"><input v-model="invert" type="checkbox" />反色（黑底白图变成白底黑图）</label>
        <div class="readouts" style="margin-top: 0">
          <div class="readout"><span>字节数</span><b>{{ size.bytes }}</b></div>
          <div class="readout"><span>页数</span><b>{{ size.pages }}</b></div>
          <div class="readout"><span>点亮像素</span><b>{{ litCount }}</b></div>
        </div>
        <p class="crc-note" style="white-space: pre-line">
          按 SSD1306 页格式打包：每 8 行一页，同一列 8 个像素纵向装进一个字节，bit0 在最上面。
          屏宽比 M 大时，绘图时把数组按页写到对应列即可；M 不是 8 的倍数也能用，但按页写入时注意最后一列的处理。
        </p>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>取模预览 · {{ fileName || '未载入图片' }}</h3>
        <div style="display: grid; place-items: center; padding: 8px 0">
          <canvas ref="preview" style="max-width: 100%; border: 1px solid var(--line); border-radius: 6px; image-rendering: pixelated" />
          <div v-if="!matrix" class="crc-note" style="padding: 30px 0">填图片路径后点「载入图片」，或先点「示例图案」看效果</div>
        </div>
        <div class="calc-bar" style="margin-top: auto">
          <button class="btn sm primary" :disabled="!cArray" @click="copyC">复制 C 数组</button>
          <span class="spacer" />
          <span class="crc-note">放大 {{ scale }}×，绿色即取模为 1 的点</span>
        </div>
        <div class="codebox" style="max-height: 220px">{{ cArray || '// 尚无数据' }}</div>
      </section>
    </div>
  </div>
</template>
