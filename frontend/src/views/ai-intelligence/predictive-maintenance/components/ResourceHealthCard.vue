<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NTag } from "naive-ui";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import HealthScoreGauge from "./HealthScoreGauge.vue";
import type { HealthScore, HealthStatus } from "@/types/ai-intelligence";

const props = defineProps<{
  healthScore: HealthScore;
}>();

const { t } = useI18n();

const iconMap: Record<string, string> = {
  cpu: "carbon:cpu",
  memory: "carbon:chip",
  disk: "carbon:data-base",
  network: "carbon:network-4",
  pod: "carbon:cloud-service-management",
  node: "carbon:enterprise",
};

const score = computed(() => Math.round(props.healthScore.avgHealthScore));
const status = computed<HealthStatus>(() => {
  const s = score.value;
  if (s >= 80) return "healthy";
  if (s >= 60) return "warning";
  if (s >= 40) return "degrading";
  if (s >= 20) return "critical";
  return "failing";
});

function statusType(s: HealthStatus): "success" | "warning" | "error" | "default" {
  const map: Record<string, "success" | "warning" | "error" | "default"> = {
    healthy: "success",
    warning: "warning",
    degrading: "warning",
    critical: "error",
    failing: "error",
  };
  return map[s] ?? "default";
}
</script>

<template>
  <TfoCard class="resource-health-card">
    <div class="card-content">
      <div class="card-left">
        <TfoIcon
          :icon="iconMap[healthScore.resourceType] ?? 'carbon:unknown'"
          :size="24"
          class="resource-icon"
        />
        <div class="resource-info">
          <div class="resource-name">
            {{ healthScore.resourceIdentifier }}
          </div>
          <NTag
            size="tiny"
            type="info"
          >
            {{ healthScore.resourceType }}
          </NTag>
        </div>
      </div>
      <div class="card-right">
        <HealthScoreGauge
          :score="score"
          :status="status"
          size="small"
        />
      </div>
    </div>
    <div class="card-footer">
      <div class="footer-stat">
        <span class="footer-label">{{ t('aiIntelligence.predictive.resourceCard.min') }}</span>
        <span class="footer-value">{{ Math.round(healthScore.minHealthScore) }}</span>
      </div>
      <div class="footer-stat">
        <span class="footer-label">{{ t('aiIntelligence.predictive.resourceCard.max') }}</span>
        <span class="footer-value">{{ Math.round(healthScore.maxHealthScore) }}</span>
      </div>
      <div class="footer-stat">
        <span class="footer-label">{{ t('aiIntelligence.predictive.resourceCard.status') }}</span>
        <NTag
          :type="statusType(status)"
          size="tiny"
        >
          {{ status }}
        </NTag>
      </div>
      <div class="footer-stat">
        <span class="footer-label">{{ t('aiIntelligence.predictive.resourceCard.predictions') }}</span>
        <span class="footer-value">{{ healthScore.predictionCount }}</span>
      </div>
    </div>
  </TfoCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/predictive-maintenance/components/ResourceHealthCard.scss"></style>
