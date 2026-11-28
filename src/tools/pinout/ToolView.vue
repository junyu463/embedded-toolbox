<script setup lang="ts">
/**
 * 接口引脚定义速查。
 * 左侧选连接器，右侧按引脚号列出名称、方向类别与接线提示。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { CONNECTORS } from './data'

const host = useToolHost()

const currentId = ref(CONNECTORS[0].id)
const current = computed(() => CONNECTORS.find((c) => c.id === currentId.value) ?? CONNECTORS[0])

host.setStatus(`${current.value.name} · ${current.value.pins.length} 脚`)
</script>

<template>
  <div class="calc">
    <div class="calc-cols">
      <section class="calc-pane" style="grid-column: span 1; max-width: none">
        <h3>连接器</h3>
        <div style="display: flex; flex-direction: column; gap: 2px; overflow: auto; min-height: 0">
          <button
            v-for="c in CONNECTORS"
            :key="c.id"
            class="nav-item"
            style="flex: none"
            :aria-current="c.id === currentId"
            @click="currentId = c.id"
          >
            {{ c.name }}
            <span class="count">{{ c.pins.length }}</span>
          </button>
        </div>
      </section>

      <section class="calc-pane" style="min-height: 0">
        <h3>{{ current.name }} · {{ current.pitch }}</h3>
        <div style="flex: 1; min-height: 0; overflow: auto">
          <table class="table">
            <thead>
              <tr>
                <th style="width: 130px">引脚</th>
                <th style="width: 150px">名称</th>
                <th style="width: 80px">类型</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in current.pins" :key="p.no + p.name">
                <td class="mono">{{ p.no }}</td>
                <td class="mono" style="color: var(--accent)">{{ p.name }}</td>
                <td>{{ p.kind }}</td>
                <td class="crc-note">{{ p.note || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="crc-note" style="white-space: pre-line">{{ current.tips }}</p>
      </section>
    </div>

    <div class="calc-bar">
      <span class="crc-note" style="flex: 1">
        引脚编号一律按 datasheet 的「正面视图」：插座看插孔面、排针看针尖面。公头与母座焊在同一块板的两面时，编号会镜像，
        画封装前先确认库里符号与 footprint 的编号方向是否一致——这是接反电源最常见的原因。
      </span>
    </div>
  </div>
</template>
