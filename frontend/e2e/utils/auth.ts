import { Page } from '@playwright/test'

type Role = 'superadmin' | 'admin' | 'developer' | 'viewer' | 'demo'

/**
 * E2E credentials come from the environment — NEVER hardcode them here.
 *   E2E_<ROLE>_EMAIL / E2E_<ROLE>_PASSWORD   (e.g. E2E_ADMIN_EMAIL)
 * Run against a seeded test environment (or the mock-mode dev server).
 */
function credentialsFor(role: Role): { email: string; password: string } {
  const key = role.toUpperCase()
  const email = process.env[`E2E_${key}_EMAIL`]
  const password = process.env[`E2E_${key}_PASSWORD`]
  if (!email || !password) {
    throw new Error(`Missing E2E credentials: set E2E_${key}_EMAIL and E2E_${key}_PASSWORD`)
  }
  return { email, password }
}

export async function loginAs(page: Page, role: Role = 'superadmin'): Promise<void> {
  const { email, password } = credentialsFor(role)

  await page.goto('/auth/login')
  await page.waitForLoadState('networkidle')

  // Fill email — try data-testid first, fall back to type/placeholder
  const emailInput = page.locator('[data-testid="email"], input[type="email"], input[placeholder*="email" i]').first()
  await emailInput.fill(email)

  const passwordInput = page.locator('[data-testid="password"], input[type="password"]').first()
  await passwordInput.fill(password)

  const submitBtn = page.locator('[data-testid="submit"], button[type="submit"]').first()
  await submitBtn.click()

  // Wait for redirect away from auth pages
  await page.waitForURL((url) => !url.pathname.includes('/auth/'), { timeout: 15000 })
}

export async function logout(page: Page): Promise<void> {
  // Click user avatar / menu trigger then sign out
  const menuTrigger = page.locator('[data-testid="user-menu"], .user-avatar, .tfo-topbar-user').first()
  if (await menuTrigger.isVisible()) {
    await menuTrigger.click()
    const signOutBtn = page.locator('text=Sign out, text=Logout').first()
    await signOutBtn.click()
    await page.waitForURL('**/auth/login', { timeout: 10000 })
  }
}
