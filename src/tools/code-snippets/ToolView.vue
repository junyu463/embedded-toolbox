<script setup lang="ts">
/**
 * 代码片段库。
 * 内置片段只读；用户可以新增自己的片段、自定义分类、填写注释，并给片段加只读锁。
 */
import { computed, ref } from 'vue'
import { useToolHost } from '@/core/tool-host'
import { useUiStore } from '@/stores/ui'
import { SNIPPETS } from './data'
import { loadGroups, loadSnippets, newSnippetId, saveGroups, saveSnippets, type UserSnippet } from './user'

const host = useToolHost()
const ui = useUiStore()

interface Item {
  id: string
  title: string
  group: string
  note: string
  code: string
  readonly: boolean
  builtin: boolean
}

interface Draft {
  id: string | null
  title: string
  group: string
  note: string
  code: string
  readonly: boolean
}

const user = ref<UserSnippet[]>(loadSnippets())
const customGroups = ref<string[]>(loadGroups())
const query = ref('')
const activeGroup = ref('all')
const currentId = ref(SNIPPETS[0].id)
const editing = ref<Draft | null>(null)

const items = computed<Item[]>(() => [
  ...SNIPPETS.map((s) => ({
    id: s.id,
    title: s.title,
    group: s.group,
    note: s.note,
    code: s.code,
    readonly: true,
    builtin: true
  })),
  ...user.value.map((s) => ({
    id: s.id,
    title: s.title,
    group: s.group,
    note: s.note,
    code: s.code,
    readonly: s.readonly,
    builtin: false
  }))
])

const groups = computed(() => Array.from(new Set([...items.value.map((i) => i.group), ...customGroups.value])))

const list = computed(() => {
  const q = query.value.trim().toLowerCase()
  return items.value.filter((i) => {
    if (activeGroup.value !== 'all' && i.group !== activeGroup.value) return false
    if (!q) return true
    return `${i.title} ${i.group} ${i.note} ${i.code}`.toLowerCase().includes(q)
  })
})

const current = computed(() => items.value.find((i) => i.id === currentId.value) ?? items.value[0])

const userCount = computed(() => user.value.length)

function persist() {
  saveSnippets(user.value)
  saveGroups(customGroups.value)
}

function startNew() {
  editing.value = { id: null, title: '', group: activeGroup.value === 'all' ? '我的片段' : activeGroup.value, note: '', code: '', readonly: false }
}

function startEdit() {
  const item = current.value
  if (!item || item.builtin) {
    ui.toast('内置片段不可编辑，可用「复制为我的片段」')
    return
  }
  if (item.readonly) {
    ui.toast('该片段已加只读锁，先解除只读')
    return
  }
  editing.value = { id: item.id, title: item.title, group: item.group, note: item.note, code: item.code, readonly: item.readonly }
}

function startCopy() {
  const item = current.value
  if (!item) return
  editing.value = {
    id: null,
    title: `${item.title} 副本`,
    group: item.group,
    note: item.note,
    code: item.code,
    readonly: false
  }
}

function cancelEdit() {
  editing.value = null
}

function saveEdit() {
  const draft = editing.value
  if (!draft) return
  const title = draft.title.trim()
  const code = draft.code.trimEnd()
  if (!title) {
    ui.toast('标题不能为空')
    return
  }
  if (!code.trim()) {
    ui.toast('代码不能为空')
    return
  }
  const group = draft.group.trim() || '我的片段'

  if (draft.id) {
    const target = user.value.find((s) => s.id === draft.id)
    if (!target) {
      ui.toast('片段已不存在')
      editing.value = null
      return
    }
    target.title = title
    target.group = group
    target.note = draft.note.trim()
    target.code = code
    target.readonly = draft.readonly
    currentId.value = target.id
  } else {
    const created: UserSnippet = {
      id: newSnippetId(),
      title,
      group,
      note: draft.note.trim(),
      code,
      readonly: draft.readonly
    }
    user.value = [...user.value, created]
    currentId.value = created.id
    if (activeGroup.value !== 'all' && activeGroup.value !== group) activeGroup.value = 'all'
  }

  if (!groups.value.includes(group)) customGroups.value = [...customGroups.value, group]
  persist()
  editing.value = null
  ui.toast(draft.id ? '已保存' : '已新增片段')
}

function removeCurrent() {
  const item = current.value
  if (!item || item.builtin) {
    ui.toast('内置片段不可删除')
    return
  }
  if (item.readonly) {
    ui.toast('已加只读锁，先解除只读')
    return
  }
  user.value = user.value.filter((s) => s.id !== item.id)
  persist()
  const next = items.value.find((i) => i.id !== item.id)
  if (next) currentId.value = next.id
  ui.toast('已删除')
}

function toggleReadonly() {
  const item = current.value
  if (!item || item.builtin) {
    ui.toast('内置片段固定只读')
    return
  }
  const target = user.value.find((s) => s.id === item.id)
  if (!target) return
  target.readonly = !target.readonly
  persist()
  ui.toast(target.readonly ? '已加只读锁' : '已解除只读')
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(current.value.code)
    ui.toast('代码已复制')
  } catch {
    ui.toast('复制失败，请手动选中')
  }
}

host.setStatus(`${list.value.length} 个片段 · 自定义 ${userCount.value} 个`)
</script>

<template>
  <div class="calc">
    <div class="calc-bar">
      <div class="seg" role="group" aria-label="分组">
        <button :aria-pressed="activeGroup === 'all'" @click="activeGroup = 'all'">全部</button>
        <button v-for="g in groups" :key="g" :aria-pressed="activeGroup === g" @click="activeGroup = g">{{ g }}</button>
      </div>
      <input v-model="query" class="ctl" style="min-width: 170px" placeholder="搜索标题 / 注释 / 代码" />
      <span class="spacer" />
      <span class="muted" style="font-size: 11.5px">{{ list.length }} 个 · 自定义 {{ userCount }}</span>
      <button class="btn sm primary" @click="startNew">新增片段</button>
    </div>

    <div class="calc-cols">
      <section class="calc-pane" style="min-height: 0">
        <h3>片段</h3>
        <div style="display: flex; flex-direction: column; gap: 2px; overflow: auto; min-height: 0">
          <button
            v-for="s in list"
            :key="s.id"
            class="nav-item"
            style="flex: none; height: auto; padding: 6px 10px"
            :aria-current="s.id === currentId && !editing"
            @click="currentId = s.id; editing = null; host.setStatus(s.title)"
          >
            <span style="flex: 1; min-width: 0">{{ s.title }}</span>
            <span class="count">{{ s.readonly && !s.builtin ? '只读' : s.group }}</span>
          </button>
          <span v-if="!list.length" class="crc-note" style="padding: 12px 4px">没有匹配的片段</span>
        </div>
      </section>

      <section v-if="editing" class="calc-pane" style="min-height: 0; overflow: auto">
        <h3>{{ editing.id ? '编辑片段' : '新增片段' }}</h3>
        <div class="calc-params">
          <label>标题<input v-model="editing.title" class="ctl" placeholder="例如：RS485 收发切换" /></label>
          <label>
            分类
            <input v-model="editing.group" class="ctl" list="snippet-groups" placeholder="选已有或直接输入新分类" />
            <datalist id="snippet-groups">
              <option v-for="g in groups" :key="g" :value="g" />
            </datalist>
          </label>
        </div>
        <label class="crc-note" style="display: grid; gap: 4px">
          注释（显示在代码上方）
          <textarea v-model="editing.note" class="calc-input" style="min-height: 64px" placeholder="一句话说明适用场景或注意事项" />
        </label>
        <label class="crc-note" style="display: grid; gap: 4px; flex: 1; min-height: 0">
          代码
          <textarea v-model="editing.code" class="calc-input" style="flex: 1" spellcheck="false" placeholder="粘贴代码" />
        </label>
        <div class="calc-bar">
          <label class="chk"><input v-model="editing.readonly" type="checkbox" />保存为只读（防止误改误删）</label>
          <span class="spacer" />
          <button class="btn sm" @click="cancelEdit">取消</button>
          <button class="btn sm primary" @click="saveEdit">保存</button>
        </div>
      </section>

      <section v-else class="calc-pane" style="min-height: 0">
        <h3>{{ current.title }} · {{ current.group }}</h3>
        <p class="crc-note" style="white-space: pre-line">{{ current.note || '（这个片段还没有写注释）' }}</p>
        <div class="codebox" style="flex: 1; min-height: 0; max-height: none">{{ current.code }}</div>
        <div class="calc-bar">
          <button class="btn sm primary" @click="copyCode">复制代码</button>
          <button v-if="current.builtin" class="btn sm" @click="startCopy">复制为我的片段</button>
          <template v-else>
            <button class="btn sm" :disabled="current.readonly" @click="startEdit">编辑</button>
            <button class="btn sm" @click="toggleReadonly">{{ current.readonly ? '解除只读' : '设为只读' }}</button>
            <button class="btn sm" :disabled="current.readonly" @click="removeCurrent">删除</button>
          </template>
          <span class="spacer" />
          <span class="crc-note">{{ current.builtin ? '内置片段，固定只读' : current.readonly ? '自定义片段 · 已加只读锁' : '自定义片段' }}</span>
        </div>
        <p class="crc-note">
          自定义片段保存在本机（localStorage），重装或清缓存会丢失，重要片段建议同时留一份到工程仓库。
          分类可以直接在编辑框里输入新名字，保存后自动出现在顶部页签。
        </p>
      </section>
    </div>
  </div>
</template>
