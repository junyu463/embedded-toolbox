<script setup lang="ts">
/**
 * 帧构造器。
 * 按字段拼装二进制帧：整数按字节序写入，HEX / ASCII 原样追加，
 * 长度字段与 CRC 字段自动按已生成内容计算，输出可直接粘进代码或串口工具。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex, parseBytes } from '@/core/hex'
import { CRC_PRESETS, crcCompute } from '@/tools/crc-calc/crc'

type FieldKind = 'u8' | 'u16' | 'u32' | 'hex' | 'ascii' | 'len8' | 'len16' | 'crc16' | 'crc32'

interface Field {
  id: number
  name: string
  kind: FieldKind
  value: string
  le: boolean
}

const KINDS: { value: FieldKind; label: string }[] = [
  { value: 'u8', label: 'u8 无符号' },
  { value: 'u16', label: 'u16 无符号' },
  { value: 'u32', label: 'u32 无符号' },
  { value: 'hex', label: 'HEX 原始字节' },
  { value: 'ascii', label: 'ASCII 文本' },
  { value: 'len8', label: '长度 u8（自动）' },
  { value: 'len16', label: '长度 u16（自动）' },
  { value: 'crc16', label: 'CRC-16/MODBUS（自动）' },
  { value: 'crc32', label: 'CRC-32（自动）' }
]

const AUTO: FieldKind[] = ['len8', 'len16', 'crc16', 'crc32']
const WIDE: FieldKind[] = ['u16', 'u32', 'len16', 'crc16', 'crc32']

const host = useToolHost()
const ui = useUiStore()

const CRC16 = CRC_PRESETS.find((p) => p.name.startsWith('CRC-16/MODBUS'))!
const CRC32 = CRC_PRESETS.find((p) => p.name.startsWith('CRC-32（'))!

let seq = 0
const fields = ref<Field[]>([])
const live = ref(true)

function field(name: string, kind: FieldKind, value = '', le = true): Field {
  return { id: ++seq, name, kind, value, le }
}

function loadModbus() {
  fields.value = [
    field('从站地址', 'u8', '0x01'),
    field('功能码', 'u8', '0x03'),
    field('起始地址', 'u16', '0x0000', false),
    field('寄存器数量', 'u16', '0x000A', false),
    field('CRC', 'crc16')
  ]
}

function loadCustom() {
  fields.value = [
    field('帧头', 'hex', 'AA 55'),
    field('长度', 'len16', '', true),
    field('命令', 'u8', '0x01'),
    field('载荷', 'hex', '00 01 02 03'),
    field('CRC', 'crc16')
  ]
}

function parseNumber(text: string): number {
  const t = text.trim()
  if (!t) throw new Error('数值为空')
  const n = /^0x/i.test(t) ? Number.parseInt(t.slice(2), 16) : Number(t)
  if (Number.isNaN(n)) throw new Error(`无法解析数值「${t}」`)
  return n
}

const built = computed(() => {
  const out: number[] = []
  const push16 = (v: number, le: boolean) => {
    const n = v & 0xffff
    if (le) out.push(n & 0xff, (n >> 8) & 0xff)
    else out.push((n >> 8) & 0xff, n & 0xff)
  }
  const push32 = (v: number, le: boolean) => {
    const n = v >>> 0
    const b = [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]
    if (le) b.reverse()
    out.push(...b)
  }

  try {
    for (const f of fields.value) {
      switch (f.kind) {
        case 'u8':
          out.push(parseNumber(f.value) & 0xff)
          break
        case 'u16':
          push16(parseNumber(f.value), f.le)
          break
        case 'u32':
          push32(parseNumber(f.value), f.le)
          break
        case 'hex': {
          const { bytes, error } = parseBytes(f.value, 'hex')
          if (error) throw new Error(`${f.name || 'HEX 字段'}：${error}`)
          out.push(...bytes)
          break
        }
        case 'ascii':
          out.push(...new TextEncoder().encode(f.value))
          break
        case 'len8':
          out.push(out.length & 0xff)
          break
        case 'len16':
          push16(out.length, f.le)
          break
        case 'crc16':
          push16(crcCompute(new Uint8Array(out), CRC16), f.le)
          break
        case 'crc32':
          push32(crcCompute(new Uint8Array(out), CRC32), f.le)
          break
      }
    }
    return { bytes: new Uint8Array(out), error: '' }
  } catch (e) {
    return { bytes: new Uint8Array(), error: e instanceof Error ? e.message : String(e) }
  }
})

const preview = computed(() => formatHex(built.value.bytes))

function addField() {
  fields.value = [...fields.value, field('字段', 'u8', '0x00')]
}

function removeField(id: number) {
  fields.value = fields.value.filter((f) => f.id !== id)
}

function moveField(index: number, delta: number) {
  const next = [...fields.value]
  const target = index + delta
  if (target < 0 || target >= next.length) return
  ;[next[index], next[target]] = [next[target], next[index]]
  fields.value = next
}

function isAuto(kind: FieldKind): boolean {
  return AUTO.includes(kind)
}

function isWide(kind: FieldKind): boolean {
  return WIDE.includes(kind)
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制到剪贴板')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function compute() {
  live.value = true
  host.setStatus(`${built.value.bytes.length} 字节${built.value.error ? ' · 有错误' : ''}`)
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})

host.onStop(() => {
  host.setRunning(false)
  live.value = false
})

host.setRunning(true)
loadModbus()
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm" @click="loadModbus">Modbus 读寄存器</button>
      <button class="btn sm" @click="loadCustom">自定义帧</button>
      <button class="btn sm" @click="addField">添加字段</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ built.error || `${built.bytes.length} 字节` }}
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>字段</h3>
        <table class="table">
          <thead>
            <tr>
              <th style="width: 22%">名称</th>
              <th style="width: 30%">类型</th>
              <th>值</th>
              <th style="width: 16%">字节序</th>
              <th style="width: 62px">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(f, i) in fields" :key="f.id">
              <td><input v-model="f.name" class="cell" spellcheck="false" /></td>
              <td>
                <select v-model="f.kind" class="cell">
                  <option v-for="k in KINDS" :key="k.value" :value="k.value">{{ k.label }}</option>
                </select>
              </td>
              <td>
                <input
                  v-model="f.value"
                  class="cell mono"
                  spellcheck="false"
                  :disabled="isAuto(f.kind)"
                  :placeholder="isAuto(f.kind) ? '自动计算' : '0x00'"
                />
              </td>
              <td>
                <select v-model="f.le" class="cell" :disabled="!isWide(f.kind)" :aria-label="`${f.name} 字节序`">
                  <option :value="true">小端</option>
                  <option :value="false">大端</option>
                </select>
              </td>
              <td style="white-space: nowrap">
                <button class="row-btn" aria-label="上移" @click="moveField(i, -1)">↑</button>
                <button class="row-btn" aria-label="下移" @click="moveField(i, 1)">↓</button>
                <button class="row-btn" aria-label="删除" @click="removeField(f.id)">×</button>
              </td>
            </tr>
            <tr v-if="!fields.length">
              <td colspan="5" class="crc-note">还没有字段，点上方「添加字段」或载入预设</td>
            </tr>
          </tbody>
        </table>
        <p class="crc-note">
          长度字段取「当前已生成字节数」（不含自身）；CRC-16 为 Modbus 参数（初值 0xFFFF、反射），
          默认按小端追加。数值支持 0x 前缀与十进制。
        </p>
      </section>

      <section class="calc-pane">
        <h3>帧预览</h3>
        <pre class="codebox" style="max-height: none; flex: 1">{{ preview || '—' }}</pre>
        <div class="readouts">
          <div class="readout"><span>字节数</span><b>{{ built.bytes.length }}</b></div>
          <div class="readout"><span>状态</span><b>{{ built.error ? '有错误' : '就绪' }}</b></div>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap">
          <button class="btn sm primary" :disabled="!preview" @click="copy(preview)">复制 HEX</button>
          <button class="btn sm" :disabled="!preview" @click="copy('{ ' + Array.from(built.bytes, (b) => '0x' + b.toString(16).padStart(2, '0').toUpperCase()).join(', ') + ' }')">
            复制 C 数组
          </button>
        </div>
        <p v-if="built.error" class="crc-check" data-ok="false">{{ built.error }}</p>
      </section>
    </div>
  </div>
</template>
