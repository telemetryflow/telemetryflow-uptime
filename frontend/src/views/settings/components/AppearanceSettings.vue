<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSwitch, TfoSelect } from "@/platform";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import { useLayoutStore, TFO_PALETTES, type TfoPalette } from "@/platform/stores/layout";

const { t } = useI18n();
const appStore = useAppStore();
const layoutStore = useLayoutStore();
const { state: layoutState, resolvedTheme } = storeToRefs(layoutStore);

// Dark/Light drives the LIVE theme store (same one the topbar toggle uses), so
// the color-theme preview below reacts to it immediately.
const activeTheme = computed(() => resolvedTheme.value);
function onThemeChange(v: "light" | "dark") {
  layoutStore.setTheme(v);
  appStore.setTheme(v); // keep the legacy app-store flag in sync
}

// Editor-inspired COLOR THEME (palette) — chosen INDEPENDENTLY for dark vs light.
// Each option ships its own dark + light surface tokens (platform/styles/themes/*);
// the TFO teal accent stays constant.
// Each palette family renders a "<Family> Dark Pro" variant in dark mode and a
// "<Family> Light Pro" variant in light mode, so each picker labels per mode.
const paletteOptionsDark = computed(() =>
  TFO_PALETTES.map((p) => ({ label: t(`settings.appearance.palettesDark.${p}`), value: p })),
);
const paletteOptionsLight = computed(() =>
  TFO_PALETTES.map((p) => ({ label: t(`settings.appearance.palettesLight.${p}`), value: p })),
);
const paletteDark = computed(() => layoutState.value.paletteDark);
const paletteLight = computed(() => layoutState.value.paletteLight);
function onPaletteDarkChange(v: TfoPalette) {
  layoutStore.setPaletteDark(v);
}
function onPaletteLightChange(v: TfoPalette) {
  layoutStore.setPaletteLight(v);
}
</script>

<template>
  <n-card class="settings-card colorful-card">
    <template #header>
      <div class="card-header-content">
        <div
          class="header-icon-wrapper"
          style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
        >
          <TfoIcon icon="carbon:color-palette" :width="20" :height="20" />
        </div>
        <div class="header-text">
          <div class="header-title">{{ t('settings.appearance.title') }}</div>
          <div class="header-subtitle">{{ t('settings.appearance.subtitle') }}</div>
        </div>
      </div>
    </template>

    <div class="settings-section">
      <!-- Theme -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
        >
          <TfoIcon icon="carbon:color-palette" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.appearance.theme') }}</div>
          <div class="setting-description">{{ t('settings.appearance.themeDesc') }}</div>
        </div>
        <div class="setting-control">
          <n-radio-group :value="activeTheme" @update:value="onThemeChange">
            <n-radio-button value="light">
              <span class="theme-option">
                <TfoIcon icon="carbon:sun" />
                <span>{{ t('settings.appearance.light') }}</span>
              </span>
            </n-radio-button>
            <n-radio-button value="dark">
              <span class="theme-option">
                <TfoIcon icon="carbon:moon" />
                <span>{{ t('settings.appearance.dark') }}</span>
              </span>
            </n-radio-button>
          </n-radio-group>
        </div>
      </div>

      <!-- Color Theme — DARK mode palette -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
        >
          <TfoIcon icon="carbon:moon" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.appearance.colorThemeDark') }}</div>
          <div class="setting-description">{{ t('settings.appearance.colorThemeDarkDesc') }}</div>
        </div>
        <div class="setting-control">
          <TfoSelect
            :value="paletteDark"
            :options="paletteOptionsDark"
            style="min-width: 220px"
            @update:value="onPaletteDarkChange"
          />
        </div>
      </div>

      <!-- Color Theme — LIGHT mode palette -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #f6d365 0%, #fda085 100%)"
        >
          <TfoIcon icon="carbon:sun" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.appearance.colorThemeLight') }}</div>
          <div class="setting-description">{{ t('settings.appearance.colorThemeLightDesc') }}</div>
        </div>
        <div class="setting-control">
          <TfoSelect
            :value="paletteLight"
            :options="paletteOptionsLight"
            style="min-width: 220px"
            @update:value="onPaletteLightChange"
          />
        </div>
      </div>

      <!-- Sidebar -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
        >
          <TfoIcon icon="carbon:side-panel-open" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.appearance.sidebar') }}</div>
          <div class="setting-description">{{ t('settings.appearance.sidebarDesc') }}</div>
        </div>
        <div class="setting-control">
          <TfoSwitch
            :value="!appStore.sidebarCollapsed"
            @update:value="(expanded: boolean) => (appStore.sidebarCollapsed = !expanded)"
          />
          <span class="toggle-label">{{
            appStore.sidebarCollapsed ? t('settings.appearance.collapsed') : t('settings.appearance.expanded')
          }}</span>
        </div>
      </div>
    </div>
  </n-card>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/_settings-cards.scss"></style>
