import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => indexedDB.deleteDatabase('folio'))
  await page.reload()
})

test('shows an empty state before any book is added', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible()
})

test('uploading an epub shows it in the library with title and author', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('sample.epub'))

  await expect(title(page, 'Sample Book')).toBeVisible()
  await expect(page.getByText('Ada Author')).toBeVisible()
  await expect(page.getByText('New')).toBeVisible()
})

test('the library survives a reload', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('sample.epub'))
  await expect(title(page, 'Sample Book')).toBeVisible()

  await page.reload()

  await expect(title(page, 'Sample Book')).toBeVisible()
})

test('uploading the same file twice keeps one book and says so', async ({ page }) => {
  const input = page.getByTestId('upload-input')
  await input.setInputFiles(fixture('sample.epub'))
  await expect(title(page, 'Sample Book')).toBeVisible()

  await input.setInputFiles(fixture('sample.epub'))

  await expect(page.getByRole('alert')).toContainText('already in your library')
  await expect(title(page, 'Sample Book')).toHaveCount(1)
})

test('rejects a non-epub file', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('not-a-book.txt'))

  await expect(page.getByRole('alert')).toContainText('not an .epub file')
})

test('rejects a corrupt epub', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('corrupt.epub'))

  await expect(page.getByRole('alert')).toContainText('could not be read')
})

test('rejects a fixed-layout epub', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('fixed-layout.epub'))

  await expect(page.getByRole('alert')).toContainText('fixed-layout')
  await expect(title(page, 'Fixed Book')).toHaveCount(0)
})

test('search narrows the grid by title or author', async ({ page }) => {
  await page
    .getByTestId('upload-input')
    .setInputFiles([fixture('sample.epub'), fixture('styled.epub')])
  await expect(title(page, 'Sample Book')).toBeVisible()
  await expect(title(page, 'Styled Fixture')).toBeVisible()

  await page.getByLabel('Search library').fill('publisher')

  await expect(title(page, 'Styled Fixture')).toBeVisible()
  await expect(title(page, 'Sample Book')).toHaveCount(0)
})

test('deleting a book asks for confirmation, then removes it', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('sample.epub'))
  await expect(title(page, 'Sample Book')).toBeVisible()

  await page.getByRole('button', { name: 'Remove Sample Book' }).click()
  await expect(page.getByRole('dialog')).toContainText('cannot be undone')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(title(page, 'Sample Book')).toBeVisible()

  await page.getByRole('button', { name: 'Remove Sample Book' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()

  await expect(title(page, 'Sample Book')).toHaveCount(0)
})

function fixture(name: string) {
  return `e2e/fixtures/${name}`
}

function title(page: Page, text: string) {
  return page.locator('.card__title', { hasText: text })
}
