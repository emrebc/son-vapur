import { expect, test, type Page } from '@playwright/test'
import { storageKey } from '../src/data'

const button = (page: Page, action: string) => page.locator('[data-act="' + action + '"]')
const inventory = (page: Page) =>
  page.evaluate((key) => {
    const { points, owned, weapon, skin, finishes } = window.qa.config
    return { points, owned, weapon, skin, finishes, saved: localStorage.getItem(key) }
  }, storageKey)

async function enterShop(page: Page, points: number) {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate((points) => {
    window.qa.config.points = points
    window.qa.config.reduced = true
  }, points)
  await button(page, 'shop').click()
}

test('Finish previews stay pinned through inspection and cancellation, then charge once on confirmation', async ({
  page,
}) => {
  await enterShop(page, 2000)
  const before = await inventory(page)
  const sample = button(page, 'skin-3')
  const preview = page.locator('#preview')
  const buy = button(page, 'buy')
  const cancel = button(page, 'cancel-buy')
  const confirm = button(page, 'confirm-buy')
  const modal = page.getByRole('dialog')

  await sample.dblclick()
  await expect(modal).toHaveCount(0)
  await expect(sample).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'skin-2').hover()
  await expect(page.locator('#arm-label')).toContainText('KOR')
  await preview.hover()
  await page.mouse.wheel(0, -120)
  await expect(page.locator('#arm-magnification')).toHaveText('%120')
  await preview.press('ArrowRight')
  await expect(page.locator('#arm-label')).toContainText('SALTANAT')
  await preview.press('Home')
  await expect(page.locator('#arm-magnification')).toHaveText('%100')
  expect(await inventory(page)).toEqual(before)

  await buy.click()
  await expect(modal).toHaveAccessibleName('P20 · SALTANAT')
  await expect(modal.locator('dd')).toHaveText(['2.000 P', '−600 P', '1.400 P'])
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(modal).toHaveCount(0)
  await buy.click()
  await cancel.click()
  await expect(sample).toHaveAttribute('aria-pressed', 'true')
  expect(await inventory(page)).toEqual(before)

  await buy.click()
  await confirm.dblclick()
  await expect(buy).toBeDisabled()
  await expect(page.locator('#arm-note')).toContainText('Satın alındı · −600 P')
  await expect(page.locator('header .score')).toContainText('1.400')
  await page.reload()
  await page.waitForFunction(() => !!window.qa)
  const after = await inventory(page)
  expect(after.points).toBe(1400)
  expect(after.skin[0]).toBe(3)
  expect(after.finishes[0]).toEqual([0, 3])

  await button(page, 'shop').click()
  await button(page, 'skin-0').click()
  await buy.click()
  expect((await inventory(page)).skin[0]).toBe(0)
  await sample.click()
  await buy.click()
  expect(await inventory(page)).toEqual(after)
})

test('A locked weapon lists its own price and a sampled extra finish is never bundled', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await enterShop(page, 500)
  const before = await inventory(page)
  await button(page, 'select-1').click()
  await button(page, 'skin-2').click()
  const buy = button(page, 'buy')
  await expect(buy).toContainText('SİLAHI SATIN AL')
  await buy.click()
  const modal = page.getByRole('dialog')
  await expect(modal).toHaveAccessibleName('REVOLVER')
  await expect(modal).toContainText('Kor kaplaması dahil değil')
  await expect(modal.locator('dd')).toHaveText(['500 P', '−450 P', '50 P'])
  expect(await inventory(page)).toEqual(before)
  await button(page, 'confirm-buy').click()
  const after = await inventory(page)
  expect(after).toMatchObject({ points: 50, weapon: 1, owned: [0, 1] })
  expect(after.skin[1]).toBe(0)
  expect(after.finishes).toEqual(before.finishes)
  await button(page, 'skin-2').click()
  await expect(buy).toBeDisabled()
  await expect(page.locator('#arm-note')).toContainText('300 puan eksik')
  await button(page, 'mute').click()
  await expect(button(page, 'skin-2')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'back').click()
  await button(page, 'shop').click()
  await expect(button(page, 'skin-0')).toHaveAttribute('aria-pressed', 'true')
})
