<script setup lang="ts">
/**
 * 设备枚举。
 * 列出当前接入的 USB 设备与串口，给出 VID / PID / 序列号 / COM 号，便于确认调试器是否被系统识别。
 */
import { computed, ref } from 'vue'
import type { UsbSnapshot } from '@/core/bridge'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const snapshot = ref<UsbSnapshot | null>(null)
const query = ref('')
const onlyPorts = ref(false)
const busy = ref(false)

const rows = computed(() => {
  const list = snapshot.value?.devices ?? []
  const q = query.value.trim().toLowerCase()
  return list.filter((d) => {
    if (onlyPorts.value && !d.comPort) return false
    if (!q) return true
    return `${d.name} ${d.vid} ${d.pid} ${d.serialNo} ${d.class} ${d.comPort}`.toLowerCase().includes(q)
  })
})

async function refresh() {
  if (!host.usb) {
    host.log('缺少 usb 权限，无法枚举设备', 'error')
    return
  }
  busy.value = true
  try {
    const data = await host.usb.devices()
    snapshot.value = data
    if (data.error) host.log(data.error, 'error')
    host.log(`USB 设备 ${data.devices.length} 个，串口 ${data.ports.length} 个`, 'ok')
    host.setStatus(`${data.devices.length} 个 USB 设备 · ${data.ports.length} 个串口`)
  } catch (e) {
    host.log(e instanceof Error ? e.message : String(e), 'error')
    host.setStatus('枚举失败')
  } finally {
    busy.value = false
  }
}

async function copyAll() {
  const lines = rows.value.map((d) =>
    [d.name, `${d.vid}:${d.pid}`, d.serialNo, d.comPort].filter(Boolean).join('\t')
  )
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    ui.toast('设备列表已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.onStart(() => {
  host.setRunning(true)
  void refresh()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止设备枚举', 'info')
})
host.setRunning(true)
void refresh()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm" :disabled="busy" @click="refresh">{{ busy ? '枚举中…' : '刷新' }}</button>
      <label class="chk"><input v-model="onlyPorts" type="checkbox" />只看带 COM 的设备</label>
      <input v-model="query" class="ctl" style="min-width: 180px" placeholder="搜索名称 / VID / PID / 序列号" />
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ rows.length }} / {{ snapshot?.devices.length ?? 0 }} 个设备</span>
      <button class="btn sm" :disabled="!rows.length" @click="copyAll">复制列表</button>
    </div>

    <section class="calc-pane" style="min-height: 0">
      <h3>USB 设备</h3>
      <div class="chips" style="margin-bottom: 8px">
        <span v-for="p in snapshot?.ports ?? []" :key="p" class="chip mono">{{ p }}</span>
        <span v-if="!(snapshot?.ports ?? []).length" class="crc-note">当前没有串口设备</span>
      </div>
      <div v-if="snapshot?.error" class="crc-note" style="color: var(--danger); margin-bottom: 6px">{{ snapshot.error }}</div>
      <div style="flex: 1; min-height: 0; overflow: auto">
        <table class="table">
          <thead>
            <tr>
              <th>设备名称</th>
              <th style="width: 88px">类别</th>
              <th style="width: 92px">VID:PID</th>
              <th style="width: 190px">序列号</th>
              <th style="width: 74px">COM</th>
              <th style="width: 64px">状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in rows" :key="d.instanceId">
              <td style="word-break: break-all">{{ d.name || d.instanceId }}</td>
              <td class="crc-note">{{ d.class || '—' }}</td>
              <td class="mono">{{ d.vid || '—' }}:{{ d.pid || '—' }}</td>
              <td class="mono" style="font-size: 11.5px; word-break: break-all">{{ d.serialNo || '—' }}</td>
              <td class="mono">{{ d.comPort || '—' }}</td>
              <td class="crc-note">{{ d.status || '—' }}</td>
            </tr>
            <tr v-if="!rows.length">
              <td colspan="6" class="crc-note">
                {{ snapshot ? '没有匹配的设备，换个关键词或取消筛选' : '枚举中，稍候…' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="crc-note" style="white-space: pre-line">
        常见调试器 VID：ST-Link 0483、J-Link 1366、CMSIS-DAP 0D28、CH340 1A86、CP210x 10C4、FTDI 0403。
        设备在列表里但没有 COM 号，多半是只装了 WinUSB 驱动（DAP / J-Link 走这个），属于正常；
        反之有 COM 但串口工具打不开，通常是别的程序占用，去「端口占用排查」查一下。
      </p>
    </section>
  </div>
</template>
