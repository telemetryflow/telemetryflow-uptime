<script setup lang="ts">
/**
 * WidgetQueryEditor — multi-query ("Series Queries") editor for a dashboard
 * widget. Each row has a signal-type selector, a dialect selector, a query
 * expression, and a legend/series label. Used by the Add-Widget flow and the
 * Widget Properties panel. Fully TFO-component + i18n.
 */
import { useI18n } from "vue-i18n";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoSelect from "@/platform/components/inputs/TfoSelect.vue";
import TfoTextInput from "@/platform/components/inputs/TfoTextInput.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { WidgetQuery } from "@/types/dashboard";
import type { SignalSource } from "@/utils/query-templates";
import {
  QUERY_DIALECT_OPTIONS,
  QUERY_TYPE_OPTIONS,
} from "@/utils/dashboard-widget";
import { QUERY_LABELS, LABEL_COLORS } from "@/composables/useQueryPanel";

const { t } = useI18n();

const queries = defineModel<WidgetQuery[]>("queries", { default: () => [] });

const dialectOptions = computed(() =>
  QUERY_DIALECT_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
const typeOptions = computed(() =>
  QUERY_TYPE_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);

function queryLabel(index: number): string {
  return QUERY_LABELS[index] ?? String.fromCharCode(65 + index);
}
function queryColor(index: number): string {
  return LABEL_COLORS[index % LABEL_COLORS.length];
}

function addQuery() {
  queries.value = [
    ...queries.value,
    { type: "metric", query: "", dialect: "tfql", enabled: true },
  ];
}

function removeQuery(index: number) {
  queries.value = queries.value.filter((_, i) => i !== index);
}

function updateField<K extends keyof WidgetQuery>(
  index: number,
  key: K,
  value: WidgetQuery[K],
) {
  queries.value = queries.value.map((q, i) =>
    i === index ? { ...q, [key]: value } : q,
  );
}
</script>

<template>
  <div class="widget-query-editor">
    <div
      v-for="(query, index) in queries"
      :key="index"
      class="wqe-row"
      :style="{ borderColor: queryColor(index) }"
    >
      <div class="wqe-row__head">
        <span
          class="wqe-badge"
          :style="{ backgroundColor: queryColor(index) }"
        >{{ queryLabel(index) }}</span>
        <TfoSelect
          class="wqe-select"
          :value="query.type"
          :options="typeOptions"
          size="small"
          @update:value="(v: SignalSource) => updateField(index, 'type', v)"
        />
        <TfoSelect
          class="wqe-select"
          :value="query.dialect ?? 'tfql'"
          :options="dialectOptions"
          size="small"
          @update:value="(v: 'tfql' | 'promql') => updateField(index, 'dialect', v)"
        />
        <TfoButton
          variant="ghost"
          size="sm"
          :disabled="queries.length <= 1"
          :aria-label="t('dashboards.queryEditor.removeQuery')"
          @click="removeQuery(index)"
        >
          <template #icon>
            <TfoIcon icon="carbon:trash-can" />
          </template>
        </TfoButton>
      </div>

      <TfoTextInput
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 5 }"
        :value="query.query"
        :placeholder="t('dashboards.queryEditor.queryPlaceholder')"
        @update:value="(v: string) => updateField(index, 'query', v)"
      />

      <TfoTextInput
        class="wqe-legend"
        :value="query.legend ?? ''"
        :placeholder="t('dashboards.queryEditor.legendPlaceholder')"
        @update:value="(v: string) => updateField(index, 'legend', v)"
      />
    </div>

    <div
      v-if="queries.length === 0"
      class="wqe-empty"
    >
      {{ t("dashboards.queryEditor.empty") }}
    </div>

    <TfoButton
      variant="secondary"
      size="sm"
      class="wqe-add"
      @click="addQuery"
    >
      <template #icon>
        <TfoIcon icon="carbon:add" />
      </template>
      {{ t("dashboards.queryEditor.addQuery") }}
    </TfoButton>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/components/dashboards/widget-query-editor.scss"></style>
