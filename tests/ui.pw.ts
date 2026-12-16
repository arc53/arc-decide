import { test, expect } from '@playwright/test'
import examples from '../src/examples.json' with { type: 'json' }

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`playground and challenge at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'Route a support request' })).toBeAttached()
    await expect(page.getByRole('contentinfo')).toHaveText('Built by the DocsGPT team')
    const pick = async (label: string, name: string) => {
      const select = page.getByLabel(label, { exact: true })
      if (await select.isVisible()) await select.selectOption({ label: name })
      else await page.getByRole('button', { name, exact: true }).click()
    }
    const noOverflow = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    await noOverflow()
    for (const example of examples) {
      await pick('Example', example.title)
      await expect(page.getByLabel('Input text')).toBeVisible()
      await expect(page.getByLabel('Input text')).toHaveValue(example.text)
      await noOverflow()
    }
    await page.getByText('Run decision').click()
    await expect(page.getByRole('alert')).toBeVisible()
    await page.getByLabel('Input text').fill('How can I cancel? 👋')
    await page.getByLabel('Decision question').fill('Choose a label')
    await page.getByLabel('Choice A', { exact: true }).fill('Account')
    await page.getByLabel('Choice B', { exact: true }).fill('General')
    await page.getByText('Add choice').click()
    await page.getByLabel('Choice C', { exact: true }).fill('Extra')
    await page.getByLabel('Remove choice C').click()
    await expect(page.getByLabel('Choice C', { exact: true })).toHaveCount(0)
    await page.getByRole('slider').first().press('End')
    await page.getByText('Share', { exact: true }).click()
    const url = await page.getByLabel('Share link').inputValue()
    await page.keyboard.press('Escape')
    await page.goto(url)
    await page.reload()
    await expect(page.getByLabel('Input text')).toHaveValue('How can I cancel? 👋')
    await expect(page.getByRole('slider').first()).toHaveValue('100')
    await page.getByText('Python', { exact: true }).click()
    await expect(page.locator('pre')).toContainText('How can I cancel? 👋')
    await page.getByLabel('Close', { exact: true }).click()
    await page.getByLabel('Use dark mode').click()
    await page.getByRole('button', { name: 'Challenge', exact: true }).click()
    for (const name of ['Easy', 'Medium', 'Hard']) {
      await pick('Difficulty', name)
      await page.getByRole('textbox').fill('distraction')
      await noOverflow()
    }
    await page.getByText('Playground', { exact: true }).click()
    await expect(page.getByLabel('Choice B', { exact: true })).toHaveValue('General')
  })
}
