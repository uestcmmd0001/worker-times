import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkIn, schedule, splitTasks, defaults } from '../src/schedule.mjs'

const at = (h, m, s = 0, day = 3) => new Date(2026, 10, day, h, m, s)
test('早到和准时均在 17:10 下班', () => {
  assert.equal(checkIn('08:20', defaults), 1030)
  assert.equal(checkIn('08:30', defaults), 1030)
})
test('08:45 延后至 17:25，09:00 延后至 17:40', () => {
  assert.equal(checkIn('08:45', defaults), 1045)
  assert.equal(checkIn('09:00', defaults), 1060)
  assert.equal(checkIn('09:01', defaults), null)
  assert.equal(checkIn('08:60', defaults), null)
})
test('午休窗口固定，下午以实际下班时间为准', () => {
  const record = { date: '2026-11-03', time: '08:45' }
  assert.equal(schedule(at(8, 0), defaults).label, '距上班打卡')
  assert.equal(schedule(at(11, 29), defaults, record).remaining, 60)
  assert.equal(schedule(at(11, 30), defaults, record).remaining, 7200)
  assert.equal(schedule(at(12, 30), defaults, record).progress, schedule(at(11, 30), defaults, record).progress)
  assert.equal(schedule(at(13, 30), defaults, record).remaining, 14100)
  assert.equal(schedule(at(17, 24, 59), defaults, record).remaining, 1)
  assert.equal(schedule(at(17, 25), defaults, record).label, '今天已下班')
  assert.equal(schedule(at(17, 10, 0, 4), defaults, record).label, '今天已下班')
  assert.equal(schedule(at(10, 0, 0, 7), defaults).label, '今天休息')
})
test('今日、本周和逾期待办保持可见且不重复', () => {
  const dates = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-08', '2026-11-09']
  const tasks = dates.map(date => ({ date, done: false }))
  const result = splitTasks(tasks, at(9, 0))
  assert.deepEqual(result.today, tasks.slice(0, 3))
  assert.deepEqual(result.week, tasks.slice(3, 4))
  assert.deepEqual(result.later, tasks.slice(4))
})
