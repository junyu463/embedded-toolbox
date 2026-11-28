<script setup lang="ts">
/**
 * 位运算助手。
 * 参考程序员计算器（BitwiseCmd 一类）：寄存器位可视化、点击翻转、
 * 同步 HEX / BIN / DEC 读数，支持字长切换与移位取反。
 */
import { computed, ref, watch } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const size = ref<16 | 32>(16)
const raw = ref(Number.parseInt(host.vars.value ?? '0', 16) || 0)

const mask = computed(() => (size.value === 32 ? 0xffffffff : 0xffff))
const value = computed(() => (raw.value & mask.value) >>> 0)
const bits = computed(() =>
  Array.from({ length: size.value }, (_, i) => size.value - 1 - i)
)

const hex = computed(() => '0x' + value.value.toString(16).toUpperCase().padStart(size.value / 4, '0'))
const bin = computed(() => value.value.toString(2).padStart(size.value, '0').replace(/(.{4})(?=.)/g, '$1 '))

function setValue(next: number) {
  raw.value = (next & mask.value) >>> 0
  host.log(`值更新为 ${hex.value}`, 'info')
}

function flip(bit: number) {
  setValue((value.value ^ (1 << bit)) >>> 0)
}

function invert() {
  setValue((~value.value >>> 0) & mask.value)
}

function shiftLeft() {
  const top = 1 << (size.value - 1)
  const carry = value.value & top ? 1 : 0
  setValue((((value.value << 1) >>> 0) & mask.value) | carry)
}

function shiftRight() {
  const carry = value.value & 1 ? 1 << (size.value - 1) : 0
  setValue((((value.value >>> 1) & mask.value) | carry) >>> 0)
}

function clearAll() {
  setValue(0)
}

async function copyHex() {
  try {
    await navigator.clipboard.writeText(hex.value)
    ui.toast(`已复制 ${hex.value}`)
  } catch {
    ui.toast('复制失败')
  }
}

watch(size, () => setValue(value.value))

host.onStart(() => {
  host.setStatus(`${size.value} 位 · ${hex.value}`)
})
host.onStop(() => {
  host.setStatus('就绪')
})
</script>

<template>
  <div class="panel">
    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
      <div class="seg" role="group" aria-label="字长">
        <button :aria-pressed="size === 16" @click="size = 16">16 位</button>
        <button :aria-pressed="size === 32" @click="size = 32">32 位</button>
      </div>
      <span class="spacer" />
      <label class="chk">HEX 输入</label>
      <input
        class="ctl mono"
        style="width: 160px"
        :value="hex"
        aria-label="十六进制值"
        @change="setValue(Number.parseInt(($event.target as HTMLInputElement).value, 16) || 0)"
      />
      <button class="btn sm" @click="copyHex">复制</button>
    </div>

    <div class="bits" style="margin-top: 16px">
      <button
        v-for="bit in bits"
        :key="bit"
        class="bit"
        :aria-pressed="((value >>> bit) & 1) === 1"
        @click="flip(bit)"
      >
        {{ (value >>> bit) & 1 }}
        <small>bit{{ bit }}</small>
      </button>
    </div>

    <div class="readouts">
      <div class="readout"><span>HEX</span><b>{{ hex }}</b></div>
      <div class="readout"><span>BIN</span><b>{{ bin }}</b></div>
      <div class="readout"><span>DEC (无符号)</span><b>{{ value }}</b></div>
      <div class="readout"><span>DEC (有符号)</span><b>{{ size === 16 ? (value << 16) >> 16 : value | 0 }}</b></div>
    </div>

    <div style="margin-top: 16px; display: flex; gap: 8px; flex-wrap: wrap">
      <button class="btn sm" @click="invert">取反</button>
      <button class="btn sm" @click="shiftLeft">循环左移</button>
      <button class="btn sm" @click="shiftRight">循环右移</button>
      <button class="btn sm" @click="clearAll">清零</button>
    </div>
  </div>
</template>
