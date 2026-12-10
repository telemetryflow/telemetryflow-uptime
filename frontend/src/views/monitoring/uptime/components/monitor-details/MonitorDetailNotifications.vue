<script setup lang="ts">
// Monitor Detail — Tags + Notification channels + Actions (edit/pause/resume/delete).
import { useI18n } from "vue-i18n";
import { NButton, NTag, NPopconfirm } from "naive-ui";
import { TfoSectionLabel } from "@/platform";
import TagBadge from "@/components/common/TagBadge.vue";
import type { Monitor } from "@/types/uptime";

const { t } = useI18n();

interface ChannelLike {
  id: string;
  type: string;
  name: string;
}

const props = defineProps<{
  monitor: Monitor;
  monitorChannels: ChannelLike[];
  getChannelColor: (type: string) => { color: string; bg: string };
  getChannelIcon: (type: string) => string;
}>();

const emit = defineEmits<{
  edit: [monitor: Monitor];
  pause: [monitor: Monitor];
  resume: [monitor: Monitor];
  delete: [monitor: Monitor];
}>();
</script>

<template>
  <!-- Tags -->
  <div
    v-if="monitor.tags.length > 0"
    class="detail-section"
  >
    <TfoSectionLabel icon="carbon:tag-group" :label="t('monitoring.uptime.detail.notifications.tags')" />
    <div class="tags-container">
      <TagBadge
        v-for="tag in monitor.tags"
        :key="tag"
        :label="tag"
        :bold="true"
      />
    </div>
  </div>

  <!-- Notification Channels -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:notification" :label="t('monitoring.uptime.detail.notifications.notification')" />
    <div
      v-if="monitorChannels.length === 0"
      class="empty-channels-hint"
    >
      <NTag
        :bordered="false"
        size="small"
        type="default"
      >
        {{ t('monitoring.uptime.detail.notifications.noChannels') }}
      </NTag>
    </div>
    <div
      v-else
      class="used-by-groups"
    >
      <div class="usage-group">
        <div class="usage-group-label">
          <TfoIcon
            icon="carbon:notification"
            :style="{ fontSize: '14px' }"
          />
          <span>{{ t('monitoring.uptime.detail.notifications.channels') }}</span>
          <NTag
            size="tiny"
            :bordered="false"
            round
            :style="{ backgroundColor: '#e0f2fe', color: '#0ea5e9' }"
          >
            {{
              monitorChannels.length }}
          </NTag>
        </div>
        <div class="used-by-tags">
          <span
            v-for="channel in monitorChannels"
            :key="channel.id"
            class="channel-usage-badge"
            :style="{
              backgroundColor: getChannelColor(channel.type).bg,
              color: getChannelColor(channel.type).color,
            }"
          >
            <TfoIcon
              :icon="getChannelIcon(channel.type)"
              :style="{ fontSize: '12px' }"
            />
            {{ channel.name }}
          </span>
        </div>
      </div>
    </div>
  </div>

  <!-- Actions Card -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:settings-adjust" :label="t('monitoring.uptime.detail.notifications.actions')" />
    <div class="actions-card">
      <NButton
        type="primary"
        size="small"
        @click="emit('edit', monitor)"
      >
        <template #icon>
          <TfoIcon icon="carbon:edit" />
        </template>
        {{ t('monitoring.uptime.actions.edit') }}
      </NButton>
      <NButton
        v-if="monitor.isPaused"
        type="success"
        size="small"
        @click="emit('resume', monitor)"
      >
        <template #icon>
          <TfoIcon icon="carbon:play" />
        </template>
        {{ t('monitoring.uptime.actions.resume') }}
      </NButton>
      <NButton
        v-else
        type="warning"
        size="small"
        @click="emit('pause', monitor)"
      >
        <template #icon>
          <TfoIcon icon="carbon:pause" />
        </template>
        {{ t('monitoring.uptime.actions.pause') }}
      </NButton>
      <NPopconfirm @positive-click="emit('delete', monitor)">
        <template #trigger>
          <NButton
            type="error"
            size="small"
          >
            <template #icon>
              <TfoIcon icon="carbon:trash-can" />
            </template>
            {{ t('monitoring.uptime.actions.delete') }}
          </NButton>
        </template>
        {{ t('monitoring.uptime.detail.notifications.deleteConfirm') }}
      </NPopconfirm>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorDetailPanel.scss"></style>
