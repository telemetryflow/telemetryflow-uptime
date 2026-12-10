<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoLoader from "@/platform/components/loader/TfoLoader.vue";
import TfoEmptyState from "@/platform/components/empty-state/TfoEmptyState.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoKeyValueTable from "@/platform/components/tables/TfoKeyValueTable.vue";
import { useLogsStore, useAppStore } from "@/store";
import type { LogRecord } from "@/types";
import { levelColors } from "@/utils";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import dayjs from "dayjs";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const logsStore = useLogsStore();
const appStore = useAppStore();

const logId = computed(() => route.params.id as string);
const loading = ref(true);
const logRecord = ref<LogRecord | null>(null);

function formatTimestamp(ts: number): string {
  return dayjs(ts).format("YYYY-MM-DD HH:mm:ss");
}

function getSeverityDescription(num: number): string {
  if (num <= 4) return "TRACE";
  if (num <= 8) return "DEBUG";
  if (num <= 12) return "INFO";
  if (num <= 16) return "WARN";
  if (num <= 20) return "ERROR";
  return "FATAL";
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text);
}

function navigateToTrace(traceId: string) {
  router.push(`/traces/${traceId}`);
}

function goBack() {
  router.push("/logs");
}

// Extract epoch ms from IDs like "log-1784128031162-4".
function parseTimestampFromId(id: string): number | null {
  const m = id.match(/log-(\d+)-\d+/)
  return m ? parseInt(m[1], 10) : null
}

async function fetchLogById(id: string) {
  loading.value = true;
  try {
    // Try the in-memory store first (navigation from the list page).
    const cached = logsStore.logs.find((l) => l.id === id);
    if (cached) {
      logRecord.value = cached;
      return;
    }

    // On direct load / page refresh, derive a narrow time window from the log
    // ID timestamp so the specific log is always included in the fetch.
    const tsFromId = parseTimestampFromId(id)
    const windowMs = 2 * 60 * 1000 // ±2 minutes
    const start = tsFromId ? tsFromId - windowMs : appStore.globalTimeRange.start
    const end   = tsFromId ? tsFromId + windowMs : appStore.globalTimeRange.end

    await logsStore.fetchLogs({ start, end });
    logRecord.value = logsStore.logs.find((l) => l.id === id) || null;
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await fetchLogById(logId.value);
});

watch(logId, async (newId) => {
  await fetchLogById(newId);
});

const logStats = computed(() => {
  if (!logRecord.value) return null;
  return {
    service: logRecord.value.resource?.["service.name"] || "-",
    level: logRecord.value.severityText.toUpperCase(),
    hasTrace: !!logRecord.value.traceId,
    attributeCount: Object.keys(logRecord.value.attributes || {}).length,
  };
});

function toStr(v: unknown): string {
  if (v === null || v === undefined) return "-";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

const timestampRows = computed(() => {
  if (!logRecord.value) return [];
  return [
    { key: t("telemetry.logs.detail.rowTimestamp"),         value: formatTimestamp(logRecord.value.timestamp),         type: "date" },
    { key: t("telemetry.logs.detail.rowObservedTimestamp"), value: formatTimestamp(logRecord.value.observedTimestamp), type: "date" },
  ];
});

const severityRows = computed(() => {
  if (!logRecord.value) return [];
  return [
    { key: t("telemetry.logs.detail.rowSeverityText"),   value: logRecord.value.severityText.toUpperCase(),                            type: "string" },
    { key: t("telemetry.logs.detail.rowSeverityNumber"), value: `${logRecord.value.severityNumber} (${getSeverityDescription(logRecord.value.severityNumber)})`, type: "number" },
  ];
});

const traceRows = computed(() => {
  if (!logRecord.value) return [];
  const rows = [];
  if (logRecord.value.traceId)           rows.push({ key: t("telemetry.logs.detail.rowTraceId"),    value: logRecord.value.traceId,               type: "string" });
  if (logRecord.value.spanId)            rows.push({ key: t("telemetry.logs.detail.rowSpanId"),     value: logRecord.value.spanId,                type: "string" });
  if (logRecord.value.traceFlags != null) rows.push({ key: t("telemetry.logs.detail.rowTraceFlags"), value: toStr(logRecord.value.traceFlags),    type: "number" });
  return rows;
});

const resourceRows = computed(() => {
  if (!logRecord.value?.resource) return [];
  return Object.entries(logRecord.value.resource).map(([k, v]) => ({ key: k, value: toStr(v), type: "string" }));
});

const attributeRows = computed(() => {
  if (!logRecord.value?.attributes) return [];
  return Object.entries(logRecord.value.attributes).map(([k, v]) => ({ key: k, value: toStr(v), type: "string" }));
});
</script>

<template>
  <div class="log-detail-page">
    <TfoPageHeader :title="logId">
      <template #subtitle>
        <div
          v-if="logRecord"
          class="log-meta"
        >
          <n-tag
            :style="{
              backgroundColor: levelColors[logRecord.severityText]?.bg,
              color: levelColors[logRecord.severityText]?.color,
              fontWeight: '700',
            }"
            size="small"
          >
            {{ logRecord.severityText.toUpperCase() }}
          </n-tag>
          <n-tag
            type="info"
            size="small"
          >
            {{ logRecord.resource?.["service.name"] || "-" }}
          </n-tag>
        </div>
      </template>
      <template #actions>
        <TfoButton
          variant="ghost"
          @click="goBack"
        >
          <template #icon-left>
            <TfoIcon icon="arrow-left" />
          </template>
          {{ t('telemetry.logs.detail.backToLogs') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoLoader
      v-if="loading"
      :text="t('telemetry.logs.detail.loadingLog')"
    />
    <TfoEmptyState
      v-else-if="!logRecord"
      icon="document"
      :title="t('telemetry.logs.detail.notFound')"
    />

    <template v-else>
      <div
        v-if="logStats"
        class="grid grid--stats"
      >
        <TfoStatCard
          icon="application"
          accent="primary"
          :label="t('telemetry.logs.detail.service')"
          :value="logStats.service"
        />
        <TfoStatCard
          icon="warning-alt"
          accent="warning"
          :label="t('telemetry.logs.detail.severity')"
          :value="logStats.level"
          :value-color="levelColors[logRecord.severityText]?.color"
        />
        <TfoStatCard
          icon="flow"
          accent="info"
          :label="t('telemetry.logs.detail.hasTrace')"
          :value="logStats.hasTrace ? t('telemetry.logs.detail.yes') : t('telemetry.logs.detail.no')"
        />
        <TfoStatCard
          icon="tag-group"
          accent="success"
          :label="t('telemetry.logs.detail.attributes')"
          :value="logStats.attributeCount"
        />
      </div>

      <TfoCard :title="t('telemetry.logs.detail.logDetail')" icon="document">
        <div class="log-detail">
          <div
            class="status-banner"
            :class="logRecord.severityText"
          >
            <TfoIcon
              :icon="
                logRecord.severityText === 'error' ||
                  logRecord.severityText === 'fatal'
                  ? 'warning-alt-filled'
                  : 'information'
              "
            />
            <span><strong>[ {{ logRecord.severityText.toUpperCase() }} ] --
              {{ logRecord.resource["service.name"] || "-" }}
            </strong></span>
          </div>

          <TfoKeyValueTable
            :title="t('telemetry.logs.detail.timestampInfo')"
            icon="carbon:time"
            :rows="timestampRows"
            :copyable="true"
            class="detail-section"
          />

          <TfoKeyValueTable
            :title="t('telemetry.logs.detail.severity')"
            icon="carbon:warning-alt"
            :rows="severityRows"
            class="detail-section"
          />

          <div class="detail-section log-body-section">
            <div class="log-body-head">
              <TfoIcon icon="text-align-left" class="log-body-head__icon" />
              <span>{{ t('telemetry.logs.detail.logBody') }}</span>
            </div>
            <div class="log-body-content">
              <span v-if="logRecord.body">{{ logRecord.body }}</span>
              <span
                v-else
                class="log-body-empty"
              >—</span>
            </div>
          </div>

          <TfoKeyValueTable
            v-if="traceRows.length > 0"
            :title="t('telemetry.logs.detail.traceContext')"
            icon="carbon:flow"
            :rows="traceRows"
            :copyable="true"
            class="detail-section"
          />

          <TfoKeyValueTable
            v-if="resourceRows.length > 0"
            :title="t('telemetry.logs.detail.resourceAttributes')"
            icon="carbon:cube"
            :rows="resourceRows"
            :copyable="true"
            class="detail-section"
          />

          <TfoKeyValueTable
            v-if="attributeRows.length > 0"
            :title="t('telemetry.logs.detail.logAttributes')"
            icon="carbon:tag-group"
            :rows="attributeRows"
            :copyable="true"
            class="detail-section"
          />

          <TfoRawJsonSection
            :data="logRecord"
            :label="t('telemetry.logs.detail.rawJson')"
            :title="t('telemetry.logs.detail.viewRawJson')"
            icon="code"
            :default-open="false"
            class="detail-section"
          />
        </div>
      </TfoCard>

      <div class="page-actions">
        <TfoButton variant="secondary" @click="goBack">
          <template #icon-left>
            <TfoIcon icon="arrow-left" />
          </template>
          {{ t('telemetry.logs.detail.backToLogs') }}
        </TfoButton>
        <TfoButton
          v-if="logRecord?.traceId"
          variant="primary"
          @click="navigateToTrace(logRecord.traceId!)"
        >
          <template #icon-left>
            <TfoIcon icon="flow" />
          </template>
          {{ t('telemetry.logs.detail.viewRelatedTrace') }}
        </TfoButton>
      </div>
    </template>
  </div>
</template>
