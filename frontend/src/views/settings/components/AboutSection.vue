<script setup lang="ts">
import { computed } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useI18n } from "vue-i18n";
import { useLayoutStore } from "@/platform/stores/layout";
import { config, whiteLabelConfig } from "@/config";
// Theme-aware brand mark: dark variant (light glyph) on dark theme,
// standard variant on light theme — keeps the logo legible in both themes.
import faviconLight from "@/assets/favicon.svg";
import faviconDark from "@/assets/favicon-dark.svg";

const { t } = useI18n();
const layoutStore = useLayoutStore();

const appVersion = import.meta.env.VITE_APP_VERSION || "2.5.0";
// Respect a white-label logo override; otherwise use the theme-aware default mark.
const isCustomLogo = whiteLabelConfig.logo.icon !== faviconLight;
const logoSrc = computed(() =>
  isCustomLogo
    ? whiteLabelConfig.logo.icon
    : layoutStore.resolvedTheme === "dark"
      ? faviconDark
      : faviconLight,
);
</script>

<template>
  <n-card class="settings-card colorful-card">
    <template #header>
      <div class="card-header-content">
        <div
          class="header-icon-wrapper"
          style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
        >
          <TfoIcon icon="carbon:information" :width="20" :height="20" />
        </div>
        <div class="header-text">
          <div class="header-title">{{ t('settings.about.title') }}</div>
          <div class="header-subtitle">{{ t('settings.about.subtitle') }}</div>
        </div>
      </div>
    </template>

    <div class="about-brand">
      <div class="about-brand__logo">
        <img :src="logoSrc" :alt="config.appTitle" />
      </div>
      <div class="about-brand__text">
        <h3>{{ config.appTitle }}</h3>
        <p>{{ t('settings.about.version') }}: <strong>{{ appVersion }}</strong></p>
        <p>{{ whiteLabelConfig.brandTagline }}</p>
      </div>
    </div>
  </n-card>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/_settings-cards.scss"></style>
