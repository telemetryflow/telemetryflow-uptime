<script setup lang="ts">
/**
 * Notification Templates — the email/slack/webhook message templates TFO renders
 * when a notification is sent (alert, incident, digest, escalation, on-call,
 * maintenance, account). TFO-standard page:
 * header → shortcut rail → stat row (8) → filter → bar chart (by category) → datatable.
 */
import { computed, h, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import DOMPurify from "dompurify";
import { useMessage } from "naive-ui";
import type { DataTableColumn, SelectOption } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  TfoPageHeader, TfoStatCard, TfoSectionCard, TfoFilterSection, TfoSelect,
  TfoTextInput, TfoDataTable, TfoButton, TfoBadge, TfoChartPanel, TfoIcon,
  TfoModal, TfoShortcutTabs, timeCell, createActionColumn,
} from "@/platform";
import { useNotificationFamilyTabs } from "@/composables/useNotificationFamilyTabs";
import {
  notificationTemplatesApi,
  type NotificationTemplate,
  type RenderedTemplate,
  type TestSendResult,
  type TemplateCategory,
  type TemplateChannel,
} from "@/api/notification-templates";

const { t } = useI18n();
const loading = ref(false);
const rows = ref<NotificationTemplate[]>([]);

const search = ref("");
const categoryFilter = ref<TemplateCategory[]>([]);
const channelFilter = ref<TemplateChannel[]>([]);

const notificationShortcutTabs = useNotificationFamilyTabs();

// Uptime/status-page scope — categories present in the TFO-Uptime catalog.
const CATEGORIES: TemplateCategory[] = ["auth", "security", "alert", "uptime"];
const CATEGORY_COLOR: Record<TemplateCategory, string> = {
  auth: "#0d9488", security: "#ef4444", alert: "#f97316", uptime: "#3b82f6",
};
const CHANNEL_META: Record<TemplateChannel, { icon: string; variant: "info" | "success" | "warning" }> = {
  email: { icon: "carbon:email", variant: "info" },
  slack: { icon: "logos:slack-icon", variant: "success" },
  webhook: { icon: "carbon:connection-signal", variant: "warning" },
};

async function load() {
  loading.value = true;
  try {
    rows.value = await notificationTemplatesApi.listTemplates();
  } catch (err: unknown) {
    // Never swallow silently: a failed catalog fetch (403/404/500, e.g. a
    // backend that predates the /notifications/templates route) must surface
    // as an error — otherwise the page reads as "no templates" with no reason.
    rows.value = [];
    const detail = err instanceof Error ? err.message : String(err);
    message.error(t("settings.templates.loadError", { detail }));
    // eslint-disable-next-line no-console
    console.error("[notification-templates] failed to load catalog:", err);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const filteredRows = computed<NotificationTemplate[]>(() => {
  const q = search.value.trim().toLowerCase();
  return rows.value.filter((r) => {
    if (categoryFilter.value.length && !categoryFilter.value.includes(r.category)) return false;
    if (channelFilter.value.length && !channelFilter.value.includes(r.channel)) return false;
    if (q && !(
      r.name.toLowerCase().includes(q) ||
      r.subject.toLowerCase().includes(q) ||
      r.key.toLowerCase().includes(q)
    )) return false;
    return true;
  });
});

const categoryOptions = computed<SelectOption[]>(() =>
  CATEGORIES.map((c) => ({ label: t(`settings.templates.category.${c}`), value: c })),
);
const channelOptions = computed<SelectOption[]>(() =>
  (["email", "slack", "webhook"] as TemplateChannel[]).map((c) => ({
    label: t(`settings.templates.channel.${c}`), value: c,
  })),
);

const statCards = computed(() => {
  const total = rows.value.length;
  const enabled = rows.value.filter((r) => r.enabled).length;
  const email = rows.value.filter((r) => r.channel === "email").length;
  const slack = rows.value.filter((r) => r.channel === "slack").length;
  const categories = new Set(rows.value.map((r) => r.category)).size;
  const sentTotal = rows.value.reduce((s, r) => s + r.timesSent, 0);
  const disabled = total - enabled;
  const defaults = rows.value.filter((r) => r.isDefault).length;
  return [
    { label: t("settings.templates.statTotal"), value: total, icon: "carbon:template", valueColor: "#3b82f6" },
    { label: t("settings.templates.statEnabled"), value: enabled, icon: "carbon:checkmark-outline", valueColor: "#22c55e" },
    { label: t("settings.templates.statDisabled"), value: disabled, icon: "carbon:close-outline", valueColor: "#ef4444" },
    { label: t("settings.templates.statEmail"), value: email, icon: "carbon:email", valueColor: "#8b5cf6" },
    { label: t("settings.templates.statSlack"), value: slack, icon: "carbon:chat", valueColor: "#10b981" },
    { label: t("settings.templates.statCategories"), value: categories, icon: "carbon:category", valueColor: "#f59e0b" },
    { label: t("settings.templates.statDefaults"), value: defaults, icon: "carbon:star", valueColor: "#f97316" },
    { label: t("settings.templates.statSent"), value: sentTotal.toLocaleString(), icon: "carbon:send-alt", valueColor: "#06b6d4" },
  ];
});

// Templates by category — categorical bar chart.
const chartOption = computed<EChartsOption>(() => {
  const present = CATEGORIES.filter((c) => filteredRows.value.some((r) => r.category === c));
  const cats = present.length ? present : CATEGORIES;
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: { type: "category", data: cats.map((c) => t(`settings.templates.category.${c}`)), axisLabel: { fontSize: 10 } },
    yAxis: { type: "value", minInterval: 1 },
    series: [{
      name: t("settings.templates.chartSeries"), type: "bar", barMaxWidth: 44,
      data: cats.map((c) => ({
        value: filteredRows.value.filter((r) => r.category === c).length,
        itemStyle: { color: CATEGORY_COLOR[c] },
      })),
    }],
  };
});

const columns = computed<DataTableColumn<NotificationTemplate>[]>(() => [
  { title: t("settings.templates.colName"), subtitle: t("settings.templates.colNameSub"), key: "name", minWidth: 200,
    render: (r) => h("div", {}, [
      h("div", { style: { fontWeight: 600 } }, r.name),
      h("div", { style: { fontFamily: "monospace", fontSize: "11px", color: "#94a3b8" } }, r.key),
    ]) },
  { title: t("settings.templates.colCategory"), subtitle: t("settings.templates.colCategorySub"), key: "category", width: 140,
    render: (r) => h("span", { style: { color: CATEGORY_COLOR[r.category], fontWeight: 600 } }, t(`settings.templates.category.${r.category}`)) },
  { title: t("settings.templates.colChannel"), subtitle: t("settings.templates.colChannelSub"), key: "channel", width: 130,
    render: (r) => h(TfoBadge, { variant: CHANNEL_META[r.channel].variant }, { default: () => t(`settings.templates.channel.${r.channel}`) }) },
  { title: t("settings.templates.colSubject"), subtitle: t("settings.templates.colSubjectSub"), key: "subject", minWidth: 320,
    render: (r) => h("span", { style: { fontFamily: "monospace", fontSize: "11.5px" } }, r.subject) },
  { title: t("settings.templates.colStatus"), subtitle: t("settings.templates.colStatusSub"), key: "enabled", width: 120,
    render: (r) => h(TfoBadge, { variant: r.enabled ? "success" : "default" },
      { default: () => t(r.enabled ? "settings.templates.enabled" : "settings.templates.disabled") }) },
  { title: t("settings.templates.colSent"), subtitle: t("settings.templates.colSentSub"), key: "timesSent", width: 110, align: "right",
    render: (r) => h("span", { style: { fontWeight: 600 } }, r.timesSent.toLocaleString()) },
  { title: t("settings.templates.colLastSent"), subtitle: t("settings.templates.colLastSentSub"), key: "lastSentAt", width: 190,
    render: (r) => (r.lastSentAt ? timeCell(r.lastSentAt) : h("span", { style: { color: "#94a3b8" } }, "—")) },
  { title: t("settings.templates.colUpdated"), subtitle: t("settings.templates.colUpdatedSub"), key: "lastEditedAt", width: 190,
    render: (r) => timeCell(r.lastEditedAt) },
  createActionColumn<NotificationTemplate>(
    [
      { key: "send", icon: "carbon:send-alt", label: t("settings.templates.action.send") },
      { key: "preview", icon: "carbon:magnify", label: t("settings.templates.action.preview") },
    ],
    (key, row) => openSend(row, key === "preview"),
  ),
]);

// ── Preview & mock Send-Test flow (answers "where is the email send") ─────────
const message = useMessage();
const showSend = ref(false);
const activeTemplate = ref<NotificationTemplate | null>(null);
const rendered = ref<RenderedTemplate | null>(null);
const recipient = ref("qa-test@telemetryflow.id");
const sending = ref(false);
const sendResult = ref<TestSendResult | null>(null);

/** Sanitised rendered email — the real `.hbs` body is a full HTML document
 *  (`<head><style>` + inline styles), so we keep the WHOLE document and render it
 *  in a sandboxed <iframe srcdoc> (scripts blocked). Template bodies are editable
 *  in real life, so the HTML passes through DOMPurify first (defence in depth). */
const safeHtml = computed(() =>
  rendered.value
    ? DOMPurify.sanitize(rendered.value.html, {
        WHOLE_DOCUMENT: true,
        FORBID_TAGS: ["script"],
        FORBID_ATTR: ["onerror", "onload"],
      })
    : "",
);

const emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.value.trim()));

async function openSend(row: NotificationTemplate, previewOnly = false) {
  activeTemplate.value = row;
  sendResult.value = null;
  rendered.value = await notificationTemplatesApi.previewTemplate(row.id);
  showSend.value = true;
  void previewOnly; // same drawer; Send button is disabled until a valid recipient
}

async function doSend() {
  if (!activeTemplate.value || !emailValid.value) return;
  sending.value = true;
  try {
    sendResult.value = await notificationTemplatesApi.sendTestTemplate(
      activeTemplate.value.id,
      recipient.value.trim(),
    );
    message.success(t("settings.templates.sendSuccess", { to: recipient.value.trim() }));
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="page notification-templates-view">
    <TfoPageHeader :title="t('settings.templates.title')" :subtitle="t('settings.templates.subtitle')" icon="carbon:template">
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

    <TfoFilterSection :title="t('settings.templates.filterTitle')" icon="filter">
      <div class="filter-row">
        <TfoTextInput v-model:value="search" :placeholder="t('settings.templates.searchPlaceholder')" class="templates-filter__search" />
        <TfoSelect v-model:value="categoryFilter" multiple clearable :options="categoryOptions" :placeholder="t('settings.templates.allCategories')" class="templates-filter__select" />
        <TfoSelect v-model:value="channelFilter" multiple clearable :options="channelOptions" :placeholder="t('settings.templates.allChannels')" class="templates-filter__select" />
      </div>
    </TfoFilterSection>

    <TfoSectionCard :title="t('settings.templates.chartTitle')" icon="carbon:chart-bar">
      <TfoChartPanel widget-id="NOT10201" signal="events" icon="chart-bar" unit="templates" chart-type="bar"
        :title="t('settings.templates.chartTitle')" :subtitle="t('settings.templates.chartSubtitle')"
        :description="t('settings.templates.chartSubtitle')" :option="chartOption" :loading="loading" show-query-bar :query-collapsed="true" />
    </TfoSectionCard>

    <TfoSectionCard :title="t('settings.templates.tableTitle')" icon="carbon:template">
      <TfoDataTable :columns="columns" :data="filteredRows" :row-key="(r: NotificationTemplate) => r.id" size="small" :scroll-x="1660" :loading="loading"
        show-count :count-label="t('settings.templates.countLabel')" searchable :search-placeholder="t('settings.templates.searchPlaceholder')"
        :search-columns="['name', 'subject', 'key']" exportable export-filename="notification-templates" />
    </TfoSectionCard>

    <!-- Preview & mock Send-Test email -->
    <TfoModal
      v-model:show="showSend"
      :title="t('settings.templates.sendTitle')"
      icon="carbon:send-alt"
      :width="820"
      :content-style="{ maxHeight: 'calc(85vh - 180px)', overflowY: 'auto' }"
      :footer-style="{ background: 'var(--bg-section-head)', borderTop: '1px solid var(--border)', padding: '16px 24px' }"
    >
      <div v-if="activeTemplate" class="tmpl-send">
        <div class="tmpl-send__meta">
          <strong class="tmpl-send__name">{{ activeTemplate.name }}</strong>
          <TfoBadge :variant="CHANNEL_META[activeTemplate.channel].variant">
            {{ t(`settings.templates.channel.${activeTemplate.channel}`) }}
          </TfoBadge>
          <TfoBadge variant="default">{{ t(`settings.templates.category.${activeTemplate.category}`) }}</TfoBadge>
          <code class="tmpl-send__key">{{ activeTemplate.key }}</code>
        </div>

        <div class="tmpl-send__field">
          <label class="tmpl-send__label">{{ t('settings.templates.recipient') }}</label>
          <div class="tmpl-send__row">
            <TfoTextInput v-model:value="recipient" :placeholder="t('settings.templates.recipientPlaceholder')" class="tmpl-send__input" />
            <TfoButton variant="primary" :disabled="!emailValid || sending" :loading="sending" @click="doSend">
              <template #icon-left><TfoIcon icon="carbon:send-alt" /></template>
              {{ t('settings.templates.sendButton') }}
            </TfoButton>
          </div>
          <p v-if="recipient && !emailValid" class="tmpl-send__error">{{ t('settings.templates.invalidEmail') }}</p>
        </div>

        <!-- Rendered email preview (tokens resolved, HTML sanitised) -->
        <div class="tmpl-email">
          <div class="tmpl-email__subject">
            <span class="tmpl-email__subject-label">{{ t('settings.templates.subject') }}</span>
            <span>{{ rendered?.subject }}</span>
          </div>
          <!-- Real .hbs email design rendered in a sandboxed iframe (full HTML
               document incl. <head><style>); sandbox="" blocks scripts. -->
          <iframe
            class="tmpl-email__frame"
            sandbox=""
            :title="activeTemplate?.name || t('settings.templates.subject')"
            :srcdoc="safeHtml"
          />
        </div>

        <!-- Mock send acknowledgement -->
        <div v-if="sendResult" class="tmpl-result">
          <div class="tmpl-result__head">
            <TfoIcon :icon="sendResult.status === 'delivered' ? 'carbon:checkmark-filled' : 'carbon:time'" />
            <span>{{ t(`settings.templates.result.${sendResult.status}`) }}</span>
            <TfoBadge :variant="sendResult.status === 'delivered' ? 'success' : 'warning'">
              {{ t(`settings.templates.status.${sendResult.status}`) }}
            </TfoBadge>
          </div>
          <dl class="tmpl-result__grid">
            <dt>{{ t('settings.templates.result.recipient') }}</dt><dd>{{ sendResult.recipient }}</dd>
            <dt>{{ t('settings.templates.result.messageId') }}</dt><dd class="mono">{{ sendResult.messageId }}</dd>
            <dt>{{ t('settings.templates.result.latency') }}</dt><dd>{{ sendResult.latencyMs }} ms</dd>
            <dt>{{ t('settings.templates.result.provider') }}</dt><dd class="mono">{{ sendResult.providerResponse }}</dd>
          </dl>
        </div>
      </div>

      <template #footer>
        <div class="tfo-modal-footer flex justify-end w-full">
          <TfoButton variant="ghost" @click="showSend = false">
            <template #icon-left><TfoIcon icon="carbon:close" /></template>
            {{ t('common.close') }}
          </TfoButton>
        </div>
      </template>
    </TfoModal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/notification-templates.scss"></style>
