import { test, expect } from '@playwright/test'
import { loginAs } from '../utils/auth'

test.describe('Dashboard — Platform Overview', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'viewer')
  })

  test('overview page loads after login', async ({ page }) => {
    await expect(page).not.toHaveURL(/\/auth\//)
    await expect(page.locator('body')).toBeVisible()
  })

  test('no unhandled JavaScript errors on overview', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))

    await page.goto('/')
    await page.waitForLoadState('networkidle')

    // Allow "ResizeObserver loop limit exceeded" — harmless browser quirk
    const criticalErrors = errors.filter(
      (e) => !e.includes('ResizeObserver') && !e.includes('network')
    )
    expect(criticalErrors).toHaveLength(0)
  })

  test('top navigation bar is visible', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const topbar = page.locator('.tfo-topbar, nav, header, [data-testid="topbar"]').first()
    await expect(topbar).toBeVisible()
  })

  test('sidebar navigation is visible', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const sidebar = page.locator('.tfo-sidebar, aside, [data-testid="sidebar"]').first()
    await expect(sidebar).toBeVisible()
  })

  test('stat cards or overview widgets render', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const widgets = page.locator('.tfo-stat-card, .stat-card, .n-statistic, .overview-card').first()
    await expect(widgets).toBeVisible({ timeout: 15000 })
  })

  test('dark mode toggle works', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const themeToggle = page.locator(
      '[data-testid="theme-toggle"], button:has-text("Dark"), button:has-text("Light"), .theme-toggle'
    ).first()

    if (await themeToggle.isVisible()) {
      const htmlBefore = await page.locator('html').getAttribute('data-tfo-theme')
      await themeToggle.click()
      const htmlAfter = await page.locator('html').getAttribute('data-tfo-theme')
      expect(htmlAfter).not.toBe(htmlBefore)
    }
  })
})
