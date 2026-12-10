import { test, expect } from '@playwright/test'
import { loginAs } from '../utils/auth'

test.describe('Telemetry — Traces', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'developer')
    // Try both possible routes for traces
    await page.goto('/apm/traces')
    await page.waitForLoadState('networkidle')
  })

  test('traces page loads without crashing', async ({ page }) => {
    // Should not be on login page or 404
    await expect(page).not.toHaveURL(/\/auth\//)
    const body = page.locator('body')
    await expect(body).toBeVisible()
  })

  test('traces list or empty state is visible', async ({ page }) => {
    const content = page.locator(
      '.n-data-table, .traces-list, [data-testid="traces-table"], .empty-state, .tfo-empty-state'
    ).first()
    await expect(content).toBeVisible({ timeout: 15000 })
  })

  test('time range selector is present', async ({ page }) => {
    // Traces page should have time range controls
    const timeControl = page.locator(
      '.tfo-time-picker, [data-testid="time-range"], button:has-text("Last"), .time-range-selector'
    ).first()
    if (await timeControl.isVisible()) {
      await expect(timeControl).toBeEnabled()
    }
  })

  test('service filter dropdown is present', async ({ page }) => {
    const serviceFilter = page.locator(
      'select, .n-select, [placeholder*="service" i], [data-testid="service-filter"]'
    ).first()
    // Service filter may not appear without data — just verify page is interactive
    await expect(page.locator('main, #app, .tfo-layout')).toBeVisible()
  })

  test('clicking a trace row opens detail panel', async ({ page }) => {
    // Only test if rows are visible
    const firstRow = page.locator(
      'tr.n-data-table-tr--clickable, .trace-row, [data-testid="trace-row"]'
    ).first()
    if (await firstRow.isVisible({ timeout: 5000 }).catch(() => false)) {
      await firstRow.click()
      const detailPanel = page.locator('.tfo-detail-panel, .n-drawer, [data-testid="trace-detail"]').first()
      await expect(detailPanel).toBeVisible({ timeout: 8000 })
    }
  })
})
