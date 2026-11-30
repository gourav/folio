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

  // Theme "white", Bitter, at the default size step (20px); the book's <style>, linked
  // CSS, inline styles and <font> tags asked for magenta/Impact/48px.
  expect(s.bodyColor).toBe('rgb(0, 0, 0)')
  expect(s.bodyBg).toBe('rgb(255, 255, 255)')
  expect(s.bodyFont).toContain('Bitter')
  expect(s.bodySize).toBe('20px')
  expect(s.pColor).toBe('rgb(0, 0, 0)')
  expect(s.pBg).toBe('rgba(0, 0, 0, 0)')
  expect(s.pFont).toContain('Bitter')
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

test('line height and paragraph spacing are remembered per book', async ({ page }) => {
  const defaults = await sectionStyles(page)
  expect(defaults.pLineHeight).toBe('32px') // 1.6 x 20px
  expect(defaults.pMarginTop).toBe('0px') // paragraphs are separated by their indent

  await page.getByRole('button', { name: 'Reader settings' }).click()
  await page.getByRole('button', { name: 'Increase line height' }).click()
  await page.getByRole('button', { name: 'Increase paragraph spacing' }).click()

  const changed = await sectionStyles(page)
  expect(changed.pLineHeight).toBe('36px') // 1.8 x 20px
  expect(changed.pMarginTop).toBe('5px') // 0.25em

  await page.reload()
  await expect(status(page)).toContainText('Page 1 of')
  const reloaded = await sectionStyles(page)
  expect(reloaded.pLineHeight).toBe('36px')
  expect(reloaded.pMarginTop).toBe('5px')

  // Another book is unaffected.
  await page.getByRole('link', { name: 'Back to library' }).click()
  await page.getByTestId('upload-input').setInputFiles('e2e/fixtures/sample.epub')
  await page.getByRole('link', { name: 'Read Sample Book' }).click()
  await expect(status(page)).toContainText('Page 1 of')
  const other = await sectionStyles(page)
  expect(other.pLineHeight).toBe('32px')

  // Resetting restores the defaults for the first book only.
  await page.getByRole('link', { name: 'Back to library' }).click()
  await page.getByRole('link', { name: 'Read Styled Fixture' }).click()
  await expect(status(page)).toContainText('Page 1 of')
  await page.getByRole('button', { name: 'Reader settings' }).click()
  await page.getByRole('button', { name: 'Reset to defaults' }).click()
  const reset = await sectionStyles(page)
  expect(reset.pLineHeight).toBe('32px')
  expect(reset.pMarginTop).toBe('0px')
})

test('selecting text offers to highlight it, and highlights persist', async ({ page }) => {
  await selectFirstParagraph(page)
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()

  await page.getByRole('button', { name: 'Highlights', exact: true }).click()
  const panel = page.getByRole('complementary', { name: 'Highlights' })
  await expect(panel.locator('.highlight-item')).toHaveCount(1)
  await expect(panel).toContainText('Chapter 1 paragraph 1.')

  await page.reload()
  await expect(status(page)).toContainText('Page 1 of')
  await page.getByRole('button', { name: 'Highlights', exact: true }).click()
  await expect(page.locator('.highlight-item')).toHaveCount(1)
})

test('highlights are drawn in the section and redrawn after a reload', async ({ page }) => {
  await selectFirstParagraph(page)
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()
  await expect.poll(() => drawnHighlightCount(page)).toBe(1)

  await page.reload()
  await expect(status(page)).toContainText('Page 1 of')

  await expect.poll(() => drawnHighlightCount(page)).toBe(1)
})

test('a selection inside an existing highlight is not saved twice', async ({ page }) => {
  await selectFirstParagraph(page)
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()
  await expect(page.locator('.popover')).toHaveCount(0)

  await selectFirstParagraph(page, { from: 10, to: 30 })
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()

  await expect(page.getByRole('status')).toHaveText('Already highlighted')
  await page.getByRole('button', { name: 'Highlights', exact: true }).click()
  await expect(page.locator('.highlight-item')).toHaveCount(1)
})

test('a larger selection replaces the highlights it covers', async ({ page }) => {
  await selectFirstParagraph(page, { from: 10, to: 30 })
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()
  await expect(page.locator('.popover')).toHaveCount(0)

  await selectFirstParagraph(page)
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()

  await page.getByRole('button', { name: 'Highlights', exact: true }).click()
  await expect(page.locator('.highlight-item')).toHaveCount(1)
  await expect(page.locator('.highlight-item')).toContainText('Chapter 1 paragraph 1.')
})

test('copies a quote as: curly quotes, em dash, title, author', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await selectFirstParagraph(page)
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()
  await page.getByRole('button', { name: 'Highlights', exact: true }).click()

  await page.getByRole('button', { name: 'Copy quote' }).click()

  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toMatch(/^“Chapter 1 paragraph 1\. The quick brown fox .*enormous type\.” — Styled Fixture, Pat Publisher$/)
})

test('deleting a highlight removes it from the list and the page', async ({ page }) => {
  await selectFirstParagraph(page)
  await selectionToolbar(page).getByRole('button', { name: 'Highlight' }).click()
  await expect.poll(() => drawnHighlightCount(page)).toBe(1)
  await page.getByRole('button', { name: 'Highlights', exact: true }).click()

  await page.getByRole('button', { name: 'Delete highlight' }).click()

  await expect(page.locator('.highlight-item')).toHaveCount(0)
  await expect.poll(() => drawnHighlightCount(page)).toBe(0)
})

test('the contents panel lists chapters, marks the current one and jumps', async ({ page }) => {
  await page.getByRole('button', { name: 'Contents' }).click()
  const panel = page.getByRole('complementary', { name: 'Contents' })
  await expect(panel.getByRole('button', { name: 'Chapter 1' })).toHaveAttribute('aria-current', 'true')

  await panel.getByRole('button', { name: 'Chapter 2' }).click()

  await expect(page.getByRole('complementary', { name: 'Contents' })).toHaveCount(0)
  await expect(page.locator('.reader__chapter')).toHaveText('Chapter 2')

  await page.getByRole('button', { name: 'Contents' }).click()
  await expect(
    page.getByRole('complementary', { name: 'Contents' }).getByRole('button', { name: 'Chapter 2' }),
  ).toHaveAttribute('aria-current', 'true')
})

test('text width sets how much of the screen the text occupies and persists', async ({ page }) => {
  const widthOf = () =>
    page.evaluate(() => {
      const view = document.querySelector('foliate-view') as HTMLElement
      return Math.round(view.getBoundingClientRect().width / view.parentElement!.clientWidth * 100)
    })
  expect(await widthOf()).toBe(80)

  await page.getByRole('button', { name: 'Reader settings' }).click()
  await page.getByLabel('Text width', { exact: true }).fill('50')

  await expect.poll(widthOf).toBe(50)
  await expect(page.getByLabel('Text width value')).toHaveText('50%')

  await page.reload()
  await expect(status(page)).toContainText('Page 1 of')
  await expect.poll(widthOf).toBe(50)

  await page.getByRole('button', { name: 'Reader settings' }).click()
  await page.getByLabel('Text width', { exact: true }).fill('95')
  await expect.poll(widthOf).toBe(95)
})

test('page numbers stay the same when the text width changes', async ({ page }) => {
  const total = async () => /of (\d+)/.exec(await status(page).innerText())![1]
  const before = await total()

  await page.getByRole('button', { name: 'Reader settings' }).click()
  await page.getByLabel('Text width', { exact: true }).fill('40')

  await expect.poll(total).toBe(before) // pages are Kindle-style locations of fixed text size
})

test('the address and tab title name the book instead of an id', async ({ page }) => {
  await expect(page).toHaveURL(/\/read\/styled-fixture$/)
  await expect(page).toHaveTitle('Styled Fixture · Folio')

  await page.getByRole('link', { name: 'Back to library' }).click()

  await expect(page).toHaveURL(/localhost:5173\/$/)
  await expect(page).toHaveTitle('Folio')
})

test('an address that matches no book says so', async ({ page }) => {
  await page.goto('/read/no-such-book')

  await expect(page.getByText('This book is no longer in your library.')).toBeVisible()
  await expect(page).toHaveTitle('Book not found · Folio')
})

test('the logo stays in the header while reading, with icon actions on the right', async ({ page }) => {
  const logo = (await page.locator('.reader .brand .logo-mark').boundingBox())!
  const contents = (await page.getByRole('button', { name: 'Contents' }).boundingBox())!
  const settings = (await page.getByRole('button', { name: 'Reader settings' }).boundingBox())!
  const viewport = page.viewportSize()!

  expect(logo.width).toBeGreaterThanOrEqual(40)
  expect(logo.x).toBeLessThan(80)
  expect(contents.x).toBeGreaterThan(viewport.width / 2)
  expect(settings.x + settings.width).toBeGreaterThan(viewport.width - 60)
})

test('the logo has no hover effect while reading, only the pointer cursor', async ({ page }) => {
  const brand = page.locator('.reader .brand')
  const style = () =>
    brand.evaluate((el) => {
      const css = getComputedStyle(el)
      return { background: css.backgroundColor, cursor: css.cursor, shadow: css.boxShadow, filter: css.filter }
    })
  const before = await style()

  await brand.hover()

  const hovered = await style()
  expect(hovered).toEqual(before)
  expect(hovered.cursor).toBe('pointer')
  expect(hovered.background).toBe('rgba(0, 0, 0, 0)')
})

test('code is set in the preferred monospace stack', async ({ page }) => {
  await page.getByRole('link', { name: 'Back to library' }).click()
  await page.getByTestId('upload-input').setInputFiles('e2e/fixtures/styled.epub')
  await page.getByRole('link', { name: 'Read Styled Fixture' }).click()
  await expect(status(page)).toContainText('Page 1 of')

  const family = await page.evaluate(() => {
    const doc = (window as unknown as { __folio: { currentDocument(): Document } }).__folio.currentDocument()
    const code = doc.createElement('code')
    code.textContent = 'x'
    doc.body.append(code)
    return doc.defaultView!.getComputedStyle(code).fontFamily
  })

  expect(family.startsWith('Menlo, Hack, Monaco, MonoLisa, "JetBrains Mono"')).toBe(true)
  expect(family.endsWith('monospace')).toBe(true)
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
      pLineHeight: p.lineHeight,
      pMarginTop: p.marginTop,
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

function selectionToolbar(page: Page) {
  return page.getByRole('toolbar', { name: 'Selection actions' })
}

/** Selects text in the first paragraph the way a mouse drag would, then releases. */
async function selectFirstParagraph(page: Page, range?: { from: number; to: number }) {
  await page.evaluate((r) => {
    const reader = (window as unknown as { __folio: { currentDocument(): Document | undefined } })
      .__folio
    const doc = reader.currentDocument()!
    const text = doc.querySelector('p')!.firstChild!
    const selection = doc.getSelection()!
    const selected = doc.createRange()
    if (r) {
      selected.setStart(text, r.from)
      selected.setEnd(text, r.to)
    } else {
      selected.selectNodeContents(doc.querySelector('p')!)
    }
    selection.removeAllRanges()
    selection.addRange(selected)
    doc.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  }, range)
}

/** Number of highlights foliate has drawn in the displayed section (one group per highlight). */
async function drawnHighlightCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const view = document.querySelector('foliate-view') as HTMLElement & {
      renderer: { getContents(): { overlayer?: { element: Element } }[] }
    }
    const overlayer = view.renderer.getContents()[0]?.overlayer
    return overlayer ? overlayer.element.querySelectorAll('g').length : 0
  })
}
