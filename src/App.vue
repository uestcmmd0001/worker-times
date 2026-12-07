<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { ArrowUpRight, Check, Clock3, Minus, Settings2, X } from 'lucide-vue-next'
import TaskList from './TaskList.vue'
import { checkIn, clockLabel, currentTime, defaults, localDate, minuteLabel, minutes, schedule, splitTasks } from './schedule.mjs'
import { desktop, hidePanel, launchAtLogin, readState, setLaunchAtLogin, setOnTop, writeState } from './platform.js'

const now = ref(new Date())
const settings = ref({ ...defaults, onTop: false })
const tasks = ref([])
const record = ref(null)
const loaded = ref(false)
const ready = ref(false)
const startup = ref(false)
const savingStartup = ref(false)
const error = ref('')
const removed = ref(null)
const editTime = ref('')
const timeDialog = ref(null)
const settingsDialog = ref(null)
const draft = ref({})
const today = computed(() => localDate(now.value))
const checked = computed(() => record.value?.date === today.value)
const workday = computed(() => settings.value.workdays.includes(now.value.getDay()))
const status = computed(() => schedule(now.value, settings.value, record.value))
const groups = computed(() => splitTasks(tasks.value, now.value))
const dateLabel = computed(() => new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(now.value))
const week = computed(() => {
  const d = now.value
  const sunday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (7 - d.getDay()) % 7)
  const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  return { start: localDate(tomorrow) <= localDate(sunday) ? localDate(tomorrow) : '', end: localDate(sunday) }
})
let interval
let stopQuitListener
let saveQueue = Promise.resolve()
onMounted(async () => {
  interval = setInterval(() => { now.value = new Date() }, 250)
  try {
    if (desktop) {
      stopQuitListener = await listen('panel-quit-requested', async () => {
        await nextTick()
        await saveQueue
        await invoke('quit_panel')
      })
    }
    const saved = await readState()
    if (saved) {
      settings.value = { ...settings.value, ...saved.settings }
      tasks.value = saved.tasks ?? []
      record.value = saved.record ?? null
    }
    ready.value = true
  } catch {
    error.value = '读取本地数据失败，请重启应用后再试。'
  } finally {
    loaded.value = true
  }
  if (ready.value) {
    try {
      startup.value = await launchAtLogin()
      await setOnTop(settings.value.onTop)
    } catch {
      error.value = '无法读取桌面设置。'
    }
  }
})
onUnmounted(() => {
  clearInterval(interval)
  stopQuitListener?.()
})
watch([settings, tasks, record], () => {
  if (!ready.value) return
  const snapshot = JSON.parse(JSON.stringify({ settings: settings.value, tasks: tasks.value, record: record.value }))
  saveQueue = saveQueue.then(() => writeState(snapshot)).catch(() => {
    error.value = '本地保存失败，最近的修改可能无法在重启后恢复。'
  })
}, { deep: true })
function saveCheckIn(time) {
  now.value = new Date()
  if (!workday.value) {
    error.value = '今天是休息日。'
    return false
  }
  if (checkIn(time, settings.value) === null || time > currentTime(now.value)) {
    error.value = `请选择今天已经过去的时间，最晚 ${settings.value.latest}。`
    return false
  }
  record.value = { date: today.value, time }
  error.value = ''
  return true
}
function openTimeEditor() {
  editTime.value = checked.value ? record.value.time : ''
  timeDialog.value.showModal()
}
function clockIn() {
  now.value = new Date()
  if (checked.value || currentTime(now.value) > settings.value.latest) {
    openTimeEditor()
    return
  }
  saveCheckIn(currentTime(now.value))
}
function submitTime() {
  if (saveCheckIn(editTime.value)) timeDialog.value.close()
}
function addTask(task) {
  tasks.value.push({ ...task, id: crypto.randomUUID(), done: false })
}
function removeTask(task) {
  removed.value = { task, index: tasks.value.indexOf(task) }
  tasks.value.splice(removed.value.index, 1)
}
function undo() {
  tasks.value.splice(removed.value.index, 0, removed.value.task)
  removed.value = null
}
function openSettings() {
  draft.value = { ...settings.value, workdays: [...settings.value.workdays] }
  settingsDialog.value.showModal()
}
async function submitSettings() {
  const d = draft.value
  const [start, latest, lunch, resume, end] = [d.start, d.latest, d.lunch, d.resume, d.end].map(minutes)
  if (!(start <= latest && latest < lunch && lunch < resume && resume < end && end + latest - start < 1440) || !d.workdays.length) {
    error.value = '请检查作息顺序、工作日和顺延后的最晚下班时间。'
    return
  }
  if (checked.value && checkIn(record.value.time, d) === null) {
    error.value = '最晚打卡时间须覆盖今天已经记录的打卡时间。'
    return
  }
  try {
    await setOnTop(d.onTop)
    settings.value = d
    error.value = ''
    settingsDialog.value.close()
  } catch {
    error.value = '无法修改窗口置顶设置。'
  }
}
async function toggleStartup() {
  savingStartup.value = true
  try {
    await setLaunchAtLogin(!startup.value)
    startup.value = await launchAtLogin()
  } catch {
    error.value = '无法修改登录自启动，请检查系统设置。'
  } finally {
    savingStartup.value = false
  }
}
async function collapse() {
  await nextTick()
  await saveQueue
  try { await hidePanel() } catch { error.value = '无法收起面板。' }
}
function drag(event) {
  if (desktop && event.button === 0 && !event.target.closest('button')) {
    getCurrentWindow().startDragging().catch(() => {})
  }
}
const fields = [
  ['start', '标准打卡'], ['latest', '最晚打卡'], ['lunch', '上午下班'],
  ['resume', '下午上班'], ['end', '标准下班'],
]
</script>

<template>
  <main class="panel">
    <header class="titlebar" @mousedown="drag">
      <div class="brand"><Clock3 :size="16" :stroke-width="2.2" /> 准点</div>
      <div class="tools">
        <button v-if="desktop" class="icon" aria-label="收起面板" title="收起面板" @click="collapse"><Minus :size="16" /></button>
        <button class="icon" aria-label="设置" title="设置" :disabled="!ready" @click="openSettings"><Settings2 :size="17" /></button>
      </div>
    </header>

    <section class="timer" aria-label="工作倒计时">
      <div class="timer-top">
        <span class="date-label">{{ dateLabel }}</span>
        <button v-if="workday" class="check-in" :class="{ checked }" :disabled="!ready" @click="clockIn">
          <Check v-if="checked" :size="14" /><ArrowUpRight v-else :size="14" />
          {{ checked ? '已打卡 ' + record.time : '上班打卡' }}
        </button>
      </div>
      <div class="time-block">
        <p class="time-label">{{ status.remaining ? status.label : workday ? '今日工作结束' : '工作日再见' }}</p>
        <p class="clock" :class="{ greeting: !status.remaining }">{{ status.remaining ? clockLabel(status.remaining) : status.label }}</p>
      </div>
      <div v-if="workday" class="timer-bottom">
        <div class="progress" role="progressbar" aria-label="今日工作进度" :aria-valuenow="Math.floor(status.progress * 100)">
          <span :style="{ width: status.progress * 100 + '%' }"></span>
        </div>
        <div class="end-label"><span>今日下班</span><strong>{{ minuteLabel(status.end) }}</strong></div>
      </div>
    </section>

    <div v-if="ready" class="lists">
      <TaskList title="今日待办" :tasks="groups.today" empty="今天还没有待办" :start="today" :end="today" :today="today" @add="addTask" @remove="removeTask" @toggle="task => task.done = !task.done" />
      <TaskList title="本周待办" :tasks="groups.week" :empty="week.start ? '本周其余日期还没有待办' : '本周已到最后一天'" :start="week.start" :end="week.end" :today="today" @add="addTask" @remove="removeTask" @toggle="task => task.done = !task.done" />
      <details v-if="groups.later.length">
        <summary>其他待办 <span>{{ groups.later.length }}</span></summary>
        <TaskList title="其他待办" :tasks="groups.later" :today="today" @remove="removeTask" @toggle="task => task.done = !task.done" />
      </details>
    </div>
    <p v-else-if="!loaded" class="empty loading">正在读取本地待办…</p>

    <div v-if="error" class="toast error" role="alert">{{ error }}<button class="icon" aria-label="关闭提示" @click="error = ''"><X :size="14" /></button></div>
    <div v-else-if="removed" class="toast" role="status">已删除待办<button class="text-button" @click="undo">撤销</button><button class="icon" aria-label="关闭提示" @click="removed = null"><X :size="14" /></button></div>

    <dialog ref="timeDialog" @close="error = ''">
      <form @submit.prevent="submitTime">
        <h2>{{ checked ? '更正打卡时间' : '补录打卡时间' }}</h2>
        <p>最晚 {{ settings.latest }}。迟于 {{ settings.start }} 的分钟数将计入今天的下班时间。</p>
        <label class="setting-row">实际打卡 <input v-model="editTime" type="time" :max="settings.latest" required></label>
        <p v-if="error" class="dialog-error" role="alert">{{ error }}</p>
        <div class="dialog-actions"><button type="button" @click="timeDialog.close()">取消</button><button class="primary">保存</button></div>
      </form>
    </dialog>

    <dialog ref="settingsDialog" @close="error = ''">
      <form @submit.prevent="submitSettings">
        <h2>设置</h2>
        <label v-for="[key, label] in fields" :key="key" class="setting-row">{{ label }}<input v-model="draft[key]" type="time" required></label>
        <fieldset>
          <legend>工作日</legend>
          <label v-for="(day, index) in '一二三四五六日'" :key="day" class="day">
            <input v-model="draft.workdays" type="checkbox" :value="(index + 1) % 7" :aria-label="'周' + day">{{ day }}
          </label>
        </fieldset>
        <label v-if="desktop" class="setting-row">始终置顶 <input v-model="draft.onTop" type="checkbox"></label>
        <label v-if="desktop" class="setting-row">登录后自动启动 <input type="checkbox" :checked="startup" :disabled="savingStartup" @change="toggleStartup"></label>
        <p v-if="error" class="dialog-error" role="alert">{{ error }}</p>
        <div class="dialog-actions"><button type="button" @click="settingsDialog.close()">取消</button><button class="primary">保存</button></div>
      </form>
    </dialog>
  </main>
</template>
