<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import { TfoBadge, TfoButton } from '@/platform';
import AppearanceSettings from './components/AppearanceSettings.vue';
import AboutSection from './components/AboutSection.vue';
import { useAlertsStore, useAppStore } from '@/store';
import { config } from '@/config';

const router = useRouter();
const { t } = useI18n();
const alertsStore = useAlertsStore();
const appStore = useAppStore();

const channelCount = computed(() => alertsStore.notificationChannels.length);
const enabledCount = computed(() => alertsStore.notificationChannels.filter(c => c.enabled).length);

onMounted(() => {
  // Probe backend reachability so the System Health stat card shows real data.
  void appStore.checkBackendStatus();
});

const systemHealthLabel = computed(() =>
  appStore.isConnected
    ? t('settings.overview.stats.systemHealthOk')
    : t('settings.overview.stats.systemHealthDown'),
);

function goToChannels() {
  router.push({ name: 'NotificationChannels' });
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('page.settings.title')"
      :subtitle="t('page.settings.subtitle', { app: config.appTitle })"
      icon="carbon:settings"
    />

    <!-- Overview stat cards (mandatory, first) -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('settings.notifications.channels.title')"
        :value="channelCount"
        icon="carbon:notification"
        accent="primary"
      />
      <TfoStatCard
        :label="t('settings.notifications.messages.enabledCount', { n: enabledCount })"
        :value="enabledCount"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('settings.overview.stats.systemHealth')"
        :value="systemHealthLabel"
        icon="carbon:health-cross"
        :accent="appStore.isConnected ? 'success' : 'error'"
      />
    </div>

    <!-- Stacked colorful-card sections -->
    <div class="settings-container">
      <!-- 1. Appearance -->
      <AppearanceSettings />

      <!-- 2. Notification Channels summary -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #f7971e 0%, #ffd200 100%)"
            >
              <TfoIcon icon="carbon:notification" :width="20" :height="20" />
            </div>
            <div class="header-text">
              <div class="header-title">{{ t('settings.notifications.title') }}</div>
              <div class="header-subtitle">{{ t('settings.notifications.messages.summaryHint') }}</div>
            </div>
            <div class="header-actions">
              <TfoButton variant="ghost" size="sm" @click="goToChannels">
                <TfoIcon icon="carbon:launch" :size="14" />
                {{ t('settings.notifications.actions.manage') }}
              </TfoButton>
            </div>
          </div>
        </template>

        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon icon="carbon:notification" :width="24" :height="24" />
            </div>
            <div class="setting-info">
              <div class="setting-label">{{ t('settings.notifications.channels.title') }}</div>
              <div class="setting-description">{{ t('settings.notifications.channels.subtitle') }}</div>
            </div>
            <div class="setting-control">
              <TfoBadge variant="info">
                {{ t('settings.notifications.messages.channelCount', { n: channelCount }, channelCount) }}
              </TfoBadge>
              <TfoBadge v-if="channelCount > 0" variant="success">
                {{ t('settings.notifications.messages.enabledCount', { n: enabledCount }) }}
              </TfoBadge>
            </div>
          </div>
        </div>
      </n-card>

      <!-- 3. About -->
      <AboutSection />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/_settings-cards.scss"></style>
