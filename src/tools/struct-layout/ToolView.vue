<script setup lang="ts">
/**
 * 结构体对齐与内存估算。
 * 按 ARMCC / GCC 的自然对齐规则计算每个成员的偏移、填充与结构体总大小。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'

const host = useToolHost()
const ui = useUiStore()

const SIZES: Record<string, number> = {
  u8: 1, i8: 1, u16: 2, i16: 2, u32: 4, i32: 4,
  u64: 8, i64: 8, f32: 4, f64: 8, ptr: 4
}
const TYPES = Object.keys(SIZES)

interface Field {
  id: number
  name: string
  type: string
  count: number
}

let seq = 0
const fields = ref<Field[]>([])
const packed = ref(false)

function field(name: string, type: string, count = 1): Field {
  return { id: ++seq, name, type, count }
}

function loadSample() {
  fields.value = [
    field('state', 'u8'),
    field('id', 'u32'),
    field('value', 'f32'),
    field('samples', 'u16', 8),
    field('name', 'u8', 17),
    field('next', 'ptr')
  ]
}

const layout = computed(() => {
  let offset = 0
  let maxAlign = 1
  const rows = fields.value.map((f) => {
    const size = SIZES[f.type] ?? 1
    const align = packed.value ? 1 : Math.min(size, 8)
    const pad = (align - (offset % align)) % align
    offset += pad
    const start = offset
    offset += size * Math.max(0, f.count)
    maxAlign = Math.max(maxAlign, align)
    return { ...f, offset: start, size, total: size * Math.max(0, f.count), pad }
  })
  const tail = (maxAlign - (offset % maxAlign)) % maxAlign
  const padding = rows.reduce((sum, r) => sum + r.pad, 0) + tail
  return { rows, total: offset + tail, dataSize: offset, padding, align: maxAlign }
})

function addField() {
  fields.value = [...fields.value, field('field', 'u8')]
}

function removeField(id: number) {
  fields.value = fields.value.filter((f) => f.id !== id)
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
  host.setStatus(`${layout.value.total} 字节 · 对齐 ${layout.value.align}`)
}

host.onStart(() => {
  host.setRunning(true)
  compute()
})
host.onStop(() => {
  host.setRunning(false)
  host.log('已暂停实时估算', 'info')
})
host.setRunning(true)
loadSample()
compute()
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <button class="btn sm" @click="addField">添加成员</button>
      <button class="btn sm" @click="loadSample">示例结构体</button>
      <label class="chk"><input v-model="packed" type="checkbox" />按 1 字节对齐（__attribute__((packed))）</label>
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ layout.total }} 字节</span>
    </div>

    <div class="calc-cols">
      <section class="calc-pane">
        <h3>成员</h3>
        <table class="table">
          <thead>
            <tr><th style="width: 30%">名称</th><th style="width: 26%">类型</th><th style="width: 20%">数量</th><th style="width: 54px">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="f in fields" :key="f.id">
              <td><input v-model="f.name" class="cell" spellcheck="false" /></td>
              <td>
                <select v-model="f.type" class="cell">
                  <option v-for="t in TYPES" :key="t" :value="t">{{ t }}</option>
                </select>
              </td>
              <td><input v-model.number="f.count" type="number" min="1" class="cell mono" /></td>
              <td><button class="row-btn" aria-label="删除" @click="removeField(f.id)">×</button></td>
            </tr>
            <tr v-if="!fields.length">
              <td colspan="4" class="crc-note">还没有成员，点「添加成员」或载入示例</td>
            </tr>
          </tbody>
        </table>
        <p class="crc-note">
          自然对齐：每个成员按自身大小对齐，结构体总大小按最大对齐向上取整。
          ARMCC / GCC 规则一致，指针按 4 字节算。
        </p>
      </section>

      <section class="calc-pane">
        <h3>内存布局</h3>
        <div class="readouts" style="margin-top: 0">
          <div class="readout"><span>总大小</span><b>{{ layout.total }} B</b></div>
          <div class="readout"><span>有效数据</span><b>{{ layout.dataSize }} B</b></div>
          <div class="readout"><span>填充</span><b>{{ layout.padding }} B</b></div>
          <div class="readout"><span>对齐</span><b>{{ layout.align }} B</b></div>
        </div>
        <table class="table">
          <thead>
            <tr><th>成员</th><th>类型</th><th>偏移</th><th>大小</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in layout.rows" :key="r.id">
              <td class="mono">{{ r.name }}</td>
              <td class="mono">{{ r.type }}{{ r.count > 1 ? `[${r.count}]` : '' }}</td>
              <td class="mono">{{ r.offset }}</td>
              <td class="mono">{{ r.total }}{{ r.pad ? `（+${r.pad} 填充）` : '' }}</td>
            </tr>
          </tbody>
        </table>
        <button class="btn sm" @click="copy(`sizeof = ${layout.total}`)">复制 sizeof</button>
      </section>
    </div>
  </div>
</template>
