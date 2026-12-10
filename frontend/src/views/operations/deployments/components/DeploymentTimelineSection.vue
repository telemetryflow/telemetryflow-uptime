<script setup lang="ts">
/**
 * DeploymentTimelineSection — the status-transition timeline for one deployment,
 * grouped in a TfoSectionCard. Uses the global events-timeline pattern
 * (`.tfo-events-container` + n-timeline) with an empty-state fallback.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTimeline, NTimelineItem } from "naive-ui";
import { TfoSectionCard, TfoIcon } from "@/platform";
import type {
  DeploymentTimelineEntry,
  DeploymentStatus,
} from "@/api/deployment-tracking";

const props = defineProps<{
  entries: DeploymentTimelineEntry[];
  loading: boolean;
}>();

const { t } = useI18n();

const TIMELINE_TYPE: Record<
  DeploymentStatus,
  "success" | "error" | "warning" | "info" | "default"
> = {
  queued: "default",
  running: "info",
  success: "success",
  failed: "error",
  rolled_back: "warning",
};

function formatTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

const ordered = computed(() =>
  [...props.entries].sort((a, b) => a.eventTime.localeCompare(b.eventTime)),
);
</script>

<template>
  <TfoSectionCard
    :title="t('operations.deployments.detail.timelineTitle')"
    icon="carbon:event-schedule"
  >
    <div class="tfo-events-container">
      <NTimeline v-if="ordered.length > 0">
        <NTimelineItem
          v-for="(entry, idx) in ordered"
          :key="idx"
          :type="TIMELINE_TYPE[entry.status]"
          :title="t(`operations.deployments.status.${entry.status}`)"
          :time="formatTime(entry.eventTime)"
        >
          {{ entry.service }} · {{ entry.version }}
          <template v-if="entry.commitRef">· {{ entry.commitRef }}</template>
        </NTimelineItem>
      </NTimeline>
      <div v-else class="tfo-no-events">
        <TfoIcon icon="carbon:event-schedule" />
        <span>{{ t('operations.deployments.detail.timelineEmpty') }}</span>
      </div>
    </div>
  </TfoSectionCard>
</template>
