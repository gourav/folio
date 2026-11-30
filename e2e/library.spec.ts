import { expect, test } from '@playwright/test'

const fixture = (name: string) => `e2e/fixtures/${name}`

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => indexedDB.deleteDatabase('folio'))
  await page.reload()
})

test('uploading an epub shows it in the library with title and author', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('sample.epub'))

  await expect(page.locator('.card__title', { hasText: 'Sample Book' })).toBeVisible()
  await expect(page.getByText('Ada Author')).toBeVisible()
  await expect(page.getByText('0%')).toBeVisible()
})

test('the library survives a reload', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('sample.epub'))
  await expect(page.locator('.card__title', { hasText: 'Sample Book' })).toBeVisible()

  await page.reload()

  await expect(page.locator('.card__title', { hasText: 'Sample Book' })).toBeVisible()
})

test('uploading the same file twice keeps one book and says so', async ({ page }) => {
  const input = page.getByTestId('upload-input')
  await input.setInputFiles(fixture('sample.epub'))
  await expect(page.locator('.card__title', { hasText: 'Sample Book' })).toBeVisible()

  await input.setInputFiles(fixture('sample.epub'))

  await expect(page.getByRole('alert')).toContainText('already in your library')
  await expect(page.locator('.card__title', { hasText: 'Sample Book' })).toHaveCount(1)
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
  await expect(page.locator('.card__title', { hasText: 'Fixed Book' })).toHaveCount(0)
})

test('deleting a book removes it', async ({ page }) => {
  await page.getByTestId('upload-input').setInputFiles(fixture('sample.epub'))
  await expect(page.locator('.card__title', { hasText: 'Sample Book' })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())

  await page.getByRole('button', { name: 'Delete' }).click()

  await expect(page.locator('.card__title', { hasText: 'Sample Book' })).toHaveCount(0)
})
