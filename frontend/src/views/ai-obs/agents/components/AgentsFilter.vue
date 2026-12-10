<script setup lang="ts">
/**
 * AgentsFilter — status / kind / source selects + free-text search for the
 * Agent Registry page. Uses the global TfoFilterSection with the standard
 * Apply + Refresh #actions buttons.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoSelect, TfoButton, TfoIcon } from "@/platform";
import {
  AGENT_STATUS_OPTIONS,
  AGENT_KIND_OPTIONS,
  AGENT_SOURCE_OPTIONS,
  type AgentsFilterState,
} from "../useAiObsAgentsData";

const { t } = useI18n();

const props = defineProps<{
  filterState: AgentsFilterState;
}>();

const emit = defineEmits<{
  "update:filter": [next: Partial<AgentsFilterState>];
  apply: [];
  refresh: [];
}>();

const statusOptions = computed(() =>
  AGENT_STATUS_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
const kindOptions = computed(() =>
  AGENT_KIND_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
const sourceOptions = computed(() =>
  AGENT_SOURCE_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
</script>

<template>
  <TfoFilterSection :title="t('aiObsAgents.filter.title')" icon="filter">
    <template #actions>
      <TfoButton variant="primary" size="sm" @click="emit('apply')">
        <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
        {{ t("common.apply") }}
      </TfoButton>
      <TfoButton variant="ghost" size="sm" @click="emit('refresh')">
        <template #icon-left><TfoIcon icon="carbon:restart" /></template>
        {{ t("common.refresh") }}
      </TfoButton>
    </template>
    <div class="filter-row">
      <NInput
        :value="props.filterState.search"
        :placeholder="t('aiObsAgents.filter.searchPlaceholder')"
        clearable
        @update:value="(v: string) => emit('update:filter', { search: v || '' })"
      />
      <TfoSelect
        :value="props.filterState.status"
        :options="statusOptions"
        @update:value="(v: string) => emit('update:filter', { status: v })"
      />
      <TfoSelect
        :value="props.filterState.agentKind"
        :options="kindOptions"
        @update:value="(v: string) => emit('update:filter', { agentKind: v })"
      />
      <TfoSelect
        :value="props.filterState.source"
        :options="sourceOptions"
        @update:value="(v: string) => emit('update:filter', { source: v })"
      />
    </div>
  </TfoFilterSection>
</template>
