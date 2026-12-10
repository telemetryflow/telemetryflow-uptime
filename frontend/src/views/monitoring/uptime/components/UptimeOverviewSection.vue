<script setup lang="ts">
/**
 * UptimeOverviewSection — Datadog-class overview strip for the Uptime page.
 *
 * Renders (top→bottom):
 *  1. TfoSeverityBanner  — only when a monitor is down/degraded
 *  2. grid--2            — availability TfoHealthDonut + slowest-monitors TfoTopListCard
 *
 * Purely presentational: all data arrives via props from useUptimeOverview.
 */
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSeverityBanner, TfoHealthDonut, TfoTopListCard, TfoSectionCard } from "@/platform";
import type { HealthSegment } from "@/platform/components/charts/TfoHealthDonut.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import type { UptimeBannerState } from "../composables/useUptimeOverview";

withDefaults(
  defineProps<{
    banner: UptimeBannerState;
    hasIssues: boolean;
    healthSegments: HealthSegment[];
    slowestMonitors: TopListItem[];
    loading?: boolean;
  }>(),
  { loading: false },
);

const emit = defineEmits<{ "select-slow": [item: TopListItem, index: number] }>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <div class="uptime-overview">
    <TfoSectionCard
      :title="t('monitoring.uptime.overview.sectionTitle')"
      icon="carbon:meter"
      v-model:collapsed="collapsed"
    >
      <TfoSeverityBanner
        v-if="hasIssues"
        :severity="banner.severity"
        :title="banner.title"
        :description="banner.description"
        :count="banner.count"
        style="margin-bottom: 12px"
      />
      <div class="grid grid--2">
        <TfoHealthDonut
          :title="t('monitoring.uptime.overview.availability')"
          icon="carbon:meter"
          :total-label="t('monitoring.uptime.overview.monitors')"
          :segments="healthSegments"
          :loading="loading"
        />
        <TfoTopListCard
          :title="t('monitoring.uptime.overview.slowestMonitors')"
          icon="carbon:meter-alt"
          :items="slowestMonitors"
          :loading="loading"
          :max-visible-rows="5"
          :empty-text="t('monitoring.uptime.overview.noResponseData')"
          @item-click="(item, index) => emit('select-slow', item, index)"
        />
      </div>
    </TfoSectionCard>
  </div>
</template>
