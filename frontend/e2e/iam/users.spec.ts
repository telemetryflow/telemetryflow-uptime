import { test, expect } from '@playwright/test'
import { loginAs } from '../utils/auth'

test.describe('IAM — User Management', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'admin')
    // Navigate to users page
    await page.goto('/platform/iam/users')
    await page.waitForLoadState('networkidle')
  })

  test('users list page loads with table', async ({ page }) => {
    // Table or empty state should be visible
    const tableOrEmpty = page.locator('.n-data-table, [data-testid="users-table"], .tfo-data-table, .empty-state').first()
    await expect(tableOrEmpty).toBeVisible({ timeout: 10000 })
  })

  test('page header shows correct title', async ({ page }) => {
    const heading = page.locator('h1, h2, .page-title, [data-testid="page-title"]').first()
    await expect(heading).toBeVisible()
    const text = await heading.textContent()
    expect(text?.toLowerCase()).toContain('user')
  })

  test('invite/create user button is visible for admin', async ({ page }) => {
    const createBtn = page.locator(
      'button:has-text("Invite"), button:has-text("Create"), button:has-text("Add User"), [data-testid="create-user-btn"]'
    ).first()
    await expect(createBtn).toBeVisible({ timeout: 5000 })
  })

  test('search/filter input is visible', async ({ page }) => {
    const searchInput = page.locator(
      'input[placeholder*="search" i], input[placeholder*="filter" i], [data-testid="search-input"]'
    ).first()
    await expect(searchInput).toBeVisible({ timeout: 5000 })
  })

  test('viewer role cannot see create button', async ({ page }) => {
    // Log out and back in as viewer
    await page.goto('/auth/login')
    await loginAs(page, 'viewer')
    await page.goto('/platform/iam/users')
    await page.waitForLoadState('networkidle')

    const createBtn = page.locator(
      'button:has-text("Invite"), button:has-text("Create User"), button:has-text("Add User")'
    )
    // Viewer should not see create button (or it should be disabled)
    const count = await createBtn.count()
    if (count > 0) {
      const isDisabled = await createBtn.first().isDisabled()
      expect(isDisabled).toBe(true)
    }
  })
})
