<script setup lang="ts">
/**
 * Modbus RTU 报文解析。
 * 粘贴一整帧（含 CRC），自动判定请求 / 响应 / 异常响应，
 * 拆出地址、功能码、数据域并校验 CRC，寄存器与线圈值单列。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { formatHex, parseBytes } from '@/core/hex'
import { CRC_PRESETS, crcCompute } from '@/tools/crc-calc/crc'
import { parseModbusFrame } from './modbus'

const host = useToolHost()
const ui = useUiStore()

const CRC16 = CRC_PRESETS.find((p) => p.name.startsWith('CRC-16/MODBUS'))!
const input = ref('')
const parsed = computed(() => parseBytes(input.value, 'hex'))
const frame = computed(() => (parsed.value.error ? null : parseModbusFrame(parsed.value.bytes)))

function withCrc(body: number[]): string {
  const crc = crcCompute(new Uint8Array(body), CRC16)
  return formatHex(new Uint8Array([...body, crc & 0xff, (crc >> 8) & 0xff]))
}

const SAMPLES: { label: string; body: number[] }[] = [
  { label: '读请求', body: [0x01, 0x03, 0x00, 0x00, 0x00, 0x0a] },
  { label: '读响应', body: [0x01, 0x03, 0x04, 0x00, 0x0a, 0x00, 0x0b] },
  { label: '写单寄存器', body: [0x01, 0x06, 0x00, 0x10, 0x00, 0x64] },
  { label: '异常响应', body: [0x01, 0x83, 0x02] }
]

function load(body: number[]) {
  input.value = withCrc(body)
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function compute() {
  const f = frame.value
  host.setStatus(f ? `${f.kind} · ${f.funcName} · CRC ${f.crcText}` : '等待输入')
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
load(SAMPLES[0].body)
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button v-for="s in SAMPLES" :key="s.label" class="btn sm" @click="load(s.body)">{{ s.label }}</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ parsed.error || `${parsed.bytes.length} 字节` }}
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>RTU 帧</h3>
        <textarea
          v-model="input"
          class="calc-input"
          spellcheck="false"
          placeholder="01 03 00 00 00 0A C5 CD"
        />
        <p class="crc-note">
          按 RTU 解析：首字节为从站地址，末两字节为 CRC（低字节在前）。
          帧长 8 字节且功能码为 01–06 时按请求帧解释，否则按响应帧。
        </p>
      </section>

      <section class="calc-pane">
        <h3>解析结果</h3>
        <template v-if="frame">
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>帧类型</span><b>{{ frame.kind }}</b></div>
            <div class="readout"><span>从站地址</span><b>{{ frame.slave }}</b></div>
            <div class="readout"><span>功能码</span><b>{{ frame.func }}</b></div>
            <div class="readout">
              <span>CRC</span>
              <b :style="frame.crcOk ? 'color:var(--accent)' : 'color:var(--danger)'">{{ frame.crcText }}</b>
            </div>
          </div>

          <table class="table" style="margin-top: 4px">
            <tbody>
              <tr v-for="f in frame.fields" :key="f.name">
                <td style="width: 34%; color: var(--muted-2)">{{ f.name }}</td>
                <td class="mono">{{ f.value }}</td>
              </tr>
            </tbody>
          </table>

          <div v-for="v in frame.values" :key="v.label">
            <h3 style="margin-top: 4px">{{ v.label }}</h3>
            <div class="chips">
              <span v-for="(item, i) in v.items" :key="i" class="chip mono">{{ item }}</span>
            </div>
          </div>

          <p v-for="note in frame.notes" :key="note" class="crc-note">· {{ note }}</p>

          <div style="display: flex; gap: 8px; flex-wrap: wrap">
            <button class="btn sm" @click="copy(frame.funcName)">复制功能名</button>
            <button class="btn sm" @click="copy(input)">复制原始帧</button>
          </div>
        </template>
        <p v-else class="crc-note">{{ parsed.error || '请输入 HEX 帧' }}</p>
      </section>
    </div>
  </div>
</template>
