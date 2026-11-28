<script setup lang="ts">
/**
 * 端口占用排查。
 * 查本机某个 TCP / UDP 端口被哪个进程占用，给出 PID、进程名与释放命令。
 */
import { computed, ref } from 'vue'
import type { PortOwnerInfo } from '@/core/bridge'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const port = ref(8080)
const rows = ref<PortOwnerInfo[]>([])
const checked = ref<number | null>(null)
const busy = ref(false)

const QUICK = [1420, 8080, 3000, 502, 80, 443]

const busyText = computed(() => {
  if (busy.value) return '查询中…'
  if (checked.value === null) return '未检查'
  if (!rows.value.length) return `${checked.value} 端口空闲`
  const names = Array.from(new Set(rows.value.map((r) => r.process || `PID ${r.pid}`)))
  return `${checked.value} 被 ${names.join(' / ')} 占用`
})

async function check(target = port.value) {
  if (!host.proc) {
    host.log('缺少 process 权限，无法查询端口占用', 'error')
    return
  }
  port.value = target
  busy.value = true
  try {
    const data = await host.proc.portOwner(target)
    rows.value = data
    checked.value = target
    if (data.length) {
      for (const r of data) {
        host.log(`端口 ${target} ${r.protocol} ${r.local} → PID ${r.pid} ${r.process}`, 'info')
      }
    } else {
      host.log(`端口 ${target} 没有监听或连接记录`, 'ok')
    }
    host.setStatus(busyText.value)
  } catch (e) {
    host.log(e instanceof Error ? e.message : String(e), 'error')
    host.setStatus('查询失败')
  } finally {
    busy.value = false
  }
}

async function copyKill(pid: number) {
  try {
    await navigator.clipboard.writeText(`taskkill /PID ${pid} /F`)
    ui.toast('已复制 taskkill 命令')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.onStart(() => {
  host.setRunning(true)
  void check()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止端口排查', 'info')
})
host.setRunning(true)
void check()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <label class="chk" style="gap: 8px">
        端口
        <input v-model.number="port" type="number" min="1" max="65535" class="ctl mono" style="width: 96px" />
      </label>
      <button class="btn sm primary" :disabled="busy" @click="check()">{{ busy ? '查询中…' : '检查' }}</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ busyText }}</span>
    </div>

    <div class="calc-bar">
      <span class="crc-note">常用端口：</span>
      <button v-for="p in QUICK" :key="p" class="btn sm" @click="check(p)">{{ p }}</button>
      <span class="spacer" />
      <button class="btn sm" :disabled="busy" @click="check()">重新检查</button>
    </div>

    <div class="calc-cols">
      <section class="calc-pane" style="min-height: 0">
        <h3>占用情况</h3>
        <div style="flex: 1; min-height: 0; overflow: auto">
          <table class="table">
            <thead>
              <tr>
                <th style="width: 62px">协议</th>
                <th>本地地址</th>
                <th style="width: 130px">远端</th>
                <th style="width: 92px">状态</th>
                <th style="width: 64px">PID</th>
                <th style="width: 130px">进程</th>
                <th style="width: 64px"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.protocol + r.local + r.pid">
                <td class="mono">{{ r.protocol }}</td>
                <td class="mono" style="word-break: break-all">{{ r.local }}</td>
                <td class="mono" style="word-break: break-all">{{ r.remote || '—' }}</td>
                <td class="crc-note">{{ r.state || '—' }}</td>
                <td class="mono">{{ r.pid }}</td>
                <td class="mono" style="word-break: break-all">{{ r.process || '未知' }}</td>
                <td><button class="row-btn" title="复制结束进程命令" @click="copyKill(r.pid)">⧉</button></td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="7" class="crc-note">
                  {{ checked === null ? '输入端口后点「检查」' : `${checked} 端口没有监听或连接记录，说明当前空闲` }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="calc-pane">
        <h3>怎么看结果</h3>
        <p class="crc-note" style="white-space: pre-line">
          LISTENING 表示有程序在监听该端口；ESTABLISHED 是已建立的连接，常见于浏览器或调试客户端。
          同一个端口出现多行属于正常：IPv4 与 IPv6、0.0.0.0 与 127.0.0.1 会各占一条。
        </p>
        <p class="crc-note" style="white-space: pre-line">
          释放方法：点行尾按钮复制 taskkill /PID xxx /F，在终端执行。
          若进程是系统服务（如 svchost.exe、System），结束它会连带影响别的功能，先确认再动手。
          串口占用的排查思路不同——串口不占 TCP 端口，通常是别的串口工具抢先打开了，关掉即可。
        </p>
        <p class="crc-note" style="white-space: pre-line">
          数据来自 netstat -ano 与 tasklist，普通权限即可读取；查不到进程名的条目，多半是权限更高的系统进程。
        </p>
      </section>
    </div>
  </div>
</template>
