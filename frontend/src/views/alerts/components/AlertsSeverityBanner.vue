<script setup lang="ts">
// AlertsSeverityBanner — top-of-page incident strip. Escalates its severity to
// match the highest active tier so the banner mirrors the current alert posture.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSeverityBanner, TfoButton } from "@/platform";

const props = defineProps<{
  criticalCount: number;
  warningCount: number;
}>();

const emit = defineEmits<{ "manage-rules": [] }>();

const { t } = useI18n();

const severity = computed<"critical" | "warning" | "success">(() => {
  if (props.criticalCount > 0) return "critical";
  if (props.warningCount > 0) return "warning";
  return "success";
});

const title = computed(() => {
  if (props.criticalCount > 0) return t("alerts.banner.criticalFiring", props.criticalCount);
  if (props.warningCount > 0) return t("alerts.banner.warningActive", props.warningCount);
  return t("alerts.banner.allClear");
});

const description = computed(() => {
  if (props.criticalCount > 0) return t("alerts.banner.criticalDesc");
  if (props.warningCount > 0) return t("alerts.banner.warningDesc");
  return t("alerts.banner.clearDesc");
});

const count = computed(() => props.criticalCount || props.warningCount || undefined);
</script>

<template>
  <TfoSeverityBanner
    :severity="severity"
    :title="title"
    :description="description"
    :count="count"
  >
    <template #actions>
      <TfoButton variant="ghost" size="sm" @click="emit('manage-rules')">{{ t('alerts.overview.actions.manageRules') }}</TfoButton>
    </template>
  </TfoSeverityBanner>
</template>
