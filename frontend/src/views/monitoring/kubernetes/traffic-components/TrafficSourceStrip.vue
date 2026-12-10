<script setup lang="ts">
// TrafficSourceStrip — "Active Traffic Source" info strip.
// Shows detected eBPF/mesh sources (Hubble / Caretta / Istio) as badges, and a
// recommendation banner when no active source is detected.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NAlert } from "naive-ui";
import { TfoSectionCard, TfoBadge, TfoIcon, TfoEmptyState } from "@/platform";
import type { TrafficSources } from "@/api/kubernetes-traffic";

const props = defineProps<{
  sources: TrafficSources | null;
  hasActiveSource: boolean;
}>();

const { t } = useI18n();

// Genuine no-data (or a failed fetch) yields a null / fully-empty sources
// object. Rather than a near-blank card, show a proper empty state so the
// "Active Traffic Source" section always communicates structure + status.
const hasSourceContent = computed(() => {
  const s = props.sources;
  if (!s) return false;
  return (
    s.detected.length > 0 ||
    s.notDetected.length > 0 ||
    !!s.recommended ||
    (s.active ?? "") !== ""
  );
});

const statusVariant = (
  status: string,
): "success" | "warning" | "info" | "default" => {
  const s = status.toLowerCase();
  if (s === "active") return "success";
  if (s === "degraded") return "warning";
  if (s === "installed") return "info";
  return "default";
};
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.traffic.sourceStripTitle')"
    icon="carbon:satellite-radar"
    accent="primary"
  >
    <TfoEmptyState
      v-if="!hasSourceContent"
      icon="carbon:satellite-radar"
      :title="t('monitoring.kubernetes.traffic.sourceNoneDetected')"
      :body="t('monitoring.kubernetes.traffic.subtitle')"
    />

    <div v-else-if="props.sources" class="flex flex-col gap-3">
      <!-- Detected sources -->
      <div class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1 text-xs opacity-70">
          <TfoIcon icon="carbon:checkmark-outline" />
          {{ t('monitoring.kubernetes.traffic.sourceDetected') }}
        </span>
        <template v-if="props.sources.detected.length">
          <TfoBadge
            v-for="d in props.sources.detected"
            :key="d.name"
            :variant="statusVariant(d.status)"
            icon="carbon:satellite"
          >
            {{ d.name }} · {{ d.version }}<template v-if="d.native"> · eBPF</template>
          </TfoBadge>
        </template>
        <span v-else class="text-xs opacity-60">
          {{ t('monitoring.kubernetes.traffic.sourceNoneDetected') }}
        </span>
      </div>

      <!-- Not detected -->
      <div v-if="props.sources.notDetected.length" class="flex flex-wrap items-center gap-2">
        <span class="inline-flex items-center gap-1 text-xs opacity-70">
          <TfoIcon icon="carbon:subtract-alt" />
          {{ t('monitoring.kubernetes.traffic.sourceNotDetected') }}
        </span>
        <TfoBadge
          v-for="n in props.sources.notDetected"
          :key="n.name"
          variant="default"
        >
          {{ n.name }}
        </TfoBadge>
      </div>

      <!-- Recommendation banner when no active source -->
      <NAlert
        v-if="!props.hasActiveSource && props.sources.recommended"
        type="info"
        :title="t('monitoring.kubernetes.traffic.recommendTitle', { name: props.sources.recommended.name })"
      >
        <div class="mb-2">{{ props.sources.recommended.reason }}</div>
        <code class="font-mono text-xs px-2 py-1 rounded bg-black/20">{{ props.sources.recommended.installCommand }}</code>
      </NAlert>
    </div>
  </TfoSectionCard>
</template>
