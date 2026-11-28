<script setup lang="ts">
/**
 * 字节序与浮点转换。
 * 十六进制字节 ↔ 整数 / IEEE754 浮点互转，支持大小端，附定点 Q 格式换算。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex, parseBytes } from '@/core/hex'

const host = useToolHost()
const ui = useUiStore()

const hexInput = ref('00 00 80 3F')
const le = ref(true)

const bytes = computed(() => parseBytes(hexInput.value, 'hex'))
const decoded = computed(() => {
  const b = bytes.value.bytes
  if (bytes.value.error || !b.length) return []
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const rows: { label: string; value: string }[] = []
  const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toPrecision(7))
  if (b.length >= 1) {
    rows.push({ label: 'u8', value: String(b[0]) }, { label: 'i8', value: String((b[0] << 24) >> 24) })
  }
  if (b.length >= 2) {
    rows.push({ label: 'u16', value: String(dv.getUint16(0, le.value)) }, { label: 'i16', value: String(dv.getInt16(0, le.value)) })
  }
  if (b.length >= 4) {
    rows.push(
      { label: 'u32', value: String(dv.getUint32(0, le.value)) },
      { label: 'i32', value: String(dv.getInt32(0, le.value)) },
      { label: 'float32', value: num(dv.getFloat32(0, le.value)) }
    )
  }
  if (b.length >= 8) {
    rows.push(
      { label: 'u64', value: String(dv.getBigUint64(0, le.value)) },
      { label: 'i64', value: String(dv.getBigInt64(0, le.value)) },
      { label: 'float64', value: num(dv.getFloat64(0, le.value)) }
    )
  }
  return rows
})

const TYPES = ['u16', 'u32', 'i16', 'i32', 'f32', 'f64'] as const
type NumType = (typeof TYPES)[number]
const numType = ref<NumType>('f32')
const numInput = ref('1.0')

const encoded = computed(() => {
  const size = { u16: 2, u32: 4, i16: 2, i32: 4, f32: 4, f64: 8 }[numType.value]
  const n = Number(numInput.value.trim())
  if (!Number.isFinite(n)) return { hex: '', error: '请输入有效数值' }
  const dv = new DataView(new ArrayBuffer(size))
  if (numType.value === 'u16') dv.setUint16(0, n & 0xffff, le.value)
  else if (numType.value === 'i16') dv.setInt16(0, Math.max(-32768, Math.min(32767, Math.round(n))), le.value)
  else if (numType.value === 'u32') dv.setUint32(0, n >>> 0, le.value)
  else if (numType.value === 'i32') dv.setInt32(0, Math.round(n) | 0, le.value)
  else if (numType.value === 'f32') dv.setFloat32(0, n, le.value)
  else dv.setFloat64(0, n, le.value)
  return { hex: formatHex(new Uint8Array(dv.buffer)), error: '' }
})

const qValue = ref('12.34')
const qInt = ref(8)
const qFrac = ref(8)
const qResult = computed(() => {
  const v = Number(qValue.value)
  const frac = Math.max(0, Math.min(31, qFrac.value))
  if (!Number.isFinite(v)) return { raw: 0, hex: '—', back: '—' }
  const raw = Math.round(v * Math.pow(2, frac))
  return { raw, hex: '0x' + (raw >>> 0).toString(16).toUpperCase(), back: (raw / Math.pow(2, frac)).toFixed(frac) }
})

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function compute() {
  host.setStatus(decoded.value.length ? `${bytes.value.bytes.length} 字节 · ${le.value ? '小端' : '大端'}` : '等待输入')
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时换算', 'info')
})
host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="字节序">
        <button :aria-pressed="le" @click="le = true">小端</button>
        <button :aria-pressed="!le" @click="le = false">大端</button>
      </div>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ bytes.error || `${bytes.bytes.length} 字节` }}</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>字节 → 数值</h3>
        <input v-model="hexInput" class="calc-input mono" style="min-height: 0; height: 34px" spellcheck="false" />
        <table class="table">
          <tbody>
            <tr v-for="r in decoded" :key="r.label">
              <td style="width: 32%; color: var(--muted-2)">{{ r.label }}</td>
              <td class="mono">{{ r.value }}</td>
              <td style="width: 48px"><button class="row-btn" aria-label="复制" @click="copy(r.value)">⧉</button></td>
            </tr>
            <tr v-if="!decoded.length">
              <td class="crc-note">没有可解析的数据</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="calc-pane">
        <h3>数值 → 字节</h3>
        <div class="calc-params">
          <label>
            类型
            <select v-model="numType" class="ctl">
              <option v-for="t in TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </label>
          <label>
            数值
            <input v-model="numInput" class="ctl mono" spellcheck="false" />
          </label>
        </div>
        <pre class="codebox" style="max-height: none">{{ encoded.error || encoded.hex }}</pre>
        <button class="btn sm" :disabled="!encoded.hex" @click="copy(encoded.hex)">复制 HEX</button>

        <h3 style="margin-top: 6px">定点 Q 格式</h3>
        <div class="calc-params">
          <label>
            数值
            <input v-model="qValue" class="ctl mono" />
          </label>
          <label>
            小数位 n
            <input v-model.number="qFrac" type="number" class="ctl mono" min="0" max="31" />
          </label>
          <label>
            整数位 m
            <input v-model.number="qInt" type="number" class="ctl mono" />
          </label>
          <label>
            原始值
            <input class="ctl mono" :value="qResult.hex" readonly />
          </label>
        </div>
        <p class="crc-note">
          Q{{ qInt }}.{{ qFrac }}：原始值 = 数值 × 2^{{ qFrac }} = {{ qResult.raw }}，回算 {{ qResult.back }}。
          定点换算按有符号取整，负数会得到补码形式的原始值。
        </p>
      </section>
    </div>
  </div>
</template>
