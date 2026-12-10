<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { useI18n } from "vue-i18n";
import { NButton, NSpace, useMessage } from "naive-ui";
import {
  TfoModal,
  TfoForm,
  TfoFormItem,
  TfoTextInput,
  TfoSelect,
  TfoSwitch,
  TfoInputNumber,
  TfoIcon,
} from "@/platform";
import TfoVerticalTabs from "@/platform/components/tabs/TfoVerticalTabs.vue";
import { useAIIntelligenceStore } from "@/store/ai-intelligence";
import type {
  DetectionRule,
  CreateDetectionRuleRequest,
  UpdateDetectionRuleRequest,
} from "@/types/ai-intelligence";

const props = defineProps<{
  visible: boolean;
  rule: DetectionRule | null;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "saved"): void;
}>();

const store = useAIIntelligenceStore();
const message = useMessage();
const { t } = useI18n();
const loading = ref(false);

const isEdit = computed(() => !!props.rule);
const title = computed(() =>
  isEdit.value
    ? t("aiIntelligence.anomaly.ruleForm.editTitle")
    : t("aiIntelligence.anomaly.ruleForm.newTitle"),
);

// Vertical-tab form (standard TFO modal layout)
const activeTab = ref("general");
const formTabs = computed(() => [
  { key: "general", label: t("aiIntelligence.anomaly.ruleForm.tabs.general"), icon: "carbon:information" },
  { key: "detection", label: t("aiIntelligence.anomaly.ruleForm.tabs.detection"), icon: "carbon:chart-line-smooth" },
]);
const tabDescriptions = computed<Record<string, string>>(() => ({
  general: t("aiIntelligence.anomaly.ruleForm.tabs.generalDesc"),
  detection: t("aiIntelligence.anomaly.ruleForm.tabs.detectionDesc"),
}));

// Form state
const form = ref<CreateDetectionRuleRequest>({
  name: "",
  metricName: "",
  signalType: "metric",
  detectionMethod: "z-score",
  lookbackWeeks: 4,
  temporalSegmentation: true,
  warningSigma: 3.0,
  criticalSigma: 5.0,
  minDataPoints: 30,
  stddevFloor: 0.001,
  createAlertOnAnomaly: true,
});

watch(
  () => props.visible,
  (v) => {
    if (v) {
      if (props.rule) {
        form.value = {
          name: props.rule.name,
          metricName: props.rule.metricName,
          signalType: props.rule.signalType,
          detectionMethod: props.rule.detectionMethod,
          lookbackWeeks: props.rule.baselineConfig.lookbackWeeks,
          temporalSegmentation: props.rule.baselineConfig.temporalSegmentation,
          warningSigma: props.rule.baselineConfig.warningSigma,
          criticalSigma: props.rule.baselineConfig.criticalSigma,
          minDataPoints: props.rule.baselineConfig.minDataPoints,
          stddevFloor: props.rule.baselineConfig.stddevFloor,
          createAlertOnAnomaly: props.rule.createAlertOnAnomaly,
        };
      } else {
        form.value = {
          name: "",
          metricName: "",
          signalType: "metric",
          detectionMethod: "z-score",
          lookbackWeeks: 4,
          temporalSegmentation: true,
          warningSigma: 3.0,
          criticalSigma: 5.0,
          minDataPoints: 30,
          stddevFloor: 0.001,
          createAlertOnAnomaly: true,
        };
      }
    }
  },
);

const signalTypeOptions = computed(() => [
  { label: t("aiIntelligence.anomaly.ruleForm.signalOptions.metric"), value: "metric" },
  { label: t("aiIntelligence.anomaly.ruleForm.signalOptions.log"), value: "log" },
  { label: t("aiIntelligence.anomaly.ruleForm.signalOptions.trace"), value: "trace" },
]);

const detectionMethodOptions = computed(() => [
  { label: t("aiIntelligence.anomaly.ruleForm.methodOptions.zscore"), value: "z-score" },
  { label: t("aiIntelligence.anomaly.ruleForm.methodOptions.iqr"), value: "iqr" },
  { label: t("aiIntelligence.anomaly.ruleForm.methodOptions.isolationForest"), value: "isolation-forest" },
  { label: t("aiIntelligence.anomaly.ruleForm.methodOptions.lstm"), value: "lstm" },
  { label: t("aiIntelligence.anomaly.ruleForm.methodOptions.vae"), value: "vae" },
  { label: t("aiIntelligence.anomaly.ruleForm.methodOptions.ensemble"), value: "ensemble" },
]);

async function handleSave() {
  if (!form.value.name || !form.value.metricName) {
    message.error(t("aiIntelligence.anomaly.ruleForm.messages.required"));
    return;
  }

  loading.value = true;
  try {
    if (isEdit.value && props.rule) {
      await store.updateRule(
        props.rule.id,
        form.value as UpdateDetectionRuleRequest,
      );
      message.success(t("aiIntelligence.anomaly.ruleForm.messages.updated"));
    } else {
      await store.createRule(form.value);
      message.success(t("aiIntelligence.anomaly.ruleForm.messages.created"));
    }
    emit("saved");
    emit("close");
  } catch (err) {
    message.error(
      err instanceof Error
        ? err.message
        : t("aiIntelligence.anomaly.ruleForm.messages.saveFailed"),
    );
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <TfoModal
    :show="visible"
    :title="title"
    :style="{ maxWidth: '860px', width: '95vw' }"
    :mask-closable="false"
    @update:show="(v: boolean) => !v && emit('close')"
  >
      <TfoForm
        label-placement="top"
        :model="form"
      >
        <TfoVerticalTabs
          v-model="activeTab"
          :tabs="formTabs"
          :descriptions="tabDescriptions"
          boxed
        >
          <template #general>
            <TfoFormItem
              :label="t('aiIntelligence.anomaly.ruleForm.fields.ruleName')"
              required
            >
              <TfoTextInput
                v-model:value="form.name"
                :placeholder="t('aiIntelligence.anomaly.ruleForm.placeholders.ruleName')"
              />
            </TfoFormItem>

            <TfoFormItem
              :label="t('aiIntelligence.anomaly.ruleForm.fields.metricName')"
              required
            >
              <TfoTextInput
                v-model:value="form.metricName"
                :placeholder="t('aiIntelligence.anomaly.ruleForm.placeholders.metricName')"
                style="font-family: monospace"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.signalType')">
              <TfoSelect
                v-model:value="form.signalType"
                :options="signalTypeOptions"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.detectionMethod')">
              <TfoSelect
                v-model:value="form.detectionMethod"
                :options="detectionMethodOptions"
              />
            </TfoFormItem>
          </template>

          <template #detection>
            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.lookbackWeeks')">
              <TfoInputNumber
                v-model:value="form.lookbackWeeks"
                :min="1"
                :max="52"
                placeholder="4"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.warningSigma')">
              <TfoInputNumber
                v-model:value="form.warningSigma"
                :min="1.0"
                :max="10.0"
                :step="0.5"
                placeholder="3.0"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.criticalSigma')">
              <TfoInputNumber
                v-model:value="form.criticalSigma"
                :min="1.0"
                :max="10.0"
                :step="0.5"
                placeholder="5.0"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.minDataPoints')">
              <TfoInputNumber
                v-model:value="form.minDataPoints"
                :min="10"
                :max="1000"
                placeholder="30"
              />
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.temporalSegmentation')">
              <TfoSwitch v-model:value="form.temporalSegmentation" />
              <span style="margin-left: 8px; font-size: 12px; color: #888">
                {{ t('aiIntelligence.anomaly.ruleForm.temporalHint') }}
              </span>
            </TfoFormItem>

            <TfoFormItem :label="t('aiIntelligence.anomaly.ruleForm.fields.alertOnAnomaly')">
              <TfoSwitch v-model:value="form.createAlertOnAnomaly" />
            </TfoFormItem>
          </template>
        </TfoVerticalTabs>
      </TfoForm>

      <template #action>
        <div class="tfo-modal-footer">
          <NButton
            type="primary"
            ghost
            @click="emit('close')"
          >
            <template #icon>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('common.cancel') }}
          </NButton>
          <NButton
            type="primary"
            :loading="loading"
            @click="handleSave"
          >
            <template #icon>
              <TfoIcon icon="carbon:save" />
            </template>
            {{ isEdit ? t('aiIntelligence.anomaly.ruleForm.updateRule') : t('aiIntelligence.anomaly.ruleForm.createRule') }}
          </NButton>
        </div>
      </template>
  </TfoModal>
</template>
