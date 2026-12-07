export const defaults = {
  start: '08:30', latest: '09:00', lunch: '11:30', resume: '13:30', end: '17:10',
  workdays: [1, 2, 3, 4, 5],
}
const pad = n => String(n).padStart(2, '0')
export const localDate = date => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
export const minuteLabel = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`
export const currentTime = date => minuteLabel(date.getHours() * 60 + date.getMinutes())
export function minutes(time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}
export function checkIn(time, settings) {
  const actual = minutes(time)
  if (!Number.isFinite(actual) || actual > minutes(settings.latest)) return null
  return minutes(settings.end) + Math.max(0, actual - minutes(settings.start))
}
export function schedule(now, settings, record) {
  const start = minutes(settings.start)
  const lunch = minutes(settings.lunch)
  const resume = minutes(settings.resume)
  const effectiveEnd = record?.date === localDate(now) ? checkIn(record.time, settings) : null
  const end = effectiveEnd ?? minutes(settings.end)
  const result = { end, remaining: 0, progress: 0, label: '今天休息' }
  if (!settings.workdays.includes(now.getDay())) return result
  const at = n => new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(n / 60), n % 60)
  const workStart = effectiveEnd === null ? start : Math.max(start, minutes(record.time))
  const elapsed = (now - at(workStart)) / 60000
  const morning = lunch - workStart
  const afternoon = Math.max(0, (now - at(resume)) / 60000)
  result.progress = Math.min(1, (Math.max(0, Math.min(morning, elapsed)) + afternoon) / (morning + end - resume))
  for (const [time, label] of [[start, '距上班打卡'], [lunch, '距午休'], [resume, '距下午上班'], [end, '距下班']]) {
    const remaining = Math.ceil((at(time) - now) / 1000)
    if (remaining > 0) return { ...result, label, remaining }
  }
  return { ...result, label: '今天已下班' }
}
export function clockLabel(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(pad).join(':')
}
export function splitTasks(tasks, now) {
  const today = localDate(now)
  const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - now.getDay()) % 7)
  const weekEnd = localDate(sunday)
  return {
    today: tasks.filter(task => task.date === today || (task.date < today && !task.done)),
    week: tasks.filter(task => task.date > today && task.date <= weekEnd),
    later: tasks.filter(task => task.date > weekEnd || (task.date < today && task.done)),
  }
}
