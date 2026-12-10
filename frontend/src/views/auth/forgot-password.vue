<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/store'
import { useI18n } from 'vue-i18n'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()

const email = ref('')
const emailSent = ref(false)

const isFormValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))

async function handleSubmit() {
  if (!isFormValid.value) return
  const ok = await authStore.forgotPassword(email.value.trim())
  if (ok) emailSent.value = true
}

async function handleResend() {
  emailSent.value = false
  await handleSubmit()
}
</script>

<template>
  <AuthLayout>
    <!-- ── Success state ─────────────────────────────────────── -->
    <div v-if="emailSent" class="auth__form">
      <div class="auth__email-sent">
        <TfoIcon icon="carbon:email" :size="48" class="auth__email-sent-ico" />
        <h2 class="auth__form-title">{{ t('auth.checkEmail') }}</h2>
        <p class="auth__form-subtitle">
          {{ t('auth.resetLinkSentTo') }} <strong>{{ email }}</strong>.
        </p>
        <p class="auth__form-subtitle auth__form-subtitle--muted">
          {{ t('auth.didntReceive') }}
          <button class="auth__inline-btn" type="button" @click="handleResend">
            {{ t('auth.resend') }}
          </button>.
        </p>
        <button
          class="tfo-btn is-primary is-block auth__submit"
          type="button"
          @click="router.push('/login')"
        >
          <TfoIcon icon="carbon:arrow-left" :size="14" />
          <span>{{ t('auth.backToLogin') }}</span>
        </button>
      </div>
    </div>

    <!-- ── Form state ────────────────────────────────────────── -->
    <form v-else class="auth__form" novalidate @submit.prevent="handleSubmit">
      <h2 class="auth__form-title">{{ t('auth.recoverPassword') }}</h2>
      <p class="auth__form-subtitle">{{ t('auth.recoverPasswordSubtitle') }}</p>

      <div v-if="authStore.loginError" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ authStore.loginError }}</div>
      </div>

      <div class="tfo-field">
        <label for="forgot-email">{{ t('auth.email') }}</label>
        <TfoInput
          id="forgot-email"
          v-model="email"
          type="email"
          :placeholder="t('auth.emailPlaceholder')"
          autocomplete="email"
          icon="carbon:email"
          :disabled="authStore.isLoading"
          required
          @submit="handleSubmit"
        />
      </div>

      <button
        class="tfo-btn is-primary is-block auth__submit"
        type="submit"
        :disabled="authStore.isLoading || !isFormValid"
      >
        <TfoIcon
          :icon="authStore.isLoading ? 'carbon:rotate-clockwise' : 'carbon:send-alt'"
          :size="14"
        />
        <span>{{ authStore.isLoading ? t('auth.sending') : t('auth.sendResetLink') }}</span>
      </button>

      <RouterLink to="/login" class="auth__back-link">
        <TfoIcon icon="carbon:arrow-left" :size="13" />
        {{ t('auth.backToLogin') }}
      </RouterLink>
    </form>
  </AuthLayout>
</template>
