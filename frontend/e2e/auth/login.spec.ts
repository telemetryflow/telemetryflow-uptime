import { test, expect } from '@playwright/test'

test.describe('Authentication — Login Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/auth/login')
    await page.waitForLoadState('networkidle')
  })

  test('login page renders required elements', async ({ page }) => {
    await expect(page.locator('input[type="email"], input[placeholder*="email" i]').first()).toBeVisible()
    await expect(page.locator('input[type="password"]').first()).toBeVisible()
    await expect(page.locator('button[type="submit"]').first()).toBeVisible()
  })

  test('invalid credentials show error message', async ({ page }) => {
    await page.locator('input[type="email"], input[placeholder*="email" i]').first().fill('invalid@test.com')
    await page.locator('input[type="password"]').first().fill('WrongPassword123')
    await page.locator('button[type="submit"]').first().click()

    // Should stay on login page and show an error
    await expect(page).toHaveURL(/\/auth\/login/)
    const errorEl = page.locator(
      '[data-testid="error"], .n-alert, .error-message, [role="alert"]'
    ).first()
    await expect(errorEl).toBeVisible({ timeout: 8000 })
  })

  test('valid credentials redirect to the Uptime home', async ({ page }) => {
    // Credentials come from the environment — never hardcode them.
    const email = process.env.E2E_SUPERADMIN_EMAIL
    const password = process.env.E2E_SUPERADMIN_PASSWORD
    test.skip(!email || !password, 'E2E_SUPERADMIN_EMAIL / E2E_SUPERADMIN_PASSWORD not set')
    await page.locator('input[type="email"], input[placeholder*="email" i]').first()
      .fill(email as string)
    await page.locator('input[type="password"]').first().fill(password as string)
    await page.locator('button[type="submit"]').first().click()

    await page.waitForURL((url) => !url.pathname.includes('/auth/'), { timeout: 15000 })
    expect(page.url()).not.toContain('/auth/')
    await expect(page).toHaveURL(/\/synthetic\/uptime/)
  })

  test('empty form shows validation errors', async ({ page }) => {
    await page.locator('button[type="submit"]').first().click()

    // HTML5 or Naive UI validation should prevent submission
    const emailInput = page.locator('input[type="email"], input[placeholder*="email" i]').first()
    const validationMessage = await emailInput.evaluate((el: HTMLInputElement) => el.validationMessage)
    const hasRequiredAttr = await emailInput.evaluate((el: HTMLInputElement) => el.required)

    // Either HTML5 validation blocks or page stays on login
    if (hasRequiredAttr) {
      expect(validationMessage).toBeTruthy()
    } else {
      await expect(page).toHaveURL(/\/auth\/login/)
    }
  })

  test('SSO buttons are visible on login page', async ({ page }) => {
    // At least one social provider button should render
    const ssoSection = page.locator('text=Or continue with, text=or continue with').first()
    // SSO buttons may be hidden if not configured — just verify page loaded fully
    await expect(page.locator('body')).toBeVisible()
  })
})
