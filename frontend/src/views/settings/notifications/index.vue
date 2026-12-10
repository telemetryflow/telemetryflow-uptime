<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useNotificationFamilyTabs } from "@/composables/useNotificationFamilyTabs";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import { TfoShortcutTabs, TfoButton } from "@/platform";
import type { ShortcutTab } from "@/platform";
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import { TfoSelect } from "@/platform";
import { useMessage } from 'naive-ui';
import { useStatPanelsFromRegistry } from '@/composables/useStatPanelsFromRegistry';
import { useAlertsStore } from '@/store';

const message = useMessage();
const { t } = useI18n();
const alertsStore = useAlertsStore();

// Notification preferences
const emailNotifications = ref(true);
const pushNotifications = ref(true);
const smsNotifications = ref(false);

// Notification types
const alertNotifications = ref(true);
const systemNotifications = ref(true);
const securityNotifications = ref(true);
const uptimeNotifications = ref(true);
const reportNotifications = ref(false);

// Frequency settings
const notificationFrequency = ref<'realtime' | 'digest' | 'weekly'>('realtime');
const digestTime = ref('09:00');

const frequencyOptions = computed(() => [
  { label: t('settings.notifications.frequency.realtime'), value: 'realtime' },
  { label: t('settings.notifications.frequency.digest'), value: 'digest' },
  { label: t('settings.notifications.frequency.weekly'), value: 'weekly' },
]);

// Channel configurations with colors
const channels = computed(() => [
  {
    key: 'email',
    label: t('settings.notifications.channels.email.label'),
    description: t('settings.notifications.channels.email.description'),
    icon: 'carbon:email',
    gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#667eea',
    model: emailNotifications,
  },
  {
    key: 'push',
    label: t('settings.notifications.channels.push.label'),
    description: t('settings.notifications.channels.push.description'),
    icon: 'carbon:notification',
    gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    color: '#f093fb',
    model: pushNotifications,
  },
  {
    key: 'sms',
    label: t('settings.notifications.channels.sms.label'),
    description: t('settings.notifications.channels.sms.description'),
    icon: 'carbon:phone',
    gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    color: '#4facfe',
    model: smsNotifications,
  },
]);

// Notification type configurations with colors
const notificationTypes = computed(() => [
  {
    key: 'alerts',
    label: t('settings.notifications.types.alerts.label'),
    description: t('settings.notifications.types.alerts.description'),
    icon: 'carbon:warning-alt',
    gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    color: '#fa709a',
    model: alertNotifications,
  },
  {
    key: 'system',
    label: t('settings.notifications.types.system.label'),
    description: t('settings.notifications.types.system.description'),
    icon: 'carbon:settings',
    gradient: 'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
    color: '#30cfd0',
    model: systemNotifications,
  },
  {
    key: 'security',
    label: t('settings.notifications.types.security.label'),
    description: t('settings.notifications.types.security.description'),
    icon: 'carbon:security',
    gradient: 'linear-gradient(135deg, #ff6a00 0%, #ee0979 100%)',
    color: '#ff6a00',
    model: securityNotifications,
  },
  {
    key: 'uptime',
    label: t('settings.notifications.types.uptime.label'),
    description: t('settings.notifications.types.uptime.description'),
    icon: 'carbon:chart-average',
    gradient: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
    color: '#5dd39e',
    model: uptimeNotifications,
  },
  {
    key: 'reports',
    label: t('settings.notifications.types.reports.label'),
    description: t('settings.notifications.types.reports.description'),
    icon: 'carbon:document',
    gradient: 'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
    color: '#fbc2eb',
    model: reportNotifications,
  },
]);

// Stat panels from registry (NOT20001-NOT20004) — sourced from DB via store
const totalChannelsCount = computed(() => alertsStore.notificationChannels.length);
const enabledChannelsCount = computed(() => (alertsStore.notificationChannels as any[]).filter((c) => c.enabled).length);
const disabledChannelsCount = computed(() => (alertsStore.notificationChannels as any[]).filter((c) => !c.enabled).length);
const defaultChannelsCount = computed(() => alertsStore.defaultChannelIds.length);

const statCards = useStatPanelsFromRegistry(
  ['NOT20001', 'NOT20002', 'NOT20003', 'NOT20004'],
  {
    NOT20001: totalChannelsCount,
    NOT20002: enabledChannelsCount,
    NOT20003: defaultChannelsCount,
    NOT20004: disabledChannelsCount,
  },
  undefined,
  { sizeOverride: "default" },
);

onMounted(() => {
  alertsStore.fetchChannels(); // fetches channels + defaults in parallel
});

function saveSettings() {
  message.success(t('settings.notifications.messages.saved'));
}

// Shared shortcut rail — jump between all Alerts-family surfaces
const notificationShortcutTabs = useNotificationFamilyTabs();
</script>

<template>
  <div class="page notifications-settings">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.notifications.title')"
      icon="notification"
      :subtitle="t('settings.notifications.subtitle')"
    />

    <!-- Stats Cards -->
<TfoShortcutTabs :tabs="notificationShortcutTabs" />

    <div class="grid grid--stats">
      <TfoStatCard
        v-for="stat in statCards"
        :key="stat.title"
        :label="stat.title"
        :value="String(stat.value)"
        :icon="stat.icon"
        :accent="(stat.color as 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default')"
        :value-color="stat.valueColor"
      />
    </div>

    <!-- Settings Sections -->
    <div class="settings-container">
      <!-- Notification Channels -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              <TfoIcon
                icon="carbon:send-alt"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('settings.notifications.channels.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('settings.notifications.channels.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div
            v-for="channel in channels"
            :key="channel.key"
            class="setting-item colorful-item"
          >
            <div
              class="setting-icon-box"
              :style="{ background: channel.gradient }"
            >
              <TfoIcon
                :icon="channel.icon"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ channel.label }}
              </div>
              <div class="setting-description">
                {{ channel.description }}
              </div>
            </div>
            <n-switch
              v-model:value="channel.model.value"
              size="large"
            />
          </div>
        </div>
      </n-card>

      <!-- Notification Types -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="carbon:categories"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('settings.notifications.types.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('settings.notifications.types.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div
            v-for="type in notificationTypes"
            :key="type.key"
            class="setting-item colorful-item"
          >
            <div
              class="setting-icon-box"
              :style="{ background: type.gradient }"
            >
              <TfoIcon
                :icon="type.icon"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ type.label }}
              </div>
              <div class="setting-description">
                {{ type.description }}
              </div>
            </div>
            <n-switch
              v-model:value="type.model.value"
              size="large"
            />
          </div>
        </div>
      </n-card>

      <!-- Frequency Settings -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="carbon:time"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('settings.notifications.frequency.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('settings.notifications.frequency.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)"
            >
              <TfoIcon
                icon="carbon:timer"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('settings.notifications.frequency.deliveryLabel') }}
              </div>
              <div class="setting-description">
                {{ t('settings.notifications.frequency.deliveryDescription') }}
              </div>
            </div>
            <TfoSelect
              v-model:value="notificationFrequency"
              :options="frequencyOptions"
              style="width: 200px"
            />
          </div>

          <div
            v-if="notificationFrequency === 'digest'"
            class="setting-item colorful-item"
          >
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)"
            >
              <TfoIcon
                icon="carbon:alarm"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('settings.notifications.frequency.digestTimeLabel') }}
              </div>
              <div class="setting-description">
                {{ t('settings.notifications.frequency.digestTimeDescription') }}
              </div>
            </div>
            <n-time-picker
              v-model:formatted-value="digestTime"
              format="HH:mm"
              style="width: 200px"
            />
          </div>
        </div>
      </n-card>

      <!-- Save Button -->
      <div class="actions-footer">
        <TfoButton
          variant="primary"
          @click="saveSettings"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ t('settings.notifications.actions.save') }}
        </TfoButton>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notifications/index.scss"></style>