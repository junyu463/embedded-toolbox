<script setup lang="ts">
/**
 * UDS 报文解析。
 * 输入一帧 UDS（不含 CAN ID），自动区分请求 / 肯定响应 / 否定响应，
 * 解释服务、子功能、DID 与否定响应码，便于对着诊断仪日志核对。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { parseBytes } from '@/core/hex'
import { parseUdsFrame } from './uds'

const host = useToolHost()
const ui = useUiStore()

const SAMPLES = [
  { label: '扩展会话', value: '10 03' },
  { label: '会话响应', value: '50 03 00 32 01 F4' },
  { label: '读 VIN', value: '22 F1 90' },
  { label: '安全访问被拒', value: '7F 27 33' }
]

const input = ref('10 03')
const parsed = computed(() => parseBytes(input.value, 'hex'))
const frame = computed(() => (parsed.value.error ? null : parseUdsFrame(parsed.value.bytes)))

function compute() {
  const f = frame.value
  host.setStatus(f ? `${f.kind} · ${f.serviceName}` : '等待输入')
}

async function copy() {
  if (!frame.value) return
  const text = frame.value.fields.map((f) => `${f.name}: ${f.value}`).join('\n')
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
      <button v-for="s in SAMPLES" :key="s.label" class="btn sm" @click="input = s.value">{{ s.label }}</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ parsed.error || `${parsed.bytes.length} 字节` }}</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>UDS 报文</h3>
        <textarea v-model="input" class="calc-input" spellcheck="false" placeholder="10 03 或 7F 27 33" />
        <p class="crc-note">
          只填 UDS 数据，不含 CAN ID 与 PCI 字节；单帧、多帧请先按 ISO-TP 拼接。
          肯定响应为服务号 + 0x40，否定响应固定以 7F 开头。
        </p>
      </section>

      <section class="calc-pane">
        <h3>解析结果</h3>
        <template v-if="frame">
          <div class="readouts" style="margin-top: 0">
            <div class="readout"><span>类型</span><b>{{ frame.kind }}</b></div>
            <div class="readout"><span>服务</span><b>{{ frame.service }} {{ frame.serviceName }}</b></div>
          </div>
          <table class="table">
            <tbody>
              <tr v-for="f in frame.fields" :key="f.name">
                <td style="width: 34%; color: var(--muted-2)">{{ f.name }}</td>
                <td class="mono" style="word-break: break-all">{{ f.value }}</td>
              </tr>
            </tbody>
          </table>
          <p v-for="note in frame.notes" :key="note" class="crc-note">· {{ note }}</p>
          <div>
            <button class="btn sm" @click="copy">复制解析结果</button>
          </div>
        </template>
        <p v-else class="crc-note">{{ parsed.error || '请输入 HEX 报文' }}</p>
      </section>
    </div>
  </div>
</template>
