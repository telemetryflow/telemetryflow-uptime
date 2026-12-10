<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/store'
import AuthLayout from '@/app/layouts/AuthLayout.vue'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const firstName = ref('')
const lastName = ref('')
const username = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const agreeToTerms = ref(false)

const registrationComplete = ref(false)
const registeredEmail = ref('')

const fieldErrors = ref<{
  firstName?: string
  lastName?: string
  username?: string
  email?: string
  password?: string
  confirmPassword?: string
}>({})

// ── Password strength ─────────────────────────────────────────────────────────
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
  if (score <= 2) return { score: 25, label: t('auth.pwdWeak'), color: 'var(--error, #ef4444)' }
  if (score <= 4) return { score: 50, label: t('auth.pwdFair'), color: 'var(--warning, #f59e0b)' }
  if (score <= 5) return { score: 75, label: t('auth.pwdGood'), color: '#10b981' }
  return { score: 100, label: t('auth.pwdStrong'), color: 'var(--success, #22c55e)' }
})

const pwdRequirements = computed(() => {
  const pwd = password.value
  return [
    { ok: pwd.length >= 8, label: t('auth.pwdReq8Chars') },
    { ok: /[a-z]/.test(pwd), label: t('auth.pwdReqLowercase') },
    { ok: /[A-Z]/.test(pwd), label: t('auth.pwdReqUppercase') },
    { ok: /[0-9]/.test(pwd), label: t('auth.pwdReqNumber') },
    { ok: /[^a-zA-Z0-9]/.test(pwd), label: t('auth.pwdReqSpecial') },
  ]
})

const passwordsMatch = computed(
  () => !confirmPassword.value || password.value === confirmPassword.value,
)

// ── Validation ────────────────────────────────────────────────────────────────
function validate(): boolean {
  fieldErrors.value = {}
  if (!firstName.value.trim()) fieldErrors.value.firstName = t('auth.firstNameRequired')
  if (!lastName.value.trim()) fieldErrors.value.lastName = t('auth.lastNameRequired')
  if (!username.value.trim()) fieldErrors.value.username = t('auth.usernameRequired')
  if (!email.value.trim()) {
    fieldErrors.value.email = t('auth.emailRequired')
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
    fieldErrors.value.email = t('auth.emailInvalid')
  }
  if (!password.value) {
    fieldErrors.value.password = t('auth.passwordRequired')
  } else if (pwdRequirements.value.some((r) => !r.ok)) {
    fieldErrors.value.password = t('auth.passwordRequirementsNotMet')
  }
  if (!confirmPassword.value) {
    fieldErrors.value.confirmPassword = t('auth.confirmPasswordRequired')
  } else if (!passwordsMatch.value) {
    fieldErrors.value.confirmPassword = t('auth.passwordsDoNotMatch')
  }
  return Object.keys(fieldErrors.value).length === 0
}

// ── Register ──────────────────────────────────────────────────────────────────
async function handleRegister() {
  if (!agreeToTerms.value) return
  authStore.clearError()
  if (!validate()) return

  const success = await authStore.register({
    username: username.value.trim(),
    email: email.value.trim(),
    password: password.value,
    firstName: firstName.value.trim(),
    lastName: lastName.value.trim(),
    // Invite-only sign-up: the link is /register?invite=<token>
    inviteToken: typeof route.query.invite === 'string' ? route.query.invite : undefined,
  })

  if (success) {
    registeredEmail.value = email.value.trim()
    registrationComplete.value = true
  }
}

function goToVerifyPending() {
  router.push({ name: 'VerifyEmailPending', query: { email: registeredEmail.value } })
}
</script>

<template>
  <AuthLayout>
    <!-- ── Post-registration success ──────────────────────────────────────────── -->
    <div v-if="registrationComplete" class="auth__form">
      <div class="auth__confirm">
        <TfoIcon icon="carbon:checkmark-outline" :size="48" class="auth__confirm-icon" />
        <h2 class="auth__form-title">{{ t('auth.accountCreated') }}</h2>
        <p class="auth__form-subtitle">
          {{ t('auth.verificationSent', { email: registeredEmail }) }}
        </p>

        <div class="status-banner is-info" role="status">
          <TfoIcon icon="carbon:information" :size="16" />
          <div>{{ t('auth.orgCreatedNotice') }}</div>
        </div>

        <button
          class="tfo-btn is-primary is-block"
          type="button"
          @click="goToVerifyPending"
        >
          <TfoIcon icon="carbon:email" :size="14" />
          <span>{{ t('auth.checkVerificationEmail') }}</span>
        </button>

        <p class="auth__switch-link">
          {{ t('auth.alreadyVerified') }} <RouterLink to="/login">{{ t('auth.signIn') }}</RouterLink>
        </p>
      </div>
    </div>

    <!-- ── Registration form ───────────────────────────────────────────────────── -->
    <form v-else class="auth__form" novalidate @submit.prevent="handleRegister">
      <h2 class="auth__form-title">{{ t('auth.createAccount') }}</h2>
      <p class="auth__form-subtitle">{{ t('auth.fillDetails') }}</p>

      <!-- General error -->
      <div v-if="authStore.loginError" class="status-banner is-error" role="alert" aria-live="assertive">
        <TfoIcon icon="carbon:warning" :size="16" />
        <div>{{ authStore.loginError }}</div>
      </div>

      <!-- Name row -->
      <div class="tfo-field-row">
        <div class="tfo-field">
          <label for="reg-firstname">{{ t('auth.firstName') }}</label>
          <TfoInput
            id="reg-firstname"
            v-model="firstName"
            type="text"
            :placeholder="t('auth.firstNamePlaceholder')"
            autocomplete="given-name"
            icon="carbon:user"
            :disabled="authStore.isLoading"
            required
            @input="fieldErrors.firstName = undefined"
          />
          <span v-if="fieldErrors.firstName" class="tfo-field-error">{{ fieldErrors.firstName }}</span>
        </div>
        <div class="tfo-field">
          <label for="reg-lastname">{{ t('auth.lastName') }}</label>
          <TfoInput
            id="reg-lastname"
            v-model="lastName"
            type="text"
            :placeholder="t('auth.lastNamePlaceholder')"
            autocomplete="family-name"
            :disabled="authStore.isLoading"
            required
            @input="fieldErrors.lastName = undefined"
          />
          <span v-if="fieldErrors.lastName" class="tfo-field-error">{{ fieldErrors.lastName }}</span>
        </div>
      </div>

      <!-- Username -->
      <div class="tfo-field">
        <label for="reg-username">{{ t('auth.username') }}</label>
        <TfoInput
          id="reg-username"
          v-model="username"
          type="text"
          :placeholder="t('auth.usernamePlaceholder')"
          autocomplete="username"
          icon="carbon:at"
          :disabled="authStore.isLoading"
          required
          @input="fieldErrors.username = undefined"
        />
        <span v-if="fieldErrors.username" class="tfo-field-error">{{ fieldErrors.username }}</span>
      </div>

      <!-- Email -->
      <div class="tfo-field">
        <label for="reg-email">{{ t('auth.email') }}</label>
        <TfoInput
          id="reg-email"
          v-model="email"
          type="email"
          :placeholder="t('auth.emailPlaceholder')"
          autocomplete="email"
          icon="carbon:email"
          :disabled="authStore.isLoading"
          required
          @input="fieldErrors.email = undefined"
        />
        <span v-if="fieldErrors.email" class="tfo-field-error">{{ fieldErrors.email }}</span>
      </div>

      <!-- Password -->
      <div class="tfo-field">
        <label for="reg-password">{{ t('auth.password') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="reg-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            :placeholder="t('auth.passwordPlaceholder')"
            autocomplete="new-password"
            icon="carbon:locked"
            :disabled="authStore.isLoading"
            required
            @input="fieldErrors.password = undefined"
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
        <!-- Strength bar -->
        <div v-if="password" class="password-strength" aria-live="polite">
          <div class="password-strength__bars">
            <div
              v-for="n in 4"
              :key="n"
              class="password-strength__bar"
              :style="{ background: n * 25 <= passwordStrength.score ? passwordStrength.color : 'var(--border)' }"
            />
          </div>
          <span :style="{ color: passwordStrength.color, fontSize: '0.72rem' }">
            {{ passwordStrength.label }}
          </span>
        </div>
        <!-- Requirements checklist -->
        <ul v-if="password" class="pwd-reqs">
          <li v-for="req in pwdRequirements" :key="req.label" :class="{ 'is-ok': req.ok }">
            <TfoIcon :icon="req.ok ? 'carbon:checkmark' : 'carbon:close'" :size="11" />
            {{ req.label }}
          </li>
        </ul>
        <span v-if="fieldErrors.password" class="tfo-field-error">{{ fieldErrors.password }}</span>
      </div>

      <!-- Confirm password -->
      <div class="tfo-field">
        <label for="reg-confirm">{{ t('auth.confirmPassword') }}</label>
        <div class="tfo-input-password-wrap">
          <TfoInput
            id="reg-confirm"
            v-model="confirmPassword"
            :type="showConfirmPassword ? 'text' : 'password'"
            :placeholder="t('auth.confirmPasswordPlaceholder')"
            autocomplete="new-password"
            icon="carbon:locked"
            :disabled="authStore.isLoading"
            required
            @input="fieldErrors.confirmPassword = undefined"
          />
          <button
            type="button"
            class="tfo-input-password-toggle"
            :aria-label="showConfirmPassword ? t('auth.hidePassword') : t('auth.showPassword')"
            tabindex="-1"
            @click="showConfirmPassword = !showConfirmPassword"
          >
            <TfoIcon :icon="showConfirmPassword ? 'carbon:mask' : 'carbon:reveal'" :size="16" />
          </button>
        </div>
        <span v-if="fieldErrors.confirmPassword" class="tfo-field-error">{{ fieldErrors.confirmPassword }}</span>
      </div>

      <!-- Terms checkbox -->
      <label class="tfo-terms">
        <input v-model="agreeToTerms" type="checkbox" class="tfo-terms__check" />
        <span>
          {{ t('auth.agreeTerms') }}
          <a href="#" class="auth__switch-link a">{{ t('auth.termsOfService') }}</a>
          {{ t('auth.and') }}
          <a href="#" class="auth__switch-link a">{{ t('auth.privacyPolicy') }}</a>
        </span>
      </label>

      <button
        class="tfo-btn is-primary is-block auth__submit"
        type="submit"
        :disabled="authStore.isLoading || !agreeToTerms"
      >
        <TfoIcon
          :icon="authStore.isLoading ? 'carbon:rotate-clockwise' : 'carbon:add-alt'"
          :size="14"
        />
        <span>{{ authStore.isLoading ? t('auth.creatingAccount') : t('auth.createAccountButton') }}</span>
      </button>

      <p class="auth__switch-link">
        {{ t('auth.haveAccount') }} <RouterLink to="/login">{{ t('auth.signIn') }}</RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>
