<script setup lang="ts">
import { computed } from "vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";

const props = defineProps<{
  status: string;
  size?: "small" | "medium" | "large";
}>();

const statusConfig: Record<string, { variant: string; color: string }> = {
  online: { variant: "success", color: "#18a058" },
  offline: { variant: "danger", color: "#d03050" },
  degraded: { variant: "warning", color: "#f0a020" },
  unknown: { variant: "default", color: "#8b8b8b" },
  maintenance: { variant: "primary", color: "#2080f0" },
  // postgresql module status names
  healthy: { variant: "success", color: "#18a058" },
  unreachable: { variant: "danger", color: "#d03050" },
};

const config = computed(
  () => statusConfig[props.status] ?? statusConfig.unknown,
);
const tagSize = computed(() =>
  props.size === "large"
    ? "medium"
    : props.size === "small"
      ? "small"
      : "small",
);
</script>

<template>
  <TfoBadge
    :variant="config.variant as any"
    :size="tagSize"
  >
    {{ status }}
  </TfoBadge>
</template>
