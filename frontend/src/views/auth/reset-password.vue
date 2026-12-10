<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/utils/api-error'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()

const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const isLoading = ref(false)
const error = ref<string | null>(null)
const resetSuccess = ref(false)
const token = ref<string | null>(null)
const tokenInvalid = ref(false)

onMounted(() => {
  token.value = (route.query.token as string) || null
  if (!token.value) tokenInvalid.value = true
})

const passwordStrength = computed(() => {
  const pwd = password.value
  if (!pwd) return { score: 0, label: '', color: '' }
  let score = 0
  if (pwd.length >= 8) score++
  if (pwd.length >= 12) score++
  if (/[a-z]/.test(pwd)) score++
  if (/[A-Z]/.test(pwd)) score++
  if (/[0-9]/.test(pwd)) score++
  if (/[^a-zA-Z0-9]/.test(pwd)) score++
  if (score <= 2) return { score: 25, label: t('auth.pwdWeak'), color: '#ef4444' }
  if (score <= 4) return { score: 50, label: t('auth.pwdFair'), color: '#f59e0b' }
  if (score <= 5) return { score: 75, label: t('auth.pwdGood'), color: '#10b981' }
  return { score: 100, label: t('auth.pwdStrong'), color: '#22c55e' }
})

const passwordErrors = computed(() => {
  const errors: string[] = []
  const pwd = password.value
  if (pwd && pwd.length < 8) errors.push(t('auth.pwdReqMinChars'))
  if (pwd && !/[a-z]/.test(pwd)) errors.push(t('auth.pwdReqOneLowercase'))
  if (pwd && !/[A-Z]/.test(pwd)) errors.push(t('auth.pwdReqOneUppercase'))
  if (pwd && !/[0-9]/.test(pwd)) errors.push(t('auth.pwdReqOneNumber'))
  if (pwd && !/[^a-zA-Z0-9]/.test(pwd)) errors.push(t('auth.pwdReqOneSpecial'))
  return errors
})

const passwordsMatch = computed(() => !confirmPassword.value || password.value === confirmPassword.value)

const isFormValid = computed(() =>
  !!password.value && !!confirmPassword.value && passwordsMatch.value && passwordErrors.value.length === 0 && !!token.value,
)

async function handleSubmit() {
  if (!isFormValid.value || !token.value) return
  isLoading.value = true
  error.value = null
  try {
    await authApi.resetPassword({ token: token.value, password: password.value })
    resetSuccess.value = true
  } catch (err: unknown) {
    const e = err as { response?: { data?: { message?: string }; status?: number } }
    if (e.response?.status === 400 || e.response?.status === 410) {
      tokenInvalid.value = true
    } else {
      error.value = getApiErrorMessage(err, t('auth.resetPasswordFailed'))
    }
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <!-- Invalid token -->
    <div v-if="tokenInvalid" class="auth__form">
      <div class="auth__email-sent">
        <TfoIcon icon="carbon:link-broken" :size="48" style="color:var(--error,#ef4444);opacity:.85;margin-bottom:4px" />
        <h2 class="auth__form-title">{{ t('auth.invalidExpiredLink') }}</h2>
        <p class="auth__form-subtitle">
          {{ t('auth.resetLinkInvalidSubtitle') }}
        </p>
        <button class="tfo-btn is-primary is-block auth__submit" type="button" @click="router.push('/forgot-password')">
          <TfoIcon icon="carbon:send-alt" :size="14" />
          <span>{{ t('auth.requestNewLink') }}</span>
        </button>
        <RouterLink to="/login" class="auth__back-link">
          <TfoIcon icon="carbon:arrow-left" :size="13" />
          {{ t('auth.backToLogin') }}
        </RouterLink>
      </div>
    </div>

    <!-- Success state -->
    <div v-else-if="resetSuccess" class="auth__form">
      <div class="auth__email-sent">
        <TfoIcon icon="carbon:checkmark-filled" :size="48" class="auth__email-sent-ico" />
        <h2 class="auth__form-title">{{ t('auth.passwordResetDone') }}</h2>
        <p class="auth__form-subtitle">{{ t('auth.passwordResetDoneSubtitle') }}</p>
        <button class="tfo-btn is-primary is-block auth__submit" type="button" @click="router.push('/login')">
          <TfoIcon icon="carbon:login" :size="14" />
          <span>{{ t('auth.loginNow') }}</span>
        </button>
      </div>
    </div>

    <!-- Form state -->
    <form v-else class="auth__form" novalidate @submit.prevent="handleSubmit">
      <h2 class="auth__form-title">{{ t('auth.resetPassword') }}</h2>
      <p class="auth__form-subtitle">{{ t('auth.resetPasswordSubtitle') }}</p>

      <div v-if="error" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ error }}</div>
      </div>

      <div class="tfo-field">
        <label for="reset-password">{{ t('auth.newPassword') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="reset-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            :placeholder="t('auth.newPasswordPlaceholder')"
            autocomplete="new-password"
            icon="carbon:locked"
            :disabled="isLoading"
            @submit="handleSubmit"
          />
          <button type="button" class="tfo-input-password-toggle" tabindex="-1" @click="showPassword = !showPassword">
            <TfoIcon :icon="showPassword ? 'carbon:mask' : 'carbon:reveal'" :size="16" />
          </button>
        </div>
        <div v-if="password" class="auth__pwd-strength" aria-live="polite">
          <div class="auth__pwd-bar" role="progressbar" :aria-valuenow="passwordStrength.score" aria-valuemin="0" aria-valuemax="100">
            <div class="auth__pwd-bar__fill" :style="{ width: `${passwordStrength.score}%`, backgroundColor: passwordStrength.color }" />
          </div>
          <span class="auth__pwd-label" :style="{ color: passwordStrength.color }">{{ passwordStrength.label }}</span>
        </div>
        <ul v-if="password && passwordErrors.length > 0" class="auth__pwd-reqs">
          <li v-for="err in passwordErrors" :key="err">
            <TfoIcon icon="carbon:close-filled" :size="11" />
            {{ err }}
          </li>
        </ul>
      </div>

      <div class="tfo-field">
        <label for="reset-confirm-password">{{ t('auth.confirmPassword') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="reset-confirm-password"
            v-model="confirmPassword"
            :type="showConfirmPassword ? 'text' : 'password'"
            :placeholder="t('auth.confirmNewPasswordPlaceholder')"
            autocomplete="new-password"
            icon="carbon:locked"
            :disabled="isLoading"
            @submit="handleSubmit"
          />
          <button type="button" class="tfo-input-password-toggle" tabindex="-1" @click="showConfirmPassword = !showConfirmPassword">
            <TfoIcon :icon="showConfirmPassword ? 'carbon:mask' : 'carbon:reveal'" :size="16" />
          </button>
        </div>
        <span v-if="!passwordsMatch" class="tfo-field-error">{{ t('auth.passwordsDoNotMatch') }}</span>
      </div>

      <button class="tfo-btn is-primary is-block auth__submit" type="submit" :disabled="!isFormValid || isLoading">
        <TfoIcon
          :icon="isLoading ? 'carbon:rotate-clockwise' : 'carbon:locked'"
          :size="14"
          :class="{ spin: isLoading }"
        />
        <span>{{ isLoading ? t('auth.resetting') : t('auth.resetPassword') }}</span>
      </button>

      <RouterLink to="/login" class="auth__back-link">
        <TfoIcon icon="carbon:arrow-left" :size="13" />
        {{ t('auth.backToLogin') }}
      </RouterLink>
    </form>
  </AuthLayout>
</template>
