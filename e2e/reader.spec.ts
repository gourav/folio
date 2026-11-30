import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => indexedDB.deleteDatabase('folio'))
  await page.reload()
  await page.getByTestId('upload-input').setInputFiles('e2e/fixtures/styled.epub')
  await page.getByRole('link', { name: 'Read Styled Fixture' }).click()
  await expect(status(page)).toContainText('Page 1 of')
})

test('overrides publisher colors, fonts and sizes from every source', async ({ page }) => {
  const s = await sectionStyles(page)

  // Theme "white" at the default size step (20px); the book's <style>, linked
  // CSS, inline styles and <font> tags asked for magenta/Impact/48px.
  expect(s.bodyColor).toBe('rgb(0, 0, 0)')
  expect(s.bodyBg).toBe('rgb(255, 255, 255)')
  expect(s.bodyFont).toContain('Literata')
  expect(s.bodySize).toBe('20px')
  expect(s.pColor).toBe('rgb(0, 0, 0)')
  expect(s.pBg).toBe('rgba(0, 0, 0, 0)')
  expect(s.pFont).toContain('Literata')
  expect(s.pSize).toBe('20px')
  expect(s.publisherStyles).toBe(0)
})

test('does not run scripts or event handlers from the book', async ({ page }) => {
  const s = await sectionStyles(page)

  expect(s.pwned).toBeUndefined()
  expect(s.attrs).toEqual([null, null])
})

test('theme, font, size and columns apply live and persist across reloads', async ({ page }) => {
  await page.getByRole('button', { name: 'Reader settings' }).click()
  await page.getByRole('radio', { name: 'Green' }).click()
  await page.getByRole('radio', { name: 'Sans' }).click()
  await page.getByRole('button', { name: 'Larger text' }).click()
  await page.getByRole('radio', { name: 'One' }).click()

  const live = await sectionStyles(page)
  expect(live.bodyBg).toBe('rgb(195, 230, 205)')
  expect(live.bodyColor).toBe('rgb(47, 60, 55)')
  expect(live.bodyFont).toContain('Open Sans')
  expect(live.bodySize).toBe('22px')

  await page.reload()
  await expect(status(page)).toContainText('Page 1 of')

  const after = await sectionStyles(page)
  expect(after.bodyBg).toBe('rgb(195, 230, 205)')
  expect(after.bodyFont).toContain('Open Sans')
  expect(after.bodySize).toBe('22px')
})

test('arrow keys and buttons turn pages', async ({ page }) => {
  const first = await status(page).innerText()

  await page.keyboard.press('ArrowRight')
  await expect(status(page)).not.toHaveText(first)
  const second = await status(page).innerText()

  await page.waitForTimeout(300) // foliate ignores turns during a short page-turn lock
  await page.getByRole('button', { name: 'Previous page' }).click()
  await expect(status(page)).toHaveText(first)

  await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(status(page)).toHaveText(second)
})

test('resumes at the saved position after a reload', async ({ page }) => {
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(250)
  }
  const before = await status(page).innerText()
  expect(before).not.toContain('Page 1 of')
  await page.waitForTimeout(800) // progress is saved with a short debounce

  await page.reload()

  await expect(status(page)).toHaveText(before)
})

test('reaching the end marks the book finished in the library', async ({ page }) => {
  await page.getByLabel('Position in book').fill('1000')
  await expect(status(page)).toContainText('100%')
  await page.waitForTimeout(800)

  await page.getByRole('link', { name: 'Back to library' }).click()

  await expect(page.locator('.badge--done')).toHaveText('Finished')
})

test('a book in progress appears under Continue reading', async ({ page }) => {
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(800)

  await page.getByRole('link', { name: 'Back to library' }).click()

  await expect(page.getByRole('heading', { name: 'Continue reading' })).toBeVisible()
})

/** Computed styles of the first paragraph and body of the displayed section. */
async function sectionStyles(page: Page) {
  return page.evaluate(() => {
    const reader = (window as unknown as { __folio: { currentDocument(): Document | undefined } })
      .__folio
    const doc = reader.currentDocument()!
    const body = doc.defaultView!.getComputedStyle(doc.body)
    const p = doc.defaultView!.getComputedStyle(doc.querySelector('p')!)
    return {
      bodyColor: body.color,
      bodyBg: body.backgroundColor,
      bodyFont: body.fontFamily,
      bodySize: body.fontSize,
      pColor: p.color,
      pBg: p.backgroundColor,
      pFont: p.fontFamily,
      pSize: p.fontSize,
      pwned: (doc.defaultView as unknown as { __pwned?: number }).__pwned,
      attrs: [
        doc.documentElement.getAttribute('data-pwned'),
        doc.body.getAttribute('data-onload'),
      ],
      publisherStyles: doc.querySelectorAll('link[rel~=stylesheet]').length,
    }
  })
}

function status(page: Page) {
  return page.getByTestId('page-status')
}
