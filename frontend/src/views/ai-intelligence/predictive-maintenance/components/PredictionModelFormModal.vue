<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NButton, NSpace, useMessage } from "naive-ui";
import {
  TfoModal,
  TfoForm,
  TfoFormItem,
  TfoTextInput,
  TfoInputNumber,
  TfoSelect,
  TfoSwitch,
  TfoIcon,
} from "@/platform";
import TfoVerticalTabs from "@/platform/components/tabs/TfoVerticalTabs.vue";
import { usePredictiveMaintenanceStore } from "@/store/ai-intelligence";
import type { PredictionModel } from "@/types/ai-intelligence";

const props = defineProps<{
  model: PredictionModel | null;
}>();

const emit = defineEmits<{
  (e: "saved"): void;
  (e: "cancel"): void;
}>();

const { t } = useI18n();
const store = usePredictiveMaintenanceStore();
const message = useMessage();
const formRef = ref<InstanceType<typeof TfoForm> | null>(null);
const loading = ref(false);

const isEdit = !!props.model;

// Vertical-tab form (standard TFO modal layout)
const activeTab = ref("general");
const formTabs = computed(() => [
  { key: "general", label: t("aiIntelligence.predictive.form.tabs.general"), icon: "carbon:information" },
  { key: "advanced", label: t("aiIntelligence.predictive.form.tabs.advanced"), icon: "carbon:settings-adjust" },
]);
const tabDescriptions = computed<Record<string, string>>(() => ({
  general: t("aiIntelligence.predictive.form.tabs.generalDesc"),
  advanced: t("aiIntelligence.predictive.form.tabs.advancedDesc"),
}));

const form = reactive({
  name: props.model?.name ?? "",
  description: props.model?.description ?? "",
  resourceType: props.model?.resourceType ?? "cpu",
  algorithm: props.model?.algorithm ?? "linear-regression",
  horizons: props.model?.horizons ?? ["1h", "6h", "24h"],
  lookbackMultiplier: props.model?.lookbackMultiplier ?? 3,
  alertThreshold: props.model?.alertThreshold ?? 0.7,
  isEnabled: props.model?.isEnabled ?? true,
});

const rules = computed(() => ({
  name: { required: true, message: t("aiIntelligence.predictive.form.rules.name") },
  resourceType: { required: true, message: t("aiIntelligence.predictive.form.rules.resourceType") },
  algorithm: { required: true, message: t("aiIntelligence.predictive.form.rules.algorithm") },
}));

const resourceTypeOptions = computed(() => [
  { label: t("aiIntelligence.predictive.form.resourceTypes.cpu"), value: "cpu" },
  { label: t("aiIntelligence.predictive.form.resourceTypes.memory"), value: "memory" },
  { label: t("aiIntelligence.predictive.form.resourceTypes.disk"), value: "disk" },
  { label: t("aiIntelligence.predictive.form.resourceTypes.network"), value: "network" },
  { label: t("aiIntelligence.predictive.form.resourceTypes.pod"), value: "pod" },
  { label: t("aiIntelligence.predictive.form.resourceTypes.node"), value: "node" },
]);

const algorithmOptions = computed(() => [
  { label: t("aiIntelligence.predictive.form.algorithms.linearRegression"), value: "linear-regression" },
  { label: t("aiIntelligence.predictive.form.algorithms.holtWinters"), value: "holt-winters" },
]);

const horizonOptions = computed(() => [
  { label: t("aiIntelligence.predictive.form.horizons.1h"), value: "1h" },
  { label: t("aiIntelligence.predictive.form.horizons.6h"), value: "6h" },
  { label: t("aiIntelligence.predictive.form.horizons.24h"), value: "24h" },
  { label: t("aiIntelligence.predictive.form.horizons.3d"), value: "3d" },
  { label: t("aiIntelligence.predictive.form.horizons.7d"), value: "7d" },
]);

async function handleSubmit() {
  await formRef.value?.validate();
  loading.value = true;
  try {
    if (isEdit && props.model) {
      await store.updateModel(props.model.id, form);
      message.success(t("aiIntelligence.predictive.messages.modelUpdated"));
    } else {
      await store.createModel(form);
      message.success(t("aiIntelligence.predictive.messages.modelCreated"));
    }
    emit("saved");
  } catch (err: any) {
    message.error(err?.message ?? t("aiIntelligence.predictive.messages.saveFailed"));
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <TfoModal
    :show="true"
    :title="isEdit ? t('aiIntelligence.predictive.form.editTitle') : t('aiIntelligence.predictive.form.addTitle')"
    :style="{ maxWidth: '860px', width: '95vw' }"
    @update:show="(v: boolean) => !v && emit('cancel')"
    @close="emit('cancel')"
  >
      <TfoForm
        ref="formRef"
        :model="form"
        :rules="rules"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeTab"
          :tabs="formTabs"
          :descriptions="tabDescriptions"
          boxed
        >
          <template #general>
            <TfoFormItem
              :label="t('aiIntelligence.predictive.form.fields.name')"
              path="name"
            >
              <TfoTextInput
                v-model:value="form.name"
                :placeholder="t('aiIntelligence.predictive.form.placeholders.name')"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.predictive.form.fields.description')">
              <TfoTextInput
                v-model:value="form.description"
                type="textarea"
                :rows="2"
                :placeholder="t('aiIntelligence.predictive.form.placeholders.description')"
              />
            </TfoFormItem>

            <TfoFormItem
              :label="t('aiIntelligence.predictive.form.fields.resourceType')"
              path="resourceType"
            >
              <TfoSelect
                v-model:value="form.resourceType"
                :options="resourceTypeOptions"
              />
            </TfoFormItem>

            <TfoFormItem
              :label="t('aiIntelligence.predictive.form.fields.algorithm')"
              path="algorithm"
            >
              <TfoSelect
                v-model:value="form.algorithm"
                :options="algorithmOptions"
              />
            </TfoFormItem>
          </template>

          <template #advanced>
            <TfoFormItem :label="t('aiIntelligence.predictive.form.fields.horizons')">
              <TfoSelect
                v-model:value="form.horizons"
                multiple
                :options="horizonOptions"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.predictive.form.fields.alertThreshold')">
              <TfoInputNumber
                v-model:value="form.alertThreshold"
                :min="0.1"
                :max="1"
                :step="0.05"
                :precision="2"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.predictive.form.fields.lookbackMultiplier')">
              <TfoInputNumber
                v-model:value="form.lookbackMultiplier"
                :min="1"
                :max="10"
                :step="1"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.predictive.form.fields.enabled')">
              <TfoSwitch v-model:value="form.isEnabled" />
            </TfoFormItem>
          </template>
        </TfoVerticalTabs>
      </TfoForm>

      <template #action>
        <div class="tfo-modal-footer">
          <NButton
            type="primary"
            ghost
            @click="emit('cancel')"
          >
            <template #icon>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('common.cancel') }}
          </NButton>
          <NButton
            type="primary"
            :loading="loading"
            @click="handleSubmit"
          >
            <template #icon>
              <TfoIcon icon="carbon:save" />
            </template>
            {{ isEdit ? t('aiIntelligence.predictive.modelForm.update') : t('aiIntelligence.predictive.modelForm.create') }}
          </NButton>
        </div>
      </template>
  </TfoModal>
</template>
