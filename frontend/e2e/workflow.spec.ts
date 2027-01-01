import { expect, test, type Page } from '@playwright/test'

const complete = async (page: Page, remarks: string) => {
  await page.getByLabel('Status').selectOption('COMPLETED')
  await page.getByLabel('Personal remarks').fill(remarks)
  await page.getByLabel('GitHub repository link').fill('https://github.com/example/repo')
  await page.getByRole('button', { name: 'Save progress' }).click()
  await expect(page.getByText('Progress saved.')).toBeVisible()
}

test('main learning workflow, then offline', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.install()
  await page.goto('/')
  await page.getByLabel('Username').fill('owner')
  await page.getByLabel('Password').fill('e2e-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await page.getByRole('link', { name: 'Programmes' }).click()
  await expect(page.getByRole('heading', { name: '100 Days of Python' })).toBeVisible()
  await page.getByRole('link', { name: 'Roadmap' }).click()
  await page.getByRole('link', { name: /^Day 1,/ }).click()
  const exercises = page.getByRole('main').locator('a[href*="/exercises/"]')
  await exercises.first().click()
  await complete(page, 'first one')
  await page.getByRole('link', { name: 'Back to day' }).click()
  await exercises.nth(1).click()
  await complete(page, 'second one')
  await page.getByRole('link', { name: 'Back to day' }).click()
  await expect(page.getByText('2 of 2 completed (100%)')).toBeVisible()

  await page.getByRole('link', { name: 'Journal' }).click()
  await page.getByRole('button', { name: 'New entry' }).click()
  await page.getByLabel('Title').fill('Day one')
  await page.getByLabel('Entry (Markdown)').fill('**Done**')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('heading', { name: 'Day one' })).toBeVisible()

  await page.getByRole('link', { name: 'Study timer' }).click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.clock.fastForward('02:00')
  await page.getByRole('button', { name: 'Finish and save' }).click()
  await expect(page.getByText('Total focus time: 2 minutes')).toBeVisible()

  await page.getByRole('link', { name: 'Analytics' }).click()
  await expect(page.getByText('2 of 200 (1%)')).toBeVisible()
  await expect(page.locator('.recharts-bar-rectangle path').first()).toBeVisible()
  await page.screenshot({ path: 'test-results/analytics.png' })

  await page.getByRole('link', { name: 'Settings' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'progress CSV' }).click()
  expect((await download).suggestedFilename()).toBe('progress.csv')

  await page.getByRole('link', { name: 'Roadmap' }).click()
  await page.getByRole('link', { name: /^Day 1,/ }).click()
  await exercises.first().click()
  await page.getByLabel('Status').selectOption('NEEDS_REVISION')
  await page.getByRole('button', { name: 'Save progress' }).click()
  await expect(page.getByText('Progress saved.')).toBeVisible()
  await page.getByRole('link', { name: 'Revision centre' }).click()
  await expect(page.getByText('Your remarks: first one')).toBeVisible()

  // Offline: reload a visited exercise, change it, reconnect.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.getByRole('link', { name: 'Roadmap' }).click()
  await page.getByRole('link', { name: /^Day 1,/ }).click()
  await exercises.nth(1).click()
  await expect(page.getByLabel('Status')).toHaveValue('COMPLETED')
  await page.reload()
  await expect(page.getByLabel('Status')).toHaveValue('COMPLETED')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByLabel('Personal remarks')).toHaveValue('second one')
  await page.getByLabel('Personal remarks').fill('edited offline')
  await page.getByRole('button', { name: 'Save progress' }).click()
  await expect(page.getByText('It will sync later.')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByRole('region', { name: 'Sync status' })).toBeHidden()
  await page.reload()
  await expect(page.getByLabel('Personal remarks')).toHaveValue('edited offline')

  await page.setViewportSize({ width: 390, height: 800 })
  // Wait for each page's data, so the width check covers the loaded layout.
  for (const [path, loaded] of [
    ['/', 'Recent activity'],
    ['/roadmap', 'Green: day complete'],
    ['/programmes', 'Export JSON'],
    ['/search', 'Showing the first 100'],
    ['/analytics', 'Stage completion'],
  ]) {
    await page.goto(path)
    await expect(page.getByText(loaded).first()).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect.soft(overflow, `sideways scroll on ${path}`).toBeLessThanOrEqual(0)
  }
  await page.screenshot({ path: 'test-results/mobile.png' })
  expect(errors).toEqual([])
})
