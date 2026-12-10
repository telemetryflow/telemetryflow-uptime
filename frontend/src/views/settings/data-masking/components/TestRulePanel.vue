<template>
  <div class="test-rule-panel">
    <p class="panel-description">
      {{ t('settings.dataMasking.test.descPrefix') }} <strong>{{ policy.name }}</strong> {{ t('settings.dataMasking.test.descSuffix') }}
    </p>

    <!-- Rule selector -->
    <n-form-item
      :label="t('settings.dataMasking.test.ruleToTest')"
      size="small"
    >
      <TfoSelect
        v-model:value="selectedRuleId"
        :options="ruleOptions"
        :placeholder="t('settings.dataMasking.test.testAllActive')"
        clearable
      />
    </n-form-item>

    <!-- Sample input -->
    <n-form-item
      :label="t('settings.dataMasking.test.sampleInput')"
      size="small"
    >
      <n-input
        v-model:value="sampleInput"
        type="textarea"
        :rows="6"
        :placeholder="t('settings.dataMasking.test.sampleInputPlaceholder')"
        style="font-family: monospace; font-size: 13px"
      />
    </n-form-item>

    <!-- Quick sample buttons -->
    <div class="sample-buttons">
      <span class="sample-label">{{ t('settings.dataMasking.test.quickSamples') }}</span>
      <TfoButton
        v-for="sample in QUICK_SAMPLES"
        :key="sample.label"
        variant="secondary"
        size="sm"
        @click="sampleInput = sample.text"
      >
        {{ sample.label }}
      </TfoButton>
    </div>

    <TfoButton
      variant="primary"
      block
      :disabled="testing || !sampleInput.trim()"
      @click="runTest"
    >
      <template #icon-left>
        <TfoIcon icon="carbon:play" />
      </template>
      {{ t('settings.dataMasking.test.runTest') }}
    </TfoButton>

    <!-- Result -->
    <div
      v-if="result"
      class="test-result"
    >
      <n-divider>{{ t('settings.dataMasking.test.result') }}</n-divider>

      <!-- Original -->
      <div class="result-section">
        <div class="result-section-header">
          <TfoIcon icon="carbon:text-align-left" />
          <span>{{ t('settings.dataMasking.test.original') }}</span>
        </div>
        <div class="summary-box">
          {{ result.original }}
        </div>
      </div>

      <!-- Masked -->
      <div class="result-section">
        <div class="result-section-header">
          <TfoIcon icon="carbon:text-align-left" />
          <span>{{ t('settings.dataMasking.test.masked') }}</span>
          <n-tag
            :type="result.changed ? 'success' : 'warning'"
            size="tiny"
          >
            {{ result.changed ? t('settings.dataMasking.test.matchCount', { n: result.matchCount }) : t('settings.dataMasking.test.noMatch') }}
          </n-tag>
        </div>
        <div
          class="summary-box"
          :class="{ 'summary-box--changed': result.changed }"
        >
          {{ result.masked }}
        </div>
      </div>

      <n-alert
        v-if="!result.changed"
        type="warning"
        :show-icon="false"
        size="small"
      >
        {{ t('settings.dataMasking.test.noPii') }}
      </n-alert>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  NFormItem,
  NInput,
  NDivider,
  NTag,
  NAlert,
} from "naive-ui";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect, TfoButton } from "@/platform";
import type { MaskingPolicy, TestRuleResponse } from "@/types/data-masking";

const props = defineProps<{
  policy: MaskingPolicy;
  builtinPatterns: any[];
  testing: boolean;
  doTest: (payload: any) => Promise<TestRuleResponse | null>;
}>();

const { t } = useI18n();

const selectedRuleId = ref<string | null>(null);
const sampleInput = ref("");
const result = ref<TestRuleResponse | null>(null);

const ruleOptions = computed(() =>
  props.policy.rules
    .filter((r) => r.enabled)
    .map((r) => ({
      label: `[P${r.priority}] ${r.name}`,
      value: r.id ?? r.name,
    })),
);

const selectedRule = computed(() => {
  if (!selectedRuleId.value)
    return props.policy.rules.find((r) => r.enabled) ?? null;
  return (
    props.policy.rules.find((r) => (r.id ?? r.name) === selectedRuleId.value) ??
    null
  );
});

async function runTest() {
  if (!sampleInput.value.trim() || !selectedRule.value) return;
  result.value = null;
  const res = await props.doTest({
    rule: selectedRule.value,
    sampleInput: sampleInput.value,
  });
  if (res) result.value = res;
}

const QUICK_SAMPLES = computed(() => [
  {
    label: t("settings.dataMasking.test.sample.email"),
    text: "User john.doe@example.com has logged in from 10.0.0.1",
  },
  {
    label: t("settings.dataMasking.test.sample.creditCard"),
    text: "Payment processed for card 4532015112830366 amount=$99.99",
  },
  {
    label: t("settings.dataMasking.test.sample.jwt"),
    text: "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
  },
  { label: t("settings.dataMasking.test.sample.awsKey"), text: "Using credentials: ***REDACTED-AWS-KEY***" },
]);
</script>

<style scoped lang="scss" src="@/styles/sfc/views/settings/data-masking/components/TestRulePanel.scss"></style>
