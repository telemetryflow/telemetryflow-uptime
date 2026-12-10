<script setup lang="ts">
// TfoSeverityChip — shared severity indicator: a colored dot + capitalized
// label (critical / warning / info). Single source of severity colors lives in
// @/utils/severity. Used in incident/event/alert surfaces (tables, detail panels).
import { computed } from "vue";
import type { AlertSeverity } from "@/types";
import { severityColor } from "@/utils/severity";

interface Props {
  severity: AlertSeverity | string;
  /** Hide the text label and show the dot only (compact contexts). */
  dotOnly?: boolean;
}
const props = withDefaults(defineProps<Props>(), { dotOnly: false });

const color = computed(() => severityColor(props.severity));
</script>

<template>
  <span class="tfo-severity-chip">
    <span class="tfo-severity-chip__dot" :style="{ background: color }" />
    <span v-if="!dotOnly" class="tfo-severity-chip__label">{{ severity }}</span>
  </span>
</template>

<style scoped src="@/platform/styles/components/_tfo-severity-chip.scss"></style>
