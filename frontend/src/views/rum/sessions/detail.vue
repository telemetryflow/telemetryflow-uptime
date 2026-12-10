<script setup lang="ts">
// RUM Session Detail — single session timeline (views, errors, resources).
// Thin orchestrator: data from useRumSessionData; stat row first, then three
// TfoDataTables inside TfoSectionCards.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { NTag } from "naive-ui";
import {
  TfoPageHeader,
  TfoStatCard,
  TfoSectionCard,
  TfoDataTable,
  TfoButton,
  TfoIcon,
  timeCell,
} from "@/platform";
import { formatDuration, formatNumber } from "@/utils/format";
import { useRumSessionData } from "./useRumSessionData";
import type { RumViewRow, RumErrorRow, RumResourceRow } from "@/api/rum";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const sessionId = computed(() => String(route.params.sessionId ?? ""));
const { loading, session } = useRumSessionData(() => sessionId.value);

const cards = computed(() => {
  const s = session.value;
  return [
    {
      label: t("rum.detail.stats.views"),
      value: s?.viewCount ?? 0,
      icon: "view",
      accent: "primary" as const,
      format: "number" as const,
    },
    {
      label: t("rum.detail.stats.errors"),
      value: s?.errorCount ?? 0,
      icon: "warning-alt",
      accent: ((s?.errorCount ?? 0) > 0 ? "error" : "success") as "error" | "success",
      format: "number" as const,
    },
    {
      label: t("rum.detail.stats.duration"),
      value: formatDuration(s?.durationMs ?? 0),
      icon: "time",
      accent: "info" as const,
    },
    {
      label: t("rum.detail.stats.device"),
      value: s ? `${s.deviceType} · ${s.browser}` : "—",
      icon: "screen",
      accent: "info" as const,
    },
  ];
});

const viewColumns = computed(() => [
  { title: t("rum.detail.views.path"), subtitle: t("rum.detail.views.pathSub"), key: "urlPath", width: 260, ellipsis: { tooltip: true } },
  { title: t("rum.detail.views.lcp"), subtitle: t("rum.detail.views.lcpSub"), key: "lcpMs", width: 110, align: "center" as const, render: (r: RumViewRow) => h("span", { class: "mono" }, formatDuration(r.lcpMs)) },
  { title: t("rum.detail.views.inp"), subtitle: t("rum.detail.views.inpSub"), key: "inpMs", width: 110, align: "center" as const, render: (r: RumViewRow) => h("span", { class: "mono" }, formatDuration(r.inpMs)) },
  { title: t("rum.detail.views.cls"), subtitle: t("rum.detail.views.clsSub"), key: "cls", width: 100, align: "center" as const, render: (r: RumViewRow) => h("span", { class: "mono" }, r.cls.toFixed(3)) },
  { title: t("rum.detail.views.load"), subtitle: t("rum.detail.views.loadSub"), key: "loadMs", width: 120, align: "center" as const, render: (r: RumViewRow) => h("span", { class: "mono" }, formatDuration(r.loadMs)) },
  { title: t("rum.detail.views.time"), subtitle: t("rum.detail.views.timeSub"), key: "timestamp", width: 190, render: (r: RumViewRow) => timeCell(r.timestamp) },
]);
const viewScrollX = 260 + 110 + 110 + 100 + 120 + 190;

const errorColumns = computed(() => [
  { title: t("rum.detail.errors.type"), subtitle: t("rum.detail.errors.typeSub"), key: "type", width: 150, render: (r: RumErrorRow) => h(NTag, { size: "small", type: "error", bordered: false }, () => r.type) },
  { title: t("rum.detail.errors.message"), subtitle: t("rum.detail.errors.messageSub"), key: "message", width: 360, ellipsis: { tooltip: true } },
  { title: t("rum.detail.errors.release"), subtitle: t("rum.detail.errors.releaseSub"), key: "release", width: 140, render: (r: RumErrorRow) => h("span", { class: "mono" }, r.release) },
  { title: t("rum.detail.errors.count"), subtitle: t("rum.detail.errors.countSub"), key: "count", width: 100, align: "center" as const, render: (r: RumErrorRow) => h("span", { class: "mono" }, formatNumber(r.count)) },
  { title: t("rum.detail.errors.time"), subtitle: t("rum.detail.errors.timeSub"), key: "timestamp", width: 190, render: (r: RumErrorRow) => timeCell(r.timestamp) },
]);
const errorScrollX = 150 + 360 + 140 + 100 + 190;

const resourceColumns = computed(() => [
  { title: t("rum.detail.resources.method"), subtitle: t("rum.detail.resources.methodSub"), key: "method", width: 100, align: "center" as const, render: (r: RumResourceRow) => h(NTag, { size: "small", bordered: false }, () => r.method) },
  { title: t("rum.detail.resources.host"), subtitle: t("rum.detail.resources.hostSub"), key: "urlHost", width: 200, ellipsis: { tooltip: true } },
  { title: t("rum.detail.resources.path"), subtitle: t("rum.detail.resources.pathSub"), key: "urlPath", width: 260, ellipsis: { tooltip: true } },
  { title: t("rum.detail.resources.status"), subtitle: t("rum.detail.resources.statusSub"), key: "statusCode", width: 110, align: "center" as const, render: (r: RumResourceRow) => h(NTag, { size: "small", type: r.statusCode >= 500 ? "error" : r.statusCode >= 400 ? "warning" : "success", bordered: false }, () => String(r.statusCode)) },
  { title: t("rum.detail.resources.duration"), subtitle: t("rum.detail.resources.durationSub"), key: "durationMs", width: 120, align: "center" as const, render: (r: RumResourceRow) => h("span", { class: "mono" }, formatDuration(r.durationMs)) },
  { title: t("rum.detail.resources.time"), subtitle: t("rum.detail.resources.timeSub"), key: "timestamp", width: 190, render: (r: RumResourceRow) => timeCell(r.timestamp) },
]);
const resourceScrollX = 100 + 200 + 260 + 110 + 120 + 190;
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('rum.detail.title', { id: sessionId })"
      :subtitle="t('rum.detail.subtitle')"
      icon="carbon:user-profile"
    >
      <template #actions>
        <TfoButton variant="ghost" size="sm" @click="router.push('/signals/rum/sessions')">
          <template #icon-left><TfoIcon icon="carbon:arrow-left" /></template>
          {{ t("rum.detail.back") }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard v-for="(card, i) in cards" :key="i" v-bind="card" />
    </div>

    <TfoSectionCard :title="t('rum.detail.views.title')" icon="carbon:view">
      <TfoDataTable
        :columns="viewColumns"
        :data="session?.views ?? []"
        :loading="loading"
        :row-key="(row: RumViewRow) => row.viewId"
        :scroll-x="viewScrollX"
        show-count
        :count-label="t('rum.detail.views.countLabel')"
        searchable
        exportable
        export-filename="rum-session-views"
      />
    </TfoSectionCard>

    <TfoSectionCard :title="t('rum.detail.errors.title')" icon="carbon:warning-alt">
      <TfoDataTable
        :columns="errorColumns"
        :data="session?.errors ?? []"
        :loading="loading"
        :row-key="(row: RumErrorRow) => row.errorId"
        :scroll-x="errorScrollX"
        show-count
        :count-label="t('rum.detail.errors.countLabel')"
        searchable
        exportable
        export-filename="rum-session-errors"
      />
    </TfoSectionCard>

    <TfoSectionCard :title="t('rum.detail.resources.title')" icon="carbon:data-share">
      <TfoDataTable
        :columns="resourceColumns"
        :data="session?.resources ?? []"
        :loading="loading"
        :row-key="(row: RumResourceRow) => row.resourceId"
        :scroll-x="resourceScrollX"
        show-count
        :count-label="t('rum.detail.resources.countLabel')"
        searchable
        exportable
        export-filename="rum-session-resources"
      />
    </TfoSectionCard>
  </div>
</template>
