<script setup lang="ts">
/**
 * 封装尺寸速查。
 * 尺寸、引脚间距与手焊焊盘建议按常见厂商 datasheet 典型值整理，用于画板前快速核对。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { GROUP_LABEL, PACKAGES, type PkgRow } from './data'

const host = useToolHost()

const query = ref('')
const group = ref<'all' | PkgRow['group']>('all')

const rows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return PACKAGES.filter((p) => {
    if (group.value !== 'all' && p.group !== group.value) return false
    if (!q) return true
    return `${p.name} ${p.size} ${p.pitch} ${p.pad} ${p.note} ${GROUP_LABEL[p.group]}`.toLowerCase().includes(q)
  })
})

host.setStatus(`${rows.value.length} 个封装`)
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="封装类型">
        <button :aria-pressed="group === 'all'" @click="group = 'all'">全部</button>
        <button :aria-pressed="group === 'passive'" @click="group = 'passive'">贴片无源</button>
        <button :aria-pressed="group === 'ic'" @click="group = 'ic'">IC 封装</button>
        <button :aria-pressed="group === 'power'" @click="group = 'power'">功率 / 二极管</button>
      </div>
      <input v-model="query" class="ctl" style="min-width: 220px" placeholder="搜索 0402 / QFN / LQFP / SOT" />
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ rows.length }} 项</span>
    </div>

    <section class="calc-pane" style="min-height: 0">
      <h3>尺寸与焊盘</h3>
      <div style="flex: 1; min-height: 0; overflow: auto">
        <table class="table">
          <thead>
            <tr>
              <th style="width: 150px">封装</th>
              <th style="width: 110px">尺寸 (mm)</th>
              <th style="width: 150px">引脚间距 (mm)</th>
              <th style="width: 250px">手焊焊盘建议 (mm)</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in rows" :key="p.name">
              <td class="mono">{{ p.name }}</td>
              <td class="mono">{{ p.size }}</td>
              <td class="mono">{{ p.pitch }}</td>
              <td class="mono">{{ p.pad }}</td>
              <td class="crc-note">{{ p.note }}</td>
            </tr>
            <tr v-if="!rows.length">
              <td colspan="5" class="crc-note">没有匹配的封装，换个关键词或切到「全部」</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="crc-note">
        尺寸为常见厂商的典型体尺寸，同一封装不同厂可能差 ±0.1 mm，画焊盘前请以实际器件 datasheet 的推荐 land pattern 为准。
        表中焊盘建议是按「手工拖焊 + 留 0.2–0.3 mm 外沿」给的，回流焊可以取 datasheet 推荐值。
        无源件功率为常见 1% 厚膜电阻的额定值，实际降额按 50% 用。
      </p>
    </section>
  </div>
</template>
