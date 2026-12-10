<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/platform/stores/auth'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/utils/api-error'
import { safeRelativePath } from '@/utils/url-safety'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { t } = useI18n()

const otpDigits = ref(['', '', '', '', '', ''])
const otpInputRefs = ref<(HTMLInputElement | null)[]>([])
const isLoading = ref(false)
const error = ref<string | null>(null)
const sessionToken = ref<string | null>(null)
const attemptsRemaining = ref(5)
const useBackupCode = ref(false)
const backupCode = ref('')

onMounted(() => {
  sessionToken.value = (route.query.session as string) || null
  if (!sessionToken.value) { router.push('/login'); return }
  setTimeout(() => otpInputRefs.value[0]?.focus(), 100)
})

const otpCode = computed(() => otpDigits.value.join(''))
const isCodeComplete = computed(() => otpCode.value.length === 6)

function handleInput(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  const value = input.value
  if (value && !/^\d$/.test(value)) { otpDigits.value[index] = ''; return }
  otpDigits.value[index] = value
  if (value && index < 5) otpInputRefs.value[index + 1]?.focus()
}

function handleKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !otpDigits.value[index] && index > 0)
    otpInputRefs.value[index - 1]?.focus()
}

function handlePaste(event: ClipboardEvent) {
  event.preventDefault()
  const digits = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6).split('')
  digits.forEach((d, i) => { if (i < 6) otpDigits.value[i] = d })
  otpInputRefs.value[Math.min(digits.length, 5)]?.focus()
  if (digits.length === 6) setTimeout(() => handleVerify(), 100)
}

function toggleBackupMode() {
  useBackupCode.value = !useBackupCode.value
  error.value = null
  backupCode.value = ''
  otpDigits.value = ['', '', '', '', '', '']
}

async function handleVerify() {
  const code = useBackupCode.value ? backupCode.value.trim() : otpCode.value
  if (!code || !sessionToken.value) return
  if (!useBackupCode.value && !isCodeComplete.value) return

  isLoading.value = true
  error.value = null
  try {
    const response = await authApi.verifyMFA({ code, sessionToken: sessionToken.value })
    if (response.user) authStore.setUser(response.user as any)
    router.push(safeRelativePath(route.query.redirect, '/home'))
  } catch (err: unknown) {
    const e = err as { response?: { data?: { message?: string; attemptsRemaining?: number } } }
    attemptsRemaining.value = e.response?.data?.attemptsRemaining ?? attemptsRemaining.value - 1
    if (attemptsRemaining.value <= 0) {
      error.value = t('auth.mfaVerify.tooManyAttempts')
      setTimeout(() => router.push('/login'), 3000)
    } else {
      error.value = getApiErrorMessage(err, t('auth.mfaVerify.invalidCodeAttempts', { n: attemptsRemaining.value }))
    }
    otpDigits.value = ['', '', '', '', '', '']
    otpInputRefs.value[0]?.focus()
  } finally {
    isLoading.value = false
  }
}

watch(otpCode, (val) => { if (val.length === 6 && !isLoading.value) handleVerify() })
</script>

<template>
  <AuthLayout>
    <div class="auth__form">
      <TfoIcon icon="carbon:security" :size="40" class="auth__verify-icon" />
      <h2 class="auth__form-title">{{ t('auth.mfaVerify.title') }}</h2>

      <!-- TOTP mode -->
      <template v-if="!useBackupCode">
        <p class="auth__form-subtitle">{{ t('auth.mfaVerify.totpSubtitle') }}</p>

        <div v-if="attemptsRemaining < 5" class="status-banner is-warning" role="alert">
          <TfoIcon icon="carbon:warning" :size="16" />
          <div>{{ attemptsRemaining === 1 ? t('auth.mfaVerify.attemptRemaining', { n: attemptsRemaining }) : t('auth.mfaVerify.attemptsRemaining', { n: attemptsRemaining }) }}</div>
        </div>

        <div v-if="error" class="status-banner is-error" role="alert" aria-live="assertive">
          <TfoIcon icon="carbon:warning" :size="16" />
          <div>{{ error }}</div>
        </div>

        <div class="auth__otp-container" @paste="handlePaste">
          <input
            v-for="(digit, index) in otpDigits"
            :key="index"
            :ref="(el) => (otpInputRefs[index] = el as HTMLInputElement)"
            type="text"
            inputmode="numeric"
            maxlength="1"
            class="auth__otp-digit"
            :class="{ 'has-value': digit, 'is-error': !!error, 'is-success': isCodeComplete && !error }"
            :value="digit"
            :disabled="isLoading"
            @input="handleInput(index, $event)"
            @keydown="handleKeydown(index, $event)"
          />
        </div>

        <div v-if="isLoading" class="auth__otp-status">
          <TfoIcon icon="carbon:rotate-clockwise" :size="16" class="spin" />
          <span>{{ t('auth.mfaVerify.verifying') }}</span>
        </div>

        <button
          class="tfo-btn is-primary is-block auth__submit"
          type="button"
          :disabled="!isCodeComplete || isLoading"
          @click="handleVerify"
        >
          <TfoIcon icon="carbon:checkmark" :size="14" />
          <span>{{ t('auth.mfaVerify.verify') }}</span>
        </button>

        <button class="auth__inline-btn" type="button" @click="toggleBackupMode">
          {{ t('auth.mfaVerify.useBackupInstead') }}
        </button>
      </template>

      <!-- Backup code mode -->
      <template v-else>
        <p class="auth__form-subtitle">{{ t('auth.mfaVerify.backupSubtitle') }}</p>

        <div v-if="error" class="status-banner is-error" role="alert" aria-live="assertive">
          <TfoIcon icon="carbon:warning" :size="16" />
          <div>{{ error }}</div>
        </div>

        <div class="tfo-field">
          <label for="mfa-backup-code">{{ t('auth.mfaVerify.backupCodeLabel') }}</label>
          <TfoInput
            id="mfa-backup-code"
            v-model="backupCode"
            placeholder="xxxxxxxx"
            autocomplete="one-time-code"
            icon="carbon:password"
            :disabled="isLoading"
            @submit="handleVerify"
          />
        </div>

        <button
          class="tfo-btn is-primary is-block auth__submit"
          type="button"
          :disabled="!backupCode.trim() || isLoading"
          @click="handleVerify"
        >
          <TfoIcon
            :icon="isLoading ? 'carbon:rotate-clockwise' : 'carbon:checkmark'"
            :size="14"
            :class="{ spin: isLoading }"
          />
          <span>{{ isLoading ? t('auth.mfaVerify.verifying') : t('auth.mfaVerify.verifyBackupCode') }}</span>
        </button>

        <button class="auth__inline-btn" type="button" @click="toggleBackupMode">
          {{ t('auth.mfaVerify.useAppInstead') }}
        </button>
      </template>

      <!-- Troubleshooting tips -->
      <div class="auth__help-box">
        <div class="auth__help-box-header">
          <TfoIcon icon="carbon:help" :size="15" />
          <strong>{{ t('auth.mfaVerify.troubleshootingTips') }}</strong>
        </div>
        <ul class="auth__help-list">
          <li>{{ t('auth.mfaVerify.tipTimeSync') }}</li>
          <li>{{ t('auth.mfaVerify.tipRefreshCode') }}</li>
          <li>{{ t('auth.mfaVerify.tipCorrectAccount') }}</li>
          <li>{{ t('auth.mfaVerify.tipLostAccess') }}</li>
        </ul>
      </div>

      <RouterLink to="/login" class="auth__back-link">
        <TfoIcon icon="carbon:arrow-left" :size="13" />
        {{ t('auth.mfaVerify.cancelReturnLogin') }}
      </RouterLink>
    </div>
  </AuthLayout>
</template>
