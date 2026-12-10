<script setup lang="ts">
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NCode, NDivider } from "naive-ui";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { TfoKeyValueColor, TfoButton, TfoIcon, type ColorKeyValueRow } from "@/platform";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useLayoutStore } from "@/platform/stores/layout";

const props = defineProps<{
  show: boolean;
  fingerprint: string | null;
  queryKind: string | null;
  totalCount: number | null;
  avgDurationMs: number | null;
  p95DurationMs: number | null;
  totalReadRows: number | null;
  sampleQuery: string | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.show) emit("update:show", false); });

function formatNum(n: number | null): string {
  if (n === null) return "-";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const statisticsRows = computed<ColorKeyValueRow[]>(() => [
  { key: t('monitoring.database.clickhouse.queryDetail.totalCount'), value: formatNum(props.totalCount), icon: "carbon:counter", iconColor: "#6366f1", mono: true },
  { key: t('monitoring.database.clickhouse.queryDetail.avgDuration'), value: props.avgDurationMs !== null ? `${props.avgDurationMs.toFixed(1)}ms` : '-', icon: "carbon:time", iconColor: "#0ea5e9", mono: true },
  { key: t('monitoring.database.clickhouse.queryDetail.p95Duration'), value: props.p95DurationMs !== null ? `${props.p95DurationMs.toFixed(1)}ms` : '-', icon: "carbon:chart-histogram", iconColor: "#f59e0b", mono: true },
  { key: t('monitoring.database.clickhouse.queries.columns.readRows'), value: formatNum(props.totalReadRows), icon: "carbon:data-table", iconColor: "#14b8a6", mono: true },
  { key: t('monitoring.database.clickhouse.queries.queryKind'), value: props.queryKind || '-', icon: "carbon:tag", iconColor: "#8b5cf6", valueColor: props.queryKind ? "#8b5cf6" : undefined },
]);

// ── KPI strip (Card Stat Panel small — 2×2 = 4 cards) from real selected-query data ──
const kpiCards = computed(() => [
  { label: t('monitoring.database.clickhouse.queryDetail.totalCount'), value: formatNum(props.totalCount), icon: "carbon:counter", valueColor: "#6366f1" },
  { label: t('monitoring.database.clickhouse.queryDetail.avgDuration'), value: props.avgDurationMs !== null ? `${props.avgDurationMs.toFixed(1)}ms` : '-', icon: "carbon:time", valueColor: "#0ea5e9" },
  { label: t('monitoring.database.clickhouse.queryDetail.p95Duration'), value: props.p95DurationMs !== null ? `${props.p95DurationMs.toFixed(1)}ms` : '-', icon: "carbon:chart-histogram", valueColor: "#f59e0b" },
  { label: t('monitoring.database.clickhouse.queries.columns.readRows'), value: formatNum(props.totalReadRows), icon: "carbon:data-table", valueColor: "#14b8a6" },
]);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.database.clickhouse.queryDetail.title')"
  >
    <!-- KPI strip: 4 small stat cards → 2×2 (real selected-query data) -->
    <template
      v-if="fingerprint"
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

    <template v-if="fingerprint">
      <n-divider title-placement="left">
        {{ t('monitoring.database.clickhouse.queryDetail.fingerprint') }}
      </n-divider>
      <n-code
        :code="fingerprint"
        language="sql"
        word-wrap
        style="font-size: 13px"
      />

      <TfoKeyValueColor
        :title="t('monitoring.database.clickhouse.queryDetail.statistics')"
        icon="carbon:chart-line"
        :rows="statisticsRows"
      />

      <template v-if="sampleQuery">
        <n-divider title-placement="left">
          {{ t('monitoring.database.clickhouse.queryDetail.sampleQuery') }}
        </n-divider>
        <n-code
          :code="sampleQuery"
          language="sql"
          word-wrap
          style="font-size: 12px"
        />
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
