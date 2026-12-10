<script setup lang="ts">
import { ref, computed, watch } from 'vue';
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
  NSlider,
  NText,
  useMessage,
} from 'naive-ui';
import type { FormInst } from 'naive-ui';
import type { LLMProvider, CreateLLMProviderRequest } from '@/api/llm-config';
import type { SamplingMode } from '@/types/llm';
import { brandDefaults } from '@/config';
import { useI18n } from 'vue-i18n';
import './custom-llm-icons';

const { t } = useI18n();

const props = defineProps<{
  show: boolean;
  provider?: LLMProvider | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', data: CreateLLMProviderRequest | Partial<LLMProvider>): void;
}>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);

// ==================== FORM TABS ====================

type FormTab = 'general' | 'authentication' | 'parameters' | 'advanced';

const activeTab = ref<FormTab>('general');

const formTabs = computed<{ label: string; value: FormTab; icon: string }[]>(() => [
  { label: t('settings.providerForm.tabs.general'), value: 'general', icon: 'carbon:settings' },
  { label: t('settings.providerForm.tabs.authentication'), value: 'authentication', icon: 'carbon:password' },
  { label: t('settings.providerForm.tabs.parameters'), value: 'parameters', icon: 'carbon:adjust' },
  { label: t('settings.providerForm.tabs.advanced'), value: 'advanced', icon: 'carbon:advanced' },
]);

const tabDescriptions = computed<Record<FormTab, string>>(() => ({
  general: t('settings.providerForm.descAlt.general'),
  authentication: t('settings.providerForm.descAlt.authentication'),
  parameters: t('settings.providerForm.descAlt.parameters'),
  advanced: t('settings.providerForm.desc.advanced'),
}));

// ==================== PROVIDER OPTIONS ====================

const providerTypeOptions = [
  { label: 'Anthropic Claude', value: 'anthropic', icon: 'simple-icons:anthropic' },
  { label: 'OpenAI GPT', value: 'openai', icon: 'simple-icons:openai' },
  { label: 'Google Gemini', value: 'google', icon: 'simple-icons:google' },
  { label: 'DeepSeek', value: 'deepseek', icon: 'simple-icons:deepseek' },
  { label: 'Qwen (Alibaba)', value: 'qwen', icon: 'simple-icons:qwen' },
  { label: 'Ollama (Local)', value: 'ollama', icon: 'simple-icons:ollama' },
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
  { label: 'Custom', value: 'custom', icon: 'carbon:settings' },
];

const modelPresets: Record<string, string[]> = {
  // 2026-08 refresh — current generations; legacy models archived in
  // types/llm.ts DEFAULT_MODELS (commented) and provider adapters.
  anthropic: ['claude-fable-1', 'claude-mythos-preview', 'claude-opus-4-8', 'claude-sonnet-4-7', 'claude-haiku-4-7', 'claude-sonnet-4-6', 'claude-haiku-4-5'],
  openai: ['gpt-5.5-pro', 'gpt-5.5', 'gpt-5', 'gpt-4.1', 'gpt-4.1-mini', 'o3'],
  google: ['gemini-3.6-pro-preview', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.1-pro-preview', 'gemini-3.1-flash-lite', 'gemini-2.5-pro', 'gemini-2.5-flash'],
  deepseek: ['deepseek-v4-pro', 'deepseek-v4-flash', 'deepseek-v3.2', 'deepseek-chat', 'deepseek-reasoner'],
  qwen: ['qwen3.6-max-preview', 'qwen3.6-plus', 'qwen3.6-flash', 'qwen3.6-35b-a3b', 'qwen3.5-plus', 'qwen3-max'],
  ollama: ['llama4:maverick-17b', 'gemma4:26b', 'qwen3:32b', 'deepseek-r1:70b', 'llama3.3:70b', 'phi4:14b'],
  mistral: ['mistral-medium-2508', 'mistral-large-2411', 'mistral-small-2506', 'codestral-2508'],
  grok: ['grok-4.20-0309-reasoning', 'grok-4.20-0309-non-reasoning', 'grok-4-1-fast-reasoning', 'grok-3'],
  kimi: ['kimi-k2.6', 'kimi-k2.5', 'moonshot-v1-128k', 'moonshot-v1-32k'],
  zhipu: ['glm-5.1', 'glm-5', 'glm-4.7', 'glm-4.5', 'glm-4-flash'],
  mimo: ['mimo-v2-pro', 'mimo-v2-flash', 'mimo-v2-omni', 'mimo-7b'],
  openrouter: ['anthropic/claude-fable-1', 'anthropic/claude-opus-4-8', 'openai/gpt-5.6-pro', 'google/gemini-3.6-pro-preview', 'deepseek/deepseek-v4.1-pro', 'qwen/qwen3.7-max-preview', 'zhipu/glm-5.3'],
  groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'moonshotai/kimi-k2-instruct'],
  together: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct-Turbo'],
  fireworks: ['accounts/fireworks/models/llama-v3p3-70b-instruct', 'accounts/fireworks/models/deepseek-v3', 'accounts/fireworks/models/qwen2p5-72b-instruct'],
  perplexity: ['sonar-pro', 'sonar', 'sonar-reasoning-pro'],
  nvidia: ['meta/llama-3.3-70b-instruct', 'nvidia/llama-3.3-nemotron-super-49b-v1', 'deepseek-ai/deepseek-r1'],
  'azure-openai': ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1'],
  deepinfra: ['meta-llama/Llama-3.3-70B-Instruct', 'deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct'],
  custom: [],
};

// ==================== FORM DATA ====================

const form = ref<{
  // General
  name: string;
  displayName: string;
  provider: string;
  modelId: string;

  // Authentication
  apiKey: string;
  apiEndpoint: string;

  // Parameters
  maxTokens: number;
  temperature: number;
  topP: number;
  samplingMode: SamplingMode;

  // Advanced
  enabled: boolean;
  isDefault: boolean;
}>({
  name: '',
  displayName: '',
  provider: 'anthropic',
  modelId: '',
  apiKey: '',
  apiEndpoint: '',
  maxTokens: 4096,
  temperature: 0.7,
  topP: 1.0,
  samplingMode: 'auto' as SamplingMode,
  enabled: true,
  isDefault: false,
});

const modelOptions = computed(() => {
  const presets = modelPresets[form.value.provider] || [];
  return presets.map(m => ({ label: m, value: m }));
});

const isEditMode = computed(() => !!props.provider);
const modalTitle = computed(() => isEditMode.value ? t('settings.providerForm.title.edit') : t('settings.providerForm.title.create'));

// ==================== WATCHERS ====================

watch(() => props.show, (show) => {
  if (show) {
    if (props.provider) {
      // Edit mode
      form.value = {
        name: props.provider.name || '',
        displayName: props.provider.displayName,
        provider: props.provider.provider,
        modelId: props.provider.modelId,
        apiKey: '',
        apiEndpoint: props.provider.apiEndpoint || '',
        maxTokens: props.provider.maxTokens ?? 4096,
        temperature: props.provider.temperature ?? 0.7,
        topP: props.provider.topP ?? 1.0,
        samplingMode: props.provider.samplingMode || 'auto',
        enabled: props.provider.enabled,
        isDefault: props.provider.isDefault,
      };
    } else {
      // Create mode
      form.value = {
        name: '',
        displayName: '',
        provider: 'anthropic',
        modelId: '',
        apiKey: '',
        apiEndpoint: '',
        maxTokens: 4096,
        temperature: 0.7,
        topP: 1.0,
        samplingMode: 'auto',
        enabled: true,
        isDefault: false,
      };
    }
    activeTab.value = 'general';
  }
});

watch(() => form.value.provider, () => {
  // Reset model when provider changes
  form.value.modelId = '';
});

// ==================== METHODS ====================

function handleClose() {
  emit('update:show', false);
}

async function handleSave() {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning(t('settings.providerForm.messages.fillRequired'));
    return;
  }

  if (!form.value.displayName || !form.value.modelId) {
    message.warning(t('settings.providerForm.messages.nameModelRequired'));
    return;
  }

  emit('save', form.value);
}

function handleTabChange(tab: FormTab) {
  activeTab.value = tab;
}
</script>

<template>
  <n-modal
    :show="show"
    :mask-closable="false"
    preset="card"
    :title="modalTitle"
    class="provider-form-modal"
    style="width: 900px; max-width: 95vw"
    @update:show="handleClose"
  >
    <div class="modal-content">
      <!-- Vertical Tabs -->
      <div class="vertical-tabs">
        <div
          v-for="tab in formTabs"
          :key="tab.value"
          class="tab-item"
          :class="{ active: activeTab === tab.value }"
          @click="handleTabChange(tab.value)"
        >
          <TfoIcon
            :icon="tab.icon"
            class="tab-icon"
          />
          <span class="tab-label">{{ tab.label }}</span>
        </div>
      </div>

      <!-- Form Content -->
      <div class="form-content">
        <div class="tab-description">
          <TfoIcon icon="carbon:information" />
          <span>{{ tabDescriptions[activeTab] }}</span>
        </div>

        <n-form
          ref="formRef"
          :model="form"
          label-placement="top"
          label-width="120"
        >
          <!-- General Tab -->
          <div
            v-show="activeTab === 'general'"
            class="tab-panel"
          >
            <n-form-item
              :label="t('settings.providerForm.labels.providerType')"
              required
            >
              <TfoSelect
                v-model:value="form.provider"
                :options="providerTypeOptions"
                :disabled="isEditMode"
              />
            </n-form-item>

            <n-form-item
              :label="t('settings.providerForm.labels.displayName')"
              required
            >
              <n-input
                v-model:value="form.displayName"
                :placeholder="t('settings.providerForm.placeholders.displayNameAlt')"
              />
            </n-form-item>

            <n-form-item
              :label="t('settings.providerForm.labels.modelId')"
              required
            >
              <TfoSelect
                v-if="modelOptions.length > 0"
                v-model:value="form.modelId"
                :options="modelOptions"
                filterable
                tag
                :placeholder="t('settings.providerForm.placeholders.modelIdSelect')"
              />
              <n-input
                v-else
                v-model:value="form.modelId"
                :placeholder="t('settings.providerForm.placeholders.modelIdInput')"
              />
            </n-form-item>

            <n-form-item :label="t('settings.providerForm.labels.internalName')">
              <n-input
                v-model:value="form.name"
                :placeholder="t('settings.providerForm.placeholders.internalNameAlt')"
              />
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.internalNameAlt') }}
                </n-text>
              </template>
            </n-form-item>
          </div>

          <!-- Authentication Tab -->
          <div
            v-show="activeTab === 'authentication'"
            class="tab-panel"
          >
            <n-form-item
              :label="t('settings.providerForm.labels.apiKey')"
              :required="form.provider !== 'ollama'"
            >
              <n-input
                v-model:value="form.apiKey"
                type="password"
                show-password-on="click"
                :placeholder="isEditMode ? t('settings.providerForm.placeholders.apiKeyKeep') : t('settings.providerForm.placeholders.apiKeyEnter')"
              />
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.apiKeyEncrypted') }}
                </n-text>
              </template>
            </n-form-item>

            <n-form-item :label="t('settings.providerForm.labels.apiEndpoint')">
              <n-input
                v-model:value="form.apiEndpoint"
                :placeholder="brandDefaults.exampleUrl('api', '/v1')"
              />
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.apiEndpointAlt') }}
                </n-text>
              </template>
            </n-form-item>

            <div
              v-if="form.provider === 'ollama'"
              class="info-box"
            >
              <TfoIcon icon="carbon:information" />
              <div>
                <strong>{{ t('settings.providerForm.info.ollamaTitle') }}</strong>
                <p>{{ t('settings.providerForm.info.ollamaBody1') }} <code>http://localhost:11434</code></p>
                <p>{{ t('settings.providerForm.info.ollamaBody2') }}</p>
              </div>
            </div>
          </div>

          <!-- Parameters Tab -->
          <div
            v-show="activeTab === 'parameters'"
            class="tab-panel"
          >
            <n-form-item :label="t('settings.providerForm.labels.maxTokens')">
              <n-input-number
                v-model:value="form.maxTokens"
                :min="1"
                :max="100000"
                :step="256"
                style="width: 100%"
              />
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.maxTokensAlt') }}
                </n-text>
              </template>
            </n-form-item>

            <n-form-item :label="t('settings.providerForm.labels.temperature')">
              <div class="slider-container">
                <n-slider
                  v-model:value="form.temperature"
                  :min="0"
                  :max="2"
                  :step="0.1"
                  :marks="{ 0: t('settings.providerForm.slider.precise'), 1: t('settings.providerForm.slider.balanced'), 2: t('settings.providerForm.slider.creative') }"
                />
                <div class="slider-value">
                  {{ form.temperature }}
                </div>
              </div>
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.temperatureAlt') }}
                </n-text>
              </template>
            </n-form-item>

            <n-form-item :label="t('settings.providerForm.labels.topPNucleus')">
              <div class="slider-container">
                <n-slider
                  v-model:value="form.topP"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  :marks="{ 0: '0', 0.5: '0.5', 1: '1' }"
                />
                <div class="slider-value">
                  {{ form.topP }}
                </div>
              </div>
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.topPAlt') }}
                </n-text>
              </template>
            </n-form-item>

            <n-form-item :label="t('settings.providerForm.labels.samplingMode')">
              <TfoSelect
                v-model:value="form.samplingMode"
                :options="[
                  { label: t('settings.providerForm.sampling.auto'), value: 'auto' },
                  { label: t('settings.providerForm.sampling.temperature'), value: 'temperature' },
                  { label: t('settings.providerForm.sampling.topP'), value: 'top_p' },
                ]"
              />
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.samplingMode') }}
                </n-text>
              </template>
            </n-form-item>
          </div>

          <!-- Advanced Tab -->
          <div
            v-show="activeTab === 'advanced'"
            class="tab-panel"
          >
            <n-form-item>
              <n-checkbox v-model:checked="form.enabled">
                {{ t('settings.providerForm.checkbox.enableAlt') }}
              </n-checkbox>
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.enableAlt') }}
                </n-text>
              </template>
            </n-form-item>

            <n-form-item>
              <n-checkbox v-model:checked="form.isDefault">
                {{ t('settings.providerForm.checkbox.defaultAlt') }}
              </n-checkbox>
              <template #feedback>
                <n-text
                  depth="3"
                  style="font-size: 12px"
                >
                  {{ t('settings.providerForm.hints.setAsDefaultAlt') }}
                </n-text>
              </template>
            </n-form-item>

            <div class="info-box">
              <TfoIcon icon="carbon:information" />
              <div>
                <strong>{{ t('settings.providerForm.info.providerConfigTitle') }}</strong>
                <p>{{ t('settings.providerForm.info.providerConfigBody1') }}</p>
                <p>{{ t('settings.providerForm.info.providerConfigBody2') }}</p>
              </div>
            </div>
          </div>
        </n-form>
      </div>
    </div>

    <template #footer>
      <div class="tfo-modal-footer">
        <n-button @click="handleClose">
          {{ t('common.cancel') }}
        </n-button>
        <n-button
          type="primary"
          @click="handleSave"
        >
          {{ isEditMode ? t('common.saveChanges') : t('settings.providerForm.buttons.createProvider') }}
        </n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/llm/ProviderFormModal.scss"></style>