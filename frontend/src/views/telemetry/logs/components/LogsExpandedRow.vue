<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoKeyValueTable from "@/platform/components/tables/TfoKeyValueTable.vue";
import { NTooltip, NTabs, NTabPane } from "naive-ui";
import type { LogRecord } from "@/types";
import { formatTimestamp } from "@/utils/format";
import { levelColors, getJsonHighlightedLines } from "@/utils";

const props = defineProps<{
  log: LogRecord;
}>();

const router = useRouter();
const { t } = useI18n();
const activeTab = ref<"table" | "json">("table");
const copySuccess = ref(false);

// Flatten the log object for table view
const flattenedFields = computed(() => {
  const fields: { key: string; value: string; type: string; path: string[] }[] =
    [];

  function flatten(obj: Record<string, unknown>, path: string[] = []) {
    for (const [key, value] of Object.entries(obj)) {
      const currentPath = [...path, key];
      if (value && typeof value === "object" && !Array.isArray(value)) {
        flatten(value as Record<string, unknown>, currentPath);
      } else {
        let displayValue: string;
        let valueType: string;

        if (value === null) {
          displayValue = "null";
          valueType = "null";
        } else if (value === undefined) {
          displayValue = "undefined";
          valueType = "undefined";
        } else if (Array.isArray(value)) {
          displayValue = JSON.stringify(value);
          valueType = "array";
        } else if (typeof value === "boolean") {
          displayValue = String(value);
          valueType = "boolean";
        } else if (typeof value === "number") {
          // Format timestamp fields as human-readable dates
          if (key === "timestamp" || key === "observedTimestamp") {
            displayValue = formatTimestamp(value);
            valueType = "date";
          } else {
            displayValue = String(value);
            valueType = "number";
          }
        } else {
          displayValue = String(value);
          valueType = "string";
        }

        fields.push({
          key: currentPath.join("."),
          value: displayValue,
          type: valueType,
          path: currentPath,
        });
      }
    }
  }

  flatten(props.log as unknown as Record<string, unknown>);
  return fields;
});

// Group fields by category
const groupedFields = computed(() => {
  const groups: Record<string, typeof flattenedFields.value> = {
    core: [],
    resource: [],
    attributes: [],
    other: [],
  };

  const coreFields = [
    "id",
    "timestamp",
    "severityText",
    "severityNumber",
    "body",
    "traceId",
    "spanId",
  ];

  flattenedFields.value.forEach((field) => {
    if (coreFields.includes(field.path[0])) {
      groups.core.push(field);
    } else if (field.path[0] === "resource") {
      groups.resource.push(field);
    } else if (field.path[0] === "attributes") {
      groups.attributes.push(field);
    } else {
      groups.other.push(field);
    }
  });

  return groups;
});

// JSON with syntax highlighting
const formattedJson = computed(() => {
  return JSON.stringify(props.log, null, 2);
});

// JSON lines with syntax highlighting - using global helper
const highlightedJsonLines = computed(() => getJsonHighlightedLines(props.log));

// Check if log has trace link
const hasTraceLink = computed(() => {
  return !!props.log.traceId;
});

function getTypeColor(type: string): string {
  switch (type) {
    case "string":
      return "#22c55e";
    case "number":
      return "#3b82f6";
    case "boolean":
      return "#f59e0b";
    case "null":
    case "undefined":
      return "#6b7280";
    case "array":
      return "#8b5cf6";
    default:
      return "#6b7280";
  }
}

function getLevelStyle() {
  return levelColors[props.log.severityText] || levelColors.info;
}

async function copyToClipboard() {
  try {
    await navigator.clipboard.writeText(formattedJson.value);
    copySuccess.value = true;
    setTimeout(() => {
      copySuccess.value = false;
    }, 2000);
  } catch (err) {

  }
}

function goToTrace() {
  if (props.log.traceId) {
    router.push(`/traces/${props.log.traceId}`);
  }
}

function goToLogDetail() {
  router.push(`/logs/${props.log.id}`);
}
</script>

<template>
  <div class="expanded-row">
    <div class="er-inner">
    <!-- Header with quick info -->
    <div class="expanded-header">
      <div class="header-left">
        <TfoBadge
          :style="{
            backgroundColor: getLevelStyle().bg,
            color: getLevelStyle().color,
          }"
        >
          {{ log.severityText.toUpperCase() }}
        </TfoBadge>
        <span class="timestamp">{{ formatTimestamp(log.timestamp) }}</span>
        <TfoBadge
          v-if="log.resource?.['service.name']"
          variant="info"
        >
          {{ log.resource["service.name"] }}
        </TfoBadge>
      </div>
      <div class="header-actions">
        <n-tooltip v-if="hasTraceLink">
          <template #trigger>
            <n-button
              size="small"
              quaternary
              @click="goToTrace"
            >
              <template #icon>
                <TfoIcon icon="chart-relationship" />
              </template>
              {{ t('telemetry.logs.expanded.viewTrace') }}
            </n-button>
          </template>
          {{ t('telemetry.logs.expanded.openAssociatedTrace') }}
        </n-tooltip>

        <n-tooltip>
          <template #trigger>
            <n-button
              size="small"
              quaternary
              @click="goToLogDetail"
            >
              <template #icon>
                <TfoIcon icon="launch" />
              </template>
              {{ t('telemetry.logs.expanded.details') }}
            </n-button>
          </template>
          {{ t('telemetry.logs.expanded.openFullDetails') }}
        </n-tooltip>

        <n-tooltip>
          <template #trigger>
            <n-button
              size="small"
              quaternary
              @click="copyToClipboard"
            >
              <template #icon>
                <TfoIcon
                  :icon="copySuccess ? 'checkmark' : 'copy'"
                />
              </template>
              {{ copySuccess ? t('common.copied') : t('common.copy') }}
            </n-button>
          </template>
          {{ t('common.copyJson') }}
        </n-tooltip>
      </div>
    </div>

    <!-- Message -->
    <div class="log-message-full">
      <TfoIcon
        icon="document"
        class="message-icon"
      />
      <span>{{ log.body }}</span>
    </div>

    <!-- Tabs for Table/JSON view -->
    <n-tabs
      v-model:value="activeTab"
      type="segment"
      size="small"
      class="view-tabs"
    >
      <n-tab-pane name="table">
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="list"
              class="tab-icon"
            />
            <span>{{ t('telemetry.logs.fields.title') }}</span>
          </div>
        </template>
        <div class="fields-view">
          <TfoKeyValueTable
            v-if="groupedFields.core.length > 0"
            :title="t('telemetry.logs.expanded.coreFields')"
            icon="carbon:data-1"
            :rows="groupedFields.core.map(f => ({ key: f.key, value: f.value, type: f.type }))"
            class="field-group"
          />
          <TfoKeyValueTable
            v-if="groupedFields.resource.length > 0"
            :title="t('telemetry.logs.fields.resource')"
            icon="carbon:cube"
            :rows="groupedFields.resource.map(f => ({ key: f.path.slice(1).join('.'), value: f.value, type: f.type }))"
            class="field-group"
          />
          <TfoKeyValueTable
            v-if="groupedFields.attributes.length > 0"
            :title="t('telemetry.logs.fields.attributes')"
            icon="carbon:tag-group"
            :rows="groupedFields.attributes.map(f => ({ key: f.path.slice(1).join('.'), value: f.value, type: f.type }))"
            class="field-group"
          />
          <TfoKeyValueTable
            v-if="groupedFields.other.length > 0"
            :title="t('telemetry.logs.expanded.other')"
            icon="carbon:catalog"
            :rows="groupedFields.other.map(f => ({ key: f.key, value: f.value, type: f.type }))"
            class="field-group"
          />
        </div>
      </n-tab-pane>

      <n-tab-pane name="json">
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="json"
              class="tab-icon"
            />
            <span>{{ t('telemetry.logs.expanded.json') }}</span>
          </div>
        </template>
        <div class="json-view">
          <div class="json-content">
            <div
              v-for="line in highlightedJsonLines"
              :key="line.number"
              class="json-line"
            >
              <span class="line-number">{{ line.number }}</span>
              <span
                class="line-content"
                v-html="line.content"
              />
            </div>
          </div>
        </div>
      </n-tab-pane>
    </n-tabs>
    </div>
  </div>
</template>
