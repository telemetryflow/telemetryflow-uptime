<script setup lang="ts">
/**
 * AiObsFilter — filter controls for the LLM traces list. Uses the global
 * TfoFilterSection + TfoSelect (never hand-rolled markup).
 *
 * The "AI Models" select renders every model option (and the selected value) as
 * the global TfoModelLabel badge ([provider icon] model_name) — consistent with
 * the "Model Id" columns in every AI-Obs datatable. Provider is inferred from the
 * model id via providerFromModel (trace/catalog rows carry no provider field).
 */
import { computed, h, type VNodeChild } from "vue";
import { useI18n } from "vue-i18n";
import { NInput, type SelectOption } from "naive-ui";
import {
  TfoFilterSection,
  TfoSelect,
  TfoButton,
  TfoIcon,
  TfoModelLabel,
} from "@/platform";
import { providerFromModel } from "@/utils/modelProvider";
import type { AiObsFilterState } from "../useAiObsData";

const { t } = useI18n();

const props = defineProps<{
  filterState: AiObsFilterState;
  modelOptions: string[];
}>();

const emit = defineEmits<{
  "update:filter": [next: Partial<AiObsFilterState>];
  apply: [];
  refresh: [];
}>();

const statusOptions = computed(() => [
  { label: t("aiObs.filter.allStatus"), value: "" },
  { label: t("aiObs.status.ok"), value: "ok" },
  { label: t("aiObs.status.error"), value: "error" },
]);

const modelSelectOptions = computed<SelectOption[]>(() => [
  { label: t("aiObs.filter.allModels"), value: "" },
  ...props.modelOptions.map((m) => ({ label: m, value: m })),
]);

// Render each model option (dropdown) AND the selected value as the global
// TfoModelLabel badge; the "All Models" sentinel (empty value) stays plain text.
// Naive needs BOTH render-label (menu) and render-tag (selected) or the selected
// value falls back to text-only (see ProviderFormModal).
function renderModelOption(option: SelectOption): VNodeChild {
  const model = String(option.value ?? "");
  if (!model) return (option.label as string) ?? t("aiObs.filter.allModels");
  return h(TfoModelLabel, {
    model,
    provider: providerFromModel(model),
    size: 14,
  });
}
function renderModelTag({ option }: { option: SelectOption }): VNodeChild {
  return renderModelOption(option);
}
</script>

<template>
  <TfoFilterSection :title="t('aiObs.filter.title')" icon="filter">
    <template #actions>
      <TfoButton variant="primary" size="sm" @click="emit('apply')">
        <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
        {{ t('common.apply') }}
      </TfoButton>
      <TfoButton variant="ghost" size="sm" @click="emit('refresh')">
        <template #icon-left><TfoIcon icon="carbon:restart" /></template>
        {{ t('common.refresh') }}
      </TfoButton>
    </template>
    <div class="filter-row">
      <NInput
        :value="props.filterState.search"
        :placeholder="t('aiObs.filter.searchPlaceholder')"
        clearable
        @update:value="(v: string) => emit('update:filter', { search: v || '' })"
      />
      <TfoSelect
        :value="props.filterState.status"
        :options="statusOptions"
        @update:value="(v: string) => emit('update:filter', { status: v })"
      />
      <TfoSelect
        :value="props.filterState.model"
        :options="modelSelectOptions"
        filterable
        :render-label="renderModelOption"
        :render-tag="renderModelTag"
        @update:value="(v: string) => emit('update:filter', { model: v })"
      />
    </div>
  </TfoFilterSection>
</template>
