// =============================================================================
// Auth Store — demo session. Real implementation will call /api/v2/auth/*.
// =============================================================================

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export interface TfoUser {
  id: string
  email: string
  name: string
  role: 'superadmin' | 'administrator' | 'developer' | 'viewer' | 'demo'
  organizationId: string
  organizationName: string
  avatarUrl?: string
}

const DEMO_USER: TfoUser = {
  id: 'usr-demo',
  email: 'demo.telemetryflow@telemetryflow.id',
  name: 'Demo User',
  role: 'demo',
  organizationId: 'org-demo',
  organizationName: 'Demo Organization',
}

export const useAuthStore = defineStore(
  'tfo-auth',
  () => {
    const user = ref<TfoUser | null>(null)
    const token = ref<string | null>(null)
    const loading = ref(false)
    const error = ref<string | null>(null)

    const isAuthenticated = computed(() => !!user.value && !!token.value)
    const role = computed(() => user.value?.role ?? null)

    async function login(email: string, _password: string): Promise<boolean> {
      loading.value = true
      error.value = null
      // Simulate network
      await new Promise((r) => setTimeout(r, 600))
      // Accept any seeded email; demo cred is demo.telemetryflow@telemetryflow.id
      const isSeededDomain = email.endsWith('@telemetryflow.id')
      if (!isSeededDomain) {
        error.value = 'Unknown account — use a @telemetryflow.id email or the demo credential.'
        loading.value = false
        return false
      }
      user.value = { ...DEMO_USER, email }
      token.value = `demo-token-${Date.now()}`
      loading.value = false
      return true
    }

    async function register(payload: { email: string; name?: string; username?: string; password?: string; firstName?: string; lastName?: string }): Promise<boolean> {
      loading.value = true
      error.value = null
      await new Promise((r) => setTimeout(r, 800))
      user.value = { ...DEMO_USER, email: payload.email, name: payload.name ?? payload.firstName ?? DEMO_USER.name, role: 'developer' }
      token.value = `demo-token-${Date.now()}`
      loading.value = false
      return true
    }

    function logout() {
      user.value = null
      token.value = null
    }

    function loginAsDemo() {
      user.value = { ...DEMO_USER }
      token.value = `demo-token-${Date.now()}`
    }

    // Aliases and stubs for views that reference the extended auth API
    const loginError = computed(() => error.value)
    const isLoading = computed(() => loading.value)
    const isMfaRequired = ref(false)
    const mfaSession = ref<string | null>(null)
    const organizationId = computed(() => user.value?.organizationId ?? null)

    // displayName + userRoles are consumed by TfoTopbar
    const displayName = computed(() => user.value?.name ?? user.value?.email ?? null)
    const userRoles = computed<string[]>(() => user.value ? [user.value.role] : [])

    function clearError() { error.value = null }
    function setUser(u: TfoUser) { user.value = u }
    function hasRole(r: string) { return user.value?.role === r }
    async function changePassword(_current: string, _next: string) { return false }
    async function setupMFA() { return { secret: '', qrCode: '', backupCodes: [] as string[] } }
    async function enableMFA(_code: string) { return false }
    async function loginWithSSOTokens(_access: string, _refresh: string) { return false }
    async function refreshUser() {}

    return {
      user,
      token,
      loading,
      error,
      isAuthenticated,
      role,
      login,
      register,
      logout,
      loginAsDemo,
      loginError,
      isLoading,
      isMfaRequired,
      mfaSession,
      organizationId,
      displayName,
      userRoles,
      clearError,
      setUser,
      hasRole,
      changePassword,
      setupMFA,
      enableMFA,
      loginWithSSOTokens,
      refreshUser,
    }
  },
  {
    persist: {
      key: 'tfo-auth',
      storage: typeof window !== 'undefined' ? localStorage : undefined,
      pick: ['user', 'token'],
    },
  } as any,
)
