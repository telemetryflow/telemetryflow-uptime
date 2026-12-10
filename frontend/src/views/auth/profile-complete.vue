<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/utils/api-error'
import { useAuthStore } from '@/platform/stores/auth'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const router = useRouter()
const authStore = useAuthStore()
const { t } = useI18n()

const currentStep = ref(1)
const totalSteps = 3

const recoveryEmail = ref('')
const isSavingRecoveryEmail = ref(false)

const mfaEnabled = ref(false)
const mfaSecret = ref('')
const mfaQrCode = ref('')
const mfaCode = ref('')
const mfaBackupCodes = ref<string[]>([])
const showBackupCodes = ref(false)
const isLoadingMfa = ref(false)
const isVerifyingMfa = ref(false)
const backupCopied = ref(false)

const isCompleting = ref(false)
const error = ref<string | null>(null)

const stepProgress = computed(() => (currentStep.value / totalSteps) * 100)

onMounted(() => {
  if (!authStore.isAuthenticated) router.push('/login')
})

async function handleSaveRecoveryEmail() {
  isSavingRecoveryEmail.value = true
  error.value = null
  try {
    currentStep.value = 2
  } catch (err: unknown) {
    const e = err as { response?: { data?: { message?: string } } }
    error.value = getApiErrorMessage(e, t('auth.profileComplete.saveRecoveryError'))
  } finally {
    isSavingRecoveryEmail.value = false
  }
}

async function handleEnableMfa() {
  isLoadingMfa.value = true
  error.value = null
  try {
    const response = await authApi.enableMFA()
    mfaSecret.value = response.secret
    mfaQrCode.value = response.qrCode
    mfaEnabled.value = true
  } catch (err: unknown) {
    const e = err as { response?: { data?: { message?: string } } }
    error.value = getApiErrorMessage(e, t('auth.profileComplete.enableMfaError'))
  } finally {
    isLoadingMfa.value = false
  }
}

async function handleVerifyMfaSetup() {
  if (mfaCode.value.length !== 6) return
  isVerifyingMfa.value = true
  error.value = null
  try {
    const response = await authApi.confirmMFA(mfaCode.value)
    mfaBackupCodes.value = response.backupCodes
    showBackupCodes.value = true
  } catch (err: unknown) {
    const e = err as { response?: { data?: { message?: string } } }
    error.value = getApiErrorMessage(e, t('auth.profileComplete.invalidVerificationCode'))
    mfaCode.value = ''
  } finally {
    isVerifyingMfa.value = false
  }
}

function copyBackupCodes() {
  navigator.clipboard.writeText(mfaBackupCodes.value.join('\n'))
  backupCopied.value = true
  setTimeout(() => (backupCopied.value = false), 2000)
}

async function handleCompleteProfile() {
  isCompleting.value = true
  try {
    router.push('/home')
  } catch (err: unknown) {
    const e = err as { response?: { data?: { message?: string } } }
    error.value = getApiErrorMessage(e, t('auth.profileComplete.completeProfileError'))
  } finally {
    isCompleting.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <div class="auth__form">
      <h2 class="auth__form-title">{{ t('auth.profileComplete.title') }}</h2>
      <p class="auth__form-subtitle">{{ t('auth.profileComplete.stepOf', { current: currentStep, total: totalSteps }) }}</p>

      <div class="auth__progress-bar">
        <div class="auth__progress-fill" :style="{ width: `${stepProgress}%` }" />
      </div>

      <div v-if="error" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ error }}</div>
      </div>

      <!-- Step 1: Recovery Email -->
      <div v-if="currentStep === 1" class="auth__step-content">
        <TfoIcon icon="carbon:email-new" :size="36" class="auth__verify-icon" />
        <h3 class="auth__step-title">{{ t('auth.profileComplete.addRecoveryTitle') }}</h3>
        <p class="auth__form-subtitle">{{ t('auth.profileComplete.addRecoverySubtitle') }}</p>

        <div class="tfo-field">
          <label for="recovery-email">{{ t('auth.profileComplete.recoveryEmailLabel') }}</label>
          <TfoInput
            id="recovery-email"
            v-model="recoveryEmail"
            type="email"
            :placeholder="t('auth.profileComplete.recoveryEmailPlaceholder')"
            icon="carbon:email"
            :disabled="isSavingRecoveryEmail"
            @submit="handleSaveRecoveryEmail"
          />
        </div>

        <button class="tfo-btn is-primary is-block auth__submit" type="button" :disabled="!recoveryEmail || isSavingRecoveryEmail" @click="handleSaveRecoveryEmail">
          <TfoIcon icon="carbon:arrow-right" :size="14" />
          <span>{{ t('auth.profileComplete.saveAndContinue') }}</span>
        </button>
        <button class="tfo-btn is-secondary is-block" style="margin-top:8px" type="button" @click="currentStep = 2">
          <span>{{ t('auth.profileComplete.skipForNow') }}</span>
        </button>
      </div>

      <!-- Step 2: MFA Setup -->
      <div v-else-if="currentStep === 2" class="auth__step-content">
        <!-- 2a: MFA prompt -->
        <template v-if="!mfaEnabled">
          <TfoIcon icon="carbon:shield-check" :size="36" class="auth__verify-icon" />
          <h3 class="auth__step-title">{{ t('auth.profileComplete.enableMfaTitle') }}</h3>
          <p class="auth__form-subtitle">{{ t('auth.profileComplete.enableMfaSubtitle') }}</p>

          <div class="auth__mfa-benefits">
            <div class="auth__mfa-benefit">
              <TfoIcon icon="carbon:checkmark-filled" :size="14" />
              <span>{{ t('auth.profileComplete.benefitProtect') }}</span>
            </div>
            <div class="auth__mfa-benefit">
              <TfoIcon icon="carbon:checkmark-filled" :size="14" />
              <span>{{ t('auth.profileComplete.benefitAnyApp') }}</span>
            </div>
            <div class="auth__mfa-benefit">
              <TfoIcon icon="carbon:checkmark-filled" :size="14" />
              <span>{{ t('auth.profileComplete.benefitBackupCodes') }}</span>
            </div>
          </div>

          <button class="tfo-btn is-primary is-block auth__submit" type="button" :disabled="isLoadingMfa" @click="handleEnableMfa">
            <TfoIcon :icon="isLoadingMfa ? 'carbon:rotate-clockwise' : 'carbon:shield-check'" :size="14" :class="{ spin: isLoadingMfa }" />
            <span>{{ isLoadingMfa ? t('auth.profileComplete.settingUp') : t('auth.profileComplete.enable2fa') }}</span>
          </button>
          <button class="tfo-btn is-secondary is-block" style="margin-top:8px" type="button" @click="currentStep = 3">
            <span>{{ t('auth.profileComplete.skipForNow') }}</span>
          </button>
        </template>

        <!-- 2b: QR + verify -->
        <template v-else-if="!showBackupCodes">
          <h3 class="auth__step-title">{{ t('auth.profileComplete.scanQrTitle') }}</h3>
          <p class="auth__form-subtitle">{{ t('auth.profileComplete.scanQrSubtitle') }}</p>

          <div class="auth__qr-container">
            <img v-if="mfaQrCode" :src="mfaQrCode" :alt="t('auth.profileComplete.qrImageAlt')" class="auth__qr-image" />
            <div v-else class="auth__qr-loading">
              <TfoIcon icon="carbon:rotate-clockwise" :size="24" class="spin" style="color:var(--text-tertiary)" />
            </div>
          </div>

          <div class="auth__manual-entry">
            <p class="auth__manual-label">{{ t('auth.profileComplete.enterManually') }}</p>
            <div class="auth__secret-display">
              <code class="auth__secret-code">{{ mfaSecret }}</code>
            </div>
          </div>

          <div class="tfo-field">
            <label for="profile-mfa-code">{{ t('auth.profileComplete.verificationCode') }}</label>
            <TfoInput id="profile-mfa-code" v-model="mfaCode" :placeholder="t('auth.profileComplete.enter6DigitPlaceholder')" inputmode="numeric" icon="carbon:password" maxlength="6" :disabled="isVerifyingMfa" @submit="handleVerifyMfaSetup" />
          </div>

          <button class="tfo-btn is-primary is-block auth__submit" type="button" :disabled="mfaCode.length !== 6 || isVerifyingMfa" @click="handleVerifyMfaSetup">
            <TfoIcon :icon="isVerifyingMfa ? 'carbon:rotate-clockwise' : 'carbon:checkmark'" :size="14" :class="{ spin: isVerifyingMfa }" />
            <span>{{ isVerifyingMfa ? t('auth.profileComplete.verifying') : t('auth.profileComplete.verifyAndEnable') }}</span>
          </button>
          <button class="auth__back-link" type="button" @click="mfaEnabled = false">
            <TfoIcon icon="carbon:arrow-left" :size="13" /> {{ t('auth.profileComplete.goBack') }}
          </button>
        </template>

        <!-- 2c: Backup codes -->
        <template v-else>
          <TfoIcon icon="carbon:checkmark-filled" :size="36" class="auth__verify-icon" style="color:var(--success,#22c55e)" />
          <h3 class="auth__step-title">{{ t('auth.profileComplete.saveBackupTitle') }}</h3>
          <p class="auth__form-subtitle">{{ t('auth.profileComplete.saveBackupSubtitle') }}</p>

          <div class="auth__backup-codes">
            <code v-for="code in mfaBackupCodes" :key="code" class="auth__backup-code">{{ code }}</code>
          </div>

          <div class="auth__backup-warning">
            <TfoIcon icon="carbon:warning-alt" :size="15" style="flex-shrink:0;margin-top:1px" />
            {{ t('auth.profileComplete.backupWarning') }}
          </div>

          <button class="tfo-btn is-secondary is-block" type="button" @click="copyBackupCodes">
            <TfoIcon :icon="backupCopied ? 'carbon:checkmark' : 'carbon:copy'" :size="14" />
            <span>{{ backupCopied ? t('common.copied') : t('auth.profileComplete.copyAll') }}</span>
          </button>
          <button class="tfo-btn is-primary is-block auth__submit" type="button" @click="currentStep = 3">
            <TfoIcon icon="carbon:arrow-right" :size="14" />
            <span>{{ t('auth.profileComplete.savedCodesContinue') }}</span>
          </button>
        </template>
      </div>

      <!-- Step 3: Confirmation -->
      <div v-else-if="currentStep === 3" class="auth__step-content">
        <TfoIcon icon="carbon:face-satisfied" :size="40" class="auth__verify-icon" style="color:var(--primary,#0d9488)" />
        <h3 class="auth__step-title">{{ t('auth.profileComplete.allSetTitle') }}</h3>
        <p class="auth__form-subtitle">{{ t('auth.profileComplete.allSetSubtitle') }}</p>

        <div class="auth__setup-summary">
          <div class="auth__summary-item">
            <TfoIcon :icon="recoveryEmail ? 'carbon:checkmark-filled' : 'carbon:subtract'" :size="16" :style="{ color: recoveryEmail ? 'var(--success,#22c55e)' : 'var(--text-tertiary)' }" />
            <span>{{ t('auth.profileComplete.recoveryEmailLabel') }}</span>
            <span class="auth__summary-status">{{ recoveryEmail ? t('auth.profileComplete.added') : t('auth.profileComplete.skipped') }}</span>
          </div>
          <div class="auth__summary-item">
            <TfoIcon :icon="mfaBackupCodes.length > 0 ? 'carbon:checkmark-filled' : 'carbon:subtract'" :size="16" :style="{ color: mfaBackupCodes.length > 0 ? 'var(--success,#22c55e)' : 'var(--text-tertiary)' }" />
            <span>{{ t('auth.profileComplete.twoFactorAuth') }}</span>
            <span class="auth__summary-status">{{ mfaBackupCodes.length > 0 ? t('auth.profileComplete.enabled') : t('auth.profileComplete.skipped') }}</span>
          </div>
        </div>

        <button class="tfo-btn is-primary is-block auth__submit" type="button" :disabled="isCompleting" @click="handleCompleteProfile">
          <TfoIcon :icon="isCompleting ? 'carbon:rotate-clockwise' : 'carbon:dashboard'" :size="14" :class="{ spin: isCompleting }" />
          <span>{{ isCompleting ? t('auth.profileComplete.finishing') : t('auth.profileComplete.goToDashboard') }}</span>
        </button>
      </div>
    </div>
  </AuthLayout>
</template>
