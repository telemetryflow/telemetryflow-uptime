<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/platform/stores/auth'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const router = useRouter()
const authStore = useAuthStore()
const { t } = useI18n()

const step = ref<'setup' | 'verify' | 'backup'>('setup')
const qrCode = ref('')
const secret = ref('')
const backupCodes = ref<string[]>([])
const verifyCode = ref('')
const verifyError = ref<string | null>(null)
const backupCopied = ref(false)

const STEPS = computed(() => [
  t('auth.mfaSetup.stepScanQr'),
  t('auth.mfaSetup.stepVerify'),
  t('auth.mfaSetup.stepBackupCodes'),
] as const)
const stepIndex = computed(() => ['setup', 'verify', 'backup'].indexOf(step.value))

onMounted(async () => {
  const data = await authStore.setupMFA()
  if (data) {
    qrCode.value = data.qrCode
    secret.value = data.secret
    backupCodes.value = data.backupCodes ?? []
  } else {
    router.push('/platform/account/security')
  }
})

async function handleEnable() {
  verifyError.value = null
  if (!verifyCode.value || verifyCode.value.length !== 6) {
    verifyError.value = t('auth.mfaSetup.enter6DigitError')
    return
  }
  const ok = await authStore.enableMFA(verifyCode.value)
  if (ok) {
    step.value = 'backup'
  } else {
    verifyError.value = authStore.loginError || t('auth.mfaSetup.invalidCode')
    verifyCode.value = ''
  }
}

function copySecret() { navigator.clipboard.writeText(secret.value) }

function copyBackupCodes() {
  navigator.clipboard.writeText(backupCodes.value.join('\n'))
  backupCopied.value = true
  setTimeout(() => (backupCopied.value = false), 2000)
}

function handleDone() { router.push('/platform/account/security') }
</script>

<template>
  <AuthLayout>
    <div class="auth__form">
      <h2 class="auth__form-title">{{ t('auth.mfaSetup.title') }}</h2>

      <!-- Step indicator -->
      <div class="auth__step-indicator" :aria-label="t('auth.mfaSetup.setupProgress')">
        <template v-for="(s, i) in STEPS" :key="s">
          <div class="auth__step-item">
            <div
              class="auth__step-dot"
              :class="{ 'is-active': i === stepIndex, 'is-done': i < stepIndex }"
            >
              <TfoIcon v-if="i < stepIndex" icon="carbon:checkmark" :size="12" />
              <span v-else>{{ i + 1 }}</span>
            </div>
            <span class="auth__step-label">{{ s }}</span>
          </div>
          <div v-if="i < STEPS.length - 1" class="auth__step-connector" />
        </template>
      </div>

      <!-- Step 1: Scan QR -->
      <div v-if="step === 'setup'" class="auth__step-content">
        <TfoIcon icon="carbon:qr-code" :size="36" class="auth__verify-icon" />
        <h3 class="auth__form-title" style="font-size:1.1rem">{{ t('auth.mfaSetup.scanWithApp') }}</h3>
        <p class="auth__form-subtitle">
          {{ t('auth.mfaSetup.scanInstructions') }}
        </p>

        <div class="auth__qr-container" :aria-label="t('auth.mfaSetup.qrAriaLabel')">
          <img v-if="qrCode" :src="qrCode" :alt="t('auth.mfaSetup.qrImageAlt')" class="auth__qr-image" />
          <div v-else class="auth__qr-loading">
            <TfoIcon icon="carbon:rotate-clockwise" :size="32" class="spin" style="color:var(--text-tertiary)" />
          </div>
        </div>

        <div class="auth__manual-entry">
          <p class="auth__manual-label">{{ t('auth.mfaSetup.cantScan') }}</p>
          <div class="auth__secret-display">
            <code class="auth__secret-code">{{ secret }}</code>
            <button class="auth__copy-btn" type="button" :aria-label="t('auth.mfaSetup.copySecretKey')" @click="copySecret">
              <TfoIcon icon="carbon:copy" :size="14" />
            </button>
          </div>
        </div>

        <button
          class="tfo-btn is-primary is-block auth__submit"
          type="button"
          :disabled="!qrCode"
          @click="step = 'verify'"
        >
          <TfoIcon icon="carbon:checkmark" :size="14" />
          <span>{{ t('auth.mfaSetup.scannedQr') }}</span>
        </button>

        <RouterLink to="/platform/account/security" class="auth__back-link">
          <TfoIcon icon="carbon:arrow-left" :size="13" />
          {{ t('common.cancel') }}
        </RouterLink>
      </div>

      <!-- Step 2: Verify code -->
      <div v-else-if="step === 'verify'" class="auth__step-content">
        <TfoIcon icon="carbon:shield-check" :size="36" class="auth__verify-icon" />
        <h3 class="auth__form-title" style="font-size:1.1rem">{{ t('auth.mfaSetup.verifyCodeTitle') }}</h3>
        <p class="auth__form-subtitle">
          {{ t('auth.mfaSetup.verifyCodeSubtitle') }}
        </p>

        <div v-if="verifyError" class="status-banner is-error" role="alert" aria-live="assertive">
          <TfoIcon icon="carbon:warning" :size="16" />
          <div>{{ verifyError }}</div>
        </div>

        <div class="tfo-field">
          <label for="mfa-setup-code">{{ t('auth.mfaSetup.verificationCode') }}</label>
          <TfoInput
            id="mfa-setup-code"
            v-model="verifyCode"
            placeholder="000000"
            inputmode="numeric"
            autocomplete="one-time-code"
            icon="carbon:password"
            maxlength="6"
            :disabled="authStore.isLoading"
            @submit="handleEnable"
          />
        </div>

        <button
          class="tfo-btn is-primary is-block auth__submit"
          type="button"
          :disabled="verifyCode.length !== 6 || authStore.isLoading"
          @click="handleEnable"
        >
          <TfoIcon
            :icon="authStore.isLoading ? 'carbon:rotate-clockwise' : 'carbon:shield-check'"
            :size="14"
            :class="{ spin: authStore.isLoading }"
          />
          <span>{{ authStore.isLoading ? t('auth.mfaSetup.verifying') : t('auth.mfaSetup.enableButton') }}</span>
        </button>

        <button class="auth__back-link" type="button" @click="step = 'setup'">
          <TfoIcon icon="carbon:arrow-left" :size="13" />
          {{ t('auth.mfaSetup.back') }}
        </button>
      </div>

      <!-- Step 3: Backup codes -->
      <div v-else-if="step === 'backup'" class="auth__step-content">
        <TfoIcon icon="carbon:checkmark-filled" :size="36" class="auth__verify-icon" style="color:var(--success,#22c55e)" />
        <h3 class="auth__form-title" style="font-size:1.1rem">{{ t('auth.mfaSetup.saveBackupTitle') }}</h3>
        <p class="auth__form-subtitle">
          {{ t('auth.mfaSetup.saveBackupSubtitle') }}
        </p>

        <div class="auth__backup-warning">
          <TfoIcon icon="carbon:warning-alt" :size="15" style="flex-shrink:0;margin-top:1px" />
          {{ t('auth.mfaSetup.backupWarning') }}
        </div>

        <div class="auth__backup-codes" :aria-label="t('auth.mfaSetup.backupCodesAria')">
          <code v-for="code in backupCodes" :key="code" class="auth__backup-code">{{ code }}</code>
        </div>

        <button
          class="tfo-btn is-secondary is-block"
          type="button"
          :aria-label="t('auth.mfaSetup.copyAllAria')"
          @click="copyBackupCodes"
        >
          <TfoIcon :icon="backupCopied ? 'carbon:checkmark' : 'carbon:copy'" :size="14" />
          <span>{{ backupCopied ? t('common.copied') : t('auth.mfaSetup.copyAllCodes') }}</span>
        </button>

        <button
          class="tfo-btn is-primary is-block auth__submit"
          type="button"
          @click="handleDone"
        >
          <TfoIcon icon="carbon:arrow-right" :size="14" />
          <span>{{ t('auth.mfaSetup.doneGoToSecurity') }}</span>
        </button>
      </div>
    </div>
  </AuthLayout>
</template>
