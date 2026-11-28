<script setup lang="ts">
/**
 * BOM 整理。
 * 粘贴 Excel / WPS 导出的清单，按「型号 + 封装」合并位号、汇总数量与成本，导出 CSV。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const raw = ref('')

const SAMPLE = `位号	型号	封装	数量	单价
R1 R2 R3 R4	10k 1%	0603	4	0.008
R5 R6	4.7k	0603	2	0.008
C1 C2	C 100nF 50V	0603	2	0.012
C3 C4 C5	10uF 16V	0805	3	0.05
U1	STM32F103C8T6	LQFP-48	1	6.8
U2	AMS1117-3.3	SOT-223	1	0.35
Y1	8MHz	3225	1	0.6
D1	D1 1N4148W	SOD-123	1	0.02`

const ALIASES: Record<string, string[]> = {
  ref: ['位号', '元件位号', '参考编号', '编号', 'ref', 'refs', 'reference', 'designator', 'designators'],
  name: ['型号', '规格', '值', '器件', '名称', '物料', 'part', 'value', 'mpn', 'description', 'comment'],
  pkg: ['封装', 'footprint', 'package', 'case'],
  qty: ['数量', '用量', 'qty', 'quantity', 'count', 'pcs'],
  price: ['单价', '价格', 'price', 'cost', 'unit price']
}

interface Row {
  refs: string[]
  name: string
  pkg: string
  qty: number
  price: number
}

function splitLine(line: string): string[] {
  if (line.includes('\t')) return line.split('\t').map((s) => s.trim())
  if (line.includes(',')) return line.split(',').map((s) => s.trim())
  if (line.includes(';')) return line.split(';').map((s) => s.trim())
  if (/\s{2,}/.test(line)) return line.split(/\s{2,}/).map((s) => s.trim())
  return line.split(/\s+/).map((s) => s.trim())
}

function toNumber(text: string): number {
  const cleaned = text.replace(/[^\d.-]/g, '')
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

function splitRefs(text: string): string[] {
  return text
    .split(/[,，;；\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

const parsed = computed(() => {
  const lines = raw.value.split(/\r?\n/).filter((l) => l.trim())
  if (!lines.length) return { rows: [] as Row[], skipped: 0, hasHeader: false }

  const first = splitLine(lines[0]).map((s) => s.toLowerCase())
  const map: Record<string, number> = {}
  first.forEach((cell, i) => {
    for (const [key, list] of Object.entries(ALIASES)) {
      if (map[key] === undefined && list.includes(cell)) map[key] = i
    }
  })

  const hasHeader = map.ref !== undefined || (map.name !== undefined && map.qty !== undefined)
  const body = hasHeader ? lines.slice(1) : lines
  const col = hasHeader
    ? map
    : { ref: 0, name: 1, pkg: 2, qty: 3, price: 4 }

  const groups = new Map<string, Row>()
  let skipped = 0

  for (const line of body) {
    const cells = splitLine(line)
    const name = (col.name !== undefined ? cells[col.name] : '')?.trim() ?? ''
    const pkg = (col.pkg !== undefined ? cells[col.pkg] : '')?.trim() ?? ''
    const refs = splitRefs((col.ref !== undefined ? cells[col.ref] : '') ?? '')
    const qty = col.qty !== undefined ? toNumber(cells[col.qty] ?? '') : 0
    const price = col.price !== undefined ? toNumber(cells[col.price] ?? '') : 0

    if (!name && !refs.length) {
      skipped++
      continue
    }

    const key = `${name.toUpperCase()}|${pkg.toUpperCase()}`
    const hit = groups.get(key)
    if (hit) {
      for (const r of refs) if (!hit.refs.includes(r)) hit.refs.push(r)
      hit.qty += qty
      if (!hit.price && price) hit.price = price
    } else {
      groups.set(key, { refs: [...refs], name, pkg, qty, price })
    }
  }

  // 有位号时以位号个数为准，避免原表数量与位号不一致
  const rows = Array.from(groups.values()).map((r) => ({
    ...r,
    qty: r.refs.length ? Math.max(r.refs.length, r.qty) : r.qty
  }))

  return { rows, skipped, hasHeader }
})

const summary = computed(() => {
  const rows = parsed.value.rows
  return {
    kinds: rows.length,
    total: rows.reduce((s, r) => s + r.qty, 0),
    cost: rows.reduce((s, r) => s + r.qty * r.price, 0),
    missingPrice: rows.filter((r) => !r.price).length
  }
})

function csvCell(text: string): string {
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function toCsv(): string {
  const head = ['位号', '型号', '封装', '数量', '单价', '小计']
  const body = parsed.value.rows.map((r) => [
    r.refs.join(' '),
    r.name,
    r.pkg,
    String(r.qty),
    r.price ? r.price.toFixed(3) : '',
    (r.qty * r.price).toFixed(3)
  ])
  const tail = ['', '合计', '', String(summary.value.total), '', summary.value.cost.toFixed(3)]
  return [head, ...body, tail].map((cells) => cells.map(csvCell).join(',')).join('\r\n')
}

async function copyCsv() {
  if (!parsed.value.rows.length) {
    ui.toast('还没有可导出的内容')
    return
  }
  try {
    await navigator.clipboard.writeText(toCsv())
    ui.toast('CSV 已复制，粘进 Excel 另存为 xlsx')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function loadSample() {
  raw.value = SAMPLE
}

function clearAll() {
  raw.value = ''
}

function sync() {
  host.setStatus(`${summary.value.kinds} 种 / ${summary.value.total} 个 · ¥${summary.value.cost.toFixed(2)}`)
}

host.onStart(() => {
  host.setRunning(true)
  sync()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止 BOM 整理', 'info')
})
host.setRunning(true)
raw.value = SAMPLE
sync()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm" @click="loadSample">载入示例</button>
      <button class="btn sm" @click="clearAll">清空</button>
      <button class="btn sm primary" :disabled="!parsed.rows.length" @click="copyCsv">复制 CSV</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ summary.kinds }} 种 · {{ summary.total }} 个 · 合计 ¥{{ summary.cost.toFixed(2) }}
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>粘贴清单（Tab / 逗号 / 分号分隔）</h3>
        <textarea
          v-model="raw"
          class="calc-input"
          spellcheck="false"
          placeholder="位号  型号  封装  数量  单价"
        />
        <p class="crc-note" style="white-space: pre-line">
          直接从 Excel / WPS 复制整块粘贴即可，Tab 分隔能正确识别。
          有表头时按表头名字对列（位号 / 型号 / 规格 / 封装 / 数量 / 单价，同义词已内置）；没有表头时按「位号、型号、封装、数量、单价」顺序取列。
          同型号 + 同封装的行会合并，位号拼在一起，数量按位号个数修正。
          {{ parsed.hasHeader ? '当前识别到表头。' : '当前按无表头处理。' }}
          <span v-if="parsed.skipped">跳过 {{ parsed.skipped }} 行空行或无效行。</span>
        </p>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>整理结果</h3>
        <div style="flex: 1; min-height: 0; overflow: auto">
          <table class="table">
            <thead>
              <tr>
                <th style="width: 30%">位号</th>
                <th>型号</th>
                <th style="width: 90px">封装</th>
                <th style="width: 54px">数量</th>
                <th style="width: 76px">单价</th>
                <th style="width: 84px">小计</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in parsed.rows" :key="r.name + r.pkg">
                <td class="mono" style="word-break: break-all">{{ r.refs.join(' ') || '—' }}</td>
                <td class="mono">{{ r.name }}</td>
                <td class="mono">{{ r.pkg || '—' }}</td>
                <td class="mono">{{ r.qty }}</td>
                <td class="mono">{{ r.price ? r.price.toFixed(3) : '—' }}</td>
                <td class="mono">{{ (r.qty * r.price).toFixed(3) }}</td>
              </tr>
              <tr v-if="!parsed.rows.length">
                <td colspan="6" class="crc-note">还没有内容，粘贴一段清单或点「载入示例」</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="readouts" style="margin-top: 0">
          <div class="readout"><span>种类</span><b>{{ summary.kinds }}</b></div>
          <div class="readout"><span>总数量</span><b>{{ summary.total }}</b></div>
          <div class="readout"><span>成本合计</span><b>¥{{ summary.cost.toFixed(2) }}</b></div>
          <div class="readout"><span>缺单价</span><b>{{ summary.missingPrice }}</b></div>
        </div>
        <p class="crc-note">
          「复制 CSV」得到的是标准逗号分隔文本，粘到 Excel 后用「数据 → 分列」或直接另存为 xlsx。
          成本只按单价 × 数量算，未含贴片费、税费与损耗，量产报价请额外加 3%–5% 损耗。
        </p>
      </section>
    </div>
  </div>
</template>
