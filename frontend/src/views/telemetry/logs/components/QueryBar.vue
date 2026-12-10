<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSelect } from "@/platform";
import { useLogsStore, useAppStore } from "@/store";
import type { FilterOperator } from "@/types";

const emit = defineEmits<{
  (e: "search", query: string): void;
}>();

const logsStore = useLogsStore();
const appStore = useAppStore();

// Query dialect selector — TFQL plus log-oriented query languages parsed
// server-side. PromQL is intentionally EXCLUDED here: it is a metrics query
// language (its home is the metrics graph's TFQL/PromQL selector), not a logs
// dialect, so it does not belong in the Logs explorer.
const dialectOptions: { label: string; value: string }[] = [
  { label: "TFQL", value: "tfql" },
  { label: "Elasticsearch", value: "elasticsearch" },
  { label: "Kafka KSQL", value: "kafka" },
  { label: "NRQL", value: "nrql" },
  { label: "Datadog", value: "datadog" },
  { label: "Splunk SPL", value: "splunk" },
];

const dialectPlaceholders: Record<string, string> = {
  tfql: "service:api level:error",
  elasticsearch: '{"query":{"match":{"body":"error"}}}',
  kafka: "SELECT * FROM logs WHERE LEVEL='ERROR' EMIT CHANGES;",
  nrql: "SELECT * FROM Log WHERE level='ERROR'",
  datadog: "service:api status:error",
  splunk: "index=main error | head 100",
};

const selectedDialect = computed({
  get: () => logsStore.selectedDialect,
  set: (value: string) => logsStore.setDialect(value),
});

const inputPlaceholder = computed(
  () => dialectPlaceholders[selectedDialect.value] ?? dialectPlaceholders.tfql,
);

const queryInput = ref("");
const showSuggestions = ref(false);
const selectedSuggestionIndex = ref(0);
const inputRef = ref<HTMLTextAreaElement | null>(null);

// Auto-grow bounds for the query textarea (keep in sync with `.query-input`
// min/max-height in _logs-index.scss). The field starts as a single 44px row,
// word-wraps as the query grows, and scrolls internally past ~6 lines.
const MIN_INPUT_HEIGHT = 44;
const MAX_INPUT_HEIGHT = 150;

// Resize the textarea to fit its content (capped). `max-height` in CSS also
// caps it, but setting the inline height drives the smooth grow/shrink.
function autoResizeInput(): void {
  const el = inputRef.value;
  if (!el) return;
  el.style.height = "auto";
  const next = Math.min(
    Math.max(el.scrollHeight, MIN_INPUT_HEIGHT),
    MAX_INPUT_HEIGHT,
  );
  el.style.height = `${next}px`;
}

// TFQL operators
const operators: {
  label: string;
  value: FilterOperator;
  description: string;
}[] = [
  { label: ":", value: ":", description: "equals" },
  { label: ":*", value: ":*", description: "wildcard match" },
  { label: ">", value: ">", description: "greater than" },
  { label: "<", value: "<", description: "less than" },
  { label: ">=", value: ">=", description: "greater or equal" },
  { label: "<=", value: "<=", description: "less or equal" },
];

// Boolean operators
const booleanOperators = ["AND", "OR", "NOT"];

// Get cursor position context
const cursorContext = computed(() => {
  const query = queryInput.value;
  const cursorPos = inputRef.value?.selectionStart || query.length;

  // Get word at cursor
  const beforeCursor = query.slice(0, cursorPos);
  const afterCursor = query.slice(cursorPos);

  // Find the current token
  const tokens = beforeCursor.split(/\s+/);
  const currentToken = tokens[tokens.length - 1] || "";

  // Determine context
  const hasOperator = /[:><]=?/.test(currentToken);
  const lastBoolOperator = beforeCursor.match(/(AND|OR|NOT)\s*$/i);

  return {
    beforeCursor,
    afterCursor,
    currentToken,
    hasOperator,
    afterBoolOperator: !!lastBoolOperator,
    cursorPos,
  };
});

// Generate suggestions based on context
type QuerySuggestion = {
  type: "field" | "operator" | "value" | "boolean";
  label: string;
  value: string;
  description?: string;
};

// Dedupe by type+value, keeping the first occurrence (preserves priority order
// and keeps keyboard nav index-stable). Field leaf names collapse — e.g.
// `resource.host.name`, `resource.service.name` and `attributes.name` all share
// leaf "name" — so field suggestions are keyed AND displayed by their full
// distinct path (see `label: field.path` below), never the ambiguous leaf.
function dedupeSuggestions(items: QuerySuggestion[]): QuerySuggestion[] {
  const seen = new Set<string>();
  const out: QuerySuggestion[] = [];
  for (const item of items) {
    const key = `${item.type}::${item.value}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

const suggestions = computed<QuerySuggestion[]>(() =>
  dedupeSuggestions(buildSuggestions()),
);

function buildSuggestions(): QuerySuggestion[] {
  const { currentToken, hasOperator, afterBoolOperator } = cursorContext.value;
  const results: QuerySuggestion[] = [];

  if (!currentToken && !afterBoolOperator) {
    // Show field suggestions when empty or after space
    logsStore.extractedFields.slice(0, 10).forEach((field) => {
      results.push({
        type: "field",
        label: field.path,
        value: field.path,
        description: field.type,
      });
    });
    return results;
  }

  if (afterBoolOperator) {
    // After boolean operator, suggest fields
    logsStore.extractedFields
      .filter((f) => f.path.toLowerCase().includes(currentToken.toLowerCase()))
      .slice(0, 8)
      .forEach((field) => {
        results.push({
          type: "field",
          label: field.path,
          value: field.path,
          description: field.type,
        });
      });
    return results;
  }

  // Check if we're typing a field name (no operator yet)
  if (!hasOperator) {
    // Suggest matching fields
    const matchingFields = logsStore.extractedFields
      .filter(
        (f) =>
          f.path.toLowerCase().includes(currentToken.toLowerCase()) ||
          f.name.toLowerCase().includes(currentToken.toLowerCase()),
      )
      .slice(0, 6);

    matchingFields.forEach((field) => {
      results.push({
        type: "field",
        label: field.path,
        value: field.path,
        description: field.type,
      });
    });

    // Also suggest boolean operators if there's existing query
    if (queryInput.value.trim() && currentToken.length > 0) {
      booleanOperators
        .filter((op) => op.toLowerCase().startsWith(currentToken.toLowerCase()))
        .forEach((op) => {
          results.push({
            type: "boolean",
            label: op,
            value: op,
            description: "boolean operator",
          });
        });
    }

    return results;
  }

  // After field name, suggest operators
  const parts = currentToken.split(/(:[*]?|>=?|<=?)/);
  const fieldPart = parts[0];
  const operatorPart = parts[1];
  const valuePart = parts[2] || "";

  if (!operatorPart || (operatorPart === ":" && !valuePart)) {
    // Suggest operators
    operators.forEach((op) => {
      results.push({
        type: "operator",
        label: `${fieldPart}${op.label}`,
        value: `${fieldPart}${op.value}`,
        description: op.description,
      });
    });
    return results;
  }

  // After operator, suggest values from field's top values
  const field = logsStore.extractedFields.find(
    (f) => f.path === fieldPart || f.name === fieldPart,
  );

  if (field && field.topValues.length > 0) {
    field.topValues
      .filter((tv) =>
        String(tv.value).toLowerCase().includes(valuePart.toLowerCase()),
      )
      .slice(0, 8)
      .forEach((tv) => {
        const needsQuotes = String(tv.value).includes(" ");
        const displayValue = needsQuotes ? `"${tv.value}"` : String(tv.value);
        results.push({
          type: "value",
          label: displayValue,
          value: `${fieldPart}${operatorPart}${displayValue}`,
          description: `${tv.count} occurrences`,
        });
      });
  }

  return results;
}

function handleInput() {
  showSuggestions.value = true;
  selectedSuggestionIndex.value = 0;
  autoResizeInput();
}

function selectSuggestion(suggestion: (typeof suggestions.value)[0]) {
  const { beforeCursor, afterCursor, currentToken } = cursorContext.value;

  // Replace current token with suggestion
  const beforeToken = beforeCursor.slice(
    0,
    beforeCursor.length - currentToken.length,
  );
  queryInput.value =
    beforeToken +
    suggestion.value +
    (afterCursor.startsWith(" ") ? "" : " ") +
    afterCursor.trim();

  showSuggestions.value = false;

  // Focus back to input
  setTimeout(() => {
    inputRef.value?.focus();
    autoResizeInput();
  }, 0);
}

function handleKeydown(event: KeyboardEvent) {
  if (!showSuggestions.value || suggestions.value.length === 0) {
    // Enter (or Ctrl/Cmd+Enter) submits the query; Shift+Enter inserts a
    // newline for multi-line queries. preventDefault stops the submit Enter
    // from also inserting a newline into the textarea.
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSearch();
    }
    return;
  }

  switch (event.key) {
    case "ArrowDown":
      event.preventDefault();
      selectedSuggestionIndex.value = Math.min(
        selectedSuggestionIndex.value + 1,
        suggestions.value.length - 1,
      );
      break;
    case "ArrowUp":
      event.preventDefault();
      selectedSuggestionIndex.value = Math.max(
        selectedSuggestionIndex.value - 1,
        0,
      );
      break;
    case "Tab":
    case "Enter":
      if (showSuggestions.value && suggestions.value.length > 0) {
        event.preventDefault();
        selectSuggestion(suggestions.value[selectedSuggestionIndex.value]);
      }
      break;
    case "Escape":
      showSuggestions.value = false;
      break;
  }
}

function handleSearch() {
  logsStore.setKqlQuery(queryInput.value);
  showSuggestions.value = false;

  const { start, end } = appStore.globalTimeRange;
  if (queryInput.value.trim()) {
    logsStore.searchLogs(queryInput.value, start, end);
  } else {
    logsStore.fetchLogs({ start, end });
    logsStore.fetchVolume(start, end);
    logsStore.fetchStats(start, end);
  }

  emit("search", queryInput.value);
}

function handleClear() {
  queryInput.value = "";
  logsStore.resetSearch();
  showSuggestions.value = false;
  void nextTick(autoResizeInput);

  const { start, end } = appStore.globalTimeRange;
  logsStore.fetchLogs({ start, end });
  logsStore.fetchVolume(start, end);
  logsStore.fetchStats(start, end);
}

function handleClickOutside(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (!target.closest(".query-bar")) {
    showSuggestions.value = false;
  }
}

// Sync with store's kqlQuery - use immediate to catch initial value set by parent
watch(
  () => logsStore.kqlQuery,
  (newQuery) => {
    if (newQuery !== queryInput.value) {
      queryInput.value = newQuery;
      void nextTick(autoResizeInput);
    }
  },
  { immediate: true },
);

onMounted(() => {
  // Also sync on mount in case watch didn't catch it
  if (logsStore.kqlQuery && logsStore.kqlQuery !== queryInput.value) {
    queryInput.value = logsStore.kqlQuery;
  }
  void nextTick(autoResizeInput);
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

function getTypeIcon(type: string): string {
  switch (type) {
    case "field":
      return "data-1";
    case "operator":
      return "operations-record";
    case "value":
      return "string-text";
    case "boolean":
      return "logic";
    default:
      return "help";
  }
}

function getTypeColor(type: string): string {
  switch (type) {
    case "field":
      return "#3b82f6";
    case "operator":
      return "#8b5cf6";
    case "value":
      return "#22c55e";
    case "boolean":
      return "#f59e0b";
    default:
      return "#6b7280";
  }
}
</script>

<template>
  <div class="query-bar">
    <div class="query-input-wrapper">
      <div
        class="query-prefix"
        @mousedown="showSuggestions = false"
      >
        <TfoIcon icon="terminal" />
        <TfoSelect
          v-model:value="selectedDialect"
          :options="dialectOptions"
          size="small"
          :consistent-menu-width="false"
          class="query-dialect-select"
        />
      </div>

      <textarea
        ref="inputRef"
        v-model="queryInput"
        rows="1"
        class="query-input"
        :placeholder="inputPlaceholder"
        @input="handleInput"
        @keydown="handleKeydown"
        @focus="showSuggestions = true"
      />

      <div class="query-actions">
        <n-tooltip>
          <template #trigger>
            <n-button
              size="small"
              secondary
              :disabled="!queryInput && logsStore.parsedFilters.length === 0"
              @click="handleClear"
            >
              <template #icon>
                <TfoIcon icon="reset" />
              </template>
              <span class="btn-text">Clear</span>
            </n-button>
          </template>
          Clear query and filters
        </n-tooltip>

        <n-button
          type="primary"
          size="small"
          :loading="logsStore.loading"
          @click="handleSearch"
        >
          <template #icon>
            <TfoIcon icon="search" />
          </template>
          <span class="btn-text">Search</span>
        </n-button>
      </div>

      <!-- Autocomplete Suggestions -->
      <Transition name="dropdown">
        <div
          v-if="showSuggestions && suggestions.length > 0"
          class="suggestions-dropdown"
        >
          <div class="suggestions-header">
            <TfoIcon icon="idea" />
            <span>Suggestions</span>
            <span class="hint">Tab to select, Escape to close</span>
          </div>
          <div class="suggestions-list">
            <div
              v-for="(suggestion, index) in suggestions"
              :key="suggestion.value"
              class="suggestion-item"
              :class="{ selected: index === selectedSuggestionIndex }"
              @click="selectSuggestion(suggestion)"
              @mouseenter="selectedSuggestionIndex = index"
            >
              <TfoIcon
                :icon="getTypeIcon(suggestion.type)"
                :style="{ color: getTypeColor(suggestion.type) }"
              />
              <span class="suggestion-label">{{ suggestion.label }}</span>
              <span
                v-if="suggestion.description"
                class="suggestion-description"
              >
                {{ suggestion.description }}
              </span>
            </div>
          </div>
          <div class="suggestions-footer">
            <span><kbd>Ctrl</kbd>+<kbd>Enter</kbd> to search</span>
          </div>
        </div>
      </Transition>
    </div>

    <!-- TFQL Syntax Help -->
    <div class="syntax-help">
      <n-tooltip>
        <template #trigger>
          <div class="syntax-button">
            <TfoIcon icon="help" />
            <span>TFQL Syntax</span>
          </div>
        </template>
        <div class="syntax-tooltip">
          <div class="syntax-title">
            TelemetryFlow Query Language (TFQL)
          </div>
          <div class="syntax-examples">
            <code>field:value</code> - Exact match<br />
            <code>field:*value*</code> - Wildcard<br />
            <code>field:>100</code> - Comparison<br />
            <code>expr1 AND expr2</code> - Both match<br />
            <code>expr1 OR expr2</code> - Either match<br />
            <code>NOT expr</code> - Negate
          </div>
        </div>
      </n-tooltip>
    </div>
  </div>
</template>
