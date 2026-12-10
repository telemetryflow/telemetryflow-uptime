<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import {
  NModal, NForm, NFormItem, NInput, NSelect, NSwitch,
  NInputNumber, useMessage,
} from 'naive-ui';
import TfoCard from '@/platform/components/cards/TfoCard.vue';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';
import { useAIIntelligenceStore } from '@/store/ai-intelligence';
import type { DetectionRule, CreateDetectionRuleRequest, UpdateDetectionRuleRequest } from '@/types/ai-intelligence';

const props = defineProps<{
  visible: boolean;
  rule: DetectionRule | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'saved'): void;
}>();

const store = useAIIntelligenceStore();
const message = useMessage();
const loading = ref(false);

const isEdit = computed(() => !!props.rule);
const title = computed(() => isEdit.value ? 'Edit Detection Rule' : 'New Detection Rule');

// Form state
const form = ref<CreateDetectionRuleRequest>({
  name: '',
  metricName: '',
  signalType: 'metric',
  detectionMethod: 'z-score',
  lookbackWeeks: 4,
  temporalSegmentation: true,
  warningSigma: 3.0,
  criticalSigma: 5.0,
  minDataPoints: 30,
  stddevFloor: 0.001,
  createAlertOnAnomaly: true,
});

watch(() => props.visible, (v) => {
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
        name: '',
        metricName: '',
        signalType: 'metric',
        detectionMethod: 'z-score',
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
});

const signalTypeOptions = [
  { label: 'Metric', value: 'metric' },
  { label: 'Log', value: 'log' },
  { label: 'Trace', value: 'trace' },
];

const detectionMethodOptions = [
  { label: 'Z-Score (Statistical)', value: 'z-score' },
  { label: 'IQR (Interquartile Range)', value: 'iqr' },
  { label: 'Isolation Forest', value: 'isolation-forest' },
  { label: 'LSTM (ML)', value: 'lstm' },
  { label: 'VAE (ML)', value: 'vae' },
  { label: 'Ensemble', value: 'ensemble' },
];

async function handleSave() {
  if (!form.value.name || !form.value.metricName) {
    message.error('Name and Metric Name are required');
    return;
  }

  loading.value = true;
  try {
    if (isEdit.value && props.rule) {
      await store.updateRule(props.rule.id, form.value as UpdateDetectionRuleRequest);
      message.success('Detection rule updated');
    } else {
      await store.createRule(form.value);
      message.success('Detection rule created');
    }
    emit('saved');
    emit('close');
  } catch (err) {
    message.error(err instanceof Error ? err.message : 'Failed to save rule');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    style="width: 560px"
    @update:show="(v) => !v && emit('close')"
  >
    <TfoCard :title="title">
      <NForm
        label-placement="left"
        label-width="160px"
        :model="form"
      >
        <NFormItem
          label="Rule Name"
          required
        >
          <NInput
            v-model:value="form.name"
            placeholder="e.g. CPU Spike Detection"
          />
        </NFormItem>

        <NFormItem
          label="Metric Name"
          required
        >
          <NInput
            v-model:value="form.metricName"
            placeholder="e.g. system.cpu.utilization"
            style="font-family: monospace"
          />
        </NFormItem>

        <NFormItem label="Signal Type">
          <NSelect
            v-model:value="form.signalType"
            :options="signalTypeOptions"
          />
        </NFormItem>

        <NFormItem label="Detection Method">
          <NSelect
            v-model:value="form.detectionMethod"
            :options="detectionMethodOptions"
          />
        </NFormItem>

        <NFormItem label="Lookback Weeks">
          <NInputNumber
            v-model:value="form.lookbackWeeks"
            :min="1"
            :max="52"
            placeholder="4"
          />
        </NFormItem>

        <NFormItem label="Warning Sigma (σ)">
          <NInputNumber
            v-model:value="form.warningSigma"
            :min="1.0"
            :max="10.0"
            :step="0.5"
            placeholder="3.0"
          />
        </NFormItem>

        <NFormItem label="Critical Sigma (σ)">
          <NInputNumber
            v-model:value="form.criticalSigma"
            :min="1.0"
            :max="10.0"
            :step="0.5"
            placeholder="5.0"
          />
        </NFormItem>

        <NFormItem label="Min Data Points">
          <NInputNumber
            v-model:value="form.minDataPoints"
            :min="10"
            :max="1000"
            placeholder="30"
          />
        </NFormItem>

        <NFormItem label="Temporal Segmentation">
          <NSwitch v-model:value="form.temporalSegmentation" />
          <span style="margin-left: 8px; font-size: 12px; color: var(--text-muted)">
            Separate baselines by day-of-week + hour
          </span>
        </NFormItem>

        <NFormItem label="Alert on Anomaly">
          <NSwitch v-model:value="form.createAlertOnAnomaly" />
        </NFormItem>
      </NForm>

      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
        <TfoButton
          variant="secondary"
          @click="emit('close')"
        >
          Cancel
        </TfoButton>
        <TfoButton
          variant="primary"
          :disabled="loading"
          @click="handleSave"
        >
          {{ isEdit ? 'Update Rule' : 'Create Rule' }}
        </TfoButton>
      </div>
    </TfoCard>
  </NModal>
</template>
