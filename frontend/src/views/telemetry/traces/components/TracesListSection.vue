<script setup lang="ts">
/**
 * TracesListSection.vue
 *
 * The "Traces" card: header actions (count + view-mode toggle), loading /
 * empty states, and the two list presentations (by grouping / by snapshot).
 *
 * Owns the local `traceViewMode` ref ('grouping' | 'snapshot'). Receives
 * the trace list + loading flag from the orchestrator and emits a unified
 * `trace-click` event carrying the traceId so the orchestrator can route
 * (the underlying TracesByGrouping emits a TraceSummary while
 * TracesBySnapshot emits a traceId string — both are normalized here).
 */
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoCard, TfoSpinner, TfoEmptyState } from "@/platform";
import { TracesByGrouping, TracesBySnapshot } from "./";
import { formatNumber } from "@/utils/format";
import type { TraceSummary } from "@/types";

defineProps<{
  traces: TraceSummary[];
  loading: boolean;
  filteredCount: number;
}>();

const emit = defineEmits<{
  (e: "trace-click", traceId: string): void;
}>();

const { t } = useI18n();
const traceViewMode = ref<"grouping" | "snapshot">("grouping");
</script>

<template>
  <TfoCard
    :title="t('telemetry.traces.title')"
    icon="flow"
    class="traces-list-card"
  >
    <template #actions>
      <div class="tfo-inline-actions">
        <n-tag
          size="small"
          type="info"
          :bordered="true"
        >
          {{ t('telemetry.traces.tracesCount', { n: formatNumber(filteredCount) }) }}
        </n-tag>
        <n-radio-group
          v-model:value="traceViewMode"
          size="small"
        >
          <n-radio-button value="grouping">
            {{ t('telemetry.traces.byGrouping') }}
          </n-radio-button>
          <n-radio-button value="snapshot">
            {{ t('telemetry.traces.bySnapshotTime') }}
          </n-radio-button>
        </n-radio-group>
      </div>
    </template>

    <TfoSpinner
      v-if="loading && traces.length === 0"
      :label="t('common.loading')"
    />

    <TfoEmptyState
      v-else-if="filteredCount === 0"
      icon="flow"
      :title="t('telemetry.traces.noTraces')"
      :body="t('telemetry.traces.noTracesDesc')"
    />

    <template v-else>
      <TracesByGrouping
        v-if="traceViewMode === 'grouping'"
        :traces="traces"
        :loading="loading"
        @trace-click="(trace: TraceSummary) => emit('trace-click', trace.traceId)"
      />
      <TracesBySnapshot
        v-if="traceViewMode === 'snapshot'"
        :traces="traces"
        :loading="loading"
        @trace-click="(traceId: string) => emit('trace-click', traceId)"
      />
    </template>
  </TfoCard>
</template>
