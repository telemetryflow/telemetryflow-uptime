<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMessage } from 'naive-ui';
import { TfoSelect, TfoSwitch, TfoTextInput, TfoButton } from "@/platform";
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

const { t } = useI18n();
const message = useMessage();

// Channel master toggles
const emailAlerts = ref(true);
const inAppAlerts = ref(true);
const pushEnabled = ref(false);

// Email sub-settings
const emailReports = ref(true);
const emailUpdates = ref(false);
const emailMarketing = ref(false);
const digestFrequency = ref('daily');

// Alert-type preferences (across channels)
const inAppMentions = ref(true);
const inAppUpdates = ref(true);
const pushAlerts = ref(false);
const pushMentions = ref(false);

// Quiet hours
const quietHoursEnabled = ref(false);
const quietHoursStart = ref('22:00');
const quietHoursEnd = ref('07:00');

const digestOptions = computed(() => [
  { label: t('account.notifications.frequency.options.realtime'), value: 'realtime' },
  { label: t('account.notifications.frequency.options.hourly'), value: 'hourly' },
  { label: t('account.notifications.frequency.options.daily'), value: 'daily' },
  { label: t('account.notifications.frequency.options.weekly'), value: 'weekly' },
]);

function handleSaveNotifications() {
  message.success(t('account.notifications.messages.saved'));
}

function handleEnablePush() {
  if ('Notification' in window) {
    Notification.requestPermission().then((permission) => {
      if (permission === 'granted') {
        pushEnabled.value = true;
        message.success(t('account.notifications.messages.pushEnabled'));
      } else {
        message.warning(t('account.notifications.messages.pushDenied'));
      }
    });
  } else {
    message.error(t('account.notifications.messages.pushUnsupported'));
  }
}
</script>

<template>
  <div class="page account-notifications-page">
    <TfoPageHeader
      :title="t('account.notifications.title')"
      :subtitle="t('account.notifications.subtitle')"
      icon="notification"
    />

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
                {{ t('account.notifications.channels.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.notifications.channels.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              <TfoIcon
                icon="email"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.channels.email') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.channels.emailDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="emailAlerts"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="carbon:notification-new"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.channels.inApp') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.channels.inAppDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="inAppAlerts"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="carbon:phone"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.channels.push') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.channels.pushDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="pushEnabled"
                size="large"
              />
              <TfoBadge :variant="pushEnabled ? 'success' : 'default'">
                {{ pushEnabled ? t('account.notifications.push.enabled') : t('account.notifications.push.disabled') }}
              </TfoBadge>
              <TfoButton
                v-if="!pushEnabled"
                variant="primary"
                size="sm"
                @click="handleEnablePush"
              >
                <template #icon-left>
                  <TfoIcon icon="carbon:notification-new" />
                </template>
                {{ t('account.notifications.push.enableAction') }}
              </TfoButton>
              <TfoButton
                v-else
                size="sm"
                variant="danger"
                @click="pushEnabled = false"
              >
                {{ t('account.security.mfa.disable') }}
              </TfoButton>
            </div>
          </div>

          <div
            v-if="!pushEnabled"
            class="section-note"
          >
            <TfoIcon
              icon="information"
              :size="14"
            />
            <span>{{ t('account.notifications.push.info') }}</span>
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
                {{ t('account.notifications.alerts.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.notifications.alerts.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="warning-alt"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.email.alerts.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.email.alerts.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="emailAlerts"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              <TfoIcon
                icon="carbon:user-speaker"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.inApp.mentions.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.inApp.mentions.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="inAppMentions"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="carbon:update-now"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.inApp.system.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.inApp.system.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="inAppUpdates"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
            >
              <TfoIcon
                icon="carbon:notification-new"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.push.alerts.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.push.alerts.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="pushAlerts"
                size="large"
                :disabled="!pushEnabled"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #f6d365 0%, #fda085 100%)"
            >
              <TfoIcon
                icon="carbon:user-speaker"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.push.mentions.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.push.mentions.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="pushMentions"
                size="large"
                :disabled="!pushEnabled"
              />
            </div>
          </div>
        </div>
      </n-card>

      <!-- Email Settings -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="email"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.notifications.emailSettings.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.notifications.emailSettings.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
            >
              <TfoIcon
                icon="report"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.email.reports.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.email.reports.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="emailReports"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="carbon:upgrade"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.email.updates.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.email.updates.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="emailUpdates"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
            >
              <TfoIcon
                icon="carbon:shopping-catalog"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.email.marketing.label') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.email.marketing.desc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="emailMarketing"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)"
            >
              <TfoIcon
                icon="time"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.frequency.digestLabel') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.frequency.digestHint') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSelect
                v-model:value="digestFrequency"
                :options="digestOptions"
                size="large"
                style="width: 220px;"
              />
            </div>
          </div>
        </div>
      </n-card>

      <!-- Quiet Hours -->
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
                {{ t('account.notifications.quietHours.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.notifications.quietHours.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
            >
              <TfoIcon
                icon="carbon:moon"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.quietHours.enabled') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.quietHours.enabledDesc') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoSwitch
                v-model:value="quietHoursEnabled"
                size="large"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="time"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.quietHours.start') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.quietHours.subtitle') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoTextInput
                v-model:value="quietHoursStart"
                type="time"
                size="large"
                :disabled="!quietHoursEnabled"
                class="time-input"
              />
            </div>
          </div>

          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              <TfoIcon
                icon="time"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.notifications.quietHours.end') }}
              </div>
              <div class="setting-description">
                {{ t('account.notifications.quietHours.subtitle') }}
              </div>
            </div>
            <div class="setting-control">
              <TfoTextInput
                v-model:value="quietHoursEnd"
                type="time"
                size="large"
                :disabled="!quietHoursEnabled"
                class="time-input"
              />
            </div>
          </div>
        </div>
      </n-card>

      <!-- Save Button -->
      <div class="actions-footer">
        <TfoButton
          variant="primary"
          @click="handleSaveNotifications"
        >
          <template #icon-left>
            <TfoIcon icon="save" />
          </template>
          {{ t('account.notifications.actions.save') }}
        </TfoButton>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/account/notifications.scss"></style>
