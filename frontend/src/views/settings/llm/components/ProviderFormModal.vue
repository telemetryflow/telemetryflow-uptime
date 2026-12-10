<script setup lang="ts">
/**
 * LLM Provider Form Modal - Vertical Tabs Style
 * BYOLLM (Bring Your Own LLM) Configuration
 */

import { ref, computed, watch, h } from 'vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect } from "@/platform";
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NCheckbox,
  NButton,
  NDivider,
  NTag,
  NSpin,
  useMessage,
} from 'naive-ui';
import type { FormInst } from 'naive-ui';
import type { LLMProvider, CreateLLMProviderRequest } from '@/api/llm-config';
import { llmConfigApi } from '@/api/llm-config';
import { brandDefaults } from '@/config';
import { useI18n } from 'vue-i18n';
import '../custom-llm-icons';

const { t } = useI18n();

const props = defineProps<{
  show: boolean;
  provider?: LLMProvider | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', data: CreateLLMProviderRequest): void;
}>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);

// ==================== FORM TABS ====================

type FormTab = 'general' | 'authentication' | 'parameters' | 'advanced' | 'test';

const activeTab = ref<FormTab>('general');

const formTabs = computed<{ key: FormTab; label: string; icon: string }[]>(() => [
  { key: 'general', label: t('settings.providerForm.tabs.general'), icon: 'carbon:settings' },
  { key: 'authentication', label: t('settings.providerForm.tabs.authentication'), icon: 'carbon:password' },
  { key: 'parameters', label: t('settings.providerForm.tabs.parameters'), icon: 'carbon:settings-adjust' },
  { key: 'advanced', label: t('settings.providerForm.tabs.advanced'), icon: 'carbon:settings-services' },
  { key: 'test', label: t('settings.providerForm.tabs.test'), icon: 'carbon:connection-signal' },
]);

const tabDescriptions = computed<Record<FormTab, string>>(() => ({
  general: t('settings.providerForm.desc.general'),
  authentication: t('settings.providerForm.desc.authentication'),
  parameters: t('settings.providerForm.desc.parameters'),
  advanced: t('settings.providerForm.desc.advanced'),
  test: t('settings.providerForm.desc.test'),
}));

// ==================== FORM DATA ====================

const form = ref<CreateLLMProviderRequest>({
  name: '',
  displayName: '',
  provider: 'anthropic',
  modelId: '',
  apiKey: '',
  apiEndpoint: '',
  enabled: true,
  isDefault: false,
  maxTokens: 4096,
  temperature: 0.7,
  topP: 1.0,
});

const rawProviderTypeOptions = [
  { label: 'Anthropic Claude', value: 'anthropic', icon: 'simple-icons:anthropic' },
  { label: 'OpenAI GPT', value: 'openai', icon: 'simple-icons:openai' },
  { label: 'Google Gemini', value: 'google', icon: 'simple-icons:google' },
  { label: 'DeepSeek', value: 'deepseek', icon: 'simple-icons:deepseek' },
  { label: 'Qwen', value: 'qwen', icon: 'simple-icons:qwen' },
  { label: 'Ollama', value: 'ollama', icon: 'simple-icons:ollama' },
  { label: 'Mistral AI', value: 'mistral', icon: 'simple-icons:mistralai' },
  { label: 'xAI Grok', value: 'grok', icon: 'logos:grok-icon' },
  { label: 'Kimi (Moonshot)', value: 'kimi', icon: 'simple-icons:moonshotai' },
  { label: 'GLM (Z.ai)', value: 'zhipu', icon: 'custom:zai' },
  { label: 'MiMo (Xiaomi)', value: 'mimo', icon: 'custom:mimo' },
  { label: 'OpenRouter', value: 'openrouter', icon: 'carbon:flow' },
  { label: 'Groq', value: 'groq', icon: 'carbon:flash' },
  { label: 'Together AI', value: 'together', icon: 'carbon:group' },
  { label: 'Fireworks AI', value: 'fireworks', icon: 'carbon:fire' },
  { label: 'Perplexity', value: 'perplexity', icon: 'simple-icons:perplexity' },
  { label: 'NVIDIA NIM', value: 'nvidia', icon: 'simple-icons:nvidia' },
  { label: 'Azure OpenAI', value: 'azure-openai', icon: 'simple-icons:microsoftazure' },
  { label: 'DeepInfra', value: 'deepinfra', icon: 'carbon:bare-metal-server' },
  { label: 'Amazon Bedrock (Mantle)', value: 'bedrock-mantle', icon: 'logos:aws' },
  { label: 'Custom', value: 'custom', icon: 'carbon:settings' },
];

// Provider Type list — sorted ASCENDING by provider name, with "Custom"
// (the catch-all) always pinned last.
const providerTypeOptions = [
  ...rawProviderTypeOptions
    .filter((o) => o.value !== 'custom')
    .sort((a, b) => a.label.localeCompare(b.label)),
  ...rawProviderTypeOptions.filter((o) => o.value === 'custom'),
];

// Default API endpoint (base URL) per provider type — mirrors the backend
// adapter base URLs. Selecting a provider type auto-fills this endpoint.
// `azure-openai` is per-resource and `custom` is user-defined → no default
// (endpoint stays whatever the user enters).
const PROVIDER_DEFAULT_ENDPOINTS: Record<string, string> = {
  anthropic: 'https://api.anthropic.com',
  openai: 'https://api.openai.com/v1',
  google: 'https://generativelanguage.googleapis.com',
  deepseek: 'https://api.deepseek.com',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  ollama: 'http://localhost:11434/v1',
  mistral: 'https://api.mistral.ai/v1',
  grok: 'https://api.x.ai/v1',
  kimi: 'https://api.moonshot.ai/v1',
  zhipu: 'https://open.bigmodel.cn/api/paas/v4',
  mimo: 'https://api.xiaomimimo.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  together: 'https://api.together.xyz/v1',
  fireworks: 'https://api.fireworks.ai/inference/v1',
  perplexity: 'https://api.perplexity.ai',
  nvidia: 'https://integrate.api.nvidia.com/v1',
  deepinfra: 'https://api.deepinfra.com/v1/openai',
  'bedrock-mantle': 'https://bedrock-mantle.us-east-1.api.aws/v1',
};

// Whether an endpoint value is one of our known provider defaults (so we can
// safely overwrite it on provider switch without clobbering a user's custom URL).
const isKnownDefaultEndpoint = (url: string): boolean =>
  Object.values(PROVIDER_DEFAULT_ENDPOINTS).includes(url.trim());

// Render the provider SVG icon + label inside the NSelect (dropdown options AND
// the selected tag). Without these, Naive UI drops the `icon` field and shows
// text only — which is why the provider logos were missing.
const renderProviderLabel = (option: Record<string, unknown>) =>
  h('div', { style: 'display:flex;align-items:center;gap:8px' }, [
    option.icon ? h(TfoIcon, { icon: option.icon as string, size: 18 }) : null,
    h('span', String(option.label ?? '')),
  ]);
const renderProviderTag = ({ option }: { option: Record<string, unknown> }) =>
  renderProviderLabel(option);

// ==================== TEST STATE ====================

type TestStatus = 'idle' | 'testing' | 'success' | 'error';

const testStatus = ref<TestStatus>('idle');
const testMessage = ref('');
const testLatencyMs = ref(0);

// Whether the test tab can perform a test
const canTest = computed(() => {
  if (isEditMode.value) {
    // Edit: can test stored key (no new key required) OR new key if entered
    return true;
  }
  // Create: must have an API key entered
  return !!form.value.apiKey?.trim();
});

const testKeySource = computed(() => {
  if (isEditMode.value && form.value.apiKey?.trim()) return 'new-key';
  if (isEditMode.value) return 'stored';
  return 'form';
});

const testKeyHint = computed(() => {
  if (testKeySource.value === 'stored') {
    return props.provider?.apiKey || '(stored, encrypted)';
  }
  const k = form.value.apiKey || '';
  if (!k) return '(not entered)';
  return k.substring(0, 5) + '...' + k.slice(-4);
});

async function handleTest() {
  if (!canTest.value) {
    message.warning(t('settings.providerForm.messages.enterKeyBeforeTest'));
    activeTab.value = 'authentication';
    return;
  }

  testStatus.value = 'testing';
  testMessage.value = '';
  testLatencyMs.value = 0;
  const t0 = Date.now();

  try {
    let result: { success: boolean; message: string };

    if (testKeySource.value === 'stored' && props.provider?.id) {
      // Edit mode, test the stored (encrypted) key
      result = await llmConfigApi.testConnection(props.provider.id);
    } else {
      // Create mode or edit with a new key entered
      result = await llmConfigApi.testKey({
        providerType: form.value.provider,
        apiKey: form.value.apiKey!,
        baseUrl: form.value.apiEndpoint || undefined,
      });
    }

    testLatencyMs.value = Date.now() - t0;
    testStatus.value = result.success ? 'success' : 'error';
    testMessage.value = result.message;
  } catch (err: unknown) {
    testLatencyMs.value = Date.now() - t0;
    testStatus.value = 'error';
    testMessage.value = err instanceof Error ? err.message : t('settings.providerForm.messages.connectionTestFailed');
  }
}

function resetTestState() {
  testStatus.value = 'idle';
  testMessage.value = '';
  testLatencyMs.value = 0;
}

// ==================== VALIDATION ====================

const formRules = computed(() => ({
  displayName: [{ required: true, message: t('settings.providerForm.validation.displayNameRequired'), trigger: 'blur' }],
  modelId: [{ required: true, message: t('settings.providerForm.validation.modelIdRequired'), trigger: 'blur' }],
}));

// ==================== WATCH FOR EDIT MODE ====================

const isEditMode = computed(() => !!props.provider);
const modalTitle = computed(() => (isEditMode.value ? t('settings.providerForm.title.edit') : t('settings.providerForm.title.create')));

watch(
  () => props.show,
  (newVal) => {
    if (newVal) {
      activeTab.value = 'general';
      resetTestState();
      if (props.provider) {
        // Edit mode - populate form
        form.value = {
          name: props.provider.name || '',
          displayName: props.provider.displayName,
          provider: props.provider.provider,
          modelId: props.provider.modelId,
          apiKey: '', // Don't populate for security
          apiEndpoint: props.provider.apiEndpoint || '',
          enabled: props.provider.enabled,
          isDefault: props.provider.isDefault,
          maxTokens: props.provider.maxTokens ?? 4096,
          temperature: props.provider.temperature ?? 0.7,
          topP: props.provider.topP ?? 1.0,
        };
      } else {
        // Create mode - reset form (pre-fill endpoint from the default provider)
        form.value = {
          name: '',
          displayName: '',
          provider: 'anthropic',
          modelId: '',
          apiKey: '',
          apiEndpoint: PROVIDER_DEFAULT_ENDPOINTS['anthropic'] ?? '',
          enabled: true,
          isDefault: false,
          maxTokens: 4096,
          temperature: 0.7,
          topP: 1.0,
        };
      }
    }
  }
);

// Reset test when API key or provider changes
watch(() => [form.value.apiKey, form.value.provider, form.value.apiEndpoint], () => {
  if (testStatus.value !== 'idle') resetTestState();
});

// Auto-fill the API endpoint when the provider type changes (create mode only —
// provider is locked in edit mode). "custom" (and per-resource "azure-openai")
// have no default, so we leave the endpoint for the user to fill. We only
// overwrite an endpoint that is empty or one of our known defaults, so a URL the
// user typed by hand is never clobbered.
watch(
  () => form.value.provider,
  (provider) => {
    if (isEditMode.value) return;
    const current = form.value.apiEndpoint?.trim() ?? '';
    const canOverwrite = current === '' || isKnownDefaultEndpoint(current);
    if (!canOverwrite) return;
    form.value.apiEndpoint = PROVIDER_DEFAULT_ENDPOINTS[provider] ?? '';
  }
);

// ==================== ACTIONS ====================

function closeModal() {
  emit('update:show', false);
}

async function handleSave() {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning(t('settings.providerForm.messages.fillRequired'));
    activeTab.value = 'general';
    return;
  }

  // Auto-generate name from displayName if not provided
  if (!form.value.name) {
    form.value.name = form.value.displayName
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
  }

  // In edit mode, omit apiKey from payload if user left the new-key field empty
  const payload = { ...form.value };
  if (isEditMode.value && !payload.apiKey) {
    delete payload.apiKey;
  }

  emit('save', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="modalTitle"
    :style="{ maxWidth: '860px', width: '95vw' }"
    :mask-closable="false"
    @update:show="$emit('update:show', $event)"
  >
    <NForm
      ref="formRef"
      :model="form"
      :rules="formRules"
      label-placement="top"
    >
      <TfoVerticalTabs
        v-model="activeTab"
        :tabs="formTabs"
        :descriptions="tabDescriptions"
        boxed
      >
        <!-- Status dot on the Test tab rail item -->
        <template #rail-item-extra="{ tab }">
          <span
            v-if="tab.key === 'test' && testStatus !== 'idle'"
            class="test-dot"
            :class="testStatus"
          />
        </template>

        <!-- General Tab -->
        <template #general>
              <NFormItem
                :label="t('settings.providerForm.labels.providerType')"
                path="provider"
              >
                <TfoSelect
                  v-model:value="form.provider"
                  :options="providerTypeOptions"
                  :disabled="isEditMode"
                  :render-label="renderProviderLabel"
                  :render-tag="renderProviderTag"
                />
                <template
                  v-if="isEditMode"
                  #feedback
                >
                  <span class="form-hint">{{ t('settings.providerForm.hints.providerTypeLocked') }}</span>
                </template>
              </NFormItem>

              <NFormItem
                :label="t('settings.providerForm.labels.displayName')"
                path="displayName"
                required
              >
                <NInput
                  v-model:value="form.displayName"
                  :placeholder="t('settings.providerForm.placeholders.displayName')"
                />
              </NFormItem>

              <NFormItem
                :label="t('settings.providerForm.labels.modelId')"
                path="modelId"
                required
              >
                <NInput
                  v-model:value="form.modelId"
                  :placeholder="t('settings.providerForm.placeholders.modelId')"
                />
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.modelId') }}</span>
                </template>
              </NFormItem>

              <NFormItem :label="t('settings.providerForm.labels.internalName')">
                <NInput
                  v-model:value="form.name"
                  :placeholder="t('settings.providerForm.placeholders.internalName')"
                />
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.internalName') }}</span>
                </template>
              </NFormItem>
            </template>

            <!-- Authentication Tab -->
            <template #authentication>
              <!-- Edit mode: show current masked key hint -->
              <template v-if="isEditMode && props.provider?.apiKey">
                <NFormItem :label="t('settings.providerForm.labels.currentApiKey')">
                  <NInput
                    :value="props.provider.apiKey"
                    type="password"
                    readonly
                    :input-props="{ style: 'cursor: default; opacity: 0.7;' }"
                  >
                    <template #suffix>
                      <TfoIcon
                        icon="carbon:locked"
                        style="color: var(--n-text-color-3); font-size: 14px;"
                      />
                    </template>
                  </NInput>
                  <template #feedback>
                    <span class="form-hint">{{ t('settings.providerForm.hints.currentApiKey') }}</span>
                  </template>
                </NFormItem>

                <NFormItem :label="t('settings.providerForm.labels.newApiKey')">
                  <NInput
                    v-model:value="form.apiKey"
                    type="password"
                    show-password-on="click"
                    :placeholder="t('settings.providerForm.placeholders.newApiKey')"
                    clearable
                  />
                  <template #feedback>
                    <span class="form-hint">{{ t('settings.providerForm.hints.newApiKey') }}</span>
                  </template>
                </NFormItem>
              </template>

              <!-- Create mode: standard API key input -->
              <template v-else>
                <NFormItem :label="t('settings.providerForm.labels.apiKey')">
                  <NInput
                    v-model:value="form.apiKey"
                    type="password"
                    show-password-on="click"
                    :placeholder="t('settings.providerForm.placeholders.apiKey')"
                  />
                  <template #feedback>
                    <span class="form-hint">{{ t('settings.providerForm.hints.apiKey') }}</span>
                  </template>
                </NFormItem>
              </template>

              <NFormItem :label="t('settings.providerForm.labels.apiEndpoint')">
                <NInput
                  v-model:value="form.apiEndpoint"
                  :placeholder="brandDefaults.exampleUrl('api', '/v1')"
                />
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.apiEndpoint') }}</span>
                </template>
              </NFormItem>

              <!-- Bedrock Mantle: region-specific base URL + Bedrock API key hint -->
              <div
                v-if="form.provider === 'bedrock-mantle'"
                class="info-box"
              >
                <TfoIcon
                  icon="logos:aws"
                  class="info-icon"
                />
                <div class="info-content">
                  <strong>{{ t('settings.providerForm.info.bedrockRegionLabel') }}</strong> {{ t('settings.providerForm.info.bedrockRegionBody') }}
                </div>
              </div>

              <div class="info-box">
                <TfoIcon
                  icon="carbon:information"
                  class="info-icon"
                />
                <div class="info-content">
                  <strong>{{ t('settings.providerForm.info.securityNoteLabel') }}</strong> {{ t('settings.providerForm.info.securityNoteBody') }}
                </div>
              </div>
            </template>

            <!-- Parameters Tab -->
            <template #parameters>
              <NFormItem :label="t('settings.providerForm.labels.maxTokens')">
                <NInputNumber
                  v-model:value="form.maxTokens"
                  :min="1"
                  :max="100000"
                  style="width: 100%"
                >
                  <template #suffix>
                    {{ t('settings.providerForm.suffix.tokens') }}
                  </template>
                </NInputNumber>
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.maxTokens') }}</span>
                </template>
              </NFormItem>

              <NFormItem :label="t('settings.providerForm.labels.temperature')">
                <NInputNumber
                  v-model:value="form.temperature"
                  :min="0"
                  :max="2"
                  :step="0.1"
                  style="width: 100%"
                >
                  <template #suffix>
                    {{ form.temperature }}
                  </template>
                </NInputNumber>
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.temperature') }}</span>
                </template>
              </NFormItem>

              <NFormItem :label="t('settings.providerForm.labels.topP')">
                <NInputNumber
                  v-model:value="form.topP"
                  :min="0"
                  :max="1"
                  :step="0.1"
                  style="width: 100%"
                >
                  <template #suffix>
                    {{ form.topP }}
                  </template>
                </NInputNumber>
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.topP') }}</span>
                </template>
              </NFormItem>

              <div class="info-box">
                <TfoIcon
                  icon="carbon:information"
                  class="info-icon"
                />
                <div class="info-content">
                  <strong>{{ t('settings.providerForm.info.recommendedSettings') }}</strong>
                  <ul>
                    <li>{{ t('settings.providerForm.info.recCode') }}</li>
                    <li>{{ t('settings.providerForm.info.recCreative') }}</li>
                    <li>{{ t('settings.providerForm.info.recAnalysis') }}</li>
                  </ul>
                </div>
              </div>
            </template>

            <!-- Advanced Tab -->
            <template #advanced>
              <NFormItem :label="t('settings.providerForm.labels.enableProvider')">
                <div class="checkbox-wrapper">
                  <NCheckbox v-model:checked="form.enabled">
                    {{ t('settings.providerForm.checkbox.enable') }}
                  </NCheckbox>
                </div>
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.enableProvider') }}</span>
                </template>
              </NFormItem>

              <NDivider style="margin: 16px 0">
                {{ t('settings.providerForm.divider.defaultConfig') }}
              </NDivider>

              <NFormItem :label="t('settings.providerForm.labels.setAsDefault')">
                <div class="checkbox-wrapper">
                  <NCheckbox v-model:checked="form.isDefault">
                    {{ t('settings.providerForm.checkbox.default') }}
                  </NCheckbox>
                </div>
                <template #feedback>
                  <span class="form-hint">{{ t('settings.providerForm.hints.setAsDefault') }}</span>
                </template>
              </NFormItem>

              <div class="info-box warning">
                <TfoIcon
                  icon="carbon:warning"
                  class="info-icon"
                />
                <div class="info-content">
                  <strong>{{ t('settings.providerForm.info.defaultNoteLabel') }}</strong> {{ t('settings.providerForm.info.defaultNoteBody') }}
                </div>
              </div>
            </template>

            <!-- ===== TEST TAB ===== -->
            <template #test>
              <!-- Provider summary -->
              <div class="test-summary">
                <div class="test-summary-row">
                  <span class="test-summary-label">{{ t('settings.providerForm.test.provider') }}</span>
                  <NTag
                    size="small"
                    :bordered="false"
                    type="info"
                  >
                    {{ form.provider }}
                  </NTag>
                </div>
                <div class="test-summary-row">
                  <span class="test-summary-label">{{ t('settings.providerForm.test.model') }}</span>
                  <span class="test-summary-value">{{ form.modelId || '—' }}</span>
                </div>
                <div class="test-summary-row">
                  <span class="test-summary-label">{{ t('settings.providerForm.test.apiKey') }}</span>
                  <span class="test-summary-value key-hint">{{ testKeyHint }}</span>
                </div>
                <div
                  v-if="form.apiEndpoint"
                  class="test-summary-row"
                >
                  <span class="test-summary-label">{{ t('settings.providerForm.test.endpoint') }}</span>
                  <span class="test-summary-value">{{ form.apiEndpoint }}</span>
                </div>
                <div
                  v-if="isEditMode && testKeySource === 'new-key'"
                  class="test-summary-row"
                >
                  <span class="test-summary-label">{{ t('settings.providerForm.test.keySource') }}</span>
                  <NTag
                    size="small"
                    :bordered="false"
                    type="warning"
                  >
                    {{ t('settings.providerForm.test.keySourceNew') }}
                  </NTag>
                </div>
                <div
                  v-if="isEditMode && testKeySource === 'stored'"
                  class="test-summary-row"
                >
                  <span class="test-summary-label">{{ t('settings.providerForm.test.keySource') }}</span>
                  <NTag
                    size="small"
                    :bordered="false"
                    type="default"
                  >
                    {{ t('settings.providerForm.test.keySourceStored') }}
                  </NTag>
                </div>
              </div>

              <!-- Warning if create mode and no key entered -->
              <div
                v-if="!canTest"
                class="info-box warning"
                style="margin-bottom: 16px;"
              >
                <TfoIcon
                  icon="carbon:warning"
                  class="info-icon"
                />
                <div class="info-content">
                  <strong>{{ t('settings.providerForm.test.apiKeyRequiredLabel') }}</strong> {{ t('settings.providerForm.test.apiKeyRequiredBody') }}
                </div>
              </div>

              <!-- Test button -->
              <NButton
                type="primary"
                :loading="testStatus === 'testing'"
                :disabled="!canTest || testStatus === 'testing'"
                style="width: 100%; height: 44px;"
                @click="handleTest"
              >
                <template #icon>
                  <NSpin
                    v-if="testStatus === 'testing'"
                    size="small"
                  />
                  <TfoIcon
                    v-else
                    icon="carbon:connection-signal"
                  />
                </template>
                {{ testStatus === 'testing' ? t('settings.providerForm.test.buttonTesting') : t('settings.providerForm.test.button') }}
              </NButton>

              <!-- Result panel -->
              <div
                v-if="testStatus === 'success'"
                class="test-result success"
              >
                <div class="test-result-header">
                  <TfoIcon
                    icon="carbon:checkmark-filled"
                    class="result-icon"
                  />
                  <span class="result-title">{{ t('settings.providerForm.test.success') }}</span>
                  <NTag
                    v-if="testLatencyMs"
                    size="small"
                    :bordered="false"
                    type="success"
                  >
                    {{ testLatencyMs }}ms
                  </NTag>
                </div>
                <p class="result-message">
                  {{ testMessage }}
                </p>
              </div>

              <div
                v-else-if="testStatus === 'error'"
                class="test-result error"
              >
                <div class="test-result-header">
                  <TfoIcon
                    icon="carbon:close-filled"
                    class="result-icon"
                  />
                  <span class="result-title">{{ t('settings.providerForm.test.failed') }}</span>
                  <NTag
                    v-if="testLatencyMs"
                    size="small"
                    :bordered="false"
                    type="error"
                  >
                    {{ testLatencyMs }}ms
                  </NTag>
                </div>
                <p class="result-message">
                  {{ testMessage }}
                </p>
              </div>

              <!-- Notes -->
              <div
                class="info-box"
                style="margin-top: 16px;"
              >
                <TfoIcon
                  icon="carbon:information"
                  class="info-icon"
                />
                <div class="info-content">
                  <strong>{{ t('settings.providerForm.test.howLabel') }}</strong>
                  <ul>
                    <li>{{ t('settings.providerForm.test.how1') }}</li>
                    <li>{{ t('settings.providerForm.test.how2') }}</li>
                    <li>{{ t('settings.providerForm.test.how3') }}</li>
                    <li>{{ t('settings.providerForm.test.how4') }}</li>
                  </ul>
                </div>
              </div>
        </template>
      </TfoVerticalTabs>
    </NForm>

    <template #footer>
      <div class="tfo-modal-footer">
        <NButton
          type="primary"
          ghost
          @click="closeModal"
        >
          <template #icon>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.cancel') }}
        </NButton>
        <NButton
          type="primary"
          ghost
          :disabled="!canTest || testStatus === 'testing'"
          style="margin-right: auto;"
          @click="activeTab = 'test'; handleTest()"
        >
          <template #icon>
            <TfoIcon icon="carbon:connection-signal" />
          </template>
          {{ t('settings.providerForm.buttons.test') }}
        </NButton>
        <NButton
          type="primary"
          @click="handleSave"
        >
          <template #icon>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ isEditMode ? t('common.saveChanges') : t('settings.providerForm.buttons.createProvider') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/llm/components/ProviderFormModal.scss"></style>
