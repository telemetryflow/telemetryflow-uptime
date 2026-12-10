<script setup lang="ts">
// Run Discovery form — probe + CIDR + protocols + auto-register, then POST a
// discovery job. Composed from TFO form components inside a TfoSectionCard.
import { useI18n } from "vue-i18n";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoFormItem from "@/platform/components/inputs/TfoFormItem.vue";
import TfoSelect from "@/platform/components/inputs/TfoSelect.vue";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";
import TfoSwitch from "@/platform/components/inputs/TfoSwitch.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { SelectOption } from "naive-ui";
import type { ProbeOption } from "../useNetworkDiscoveryData";

interface FormState {
  probeId: string | null;
  cidrRange: string;
  protocols: string[];
  autoRegister: boolean;
}

const props = defineProps<{
  form: FormState;
  probeOptions: ProbeOption[];
  protocolOptions: SelectOption[];
  canSubmit: boolean;
  submitting: boolean;
}>();

const emit = defineEmits<{ run: [] }>();

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('network.discovery.form.title')"
    icon="carbon:search-locate"
    :subtitle="t('network.discovery.form.subtitle')"
    accent="primary"
  >
    <template #actions>
      <TfoButton
        variant="primary"
        size="sm"
        :disabled="!props.canSubmit || props.submitting"
        :loading="props.submitting"
        @click="emit('run')"
      >
        <template #icon-left><TfoIcon icon="carbon:play" :size="16" /></template>
        {{ t('network.discovery.form.run') }}
      </TfoButton>
    </template>

    <div class="grid grid--2">
      <TfoFormItem :label="t('network.discovery.form.probe')">
        <TfoSelect
          :value="props.form.probeId"
          :options="props.probeOptions"
          :placeholder="t('network.discovery.form.probePlaceholder')"
          filterable
          @update:value="(v: string) => (props.form.probeId = v)"
        />
      </TfoFormItem>

      <TfoFormItem :label="t('network.discovery.form.cidr')">
        <TfoInput
          :model-value="props.form.cidrRange"
          :placeholder="t('network.discovery.form.cidrPlaceholder')"
          icon="carbon:ibm-cloud-internet-services"
          @update:model-value="(v: string) => (props.form.cidrRange = v)"
        />
      </TfoFormItem>

      <TfoFormItem :label="t('network.discovery.form.protocols')">
        <TfoSelect
          :value="props.form.protocols"
          :options="props.protocolOptions"
          :placeholder="t('network.discovery.form.protocolsPlaceholder')"
          multiple
          @update:value="(v: string[]) => (props.form.protocols = v)"
        />
      </TfoFormItem>

      <TfoFormItem :label="t('network.discovery.form.autoRegister')">
        <TfoSwitch
          :value="props.form.autoRegister"
          @update:value="(v: boolean) => (props.form.autoRegister = v)"
        />
      </TfoFormItem>
    </div>
  </TfoSectionCard>
</template>
