<script setup lang="ts">
import { h, ref, computed, onMounted } from 'vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect, TfoFilterSection, TfoButton } from "@/platform";
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import TfoTableActionMenu from '@/platform/components/tables/TfoTableActionMenu.vue';
import LlmUsageCharts from './components/LlmUsageCharts.vue';
import {
  NButton,
  NButtonGroup,
  NInput,
  NTag,
  NText,
  NSwitch,
  NTooltip,
  useMessage,
  useDialog,
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import { useStatPanelsFromRegistry } from '@/composables/useStatPanelsFromRegistry';
import ProviderFormModal from './components/ProviderFormModal.vue';
import { llmConfigApi, type LLMProvider, type CreateLLMProviderRequest } from '@/api/llm-config';
import { exportToCSV, exportToJSON, getExportFilename } from '@/utils/export';
import { useLLMStore } from '@/store';
import { getApiErrorMessage } from '@/utils/api-error';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();
const llmStore = useLLMStore();

// ==================== DATA ====================

const providers = ref<LLMProvider[]>([]);
const isLoading = ref(false);
const showFormModal = ref(false);
const selectedProvider = ref<LLMProvider | null>(null);
const testingProviderId = ref<string | null>(null);

// Filters (provider + status are multi-select; empty array = all)
const searchQuery = ref('');
const filterProvider = ref<string[]>([]);
const filterStatus = ref<string[]>([]);

// Standard TFO filter actions: Apply re-fetches with current filters; Refresh
// clears the filters and reloads.
function applyFilters(): void {
  void loadProviders();
}
function resetFilters(): void {
  searchQuery.value = '';
  filterProvider.value = [];
  filterStatus.value = [];
  void loadProviders();
}

const providerTypeOptions = [
  ...[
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
  ].sort((a, b) => a.label.localeCompare(b.label)),
];

const statusOptions = computed(() => [
  { label: t('settings.llm.status.enabled'), value: 'enabled' },
  { label: t('settings.llm.status.disabled'), value: 'disabled' },
]);

// ==================== COMPUTED ====================

const filteredProviders = computed(() => {
  let result = providers.value;

  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    result = result.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.modelId.toLowerCase().includes(q) ||
        p.provider.toLowerCase().includes(q)
    );
  }

  if (filterProvider.value.length) {
    result = result.filter((p) => filterProvider.value.includes(p.provider));
  }

  if (filterStatus.value.length) {
    result = result.filter((p) =>
      filterStatus.value.includes(p.enabled ? 'enabled' : 'disabled'),
    );
  }

  return result.slice().sort((a, b) => a.displayName.localeCompare(b.displayName));
});

// Pagination is handled by <TfoDataTable> internally (page-size selector + paging).

// Stats
const totalProviders = computed(() => providers.value.length);
const enabledProviders = computed(() => providers.value.filter((p) => p.enabled).length);
const defaultProvider = computed(() => providers.value.find((p) => p.isDefault));
const defaultProviderName = computed(() => defaultProvider.value?.displayName || t('common.none'));
const providerTypes = computed(() => {
  const types = new Set(providers.value.map((p) => p.provider));
  return types.size;
});

// Stat panels from registry (LLM20001-LLM20004)
const statCards = useStatPanelsFromRegistry(
  ['LLM20001', 'LLM20002', 'LLM20003', 'LLM20004'],
  {
    LLM20001: totalProviders,
    LLM20002: enabledProviders,
    LLM20003: defaultProviderName,
    LLM20004: providerTypes,
  },
  undefined,
  { sizeOverride: "default" },
);

// ==================== FUNCTIONS ====================

function getProviderIcon(provider: string): string {
  const option = providerTypeOptions.find((o) => o.value === provider);
  return option?.icon || 'carbon:ai-status';
}

function getProviderColor(provider: string): { color: string; bg: string } {
  const colors: Record<string, { color: string; bg: string }> = {
    anthropic: { color: '#D97757', bg: 'rgba(217, 119, 87, 0.1)' },
    openai: { color: '#10a37f', bg: 'rgba(16, 163, 127, 0.1)' },
    google: { color: '#4285f4', bg: 'rgba(66, 133, 244, 0.1)' },
    deepseek: { color: '#4D6BFE', bg: 'rgba(77, 107, 254, 0.1)' },
    qwen: { color: '#ff6a00', bg: 'rgba(255, 106, 0, 0.1)' },
    ollama: { color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.1)' },
    mistral: { color: '#F70000', bg: 'rgba(247, 0, 0, 0.1)' },
    // xAI Grok's brand is monochrome black — use theme-adaptive tokens so the
    // name/badge stay legible in BOTH light and dark themes (was #000000 → invisible on dark).
    grok: { color: 'var(--text-primary)', bg: 'var(--bg-tertiary)' },
    kimi: { color: '#6C5CE7', bg: 'rgba(108, 92, 231, 0.1)' },
    zhipu: { color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.1)' },
    mimo: { color: '#FF6900', bg: 'rgba(255, 105, 0, 0.1)' },
    openrouter: { color: '#6467F2', bg: 'rgba(100, 103, 242, 0.1)' },
    groq: { color: '#F55036', bg: 'rgba(245, 80, 54, 0.1)' },
    together: { color: '#0F6FFF', bg: 'rgba(15, 111, 255, 0.1)' },
    fireworks: { color: '#6720FF', bg: 'rgba(103, 32, 255, 0.1)' },
    perplexity: { color: '#20808D', bg: 'rgba(32, 128, 141, 0.1)' },
    nvidia: { color: '#76B900', bg: 'rgba(118, 185, 0, 0.1)' },
    'azure-openai': { color: '#0078D4', bg: 'rgba(0, 120, 212, 0.1)' },
    deepinfra: { color: '#4F46E5', bg: 'rgba(79, 70, 229, 0.1)' },
    custom: { color: '#64748b', bg: 'rgba(100, 116, 139, 0.1)' },
  };
  return colors[provider] || { color: '#6b7280', bg: 'rgba(107, 114, 128, 0.1)' };
}

const statusBadgeColors: Record<string, { bg: string; color: string }> = {
  enabled: { bg: 'rgba(16, 185, 129, 0.15)', color: '#10b981' },
  disabled: { bg: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' },
};

async function loadProviders() {
  isLoading.value = true;
  try {
    const response = await llmConfigApi.list();
    providers.value = response.data || [];
  } catch (error) {
    console.error('Failed to load LLM providers:', error);
    providers.value = [];
    message.error(t('settings.llm.messages.loadFailed'));
  } finally {
    isLoading.value = false;
  }
}

function openCreateModal() {
  selectedProvider.value = null;
  showFormModal.value = true;
}

function openEditModal(provider: LLMProvider) {
  selectedProvider.value = provider;
  showFormModal.value = true;
}

async function handleSave(data: CreateLLMProviderRequest) {
  try {
    if (selectedProvider.value) {
      // Update existing provider
      await llmConfigApi.update(selectedProvider.value.id, data);
      message.success(t('settings.llm.messages.updated'));
    } else {
      // Create new provider
      await llmConfigApi.create(data);
      message.success(t('settings.llm.messages.created'));
    }
    showFormModal.value = false;
    await loadProviders();
  } catch (error: any) {
    message.error(getApiErrorMessage(error, t('settings.llm.messages.saveFailed')));
  }
}

async function handleDelete(provider: LLMProvider) {
  dialog.warning({
    title: t('settings.llm.dialog.deleteTitle'),
    content: t('settings.llm.dialog.deleteContent', { name: provider.displayName }),
    positiveText: t('settings.llm.actions.delete'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await llmConfigApi.delete(provider.id);
        message.success(t('settings.llm.messages.deleted'));
        await loadProviders();
      } catch (error) {
        message.error(t('settings.llm.messages.deleteFailed'));
      }
    },
  });
}

async function handleToggle(providerId: string) {
  const provider = providers.value.find((p) => p.id === providerId);
  if (!provider) return;

  try {
    await llmConfigApi.update(providerId, { enabled: !provider.enabled });
    await loadProviders();
    llmStore.loadProviders();
    message.success(provider.enabled ? t('settings.llm.messages.disabled') : t('settings.llm.messages.enabled'));
  } catch (error) {
    message.error(t('settings.llm.messages.toggleFailed'));
  }
}

async function handleSetDefault(provider: LLMProvider) {
  try {
    await llmConfigApi.setDefault(provider.id);
    message.success(t('settings.llm.messages.setDefault', { name: provider.displayName }));
    await loadProviders();
    llmStore.loadProviders();
  } catch (error) {
    message.error(t('settings.llm.messages.setDefaultFailed'));
  }
}

async function handleTestConnection(provider: LLMProvider) {
  testingProviderId.value = provider.id;
  try {
    const result = await llmConfigApi.testConnection(provider.id);
    if (result.success) {
      message.success(result.message || t('settings.llm.messages.connectionSuccess'));
    } else {
      message.error(result.message || t('settings.llm.messages.connectionFailed'));
    }
  } catch (error: any) {
    message.error(getApiErrorMessage(error, t('settings.llm.messages.connectionTestFailed')));
  } finally {
    testingProviderId.value = null;
  }
}

// Export functions
// Sanitized rows for the standard TfoDataTable CSV/JSON export buttons (via
// :export-data) — excludes apiKey/secret fields (the raw provider objects must
// never be exported).
const exportRows = computed(() =>
  filteredProviders.value.map((p) => ({
    'Display Name': p.displayName,
    Provider: p.provider,
    'Model ID': p.modelId,
    Status: p.enabled ? 'Enabled' : 'Disabled',
    Default: p.isDefault ? 'Yes' : 'No',
    'Max Tokens': p.maxTokens,
    Temperature: p.temperature,
    'Top P': p.topP,
    'Created At': p.createdAt,
  })),
);

// ==================== COLUMNS ====================

// Column type widened with the optional `subtitle` field that TfoDataTable reads
// to render the two-line header/subheader (global standard).
type LLMProviderColumn = DataTableColumns<LLMProvider>[number] & { subtitle?: string };
const columns = computed<LLMProviderColumn[]>(() => [
  {
    title: t('settings.llm.table.provider'),
    subtitle: t('settings.llm.table.providerSub'),
    key: 'displayName',
    width: 280,
    sorter: (a, b) => a.displayName.localeCompare(b.displayName),
    render(row) {
      const { color, bg } = getProviderColor(row.provider);
      return h('div', { class: 'provider-name-cell', style: { display: 'flex', alignItems: 'center', gap: '10px' } }, [
        h('div', {
          style: {
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: bg,
            flexShrink: '0',
          },
        }, [
          h(TfoIcon, { icon: getProviderIcon(row.provider), size: 16, style: { color } }),
        ]),
        h('div', { class: 'provider-cell-info' }, [
          h('div', { style: 'display: flex; align-items: center; gap: 6px' }, [
            h(NText, { strong: true, style: 'font-size: 12px; font-weight: 600' }, { default: () => row.displayName }),
            row.isDefault ? h(NTag, { type: 'warning', size: 'small', bordered: false }, { default: () => t('settings.llm.table.default') }) : null,
          ]),
          h(NText, { depth: 3, style: 'font-size: 11px; font-family: monospace' }, { default: () => row.modelId }),
        ]),
      ]);
    },
  },
  {
    title: t('settings.llm.table.type'),
    subtitle: t('settings.llm.table.typeSub'),
    key: 'provider',
    width: 140,
    align: 'center',
    sorter: (a, b) => a.provider.localeCompare(b.provider),
    render(row) {
      const { color, bg } = getProviderColor(row.provider);
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: `color: ${color}; background: ${bg}; font-weight: 700;`,
        },
        {
          default: () => row.provider.toUpperCase(),
          icon: () => h(TfoIcon, { icon: getProviderIcon(row.provider), size: 14, style: `color: ${color}` }),
        }
      );
    },
  },
  {
    title: t('settings.llm.table.status'),
    subtitle: t('settings.llm.table.statusSub'),
    key: 'enabled',
    width: 160,
    align: 'center',
    sorter: (a, b) => Number(a.enabled) - Number(b.enabled),
    render(row) {
      const status = row.enabled ? 'enabled' : 'disabled';
      const config = statusBadgeColors[status];
      return h('div', { style: 'display: flex; align-items: center; justify-content: center; gap: 8px' }, [
        h(NSwitch, {
          value: row.enabled,
          size: 'small',
          onUpdateValue: () => handleToggle(row.id),
        }),
        h('span', {
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            padding: '4px 12px',
            borderRadius: '4px',
            fontSize: '0.75rem',
            fontWeight: '600',
            backgroundColor: config.bg,
            color: config.color,
            textTransform: 'uppercase',
          },
        }, status),
      ]);
    },
  },
  {
    title: t('settings.llm.table.default'),
    subtitle: t('settings.llm.table.defaultSub'),
    key: 'isDefault',
    width: 100,
    align: 'center',
    sorter: (a, b) => Number(b.isDefault) - Number(a.isDefault),
    render(row) {
      if (row.isDefault) {
        return h(
          NTag,
          {
            type: 'warning',
            size: 'small',
            bordered: false,
            round: true,
          },
          {
            default: () => t('settings.llm.table.default'),
            icon: () => h(TfoIcon, { icon: 'carbon:star-filled', size: 14 }),
          }
        );
      }
      return h('span', { style: 'color: var(--n-text-color-3); font-size: 12px' }, '—');
    },
  },
  {
    title: t('settings.llm.table.maxTokens'),
    subtitle: t('settings.llm.table.maxTokensSub'),
    key: 'maxTokens',
    align: 'center',
    width: 120,
    sorter: (a, b) => (a.maxTokens || 4096) - (b.maxTokens || 4096),
    render(row) {
      return h('span', { style: 'font-weight: 600; font-size: 13px' }, (row.maxTokens || 4096).toLocaleString());
    },
  },
  {
    title: t('settings.llm.table.temperature'),
    subtitle: t('settings.llm.table.temperatureSub'),
    key: 'temperature',
    align: 'center',
    width: 120,
    sorter: (a, b) => (a.temperature ?? 0.7) - (b.temperature ?? 0.7),
    render(row) {
      return h('span', { style: 'font-weight: 600; font-size: 13px' }, (row.temperature ?? 0.7).toFixed(2));
    },
  },
  {
    title: t('settings.llm.table.actions'),
    key: 'actions',
    width: 90,
    align: 'center',
    fixed: 'right',
    render(row) {
      return h(TfoTableActionMenu, {
        actions: [
          {
            key: 'test',
            icon: 'carbon:connection-signal',
            label: t('settings.llm.actions.test'),
            disabled: testingProviderId.value === row.id,
          },
          {
            key: 'setDefault',
            icon: 'carbon:star',
            label: t('settings.llm.actions.setDefault'),
            disabled: row.isDefault,
          },
          { key: 'edit', icon: 'carbon:edit', label: t('settings.llm.actions.edit') },
          { type: 'divider' },
          { key: 'delete', icon: 'carbon:trash-can', label: t('settings.llm.actions.delete'), danger: true },
        ],
        onAction: (key: string) => {
          switch (key) {
            case 'test':
              handleTestConnection(row);
              break;
            case 'setDefault':
              handleSetDefault(row);
              break;
            case 'edit':
              openEditModal(row);
              break;
            case 'delete':
              handleDelete(row);
              break;
          }
        },
      });
    },
  },
]);

onMounted(() => {
  loadProviders();
});
</script>

<template>
  <div class="page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('settings.llm.header.title')"
      :subtitle="t('settings.llm.header.subtitle')"
    >
      <template #actions>
        <NTooltip placement="bottom">
          <template #trigger>
            <n-button
              type="primary"
              @click="openCreateModal"
            >
              <template #icon>
                <TfoIcon icon="carbon:add" />
              </template>
              {{ t('settings.llm.actions.addProvider') }}
            </n-button>
          </template>
          {{ t('settings.llm.actions.addProviderTooltip') }}
        </NTooltip>
      </template>
    </TfoPageHeader>

    <!-- Stats Row -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="stat in statCards"
        :key="stat.title"
        :label="stat.title"
        :value="String(stat.value)"
        :icon="stat.icon"
        :accent="(stat.color as 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default')"
        :value-color="stat.valueColor"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection :title="t('settings.llm.filters.title')" icon="filter">
      <template #actions>
        <TfoButton variant="primary" size="sm" @click="applyFilters">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" @click="resetFilters">
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
      <div class="filter-row">
        <NInput
          v-model:value="searchQuery"
          :placeholder="t('settings.llm.filters.searchPlaceholder')"
          clearable
        />
        <TfoSelect
          v-model:value="filterProvider"
          :options="providerTypeOptions"
          :placeholder="t('settings.llm.filters.allProviders')"
          multiple
          clearable
        />
        <TfoSelect
          v-model:value="filterStatus"
          :options="statusOptions"
          :placeholder="t('settings.llm.filters.allStatus')"
          multiple
          clearable
        />
      </div>
    </TfoFilterSection>

    <!-- BYOLLM usage / utilisation + token charts (LLM10004-LLM10007) -->
    <LlmUsageCharts :providers="filteredProviders" :loading="isLoading" />

    <!-- Data Table -->
    <!-- datatableId: LLM30001 -->
    <TfoDataTable
      :title="t('page.llm.title')"
      icon="carbon:ai-status"
      :columns="columns"
      :data="filteredProviders"
      :loading="isLoading"
      :scroll-x="1200"
      :row-key="(row: LLMProvider) => row.id"
      size="small"
      searchable
      :search-placeholder="t('settings.llm.filters.searchPlaceholder')"
      :search-columns="['displayName', 'provider', 'modelId']"
      show-count
      :count-label="t('settings.llm.count')"
      exportable
      export-filename="llm-providers"
      :export-data="exportRows"
    />


    <!-- Form Modal (Create/Edit) -->
    <ProviderFormModal
      v-model:show="showFormModal"
      :provider="selectedProvider"
      @save="handleSave"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/llm/index.scss"></style>