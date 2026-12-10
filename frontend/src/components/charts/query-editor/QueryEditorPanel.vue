<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import QueryEditorRow from "./QueryEditorRow.vue";
import type { QueryRowState } from "@/composables/useQueryPanel";
import type { QueryTemplate, SignalSource } from "@/utils/query-templates";

interface Props {
  rows: QueryRowState[];
  loading?: boolean;
  collapsed?: boolean;
  templateSuggestions?: QueryTemplate[];
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  collapsed: true,
  templateSuggestions: () => [],
});

const emit = defineEmits<{
  (e: "update:collapsed", value: boolean): void;
  (e: "update-query", index: number, text: string): void;
  (e: "update-type", index: number, type: SignalSource): void;
  (e: "update-dialect", index: number, dialect: "tfql" | "promql"): void;
  (e: "update-legend", index: number, legend: string): void;
  (e: "toggle-query", index: number): void;
  (e: "run-query", index: number): void;
  (e: "run-all"): void;
  (e: "add-query"): void;
  (e: "remove-query", index: number): void;
  (e: "duplicate-query", index: number): void;
  (e: "select-template", index: number, templateId: string): void;
}>();

const enabledCount = computed(() => props.rows.filter((r) => r.enabled).length);
const totalCount = computed(() => props.rows.length);

function toggleCollapse() {
  emit("update:collapsed", !props.collapsed);
}
</script>

<template>
  <div
    :class="{ collapsed }"
    style="border-top:1px solid var(--border-subtle);background:var(--bg-secondary,rgba(0,0,0,0.02));border-radius:0 0 8px 8px"
  >
    <!-- Toggle Bar -->
    <div
      style="display:flex;align-items:center;justify-content:space-between;padding:6px 12px;cursor:pointer;user-select:none;min-height:36px"
      @click="toggleCollapse"
    >
      <div style="display:flex;align-items:center;gap:6px">
        <Icon
          :icon="collapsed ? 'carbon:chevron-right' : 'carbon:chevron-down'"
          :width="14"
          style="color:var(--text-muted,#9ca3af)"
        />
        <span style="font-size:12px;font-weight:500;color:var(--text-muted,#9ca3af);letter-spacing:0.3px">
          Queries ({{ enabledCount }}/{{ totalCount }})
        </span>
      </div>

      <div style="display:flex;align-items:center;gap:8px" @click.stop>
        <button
          v-if="!collapsed"
          :disabled="loading"
          style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;font-size:12px;font-weight:500;border:1px solid var(--border-subtle);border-radius:4px;background:var(--bg-card);color:var(--text-primary);cursor:pointer"
          @click="$emit('run-all')"
        >
          <Icon icon="carbon:play-filled-alt" :width="12" />
          Run All
        </button>
      </div>
    </div>

    <!-- Expandable Content -->
    <div
      v-show="!collapsed"
      style="padding:8px 12px 12px"
    >
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:8px">
          <QueryEditorRow
            v-for="(row, index) in rows"
            :key="row.label"
            :label="row.label"
            :color="row.color"
            :query="row.query"
            :query-type="row.queryType"
            :dialect="row.dialect"
            :legend="row.legend"
            :legend-format="row.legendFormat"
            :series-key="row.seriesKey"
            :enabled="row.enabled"
            :loading="row.loading"
            :error="row.error"
            :template-suggestions="templateSuggestions"
            @update:query="(v) => $emit('update-query', index, v)"
            @update:query-type="(v) => $emit('update-type', index, v)"
            @update:dialect="(v) => $emit('update-dialect', index, v)"
            @update:legend="(v) => $emit('update-legend', index, v)"
            @toggle="$emit('toggle-query', index)"
            @run="$emit('run-query', index)"
            @remove="$emit('remove-query', index)"
            @duplicate="$emit('duplicate-query', index)"
            @select-template="(tid) => $emit('select-template', index, tid)"
          />
        </div>

        <button
          style="width:100%;padding:6px 12px;font-size:12px;font-weight:500;border:1px dashed var(--border-subtle);border-radius:4px;background:transparent;color:var(--text-muted,#9ca3af);cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;opacity:0.8"
          @click="$emit('add-query')"
        >
          <Icon icon="carbon:add" :width="14" />
          Add Query
        </button>
    </div>
  </div>
</template>
