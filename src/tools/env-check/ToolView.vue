<script setup lang="ts">
/**
 * 环境自检。
 * 探测常用工具链 / 调试器 / 烧录器是否可执行，并列出当前串口与 USB 设备。
 */
import { computed, ref } from 'vue'
import type { ProbeResult, UsbSnapshot } from '@/core/bridge'
import { useToolHost } from '@/core/tool-host'

const host = useToolHost()

interface ToolSpec {
  label: string
  group: string
  probes: { name: string; args?: string[] }[]
}

const TOOLS: ToolSpec[] = [
  { label: 'Arm GNU 工具链', group: '编译器', probes: [{ name: 'arm-none-eabi-gcc', args: ['--version'] }] },
  { label: 'arm-none-eabi-gdb', group: '编译器', probes: [{ name: 'arm-none-eabi-gdb', args: ['--version'] }] },
  { label: 'Python', group: '运行时', probes: [{ name: 'python', args: ['--version'] }] },
  { label: 'pip', group: '运行时', probes: [{ name: 'pip', args: ['--version'] }] },
  { label: 'Node.js', group: '运行时', probes: [{ name: 'node', args: ['--version'] }] },
  { label: 'Git', group: '构建', probes: [{ name: 'git', args: ['--version'] }] },
  { label: 'make', group: '构建', probes: [{ name: 'make', args: ['--version'] }] },
  { label: 'CMake', group: '构建', probes: [{ name: 'cmake', args: ['--version'] }] },
  { label: 'Ninja', group: '构建', probes: [{ name: 'ninja', args: ['--version'] }] },
  { label: 'OpenOCD', group: '调试 / 烧录', probes: [{ name: 'openocd', args: ['--version'] }] },
  { label: 'pyOCD', group: '调试 / 烧录', probes: [{ name: 'pyocd', args: ['--version'] }] },
  { label: 'esptool', group: '调试 / 烧录', probes: [{ name: 'esptool.py', args: ['version'] }] },
  { label: 'avrdude', group: '调试 / 烧录', probes: [{ name: 'avrdude', args: ['-?'] }] },
  {
    label: 'SEGGER J-Link',
    group: '调试 / 烧录',
    probes: [
      { name: '%ProgramFiles%/SEGGER/JLink/JLink.exe' },
      { name: '%ProgramFiles(x86)%/SEGGER/JLink/JLink.exe' },
      { name: 'JLink.exe' }
    ]
  },
  {
    label: 'STM32CubeProgrammer CLI',
    group: '调试 / 烧录',
    probes: [
      { name: '%ProgramFiles%/STMicroelectronics/STM32Cube/STM32CubeProgrammer/bin/STM32_Programmer_CLI.exe' },
      { name: 'STM32_Programmer_CLI.exe' }
    ]
  },
  {
    label: 'Keil µVision',
    group: 'IDE',
    probes: [
      { name: '%ProgramFiles(x86)%/Keil_v5/UV4/UV4.exe' },
      { name: '%ProgramFiles%/Keil_v5/UV4/UV4.exe' }
    ]
  },
  {
    label: 'STM32CubeMX',
    group: 'IDE',
    probes: [
      { name: '%ProgramFiles%/STMicroelectronics/STM32Cube/STM32CubeMX/STM32CubeMX.exe' },
      { name: 'STM32CubeMX.exe' }
    ]
  }
]

interface Row {
  label: string
  group: string
  found: boolean
  version: string
  path: string
  error: string
}

const rows = ref<Row[]>([])
const snapshot = ref<UsbSnapshot | null>(null)
const busy = ref(false)
const ran = ref(false)

const foundCount = computed(() => rows.value.filter((r) => r.found).length)

async function gather() {
  const proc = host.proc
  const usb = host.usb
  if (!proc) {
    host.log('缺少 process 权限，无法探测工具链', 'error')
    return
  }
  busy.value = true
  host.log('开始环境自检…', 'info')
  try {
    const reqs = TOOLS.flatMap((t) =>
      t.probes.map((p) => ({ name: p.name, args: p.args ?? [] }))
    )
    const results = await proc.probe(reqs)
    const byName = new Map<string, ProbeResult>()
    results.forEach((r) => byName.set(r.name.toLowerCase(), r))

    rows.value = TOOLS.map((t) => {
      const hits = t.probes
        .map((p) => byName.get(p.name.toLowerCase()))
        .filter((r): r is ProbeResult => Boolean(r && r.found))
      const first = hits[0]
      return {
        label: t.label,
        group: t.group,
        found: Boolean(first),
        version: first?.version || (first ? '已安装（未查版本）' : ''),
        path: first?.path ?? '',
        error: first ? '' : '未检测到'
      }
    })

    snapshot.value = usb ? await usb.devices() : null

    for (const row of rows.value) {
      host.log(`${row.found ? 'OK ' : '缺失'}  ${row.label}${row.version ? '  ' + row.version : ''}`, row.found ? 'ok' : 'info')
    }
    host.setStatus(`${foundCount.value}/${rows.value.length} 项可用 · ${snapshot.value?.ports.length ?? 0} 个串口`)
  } catch (e) {
    host.log(e instanceof Error ? e.message : String(e), 'error')
    host.setStatus('自检失败')
  } finally {
    busy.value = false
    ran.value = true
  }
}

function rescan() {
  void gather()
}

host.onStart(() => {
  host.setRunning(true)
  void gather()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止环境自检', 'info')
})
host.setRunning(true)
void gather()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm" :disabled="busy" @click="rescan">{{ busy ? '检测中…' : '重新检测' }}</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">
        {{ ran ? `${foundCount}/${rows.length} 项可用` : '检测中…' }}
      </span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane" style="min-height: 0">
        <h3>工具链与运行时</h3>
        <div style="flex: 1; min-height: 0; overflow: auto">
          <table class="table">
            <thead>
              <tr>
                <th style="width: 170px">工具</th>
                <th style="width: 96px">分类</th>
                <th style="width: 62px">状态</th>
                <th>版本 / 路径</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.label">
                <td>{{ r.label }}</td>
                <td class="crc-note">{{ r.group }}</td>
                <td>
                  <span class="badge" :style="{ color: r.found ? 'var(--accent)' : 'var(--muted-2)' }">
                    {{ r.found ? '可用' : '缺失' }}
                  </span>
                </td>
                <td class="mono" style="font-size: 11.5px; word-break: break-all">
                  <div>{{ r.version || '—' }}</div>
                  <div v-if="r.path" class="crc-note">{{ r.path }}</div>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="4" class="crc-note">正在探测，请稍候…</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="crc-note">
          判定方式：先在 PATH 里用 where 定位，再用各工具的版本参数取第一行输出；
          GUI 工具（J-Link、Keil、CubeMX）只按安装目录判断存在，不启动窗口。缺失项说明当前进程读不到该路径，装好后重启工具箱即可。
        </p>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>串口与 USB</h3>
        <div class="chips">
          <span v-for="p in snapshot?.ports ?? []" :key="p" class="chip mono">{{ p }}</span>
          <span v-if="!(snapshot?.ports ?? []).length" class="crc-note">没有检测到串口，插上调试器后点「重新检测」</span>
        </div>
        <div v-if="snapshot?.error" class="crc-note" style="color: var(--danger)">{{ snapshot.error }}</div>
        <div style="flex: 1; min-height: 0; overflow: auto">
          <table class="table">
            <thead>
              <tr><th>设备</th><th style="width: 96px">VID/PID</th><th style="width: 62px">COM</th></tr>
            </thead>
            <tbody>
              <tr v-for="d in snapshot?.devices ?? []" :key="d.instanceId">
                <td style="word-break: break-all">{{ d.name || d.instanceId }}</td>
                <td class="mono">{{ d.vid }}:{{ d.pid }}</td>
                <td class="mono">{{ d.comPort || '—' }}</td>
              </tr>
              <tr v-if="!(snapshot?.devices ?? []).length">
                <td colspan="3" class="crc-note">未枚举到 USB 设备（预览模式或无权限）</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="crc-note">
          串口来自系统枚举；USB 设备由 PowerShell 的 Get-PnpDevice 查询，约 1–2 秒。
          设备列表为空但串口正常时，多半是受策略限制，不影响串口相关工具使用。
        </p>
      </section>
    </div>
  </div>
</template>
