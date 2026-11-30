import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => indexedDB.deleteDatabase('folio'))
  await page.reload()
})

test('shows a friendly message before any highlight exists', async ({ page }) => {
  await page.getByRole('link', { name: 'Quotes' }).click()

  await expect(page.getByRole('heading', { name: 'No quotes yet' })).toBeVisible()
})

test('lists a highlight under Quotes and jumps back to its page', async ({ page }) => {
  await openBookAndHighlightFirstParagraph(page, 'Styled Fixture')
  await page.getByLabel('Position in book').fill('1000')
  await expect(status(page)).not.toContainText('Page 1 of')

  await page.getByRole('link', { name: 'Back to library' }).click()
  await page.getByRole('link', { name: 'Quotes' }).click()
  const quote = page.locator('.quote')
  await expect(quote).toHaveCount(1)
  await expect(quote).toContainText('Chapter 1 paragraph 1.')
  await expect(quote).toContainText('Styled Fixture')

  await quote.getByRole('link', { name: /Open in Styled Fixture/ }).click()

  await expect(status(page)).toContainText('Page 1 of')
  await expect.poll(() => drawnHighlightCount(page)).toBe(1)
  await expect(page).toHaveURL(/\/read\/styled-fixture$/)
})

test('the Jump to page button opens the book at the highlight too', async ({ page }) => {
  await openBookAndHighlightFirstParagraph(page, 'Styled Fixture')
  await page.getByLabel('Position in book').fill('1000')
  await page.getByRole('link', { name: 'Back to library' }).click()
  await page.getByRole('link', { name: 'Quotes' }).click()

  await page.getByRole('link', { name: /Jump to page/ }).click()

  await expect(status(page)).toContainText('Page 1 of')
})

test('the dashboard highlights tile opens the quotes page', async ({ page }) => {
  await openBookAndHighlightFirstParagraph(page, 'Styled Fixture')
  await page.getByRole('link', { name: 'Back to library' }).click()

  await page.getByRole('link', { name: /Highlights/ }).click()

  await expect(page).toHaveURL(/\/quotes$/)
  await expect(page.locator('.quote')).toHaveCount(1)
})

test('search and the book filter narrow the list', async ({ page }) => {
  await openBookAndHighlightFirstParagraph(page, 'Styled Fixture')
  await page.getByRole('link', { name: 'Back to library' }).click()
  await page.getByRole('link', { name: 'Quotes' }).click()

  await page.getByLabel('Search quotes').fill('zebra')
  await expect(page.getByText('No quotes match.')).toBeVisible()

  await page.getByLabel('Search quotes').fill('paragraph 1')
  await expect(page.locator('.quote')).toHaveCount(1)

  await page.getByLabel('Filter by book').selectOption({ label: 'Styled Fixture' })
  await expect(page.locator('.quote')).toHaveCount(1)
})

test('copies a quote with its source', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openBookAndHighlightFirstParagraph(page, 'Styled Fixture')
  await page.getByRole('link', { name: 'Back to library' }).click()
  await page.getByRole('link', { name: 'Quotes' }).click()

  await page.locator('.quote').getByRole('button', { name: 'Copy' }).click()

  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /^“Chapter 1 paragraph 1\..*” — Styled Fixture, Pat Publisher$/,
  )
})

async function openBookAndHighlightFirstParagraph(page: Page, title: string) {
  await page.getByTestId('upload-input').setInputFiles('e2e/fixtures/styled.epub')
  await page.getByRole('link', { name: `Read ${title}` }).click()
  await expect(status(page)).toContainText('Page 1 of')
  await page.evaluate(() => {
    const reader = (window as unknown as { __folio: { currentDocument(): Document | undefined } })
      .__folio
    const doc = reader.currentDocument()!
    const selection = doc.getSelection()!
    const range = doc.createRange()
    range.selectNodeContents(doc.querySelector('p')!)
    selection.removeAllRanges()
    selection.addRange(range)
    doc.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  })
  await page
    .getByRole('toolbar', { name: 'Selection actions' })
    .getByRole('button', { name: 'Highlight' })
    .click()
  await expect.poll(() => drawnHighlightCount(page)).toBe(1)
}

function status(page: Page) {
  return page.getByTestId('page-status')
}

async function drawnHighlightCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const view = document.querySelector('foliate-view') as HTMLElement & {
      renderer: { getContents(): { overlayer?: { element: Element } }[] }
    }
    const overlayer = view.renderer.getContents()[0]?.overlayer
    return overlayer ? overlayer.element.querySelectorAll('g').length : 0
  })
}
