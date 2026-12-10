<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTooltip } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useLogsStore } from "@/store";
import type { ParsedFilter } from "@/types";

const { t } = useI18n();
const logsStore = useLogsStore();

const filters = computed(() => logsStore.parsedFilters);

function getOperatorLabel(operator: string): string {
  switch (operator) {
    case ":":
      return "=";
    case ":*":
      return "~";
    case ">":
      return ">";
    case "<":
      return "<";
    case ">=":
      return ">=";
    case "<=":
      return "<=";
    case "exists":
      return "exists";
    default:
      return operator;
  }
}

function handleRemove(filter: ParsedFilter) {
  logsStore.removeFilter(filter.id);
}

function handleToggleNegation(filter: ParsedFilter) {
  logsStore.toggleFilterNegation(filter.id);
}

function handleTogglePin(filter: ParsedFilter) {
  logsStore.toggleFilterPin(filter.id);
}

function handleClearAll() {
  logsStore.clearAllFilters();
}

function getFilterDisplayValue(filter: ParsedFilter): string {
  if (filter.operator === "exists") {
    return "exists";
  }
  return String(filter.value);
}

/** Color palette per field category */
const FIELD_COLORS: Record<string, { bg: string; border: string; hoverBg: string; hoverBorder: string }> = {
  level:    { bg: "rgba(34,197,94,0.12)",  border: "rgba(34,197,94,0.35)",  hoverBg: "rgba(34,197,94,0.2)",  hoverBorder: "rgba(34,197,94,0.55)" },
  severity: { bg: "rgba(34,197,94,0.12)",  border: "rgba(34,197,94,0.35)",  hoverBg: "rgba(34,197,94,0.2)",  hoverBorder: "rgba(34,197,94,0.55)" },
  service:  { bg: "rgba(6,182,212,0.12)",  border: "rgba(6,182,212,0.35)",  hoverBg: "rgba(6,182,212,0.2)",  hoverBorder: "rgba(6,182,212,0.55)" },
  source:   { bg: "rgba(139,92,246,0.12)", border: "rgba(139,92,246,0.35)", hoverBg: "rgba(139,92,246,0.2)", hoverBorder: "rgba(139,92,246,0.55)" },
  host:     { bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.35)", hoverBg: "rgba(245,158,11,0.2)", hoverBorder: "rgba(245,158,11,0.55)" },
  trace_id: { bg: "rgba(99,102,241,0.12)", border: "rgba(99,102,241,0.35)", hoverBg: "rgba(99,102,241,0.2)", hoverBorder: "rgba(99,102,241,0.55)" },
  span_id:  { bg: "rgba(99,102,241,0.12)", border: "rgba(99,102,241,0.35)", hoverBg: "rgba(99,102,241,0.2)", hoverBorder: "rgba(99,102,241,0.55)" },
  message:  { bg: "rgba(236,72,153,0.12)", border: "rgba(236,72,153,0.35)", hoverBg: "rgba(236,72,153,0.2)", hoverBorder: "rgba(236,72,153,0.55)" },
  body:     { bg: "rgba(236,72,153,0.12)", border: "rgba(236,72,153,0.35)", hoverBg: "rgba(236,72,153,0.2)", hoverBorder: "rgba(236,72,153,0.55)" },
};

const DEFAULT_COLOR = { bg: "rgba(59,130,246,0.12)", border: "rgba(59,130,246,0.35)", hoverBg: "rgba(59,130,246,0.2)", hoverBorder: "rgba(59,130,246,0.55)" };

function getFieldColor(field: string) {
  const key = field.toLowerCase().replace(/[.-]/g, "_");
  // Match partial keys: "service.name" → "service", "resource.source" → "source"
  for (const [k, v] of Object.entries(FIELD_COLORS)) {
    if (key === k || key.includes(k)) return v;
  }
  return DEFAULT_COLOR;
}

function pillStyle(filter: ParsedFilter) {
  if (filter.negated) return {}; // negated uses CSS class
  const c = getFieldColor(filter.field);
  return {
    background: c.bg,
    borderColor: c.border,
    "--pill-hover-bg": c.hoverBg,
    "--pill-hover-border": c.hoverBorder,
  };
}
</script>

<template>
  <div
    v-if="filters.length > 0"
    class="filter-pills"
  >
    <div class="pills-label">
      <TfoIcon icon="filter" />
      <span>{{ t('telemetry.logs.filters.activeFilters') }}</span>
    </div>

    <TransitionGroup
      name="pill"
      tag="div"
      class="pills-container"
    >
      <div
        v-for="filter in filters"
        :key="filter.id"
        class="filter-pill"
        :class="{ negated: filter.negated, pinned: filter.pinned }"
        :style="pillStyle(filter)"
      >
        <!-- Pin indicator -->
        <n-tooltip v-if="filter.pinned">
          <template #trigger>
            <TfoIcon
              icon="pin-filled"
              class="pin-icon"
            />
          </template>
          {{ t('telemetry.logs.filters.pinnedTooltip') }}
        </n-tooltip>

        <!-- Negation toggle -->
        <n-tooltip>
          <template #trigger>
            <button
              class="negation-btn"
              @click="handleToggleNegation(filter)"
            >
              {{ filter.negated ? "NOT" : "" }}
            </button>
          </template>
          {{ filter.negated ? t('telemetry.logs.filters.removeNegation') : t('telemetry.logs.filters.addNegation') }}
        </n-tooltip>

        <!-- Filter content -->
        <span class="filter-field">{{ filter.field }}</span>
        <span class="filter-operator">{{
          getOperatorLabel(filter.operator)
        }}</span>
        <span class="filter-value">{{ getFilterDisplayValue(filter) }}</span>

        <!-- Actions -->
        <div class="pill-actions">
          <n-tooltip>
            <template #trigger>
              <button
                class="action-btn"
                @click="handleTogglePin(filter)"
              >
                <TfoIcon
                  :icon="filter.pinned ? 'pin-filled' : 'pin'"
                />
              </button>
            </template>
            {{ filter.pinned ? t('telemetry.logs.filters.unpin') : t('telemetry.logs.filters.pin') }}
          </n-tooltip>

          <button
            class="action-btn remove"
            @click="handleRemove(filter)"
          >
            <TfoIcon icon="close" />
          </button>
        </div>
      </div>
    </TransitionGroup>

    <n-button
      v-if="filters.length > 1"
      size="tiny"
      quaternary
      class="clear-all-btn"
      @click="handleClearAll"
    >
      <template #icon>
        <TfoIcon icon="trash-can" />
      </template>
      {{ t('telemetry.logs.filters.clearAll') }}
    </n-button>
  </div>
</template>
