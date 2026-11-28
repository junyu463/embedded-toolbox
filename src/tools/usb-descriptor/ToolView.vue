<script setup lang="ts">
/**
 * USB 描述符解析。
 * 粘贴 USBView / Bus Hound 里导出的描述符字节，按链式结构拆出设备、配置、接口、端点与字符串。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { parseBytes } from '@/core/hex'
import { parseUsbDescriptors } from './usb'

const host = useToolHost()
const ui = useUiStore()

const SAMPLE =
  '12 01 00 02 00 00 00 40 83 04 4B 37 00 02 01 02 03 01 ' +
  '09 02 20 00 01 01 00 80 32 ' +
  '09 04 00 00 02 FF 00 00 00 ' +
  '07 05 81 02 40 00 00 ' +
  '07 05 01 02 40 00 00'

const input = ref(SAMPLE)
const parsed = computed(() => parseBytes(input.value, 'hex'))
const result = computed(() =>
  parsed.value.error ? { rows: [], device: [], error: parsed.value.error } : parseUsbDescriptors(parsed.value.bytes)
)

function compute() {
  host.setStatus(result.value.error ? '解析失败' : `${result.value.rows.length} 个描述符`)
}

async function copy() {
  const text = result.value.rows
    .map((r) => `[${r.offset}] ${r.type} (${r.length} B) ${r.detail}`)
    .join('\n')
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制解析结果')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})

host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时解析', 'info')
})

host.setRunning(true)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm" @click="input = SAMPLE">示例描述符</button>
      <button class="btn sm" :disabled="!result.rows.length" @click="copy">复制解析结果</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ parsed.error || `${parsed.bytes.length} 字节` }}
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>描述符数据</h3>
        <textarea
          v-model="input"
          class="calc-input"
          spellcheck="false"
          placeholder="逐字节的 HEX，例如 12 01 00 02 …"
        />
        <p class="crc-note">
          按 bLength / bType 链式解析，支持设备、配置、字符串、接口、端点、IAD、HID。
          从 USBView 复制时去掉地址列即可。
        </p>
      </section>

      <section class="calc-pane">
        <h3>解析结果</h3>
        <div v-if="result.device.length" class="readouts" style="margin-top: 0">
          <div v-for="d in result.device.slice(0, 8)" :key="d.label" class="readout">
            <span>{{ d.label }}</span><b>{{ d.value }}</b>
          </div>
        </div>
        <table v-if="result.rows.length" class="table">
          <thead>
            <tr>
              <th style="width: 52px">偏移</th>
              <th style="width: 52px">长度</th>
              <th style="width: 34%">类型</th>
              <th>解析</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in result.rows" :key="r.offset">
              <td class="mono">{{ r.offset }}</td>
              <td class="mono">{{ r.length }}</td>
              <td>{{ r.type }}</td>
              <td class="mono" style="word-break: break-all">{{ r.detail }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="result.error" class="crc-check" data-ok="false">{{ result.error }}</p>
      </section>
    </div>
  </div>
</template>
