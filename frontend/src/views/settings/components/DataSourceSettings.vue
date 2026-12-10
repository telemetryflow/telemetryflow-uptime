<script setup lang="ts">
import { ref, computed } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoBadge, TfoButton, TfoTextInput, TfoSwitch } from "@/platform";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";

const { t } = useI18n();
const appStore = useAppStore();

const httpEndpoint = ref(appStore.collectorConfig.httpEndpoint);
const grpcEndpoint = ref(appStore.collectorConfig.grpcEndpoint);
const wsEndpoint = ref(appStore.collectorConfig.wsEndpoint);
const streamingEnabled = ref(appStore.collectorConfig.streaming);
const refreshInterval = ref(appStore.collectorConfig.refreshInterval / 1000);

const isSaved = ref(false);
const isTesting = ref(false);

const statusLabel = computed(() => {
  const status = appStore.collectorStatus;
  if (!status) return t("settings.dataSource.status.unknown");
  if (status.collectorReachable && status.dataFlowing) return t("settings.dataSource.status.connected");
  if (status.collectorReachable && !status.dataFlowing) return t("settings.dataSource.status.collectorOkNoData");
  if (!status.collectorReachable && status.dataFlowing) return t("settings.dataSource.status.dataFlowingUnreachable");
  if (status.connected) return t("settings.dataSource.status.connected");
  return t("settings.dataSource.status.disconnected");
});

const statusType = computed<"success" | "warning" | "error" | "info">(() => {
  const status = appStore.collectorStatus;
  if (!status) return "info";
  if (status.collectorReachable && status.dataFlowing) return "success";
  if (status.collectorReachable && !status.dataFlowing) return "warning";
  if (!status.collectorReachable && status.dataFlowing) return "warning";
  if (status.connected) return "success";
  return "error";
});

// Pulse the live indicator only when the pipeline is healthy.
const isLive = computed(() => statusType.value === "success");

function saveSettings() {
  appStore.updateCollectorConfig({
    httpEndpoint: httpEndpoint.value,
    grpcEndpoint: grpcEndpoint.value,
    wsEndpoint: wsEndpoint.value,
    streaming: streamingEnabled.value,
    refreshInterval: refreshInterval.value * 1000,
  });

  isSaved.value = true;
  setTimeout(() => {
    isSaved.value = false;
  }, 2000);
}

function resetSettings() {
  httpEndpoint.value = "http://localhost:4318";
  grpcEndpoint.value = "http://localhost:4317";
  wsEndpoint.value = "ws://localhost:4319";
  streamingEnabled.value = true;
  refreshInterval.value = 5;
}

async function testConnection() {
  isTesting.value = true;
  try {
    await appStore.checkCollectorStatus();
  } finally {
    isTesting.value = false;
  }
}
</script>

<template>
  <n-card class="settings-card colorful-card">
    <template #header>
      <div class="card-header-content">
        <div
          class="header-icon-wrapper"
          style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
        >
          <TfoIcon icon="carbon:data-connected" :width="20" :height="20" />
        </div>
        <div class="header-text">
          <div class="header-title">{{ t('settings.dataSource.title') }}</div>
          <div class="header-subtitle">{{ t('settings.dataSource.subtitle') }}</div>
        </div>
        <div class="header-actions">
          <TfoBadge :variant="statusType" :pulse="isLive">{{ statusLabel }}</TfoBadge>
        </div>
      </div>
    </template>

    <div class="settings-section">
      <!-- HTTP endpoint -->
      <div class="setting-item colorful-item setting-item--stacked">
        <div class="setting-field-head">
          <div
            class="setting-icon-box"
            style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
          >
            <TfoIcon icon="carbon:http" :width="24" :height="24" />
          </div>
          <div class="setting-info">
            <div class="setting-label">{{ t('settings.dataSource.httpEndpoint') }}</div>
            <div class="setting-description">{{ t('settings.dataSource.httpEndpointDesc') }}</div>
          </div>
        </div>
        <TfoTextInput
          v-model:value="httpEndpoint"
          placeholder="http://localhost:4318"
          size="large"
          class="setting-control-full"
        />
      </div>

      <!-- gRPC endpoint -->
      <div class="setting-item colorful-item setting-item--stacked">
        <div class="setting-field-head">
          <div
            class="setting-icon-box"
            style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
          >
            <TfoIcon icon="carbon:api" :width="24" :height="24" />
          </div>
          <div class="setting-info">
            <div class="setting-label">{{ t('settings.dataSource.grpcEndpoint') }}</div>
            <div class="setting-description">{{ t('settings.dataSource.grpcEndpointDesc') }}</div>
          </div>
        </div>
        <TfoTextInput
          v-model:value="grpcEndpoint"
          placeholder="http://localhost:4317"
          size="large"
          class="setting-control-full"
        />
      </div>

      <!-- WebSocket endpoint -->
      <div class="setting-item colorful-item setting-item--stacked">
        <div class="setting-field-head">
          <div
            class="setting-icon-box"
            style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
          >
            <TfoIcon icon="carbon:connect" :width="24" :height="24" />
          </div>
          <div class="setting-info">
            <div class="setting-label">{{ t('settings.dataSource.wsEndpoint') }}</div>
            <div class="setting-description">{{ t('settings.dataSource.wsEndpointDesc') }}</div>
          </div>
        </div>
        <TfoTextInput
          v-model:value="wsEndpoint"
          placeholder="ws://localhost:4319"
          size="large"
          class="setting-control-full"
        />
      </div>

      <!-- Streaming -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #2af598 0%, #009efd 100%)"
        >
          <TfoIcon icon="carbon:flow-stream" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.dataSource.enableStreaming') }}</div>
          <div class="setting-description">{{ t('settings.dataSource.enableStreamingDesc') }}</div>
        </div>
        <div class="setting-control">
          <TfoSwitch v-model:value="streamingEnabled" />
        </div>
      </div>

      <!-- Refresh interval -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
        >
          <TfoIcon icon="carbon:renew" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.dataSource.refreshInterval') }}</div>
          <div class="setting-description">{{ t('settings.dataSource.refreshIntervalDesc') }}</div>
        </div>
        <div class="setting-control">
          <n-input-number v-model:value="refreshInterval" :min="1" :max="300">
            <template #suffix>{{ t('settings.dataSource.seconds') }}</template>
          </n-input-number>
        </div>
      </div>

      <!-- Actions -->
      <div class="setting-item setting-item--actions">
        <TfoButton variant="ghost" :disabled="isTesting" @click="testConnection">
          <TfoIcon icon="carbon:connection-signal" :size="14" />
          {{ t('settings.dataSource.actions.testConnection') }}
        </TfoButton>
        <TfoButton variant="ghost" @click="resetSettings">
          <TfoIcon icon="carbon:reset" :size="14" />
          {{ t('settings.dataSource.actions.resetToDefaults') }}
        </TfoButton>
        <TfoButton variant="primary" @click="saveSettings">
          <TfoIcon icon="carbon:save" :size="14" />
          {{ isSaved ? t('settings.dataSource.actions.saved') : t('settings.dataSource.actions.saveSettings') }}
        </TfoButton>
      </div>
    </div>
  </n-card>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/_settings-cards.scss"></style>
