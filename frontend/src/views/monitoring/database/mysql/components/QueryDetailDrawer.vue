<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  NTag,
  NSpace,
  NCode,
  NDivider,
  NCollapse,
  NCollapseItem,
  NAlert,
  NText,
  NSpin,
} from "naive-ui";
import { TfoIcon, TfoKeyValueColor, TfoButton, type ColorKeyValueRow } from '@/platform'
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import type { QueryDigest } from "@/types/db-monitoring-mysql";
import { formatDateTime } from "@/utils/format";
import { dbMonitoringMysqlApi } from "@/api/db-monitoring-mysql";
import EnhancedSlowQueryDetail from "./EnhancedSlowQueryDetail.vue";

const props = defineProps<{
  show: boolean;
  digest: QueryDigest | null;
  instanceId: string;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.show) emit("update:show", false); });

const loadingExplain = ref(false);
const explainPlan = ref<any>(null);

function formatUs(us: number): string {
  if (us < 1000) return `${us.toFixed(0)}us`;
  if (us < 1000000) return `${(us / 1000).toFixed(1)}ms`;
  return `${(us / 1000000).toFixed(2)}s`;
}

function formatNum(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

async function runExplain() {
  if (!props.digest || !props.instanceId) return;
  loadingExplain.value = true;
  try {
    explainPlan.value =
      (await (dbMonitoringMysqlApi as any).executeExplain?.(
        props.instanceId,
        props.digest.digest,
      )) ?? null;
    if (!explainPlan.value) {
      explainPlan.value = { note: t("monitoring.database.mysql.queryDrawer.explainMock") };
    }
  } catch {
    explainPlan.value = { error: t("monitoring.database.mysql.queryDrawer.explainError") };
  } finally {
    loadingExplain.value = false;
  }
}

watch(
  () => props.show,
  (val) => {
    if (!val) explainPlan.value = null;
  },
);

const statisticsRows = computed<ColorKeyValueRow[]>(() => {
  const d = props.digest;
  if (!d) return [];
  return [
    { key: t('monitoring.database.mysql.queries.calls'), value: formatNum(d.calls), icon: "carbon:report", iconColor: "#6366f1", mono: true },
    { key: t('monitoring.database.mysql.queryDrawer.avgLatency'), value: formatUs(d.avgTimeUs), icon: "carbon:time", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.database.mysql.queryDrawer.maxLatency'), value: formatUs(d.maxTimeUs), icon: "carbon:stopwatch", iconColor: "#f59e0b", mono: true },
    { key: t('monitoring.database.mysql.queryDrawer.rowsSent'), value: formatNum(d.rowsSent), icon: "carbon:data-view", iconColor: "#14b8a6", mono: true },
    { key: t('monitoring.database.mysql.queries.rowsExamined'), value: formatNum(d.rowsExamined), icon: "carbon:data-table", iconColor: "#8b5cf6", mono: true },
    { key: t('monitoring.database.mysql.queryDrawer.rowsAffected'), value: formatNum(d.rowsAffected), icon: "carbon:edit", iconColor: "#ec4899", mono: true },
  ];
});

// ── KPI strip (Card Stat Panel small — 2×2 = 4 cards) from real selected digest ──
const kpiCards = computed(() => {
  const d = props.digest;
  if (!d) return [];
  return [
    { label: t('monitoring.database.mysql.queries.calls'), value: formatNum(d.calls), icon: "carbon:report", valueColor: "#6366f1" },
    { label: t('monitoring.database.mysql.queryDrawer.avgLatency'), value: formatUs(d.avgTimeUs), icon: "carbon:time", valueColor: "#0ea5e9" },
    { label: t('monitoring.database.mysql.queryDrawer.maxLatency'), value: formatUs(d.maxTimeUs), icon: "carbon:stopwatch", valueColor: "#f59e0b" },
    { label: t('monitoring.database.mysql.queries.rowsExamined'), value: formatNum(d.rowsExamined), icon: "carbon:data-table", valueColor: "#8b5cf6" },
  ];
});

const detailsRows = computed<ColorKeyValueRow[]>(() => {
  const d = props.digest;
  if (!d) return [];
  return [
    { key: t('monitoring.database.mysql.queries.schema'), value: d.schemaName, icon: "carbon:data-base", iconColor: "#0ea5e9" },
    { key: t('monitoring.database.mysql.queryDrawer.digest'), value: d.digest, icon: "carbon:fingerprint-recognition", iconColor: "#8b5cf6", mono: true },
    { key: t('monitoring.database.mysql.queryDrawer.firstSeen'), value: formatDateTime(d.firstSeen), icon: "carbon:calendar", iconColor: "#14b8a6", mono: true },
    { key: t('monitoring.database.shared.lastSeen'), value: formatDateTime(d.lastSeen), icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.database.mysql.queryDrawer.title')"
  >
    <!-- KPI strip: 4 small stat cards → 2×2 (real selected digest) -->
    <template
      v-if="digest"
      #stats
    >
      <TfoStatCard
        v-for="c in kpiCards"
        :key="c.label"
        size="small"
        :label="c.label"
        :value="c.value"
        :icon="c.icon"
        :value-color="c.valueColor"
      />
    </template>

    <template v-if="digest">
      <n-divider title-placement="left">
        {{ t('monitoring.database.mysql.queryDrawer.fingerprint') }}
      </n-divider>
      <n-code
        :code="digest.digestText"
        language="sql"
        word-wrap
        style="font-size: 13px"
      />

      <TfoKeyValueColor
        :title="t('monitoring.database.mysql.queryDrawer.statistics')"
        icon="carbon:chart-line"
        :rows="statisticsRows"
      />

      <TfoKeyValueColor
        :title="t('monitoring.database.mysql.queryDrawer.details')"
        icon="carbon:information"
        :rows="detailsRows"
      />

      <n-space style="margin-top: 12px">
        <n-tag
          v-if="digest.noIndexUsed"
          type="warning"
          size="small"
        >
          <template #icon>
            <TfoIcon icon="carbon:warning-alt" />
          </template>
          {{ t('monitoring.database.mysql.queryDrawer.noIndexUsed') }}
        </n-tag>
        <n-tag
          v-if="digest.tmpDiskTables > 0"
          type="error"
          size="small"
        >
          <template #icon>
            <TfoIcon icon="carbon:warning-filled" />
          </template>
          {{ t('monitoring.database.mysql.slowQueryDetail.tempDiskTables', { n: digest.tmpDiskTables }) }}
        </n-tag>
      </n-space>

      <n-divider title-placement="left">
        {{ t('monitoring.database.mysql.queryDrawer.explain') }}
      </n-divider>
      <TfoButton
        variant="secondary"
        :disabled="loadingExplain"
        style="margin-bottom: 8px"
        @click="runExplain"
      >
        <template #icon-left>
          <TfoIcon :icon="loadingExplain ? 'carbon:circle-dash' : 'carbon:play'" />
        </template>
        {{ t('monitoring.database.mysql.queryDrawer.runExplain') }}
      </TfoButton>
      <n-spin v-if="loadingExplain" />
      <n-code
        v-else-if="explainPlan"
        :code="JSON.stringify(explainPlan, null, 2)"
        language="json"
        word-wrap
        style="font-size: 12px"
      />

      <!-- Percona Extended Fields -->
      <template v-if="digest.bytesSent !== undefined || digest.bytesReceived !== undefined || digest.tmpTables !== undefined || digest.filesort !== undefined || digest.fullScan !== undefined || digest.fullJoin !== undefined || digest.qcHit !== undefined">
        <EnhancedSlowQueryDetail
          :bytes-sent="(digest as any).bytesSent"
          :bytes-received="(digest as any).bytesReceived"
          :tmp-tables="(digest as any).tmpTables"
          :tmp-disk-tables="(digest as any).tmpDiskTables"
          :filesort="(digest as any).filesort"
          :full-scan="(digest as any).fullScan"
          :full-join="(digest as any).fullJoin"
          :qc-hit="(digest as any).qcHit"
        />
      </template>

      <template v-if="digest.noIndexUsed">
        <n-divider title-placement="left">
          {{ t('monitoring.database.mysql.queryDrawer.recommendations') }}
        </n-divider>
        <n-alert
          type="warning"
          :title="t('monitoring.database.mysql.queryDrawer.missingIndex')"
          style="margin-bottom: 8px"
        >
          {{ t('monitoring.database.mysql.queryDrawer.missingIndexText') }}
        </n-alert>
      </template>
      <template v-if="digest.tmpDiskTables > 0">
        <n-alert
          type="error"
          :title="t('monitoring.database.mysql.queryDrawer.diskTempTables')"
          style="margin-bottom: 8px"
        >
          {{ t('monitoring.database.mysql.queryDrawer.diskTempTablesText') }}
        </n-alert>
      </template>
    </template>

    <!-- Standard footer — Close (TFO button standard) -->
    <template #foot>
      <TfoButton
        variant="ghost"
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
