<script setup lang="ts">
/**
 * ErrorRelatedSection — the "Related" panel: ≤ 2-click links from an error to its
 * trace (APM waterfall), related logs, the k8s pod / host, and the release. Only
 * links that have a real value are shown; nothing is fabricated.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoSectionCard, TfoIcon, TfoEmptyState } from "@/platform";
import type { ErrorEvent } from "@/api/error-tracking";

const props = defineProps<{ event: ErrorEvent | null }>();

const { t } = useI18n();
const router = useRouter();

interface RelatedLink {
  key: string;
  icon: string;
  label: string;
  value: string;
  go: () => void;
}

const links = computed<RelatedLink[]>(() => {
  const e = props.event;
  if (!e) return [];
  const out: RelatedLink[] = [];
  if (e.traceId) {
    out.push({
      key: "trace",
      icon: "carbon:chart-waterfall",
      label: t("monitoring.errorTracking.related.trace"),
      value: e.traceId.slice(0, 16) + "…",
      go: () => router.push(`/signals/apm/traces/waterfall/${encodeURIComponent(e.traceId as string)}`),
    });
    out.push({
      key: "logs",
      icon: "carbon:catalog",
      label: t("monitoring.errorTracking.related.logs"),
      value: t("monitoring.errorTracking.related.viewLogs"),
      go: () => router.push({ name: "Logs", query: { traceId: e.traceId as string } }),
    });
  }
  if (e.k8sPod) {
    out.push({
      key: "pod",
      icon: "carbon:cube",
      label: t("monitoring.errorTracking.related.pod"),
      value: e.k8sNamespace ? `${e.k8sNamespace}/${e.k8sPod}` : e.k8sPod,
      go: () => router.push("/signals/kubernetes/resource-topology"),
    });
  }
  if (e.host) {
    out.push({
      key: "host",
      icon: "carbon:bare-metal-server",
      label: t("monitoring.errorTracking.related.host"),
      value: e.host,
      go: () => router.push("/monitoring/infra"),
    });
  }
  if (e.release) {
    out.push({
      key: "release",
      icon: "carbon:tag",
      label: t("monitoring.errorTracking.related.release"),
      value: e.release,
      go: () => router.push("/operations/error-tracking"),
    });
  }
  return out;
});
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.errorTracking.related.title')"
    icon="carbon:link"
  >
    <div
      v-if="links.length"
      class="related-grid"
    >
      <button
        v-for="l in links"
        :key="l.key"
        type="button"
        class="related-card"
        @click="l.go"
      >
        <TfoIcon
          :icon="l.icon"
          class="related-card__icon"
        />
        <span class="related-card__label">{{ l.label }}</span>
        <span class="related-card__value">{{ l.value }}</span>
      </button>
    </div>
    <TfoEmptyState
      v-else
      icon="carbon:link"
      :title="t('monitoring.errorTracking.related.empty.title')"
      :description="t('monitoring.errorTracking.related.empty.description')"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/error-tracking/related.scss"></style>
