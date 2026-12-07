import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { port: 1421 } })
await server.listen()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.OFFWORK_CHROMIUM })
  const page = await browser.newPage({ viewport: { width: 360, height: 520 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.setFixedTime(new Date(2026, 10, 3, 8, 45))
  await page.goto('http://127.0.0.1:1421')
  await page.getByRole('button', { name: '上班打卡' }).click()
  assert.equal(await page.locator('.end-label strong').textContent(), '17:25')

  for (const [list, title] of [['今日待办', '发出评审稿'], ['本周待办', '整理本周进展']]) {
    await page.getByRole('button', { name: '新增' + list }).click()
    await page.getByRole('textbox', { name: '事项标题' }).fill(title)
    await page.getByRole('button', { name: '添加', exact: true }).click()
    await page.getByText(title, { exact: true }).waitFor()
  }
  await page.getByRole('button', { name: '完成 发出评审稿' }).click()
  await page.getByRole('button', { name: '删除 发出评审稿' }).focus()
  await page.getByRole('button', { name: '删除 发出评审稿' }).click()
  assert.equal(await page.getByText('发出评审稿', { exact: true }).count(), 0)
  await page.getByRole('button', { name: '撤销' }).click()
  await page.reload()
  await page.getByRole('button', { name: '已打卡 08:45' }).waitFor()
  assert.equal(await page.getByRole('button', { name: '取消完成 发出评审稿' }).getAttribute('aria-pressed'), 'true')
  assert.equal(await page.getByText('整理本周进展', { exact: true }).count(), 1)

  await page.getByRole('button', { name: '已打卡 08:45' }).click()
  await page.locator('dialog[open] input').fill('08:20')
  await page.getByRole('button', { name: '保存' }).click()
  assert.equal(await page.locator('.end-label strong').textContent(), '17:10')

  await page.clock.setFixedTime(new Date(2026, 10, 4, 9, 1))
  await page.getByRole('button', { name: '上班打卡' }).click()
  assert.equal(await page.locator('dialog[open] input').inputValue(), '')
  assert.deepEqual(errors, [])
  console.log('UI flow passed: clock-in, revised end time, task CRUD, undo, reload and blank late-entry form.')
} finally {
  await browser?.close()
  await server.close()
}
