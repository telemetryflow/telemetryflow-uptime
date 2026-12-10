<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { authApi } from '@/api/auth'
import { getApiErrorMessage } from '@/utils/api-error'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const isLoading = ref(true)
const isSuccess = ref(false)
const error = ref<string | null>(null)

onMounted(async () => {
  const token = route.query.token as string
  if (!token) {
    error.value = t('auth.verifyEmail.noToken')
    isLoading.value = false
    return
  }
  try {
    await authApi.verifyEmail({ token })
    isSuccess.value = true
  } catch (err: unknown) {
    const e = err as { response?: { data?: { message?: string }; status?: number } }
    if (e.response?.status === 410) {
      error.value = t('auth.verifyEmail.expiredLink')
    } else if (e.response?.status === 400) {
      error.value = t('auth.verifyEmail.invalidLink')
    } else {
      error.value = getApiErrorMessage(err, t('auth.verifyEmail.verificationFailed'))
    }
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <AuthLayout>
    <div class="auth__form">
      <!-- Loading -->
      <div v-if="isLoading" class="auth__email-sent">
        <div class="auth__status-icon is-loading" role="status" :aria-label="t('auth.verifyEmail.verifyingAria')">
          <TfoIcon icon="carbon:rotate-clockwise" :size="32" class="spin" />
        </div>
        <h2 class="auth__form-title">{{ t('auth.verifyEmail.verifyingTitle') }}</h2>
        <p class="auth__form-subtitle">{{ t('auth.verifyEmail.verifyingSubtitle') }}</p>
      </div>

      <!-- Success -->
      <div v-else-if="isSuccess" class="auth__email-sent">
        <div class="auth__status-icon is-success">
          <TfoIcon icon="carbon:checkmark-filled" :size="40" />
        </div>
        <h2 class="auth__form-title">{{ t('auth.verifyEmail.verifiedTitle') }}</h2>
        <p class="auth__form-subtitle">
          {{ t('auth.verifyEmail.verifiedSubtitle') }}
        </p>
        <button class="tfo-btn is-primary is-block auth__submit" type="button" @click="router.push('/profile/complete')">
          <TfoIcon icon="carbon:user-profile" :size="14" />
          <span>{{ t('auth.verifyEmail.completeProfileSetup') }}</span>
        </button>
        <button class="tfo-btn is-secondary is-block" style="margin-top:8px" type="button" @click="router.push('/login')">
          <TfoIcon icon="carbon:login" :size="14" />
          <span>{{ t('auth.verifyEmail.loginNow') }}</span>
        </button>
      </div>

      <!-- Error -->
      <div v-else class="auth__email-sent">
        <div class="auth__status-icon is-error">
          <TfoIcon icon="carbon:close-filled" :size="40" />
        </div>
        <h2 class="auth__form-title">{{ t('auth.verifyEmail.failedTitle') }}</h2>
        <p class="auth__form-subtitle">{{ error }}</p>
        <button class="tfo-btn is-primary is-block auth__submit" type="button" @click="router.push('/register')">
          <TfoIcon icon="carbon:renew" :size="14" />
          <span>{{ t('auth.verifyEmail.requestNewVerification') }}</span>
        </button>
        <button class="tfo-btn is-secondary is-block" style="margin-top:8px" type="button" @click="router.push('/login')">
          <TfoIcon icon="carbon:arrow-left" :size="14" />
          <span>{{ t('auth.backToLogin') }}</span>
        </button>
      </div>
    </div>
  </AuthLayout>
</template>
