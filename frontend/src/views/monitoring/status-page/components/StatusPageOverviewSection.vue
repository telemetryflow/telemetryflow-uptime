<script setup lang="ts">
/**
 * StatusPageOverviewSection — Datadog-class overview strip for Status Pages.
 *
 *  1. TfoSeverityBanner — only when active incidents exist
 *  2. TfoSectionCard    — status-mix TfoHealthDonut + incident-leaders TfoTopListCard
 *
 * Purely presentational: data arrives via props from useStatusPageOverview.
 */
import { ref } from "vue";
import { TfoSeverityBanner, TfoHealthDonut, TfoTopListCard, TfoSectionCard } from "@/platform";
import type { HealthSegment } from "@/platform/components/charts/TfoHealthDonut.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import type { StatusPageBannerState } from "../composables/useStatusPageOverview";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

withDefaults(
  defineProps<{
    banner: StatusPageBannerState;
    hasIncidents: boolean;
    healthSegments: HealthSegment[];
    incidentLeaders: TopListItem[];
    loading?: boolean;
  }>(),
  { loading: false },
);

const emit = defineEmits<{ "select-page": [item: TopListItem, index: number] }>();

const collapsed = ref(false);
</script>

<template>
  <div class="status-page-overview">
    <TfoSectionCard
      :title="t('monitoring.statusPage.overviewSectionTitle')"
      icon="carbon:dashboard"
      v-model:collapsed="collapsed"
    >
      <TfoSeverityBanner
        v-if="hasIncidents"
        :severity="banner.severity"
        :title="banner.title"
        :description="banner.description"
        :count="banner.count"
        style="margin-bottom: 12px"
      />
      <div class="grid grid--2">
        <TfoHealthDonut
          :title="t('monitoring.statusPage.statusDistribution')"
          icon="carbon:dashboard"
          :total-label="t('monitoring.statusPage.pages')"
          :segments="healthSegments"
          :loading="loading"
        />
        <TfoTopListCard
          :title="t('monitoring.statusPage.pagesByActiveIncidents')"
          icon="carbon:warning-alt"
          :items="incidentLeaders"
          :loading="loading"
          :max-visible-rows="5"
          :empty-text="t('monitoring.statusPage.noActiveIncidents')"
          @item-click="(item, index) => emit('select-page', item, index)"
        />
      </div>
    </TfoSectionCard>
  </div>
</template>
