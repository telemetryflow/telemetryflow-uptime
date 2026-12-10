<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/utils/api-error'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const email = ref('')
const isResending = ref(false)
const resendCooldown = ref(0)
const resendError = ref<string | null>(null)
let cooldownInterval: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  email.value = (route.query.email as string) || ''
  if (!email.value) router.push('/register')
})

onUnmounted(() => { if (cooldownInterval) clearInterval(cooldownInterval) })

async function handleResend() {
  if (resendCooldown.value > 0 || !email.value) return
  isResending.value = true
  resendError.value = null
  try {
    await authApi.resendVerification(email.value)
    startCooldown()
  } catch (err: unknown) {
    resendError.value = getApiErrorMessage(err, t('auth.verifyEmailPending.resendError'))
  } finally {
    isResending.value = false
  }
}

function startCooldown() {
  resendCooldown.value = 60
  cooldownInterval = setInterval(() => {
    resendCooldown.value--
    if (resendCooldown.value <= 0 && cooldownInterval) clearInterval(cooldownInterval)
  }, 1000)
}
</script>

<template>
  <AuthLayout>
    <div class="auth__form">
      <div class="auth__email-sent">
        <TfoIcon icon="carbon:email" :size="48" class="auth__email-sent-ico" />
        <h2 class="auth__form-title">{{ t('auth.verifyEmailPending.checkInbox') }}</h2>
        <p class="auth__form-subtitle">{{ t('auth.verifyEmailPending.sentTo') }}</p>
        <p class="auth__email-display">{{ email }}</p>
        <p class="auth__form-subtitle">{{ t('auth.verifyEmailPending.clickLink') }}</p>
      </div>

      <div class="auth__help-box">
        <div class="auth__help-box-header">
          <TfoIcon icon="carbon:help" :size="15" />
          <strong>{{ t('auth.verifyEmailPending.didntReceive') }}</strong>
        </div>
        <ul class="auth__help-list">
          <li>{{ t('auth.verifyEmailPending.tipSpam') }}</li>
          <li>{{ t('auth.verifyEmailPending.tipCorrectEmail') }}</li>
          <li>{{ t('auth.verifyEmailPending.tipWait') }}</li>
        </ul>
      </div>

      <div v-if="resendError" class="status-banner is-error" role="alert">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ resendError }}</div>
      </div>

      <button
        class="tfo-btn is-primary is-block auth__submit"
        type="button"
        :disabled="isResending || resendCooldown > 0"
        @click="handleResend"
      >
        <TfoIcon
          :icon="isResending ? 'carbon:rotate-clockwise' : 'carbon:send-alt'"
          :size="14"
          :class="{ spin: isResending }"
        />
        <span>{{ resendCooldown > 0 ? t('auth.verifyEmailPending.resendIn', { n: resendCooldown }) : t('auth.verifyEmailPending.resendButton') }}</span>
      </button>

      <RouterLink to="/login" class="auth__back-link">
        <TfoIcon icon="carbon:arrow-left" :size="13" />
        {{ t('auth.backToLogin') }}
      </RouterLink>
    </div>
  </AuthLayout>
</template>
