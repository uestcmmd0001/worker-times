<script setup>
import { ref, nextTick } from 'vue'
import { Plus, X, Check, Circle } from 'lucide-vue-next'
const props = defineProps({ title: String, tasks: Array, empty: String, start: String, end: String, today: String })
const emit = defineEmits(['add', 'toggle', 'remove'])
const editing = ref(false)
const inputTitle = ref('')
const date = ref('')
const input = ref(null)
async function openEditor() {
  editing.value = true
  date.value = props.start
  await nextTick()
  input.value?.focus()
}
function submit() {
  const name = inputTitle.value.trim()
  const dueDate = props.start === props.end ? props.start : date.value
  if (!name || !props.start || dueDate < props.start || dueDate > props.end) return
  emit('add', { title: name, date: dueDate })
  inputTitle.value = ''
  editing.value = false
}
</script>

<template>
  <section class="tasks">
    <div class="section-head">
      <h2>{{ props.title }}<span class="count">{{ tasks.filter(t => !t.done).length }}</span></h2>
      <button v-if="start" type="button" class="icon add" :aria-label="'新增' + props.title" :disabled="!start" @click="editing ? editing = false : openEditor()">
        <X v-if="editing" :size="16" /><Plus v-else :size="18" />
      </button>
    </div>
    <form v-if="editing && start" class="task-form" @submit.prevent="submit" @keydown.esc="editing = false">
      <input ref="input" v-model="inputTitle" maxlength="120" placeholder="输入事项，按回车添加" aria-label="事项标题" required>
      <input v-if="start !== end" v-model="date" type="date" :min="start" :max="end" aria-label="到期日期" required>
      <button class="small-primary">添加</button>
    </form>
    <p v-if="!tasks.length" class="empty">{{ empty }}</p>
    <ul v-else class="task-rows">
      <li v-for="task in tasks" :key="task.id" :class="{ done: task.done }">
        <button class="icon toggle" :aria-label="(task.done ? '取消完成 ' : '完成 ') + task.title" :aria-pressed="task.done" @click="$emit('toggle', task)">
          <Check v-if="task.done" :size="13" /><Circle v-else :size="17" />
        </button>
        <span class="task-title">{{ task.title }}</span>
        <span v-if="task.date !== today" class="due" :class="{ overdue: task.date < today && !task.done }">{{ task.date < today && !task.done ? '逾期' : task.date.slice(5).replace('-', '/') }}</span>
        <button class="icon delete" :aria-label="'删除 ' + task.title" @click="$emit('remove', task)"><X :size="14" /></button>
      </li>
    </ul>
  </section>
</template>
