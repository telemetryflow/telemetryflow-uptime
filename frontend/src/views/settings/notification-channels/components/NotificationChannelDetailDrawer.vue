<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NDrawer, NDrawerContent, NTag, NText } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoKeyValueColor, TfoButton, TfoSectionLabel, type ColorKeyValueRow } from "@/platform";
import { getChannelIcon } from "@/utils";
import { formatDateTime } from "@/utils/format";
import { MONITOR_TYPES } from "@/types/uptime";
import { useNotificationChannelsState } from "../useNotificationChannelsState";
import {
  severityBadgeColors,
  usageBadgeColors,
  getChannelColor,
  getChannelConfigSummary,
} from "../notificationChannels.helpers";

const state = useNotificationChannelsState();
const { t } = useI18n();

const channelInfoRows = computed<ColorKeyValueRow[]>(() => {
  const c = state.selectedChannel;
  if (!c) return [];
  const rows: ColorKeyValueRow[] = [
    { key: t('settings.notificationChannels.detail.name'), value: c.name, icon: "carbon:tag", iconColor: "#0ea5e9" },
    { key: t('settings.notificationChannels.detail.type'), icon: "carbon:category", iconColor: "#8b5cf6", slot: "type" },
    { key: t('settings.notificationChannels.detail.status'), icon: "carbon:pulse", iconColor: c.enabled ? "#22c55e" : "#94a3b8", slot: "status" },
  ];
  if (c.description)
    rows.push({ key: t('settings.notificationChannels.detail.description'), value: c.description, icon: "carbon:document", iconColor: "#14b8a6" });
  rows.push(
    { key: t('settings.notificationChannels.detail.default'), icon: "carbon:star", iconColor: "#f59e0b", slot: "default" },
    { key: t('settings.notificationChannels.detail.config'), value: getChannelConfigSummary(c), icon: "carbon:settings-adjust", iconColor: "#6366f1", mono: true },
  );
  return rows;
});

const timestampRows = computed<ColorKeyValueRow[]>(() => {
  const c = state.selectedChannel;
  if (!c) return [];
  return [
    { key: t('settings.notificationChannels.detail.created'), value: formatDateTime(c.createdAt), icon: "carbon:calendar", iconColor: "#14b8a6", mono: true },
    { key: t('settings.notificationChannels.detail.updated'), value: formatDateTime(c.updatedAt), icon: "carbon:edit", iconColor: "#0ea5e9", mono: true },
    { key: t('settings.notificationChannels.detail.lastUsed'), icon: "carbon:time", iconColor: "#f59e0b", slot: "lastUsed" },
  ];
});

const optionsRows = computed<ColorKeyValueRow[]>(() => {
  const c = state.selectedChannel;
  if (!c) return [];
  const rows: ColorKeyValueRow[] = [
    { key: t('settings.notificationChannels.detail.sendResolved'), icon: "carbon:checkmark-outline", iconColor: "#22c55e", slot: "sendResolved" },
    { key: t('settings.notificationChannels.detail.sendReminder'), icon: "carbon:reminder", iconColor: "#8b5cf6", slot: "sendReminder" },
  ];
  if (c.sendReminder && c.reminderInterval)
    rows.push({ key: t('settings.notificationChannels.detail.interval'), value: c.reminderInterval, icon: "carbon:timer", iconColor: "#0ea5e9", mono: true });
  return rows;
});
</script>

<template>
  <NDrawer
    :show="state.showDetailDrawer"
    :width="500"
    placement="right"
    @update:show="(val: boolean) => (state.showDetailDrawer = val)"
  >
    <NDrawerContent v-if="state.selectedChannel">
      <template #header>
        <div class="drawer-header">
          <TfoIcon
            :icon="getChannelIcon(state.selectedChannel.type)"
            class="drawer-header-icon"
          />
          <span>{{ state.selectedChannel.name }}</span>
        </div>
      </template>
      <template #footer>
        <div class="drawer-footer">
          <TfoButton variant="primary" @click="state.showDetailDrawer = false">
            <template #icon-left>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('common.close') }}
          </TfoButton>
        </div>
      </template>

      <div class="detail-content">
        <!-- Channel Info -->
        <TfoKeyValueColor
          :title="t('settings.notificationChannels.detail.channelInfo')"
          icon="carbon:information"
          :rows="channelInfoRows"
        >
          <template #value-type>
            <NTag
              size="small"
              :bordered="false"
              :style="`color: ${getChannelColor(state.selectedChannel!.type).color}; background: ${getChannelColor(state.selectedChannel!.type).bg}; font-weight: 700;`"
            >
              <template #icon>
                <TfoIcon :icon="getChannelIcon(state.selectedChannel!.type)" />
              </template>
              {{ state.selectedChannel!.type.toUpperCase() }}
            </NTag>
          </template>
          <template #value-status>
            <NTag
              :type="state.selectedChannel!.enabled ? 'success' : 'default'"
              size="small"
            >
              {{ state.selectedChannel!.enabled ? t('settings.notificationChannels.detail.enabled') : t('settings.notificationChannels.detail.disabled') }}
            </NTag>
          </template>
          <template #value-default>
            <NTag
              :type="state.defaultChannelIds.includes(state.selectedChannel!.id) ? 'success' : 'default'"
              size="small"
            >
              {{ state.defaultChannelIds.includes(state.selectedChannel!.id) ? t('settings.notificationChannels.detail.yes') : t('settings.notificationChannels.detail.no') }}
            </NTag>
          </template>
        </TfoKeyValueColor>

        <!-- Used By -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="carbon:connect"
            :label="t('settings.notificationChannels.detail.usedBy')"
          />
          <div
            v-if="state.selectedChannelRules.length === 0 && state.selectedChannelMonitors.length === 0"
            class="empty-rules-hint"
          >
            <NText depth="3">
              {{ t('settings.notificationChannels.detail.notUsed') }}
            </NText>
          </div>
          <div
            v-else
            class="used-by-groups"
          >
            <!-- Alert Rules -->
            <div
              v-if="state.selectedChannelRules.length > 0"
              class="usage-group"
            >
              <div class="usage-group-label">
                <TfoIcon
                  icon="carbon:rule"
                  :style="{ fontSize: '14px' }"
                />
                <span>{{ t('settings.notificationChannels.detail.alertRules') }}</span>
                <NTag
                  size="tiny"
                  :bordered="false"
                  round
                  :style="{ backgroundColor: '#fef3c7', color: '#d97706' }"
                >
                  {{ state.selectedChannelRules.length }}
                </NTag>
              </div>
              <div class="used-by-tags">
                <span
                  v-for="(rule, idx) in state.selectedChannelRules"
                  :key="`rule-${idx}`"
                  class="rule-badge"
                  :style="{
                    backgroundColor: (severityBadgeColors[rule.severity] || severityBadgeColors.info).bg,
                    color: (severityBadgeColors[rule.severity] || severityBadgeColors.info).color,
                  }"
                >
                  <TfoIcon
                    icon="carbon:rule"
                    :style="{ fontSize: '12px' }"
                  />
                  {{ rule.name }}
                </span>
              </div>
            </div>

            <!-- Uptime Monitors -->
            <div
              v-if="state.selectedChannelMonitors.length > 0"
              class="usage-group"
            >
              <div class="usage-group-label">
                <TfoIcon
                  icon="carbon:activity"
                  :style="{ fontSize: '14px' }"
                />
                <span>{{ t('settings.notificationChannels.detail.uptimeMonitors') }}</span>
                <NTag
                  size="tiny"
                  :bordered="false"
                  round
                  :style="{ backgroundColor: '#e0f2fe', color: '#0ea5e9' }"
                >
                  {{ state.selectedChannelMonitors.length }}
                </NTag>
              </div>
              <div class="used-by-tags">
                <span
                  v-for="(monitor, idx) in state.selectedChannelMonitors"
                  :key="`monitor-${idx}`"
                  class="rule-badge"
                  :style="{
                    backgroundColor: usageBadgeColors.monitor.bg,
                    color: usageBadgeColors.monitor.color,
                  }"
                >
                  <TfoIcon
                    :icon="MONITOR_TYPES[monitor.type as keyof typeof MONITOR_TYPES]?.icon || 'carbon:activity'"
                    :style="{ fontSize: '12px' }"
                  />
                  {{ monitor.name }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Timestamps -->
        <TfoKeyValueColor
          :title="t('settings.notificationChannels.detail.timestamps')"
          icon="carbon:time"
          :rows="timestampRows"
        >
          <template #value-lastUsed>
            <template v-if="state.selectedChannel!.lastUsedAt">
              {{ formatDateTime(state.selectedChannel!.lastUsedAt) }}
            </template>
            <NText
              v-else
              depth="3"
            >
              {{ t('settings.notificationChannels.detail.never') }}
            </NText>
          </template>
        </TfoKeyValueColor>

        <!-- Notification Options -->
        <TfoKeyValueColor
          :title="t('settings.notificationChannels.detail.notificationOptions')"
          icon="carbon:settings"
          :rows="optionsRows"
        >
          <template #value-sendResolved>
            <NTag
              :type="state.selectedChannel!.sendResolved !== false ? 'success' : 'default'"
              size="small"
            >
              {{ state.selectedChannel!.sendResolved !== false ? t('settings.notificationChannels.detail.yes') : t('settings.notificationChannels.detail.no') }}
            </NTag>
          </template>
          <template #value-sendReminder>
            <NTag
              :type="state.selectedChannel!.sendReminder ? 'success' : 'default'"
              size="small"
            >
              {{ state.selectedChannel!.sendReminder ? t('settings.notificationChannels.detail.yes') : t('settings.notificationChannels.detail.no') }}
            </NTag>
          </template>
        </TfoKeyValueColor>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notification-channels/components/NotificationChannelDetailDrawer.scss"></style>
