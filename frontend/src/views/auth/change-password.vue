<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/platform/stores/auth'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const showCurrent = ref(false)
const showNew = ref(false)
const showConfirm = ref(false)
const success = ref(false)

const fieldErrors = ref<{
  currentPassword?: string
  newPassword?: string
  confirmPassword?: string
}>({})

const passwordStrength = computed(() => {
  const pwd = newPassword.value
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

const passwordRequirementErrors = computed(() => {
  const errors: string[] = []
  const pwd = newPassword.value
  if (pwd && pwd.length < 8) errors.push(t('auth.pwdReqMinChars'))
  if (pwd && !/[a-z]/.test(pwd)) errors.push(t('auth.pwdReqOneLowercase'))
  if (pwd && !/[A-Z]/.test(pwd)) errors.push(t('auth.pwdReqOneUppercase'))
  if (pwd && !/[0-9]/.test(pwd)) errors.push(t('auth.pwdReqOneNumber'))
  if (pwd && !/[^a-zA-Z0-9]/.test(pwd)) errors.push(t('auth.pwdReqOneSpecial'))
  return errors
})

function validate(): boolean {
  fieldErrors.value = {}
  if (!currentPassword.value) fieldErrors.value.currentPassword = t('auth.currentPasswordRequired')
  if (!newPassword.value) {
    fieldErrors.value.newPassword = t('auth.newPasswordRequired')
  } else if (passwordRequirementErrors.value.length > 0) {
    fieldErrors.value.newPassword = t('auth.passwordNotMeetRequirements')
  } else if (newPassword.value === currentPassword.value) {
    fieldErrors.value.newPassword = t('auth.newPasswordMustDiffer')
  }
  if (!confirmPassword.value) {
    fieldErrors.value.confirmPassword = t('auth.confirmNewPasswordRequired')
  } else if (newPassword.value !== confirmPassword.value) {
    fieldErrors.value.confirmPassword = t('auth.passwordsDoNotMatch')
  }
  return Object.keys(fieldErrors.value).length === 0
}

async function handleSubmit() {
  authStore.clearError()
  if (!validate()) return
  const ok = await authStore.changePassword(currentPassword.value, newPassword.value)
  if (ok) success.value = true
}
</script>

<template>
  <AuthLayout>
    <!-- Success state -->
    <div v-if="success" class="auth__form">
      <div class="auth__email-sent">
        <TfoIcon icon="carbon:checkmark-filled" :size="48" class="auth__email-sent-ico" />
        <h2 class="auth__form-title">{{ t('auth.passwordChanged') }}</h2>
        <p class="auth__form-subtitle">{{ t('auth.passwordChangedSubtitle') }}</p>
        <button class="tfo-btn is-primary is-block auth__submit" type="button" @click="router.push('/home')">
          <TfoIcon icon="carbon:dashboard" :size="14" />
          <span>{{ t('auth.goToDashboard') }}</span>
        </button>
      </div>
    </div>

    <!-- Form state -->
    <form v-else class="auth__form" novalidate @submit.prevent="handleSubmit">
      <h2 class="auth__form-title">{{ t('auth.changePassword') }}</h2>
      <p class="auth__form-subtitle">{{ t('auth.changePasswordSubtitle') }}</p>

      <div v-if="authStore.loginError" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ authStore.loginError }}</div>
      </div>

      <!-- Current password -->
      <div class="tfo-field">
        <label for="current-password">{{ t('auth.currentPassword') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="current-password"
            v-model="currentPassword"
            :type="showCurrent ? 'text' : 'password'"
            :placeholder="t('auth.currentPasswordPlaceholder')"
            autocomplete="current-password"
            icon="carbon:locked"
            :disabled="authStore.isLoading"
            @input="fieldErrors.currentPassword = undefined"
            @submit="handleSubmit"
          />
          <button type="button" class="tfo-input-password-toggle" tabindex="-1" @click="showCurrent = !showCurrent">
            <TfoIcon :icon="showCurrent ? 'carbon:mask' : 'carbon:reveal'" :size="16" />
          </button>
        </div>
        <span v-if="fieldErrors.currentPassword" class="tfo-field-error">{{ fieldErrors.currentPassword }}</span>
      </div>

      <!-- New password -->
      <div class="tfo-field">
        <label for="new-password">{{ t('auth.newPassword') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="new-password"
            v-model="newPassword"
            :type="showNew ? 'text' : 'password'"
            :placeholder="t('auth.newPasswordPlaceholder')"
            autocomplete="new-password"
            icon="carbon:locked"
            :disabled="authStore.isLoading"
            @input="fieldErrors.newPassword = undefined"
            @submit="handleSubmit"
          />
          <button type="button" class="tfo-input-password-toggle" tabindex="-1" @click="showNew = !showNew">
            <TfoIcon :icon="showNew ? 'carbon:mask' : 'carbon:reveal'" :size="16" />
          </button>
        </div>
        <div v-if="newPassword" class="auth__pwd-strength" aria-live="polite">
          <div class="auth__pwd-bar" role="progressbar" :aria-valuenow="passwordStrength.score" aria-valuemin="0" aria-valuemax="100">
            <div class="auth__pwd-bar__fill" :style="{ width: `${passwordStrength.score}%`, backgroundColor: passwordStrength.color }" />
          </div>
          <span class="auth__pwd-label" :style="{ color: passwordStrength.color }">{{ passwordStrength.label }}</span>
        </div>
        <ul v-if="newPassword && passwordRequirementErrors.length > 0" class="auth__pwd-reqs">
          <li v-for="err in passwordRequirementErrors" :key="err">
            <TfoIcon icon="carbon:close-filled" :size="11" />
            {{ err }}
          </li>
        </ul>
        <span v-if="fieldErrors.newPassword" class="tfo-field-error">{{ fieldErrors.newPassword }}</span>
      </div>

      <!-- Confirm new password -->
      <div class="tfo-field">
        <label for="confirm-new-password">{{ t('auth.confirmNewPassword') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="confirm-new-password"
            v-model="confirmPassword"
            :type="showConfirm ? 'text' : 'password'"
            :placeholder="t('auth.confirmNewPasswordPlaceholder')"
            autocomplete="new-password"
            icon="carbon:locked"
            :disabled="authStore.isLoading"
            @input="fieldErrors.confirmPassword = undefined"
            @submit="handleSubmit"
          />
          <button type="button" class="tfo-input-password-toggle" tabindex="-1" @click="showConfirm = !showConfirm">
            <TfoIcon :icon="showConfirm ? 'carbon:mask' : 'carbon:reveal'" :size="16" />
          </button>
        </div>
        <span v-if="fieldErrors.confirmPassword" class="tfo-field-error">{{ fieldErrors.confirmPassword }}</span>
      </div>

      <button class="tfo-btn is-primary is-block auth__submit" type="submit" :disabled="authStore.isLoading">
        <TfoIcon
          :icon="authStore.isLoading ? 'carbon:rotate-clockwise' : 'carbon:save'"
          :size="14"
          :class="{ spin: authStore.isLoading }"
        />
        <span>{{ authStore.isLoading ? t('auth.updating') : t('auth.updatePassword') }}</span>
      </button>

      <RouterLink to="/platform/account/security" class="auth__back-link">
        <TfoIcon icon="carbon:arrow-left" :size="13" />
        {{ t('auth.backToSecuritySettings') }}
      </RouterLink>
    </form>
  </AuthLayout>
</template>
