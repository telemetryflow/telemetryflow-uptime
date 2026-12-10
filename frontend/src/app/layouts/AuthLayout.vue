<script setup lang="ts">
// AuthLayout — split-screen background for login/register/forgot-password.
// Ported 1:1 from rebuild-demo/login.html + assets/css/auth.css.
// NO embedded <style> — all styles live in src/platform/styles/_auth.scss.
import { computed } from 'vue'
import { useLayoutStore } from '@/platform/stores/layout'
import { whiteLabelConfig } from '@/config'
// Theme-aware default brand marks + the whitelabel default icon (used to detect
// whether a custom logo has been configured via env / runtime injection).
import faviconMarkLight from '@/assets/img/favicon.svg'
import faviconMarkDark from '@/assets/img/favicon-dark.svg'
import defaultBrandIcon from '@/assets/favicon.svg'

const layoutStore = useLayoutStore()
const resolvedTheme = computed(() => layoutStore.resolvedTheme)

// ── Brand identity (fully white-label driven) ───────────────────────────────
const brandName = whiteLabelConfig.brandName
const brandShortName = whiteLabelConfig.brandShortName
const brandTagline = whiteLabelConfig.brandTagline
const copyrightYear = String(whiteLabelConfig.copyright.year)
const legalName = whiteLabelConfig.copyright.legalName || whiteLabelConfig.copyright.companyName
const license = whiteLabelConfig.copyright.license
const appVersion = import.meta.env.VITE_APP_VERSION || '2.6.0'

// Use the configured logo icon when overridden; otherwise the theme-aware default mark.
const isCustomLogo = whiteLabelConfig.logo.icon !== defaultBrandIcon
const logoMark = computed(() =>
  isCustomLogo
    ? whiteLabelConfig.logo.icon
    : resolvedTheme.value === 'dark'
      ? faviconMarkDark
      : faviconMarkLight,
)
</script>

<template>
  <div class="auth">
    <!-- Left: brand panel (52% width) -->
    <aside class="auth__brand">
      <div class="auth__brand-inner">
        <RouterLink to="/" class="auth__logo">
          <!-- White-label brand mark (theme-aware default, overridable via
               TELEMETRYFLOW_LOGO_ICON) + short brand wordmark. -->
          <img :src="logoMark" :alt="brandShortName" class="auth__logo-mark" />
          <span class="auth__logo-wordmark">{{ brandShortName }}</span>
        </RouterLink>

        <h1 class="auth__headline">
          <span class="auth__headline-eyebrow">{{ brandName }}</span>
          {{ brandTagline }}
        </h1>

        <ul class="auth__features">
          <li>
            <TfoIcon icon="carbon:meter" :size="22" />
            <span>HTTP &amp; port uptime checks — latency, history &amp; incidents</span>
          </li>
          <li>
            <TfoIcon icon="carbon:dashboard" :size="22" />
            <span>Branded public status pages &amp; subscriber updates</span>
          </li>
          <li>
            <TfoIcon icon="carbon:notification" :size="22" />
            <span>Alert rules &amp; templates · multi-channel notifications</span>
          </li>
          <li>
            <TfoIcon icon="carbon:user-profile" :size="22" />
            <span>AI-Assistant (BYOLLM) · 5-Tier RBAC · Multi-tenancy · Audit</span>
          </li>
        </ul>

        <div class="auth__brand-foot">
          <div class="auth__brand-meta">
            <span class="auth__brand-product">{{ brandName }}</span>
            <span class="auth__brand-badge">v{{ appVersion }}</span>
          </div>
          <div class="auth__brand-copy">
            © {{ copyrightYear }} <strong>{{ legalName }}</strong>
            <template v-if="license">
              <span class="auth__brand-sep" aria-hidden="true">·</span>
              <span class="auth__brand-license">{{ license }}</span>
            </template>
          </div>
        </div>
      </div>
    </aside>

    <!-- Right: form slot (48% width) -->
    <main class="auth__form-wrap">
      <button
        class="icon-btn auth__theme"
        aria-label="Toggle theme"
        @click="layoutStore.toggleTheme()"
      >
        <TfoIcon :icon="resolvedTheme === 'dark' ? 'carbon:sun' : 'carbon:moon'" :size="18" />
      </button>
      <slot />
    </main>
  </div>
</template>
