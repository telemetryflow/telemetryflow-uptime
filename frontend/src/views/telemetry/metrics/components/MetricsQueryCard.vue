<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoCard, TfoIcon, TfoBadge } from "@/platform";
import { brandDefaults } from "@/config";

interface Props {
  suggestions: string[];
  loading: boolean;
  timeRangeLabel: string;
  refreshIntervalLabel: string;
}
defineProps<Props>();

const emit = defineEmits<{
  input: [];
  keydown: [event: KeyboardEvent];
  execute: [];
  select: [metric: string];
  clear: [];
}>();

const { t } = useI18n();

// Two-way bound query text + suggestion dropdown UI state (owned by the page
// composable, edited here).
const query = defineModel<string>("query", { required: true });
const showSuggestions = defineModel<boolean>("showSuggestions", { required: true });
const selectedSuggestionIndex = defineModel<number>("selectedSuggestionIndex", { required: true });
</script>

<template>
  <TfoCard :title="t('telemetry.metrics.query')" icon="search" class="query-card">
    <template #actions>
      <n-tooltip>
        <template #trigger>
          <button type="button" class="syntax-button">
            <TfoIcon icon="help" :size="14" />
            <span>{{ t('telemetry.metrics.tfqlSyntax') }}</span>
          </button>
        </template>
        <div class="syntax-tooltip">
          <div class="syntax-title">
            {{ brandDefaults.queryLanguageName }} (TFQL)
          </div>
          <div class="syntax-examples">
            <code>metric_name</code> - {{ t('telemetry.metrics.syntaxQueryMetric') }}<br />
            <code>metric{label="value"}</code> - {{ t('telemetry.metrics.syntaxFilterLabel') }}<br />
            <code>rate(metric[5m])</code> - {{ t('telemetry.metrics.syntaxRateFunc') }}<br />
            <code>sum(metric) by (label)</code> - {{ t('telemetry.metrics.syntaxAggregation') }}
          </div>
        </div>
      </n-tooltip>
    </template>

    <div class="query-bar">
      <div class="query-input-wrapper">
        <TfoIcon class="query-search-ico" icon="search" :size="16" />

        <input
          v-model="query"
          type="text"
          class="query-input"
          :placeholder="t('telemetry.metrics.queryPlaceholder')"
          @input="emit('input')"
          @keydown="emit('keydown', $event)"
          @focus="emit('input')"
        />

        <div class="query-actions">
          <button
            type="button"
            class="query-btn query-btn--ghost"
            :disabled="!query"
            :title="t('telemetry.metrics.clearQuery')"
            @click="emit('clear')"
          >
            <TfoIcon icon="reset" :size="14" />
            <span>{{ t('common.clear') }}</span>
          </button>

          <button
            type="button"
            class="query-btn query-btn--primary"
            :class="{ 'is-loading': loading }"
            :disabled="loading"
            @click="emit('execute')"
          >
            <TfoIcon :icon="loading ? 'renew' : 'search'" :size="14" />
            <span>{{ t('common.search') }}</span>
          </button>
        </div>

        <!-- Autocomplete Suggestions -->
        <Transition name="dropdown">
          <div
            v-if="showSuggestions && suggestions.length > 0"
            class="suggestions-dropdown"
          >
            <div class="suggestions-header">
              <TfoIcon icon="idea" />
              <span>{{ t('telemetry.metrics.suggestions') }}</span>
              <span class="hint">{{ t('telemetry.metrics.suggestionsHint') }}</span>
            </div>
            <div class="suggestions-list">
              <div
                v-for="(suggestion, index) in suggestions"
                :key="suggestion"
                class="suggestion-item"
                :class="{ selected: index === selectedSuggestionIndex }"
                @click="emit('select', suggestion)"
                @mouseenter="selectedSuggestionIndex = index"
              >
                <TfoIcon icon="chart-line" style="color: #3b82f6" />
                <span class="suggestion-label">{{ suggestion }}</span>
              </div>
            </div>
            <div class="suggestions-footer">
              <span><kbd>Enter</kbd> {{ t('telemetry.metrics.selectAndSearch') }}</span>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <!-- Query context badges — Range follows the TopBar Time-Interval,
         Step follows the TopBar Auto-Refresh (both read straight off appStore,
         the same store the header writes to). -->
    <div class="query-badges">
      <TfoBadge variant="info">PromQL</TfoBadge>
      <TfoBadge variant="info">ClickHouse SQL</TfoBadge>
      <TfoBadge variant="info">Elasticsearch DSL</TfoBadge>
      <TfoBadge variant="info">{{ brandDefaults.queryLanguageName }} (TFQL)</TfoBadge>
      <TfoBadge variant="success">Range: {{ timeRangeLabel }}</TfoBadge>
      <TfoBadge :variant="refreshIntervalLabel === 'Off' ? 'default' : 'warning'">
        Step: {{ refreshIntervalLabel }}
      </TfoBadge>
    </div>
  </TfoCard>
</template>
