<script setup lang="ts">
// SLA report filters — device + date range + SLA target, then query.
// Uses the standard TFO Filter component (TfoFilterSection), directly after the
// stat-panel row (page standard).
import { useI18n } from "vue-i18n";
import { TfoFilterSection } from "@/platform";
import TfoSelect from "@/platform/components/inputs/TfoSelect.vue";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { SelectOption } from "naive-ui";

interface FormState {
  deviceId: string | null;
  from: string;
  to: string;
  slaTarget: number;
}

const props = defineProps<{
  form: FormState;
  deviceOptions: SelectOption[];
  canQuery: boolean;
  loading: boolean;
}>();

const emit = defineEmits<{ query: [] }>();

const { t } = useI18n();
</script>

<template>
  <TfoFilterSection
    :title="t('network.sla.filters.title')"
    icon="filter"
  >
    <template #actions>
      <TfoButton
        variant="primary"
        size="sm"
        :disabled="!props.canQuery || props.loading"
        :loading="props.loading"
        @click="emit('query')"
      >
        <template #icon-left><TfoIcon icon="carbon:chart-line" :size="16" /></template>
        {{ t('network.sla.filters.run') }}
      </TfoButton>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:bare-metal-server" /> {{ t('network.sla.filters.device') }}
        </label>
        <TfoSelect
          :value="props.form.deviceId"
          :options="props.deviceOptions"
          :placeholder="t('network.sla.filters.devicePlaceholder')"
          filterable
          clearable
          size="small"
          @update:value="(v: string) => (props.form.deviceId = v)"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:meter" /> {{ t('network.sla.filters.target') }}
        </label>
        <TfoInput
          type="number"
          :model-value="props.form.slaTarget"
          @update:model-value="(v: string) => (props.form.slaTarget = Number(v))"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:calendar" /> {{ t('network.sla.filters.from') }}
        </label>
        <TfoInput
          type="date"
          :model-value="props.form.from"
          @update:model-value="(v: string) => (props.form.from = v)"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:calendar" /> {{ t('network.sla.filters.to') }}
        </label>
        <TfoInput
          type="date"
          :model-value="props.form.to"
          @update:model-value="(v: string) => (props.form.to = v)"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
