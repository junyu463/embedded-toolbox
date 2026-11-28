<script setup lang="ts">
/**
 * 汉字转 OLED 字模。
 * 用 Canvas 把文字渲染成点阵，按 SSD1306 页格式输出；支持导入字体、调整字号与字格大小。
 */
import { computed, nextTick, ref, watch } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const SYSTEM_FONTS = [
  { label: '黑体 SimHei', value: 'SimHei' },
  { label: '宋体 SimSun', value: 'SimSun' },
  { label: '微软雅黑', value: 'Microsoft YaHei' },
  { label: '楷体 KaiTi', value: 'KaiTi' },
  { label: '仿宋 FangSong', value: 'FangSong' },
  { label: '等线 DengXian', value: 'DengXian' },
  { label: 'Consolas（英文）', value: 'Consolas' }
]

const text = ref('你好')
const family = ref('SimHei')
const customFonts = ref<{ label: string; value: string }[]>([])
const fontPath = ref('')
const fontSize = ref(16)
const cellW = ref(16)
const cellH = ref(16)
const offsetY = ref(0)
const threshold = ref(128)
const invert = ref(false)
const busy = ref(false)
const preview = ref<HTMLCanvasElement | null>(null)

interface CharData {
  ch: string
  code: string
  matrix: boolean[][]
  bytes: number[]
}

const chars = computed(() => Array.from(text.value).slice(0, 32))
const cols = computed(() => clamp(cellW.value, 4, 64))
const rowsCount = computed(() => clamp(cellH.value, 4, 64))
const bytesPerChar = computed(() => cols.value * Math.ceil(rowsCount.value / 8))
const results = ref<CharData[]>([])

const allOptions = computed(() => [...SYSTEM_FONTS, ...customFonts.value])

const codeOutput = computed(() => {
  if (!results.value.length) return ''
  const blocks = results.value.map((item) => {
    const { ch, code, bytes } = item
    const lines: string[] = []
    for (let i = 0; i < bytes.length; i += 16) {
      const chunk = bytes.slice(i, i + 16).map((b) => `0x${b.toString(16).padStart(2, '0').toUpperCase()}`)
      lines.push('    ' + chunk.join(', ') + ',')
    }
    const unicode = code ? ` U+${code}` : ''
    return `/* '${ch}'${unicode}  ${cols.value}x${rowsCount.value} · ${bytes.length} 字节 */\nconst uint8_t han_${code || 'x'}[${bytes.length}] = {\n${lines.join('\n')}\n};`
  })
  return `/* 字体：${family.value}，字号 ${fontSize.value}px，SSD1306 页格式（纵向取位，bit0 在上） */\n\n` + blocks.join('\n\n')
})

function clamp(value: number, min: number, max: number): number {
  const n = Math.round(Number(value) || 0)
  return Math.min(max, Math.max(min, n))
}

function pack(matrix: boolean[][], w: number, h: number): number[] {
  const pages = Math.ceil(h / 8)
  const out: number[] = []
  for (let page = 0; page < pages; page++) {
    for (let x = 0; x < w; x++) {
      let value = 0
      for (let bit = 0; bit < 8; bit++) {
        const y = page * 8 + bit
        if (y < h && matrix[y][x]) value |= 1 << bit
      }
      out.push(value)
    }
  }
  return out
}

function render() {
  const w = cols.value
  const h = rowsCount.value
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const list: CharData[] = []
  for (const ch of chars.value) {
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffffff'
    ctx.font = `${Math.max(4, Math.round(fontSize.value))}px "${family.value}"`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(ch, w / 2, h / 2 + offsetY.value)

    const pixels = ctx.getImageData(0, 0, w, h).data
    const matrix: boolean[][] = []
    for (let y = 0; y < h; y++) {
      const row: boolean[] = []
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const lum = pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114
        const on = lum >= threshold.value
        row.push(invert.value ? !on : on)
      }
      matrix.push(row)
    }
    const codePoint = ch.codePointAt(0)
    list.push({
      ch,
      code: codePoint ? codePoint.toString(16).toUpperCase().padStart(4, '0') : '',
      matrix,
      bytes: pack(matrix, w, h)
    })
  }
  results.value = list
  void nextTick(drawPreview)
  host.setStatus(`${list.length} 个字 · 每字 ${bytesPerChar.value} 字节`)
}

function drawPreview() {
  const canvas = preview.value
  if (!canvas || !results.value.length) return
  const w = cols.value
  const h = rowsCount.value
  const gap = 6
  const totalW = results.value.length * (w + gap) - gap
  const scaleFactor = Math.max(1, Math.min(6, Math.floor(640 / Math.max(1, totalW))))
  canvas.width = totalW * scaleFactor
  canvas.height = h * scaleFactor
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#0b0c0e'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#c6f24d'
  results.value.forEach((item, index) => {
    const offsetX = index * (w + gap)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (item.matrix[y][x]) {
          ctx.fillRect((offsetX + x) * scaleFactor, y * scaleFactor, scaleFactor, scaleFactor)
        }
      }
    }
  })
}

async function importFont() {
  if (!host.files) {
    host.log('缺少 filesystem 权限，无法读取字体文件', 'error')
    return
  }
  const target = fontPath.value.trim()
  if (!target) {
    ui.toast('请填写字体文件路径（.ttf / .otf）')
    return
  }
  busy.value = true
  try {
    const blob = await host.files.read(target)
    const name = `etb-${Date.now().toString(36)}`
    const face = new FontFace(name, blob.bytes.slice().buffer)
    await face.load()
    document.fonts.add(face)
    customFonts.value = [...customFonts.value, { label: `${blob.name}（导入）`, value: name }]
    family.value = name
    render()
    host.log(`字体已导入：${blob.name}`, 'ok')
    ui.toast('字体已导入')
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    host.log(`导入字体失败：${message}`, 'error')
    ui.toast('导入失败，确认是 ttf / otf 字体文件')
  } finally {
    busy.value = false
  }
}

async function copyAll() {
  if (!codeOutput.value) {
    ui.toast('还没有可复制的字模')
    return
  }
  try {
    await navigator.clipboard.writeText(codeOutput.value)
    ui.toast('字模已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

watch([text, family, fontSize, cellW, cellH, offsetY, threshold, invert], () => render())

host.onStart(() => {
  host.setRunning(true)
  render()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止取字模', 'info')
})
host.setRunning(true)
render()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <input v-model="text" class="ctl" style="flex: 1; min-width: 200px" placeholder="要取模的文字，最多 32 个字" />
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ results.length }} 个字 · 每字 {{ bytesPerChar }} 字节</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>字体与字格</h3>
        <div class="calc-params">
          <label>
            字体
            <select v-model="family" class="ctl">
              <option v-for="f in allOptions" :key="f.value" :value="f.value">{{ f.label }}</option>
            </select>
          </label>
          <label>字号 (px)<input v-model.number="fontSize" type="number" min="4" max="64" step="1" /></label>
          <label>字宽 (px)<input v-model.number="cellW" type="number" min="4" max="64" step="1" /></label>
          <label>字高 (px)<input v-model.number="cellH" type="number" min="4" max="64" step="1" /></label>
          <label>垂直微调 (px)<input v-model.number="offsetY" type="number" min="-8" max="8" step="1" /></label>
          <label>二值化阈值<input v-model.number="threshold" type="range" min="1" max="254" /></label>
        </div>
        <label class="chk"><input v-model="invert" type="checkbox" />反色（黑底白字 → 白底黑字）</label>
        <div class="calc-bar">
          <input v-model="fontPath" class="ctl" style="flex: 1; min-width: 140px" placeholder="字体路径 .ttf / .otf" spellcheck="false" />
          <button class="btn sm" :disabled="busy" @click="importFont">{{ busy ? '导入中…' : '导入字体' }}</button>
        </div>
        <p class="crc-note" style="white-space: pre-line">
          字格比字号大出 1–2 px 更好看：16 px 字号配 16×16 字格最常用，12 px 字号配 12×12。
          文字偏上或偏下时用「垂直微调」修，不要改字高。
          导入的字体只在本机内存里注册，重启软件后需要重新导入。
        </p>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>点阵预览</h3>
        <div style="display: grid; place-items: center; padding: 6px 0; overflow: auto">
          <canvas ref="preview" style="max-width: 100%; border: 1px solid var(--line); border-radius: 6px; image-rendering: pixelated" />
        </div>
        <div class="calc-bar" style="margin-top: auto">
          <button class="btn sm primary" :disabled="!codeOutput" @click="copyAll">复制全部字模</button>
          <span class="spacer" />
          <span class="crc-note">每个字一个 C 数组，变量名带 Unicode 码位，方便按字查表</span>
        </div>
        <div class="codebox" style="flex: 1; min-height: 0; max-height: none">{{ codeOutput || '// 尚无数据' }}</div>
      </section>
    </div>
  </div>
</template>
