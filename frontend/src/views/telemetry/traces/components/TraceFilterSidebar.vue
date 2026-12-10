<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSearchPanel, TfoSelect } from "@/platform";
import {
  NButton,
  NInput,
  NInputNumber,
  NTag,
  NDivider,
  NForm,
  NFormItem,
} from "naive-ui";
import { useTracesStore } from "@/store";
import type {
  TraceFilterState,
  ServiceWithCount,
  ServiceOperation,
} from "@/types";

const { t } = useI18n();
const tracesStore = useTracesStore();

const props = defineProps<{
  servicesWithCount: ServiceWithCount[];
  operations: ServiceOperation[];
  filterState: TraceFilterState;
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: "update:filterState", value: TraceFilterState): void;
  (e: "find-traces"): void;
  (e: "service-change", service: string | null): void;
}>();

const tagKey = ref("");
const tagValue = ref("");

// Lookback options matching Jaeger UI
const lookbackOptions = computed(() => [
  { label: t("telemetry.traces.filter.lastHour"), value: "1h" },
  { label: t("telemetry.traces.filter.last2Hours"), value: "2h" },
  { label: t("telemetry.traces.filter.last3Hours"), value: "3h" },
  { label: t("telemetry.traces.filter.last6Hours"), value: "6h" },
  { label: t("telemetry.traces.filter.last12Hours"), value: "12h" },
  { label: t("telemetry.traces.filter.last24Hours"), value: "24h" },
  { label: t("telemetry.traces.filter.last2Days"), value: "2d" },
  { label: t("telemetry.traces.filter.last7Days"), value: "7d" },
]);

// Service options with count badges
const serviceOptions = computed(() =>
  props.servicesWithCount.map((s) => ({
    label: `${s.name} (${s.traceCount})`,
    value: s.name,
  })),
);

// Operation options based on selected service
const operationOptions = computed(() =>
  props.operations.map((op) => ({
    label: op.operation,
    value: op.operation,
  })),
);

// Tags as array for display
const tagList = computed(() =>
  Object.entries(props.filterState.tags).map(([key, value]) => ({
    key,
    value,
    display: `${key}=${value}`,
  })),
);

function handleServiceChange(value: string | null) {
  emit("update:filterState", {
    ...props.filterState,
    service: value,
    operation: null,
  });
  emit("service-change", value);
}

function handleOperationChange(value: string | null) {
  emit("update:filterState", { ...props.filterState, operation: value });
}

function handleLookbackChange(value: string) {
  emit("update:filterState", { ...props.filterState, lookback: value });
}

function handleMinDurationChange(value: number | null) {
  emit("update:filterState", { ...props.filterState, minDuration: value });
}

function handleMaxDurationChange(value: number | null) {
  emit("update:filterState", { ...props.filterState, maxDuration: value });
}

function handleLimitChange(value: number | null) {
  emit("update:filterState", { ...props.filterState, limit: value || 20 });
}

function addTag() {
  if (tagKey.value && tagValue.value) {
    const newTags = {
      ...props.filterState.tags,
      [tagKey.value]: tagValue.value,
    };
    emit("update:filterState", { ...props.filterState, tags: newTags });
    tagKey.value = "";
    tagValue.value = "";
  }
}

function removeTag(key: string) {
  const { [key]: _, ...rest } = props.filterState.tags;
  emit("update:filterState", { ...props.filterState, tags: rest });
}

function handleFindTraces() {
  emit("find-traces");
}

function clearFilters() {
  emit("update:filterState", {
    service: null,
    operation: null,
    tags: {},
    lookback: "1h",
    minDuration: null,
    maxDuration: null,
    limit: 20,
  });
}
</script>

<template>
  <TfoSearchPanel
    :title="t('common.search')"
    icon="search"
    :collapsed="tracesStore.filterSidebarCollapsed"
    @update:collapsed="tracesStore.toggleFilterSidebar"
    @clear="clearFilters"
  >
    <div class="trace-filter-form">
      <NForm label-placement="top" :show-feedback="false">
        <NFormItem :label="t('telemetry.traces.fields.service')">
          <TfoSelect
            :value="filterState.service"
            :options="serviceOptions"
            :placeholder="t('telemetry.traces.filter.selectService')"
            clearable
            filterable
            @update:value="handleServiceChange"
          />
        </NFormItem>

        <NFormItem :label="t('telemetry.traces.fields.operation')">
          <TfoSelect
            :value="filterState.operation"
            :options="operationOptions"
            :placeholder="t('telemetry.traces.filter.allOperations')"
            clearable
            filterable
            :disabled="!filterState.service"
            @update:value="handleOperationChange"
          />
        </NFormItem>

        <NFormItem :label="t('telemetry.traces.filter.tags')">
          <div class="tags-input-row">
            <NInput
              v-model:value="tagKey"
              :placeholder="t('telemetry.traces.filter.tagKey')"
              size="small"
              style="flex: 1"
            />
            <span class="tag-equals">=</span>
            <NInput
              v-model:value="tagValue"
              :placeholder="t('telemetry.traces.filter.tagValue')"
              size="small"
              style="flex: 1"
              @keyup.enter="addTag"
            />
            <NButton
              size="small"
              type="primary"
              :disabled="!tagKey || !tagValue"
              @click="addTag"
            >
              <template #icon>
                <TfoIcon icon="add" />
              </template>
            </NButton>
          </div>
          <div
            v-if="tagList.length > 0"
            class="tags-list"
          >
            <NTag
              v-for="tag in tagList"
              :key="tag.key"
              size="small"
              closable
              @close="removeTag(tag.key)"
            >
              {{ tag.display }}
            </NTag>
          </div>
        </NFormItem>

        <NDivider style="margin: 8px 0" />

        <NFormItem :label="t('telemetry.traces.filter.lookback')">
          <TfoSelect
            :value="filterState.lookback"
            :options="lookbackOptions"
            @update:value="handleLookbackChange"
          />
        </NFormItem>

        <NFormItem :label="t('telemetry.traces.filter.minDuration')">
          <NInputNumber
            :value="filterState.minDuration"
            :placeholder="t('telemetry.traces.filter.minDurationPlaceholder')"
            clearable
            :min="0"
            style="width: 100%"
            @update:value="handleMinDurationChange"
          />
        </NFormItem>

        <NFormItem :label="t('telemetry.traces.filter.maxDuration')">
          <NInputNumber
            :value="filterState.maxDuration"
            :placeholder="t('telemetry.traces.filter.maxDurationPlaceholder')"
            clearable
            :min="0"
            style="width: 100%"
            @update:value="handleMaxDurationChange"
          />
        </NFormItem>

        <NFormItem :label="t('telemetry.traces.filter.limitResults')">
          <NInputNumber
            :value="filterState.limit"
            :min="1"
            :max="1000"
            style="width: 100%"
            @update:value="handleLimitChange"
          />
        </NFormItem>
      </NForm>
    </div>

    <template #footer>
      <NButton
        type="primary"
        block
        :loading="loading"
        @click="handleFindTraces"
      >
        <template #icon>
          <TfoIcon icon="search" />
        </template>
        {{ t('telemetry.traces.filter.findTraces') }}
      </NButton>
    </template>
  </TfoSearchPanel>
</template>
