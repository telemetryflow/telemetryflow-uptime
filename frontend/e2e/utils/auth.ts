import { Page } from '@playwright/test'

type Role = 'superadmin' | 'admin' | 'developer' | 'viewer' | 'demo'

const CREDENTIALS: Record<Role, { email: string; password: string }> = {
  superadmin: { email: 'superadmin.telemetryflow@telemetryflow.id', password: 'SuperAdmin@123456' },
  admin: { email: 'administrator.telemetryflow@telemetryflow.id', password: 'Admin@123456' },
  developer: { email: 'developer.telemetryflow@telemetryflow.id', password: 'Developer@123456' },
  viewer: { email: 'viewer.telemetryflow@telemetryflow.id', password: 'Viewer@123456' },
  demo: { email: 'demo.telemetryflow@telemetryflow.id', password: 'Demo@123456' },
}

export async function loginAs(page: Page, role: Role = 'superadmin'): Promise<void> {
  const { email, password } = CREDENTIALS[role]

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
