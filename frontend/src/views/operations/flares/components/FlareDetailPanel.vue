<script setup lang="ts">
// FlareDetailPanel — right-side drawer for a selected flare. Shows a 4-card
// stat strip (status / size / hostname / incident), a status banner, flare
// information + integrity/storage key-value tables, a lifecycle timeline, and
// the raw metadata JSON. The footer downloads the archive via the JWT-gated
// endpoint. Every value is real flare metadata — nothing fabricated.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoKeyValueColor,
  TfoSectionLabel,
  TfoHistoryTimelineEvents,
  TfoRawJsonSection,
  TfoButton,
  TfoIcon,
} from "@/platform";
import type { ColorKeyValueRow, TimelineEvent } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { formatTimestamp } from "@/utils/format";
import type { PublicFlare } from "@/api/flares";
import { isFlareLinked } from "@/api/flares";
import { formatFlareSize, FLARE_STATUS_COLOR } from "../useFlaresData";

const props = defineProps<{ flare: PublicFlare | null; downloading?: boolean }>();

const emit = defineEmits<{ download: [id: string] }>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";

function statusAccent(status: PublicFlare["status"]): Accent {
  if (status === "scanned") return "success";
  if (status === "quarantined") return "error";
  return "info";
}
function statusBannerClass(status: PublicFlare["status"]): string {
  if (status === "scanned") return "banner-success";
  if (status === "quarantined") return "banner-error";
  return "banner-info";
}
function statusLabel(status: PublicFlare["status"]): string {
  if (status === "scanned") return t("operations.flares.status.scanned");
  if (status === "quarantined") return t("operations.flares.status.quarantined");
  return t("operations.flares.status.received");
}

const detailStats = computed(() => {
  const f = props.flare;
  if (!f) return [];
  return [
    { icon: "carbon:status-change", accent: statusAccent(f.status), valueColor: FLARE_STATUS_COLOR[f.status], label: t("operations.flares.table.status.title"), value: statusLabel(f.status) },
    { icon: "carbon:data-vis-1", accent: "info" as Accent, valueColor: "#3b82f6", label: t("operations.flares.table.size.title"), value: formatFlareSize(f.sizeBytes) },
    { icon: "carbon:bare-metal-server", accent: "primary" as Accent, valueColor: "#8b5cf6", label: t("operations.flares.table.host.title"), value: f.hostname },
    { icon: "carbon:link", accent: (isFlareLinked(f) ? "warning" : "default") as Accent, valueColor: isFlareLinked(f) ? "#f59e0b" : "#94a3b8", label: t("operations.flares.detail.incident"), value: f.incidentRef || t("operations.flares.unlinked") },
  ];
});

const infoItems = computed<ColorKeyValueRow[]>(() => {
  const f = props.flare;
  if (!f) return [];
  const items: ColorKeyValueRow[] = [
    { key: t("operations.flares.detail.id"), value: f.id, icon: "carbon:fingerprint", iconColor: "#6366f1", mono: true },
    { key: t("operations.flares.detail.filename"), value: f.filename, icon: "carbon:document", iconColor: "#06b6d4", mono: true },
    { key: t("operations.flares.table.host.title"), value: f.hostname, icon: "carbon:bare-metal-server", iconColor: "#8b5cf6" },
    { key: t("operations.flares.table.status.title"), value: statusLabel(f.status), icon: "carbon:status-change", iconColor: FLARE_STATUS_COLOR[f.status], valueColor: FLARE_STATUS_COLOR[f.status] },
    { key: t("operations.flares.detail.incident"), value: f.incidentRef || t("operations.flares.unlinked"), icon: "carbon:link", iconColor: isFlareLinked(f) ? "#f59e0b" : "#94a3b8" },
  ];
  if (f.incidentId) {
    items.push({ key: t("operations.flares.detail.incidentId"), value: f.incidentId, icon: "carbon:warning", iconColor: "#ef4444", mono: true });
  }
  items.push({ key: t("operations.flares.detail.received"), value: formatTimestamp(new Date(f.createdAt).getTime()), icon: "carbon:time", iconColor: "#94a3b8" });
  return items;
});

// Plain record for the raw-JSON dump (TfoRawJsonSection expects a Record).
const rawJson = computed<Record<string, unknown>>(() => ({ ...(props.flare ?? {}) }));

const integrityItems = computed<ColorKeyValueRow[]>(() => {
  const f = props.flare;
  if (!f) return [];
  return [
    { key: t("operations.flares.detail.sha256"), value: f.sha256, icon: "carbon:password", iconColor: "#8b5cf6", mono: true },
    { key: t("operations.flares.table.size.title"), value: formatFlareSize(f.sizeBytes), icon: "carbon:data-vis-1", iconColor: "#3b82f6", mono: true },
    { key: t("operations.flares.detail.storage"), value: t("operations.flares.detail.storageValue"), icon: "carbon:data-base", iconColor: "#22c55e" },
  ];
});

const lifecycleEvents = computed<TimelineEvent[]>(() => {
  const f = props.flare;
  if (!f) return [];
  const events: TimelineEvent[] = [
    { timestamp: new Date(f.createdAt).toISOString(), type: "info", message: t("operations.flares.events.received", { host: f.hostname }) },
  ];
  if (f.status === "scanned") events.push({ timestamp: new Date(f.createdAt).toISOString(), type: "success", message: t("operations.flares.events.scanned") });
  else if (f.status === "quarantined") events.push({ timestamp: new Date(f.createdAt).toISOString(), type: "error", message: t("operations.flares.events.quarantined") });
  return events;
});

function closeDetail() {
  layoutStore.toggleDetailPanel(false);
}
</script>

<template>
  <TfoDetailPanel
    :title="t('operations.flares.detail.title')"
    icon="carbon:data-vis-1"
  >
    <template
      v-if="flare"
      #stats
    >
      <TfoStatCard
        v-for="(s, i) in detailStats"
        :key="i"
        v-bind="s"
        size="small"
      />
    </template>
    <template
      v-if="flare"
      #default
    >
      <!-- Status banner -->
      <div
        class="status-banner"
        :class="statusBannerClass(flare.status)"
      >
        <TfoIcon icon="carbon:data-vis-1" />
        <span><strong>{{ statusLabel(flare.status) }}</strong> — {{ flare.hostname }}</span>
      </div>

      <!-- Flare Information -->
      <div class="detail-section">
        <TfoKeyValueColor
          :title="t('operations.flares.detail.information')"
          icon="carbon:information"
          :rows="infoItems"
        />
      </div>

      <!-- Integrity & Storage -->
      <div class="detail-section">
        <TfoKeyValueColor
          :title="t('operations.flares.detail.integrity')"
          icon="carbon:security"
          :rows="integrityItems"
        />
      </div>

      <!-- Lifecycle timeline -->
      <div class="detail-section">
        <TfoSectionLabel
          :label="t('operations.flares.detail.lifecycle')"
          icon="carbon:history"
        />
        <TfoHistoryTimelineEvents
          :events="lifecycleEvents"
          :title="t('operations.flares.detail.lifecycle')"
        />
      </div>

      <!-- Raw metadata JSON -->
      <TfoRawJsonSection
        :data="rawJson"
        :label="t('operations.flares.detail.rawJson')"
        :title="t('operations.flares.detail.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>
    <template
      v-if="flare"
      #foot
    >
      <div class="tfo-modal-footer">
        <TfoButton
          variant="primary"
          size="sm"
          :loading="props.downloading"
          @click="emit('download', flare.id)"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:download" :size="14" />
          </template>
          {{ t('operations.flares.actions.download') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="closeDetail"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" :size="14" />
          </template>
          {{ t('operations.flares.actions.close') }}
        </TfoButton>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/operations/flares/FlareDetailPanel.scss"></style>
