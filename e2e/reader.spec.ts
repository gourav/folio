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
  const rightmost = (await page.getByRole('button', { name: 'Full screen' }).boundingBox())!
  const viewport = page.viewportSize()!

  expect(logo.width).toBeGreaterThanOrEqual(40)
  expect(logo.x).toBeLessThan(80)
  expect(contents.x).toBeGreaterThan(viewport.width / 2)
  expect(rightmost.x + rightmost.width).toBeGreaterThan(viewport.width - 60)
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

  expect(family.startsWith('Menlo, "Hack Nerd Font", "Hack Nerd Font Mono", Hack, Monaco, MonoLisa, "JetBrains Mono"')).toBe(true)
  expect(family.endsWith('monospace')).toBe(true)
})

test('the position slider is a thin line with a small dot, like Kindle', async ({ page }) => {
  // Chrome does not report computed sizes for slider pseudo-elements, so read the rules.
  const sizes = await page.evaluate(() => {
    const rules = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    const find = (selector: string) =>
      rules.find((rule) => rule.selectorText.includes(`.reader__slider::${selector}`))!.style
    return {
      track: parseFloat(find('-webkit-slider-runnable-track').height),
      thumb: parseFloat(find('-webkit-slider-thumb').width),
    }
  })

  expect(sizes.track).toBeLessThanOrEqual(2)
  expect(sizes.thumb).toBeLessThanOrEqual(12)
})

test('paragraphs keep their indent when each one is wrapped in its own div', async ({ page }) => {
  const indents = await page.evaluate(() => {
    const doc = (window as unknown as { __folio: { currentDocument(): Document } }).__folio.currentDocument()
    doc.body.insertAdjacentHTML(
      'beforeend',
      '<div><p id="wrapped-one">One.</p></div><div><p id="wrapped-two">Two.</p></div>' +
        '<h2>Heading</h2><p id="after-heading">After.</p>',
    )
    const indent = (id: string) => getComputedStyle(doc.getElementById(id)!).textIndent
    return [indent('wrapped-one'), indent('wrapped-two'), indent('after-heading')]
  })

  expect(indents).toEqual(['30px', '30px', '0px']) // 1.5em at 20px; none after a heading
})

test('full screen hides both bars and gives the page the whole window', async ({ page }) => {
  const normal = (await page.locator('.reader__stage').boundingBox())!

  await page.getByRole('button', { name: 'Full screen' }).click()

  await expect(page.locator('.reader--immersive')).toHaveCount(1)
  await expect(page.locator('.reader__header')).toHaveCSS('opacity', '0')
  await expect(page.locator('.reader__footer')).toHaveCSS('opacity', '0')
  const full = (await page.locator('.reader__stage').boundingBox())!
  expect(full.y).toBe(0)
  expect(full.height).toBeGreaterThan(normal.height + 60)
})

test('the top bar returns when the pointer goes to the top, the bottom bar at the bottom', async ({ page }) => {
  await page.getByRole('button', { name: 'Full screen' }).click()
  const header = page.locator('.reader__header')
  const footer = page.locator('.reader__footer')
  const height = await page.evaluate(() => window.innerHeight)
  await expect(header).toHaveCSS('opacity', '0')

  await page.mouse.move(600, 6)
  await expect(header).toHaveCSS('opacity', '1')
  await expect(footer).toHaveCSS('opacity', '0')

  await page.mouse.move(600, height / 2)
  await expect(header).toHaveCSS('opacity', '0')

  await page.mouse.move(600, height - 6)
  await expect(footer).toHaveCSS('opacity', '1')
  await expect(header).toHaveCSS('opacity', '0')

  await page.mouse.move(600, height / 2)
  await expect(footer).toHaveCSS('opacity', '0')
})

test('the bars slide with an animation rather than snapping', async ({ page }) => {
  await page.getByRole('button', { name: 'Full screen' }).click()
  const header = page.locator('.reader__header')
  await expect(header).toHaveCSS('opacity', '0')

  const transition = await header.evaluate((el) => getComputedStyle(el).transitionProperty)

  expect(transition).toContain('transform')
  expect(transition).toContain('opacity')
})

test('arrow keys and the mouse wheel turn pages in full screen', async ({ page }) => {
  await page.getByRole('button', { name: 'Full screen' }).click()
  const height = await page.evaluate(() => window.innerHeight)
  await page.mouse.move(600, height / 2)
  const text = () => page.getByTestId('page-status').textContent()
  const first = await text()

  await page.keyboard.press('ArrowRight')
  await expect.poll(text).not.toBe(first)
  const second = await text()
  await page.waitForTimeout(300) // foliate ignores a turn during a short page-turn lock
  await page.keyboard.press('ArrowLeft')
  await expect.poll(text).toBe(first)

  await page.waitForTimeout(450) // the wheel waits briefly between page turns
  await page.mouse.wheel(0, 200) // scroll down: next page
  await expect.poll(text).toBe(second)
  await page.waitForTimeout(450)
  await page.mouse.wheel(0, -200) // scroll up: previous page
  await expect.poll(text).toBe(first)
})

test('one wheel gesture turns one page, even when it sends many events', async ({ page }) => {
  const height = await page.evaluate(() => window.innerHeight)
  await page.mouse.move(600, height / 2)
  const text = () => page.getByTestId('page-status').textContent()
  const first = await text()

  for (const delta of [120, 90, 60, 40, 25, 12]) await page.mouse.wheel(0, delta)

  await expect.poll(text).not.toBe(first)
  const afterGesture = await text()
  await page.waitForTimeout(400)
  expect(await text()).toBe(afterGesture) // momentum events did not turn more pages
  await page.mouse.wheel(0, -200)
  await expect.poll(text, { timeout: 2000 }).not.toBe(afterGesture)
})

test('the exit button and Escape both leave full screen', async ({ page }) => {
  await page.getByRole('button', { name: 'Full screen' }).click()
  await page.mouse.move(600, 6)
  await page.getByRole('button', { name: 'Exit full screen' }).click()
  await expect(page.locator('.reader--immersive')).toHaveCount(0)
  await expect(page.locator('.reader__header')).toHaveCSS('opacity', '1')

  await page.getByRole('button', { name: 'Full screen' }).click()
  await expect(page.locator('.reader--immersive')).toHaveCount(1)
  await page.keyboard.press('Escape')

  await expect(page.locator('.reader--immersive')).toHaveCount(0)
})

test('the settings popover keeps the top bar visible in full screen', async ({ page }) => {
  await page.getByRole('button', { name: 'Full screen' }).click()
  const height = await page.evaluate(() => window.innerHeight)
  await page.mouse.move(600, 6)
  await page.getByRole('button', { name: 'Reader settings' }).click()

  await page.mouse.move(600, height / 2)
  await page.waitForTimeout(500)

  await expect(page.locator('.reader__header')).toHaveCSS('opacity', '1')
  await expect(page.getByRole('dialog', { name: 'Reader settings' })).toBeVisible()
})

test('the top bar casts a shadow over the page, on every theme and in full screen', async ({ page }) => {
  const header = page.locator('.reader__header')
  const stage = page.locator('.reader__stage')
  const shadow = () => header.evaluate((el) => getComputedStyle(el).boxShadow)
  const zIndexes = () =>
    page.evaluate(() => {
      const z = (selector: string) => Number(getComputedStyle(document.querySelector(selector)!).zIndex)
      return { header: z('.reader__header'), stage: Number.isNaN(z('.reader__stage')) ? 0 : z('.reader__stage') }
    })

  // The shadow has to fall on the page, so the bar sits above it.
  const { header: headerZ, stage: stageZ } = await zIndexes()
  expect(headerZ).toBeGreaterThan(stageZ)
  await expect(stage).toBeVisible()

  for (const theme of ['White', 'Green', 'Sepia', 'Black']) {
    await page.getByRole('button', { name: 'Reader settings' }).click()
    await page.getByRole('radio', { name: theme }).click()
    await page.getByRole('button', { name: 'Reader settings' }).click()
    const value = await shadow()
    expect(value, `${theme} theme`).not.toBe('none')
    expect(value, `${theme} theme`).toMatch(/-8px/) // the soft spread under the bar
  }

  await page.getByRole('button', { name: 'Full screen' }).click()
  await page.mouse.move(600, 6)
  await expect(header).toHaveCSS('opacity', '1')
  expect(await shadow()).toMatch(/-8px/)
})

test('the settings popup closes on an outside click, but not on a click inside it', async ({ page }) => {
  const popup = page.getByRole('dialog', { name: 'Reader settings' })
  const open = () => page.getByRole('button', { name: 'Reader settings' }).click()
  await open()
  await expect(popup).toBeVisible()

  await popup.getByRole('radio', { name: 'Sepia' }).click() // inside: stays open
  await popup.getByRole('button', { name: 'Larger text' }).click()
  await expect(popup).toBeVisible()

  await page.locator('.reader__title').click() // outside, on the top bar
  await expect(popup).toHaveCount(0)

  await open()
  await expect(popup).toBeVisible()
  await page.getByRole('button', { name: 'Previous page' }).click() // outside, on the page
  await expect(popup).toHaveCount(0)
})

test('the settings popup closes when the book text is clicked', async ({ page }) => {
  const popup = page.getByRole('dialog', { name: 'Reader settings' })
  await page.getByRole('button', { name: 'Reader settings' }).click()
  await expect(popup).toBeVisible()
  const height = await page.evaluate(() => window.innerHeight)

  await page.mouse.click(600, height / 2) // lands on the text, which lives in an iframe

  await expect(popup).toHaveCount(0)
})

test('the settings button toggles the popup, and Escape closes it', async ({ page }) => {
  const popup = page.getByRole('dialog', { name: 'Reader settings' })
  const toggle = page.getByRole('button', { name: 'Reader settings' })

  await toggle.click()
  await expect(popup).toBeVisible()
  await toggle.click()
  await expect(popup).toHaveCount(0)

  await toggle.click()
  await expect(popup).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popup).toHaveCount(0)
})

test('the contents and highlights panels stay open while you read', async ({ page }) => {
  await page.getByRole('button', { name: 'Highlights', exact: true }).click()
  const height = await page.evaluate(() => window.innerHeight)

  await page.mouse.click(300, height / 2)

  await expect(page.getByRole('complementary', { name: 'Highlights' })).toBeVisible()
})

/** Computed styles of the first paragraph and body of the displayed section. */
test.describe('scroll layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.getByRole('button', { name: 'Reader settings' }).click()
    await page.getByRole('radio', { name: 'Scroll' }).click()
    await expect(page.getByRole('radio', { name: 'Two' })).toBeDisabled()
    await page.keyboard.press('Escape')
  })

  test('up, down and the wheel scroll without leaving the chapter', async ({ page }) => {
    const chapter = await heading(page)

    await page.keyboard.press('ArrowDown')
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(0)
    await page.waitForTimeout(250) // foliate ignores moves during a short lock
    await page.keyboard.press('ArrowUp')
    await expect.poll(() => scrollTop(page)).toBe(0)

    await page.getByTestId('reader-host').hover()
    await page.mouse.wheel(0, 300)
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(200)

    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 100_000)
    await page.waitForTimeout(600)
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(400)
    expect(await heading(page)).toBe(chapter)
  })

  test('left, right and the on-screen arrows move between chapters', async ({ page }) => {
    const first = await heading(page)

    await page.keyboard.press('ArrowRight')
    await expect.poll(() => heading(page)).not.toBe(first)
    await expect.poll(() => scrollTop(page)).toBe(0)

    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => heading(page)).toBe(first)

    await page.getByRole('button', { name: 'Next chapter' }).click()
    await expect.poll(() => heading(page)).not.toBe(first)
    await page.getByRole('button', { name: 'Previous chapter' }).click()
    await expect.poll(() => heading(page)).toBe(first)
  })

  test('is remembered for this book only, with the scroll position', async ({ page }) => {
    await page.getByTestId('reader-host').hover()
    await page.mouse.wheel(0, 1500)
    await expect(status(page)).not.toContainText('Page 1 of')
    await page.waitForTimeout(800)
    const before = await status(page).innerText()

    await page.reload()
    await expect(status(page)).toHaveText(before)
    await expect(page.getByRole('button', { name: 'Next chapter' })).toBeVisible()

    await page.getByRole('link', { name: 'Back to library' }).click()
    await page.getByTestId('upload-input').setInputFiles('e2e/fixtures/sample.epub')
    await page.getByRole('link', { name: 'Read Sample Book' }).click()
    await expect(page.getByRole('button', { name: 'Next page' })).toBeVisible()
  })

  test('switching back to pages restores page turning', async ({ page }) => {
    await page.getByRole('button', { name: 'Reader settings' }).click()
    await page.getByRole('radio', { name: 'Pages' }).click()
    await page.keyboard.press('Escape')
    const first = await status(page).innerText()

    await page.keyboard.press('ArrowRight')

    await expect(status(page)).not.toHaveText(first)
  })

  test('finishes the book only at the bottom of the last chapter', async ({ page }) => {
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(300)
    }
    await expect(status(page)).not.toContainText('100%')

    await page.getByTestId('reader-host').hover()
    await page.mouse.wheel(0, 100_000)

    await expect(status(page)).toContainText('100%')
  })

  function heading(page: Page) {
    return page.evaluate(() => {
      const doc = (window as any).__folio.currentDocument() as Document | undefined
      return doc?.querySelector('h1, h2, h3')?.textContent ?? ''
    })
  }

  function scrollTop(page: Page) {
    return page.evaluate(() => (window as any).__folio.scrollOffset as number)
  }
})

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
