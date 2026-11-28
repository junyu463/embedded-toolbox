<script setup lang="ts">
/**
 * 丝印反查型号。
 * 输入器件表面的 mark code，从本地库检索可能的型号，用于维修 / 抄板时缩小范围。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { SMD_CODES } from './data'

const host = useToolHost()
const ui = useUiStore()

const query = ref('')
const pkg = ref('all')

const packages = ['all', ...Array.from(new Set(SMD_CODES.map((c) => c.pkg)))]

const rows = computed(() => {
  const q = query.value.trim().toUpperCase()
  if (!q) return SMD_CODES
  return SMD_CODES.filter((c) => {
    if (pkg.value !== 'all' && c.pkg !== pkg.value) return false
    return c.code.includes(q) || c.part.toUpperCase().includes(q) || c.kind.toUpperCase().includes(q)
  })
})

const exact = computed(() => {
  const q = query.value.trim().toUpperCase()
  return q ? SMD_CODES.filter((c) => c.code === q) : []
})

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    ui.toast('已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.setStatus(`${rows.value.length} 条匹配`)
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <input v-model="query" class="ctl" style="min-width: 200px" placeholder="输入丝印，如 J3Y / 702 / 662K" spellcheck="false" />
      <select v-model="pkg" class="ctl">
        <option value="all">全部封装</option>
        <option v-for="p in packages.filter((x) => x !== 'all')" :key="p" :value="p">{{ p }}</option>
      </select>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ rows.length }} 条</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane" style="min-height: 0">
        <h3>匹配结果</h3>
        <div style="flex: 1; min-height: 0; overflow: auto">
          <table class="table">
            <thead>
              <tr>
                <th style="width: 84px">丝印</th>
                <th style="width: 96px">封装</th>
                <th style="width: 150px">型号</th>
                <th style="width: 88px">类别</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in rows" :key="c.code + c.part" @click="copy(c.part)">
                <td class="mono">{{ c.code }}</td>
                <td class="mono">{{ c.pkg }}</td>
                <td class="mono" style="color: var(--accent)">{{ c.part }}</td>
                <td>{{ c.kind }}</td>
                <td class="crc-note">{{ c.note }}</td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="5" class="crc-note">库里没有这条丝印，建议按封装 + 引脚数 + 电路位置反推，再查 datasheet</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="calc-pane">
        <h3>判断提示</h3>
        <div v-if="exact.length > 1" class="crc-result" style="font-size: 16px; color: var(--danger)">
          同码 {{ exact.length }} 解，不能只凭丝印定型号
        </div>
        <div v-else-if="exact.length === 1" class="crc-result" style="font-size: 16px">
          {{ exact[0].part }}
        </div>
        <p class="crc-note" style="white-space: pre-line">
          丝印只有 2–4 个字符，厂商各印各的，重合很常见（例如 1A 既是 MMBT3904 也是 BC846A）。改板 / 维修时按下面顺序确认：
          1. 看封装与引脚数——SOT-23 三脚是单管，六脚多为双管或 LDO；
          2. 量在路电压——BE 结 0.6 V 是双极管，栅极无电流是 MOS；
          3. 看周边电路——接在电源入口多半是 LDO / MOS，接在信号线多半是钳位二极管；
          4. 最后翻 datasheet 核对印字表，不同批次可能换印字。
          本库只覆盖常见器件，点击结果行可复制型号。
        </p>
      </section>
    </div>
  </div>
</template>
