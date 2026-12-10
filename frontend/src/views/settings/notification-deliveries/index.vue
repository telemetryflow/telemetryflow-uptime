<script setup lang="ts">
/**
 * Notification Deliveries — the send-email / delivery history log across every
 * channel (SMTP email, Slack, PagerDuty, …). TFO-standard page:
 * header → shortcut rail → stat row (8) → filter → bar chart (by status) → datatable.
 */
import { computed, h, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import DOMPurify from "dompurify";
import type { DataTableColumn, SelectOption } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  TfoPageHeader, TfoStatCard, TfoSectionCard, TfoFilterSection, TfoSelect,
  TfoTextInput, TfoDataTable, TfoButton, TfoBadge, TfoChartPanel, TfoIcon,
  TfoShortcutTabs, timeCell, createActionColumn,
  TfoDetailPanel, TfoKeyValueColor, TfoSectionLabel, TfoRawJsonSection,
  type ColorKeyValueRow,
} from "@/platform";
import { useNotificationFamilyTabs } from "@/composables/useNotificationFamilyTabs";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  notificationDeliveriesApi,
  type NotificationDelivery,
  type DeliveryStatus,
  type ChannelType,
} from "@/api/notification-channels";

const { t } = useI18n();
const loading = ref(false);
const rows = ref<NotificationDelivery[]>([]);

// ── Delivery detail right panel (shows the RENDERED sent email) ──────────────
const layoutStore = useLayoutStore();
const selected = ref<NotificationDelivery | null>(null);
function openDetail(row: NotificationDelivery) {
  selected.value = row;
  layoutStore.toggleDetailPanel(true);
}
function closeDetail() {
  layoutStore.toggleDetailPanel(false);
}
const isEmail = computed(() => selected.value?.channelType === "email");
const safeBody = computed(() =>
  selected.value && isEmail.value ? DOMPurify.sanitize(selected.value.bodyHtml) : "",
);
const SEV_COLOR: Record<string, string> = { critical: "#ef4444", warning: "#f59e0b", info: "#3b82f6" };
const detailStats = computed(() => {
  const d = selected.value;
  if (!d) return [];
  return [
    { label: t("settings.deliveries.detail.statStatus"), value: t(`settings.deliveries.status.${d.status}`), icon: "carbon:send-alt", valueColor: STATUS_HEX[d.status], size: "small" as const },
    { label: t("settings.deliveries.detail.statSeverity"), value: t(`settings.deliveries.severity.${d.severity}`), icon: "carbon:warning-alt", valueColor: SEV_COLOR[d.severity], size: "small" as const },
    { label: t("settings.deliveries.detail.statLatency"), value: `${d.latencyMs} ms`, icon: "carbon:time", valueColor: "#8b5cf6", size: "small" as const },
    { label: t("settings.deliveries.detail.statAttempts"), value: d.attempts, icon: "carbon:repeat", valueColor: "#06b6d4", size: "small" as const },
  ];
});
const detailRows = computed<ColorKeyValueRow[]>(() => {
  const d = selected.value;
  if (!d) return [];
  return [
    { key: t("settings.deliveries.detail.template"), value: d.templateName, icon: "carbon:template", iconColor: "#3b82f6" },
    { key: t("settings.deliveries.detail.subject"), value: d.subject, icon: "carbon:email", iconColor: "#8b5cf6" },
    { key: t("settings.deliveries.detail.channel"), value: d.channelName, icon: "carbon:connection-signal", iconColor: "#06b6d4" },
    { key: t("settings.deliveries.detail.recipient"), value: d.recipient, icon: "carbon:user", iconColor: "#22c55e", mono: true },
    { key: t("settings.deliveries.detail.provider"), value: d.provider, icon: "carbon:cloud", iconColor: "#64748b", mono: true },
    { key: t("settings.deliveries.detail.response"), value: d.responseCode, icon: "carbon:checkmark", iconColor: OK.includes(d.status) ? "#22c55e" : "#ef4444", mono: true },
    { key: t("settings.deliveries.detail.sentAt"), value: new Date(d.sentAt).toISOString().replace("T", " ").slice(0, 19) + " UTC", icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});

const search = ref("");
const statusFilter = ref<DeliveryStatus[]>([]);
const channelFilter = ref<ChannelType[]>([]);

const notificationShortcutTabs = useNotificationFamilyTabs();

const STATUS_BADGE: Record<DeliveryStatus, "success" | "warning" | "error" | "info" | "default"> = {
  delivered: "success", opened: "success", sent: "info",
  deferred: "warning", bounced: "error", failed: "error",
};
const STATUS_HEX: Record<DeliveryStatus, string> = {
  delivered: "#22c55e", opened: "#8b5cf6", sent: "#3b82f6",
  deferred: "#f59e0b", bounced: "#f97316", failed: "#ef4444",
};
const OK: DeliveryStatus[] = ["delivered", "opened", "sent"];

async function load() {
  loading.value = true;
  try {
    rows.value = await notificationDeliveriesApi.listDeliveries();
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const filteredRows = computed<NotificationDelivery[]>(() => {
  const q = search.value.trim().toLowerCase();
  return rows.value.filter((r) => {
    if (statusFilter.value.length && !statusFilter.value.includes(r.status)) return false;
    if (channelFilter.value.length && !channelFilter.value.includes(r.channelType)) return false;
    if (q && !(
      r.subject.toLowerCase().includes(q) ||
      r.recipient.toLowerCase().includes(q) ||
      r.channelName.toLowerCase().includes(q)
    )) return false;
    return true;
  });
});

const statusOptions = computed<SelectOption[]>(() =>
  (["delivered", "opened", "sent", "deferred", "bounced", "failed"] as DeliveryStatus[]).map((s) => ({
    label: t(`settings.deliveries.status.${s}`), value: s,
  })),
);
const channelOptions = computed<SelectOption[]>(() =>
  [...new Set(rows.value.map((r) => r.channelType))].map((c) => ({
    label: t(`settings.deliveries.channelType.${c}`), value: c,
  })),
);

const statCards = computed(() => {
  const total = rows.value.length;
  const delivered = rows.value.filter((r) => r.status === "delivered" || r.status === "opened").length;
  const opened = rows.value.filter((r) => r.status === "opened").length;
  const bounced = rows.value.filter((r) => r.status === "bounced").length;
  const failed = rows.value.filter((r) => r.status === "failed").length;
  const deferred = rows.value.filter((r) => r.status === "deferred").length;
  const channels = new Set(rows.value.map((r) => r.channelId)).size;
  const avgLatency = total ? Math.round(rows.value.reduce((s, r) => s + r.latencyMs, 0) / total) : 0;
  const deliveryRate = total ? Math.round((delivered / total) * 1000) / 10 : 0;
  return [
    { label: t("settings.deliveries.statSent"), value: total, icon: "carbon:send-alt", valueColor: "#3b82f6" },
    { label: t("settings.deliveries.statDelivered"), value: delivered, icon: "carbon:checkmark-outline", valueColor: "#22c55e" },
    { label: t("settings.deliveries.statRate"), value: `${deliveryRate}%`, icon: "carbon:meter", valueColor: "#10b981" },
    { label: t("settings.deliveries.statOpened"), value: opened, icon: "carbon:email", valueColor: "#8b5cf6" },
    { label: t("settings.deliveries.statDeferred"), value: deferred, icon: "carbon:time", valueColor: "#f59e0b" },
    { label: t("settings.deliveries.statBounced"), value: bounced, icon: "carbon:warning-alt", valueColor: "#f97316" },
    { label: t("settings.deliveries.statFailed"), value: failed, icon: "carbon:close-outline", valueColor: "#ef4444" },
    { label: t("settings.deliveries.statChannels"), value: channels, icon: "carbon:connection-signal", valueColor: "#06b6d4" },
  ];
});

// Deliveries by status — categorical bar chart.
const chartOption = computed<EChartsOption>(() => {
  const order: DeliveryStatus[] = ["delivered", "opened", "sent", "deferred", "bounced", "failed"];
  const colors: Record<DeliveryStatus, string> = {
    delivered: "#22c55e", opened: "#8b5cf6", sent: "#3b82f6",
    deferred: "#f59e0b", bounced: "#f97316", failed: "#ef4444",
  };
  const counts = order.map((s) => filteredRows.value.filter((r) => r.status === s).length);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: { type: "category", data: order.map((s) => t(`settings.deliveries.status.${s}`)), axisLabel: { fontSize: 10 } },
    yAxis: { type: "value" },
    series: [{
      name: t("settings.deliveries.chartSeries"), type: "bar",
      data: order.map((s, i) => ({ value: counts[i], itemStyle: { color: colors[s] } })),
      barMaxWidth: 48,
    }],
  };
});

const columns = computed<DataTableColumn<NotificationDelivery>[]>(() => [
  { title: t("settings.deliveries.colWhen"), subtitle: t("settings.deliveries.colWhenSub"), key: "sentAt", width: 190,
    render: (r) => timeCell(r.sentAt) },
  { title: t("settings.deliveries.colSubject"), subtitle: t("settings.deliveries.colSubjectSub"), key: "subject", minWidth: 280,
    render: (r) => h("span", { style: { fontWeight: 600 } }, r.subject) },
  { title: t("settings.deliveries.colRecipient"), subtitle: t("settings.deliveries.colRecipientSub"), key: "recipient", minWidth: 220,
    render: (r) => h("span", { style: { fontFamily: "monospace", fontSize: "12px" } }, r.recipient) },
  { title: t("settings.deliveries.colChannel"), subtitle: t("settings.deliveries.colChannelSub"), key: "channelName", minWidth: 190,
    render: (r) => h("span", {}, [
      h(TfoIcon, { icon: r.channelType === "email" ? "carbon:email" : r.channelType === "slack" ? "logos:slack-icon" : "carbon:connection-signal", style: { marginRight: "6px", verticalAlign: "-2px" } }),
      r.channelName,
    ]) },
  { title: t("settings.deliveries.colStatus"), subtitle: t("settings.deliveries.colStatusSub"), key: "status", width: 130,
    render: (r) => h(TfoBadge, { variant: STATUS_BADGE[r.status] },
      { default: () => t(`settings.deliveries.status.${r.status}`) }) },
  { title: t("settings.deliveries.colLatency"), subtitle: t("settings.deliveries.colLatencySub"), key: "latencyMs", width: 120, align: "right",
    render: (r) => h("span", { style: { color: r.latencyMs > 700 ? "#f59e0b" : "#64748b" } }, `${r.latencyMs} ms`) },
  { title: t("settings.deliveries.colResponse"), subtitle: t("settings.deliveries.colResponseSub"), key: "responseCode", minWidth: 200,
    render: (r) => h("span", { style: { fontFamily: "monospace", fontSize: "11.5px", color: OK.includes(r.status) ? "#22c55e" : "#ef4444" } }, r.responseCode) },
  { title: t("settings.deliveries.colProvider"), subtitle: t("settings.deliveries.colProviderSub"), key: "provider", minWidth: 200,
    render: (r) => h("span", { style: { fontFamily: "monospace", fontSize: "12px" } }, r.provider) },
  createActionColumn<NotificationDelivery>(
    [{ key: "view", icon: "carbon:magnify", label: t("settings.deliveries.detail.view") }],
    (_key, row) => openDetail(row),
  ),
]);
</script>

<template>
  <div class="page notification-deliveries-view">
    <TfoPageHeader :title="t('settings.deliveries.title')" :subtitle="t('settings.deliveries.subtitle')" icon="carbon:send-alt">
      <template #actions>
        <TfoButton variant="ghost" size="sm" :disabled="loading" @click="load">
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoShortcutTabs :tabs="notificationShortcutTabs" />

    <div class="grid grid--stats">
      <TfoStatCard v-for="(c, i) in statCards" :key="i" v-bind="c" />
    </div>

    <TfoFilterSection :title="t('settings.deliveries.filterTitle')" icon="filter">
      <div class="filter-row">
        <TfoTextInput v-model:value="search" :placeholder="t('settings.deliveries.searchPlaceholder')" class="deliveries-filter__search" />
        <TfoSelect v-model:value="channelFilter" multiple clearable :options="channelOptions" :placeholder="t('settings.deliveries.allChannels')" class="deliveries-filter__select" />
        <TfoSelect v-model:value="statusFilter" multiple clearable :options="statusOptions" :placeholder="t('settings.deliveries.allStatuses')" class="deliveries-filter__select" />
      </div>
    </TfoFilterSection>

    <TfoSectionCard :title="t('settings.deliveries.chartTitle')" icon="carbon:chart-bar">
      <TfoChartPanel widget-id="NOT10101" signal="events" icon="chart-bar" unit="sends" chart-type="bar"
        :title="t('settings.deliveries.chartTitle')" :subtitle="t('settings.deliveries.chartSubtitle')"
        :description="t('settings.deliveries.chartSubtitle')" :option="chartOption" :loading="loading" show-query-bar :query-collapsed="true" />
    </TfoSectionCard>

    <TfoSectionCard :title="t('settings.deliveries.tableTitle')" icon="carbon:send-alt">
      <TfoDataTable :columns="columns" :data="filteredRows" :row-key="(r: NotificationDelivery) => r.id" size="small" :scroll-x="1630" :loading="loading"
        show-count :count-label="t('settings.deliveries.countLabel')" searchable :search-placeholder="t('settings.deliveries.searchPlaceholder')"
        :search-columns="['subject', 'recipient', 'channelName']" exportable export-filename="notification-deliveries" />
    </TfoSectionCard>

    <!-- Delivery detail right panel — shows the RENDERED sent email -->
    <TfoDetailPanel
      :title="selected?.subject"
      :subtitle="selected ? t('settings.deliveries.detail.subtitle', { template: selected.templateName }) : ''"
      icon="carbon:send-alt"
    >
      <template #stats>
        <TfoStatCard v-for="(c, i) in detailStats" :key="i" v-bind="c" />
      </template>

      <div v-if="selected" class="delivery-detail">
        <div class="status-banner" :class="selected.status">
          <TfoIcon :icon="OK.includes(selected.status) ? 'carbon:checkmark-filled' : 'carbon:warning-alt-filled'" />
          <span>{{ t('settings.deliveries.detail.banner', {
            status: t(`settings.deliveries.status.${selected.status}`),
            channel: selected.channelName,
            code: selected.responseCode,
          }) }}</span>
        </div>

        <TfoKeyValueColor :title="t('settings.deliveries.detail.info')" icon="carbon:information" :rows="detailRows" />

        <div class="detail-section">
          <TfoSectionLabel icon="carbon:email" :label="isEmail ? t('settings.deliveries.detail.renderedEmail') : t('settings.deliveries.detail.payload')" />
          <!-- Rendered email exactly as sent (email), or the delivered payload (other channels). -->
          <div v-if="isEmail" class="email-preview">
            <!-- eslint-disable-next-line vue/no-v-html -- sanitised via DOMPurify (safeBody) -->
            <div v-html="safeBody" />
          </div>
          <pre v-else class="payload-preview">{{ selected.bodyHtml }}</pre>
        </div>

        <TfoRawJsonSection
          :data="selected"
          :label="t('settings.deliveries.detail.rawJson')"
          :title="t('settings.deliveries.detail.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>

      <template #foot>
        <TfoButton variant="ghost" @click="closeDetail">
          <template #icon-left><TfoIcon icon="carbon:close" /></template>
          {{ t('common.close') }}
        </TfoButton>
      </template>
    </TfoDetailPanel>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notification-deliveries.scss"></style>
