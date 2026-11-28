<script setup lang="ts">
/**
 * 日志过滤。
 * 关键字或正则筛选日志，支持取反、去重、高亮与结果复制，适合快速定位编译 / 串口日志里的报错。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const SAMPLE = `[12:01:03] boot ok, reset cause 0x04
[12:01:03] sensor init: BMP280 id=0x58
[12:01:04] uart1 baud 115200
[12:01:05] WARN i2c timeout on bus 2, retry 1
[12:01:05] WARN i2c timeout on bus 2, retry 2
[12:01:06] ERROR i2c device 0x76 not responding
[12:01:06] ERROR i2c device 0x76 not responding
[12:01:07] fallback to internal sensor
[12:01:08] loop tick 1000ms, heap 3120 B
[12:01:09] ERROR watchdog reset, pc=0x08004A2C`

const source = ref('')
const pattern = ref('error|timeout')
const useRegex = ref(false)
const ignoreCase = ref(true)
const invert = ref(false)
const dedupe = ref(false)

const LIMIT = 2000

interface Segment {
  text: string
  hit: boolean
}

interface OutRow {
  no: number
  segments: Segment[]
  text: string
}

const compiled = computed(() => {
  const raw = pattern.value.trim()
  if (!raw) return { keywords: [] as string[], regex: null as RegExp | null, error: '' }
  if (useRegex.value) {
    try {
      return { keywords: [], regex: new RegExp(raw, ignoreCase.value ? 'gi' : 'g'), error: '' }
    } catch (e) {
      return { keywords: [], regex: null, error: e instanceof Error ? e.message : String(e) }
    }
  }
  const keywords = raw
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  return { keywords, regex: null, error: '' }
})

function hitRanges(line: string): [number, number][] {
  const { keywords, regex } = compiled.value
  const ranges: [number, number][] = []
  if (regex) {
    regex.lastIndex = 0
    for (const m of line.matchAll(regex)) {
      if (!m[0]) break
      ranges.push([m.index ?? 0, (m.index ?? 0) + m[0].length])
    }
    return ranges
  }
  const haystack = ignoreCase.value ? line.toLowerCase() : line
  for (const kw of keywords) {
    const needle = ignoreCase.value ? kw.toLowerCase() : kw
    let from = 0
    while (needle && from <= haystack.length) {
      const idx = haystack.indexOf(needle, from)
      if (idx < 0) break
      ranges.push([idx, idx + needle.length])
      from = idx + needle.length
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  return ranges
}

function toSegments(line: string, ranges: [number, number][]): Segment[] {
  if (!ranges.length) return [{ text: line, hit: false }]
  const out: Segment[] = []
  let cursor = 0
  for (const [start, end] of ranges) {
    if (start > cursor) out.push({ text: line.slice(cursor, start), hit: false })
    out.push({ text: line.slice(start, end), hit: true })
    cursor = end
  }
  if (cursor < line.length) out.push({ text: line.slice(cursor), hit: false })
  return out
}

const result = computed(() => {
  const lines = source.value.split(/\r?\n/)
  const rows: OutRow[] = []
  const seen = new Set<string>()
  const hasFilter = Boolean(pattern.value.trim()) && !compiled.value.error
  let hits = 0
  let duplicates = 0

  lines.forEach((line, index) => {
    const ranges = hasFilter ? hitRanges(line) : []
    const matched = ranges.length > 0
    if (hasFilter) {
      if (invert.value ? matched : !matched) return
      if (matched) hits++
    }
    if (dedupe.value) {
      const key = line.trim()
      if (seen.has(key)) {
        duplicates++
        return
      }
      seen.add(key)
    }
    rows.push({ no: index + 1, segments: toSegments(line, hasFilter ? ranges : []), text: line })
  })

  return {
    rows: rows.slice(0, LIMIT),
    total: lines.length,
    hits,
    duplicates,
    truncated: rows.length > LIMIT,
    count: rows.length
  }
})

async function copyOut() {
  const text = result.value.rows.map((r) => r.text).join('\n')
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('过滤结果已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function loadSample() {
  source.value = SAMPLE
}

function clearAll() {
  source.value = ''
  pattern.value = ''
}

function sync() {
  host.setStatus(`${result.value.count} 行 / 共 ${result.value.total} 行`)
}

host.onStart(() => {
  host.setRunning(true)
  sync()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止日志过滤', 'info')
})
host.setRunning(true)
source.value = SAMPLE
sync()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <input
        v-model="pattern"
        class="ctl"
        style="flex: 1; min-width: 200px"
        placeholder="关键字，多个用逗号或空格分隔；勾选正则后按正则解析"
        spellcheck="false"
      />
      <label class="chk"><input v-model="useRegex" type="checkbox" />正则</label>
      <label class="chk"><input v-model="ignoreCase" type="checkbox" />忽略大小写</label>
      <label class="chk"><input v-model="invert" type="checkbox" />取反</label>
      <label class="chk"><input v-model="dedupe" type="checkbox" />去重</label>
    </div>

    <div class="calc-bar">
      <button class="btn sm" @click="loadSample">载入示例</button>
      <button class="btn sm" @click="clearAll">清空</button>
      <button class="btn sm primary" :disabled="!result.rows.length" @click="copyOut">复制结果</button>
      <span class="spacer" />
      <span v-if="compiled.error" class="crc-note" style="color: var(--danger)">正则错误：{{ compiled.error }}</span>
      <span class="muted" style="font-size: 11.5px">
        {{ result.count }} 行 / 共 {{ result.total }} 行 · 命中 {{ result.hits }}<span v-if="dedupe"> · 去重 {{ result.duplicates }}</span>
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>原始日志</h3>
        <textarea v-model="source" class="calc-input" spellcheck="false" placeholder="粘贴编译输出、串口日志或 trace…" />
        <p class="crc-note" style="white-space: pre-line">
          关键字模式下支持多个词，任一词命中即保留；勾选「正则」后整段按 JavaScript 正则解释，
          例如 ^ERROR | timeout\d+ 。
          「取反」保留不含关键字的行，适合先剔掉刷屏的调试打印；「去重」按整行文本去重，保留首次出现。
          结果最多显示 {{ LIMIT }} 行，复制时给的是过滤后的纯文本。
        </p>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>过滤结果</h3>
        <div class="log-box">
          <div v-for="r in result.rows" :key="r.no" class="log-row">
            <span class="log-no">{{ r.no }}</span>
            <span class="log-text"><span
              v-for="(seg, i) in r.segments"
              :key="i"
              :class="{ hit: seg.hit }"
            >{{ seg.text }}</span></span>
          </div>
          <div v-if="!result.rows.length" class="crc-note" style="padding: 30px 0; text-align: center">
            {{ source ? '没有匹配的行' : '贴日志进来，或点「载入示例」' }}
          </div>
        </div>
        <p v-if="result.truncated" class="crc-note">结果超过 {{ LIMIT }} 行，只显示前 {{ LIMIT }} 行；复制时会包含全部命中行。</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.log-box {
  flex: 1; min-height: 0; overflow: auto;
  background: var(--bg); border: 1px solid var(--line); border-radius: var(--r);
  padding: 8px 10px; font: 400 12px/1.65 var(--mono);
}
.log-row { display: flex; gap: 10px; white-space: pre-wrap; word-break: break-all; }
.log-no { flex: none; width: 42px; text-align: right; color: var(--muted-2); user-select: none; }
.log-text { flex: 1; min-width: 0; }
.hit { background: var(--accent-dim); color: var(--accent); border-radius: 3px; }
</style>
