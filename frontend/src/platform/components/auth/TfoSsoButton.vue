<script setup lang="ts">
// TfoSsoButton — official-brand SSO button (Google/Microsoft/Github).
// Uses inline SVG paths lifted verbatim from rebuild-demo/login.html so the
// visual identity matches the reference 1:1 (no Iconify approximations).
// NO embedded <style> — styles live in _auth.scss (.auth-sso-btn).
import { computed } from 'vue'

type Provider = 'google' | 'microsoft' | 'github' | 'auth0'

interface Props {
  provider: Provider
  label?: string
}
const props = withDefaults(defineProps<Props>(), {})

const LABELS: Record<Provider, string> = {
  google: 'Google',
  microsoft: 'Microsoft',
  github: 'GitHub',
  auth0: 'Auth0',
}

const label = computed(() => props.label ?? LABELS[props.provider])
</script>

<template>
  <button type="button" class="tfo-btn is-secondary is-block auth-sso-btn">
    <!-- Google 4-color G logo (verbatim from demo) -->
    <svg v-if="provider === 'google'" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>

    <!-- Microsoft 4-square logo (verbatim from demo) -->
    <svg
      v-else-if="provider === 'microsoft'"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path fill="#F25022" d="M1 1h10v10H1z" />
      <path fill="#7FBA00" d="M13 1h10v10H13z" />
      <path fill="#00A4EF" d="M1 13h10v10H1z" />
      <path fill="#FFB900" d="M13 13h10v10H13z" />
    </svg>

    <!-- Auth0 shield mark -->
    <svg v-else-if="provider === 'auth0'" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EB5424" d="M12 2L4 6.5v5c0 4.4 3.4 8.5 8 9.5 4.6-1 8-5.1 8-9.5v-5L12 2z" />
      <path fill="#fff" d="M12 6l2 4h4l-3 2.5 1 4L12 14l-4 2.5 1-4L6 10h4l2-4z" opacity="0.9" />
    </svg>

    <!-- GitHub mark (theme-aware via .github-icon path fill in _auth.scss) -->
    <svg v-else width="18" height="18" viewBox="0 0 24 24" class="github-icon" aria-hidden="true">
      <path
        d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z"
      />
    </svg>

    <span class="auth-sso-btn__label">{{ label }}</span>
  </button>
</template>
