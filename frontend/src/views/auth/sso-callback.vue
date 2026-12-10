<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/platform/stores/auth'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { t } = useI18n()

const error = ref<string | null>(null)

onMounted(async () => {
  // SECURITY (C5): SSO tokens arrive in the URL *fragment* (#...), never the query
  // string, so they are not logged by reverse proxies or leaked via Referer. Read
  // them from the hash, then strip the fragment from the URL/history immediately.
  const rawHash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
  const hashParams = new URLSearchParams(rawHash)
  const accessToken = hashParams.get('access_token') ?? undefined
  const refreshToken = hashParams.get('refresh_token') ?? undefined
  // Error is delivered via the query string (non-sensitive); also accept it from the hash.
  const errorMsg = (route.query.error as string | undefined) ?? (hashParams.get('error') ?? undefined)

  // Remove tokens from the address bar / history as early as possible.
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }

  if (errorMsg) {
    error.value = decodeURIComponent(errorMsg)
    setTimeout(() => router.replace('/login'), 3000)
    return
  }

  if (!accessToken || !refreshToken) {
    error.value = t('auth.ssoCallback.missingTokens')
    setTimeout(() => router.replace('/login'), 3000)
    return
  }

  try {
    authStore.loginWithSSOTokens(accessToken, refreshToken)
    await authStore.refreshUser()
    router.replace('/')
  } catch {
    error.value = t('auth.ssoCallback.loginFailed')
    setTimeout(() => router.replace('/login'), 3000)
  }
})
</script>

<template>
  <AuthLayout>
    <div class="auth__form">
      <div class="auth__email-sent">
        <template v-if="error">
          <div class="auth__status-icon is-error">
            <TfoIcon icon="carbon:close-filled" :size="40" />
          </div>
          <h2 class="auth__form-title">{{ t('auth.ssoCallback.authFailedTitle') }}</h2>
          <p class="auth__form-subtitle">{{ error }}</p>
          <p class="auth__form-subtitle auth__form-subtitle--muted">{{ t('auth.ssoCallback.redirecting') }}</p>
        </template>
        <template v-else>
          <div class="auth__status-icon is-loading">
            <TfoIcon icon="carbon:rotate-clockwise" :size="32" class="spin" />
          </div>
          <h2 class="auth__form-title">{{ t('auth.ssoCallback.completingTitle') }}</h2>
          <p class="auth__form-subtitle">{{ t('auth.ssoCallback.verifyingIdentity') }}</p>
        </template>
      </div>
    </div>
  </AuthLayout>
</template>
