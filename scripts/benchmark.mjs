import { readFile, writeFile } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const records = JSON.parse(await readFile('.reference/expected.json', 'utf8'))
const server = await preview({ preview: { host: '127.0.0.1', port: 4863, strictPort: true } })
const profile = '.reference/browser'
const browser = await chromium.launchPersistentContext(profile, {
  channel: process.env.CHANNEL || undefined,
})
const page = await browser.newPage()
const base = 'http://127.0.0.1:4863/arc-decide/'
const report = []
const repeats = Number(process.env.REPEATS || 1)
const errors = []
async function run() {
  await page.getByRole('button', { name: 'Run decision' }).click()
  await page.locator('.scores, [role=alert]').first().waitFor({ timeout: 240000 })
  const error = await page.locator('[role=alert]').allTextContents()
  assert(!error.length, error.join(' '))
  await page.getByText('Raw JSON').click()
  const data = JSON.parse(await page.locator('pre').innerText())
  await page.getByLabel('Close', { exact: true }).click()
  return data
}
try {
  console.log('Browser', browser.browser()?.version(), process.platform, process.arch)
  for (const mode of ['auto', 'wasm']) {
    await page.goto(base + '?runtime=' + mode)
    await page.getByLabel('Example', { exact: true }).waitFor()
    const warmup = await run()
    console.log(mode, 'first inference', warmup.runtime, warmup.latency_ms)
    if (mode === 'wasm') assert.equal(warmup.runtime, 'WASM')
    for (const [index, { case: task, result }] of records.entries()) {
      await page.getByLabel('Example', { exact: true }).selectOption(String(index))
      if (task.title === 'Custom decision') {
        await page.getByLabel('Input text').fill(task.text)
        await page.getByLabel('Decision question').fill(task.question)
        for (const [i, c] of task.choices.entries()) {
          if (i >= 2) await page.getByText('Add choice').click()
          await page.getByLabel('Choice ' + String.fromCharCode(i + 65), { exact: true }).fill(c)
        }
      }
      const times = []
      for (let n = 0; n < repeats; n++) {
        const output = await run()
        times.push(output.latency_ms)
        const delta = (key) =>
          Math.max(...task.choices.map((name) => Math.abs(output[key][name] - result[key][name])))
        const row = {
          title: task.title,
          runtime: output.runtime,
          ms: output.latency_ms,
          probability: delta('probabilities'),
          fit: delta('fits'),
          winner: output.choice,
          reason: output.reason,
        }
        report.push(row)
        if (row.winner !== result.choice || !(row.probability < 0.02 && row.fit < 0.02))
          errors.push(row)
        if (task.title === 'None of the above') assert.equal(output.reason, 'none')
      }
      console.log(report.at(-1), 'times', times.map(Math.round))
    }
  }
  await writeFile('.reference/benchmark.json', JSON.stringify(report, null, 2))
  assert.deepEqual(
    errors,
    [],
    'Browser vs Python exceeded the two percentage point tolerance or disagreed on a winner',
  )
} finally {
  await browser.close()
  await server.close()
}
