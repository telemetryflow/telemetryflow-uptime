<script setup lang="ts">
import { h, computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag, NText, NSwitch } from "naive-ui";
import type { DataTableColumns, SelectOption } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoSelect, TfoFilterSection, TfoBadge, TfoButton, createActionColumn } from "@/platform";
import { getChannelIcon } from "@/utils";
import { formatDateTime } from "@/utils/format";
import type { NotificationChannel } from "@/types";
import { MONITOR_TYPES } from "@/types/uptime";
import { useNotificationChannelsState } from "../useNotificationChannelsState";
import {
  statusBadgeColors,
  severityBadgeColors,
  usageBadgeColors,
  getChannelColor,
  getChannelConfigSummary,
  typeOptions,
  statusOptions,
} from "../notificationChannels.helpers";

const { t } = useI18n();
const state = useNotificationChannelsState();

function renderTypeLabel(option: SelectOption & { icon?: string }) {
  return h("div", { style: "display: flex; align-items: center; gap: 8px" }, [
    option.icon ? h(TfoIcon, { icon: option.icon, size: 16 }) : null,
    h("span", null, option.label as string),
  ]);
}

const typeFilterOptions = computed(() =>
  typeOptions.filter((o) => o.value !== "all"),
);

const statusFilterOptions = computed(() =>
  statusOptions.filter((o) => o.value !== "all"),
);

const columns = computed<DataTableColumns<NotificationChannel>>(() => [
  {
    title: t("settings.notifications.channelsList.colName"),
    subtitle: t("settings.notifications.channelsList.colNameSub"),
    key: "name",
    width: 250,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render(row) {
      return h("div", { class: "channel-name-cell" }, [
        h(TfoIcon, { icon: getChannelIcon(row.type), size: 20, class: "channel-cell-icon" }),
        h("div", { class: "channel-cell-info" }, [
          h(
            NText,
            { strong: true, style: "font-size: 14px; font-weight: 600; display: block" },
            { default: () => row.name },
          ),
          h(
            NText,
            { depth: 3, style: "font-size: 12px; display: block; margin-top: 2px" },
            { default: () => row.description || getChannelConfigSummary(row) },
          ),
        ]),
      ]);
    },
  },
  {
    title: t("settings.notifications.channelsList.colType"),
    subtitle: t("settings.notifications.channelsList.colTypeSub"),
    key: "type",
    width: 120,
    sorter: (a, b) => a.type.localeCompare(b.type),
    render(row) {
      const { color, bg } = getChannelColor(row.type);
      return h(
        NTag,
        {
          size: "small",
          bordered: false,
          style: `color: ${color}; background: ${bg}; font-weight: 700;`,
        },
        {
          default: () => row.type.toUpperCase(),
          icon: () => h(TfoIcon, { icon: getChannelIcon(row.type), size: 14, style: `color: ${color}` }),
        },
      );
    },
  },
  {
    title: t("settings.notifications.channelsList.colStatus"),
    subtitle: t("settings.notifications.channelsList.colStatusSub"),
    key: "enabled",
    width: 160,
    sorter: (a, b) => Number(a.enabled) - Number(b.enabled),
    render(row) {
      const status = row.enabled ? "enabled" : "disabled";
      const config = statusBadgeColors[status];
      return h("div", { style: "display: flex; align-items: center; gap: 8px" }, [
        h(NSwitch, {
          value: row.enabled,
          size: "small",
          onUpdateValue: () => state.handleToggle(row.id),
        }),
        h(
          "span",
          {
            style: {
              display: "inline-flex",
              alignItems: "center",
              padding: "4px 12px",
              borderRadius: "4px",
              fontSize: "0.75rem",
              fontWeight: "600",
              backgroundColor: config.bg,
              color: config.color,
              textTransform: "uppercase",
            },
          },
          row.enabled
            ? t("settings.notifications.channelsList.enabled")
            : t("settings.notifications.channelsList.disabled"),
        ),
      ]);
    },
  },
  {
    title: t("settings.notifications.channelsList.colDefault"),
    subtitle: t("settings.notifications.channelsList.colDefaultSub"),
    key: "default",
    width: 80,
    sorter: (a, b) =>
      Number(state.defaultChannelIds.includes(a.id)) - Number(state.defaultChannelIds.includes(b.id)),
    render(row) {
      const isDefault = state.defaultChannelIds.includes(row.id);
      return h(
        NTag,
        { size: "small", type: isDefault ? "success" : "default", bordered: false },
        { default: () => (isDefault ? t("settings.notifications.channelsList.yes") : "-") },
      );
    },
  },
  {
    title: t("settings.notifications.channelsList.colUsedBy"),
    subtitle: t("settings.notifications.channelsList.colUsedBySub"),
    key: "usedBy",
    width: 220,
    render(row) {
      const items = state.getChannelUsageItems(row.id);
      if (items.length === 0) {
        return h(NText, { depth: 3, style: "font-size: 12px" }, { default: () => t("settings.notifications.channelsList.notUsed") });
      }
      const maxVisible = 2;
      const visible = items.slice(0, maxVisible);
      const remaining = items.length - maxVisible;
      return h(
        "div",
        { style: "display: flex; gap: 4px; flex-wrap: nowrap; align-items: center; overflow: hidden;" },
        [
          ...visible.map((item) => {
            if (item.source === "rule") {
              const config = severityBadgeColors[item.severity || "info"] || severityBadgeColors.info;
              return h(
                "span",
                {
                  style: {
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "2px 8px",
                    borderRadius: "4px",
                    fontSize: "0.7rem",
                    fontWeight: "600",
                    backgroundColor: config.bg,
                    color: config.color,
                    whiteSpace: "nowrap",
                  },
                },
                [h(TfoIcon, { icon: "carbon:rule", size: 12 }), item.name],
              );
            }
            const monitorTypeInfo = MONITOR_TYPES[item.monitorType as keyof typeof MONITOR_TYPES];
            return h(
              "span",
              {
                style: {
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  fontSize: "0.7rem",
                  fontWeight: "600",
                  backgroundColor: usageBadgeColors.monitor.bg,
                  color: usageBadgeColors.monitor.color,
                  whiteSpace: "nowrap",
                },
              },
              [h(TfoIcon, { icon: monitorTypeInfo?.icon || "carbon:activity", size: 12 }), item.name],
            );
          }),
          ...(remaining > 0
            ? [
                h(
                  "span",
                  {
                    style: {
                      fontSize: "0.7rem",
                      fontWeight: "500",
                      color: "var(--n-text-color-3)",
                      cursor: "pointer",
                    },
                    onClick: () => state.showChannelDetail(row),
                  },
                  `+${remaining} more`,
                ),
              ]
            : []),
        ],
      );
    },
  },
  {
    title: t("settings.notifications.channelsList.colLastUsed"),
    subtitle: t("settings.notifications.channelsList.colLastUsedSub"),
    key: "lastUsedAt",
    width: 170,
    sorter: (a, b) => (a.lastUsedAt || 0) - (b.lastUsedAt || 0),
    render(row) {
      if (!row.lastUsedAt) return h(NText, { depth: 3 }, { default: () => t("settings.notifications.channelsList.never") });
      const lastUsed = row.lastUsedAt;
      return h(NText, { depth: 2, style: "font-size: 13px" }, { default: () => formatDateTime(lastUsed) });
    },
  },
  {
    title: t("settings.notifications.channelsList.colCreated"),
    subtitle: t("settings.notifications.channelsList.colCreatedSub"),
    key: "createdAt",
    width: 170,
    sorter: (a, b) => a.createdAt - b.createdAt,
    render(row) {
      return h(NText, { depth: 2, style: "font-size: 13px" }, { default: () => formatDateTime(row.createdAt) });
    },
  },
  createActionColumn<NotificationChannel>(
    [
      { key: "detail", icon: "carbon:magnify", label: t("settings.notifications.channelsList.actionDetail") },
      { key: "edit", icon: "carbon:edit", label: t("settings.notifications.channelsList.actionEdit") },
      { key: "test", icon: "carbon:send-alt", label: t("settings.notifications.channelsList.actionTest") },
      { key: "delete", icon: "carbon:trash-can", label: t("settings.notifications.channelsList.actionDelete"), danger: true },
    ],
    (key, row) => {
      switch (key) {
        case "detail":
          state.showChannelDetail(row);
          break;
        case "edit":
          state.openEditModal(row);
          break;
        case "test":
          state.handleTest(row.id);
          break;
        case "delete":
          state.confirmDelete(row.id);
          break;
      }
    },
  ),
]);

const scrollX = 250 + 120 + 160 + 80 + 220 + 170 + 170 + 80;
</script>

<template>
  <TfoFilterSection :title="t('settings.notifications.filter.title')" icon="filter">
    <template #actions>
      <TfoBadge :variant="state.filteredChannels.length > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ state.filteredChannels.length }}</span>
        / {{ state.totalChannels }}
      </TfoBadge>
      <div class="filter-buttons">
        <TfoButton variant="primary" size="sm" @click="state.handleResetFilters">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" class="filter-btn-ghost" @click="state.handleResetFilters">
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('settings.notifications.filter.reset') }}
        </TfoButton>
      </div>
    </template>
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:filter" />
          {{ t('settings.notifications.filter.type') }}
        </label>
        <TfoSelect
          v-model:value="state.filterType"
          :options="typeFilterOptions"
          :render-label="renderTypeLabel"
          :placeholder="t('settings.notifications.filter.allTypes')"
          size="small"
          class="filter-select"
          multiple
          clearable
          filterable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('settings.notifications.filter.status') }}
        </label>
        <TfoSelect
          v-model:value="state.filterStatus"
          :options="statusFilterOptions"
          :placeholder="t('settings.notifications.filter.allStatuses')"
          size="small"
          class="filter-select"
          multiple
          clearable
        />
      </div>
    </div>
  </TfoFilterSection>

  <TfoDataTable
    :title="t('settings.notifications.channelsList.title')"
    :subtitle="t('settings.notifications.channelsList.subtitle')"
    icon="carbon:notification"
    :columns="columns"
    :data="state.filteredChannels"
    :loading="state.loading"
    :scroll-x="scrollX"
    :row-key="(row: NotificationChannel) => row.id"
    :page-size="20"
    :page-sizes="[10, 20, 50, 100, 200, 500, 1000, 10000]"
    :bordered="false"
    size="small"
    searchable
    :search-placeholder="t('settings.notifications.channelsList.searchPlaceholder')"
    exportable
    export-filename="notification-channels"
    show-count
    :count-label="t('settings.notifications.channelsList.countLabel')"
    empty-icon="carbon:notification"
    :empty-title="t('settings.notifications.channelsList.emptyTitle')"
    :empty-description="t('settings.notifications.channelsList.emptyDescription')"
  />
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notification-channels/components/NotificationChannelsDataTable.scss"></style>
