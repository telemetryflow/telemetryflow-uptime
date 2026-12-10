<template>
  <n-modal
    :show="true"
    preset="card"
    :title="isEdit ? t('settings.dataMasking.form.editTitle') : t('settings.dataMasking.form.createTitle')"
    :style="{ maxWidth: '860px', width: '95vw', maxHeight: '85vh' }"
    :mask-closable="!saving"
    @update:show="(v) => !v && $emit('close')"
  >
    <n-scrollbar style="max-height: calc(85vh - 180px)">
      <n-form
        ref="formRef"
        :model="form"
        :rules="validationRules"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeTab"
          :tabs="formTabs"
          :descriptions="tabDescriptions"
          boxed
        >
          <!-- ── General Tab ─────────────────────────────────────────── -->
          <template #general>
                <n-form-item
                  :label="t('settings.dataMasking.form.policyName')"
                  path="name"
                >
                  <n-input
                    v-model:value="form.name"
                    :placeholder="t('settings.dataMasking.form.policyNamePlaceholder')"
                    size="medium"
                  />
                </n-form-item>

                <n-form-item
                  :label="t('settings.dataMasking.form.description')"
                  path="description"
                >
                  <n-input
                    v-model:value="form.description"
                    type="textarea"
                    :rows="3"
                    :placeholder="t('settings.dataMasking.form.descriptionPlaceholder')"
                  />
                </n-form-item>

                <n-form-item :label="t('settings.dataMasking.table.status')">
                  <div class="status-row">
                    <n-switch v-model:value="form.enabled">
                      <template #checked>
                        {{ t('settings.dataMasking.status.active') }}
                      </template>
                      <template #unchecked>
                        {{ t('settings.dataMasking.status.disabled') }}
                      </template>
                    </n-switch>
                    <span class="status-hint">
                      {{
                        form.enabled
                          ? t('settings.dataMasking.form.statusHintEnabled')
                          : t('settings.dataMasking.form.statusHintDisabled')
                      }}
                    </span>
                  </div>
                </n-form-item>
          </template>

          <!-- ── Rules Tab ───────────────────────────────────────────── -->
          <template #rules>
              <div class="rules-list">
                <div
                  v-for="(rule, idx) in form.rules"
                  :key="rule.id ?? idx"
                  class="rule-row"
                >
                  <!-- Rule header -->
                  <div class="rule-header">
                    <span class="rule-index">#{{ idx + 1 }}</span>
                    <n-input
                      v-model:value="rule.name"
                      :placeholder="t('settings.dataMasking.form.ruleNamePlaceholder')"
                      size="small"
                      style="flex: 1"
                    />
                    <n-switch
                      v-model:value="rule.enabled"
                      size="small"
                    />
                    <n-button
                      text
                      size="small"
                      :title="t('settings.dataMasking.form.testThisRule')"
                      @click="testSingleRule(rule)"
                    >
                      <template #icon>
                        <TfoIcon icon="carbon:play" />
                      </template>
                    </n-button>
                    <n-button
                      text
                      size="small"
                      type="error"
                      @click="removeRule(idx)"
                    >
                      <template #icon>
                        <TfoIcon icon="carbon:trash-can" />
                      </template>
                    </n-button>
                  </div>

                  <!-- Rule configuration grid -->
                  <n-grid
                    :cols="3"
                    :x-gap="12"
                    class="rule-body"
                  >
                    <n-gi>
                      <n-form-item
                        :label="t('settings.dataMasking.form.targetField')"
                        size="small"
                      >
                        <TfoSelect
                          v-model:value="rule.targetField"
                          :options="targetFieldOptions"
                          size="small"
                        />
                      </n-form-item>
                    </n-gi>

                    <n-gi>
                      <n-form-item
                        :label="t('settings.dataMasking.form.matchType')"
                        size="small"
                      >
                        <TfoSelect
                          v-model:value="rule.matchType"
                          :options="matchTypeOptions"
                          size="small"
                        />
                      </n-form-item>
                    </n-gi>

                    <n-gi>
                      <n-form-item
                        :label="t('settings.dataMasking.form.maskType')"
                        size="small"
                      >
                        <TfoSelect
                          v-model:value="rule.maskType"
                          :options="maskTypeOptions"
                          size="small"
                        />
                      </n-form-item>
                    </n-gi>

                    <!-- Built-in pattern selector -->
                    <n-gi v-if="rule.matchType === 'builtin'">
                      <n-form-item
                        :label="t('settings.dataMasking.form.builtinPattern')"
                        size="small"
                      >
                        <TfoSelect
                          v-model:value="rule.builtinPattern"
                          :options="builtinPatternOptions"
                          size="small"
                          :placeholder="t('settings.dataMasking.form.selectPattern')"
                        />
                      </n-form-item>
                    </n-gi>

                    <!-- Custom pattern input -->
                    <n-gi
                      v-if="
                        rule.matchType === 'regex' || rule.matchType === 'exact'
                      "
                      :span="2"
                    >
                      <n-form-item
                        :label="
                          rule.matchType === 'regex'
                            ? t('settings.dataMasking.form.regexPattern')
                            : t('settings.dataMasking.form.exactString')
                        "
                        size="small"
                      >
                        <n-input
                          v-model:value="rule.customPattern"
                          size="small"
                          :placeholder="
                            rule.matchType === 'regex'
                              ? '\\b[0-9]{16}\\b'
                              : 'exact-string-to-match'
                          "
                          style="font-family: monospace"
                        />
                      </n-form-item>
                    </n-gi>

                    <!-- Attribute key (for key-scoped targets) -->
                    <n-gi
                      v-if="
                        rule.targetField === 'resource_attribute_key' ||
                          rule.targetField === 'log_attribute_key'
                      "
                    >
                      <n-form-item
                        :label="t('settings.dataMasking.form.attributeKey')"
                        size="small"
                      >
                        <n-input
                          v-model:value="rule.fieldKey"
                          size="small"
                          :placeholder="t('settings.dataMasking.form.attributeKeyPlaceholder')"
                        />
                      </n-form-item>
                    </n-gi>

                    <!-- Replacement text -->
                    <n-gi
                      v-if="
                        rule.maskType === 'REDACT' ||
                          rule.maskType === 'REPLACE'
                      "
                    >
                      <n-form-item
                        :label="t('settings.dataMasking.form.replacementText')"
                        size="small"
                      >
                        <n-input
                          v-model:value="rule.replacement"
                          size="small"
                          placeholder="[REDACTED]"
                        />
                      </n-form-item>
                    </n-gi>

                    <!-- Truncate length -->
                    <n-gi v-if="rule.maskType === 'TRUNCATE'">
                      <n-form-item
                        :label="t('settings.dataMasking.form.keepNChars')"
                        size="small"
                      >
                        <n-input-number
                          v-model:value="rule.truncateLength"
                          size="small"
                          :min="1"
                          :max="256"
                          placeholder="4"
                        />
                      </n-form-item>
                    </n-gi>

                    <!-- Priority -->
                    <n-gi>
                      <n-form-item
                        :label="t('settings.dataMasking.form.priority')"
                        size="small"
                      >
                        <n-input-number
                          v-model:value="rule.priority"
                          size="small"
                          :min="0"
                          :max="1000"
                          placeholder="100"
                          style="width: 100%"
                        />
                      </n-form-item>
                    </n-gi>
                  </n-grid>

                  <!-- Inline test result -->
                  <div
                    v-if="ruleTestResults[idx]"
                    class="rule-test-result"
                  >
                    <div class="test-row">
                      <span class="test-label">{{ t('settings.dataMasking.form.original') }}:</span>
                      <code class="test-value">{{
                        ruleTestResults[idx]?.original
                      }}</code>
                    </div>
                    <div class="test-row">
                      <span class="test-label">{{ t('settings.dataMasking.form.masked') }}:</span>
                      <code
                        class="test-value"
                        :class="{ changed: ruleTestResults[idx]?.changed }"
                      >{{ ruleTestResults[idx]?.masked }}</code>
                      <n-tag
                        v-if="ruleTestResults[idx]?.changed"
                        type="success"
                        size="tiny"
                      >
                        {{ t('settings.dataMasking.form.matchesCount', { n: ruleTestResults[idx]?.matchCount }) }}
                      </n-tag>
                      <n-tag
                        v-else
                        type="warning"
                        size="tiny"
                      >
                        {{ t('settings.dataMasking.form.noMatch') }}
                      </n-tag>
                    </div>
                  </div>
                </div>

                <!-- Empty rules state -->
                <div
                  v-if="form.rules.length === 0"
                  class="no-rules-hint"
                >
                  <TfoIcon
                    icon="carbon:filter"
                    width="32"
                    style="opacity: 0.3"
                  />
                  <p>{{ t('settings.dataMasking.form.noRulesHint') }}</p>
                </div>

                <n-button
                  dashed
                  block
                  class="add-rule-btn"
                  @click="addRule"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:add" />
                  </template>
                  {{ t('settings.dataMasking.form.addRule') }}
                </n-button>
              </div>
          </template>

          <!-- ── Test Tab ────────────────────────────────────────────── -->
          <template #test>
                <div
                  v-if="form.rules.length === 0"
                  class="test-no-rules"
                >
                  <TfoIcon
                    icon="carbon:filter"
                    width="32"
                    style="opacity: 0.3"
                  />
                  <p>{{ t('settings.dataMasking.form.testNoRules') }}</p>
                </div>
                <template v-else>
                  <n-form-item :label="t('settings.dataMasking.form.selectRuleToTest')">
                    <TfoSelect
                      v-model:value="testSelectedRuleIdx"
                      :options="testRuleOptions"
                      :placeholder="t('settings.dataMasking.form.chooseRule')"
                    />
                  </n-form-item>

                  <n-form-item :label="t('settings.dataMasking.form.sampleInput')">
                    <n-input
                      v-model:value="testInput"
                      type="textarea"
                      :rows="4"
                      :placeholder="t('settings.dataMasking.form.sampleInputPlaceholder')"
                    />
                  </n-form-item>

                  <n-button
                    type="primary"
                    :loading="testLoading"
                    :disabled="
                      testSelectedRuleIdx === null || !testInput.trim()
                    "
                    @click="runTest"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:play" />
                    </template>
                    {{ t('settings.dataMasking.form.runTest') }}
                  </n-button>

                  <!-- Test result -->
                  <div
                    v-if="activeTestResult"
                    class="test-result-panel"
                  >
                    <n-divider style="margin: 16px 0 12px" />
                    <div class="test-result-row">
                      <span class="test-result-label">{{ t('settings.dataMasking.form.original') }}</span>
                      <code class="test-result-value">{{
                        activeTestResult.original
                      }}</code>
                    </div>
                    <div class="test-result-row">
                      <span class="test-result-label">{{ t('settings.dataMasking.form.masked') }}</span>
                      <code
                        class="test-result-value"
                        :class="{ 'result-changed': activeTestResult.changed }"
                      >{{ activeTestResult.masked }}</code>
                    </div>
                    <div class="test-result-meta">
                      <n-tag
                        :type="activeTestResult.changed ? 'success' : 'warning'"
                        size="small"
                      >
                        {{
                          activeTestResult.changed
                            ? t('settings.dataMasking.form.matchesFound', { n: activeTestResult.matchCount })
                            : t('settings.dataMasking.form.noMatchUnchanged')
                        }}
                      </n-tag>
                    </div>
                  </div>
                </template>
          </template>
        </TfoVerticalTabs>
      </n-form>
    </n-scrollbar>

    <template #footer>
      <div class="tfo-modal-footer">
        <n-button @click="$emit('close')">
          {{ t('common.cancel') }}
        </n-button>
        <n-button
          type="primary"
          :loading="saving"
          @click="submit"
        >
          {{ isEdit ? t('common.saveChanges') : t('settings.dataMasking.actions.createPolicy') }}
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { v4 as uuidv4 } from "uuid";
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSwitch,
  NButton,
  NGrid,
  NGi,
  NDivider,
  NTag,
  NScrollbar,
} from "naive-ui";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect } from "@/platform";
import type {
  MaskingPolicy,
  MaskingRule,
  BuiltinPatternDefinition,
  TestRuleResponse,
} from "@/types/data-masking";
import type { MaskingPolicyTemplate } from "@/utils/telemetry/pii-masking/rules-library";
import {
  TargetField,
  MatchType,
  MaskType,
  BuiltinPattern,
  TARGET_FIELD_LABELS,
  MATCH_TYPE_LABELS,
  MASK_TYPE_LABELS,
  BUILTIN_PATTERN_LABELS,
} from "@/types/data-masking";

const props = defineProps<{
  policy: MaskingPolicy | null;
  template?: MaskingPolicyTemplate | null;
  builtinPatterns: BuiltinPatternDefinition[];
  saving: boolean;
  onTestRule?: (payload: any) => Promise<TestRuleResponse | null>;
}>();

const emit = defineEmits<{
  (e: "submit", payload: any): void;
  (e: "close"): void;
}>();

const { t } = useI18n();

const isEdit = computed(() => !!props.policy);

// ─── Vertical tab state ──────────────────────────────────────────────────────
const activeTab = ref<"general" | "rules" | "test">("general");

const formTabs = computed(() => [
  { key: "general", label: t("settings.dataMasking.form.tabs.general"), icon: "carbon:document-configuration" },
  { key: "rules", label: t("settings.dataMasking.form.tabs.rules"), icon: "carbon:filter" },
  { key: "test", label: t("settings.dataMasking.form.tabs.test"), icon: "carbon:play" },
] as const);

const tabDescriptions = computed<Record<string, string>>(() => ({
  general: t("settings.dataMasking.form.tabDesc.general"),
  rules: t("settings.dataMasking.form.tabDesc.rules"),
  test: t("settings.dataMasking.form.tabDesc.test"),
}));

// ─── Form state ──────────────────────────────────────────────────────────────
const formRef = ref();
const form = ref({
  name: props.policy?.name ?? "",
  description: props.policy?.description ?? "",
  enabled: props.policy?.enabled ?? true,
  rules: (props.policy?.rules ?? []).map((r) => ({ ...r })) as MaskingRule[],
});

watch(
  () => props.policy,
  (p) => {
    form.value = {
      name: p?.name ?? "",
      description: p?.description ?? "",
      enabled: p?.enabled ?? true,
      rules: (p?.rules ?? []).map((r) => ({ ...r })) as MaskingRule[],
    };
    activeTab.value = "general";
  },
);

// When a template is applied (create mode only), pre-fill all form fields
watch(
  () => props.template,
  (tpl) => {
    if (!tpl || props.policy) return;
    form.value = {
      name: tpl.name,
      description: tpl.description ?? "",
      enabled: tpl.defaultEnabled,
      rules: tpl.rules.map((r) => ({ ...r, id: uuidv4() })) as MaskingRule[],
    };
    activeTab.value = "general";
  },
  { immediate: true },
);

const validationRules = computed(() => ({
  name: [
    { required: true, message: t("settings.dataMasking.form.validation.nameRequired"), trigger: "blur" },
  ],
}));

// ─── Inline rule test results (Rules tab) ────────────────────────────────────
const ruleTestResults = ref<Record<number, TestRuleResponse | null>>({});

// ─── Test tab state ──────────────────────────────────────────────────────────
const testSelectedRuleIdx = ref<number | null>(null);
const testInput = ref("");
const testLoading = ref(false);
const activeTestResult = ref<TestRuleResponse | null>(null);

const testRuleOptions = computed(() =>
  form.value.rules.map((r, idx) => ({
    label: `#${idx + 1} — ${r.name}`,
    value: idx,
  })),
);

/** Called by the play button on each rule row in the Rules tab */
function testSingleRule(rule: MaskingRule) {
  const idx = form.value.rules.indexOf(rule);
  testSelectedRuleIdx.value = idx;
  activeTestResult.value = null;
  activeTab.value = "test";
}

async function runTest() {
  if (testSelectedRuleIdx.value === null || !testInput.value.trim() || !props.onTestRule) return;
  testLoading.value = true;
  try {
    const result = await props.onTestRule({
      rule: form.value.rules[testSelectedRuleIdx.value],
      sampleInput: testInput.value,
    });
    if (result) {
      activeTestResult.value = result;
      // Also store inline in Rules tab
      ruleTestResults.value[testSelectedRuleIdx.value] = result;
    }
  } finally {
    testLoading.value = false;
  }
}

// ─── Rule management ─────────────────────────────────────────────────────────
function addRule() {
  form.value.rules.push({
    id: uuidv4(),
    name: `Rule ${form.value.rules.length + 1}`,
    enabled: true,
    priority: (form.value.rules.length + 1) * 10,
    targetField: TargetField.BODY,
    matchType: MatchType.BUILTIN,
    builtinPattern: BuiltinPattern.EMAIL,
    maskType: MaskType.REDACT,
    replacement: "[REDACTED]",
  });
  // Switch to Rules tab if not already there
  if (activeTab.value !== "rules") activeTab.value = "rules";
}

function removeRule(idx: number) {
  form.value.rules.splice(idx, 1);
  delete ruleTestResults.value[idx];
  if (testSelectedRuleIdx.value === idx) {
    testSelectedRuleIdx.value = null;
    activeTestResult.value = null;
  }
}

// ─── Select options ──────────────────────────────────────────────────────────
const targetFieldOptions = Object.values(TargetField).map((v) => ({
  label: TARGET_FIELD_LABELS[v],
  value: v,
}));

const matchTypeOptions = Object.values(MatchType).map((v) => ({
  label: MATCH_TYPE_LABELS[v],
  value: v,
}));

const maskTypeOptions = Object.values(MaskType).map((v) => ({
  label: MASK_TYPE_LABELS[v],
  value: v,
}));

const builtinPatternOptions = computed(() => {
  if (props.builtinPatterns.length) {
    return props.builtinPatterns.map((p) => ({
      label: BUILTIN_PATTERN_LABELS[p.name as BuiltinPattern] ?? p.name,
      value: p.name,
      title: p.description,
    }));
  }
  return Object.values(BuiltinPattern).map((v) => ({
    label: BUILTIN_PATTERN_LABELS[v],
    value: v,
  }));
});

// ─── Submit ──────────────────────────────────────────────────────────────────
async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    activeTab.value = "general";
    return;
  }
  emit("submit", {
    name: form.value.name,
    description: form.value.description || undefined,
    enabled: form.value.enabled,
    rules: form.value.rules,
  });
}
</script>

<style scoped lang="scss" src="@/styles/sfc/views/settings/data-masking/components/PolicyFormModal.scss"></style>
