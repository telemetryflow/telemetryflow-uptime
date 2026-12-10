<script setup lang="ts">
import { ref, watch, computed } from "vue";
import {
  NDrawer,
  NDrawerContent,
  NDescriptions,
  NDescriptionsItem,
  NAlert,
  useMessage,
} from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { Icon } from "@iconify/vue";
import { dbMonitoringInventoryApi } from "@/api/db-monitoring-inventory";
import type { QanStatusResult } from "@/types/db-monitoring-inventory";
import type { DatabaseInstance } from "@/types/db-monitoring-inventory";
import IntegrationGuideSection from "./IntegrationGuideSection.vue";

const props = defineProps<{
  show: boolean;
  instance: DatabaseInstance | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  configured: [instanceId: string];
}>();

const message = useMessage();
const loading = ref(false);
const settingUp = ref(false);
const status = ref<QanStatusResult | null>(null);

const drawerOpen = computed({
  get: () => props.show,
  set: (v) => emit("update:show", v),
});

async function loadStatus() {
  if (!props.instance) return;
  loading.value = true;
  try {
    status.value = await dbMonitoringInventoryApi.checkQanStatus(props.instance.id);
  } catch {
    message.error("Failed to check QAN status");
    status.value = null;
  } finally {
    loading.value = false;
  }
}

async function setupQan() {
  if (!props.instance) return;
  settingUp.value = true;
  try {
    const result = await dbMonitoringInventoryApi.setupQan(
      props.instance.id,
      status.value?.qanEnabled,
    );
    message.success(result.message);
    emit("configured", props.instance.id);
    await loadStatus();
  } catch {
    message.error("Failed to setup QAN");
  } finally {
    settingUp.value = false;
  }
}

watch(
  () => props.show,
  (v) => {
    if (v && props.instance) loadStatus();
  },
);
</script>

<template>
  <n-drawer
    v-model:show="drawerOpen"
    :width="640"
    placement="right"
  >
    <n-drawer-content
      :title="`QAN Status — ${props.instance?.name ?? ''}`"
      closable
    >
      <div v-if="loading" class="tfo-loader" />
      <div v-else style="display:flex;flex-direction:column">
          <n-alert
            v-if="status?.qanEnabled"
            type="success"
            :show-icon="true"
            style="margin-bottom: 16px"
          >
            Query Analytics is <strong>enabled</strong> for this instance.
          </n-alert>
          <n-alert
            v-else-if="status && !status.qanEnabled"
            type="warning"
            :show-icon="true"
            style="margin-bottom: 16px"
          >
            Query Analytics is <strong>not enabled</strong>. Click below to set it up.
          </n-alert>

          <n-descriptions
            v-if="status"
            :column="2"
            label-placement="left"
            bordered
            size="small"
            style="margin-bottom: 16px"
          >
            <n-descriptions-item label="QAN">
              <TfoBadge :variant="status.qanEnabled ? 'success' : 'warning'">
                {{ status.qanEnabled ? "Enabled" : "Disabled" }}
              </TfoBadge>
            </n-descriptions-item>
            <n-descriptions-item label="Interval">
              {{ status.collectionIntervalSeconds }}s
            </n-descriptions-item>
            <n-descriptions-item label="Schema Monitor">
              <TfoBadge :variant="status.schemaMonitoringEnabled ? 'success' : 'default'">
                {{ status.schemaMonitoringEnabled ? "On" : "Off" }}
              </TfoBadge>
            </n-descriptions-item>
            <n-descriptions-item label="Instance Status">
              <TfoBadge :variant="status.status === 'online' ? 'success' : status.status === 'degraded' ? 'warning' : 'error'">
                {{ status.status }}
              </TfoBadge>
            </n-descriptions-item>
            <n-descriptions-item
              v-if="status.includeDatabases.length"
              label="Include DBs"
            >
              {{ status.includeDatabases.join(", ") }}
            </n-descriptions-item>
            <n-descriptions-item
              v-if="status.excludeDatabases.length"
              label="Exclude DBs"
            >
              {{ status.excludeDatabases.join(", ") }}
            </n-descriptions-item>
          </n-descriptions>

          <div style="display:flex;gap:8px;margin-bottom:24px">
            <TfoButton
              variant="primary"
              :loading="settingUp"
              :disabled="!status || status.qanEnabled"
              @click="setupQan"
            >
              <template #icon>
                <Icon icon="carbon:settings-adjust" />
              </template>
              Enable QAN
            </TfoButton>
            <TfoButton
              v-if="status?.qanEnabled"
              :loading="settingUp"
              variant="secondary"
              @click="setupQan"
            >
              <template #icon>
                <Icon icon="carbon:restart" />
              </template>
              Force Reconfigure
            </TfoButton>
          </div>

          <div
            v-if="props.instance"
            style="border-top:1px solid var(--border-subtle);padding-top:16px"
          >
            <h4 style="display:flex;align-items:center;font-size:14px;font-weight:600;margin-bottom:12px;color:var(--text-primary)">
              <Icon icon="carbon:book" style="margin-right:6px" />
              Setup Guide
            </h4>
            <IntegrationGuideSection :instance="props.instance" />
          </div>
      </div>
    </n-drawer-content>
  </n-drawer>
</template>
