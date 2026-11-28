<script setup lang="ts">
/**
 * CRC 计算器。
 * 参数口径同 CRC RevEng 目录，覆盖嵌入式最常用的 CRC-8 / 16 / 32 变体；
 * 输入即算，参数可改，自带 "123456789" 自检，并可导出位运算版 C 代码。
 */
import { computed, ref, watch } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex, parseBytes, valueToBytes } from '@/core/hex'
import { CRC_PRESETS, crcCode, crcCompute, formatCrc, type CrcSpec } from './crc'

const host = useToolHost()
const ui = useUiStore()

const initial = CRC_PRESETS.find((p) => p.name.startsWith('CRC-16/MODBUS')) ?? CRC_PRESETS[0]
const presetName = ref(initial.name)
const width = ref<8 | 16 | 32>(initial.width)
const polyText = ref(formatCrc(initial.poly, initial.width))
const initText = ref(formatCrc(initial.init, initial.width))
const xoroutText = ref(formatCrc(initial.xorout, initial.width))
const refin = ref(initial.refin)
const refout = ref(initial.refout)
const standard = ref<number | undefined>(initial.check)

const mode = ref<'hex' | 'text'>('hex')
const input = ref('01 03 00 00 00 0A')
const result = ref<number | null>(null)
const codeOpen = ref(false)

function parseNum(text: string): number {
  const clean = text.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '')
  return clean ? Number.parseInt(clean, 16) : 0
}

const spec = computed<CrcSpec>(() => ({
  name: presetName.value,
  width: width.value,
  poly: parseNum(polyText.value),
  init: parseNum(initText.value),
  refin: refin.value,
  refout: refout.value,
  xorout: parseNum(xoroutText.value),
  check: standard.value
}))

const parsed = computed(() => parseBytes(input.value, mode.value))
const resHex = computed(() => (result.value === null ? '—' : formatCrc(result.value, width.value)))
const outBytes = computed(() => valueToBytes(result.value ?? 0, width.value))
const code = computed(() => crcCode(spec.value))

const sampleCheck = computed(() => crcCompute(new TextEncoder().encode('123456789'), spec.value))
const checkOk = computed(() => standard.value === undefined || sampleCheck.value === standard.value)
const checkText = computed(() => {
  const got = formatCrc(sampleCheck.value, width.value)
  if (standard.value === undefined) return `自检 "123456789" → ${got}（自定义参数，可对照手册确认）`
  return `自检 "123456789" → ${got}，标准值 ${formatCrc(standard.value, width.value)}（${checkOk.value ? '一致' : '不一致'}）`
})

function compute() {
  if (parsed.value.error) {
    result.value = null
    return
  }
  result.value = crcCompute(parsed.value.bytes, spec.value)
  host.setStatus(`${spec.value.name} · ${parsed.value.bytes.length} 字节`)
}

function markCustom() {
  if (presetName.value !== '自定义') {
    presetName.value = '自定义'
    standard.value = undefined
  }
}

function applyPreset() {
  const p = CRC_PRESETS.find((item) => item.name === presetName.value)
  if (!p) return
  width.value = p.width
  polyText.value = formatCrc(p.poly, p.width)
  initText.value = formatCrc(p.init, p.width)
  xoroutText.value = formatCrc(p.xorout, p.width)
  refin.value = p.refin
  refout.value = p.refout
  standard.value = p.check
  compute()
}

function changeWidth() {
  polyText.value = formatCrc(parseNum(polyText.value), width.value)
  initText.value = formatCrc(parseNum(initText.value), width.value)
  xoroutText.value = formatCrc(parseNum(xoroutText.value), width.value)
  markCustom()
}

function loadSample() {
  mode.value = 'hex'
  input.value = '01 03 00 00 00 0A'
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast(`已复制 ${text}`)
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

async function copyInputHex() {
  await copy(formatHex(parsed.value.bytes))
}

watch([input, mode, spec], () => {
  if (host.running.value) compute()
})

host.onStart(() => {
  host.setRunning(true)
  compute()
  host.log('恢复实时计算', 'info')
})

host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时计算，输入变化不再重算', 'info')
})

host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <select v-model="presetName" class="ctl" aria-label="CRC 算法" @change="applyPreset">
        <option v-for="p in CRC_PRESETS" :key="p.name" :value="p.name">{{ p.name }}</option>
        <option value="自定义">自定义</option>
      </select>
      <div class="seg" role="group" aria-label="输入格式">
        <button :aria-pressed="mode === 'hex'" @click="mode = 'hex'">HEX</button>
        <button :aria-pressed="mode === 'text'" @click="mode = 'text'">文本</button>
      </div>
      <button class="btn sm" @click="loadSample">示例</button>
      <button class="btn sm" @click="copyInputHex">复制输入</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ parsed.error || `${parsed.bytes.length} 字节` }}
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>数据</h3>
        <textarea
          v-model="input"
          class="calc-input"
          spellcheck="false"
          :placeholder="mode === 'hex' ? '01 03 00 00 00 0A' : '任意 ASCII 文本'"
        />

        <h3>参数</h3>
        <div class="calc-params">
          <label>
            宽度（位）
            <select v-model.number="width" class="ctl" @change="changeWidth">
              <option :value="8">8</option>
              <option :value="16">16</option>
              <option :value="32">32</option>
            </select>
          </label>
          <label>
            多项式
            <input v-model="polyText" spellcheck="false" @change="markCustom" />
          </label>
          <label>
            初值
            <input v-model="initText" spellcheck="false" @change="markCustom" />
          </label>
          <label>
            结果异或
            <input v-model="xoroutText" spellcheck="false" @change="markCustom" />
          </label>
        </div>
        <div class="calc-flags">
          <label class="chk">
            <input v-model="refin" type="checkbox" @change="markCustom" />输入反转（LSB 优先）
          </label>
          <label class="chk">
            <input v-model="refout" type="checkbox" @change="markCustom" />输出反转
          </label>
        </div>
        <p class="crc-note">
          反转即反射算法；Modbus（初值 0xFFFF）、ARC 与多数 USB 协议为「输入反转 + 输出反转」，
          CCITT-FALSE、XMODEM 不反转。协议里一般按小端字节顺序追加 CRC。
        </p>
      </section>

      <section class="calc-pane">
        <h3>结果</h3>
        <div class="crc-result">{{ resHex }}</div>
        <div class="readouts">
          <div class="readout"><span>DEC</span><b>{{ result ?? '—' }}</b></div>
          <div class="readout"><span>字节（大端）</span><b>{{ outBytes.be }}</b></div>
          <div class="readout"><span>字节（小端）</span><b>{{ outBytes.le }}</b></div>
        </div>
        <p class="crc-check" :data-ok="checkOk">{{ checkText }}</p>

        <div style="display: flex; gap: 8px; flex-wrap: wrap">
          <button class="btn sm primary" @click="copy(resHex)">复制结果</button>
          <button class="btn sm" @click="copy(outBytes.le)">复制小端字节</button>
          <button class="btn sm" @click="codeOpen = !codeOpen">
            {{ codeOpen ? '收起 C 代码' : '生成 C 代码' }}
          </button>
          <button v-if="codeOpen" class="btn sm" @click="copy(code)">复制代码</button>
        </div>

        <pre v-if="codeOpen" class="codebox">{{ code }}</pre>
      </section>
    </div>
  </div>
</template>
