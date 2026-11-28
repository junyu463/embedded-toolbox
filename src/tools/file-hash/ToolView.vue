<script setup lang="ts">
/**
 * 文件哈希校验。
 * 批量读取文件算 MD5 / SHA-256，可与官方给出的校验值逐条比对。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { md5Hex } from '@/tools/firmware-diff/diff'
import { sha256Hex } from './hash'

const host = useToolHost()
const ui = useUiStore()

interface Row {
  name: string
  path: string
  size: number
  md5: string
  sha256: string
  ok: boolean | null
  error: string
}

const paths = ref('')
const expected = ref('')
const rows = ref<Row[]>([])
const busy = ref(false)
const progress = ref('')

const matchCount = computed(() => rows.value.filter((r) => r.ok === true).length)

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/^0x/, '')
}

async function compute() {
  if (!host.files) {
    host.log('缺少 filesystem 权限，无法读取文件', 'error')
    return
  }
  const list = paths.value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (!list.length) {
    ui.toast('请先填写至少一个文件路径')
    return
  }
  busy.value = true
  rows.value = []
  const want = normalize(expected.value)
  try {
    for (let i = 0; i < list.length; i++) {
      const target = list[i]
      progress.value = `${i + 1}/${list.length}`
      host.setStatus(`正在计算 ${i + 1}/${list.length}`)
      try {
        const blob = await host.files.read(target)
        const md5 = md5Hex(blob.bytes)
        const sha256 = sha256Hex(blob.bytes)
        const ok = want ? md5 === want || sha256 === want : null
        rows.value = [
          ...rows.value,
          { name: blob.name, path: target, size: blob.size, md5, sha256, ok, error: '' }
        ]
      } catch (e) {
        rows.value = [
          ...rows.value,
          {
            name: target.split(/[\\/]/).pop() || target,
            path: target,
            size: 0,
            md5: '',
            sha256: '',
            ok: null,
            error: e instanceof Error ? e.message : String(e)
          }
        ]
      }
    }
    host.log(`已计算 ${list.length} 个文件${want ? `，匹配 ${matchCount.value} 个` : ''}`, 'ok')
    host.setStatus(`${rows.value.length} 个文件 · 匹配 ${matchCount.value}`)
  } finally {
    busy.value = false
    progress.value = ''
  }
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

function clearAll() {
  paths.value = ''
  expected.value = ''
  rows.value = []
  host.setStatus('就绪')
}

host.onStart(() => {
  host.setRunning(true)
  void compute()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已停止哈希计算', 'info')
})
host.setRunning(true)
host.setStatus('就绪')
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm primary" :disabled="busy" @click="compute">{{ busy ? `计算中 ${progress}` : '计算' }}</button>
      <button class="btn sm" :disabled="busy" @click="clearAll">清空</button>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ rows.length }} 个文件 · 匹配 {{ matchCount }}</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>文件路径（每行一个）</h3>
        <textarea
          v-model="paths"
          class="calc-input"
          spellcheck="false"
          placeholder="D:\\firmware\\app_v1.0.bin&#10;D:\\firmware\\app_v1.0.hex"
        />
        <label class="crc-note" style="display: grid; gap: 4px">
          期望校验值（可选，MD5 或 SHA-256 都认）
          <input v-model="expected" class="ctl mono" placeholder="粘贴官方公布的 MD5 / SHA-256" spellcheck="false" />
        </label>
        <p class="crc-note" style="white-space: pre-line">
          计算在本地完成，不上传任何文件。MD5 用于核对厂商给出的老校验值，SHA-256 用于发布包完整性；
          两者都不代表「安全」，只说明字节一致。
          文件不存在或超过 64 MB 会单行标红，其余文件照常计算。
        </p>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>结果</h3>
        <div style="flex: 1; min-height: 0; overflow: auto">
          <table class="table">
            <thead>
              <tr>
                <th style="width: 150px">文件</th>
                <th style="width: 84px">大小</th>
                <th>MD5 / SHA-256</th>
                <th style="width: 56px">比对</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.path">
                <td style="word-break: break-all">{{ r.name }}</td>
                <td class="mono">{{ r.size ? `${r.size} B` : '—' }}</td>
                <td class="mono" style="font-size: 11px; word-break: break-all">
                  <template v-if="r.error">
                    <span style="color: var(--danger)">{{ r.error }}</span>
                  </template>
                  <template v-else>
                    <div class="row-line">
                      <button class="hash-line" title="复制 MD5" @click="copy(r.md5)">{{ r.md5 }}</button>
                    </div>
                    <div class="row-line">
                      <button class="hash-line" title="复制 SHA-256" @click="copy(r.sha256)">{{ r.sha256 }}</button>
                    </div>
                  </template>
                </td>
                <td>
                  <span
                    v-if="r.ok !== null"
                    class="badge"
                    :style="{ color: r.ok ? 'var(--accent)' : 'var(--danger)' }"
                  >{{ r.ok ? '一致' : '不符' }}</span>
                  <span v-else class="crc-note">—</span>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="4" class="crc-note">还没有结果，填路径后点「计算」</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="crc-note">
          点哈希值即可复制。填了期望值时，任一哈希与期望一致即标「一致」；
          固件升级包常见做法是发布 MD5 或 SHA-256，烧录前对一遍能避免刷错版本。
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.row-line { line-height: 1.6; }
.hash-line {
  text-align: left;
  font: inherit;
  color: var(--text);
  word-break: break-all;
  border-radius: 4px;
  padding: 0 2px;
}
.hash-line:hover { color: var(--accent); background: var(--surface-2); }
</style>
