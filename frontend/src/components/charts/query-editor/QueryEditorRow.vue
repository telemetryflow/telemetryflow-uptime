<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import type { QueryTemplate, SignalSource } from "@/utils/query-templates";

interface Props {
  label: string;
  color: string;
  query: string;
  queryType: SignalSource;
  dialect: "tfql" | "promql";
  legend: string;
  legendFormat?: string;
  seriesKey?: string;
  enabled: boolean;
  loading: boolean;
  error: string | null;
  templateSuggestions?: QueryTemplate[];
}

const props = withDefaults(defineProps<Props>(), {
  templateSuggestions: () => [],
});

const emit = defineEmits<{
  (e: "update:query", value: string): void;
  (e: "update:queryType", value: SignalSource): void;
  (e: "update:dialect", value: "tfql" | "promql"): void;
  (e: "update:legend", value: string): void;
  (e: "toggle"): void;
  (e: "run"): void;
  (e: "remove"): void;
  (e: "duplicate"): void;
  (e: "select-template", templateId: string): void;
}>();

const queryTypeOptions = [
  { label: "Metric", value: "metric" as const },
  { label: "Log", value: "log" as const },
  { label: "Trace", value: "trace" as const },
];

const dialectOptions = [
  { label: "TFQL", value: "tfql" as const },
  { label: "PromQL", value: "promql" as const },
];

const templateOptions = computed(() =>
  props.templateSuggestions.map((t) => ({
    label: t.name,
    value: t.id,
    description: t.description,
  })),
);

const placeholderText = computed(() => {
  if (props.dialect === "promql") {
    return props.queryType === "metric"
      ? 'rate(http_requests_total{service_name="api-gateway"}[5m])'
      : 'count_over_time({service_name="api-gateway"}[5m])';
  }
  switch (props.queryType) {
    case "metric":
      return "FETCH metrics WHERE metric_name = 'http_requests_total' TIMERANGE LAST 1h AGGREGATE rate(value) INTERVAL 1m GROUP BY service_name";
    case "log":
      return "FETCH logs WHERE service_name = 'api-gateway' TIMERANGE LAST 1h AGGREGATE count(*) INTERVAL 5m GROUP BY severity_text";
    case "trace":
      return "FETCH traces WHERE service_name = 'api-gateway' TIMERANGE LAST 1h LIMIT 500";
    default:
      return "Enter query...";
  }
});

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    emit("run");
  }
}

function handleTemplateSelect(templateId: string) {
  emit("select-template", templateId);
}
</script>

<template>
  <div
    :style="{
      padding: '8px 10px',
      background: 'var(--bg-card)',
      border: '1.5px solid ' + (error ? '#ef4444' : (enabled ? color : 'var(--border-subtle)')),
      borderRadius: '6px',
      opacity: enabled ? '1' : '0.5',
    }"
  >
    <!-- Row Header: Label badge + controls -->
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:6px">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <n-tooltip>
          <template #trigger>
            <button
              :style="{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: '24px', height: '24px', borderRadius: '4px', border: 'none',
                color: '#fff', fontWeight: '700', fontSize: '12px', cursor: 'pointer', flexShrink: '0',
                backgroundColor: enabled ? color : 'var(--border-subtle)',
              }"
              @click="$emit('toggle')"
            >
              {{ label }}
            </button>
          </template>
          {{ enabled ? "Click to disable" : "Click to enable" }}
        </n-tooltip>

        <n-select
          :value="queryType"
          :options="queryTypeOptions"
          size="tiny"
          style="width: 90px"
          @update:value="(v: SignalSource) => $emit('update:queryType', v)"
        />

        <div style="display:flex;align-items:center;gap:1px;border:1px solid var(--border-subtle);border-radius:4px;overflow:hidden">
          <button
            v-for="d in dialectOptions"
            :key="d.value"
            :style="{ padding:'2px 8px', fontSize:'11px', fontWeight:'500', border:'none', cursor:'pointer', background: dialect === d.value ? 'var(--primary,#3b82f6)' : 'transparent', color: dialect === d.value ? '#fff' : 'var(--text-muted,#9ca3af)' }"
            @click="$emit('update:dialect', d.value)"
          >
            {{ d.label }}
          </button>
        </div>

        <n-dropdown
          v-if="templateOptions.length > 0"
          :options="templateOptions"
          trigger="click"
          @select="handleTemplateSelect"
        >
          <button style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;font-size:11px;font-weight:500;border:1px solid var(--border-subtle);border-radius:4px;background:transparent;color:var(--text-muted,#9ca3af);cursor:pointer">
            <Icon icon="carbon:template" :width="14" />
            Templates
          </button>
        </n-dropdown>
      </div>

      <div style="display:flex;align-items:center;gap:2px">
        <n-tooltip>
          <template #trigger>
            <button
              :disabled="loading"
              style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:none;background:transparent;border-radius:4px;cursor:pointer;color:var(--text-muted,#9ca3af)"
              @click="$emit('run')"
            >
              <Icon v-if="!loading" icon="carbon:play-filled-alt" :width="14" />
              <div v-else class="tfo-loader" style="width:12px;height:12px" />
            </button>
          </template>
          Run query (Ctrl+Enter)
        </n-tooltip>

        <n-tooltip>
          <template #trigger>
            <button
              style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:none;background:transparent;border-radius:4px;cursor:pointer;color:var(--text-muted,#9ca3af)"
              @click="$emit('duplicate')"
            >
              <Icon icon="carbon:copy" :width="14" />
            </button>
          </template>
          Duplicate query
        </n-tooltip>

        <n-tooltip>
          <template #trigger>
            <button
              style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:none;background:transparent;border-radius:4px;cursor:pointer;color:var(--text-muted,#9ca3af)"
              @click="$emit('remove')"
            >
              <Icon icon="carbon:trash-can" :width="14" />
            </button>
          </template>
          Remove query
        </n-tooltip>
      </div>
    </div>

    <!-- Query Textarea -->
    <div style="margin-bottom:6px">
      <n-input
        :value="query"
        type="textarea"
        :placeholder="placeholderText"
        :rows="2"
        :disabled="!enabled"
        @update:value="(v: string) => $emit('update:query', v)"
        @keydown="handleKeydown"
      />
    </div>

    <!-- Row Footer: Legend + status -->
    <div style="display:flex;align-items:center;justify-content:space-between">
      <div style="display:flex;align-items:center;gap:6px">
        <span style="font-size:11px;color:var(--text-muted,#9ca3af);white-space:nowrap">Legend:</span>
        <n-input
          :value="legend"
          size="tiny"
          :placeholder="legendFormat || 'auto ({{label}})'"
          style="width: 220px"
          :disabled="!enabled"
          @update:value="(v: string) => $emit('update:legend', v)"
        />
        <span
          v-if="seriesKey"
          style="display:inline-flex;align-items:center;gap:2px;font-size:10px;padding:1px 5px;border-radius:3px;background:rgba(59,130,246,0.08);color:var(--text-muted,#9ca3af);font-family:'SF Mono',Monaco,monospace;white-space:nowrap"
        >
          <Icon icon="carbon:tag" :width="10" :height="10" />
          {{ seriesKey }}
        </span>
      </div>

      <div style="display:flex;align-items:center;gap:4px">
        <div v-if="loading" class="tfo-loader" style="width:12px;height:12px" />
        <template v-else-if="error">
          <n-tooltip>
            <template #trigger>
              <Icon icon="carbon:warning-alt" :width="14" style="color:#ef4444" />
            </template>
            {{ error }}
          </n-tooltip>
        </template>
        <Icon v-else-if="query.trim()" icon="carbon:checkmark" :width="14" style="color:#22c55e" />
      </div>
    </div>
  </div>
</template>
