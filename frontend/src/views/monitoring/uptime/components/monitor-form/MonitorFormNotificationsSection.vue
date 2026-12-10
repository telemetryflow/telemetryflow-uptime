<script setup lang="ts">
/**
 * Notifications tab of the Monitor form: notification channel selection.
 */
import { useI18n } from "vue-i18n";
import { NCheckbox, NSwitch, NTag } from "naive-ui";
import { getChannelIcon } from "@/utils";
import type { MonitorForm } from "./useMonitorForm";

const { t } = useI18n();

defineProps<{
  form: MonitorForm;
  notificationChannels?: Array<{ id: string; name: string; type: string; enabled: boolean }>;
}>();

type ChannelType = "email" | "slack" | "discord" | "msteams" | "zoom" | "telegram" | "webhook" | "pagerduty" | "opsgenie";

function getChannelColor(type: string): { color: string; bg: string } {
  const colors: Record<ChannelType, { color: string; bg: string }> = {
    email: { color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)" },
    slack: { color: "#e01e5a", bg: "rgba(224, 30, 90, 0.1)" },
    discord: { color: "#5865f2", bg: "rgba(88, 101, 242, 0.1)" },
    msteams: { color: "#6264a7", bg: "rgba(98, 100, 167, 0.1)" },
    zoom: { color: "#2d8cff", bg: "rgba(45, 140, 255, 0.1)" },
    telegram: { color: "#26a5e4", bg: "rgba(38, 165, 228, 0.1)" },
    webhook: { color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)" },
    pagerduty: { color: "#06ac38", bg: "rgba(6, 172, 56, 0.1)" },
    opsgenie: { color: "#2684ff", bg: "rgba(38, 132, 255, 0.1)" },
  };
  return colors[type as ChannelType] || { color: "#6b7280", bg: "rgba(107, 114, 128, 0.1)" };
}
</script>

<template>
  <div>
    <div
      v-if="!notificationChannels?.length"
      class="empty-notifications"
    >
      <TfoIcon
        icon="carbon:notification-off"
        class="empty-icon"
      />
      <p>{{ t('monitoring.uptime.form.notifications.empty') }}</p>
      <p class="hint">
        {{ t('monitoring.uptime.form.notifications.emptyHint') }}
      </p>
    </div>

    <div
      v-else
      class="notification-channels-list"
    >
      <p class="section-hint">
        {{ t('monitoring.uptime.form.notifications.selectHint') }}
      </p>
      <div
        v-for="channel in notificationChannels"
        :key="channel.id"
        class="notification-channel-item"
      >
        <div class="channel-info">
          <NCheckbox
            :checked="form.notificationChannelIds.includes(channel.id)"
            @update:checked="(checked) => {
              if (checked) {
                form.notificationChannelIds.push(channel.id);
              } else {
                form.notificationChannelIds = form.notificationChannelIds.filter(id => id !== channel.id);
              }
            }"
          />
          <TfoIcon
            :icon="getChannelIcon(channel.type)"
            :style="{ color: getChannelColor(channel.type).color, fontSize: '18px', flexShrink: 0 }"
          />
          <span class="channel-name">{{ channel.name }}</span>
          <NTag
            size="small"
            :bordered="false"
            :style="{
              backgroundColor: getChannelColor(channel.type).bg,
              color: getChannelColor(channel.type).color,
            }"
          >
            {{ channel.type.toUpperCase() }}
          </NTag>
        </div>
        <NSwitch
          :value="channel.enabled"
          disabled
          size="small"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorFormModal.scss"></style>
