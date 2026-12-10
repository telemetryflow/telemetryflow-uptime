<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMessage } from 'naive-ui';
import { storeToRefs } from 'pinia';
import { useLayoutStore } from '@/platform/stores/layout';
import { LOCALE_META, SORTED_LOCALES, applyLocale, type AppLocale } from '@/platform/i18n';
import { TfoSelect, TfoSwitch, TfoTextInput, TfoSegmentedControl, TfoButton } from "@/platform";
import type { TfoSegmentOption } from '@/platform';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

const { t, locale } = useI18n();
const message = useMessage();
const layoutStore = useLayoutStore();
const { resolvedTheme } = storeToRefs(layoutStore);

// State
// Language mirrors the header switcher (same canonical list from LOCALE_META,
// initialised to the currently-active locale).
const language = ref<AppLocale>(locale.value as AppLocale);
const dateFormat = ref('MM/DD/YYYY');
const timeFormat = ref('12h');
const timezone = ref('UTC');
const itemsPerPage = ref(20);
const enableAnimations = ref(true);
const compactMode = ref(false);
const enableNotifications = ref(true);
const enableSounds = ref(false);

const themeModel = computed<string>({
  get: () => resolvedTheme.value,
  set: (v: string) => layoutStore.setTheme(v as 'light' | 'dark'),
});

const themeOptions = computed<TfoSegmentOption[]>(() => [
  { value: 'light', label: t('account.preferences.appearance.theme.light'), icon: 'sun' },
  { value: 'dark', label: t('account.preferences.appearance.theme.dark'), icon: 'moon' },
]);

// Same language list as the header menu (tfo-menu--narrow) — single source of
// truth: LOCALE_META (English / Arabic / Bahasa Indonesia).
const languageOptions = SORTED_LOCALES.map((id) => ({
  label: LOCALE_META[id].label,
  value: id,
}));

const dateFormatOptions = [
  { label: 'MM/DD/YYYY', value: 'MM/DD/YYYY' },
  { label: 'DD/MM/YYYY', value: 'DD/MM/YYYY' },
  { label: 'YYYY-MM-DD', value: 'YYYY-MM-DD' },
];

const timeFormatOptions = computed(() => [
  { label: t('account.preferences.localization.timeFormat.option12h'), value: '12h' },
  { label: t('account.preferences.localization.timeFormat.option24h'), value: '24h' },
]);

const itemsPerPageOptions = computed(() =>
  [10, 20, 50, 100].map((n) => ({ label: `${n} ${t('common.items')}`, value: n }))
);

function handleSavePreferences() {
  // Apply the selected language the same way the header switcher does.
  applyLocale(language.value);
  message.success(t('account.preferences.messages.saved'));
}

function handleResetPreferences() {
  language.value = 'en';
  dateFormat.value = 'MM/DD/YYYY';
  timeFormat.value = '12h';
  timezone.value = 'UTC';
  itemsPerPage.value = 20;
  enableAnimations.value = true;
  compactMode.value = false;
  enableNotifications.value = true;
  enableSounds.value = false;
  message.info(t('account.preferences.messages.reset'));
}
</script>

<template>
  <div class="page account-preferences-page">
    <TfoPageHeader
      :title="t('account.preferences.title')"
      :subtitle="t('account.preferences.subtitle')"
      icon="settings-adjust"
    />

    <div class="settings-container">
      <!-- Appearance -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="carbon:view"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.preferences.appearance.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.preferences.appearance.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)"
            >
              <TfoIcon
                icon="carbon:asleep"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.appearance.theme.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.appearance.theme.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSegmentedControl
                v-model="themeModel"
                :options="themeOptions"
                size="small"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="carbon:magnify"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.appearance.displayMode.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.appearance.displayMode.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="compactMode"
                size="large"
              >
                <template #checked>
                  {{ t('account.preferences.appearance.displayMode.compact') }}
                </template>
                <template #unchecked>
                  {{ t('account.preferences.appearance.displayMode.comfortable') }}
                </template>
              </TfoSwitch>
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
            >
              <TfoIcon
                icon="carbon:play-filled-alt"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.appearance.animations.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.appearance.animations.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="enableAnimations"
                size="large"
              />
            </div>
          </div>
        </div>
      </n-card>

      <!-- Localization -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="earth"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.preferences.localization.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.preferences.localization.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #2af598 0%, #009efd 100%)"
            >
              <TfoIcon
                icon="carbon:language"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.localization.language.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.localization.language.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSelect
                v-model:value="language"
                :options="languageOptions"
                size="large"
                class="select-control"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="carbon:location"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.localization.timezone.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.localization.timezone.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoTextInput
                v-model:value="timezone"
                placeholder="UTC"
                size="large"
                disabled
                class="select-control"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              <TfoIcon
                icon="calendar"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.localization.dateFormat.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.localization.dateFormat.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSelect
                v-model:value="dateFormat"
                :options="dateFormatOptions"
                size="large"
                class="select-control"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="time"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.localization.timeFormat.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.localization.timeFormat.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSelect
                v-model:value="timeFormat"
                :options="timeFormatOptions"
                size="large"
                class="select-control"
              />
            </div>
          </div>
        </div>
      </n-card>

      <!-- Data Display -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)"
            >
              <TfoIcon
                icon="carbon:data-view"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.preferences.dataDisplay.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.preferences.dataDisplay.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
            >
              <TfoIcon
                icon="carbon:list-numbered"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.dataDisplay.itemsPerPage.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.dataDisplay.itemsPerPage.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSelect
                v-model:value="itemsPerPage"
                :options="itemsPerPageOptions"
                size="large"
                style="width: 220px;"
              />
            </div>
          </div>
        </div>
      </n-card>

      <!-- Notifications -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="carbon:notification"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.preferences.notifications.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.preferences.notifications.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #f6d365 0%, #fda085 100%)"
            >
              <TfoIcon
                icon="carbon:notification-new"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.notifications.desktop.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.notifications.desktop.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="enableNotifications"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="carbon:volume-up"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.preferences.notifications.sound.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.preferences.notifications.sound.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="enableSounds"
                size="large"
              />
            </div>
          </div>
        </div>
      </n-card>

      <!-- Save Buttons -->
      <div class="actions-footer">
        <TfoButton
          variant="secondary"
          @click="handleResetPreferences"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:reset" />
          </template>
          {{ t('account.preferences.actions.reset') }}
        </TfoButton>
        <TfoButton
          variant="primary"
          @click="handleSavePreferences"
        >
          <template #icon-left>
            <TfoIcon icon="save" />
          </template>
          {{ t('account.preferences.actions.save') }}
        </TfoButton>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/account/preferences.scss"></style>
