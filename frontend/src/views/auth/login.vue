<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/store'
import { config, ssoConfig } from '@/config'
import { AVAILABLE_USERS } from '@/api/auth'
import { ssoApi } from '@/api/sso'
import { getApiErrorMessage } from '@/utils/api-error'
import { safeRelativePath, safeHref } from '@/utils/url-safety'
import AuthLayout from '@/app/layouts/AuthLayout.vue'
import TfoSsoButton from '@/platform/components/auth/TfoSsoButton.vue'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const identifier = ref('')
const password = ref('')
const showPassword = ref(false)
const rememberMe = ref(true)
const selectedUser = ref<string | null>(null)
const showDemoHint = ref(true)

const fieldErrors = ref<{ identifier?: string; password?: string }>({})
const ssoLoading = ref<string | null>(null)
const ssoError = ref<string | null>(null)

const sessionExpired = computed(() => route.query.expired === 'true')

onMounted(() => {
  if (route.query.expired) {
    const { expired: _expired, ...rest } = route.query
    router.replace({ query: rest })
  }
})

const isAccountDeactivated = computed(() => authStore.loginError === 'account_deactivated')
const generalError = computed(() => {
  if (!authStore.loginError || isAccountDeactivated.value) return null
  // Stable store keys are translated; dynamic backend operational messages
  // (e.g. account-suspended explanations) render as-is.
  if (authStore.loginError === 'invalid_credentials') return t('auth.login.invalidCredentials')
  if (authStore.loginError === 'login_failed') return t('auth.login.loginFailed')
  if (authStore.loginError === 'mfa_verification_failed') return t('auth.login.mfaFailed')
  return authStore.loginError
})

const hasAnySSOEnabled = computed(
  () => ssoConfig.google || ssoConfig.github || ssoConfig.microsoft || ssoConfig.auth0,
)

function validate(): boolean {
  fieldErrors.value = {}
  if (!identifier.value.trim()) fieldErrors.value.identifier = t('auth.emailOrUsernameRequired')
  if (!password.value) fieldErrors.value.password = t('auth.passwordRequired')
  return Object.keys(fieldErrors.value).length === 0
}

async function handleLogin() {
  authStore.clearError()
  ssoError.value = null
  if (!validate()) return

  const success = await authStore.login(identifier.value.trim(), password.value, rememberMe.value)

  if (authStore.isMfaRequired) {
    router.push({ path: '/mfa-verify', query: { session: authStore.mfaSession ?? undefined } })
    return
  }
  if (success) {
    // Only follow a same-origin relative redirect; anything else → /home.
    router.push(safeRelativePath(route.query.redirect, '/home'))
  }
}

const SSO_PROVIDER_IDS: Record<string, string> = {
  google: 'sso-google',
  github: 'sso-github',
  microsoft: 'sso-microsoft',
  auth0: 'sso-auth0',
}

async function handleSSOLogin(provider: string) {
  authStore.clearError()
  ssoError.value = null
  ssoLoading.value = provider
  try {
    const response = await ssoApi.initiateSSO({
      providerId: SSO_PROVIDER_IDS[provider],
      redirectUrl: `${window.location.origin}/auth/sso/callback`,
    })
    const safeUrl = safeHref(response.authorizationUrl)
    if (!safeUrl) {
      ssoError.value = t('auth.ssoInitiateFailed', { provider })
      ssoLoading.value = null
      return
    }
    window.location.href = safeUrl
  } catch (error: unknown) {
    ssoError.value = getApiErrorMessage(error, t('auth.ssoInitiateFailed', { provider }))
    ssoLoading.value = null
  }
}

function getTierColor(tier: number): string {
  const colors: Record<number, string> = {
    1: '#f59e0b',
    2: '#8b5cf6',
    3: '#3b82f6',
    4: '#10b981',
    5: '#6b7280',
  }
  return colors[tier] ?? '#6b7280'
}

// Quick-login chips are driven off the full 5-tier mock catalogue so the panel
// mirrors the seeded TDID users (Super Admin → Demo), not just two of them.
type QuickLoginUser = (typeof AVAILABLE_USERS)[number]

const TIER_NAME_KEY: Record<number, string> = {
  1: 'auth.superAdministrator',
  2: 'auth.administrator',
  3: 'auth.developer',
  4: 'auth.viewer',
  5: 'auth.demo',
}

const TIER_ICON: Record<number, string> = {
  1: 'carbon:security',
  2: 'carbon:user-admin',
  3: 'carbon:code',
  4: 'carbon:book',
  5: 'carbon:demo',
}

const quickLoginUsers = AVAILABLE_USERS

function tierName(tier: number): string {
  return t(TIER_NAME_KEY[tier] ?? 'auth.demo')
}

function tierIcon(tier: number): string {
  return TIER_ICON[tier] ?? 'carbon:user'
}

function fillCredentials(user: QuickLoginUser) {
  selectedUser.value = user.email
  identifier.value = user.email
  password.value = user.password
}
</script>

<template>
  <AuthLayout>
    <form class="auth__form" novalidate @submit.prevent="handleLogin">
      <h2 class="auth__form-title">{{ t('auth.signInWorkspace') }}</h2>
      <p class="auth__form-subtitle">{{ t('auth.signInCredentials') }}</p>

      <!-- Session expired -->
      <div v-if="sessionExpired" class="status-banner is-warning" role="alert">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ t('auth.sessionExpired') }}</div>
      </div>

      <!-- Auth errors -->
      <div v-if="isAccountDeactivated" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ t('auth.accountDeactivated') }}</div>
      </div>
      <div v-else-if="generalError" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ generalError }}</div>
      </div>
      <div v-if="ssoError" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ ssoError }}</div>
      </div>

      <div class="tfo-field">
        <label for="login-email">{{ t('auth.email') }}</label>
        <TfoInput
          id="login-email"
          v-model="identifier"
          type="email"
          :placeholder="t('auth.emailPlaceholder')"
          autocomplete="username"
          icon="carbon:user"
          :disabled="authStore.isLoading"
          :aria-describedby="fieldErrors.identifier ? 'identifier-error' : undefined"
          :aria-invalid="fieldErrors.identifier ? 'true' : undefined"
          required
          @submit="handleLogin"
        />
        <span v-if="fieldErrors.identifier" id="identifier-error" class="tfo-field-error" role="alert">{{ fieldErrors.identifier }}</span>
      </div>

      <div class="tfo-field">
        <label for="login-password">{{ t('auth.password') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="login-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="••••••••"
            autocomplete="current-password"
            icon="carbon:locked"
            :disabled="authStore.isLoading"
            :aria-describedby="fieldErrors.password ? 'password-error' : undefined"
            :aria-invalid="fieldErrors.password ? 'true' : undefined"
            required
            @submit="handleLogin"
          />
          <button
            type="button"
            class="tfo-input-password-toggle"
            :aria-label="showPassword ? t('auth.hidePassword') : t('auth.showPassword')"
            tabindex="-1"
            @click="showPassword = !showPassword"
          >
            <TfoIcon :icon="showPassword ? 'carbon:mask' : 'carbon:reveal'" :size="16" />
          </button>
        </div>
        <span v-if="fieldErrors.password" id="password-error" class="tfo-field-error" role="alert">{{ fieldErrors.password }}</span>
      </div>

      <!-- Remember Me + Forgot Password row -->
      <div class="auth__remember-row">
        <label class="auth__remember-label">
          <input
            v-model="rememberMe"
            type="checkbox"
            class="auth__remember-checkbox"
            :disabled="authStore.isLoading"
          />
          <span>{{ t('auth.rememberMe') }}</span>
        </label>
        <RouterLink to="/forgot-password" class="auth__forgot-link">
          {{ t('auth.forgotPassword') }}
        </RouterLink>
      </div>

      <button
        class="tfo-btn is-primary is-block auth__submit"
        type="submit"
        :disabled="authStore.isLoading"
      >
        <TfoIcon
          :icon="authStore.isLoading ? 'carbon:rotate-clockwise' : 'carbon:login'"
          :size="14"
        />
        <span>{{ authStore.isLoading ? t('auth.signingIn') : t('auth.signIn') }}</span>
      </button>

      <!-- Quick login panel (dev only) -->
      <div v-if="showDemoHint && !config.isProduction" class="auth__quick-login">
        <div class="auth__quick-login-header">
          <span class="auth__quick-login-title">{{ t('auth.quickLogin') }}</span>
          <button type="button" class="auth__quick-login-close" :aria-label="t('auth.close')" @click="showDemoHint = false">
            <TfoIcon icon="carbon:close" :size="14" />
          </button>
        </div>
        <div class="auth__quick-login-list">
          <button
            v-for="user in quickLoginUsers"
            :key="user.email"
            type="button"
            class="auth__chip"
            :class="{ 'is-selected': selectedUser === user.email }"
            @click="fillCredentials(user)"
          >
            <div
              class="auth__chip-icon"
              :style="{ backgroundColor: getTierColor(user.tier) }"
            >
              <TfoIcon
                :icon="tierIcon(user.tier)"
                :size="20"
              />
            </div>
            <div class="auth__chip-info">
              <span class="auth__chip-name">{{ tierName(user.tier) }}</span>
              <span
                class="auth__chip-desc"
                :data-tooltip="user.description"
              >{{ user.description }}</span>
            </div>
            <span
              class="auth__chip-tier"
              :style="{ backgroundColor: getTierColor(user.tier) }"
            >{{ t('auth.tierLabel', { n: user.tier }) }}</span>
          </button>
        </div>
      </div>

      <!-- SSO buttons -->
      <div v-if="hasAnySSOEnabled" class="auth__sso">
        <div class="auth__section-label">{{ t('auth.orContinueWith') }}</div>
        <div class="auth__sso-list">
          <TfoSsoButton
            v-if="ssoConfig.google"
            provider="google"
            :disabled="ssoLoading === 'google'"
            @click="handleSSOLogin('google')"
          />
          <TfoSsoButton
            v-if="ssoConfig.microsoft"
            provider="microsoft"
            :disabled="ssoLoading === 'microsoft'"
            @click="handleSSOLogin('microsoft')"
          />
          <TfoSsoButton
            v-if="ssoConfig.github"
            provider="github"
            :disabled="ssoLoading === 'github'"
            @click="handleSSOLogin('github')"
          />
          <TfoSsoButton
            v-if="ssoConfig.auth0"
            provider="auth0"
            :disabled="ssoLoading === 'auth0'"
            @click="handleSSOLogin('auth0')"
          />
        </div>
      </div>

      <p class="auth__switch-link">
        {{ t('auth.noAccount') }}
        <RouterLink to="/register">{{ t('auth.signUp') }}</RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>
