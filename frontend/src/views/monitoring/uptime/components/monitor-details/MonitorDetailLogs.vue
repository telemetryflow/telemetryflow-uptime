<script setup lang="ts">
// Monitor Detail — "View Monitor Logs" action card.
import { NButton } from "naive-ui";
import { TfoSectionLabel } from "@/platform";

const emit = defineEmits<{
  "view-logs": [];
}>();
</script>

<template>
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:document" label="Monitor Logs" />
    <div class="logs-action-card">
      <div class="logs-action-info">
        <TfoIcon
          icon="carbon:activity"
          class="logs-action-icon"
        />
        <div class="logs-action-text">
          <span class="logs-action-title">View Monitor Logs</span>
          <span class="logs-action-desc">Open logs filtered by this monitor</span>
        </div>
      </div>
      <NButton
        type="primary"
        size="small"
        @click="emit('view-logs')"
      >
        <template #icon>
          <TfoIcon icon="carbon:arrow-right" />
        </template>
        View Logs
      </NButton>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorDetailPanel.scss"></style>
