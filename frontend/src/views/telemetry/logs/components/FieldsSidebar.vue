<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag, NTooltip } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useLogsStore } from "@/store";
import { formatTimestamp } from "@/utils/format";
import type { FieldMetadata, FilterOperator } from "@/types";

const { t } = useI18n();
const logsStore = useLogsStore();

const searchQuery = ref("");
const expandedFields = ref<Set<string>>(new Set());
const expandedGroups = ref<Set<string>>(
  new Set(["selected", "standard", "severity", "host", "service", "resource", "attributes"]),
);

// Field type icons
const fieldTypeIcons: Record<string, string> = {
  string: "string-text",
  number: "hashtag",
  boolean: "checkbox-checked",
  date: "calendar",
  keyword: "tag",
};

// Field type colors
const fieldTypeColors: Record<string, string> = {
  string: "#3b82f6",
  number: "#22c55e",
  boolean: "#f59e0b",
  date: "#8b5cf6",
  keyword: "#ec4899",
};

// Group fields by category
const groupedFields = computed(() => {
  const fields = logsStore.extractedFields;
  const filtered = searchQuery.value
    ? fields.filter(
        (f) =>
          f.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
          f.path.toLowerCase().includes(searchQuery.value.toLowerCase()),
      )
    : fields;

  const groups: Record<string, FieldMetadata[]> = {
    standard: [],
    severity: [],
    host: [],
    service: [],
    resource: [],
    attributes: [],
  };

  // OTel semantic convention field sets
  const SEVERITY_KEYS = new Set([
    "severityText", "severityNumber", "level", "logLevel",
    "severity", "log.level", "log.severity",
  ]);
  const HOST_KEYS = new Set(["host.name", "host.id", "host.ip", "host.mac", "host.type", "host.arch", "host.os.type"]);
  const SERVICE_KEYS = new Set(["service.name", "service.version", "service.namespace", "service.instance.id", "service.environment"]);

  filtered.forEach((field) => {
    if (field.path.startsWith("resource.")) {
      const subKey = field.path.slice("resource.".length);
      if (HOST_KEYS.has(subKey)) {
        groups.host.push(field);
      } else if (SERVICE_KEYS.has(subKey)) {
        groups.service.push(field);
      } else {
        groups.resource.push(field);
      }
    } else if (field.path.startsWith("attributes.")) {
      groups.attributes.push(field);
    } else if (SEVERITY_KEYS.has(field.path) || /^(severity|level|logLevel)/i.test(field.path)) {
      groups.severity.push(field);
    } else {
      groups.standard.push(field);
    }
  });

  return groups;
});

// Selected fields (shown as columns in table)
const selectedFieldPaths = computed(() => new Set(logsStore.selectedFields));

function toggleFieldSelection(field: FieldMetadata) {
  logsStore.toggleSelectedField(field.path);
}

function toggleFieldExpanded(fieldPath: string) {
  if (expandedFields.value.has(fieldPath)) {
    expandedFields.value.delete(fieldPath);
  } else {
    expandedFields.value.add(fieldPath);
  }
}

function toggleGroupExpanded(groupName: string) {
  if (expandedGroups.value.has(groupName)) {
    expandedGroups.value.delete(groupName);
  } else {
    expandedGroups.value.add(groupName);
  }
}

function addFilterFromField(
  field: FieldMetadata,
  value: string | number | boolean,
) {
  logsStore.addFilter({
    field: field.path,
    operator: ":" as FilterOperator,
    value,
    negated: false,
    pinned: false,
  });
}

function addExistsFilter(field: FieldMetadata) {
  logsStore.addFilter({
    field: field.path,
    operator: "exists" as FilterOperator,
    value: true,
    negated: false,
    pinned: false,
  });
}

function getFieldIcon(type: string): string {
  return fieldTypeIcons[type] || "data-1";
}

function getFieldColor(type: string): string {
  return fieldTypeColors[type] || "#6b7280";
}

/** Format top-value display: convert Unix ms timestamps to readable dates */
function displayTopValue(
  field: FieldMetadata,
  value: string | number | boolean,
): string {
  if (field.name === "timestamp" || field.name === "observedTimestamp") {
    const num = typeof value === "number" ? value : Number(value);
    if (!isNaN(num) && num > 1_000_000_000_000) {
      return formatTimestamp(num);
    }
  }
  return String(value);
}
</script>

<template>
  <div
    class="fields-sidebar"
    :class="{ collapsed: logsStore.sidebarCollapsed }"
  >
    <!-- Sidebar Header -->
    <div class="sidebar-header">
      <div class="sidebar-title">
        <TfoIcon
          icon="data-table"
          class="title-icon"
        />
        <span>{{ t('telemetry.logs.fields.title') }}</span>
      </div>
      <n-button
        quaternary
        size="tiny"
        @click="logsStore.toggleSidebar"
      >
        <template #icon>
          <TfoIcon
            :icon="
              logsStore.sidebarCollapsed
                ? 'chevron-right'
                : 'chevron-left'
            "
          />
        </template>
      </n-button>
    </div>

    <template v-if="!logsStore.sidebarCollapsed">
      <!-- Search Fields -->
      <div class="search-box">
        <n-input
          v-model:value="searchQuery"
          :placeholder="t('telemetry.logs.fields.filterPlaceholder')"
          size="small"
          clearable
        >
          <template #prefix>
            <TfoIcon icon="search" />
          </template>
        </n-input>
      </div>

      <!-- Selected Fields -->
      <div
        v-if="logsStore.selectedFields.length > 0"
        class="field-group"
      >
        <div
          class="group-header"
          @click="toggleGroupExpanded('selected')"
        >
          <TfoIcon
            icon="checkbox-checked"
            class="group-icon selected"
          />
          <span>{{ t('telemetry.logs.fields.selected') }}</span>
          <n-tag
            size="tiny"
            round
            class="count-badge"
          >
            {{
              logsStore.selectedFields.length
            }}
          </n-tag>
          <TfoIcon
            :icon="
              expandedGroups.has('selected')
                ? 'chevron-down'
                : 'chevron-right'
            "
            class="expand-icon"
          />
        </div>
        <div
          v-show="expandedGroups.has('selected')"
          class="field-list selected-list"
        >
          <div
            v-for="fieldPath in logsStore.selectedFields"
            :key="fieldPath"
            class="field-item selected"
            @click="logsStore.toggleSelectedField(fieldPath)"
          >
            <TfoIcon
              icon="close"
              class="remove-icon"
            />
            <span class="field-name">{{ fieldPath.split(".").pop() }}</span>
          </div>
        </div>
      </div>

      <!-- Standard Fields -->
      <div
        v-if="groupedFields.standard.length > 0"
        class="field-group"
      >
        <div
          class="group-header"
          @click="toggleGroupExpanded('standard')"
        >
          <TfoIcon
            icon="document"
            class="group-icon"
          />
          <span>{{ t('telemetry.logs.fields.standard') }}</span>
          <n-tag
            size="tiny"
            round
            class="count-badge"
          >
            {{
              groupedFields.standard.length
            }}
          </n-tag>
          <TfoIcon
            :icon="
              expandedGroups.has('standard')
                ? 'chevron-down'
                : 'chevron-right'
            "
            class="expand-icon"
          />
        </div>
        <div
          v-show="expandedGroups.has('standard')"
          class="field-list"
        >
          <div
            v-for="field in groupedFields.standard"
            :key="field.path"
            class="field-item"
            :class="{ expanded: expandedFields.has(field.path) }"
          >
            <div
              class="field-row"
              @click="toggleFieldExpanded(field.path)"
            >
              <TfoIcon
                :icon="
                  expandedFields.has(field.path)
                    ? 'chevron-down'
                    : 'chevron-right'
                "
                class="expand-icon"
              />
              <TfoIcon
                :icon="getFieldIcon(field.type)"
                :style="{ color: getFieldColor(field.type) }"
                class="type-icon"
              />
              <span class="field-name">{{ field.name }}</span>
              <n-tooltip>
                <template #trigger>
                  <n-button
                    quaternary
                    size="tiny"
                    @click.stop="toggleFieldSelection(field)"
                  >
                    <template #icon>
                      <TfoIcon
                        :icon="
                          selectedFieldPaths.has(field.path)
                            ? 'checkbox-checked'
                            : 'checkbox'
                        "
                      />
                    </template>
                  </n-button>
                </template>
                {{
                  selectedFieldPaths.has(field.path)
                    ? t('telemetry.logs.fields.removeFromTable')
                    : t('telemetry.logs.fields.addToTable')
                }}
              </n-tooltip>
            </div>

            <!-- Field Details (expanded) -->
            <div
              v-if="expandedFields.has(field.path)"
              class="field-details"
            >
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.typeLabel') }}</span>
                <n-tag
                  size="tiny"
                  :style="{
                    backgroundColor: getFieldColor(field.type) + '20',
                    color: getFieldColor(field.type),
                  }"
                >
                  {{ field.type }}
                </n-tag>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.countLabel') }}</span>
                <span class="detail-value">{{ field.count }}</span>
              </div>

              <!-- Top Values -->
              <div
                v-if="field.topValues.length > 0"
                class="top-values"
              >
                <div class="detail-label">
                  {{ t('telemetry.logs.fields.topValues') }}
                </div>
                <div
                  v-for="(tv, i) in field.topValues"
                  :key="i"
                  class="top-value-item"
                  @click="addFilterFromField(field, tv.value)"
                >
                  <div class="value-bar">
                    <div
                      class="value-bar-fill"
                      :style="{ width: `${tv.percentage}%` }"
                    />
                  </div>
                  <span class="value-text">{{ displayTopValue(field, tv.value) }}</span>
                  <span class="value-count">{{ tv.count }}</span>
                </div>
              </div>

              <!-- Quick Actions -->
              <div class="field-actions">
                <n-button
                  size="tiny"
                  quaternary
                  @click="addExistsFilter(field)"
                >
                  <template #icon>
                    <TfoIcon icon="filter" />
                  </template>
                  {{ t('telemetry.logs.fields.filterExists') }}
                </n-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Severity / Log Level Fields -->
      <div
        v-if="groupedFields.severity.length > 0"
        class="field-group"
      >
        <div
          class="group-header"
          @click="toggleGroupExpanded('severity')"
        >
          <TfoIcon
            icon="warning-alt"
            class="group-icon severity"
          />
          <span>{{ t('telemetry.logs.fields.severity') }}</span>
          <n-tag size="tiny" round class="count-badge">
            {{ groupedFields.severity.length }}
          </n-tag>
          <TfoIcon
            :icon="expandedGroups.has('severity') ? 'chevron-down' : 'chevron-right'"
            class="expand-icon"
          />
        </div>
        <div
          v-show="expandedGroups.has('severity')"
          class="field-list"
        >
          <div
            v-for="field in groupedFields.severity"
            :key="field.path"
            class="field-item"
            :class="{ expanded: expandedFields.has(field.path) }"
          >
            <div
              class="field-row"
              @click="toggleFieldExpanded(field.path)"
            >
              <TfoIcon
                :icon="expandedFields.has(field.path) ? 'chevron-down' : 'chevron-right'"
                class="expand-icon"
              />
              <TfoIcon
                :icon="getFieldIcon(field.type)"
                :style="{ color: getFieldColor(field.type) }"
                class="type-icon"
              />
              <span class="field-name">{{ field.name }}</span>
              <n-tooltip>
                <template #trigger>
                  <n-button
                    quaternary
                    size="tiny"
                    @click.stop="toggleFieldSelection(field)"
                  >
                    <template #icon>
                      <TfoIcon
                        :icon="selectedFieldPaths.has(field.path) ? 'checkbox-checked' : 'checkbox'"
                      />
                    </template>
                  </n-button>
                </template>
                {{ selectedFieldPaths.has(field.path) ? t('telemetry.logs.fields.removeFromTable') : t('telemetry.logs.fields.addToTable') }}
              </n-tooltip>
            </div>
            <!-- Field Details (expanded) -->
            <div
              v-if="expandedFields.has(field.path)"
              class="field-details"
            >
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.typeLabel') }}</span>
                <n-tag
                  size="tiny"
                  :style="{
                    backgroundColor: getFieldColor(field.type) + '20',
                    color: getFieldColor(field.type),
                  }"
                >{{ field.type }}</n-tag>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.countLabel') }}</span>
                <span class="detail-value">{{ field.count }}</span>
              </div>
              <div
                v-if="field.topValues.length > 0"
                class="top-values"
              >
                <div class="detail-label">{{ t('telemetry.logs.fields.topValues') }}</div>
                <div
                  v-for="(tv, i) in field.topValues"
                  :key="i"
                  class="top-value-item"
                  @click="addFilterFromField(field, tv.value)"
                >
                  <div class="value-bar">
                    <div class="value-bar-fill" :style="{ width: `${tv.percentage}%` }" />
                  </div>
                  <span class="value-text">{{ displayTopValue(field, tv.value) }}</span>
                  <span class="value-count">{{ tv.count }}</span>
                </div>
              </div>
              <div class="field-actions">
                <n-button size="tiny" quaternary @click="addExistsFilter(field)">
                  <template #icon><TfoIcon icon="filter" /></template>
                  {{ t('telemetry.logs.fields.filterExists') }}
                </n-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Host Fields -->
      <div
        v-if="groupedFields.host.length > 0"
        class="field-group"
      >
        <div
          class="group-header"
          @click="toggleGroupExpanded('host')"
        >
          <TfoIcon
            icon="computer"
            class="group-icon host"
          />
          <span>{{ t('telemetry.logs.fields.host') }}</span>
          <n-tag
            size="tiny"
            round
            class="count-badge"
          >
            {{ groupedFields.host.length }}
          </n-tag>
          <TfoIcon
            :icon="expandedGroups.has('host') ? 'chevron-down' : 'chevron-right'"
            class="expand-icon"
          />
        </div>
        <div
          v-show="expandedGroups.has('host')"
          class="field-list"
        >
          <div
            v-for="field in groupedFields.host"
            :key="field.path"
            class="field-item"
            :class="{ expanded: expandedFields.has(field.path) }"
          >
            <div
              class="field-row"
              @click="toggleFieldExpanded(field.path)"
            >
              <TfoIcon
                :icon="expandedFields.has(field.path) ? 'chevron-down' : 'chevron-right'"
                class="expand-icon"
              />
              <TfoIcon
                :icon="getFieldIcon(field.type)"
                :style="{ color: getFieldColor(field.type) }"
                class="type-icon"
              />
              <span class="field-name">{{ field.name }}</span>
              <n-tooltip>
                <template #trigger>
                  <n-button
                    quaternary
                    size="tiny"
                    @click.stop="toggleFieldSelection(field)"
                  >
                    <template #icon>
                      <TfoIcon
                        :icon="selectedFieldPaths.has(field.path) ? 'checkbox-checked' : 'checkbox'"
                      />
                    </template>
                  </n-button>
                </template>
                {{ selectedFieldPaths.has(field.path) ? t('telemetry.logs.fields.removeFromTable') : t('telemetry.logs.fields.addToTable') }}
              </n-tooltip>
            </div>
            <!-- Field Details (expanded) -->
            <div
              v-if="expandedFields.has(field.path)"
              class="field-details"
            >
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.pathLabel') }}</span>
                <code class="detail-code">{{ field.path }}</code>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.typeLabel') }}</span>
                <n-tag
                  size="tiny"
                  :style="{
                    backgroundColor: getFieldColor(field.type) + '20',
                    color: getFieldColor(field.type),
                  }"
                >{{ field.type }}</n-tag>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.countLabel') }}</span>
                <span class="detail-value">{{ field.count }}</span>
              </div>
              <div
                v-if="field.topValues.length > 0"
                class="top-values"
              >
                <div class="detail-label">{{ t('telemetry.logs.fields.topValues') }}</div>
                <div
                  v-for="(tv, i) in field.topValues"
                  :key="i"
                  class="top-value-item"
                  @click="addFilterFromField(field, tv.value)"
                >
                  <div class="value-bar">
                    <div class="value-bar-fill" :style="{ width: `${tv.percentage}%` }" />
                  </div>
                  <span class="value-text">{{ displayTopValue(field, tv.value) }}</span>
                  <span class="value-count">{{ tv.count }}</span>
                </div>
              </div>
              <div class="field-actions">
                <n-button size="tiny" quaternary @click="addExistsFilter(field)">
                  <template #icon><TfoIcon icon="filter" /></template>
                  {{ t('telemetry.logs.fields.filterExists') }}
                </n-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Service Fields -->
      <div
        v-if="groupedFields.service.length > 0"
        class="field-group"
      >
        <div
          class="group-header"
          @click="toggleGroupExpanded('service')"
        >
          <TfoIcon
            icon="application"
            class="group-icon service"
          />
          <span>{{ t('telemetry.logs.fields.service') }}</span>
          <n-tag
            size="tiny"
            round
            class="count-badge"
          >
            {{ groupedFields.service.length }}
          </n-tag>
          <TfoIcon
            :icon="expandedGroups.has('service') ? 'chevron-down' : 'chevron-right'"
            class="expand-icon"
          />
        </div>
        <div
          v-show="expandedGroups.has('service')"
          class="field-list"
        >
          <div
            v-for="field in groupedFields.service"
            :key="field.path"
            class="field-item"
            :class="{ expanded: expandedFields.has(field.path) }"
          >
            <div
              class="field-row"
              @click="toggleFieldExpanded(field.path)"
            >
              <TfoIcon
                :icon="expandedFields.has(field.path) ? 'chevron-down' : 'chevron-right'"
                class="expand-icon"
              />
              <TfoIcon
                :icon="getFieldIcon(field.type)"
                :style="{ color: getFieldColor(field.type) }"
                class="type-icon"
              />
              <span class="field-name">{{ field.name }}</span>
              <n-tooltip>
                <template #trigger>
                  <n-button
                    quaternary
                    size="tiny"
                    @click.stop="toggleFieldSelection(field)"
                  >
                    <template #icon>
                      <TfoIcon
                        :icon="selectedFieldPaths.has(field.path) ? 'checkbox-checked' : 'checkbox'"
                      />
                    </template>
                  </n-button>
                </template>
                {{ selectedFieldPaths.has(field.path) ? t('telemetry.logs.fields.removeFromTable') : t('telemetry.logs.fields.addToTable') }}
              </n-tooltip>
            </div>
            <!-- Field Details (expanded) -->
            <div
              v-if="expandedFields.has(field.path)"
              class="field-details"
            >
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.pathLabel') }}</span>
                <code class="detail-code">{{ field.path }}</code>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.typeLabel') }}</span>
                <n-tag
                  size="tiny"
                  :style="{
                    backgroundColor: getFieldColor(field.type) + '20',
                    color: getFieldColor(field.type),
                  }"
                >{{ field.type }}</n-tag>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.countLabel') }}</span>
                <span class="detail-value">{{ field.count }}</span>
              </div>
              <div
                v-if="field.topValues.length > 0"
                class="top-values"
              >
                <div class="detail-label">{{ t('telemetry.logs.fields.topValues') }}</div>
                <div
                  v-for="(tv, i) in field.topValues"
                  :key="i"
                  class="top-value-item"
                  @click="addFilterFromField(field, tv.value)"
                >
                  <div class="value-bar">
                    <div class="value-bar-fill" :style="{ width: `${tv.percentage}%` }" />
                  </div>
                  <span class="value-text">{{ displayTopValue(field, tv.value) }}</span>
                  <span class="value-count">{{ tv.count }}</span>
                </div>
              </div>
              <div class="field-actions">
                <n-button size="tiny" quaternary @click="addExistsFilter(field)">
                  <template #icon><TfoIcon icon="filter" /></template>
                  {{ t('telemetry.logs.fields.filterExists') }}
                </n-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Resource Fields -->
      <div
        v-if="groupedFields.resource.length > 0"
        class="field-group"
      >
        <div
          class="group-header"
          @click="toggleGroupExpanded('resource')"
        >
          <TfoIcon
            icon="cube"
            class="group-icon resource"
          />
          <span>{{ t('telemetry.logs.fields.resource') }}</span>
          <n-tag
            size="tiny"
            round
            class="count-badge"
          >
            {{
              groupedFields.resource.length
            }}
          </n-tag>
          <TfoIcon
            :icon="
              expandedGroups.has('resource')
                ? 'chevron-down'
                : 'chevron-right'
            "
            class="expand-icon"
          />
        </div>
        <div
          v-show="expandedGroups.has('resource')"
          class="field-list"
        >
          <div
            v-for="field in groupedFields.resource"
            :key="field.path"
            class="field-item"
            :class="{ expanded: expandedFields.has(field.path) }"
          >
            <div
              class="field-row"
              @click="toggleFieldExpanded(field.path)"
            >
              <TfoIcon
                :icon="
                  expandedFields.has(field.path)
                    ? 'chevron-down'
                    : 'chevron-right'
                "
                class="expand-icon"
              />
              <TfoIcon
                :icon="getFieldIcon(field.type)"
                :style="{ color: getFieldColor(field.type) }"
                class="type-icon"
              />
              <span class="field-name">{{ field.name }}</span>
              <n-tooltip>
                <template #trigger>
                  <n-button
                    quaternary
                    size="tiny"
                    @click.stop="toggleFieldSelection(field)"
                  >
                    <template #icon>
                      <TfoIcon
                        :icon="
                          selectedFieldPaths.has(field.path)
                            ? 'checkbox-checked'
                            : 'checkbox'
                        "
                      />
                    </template>
                  </n-button>
                </template>
                {{
                  selectedFieldPaths.has(field.path)
                    ? t('telemetry.logs.fields.removeFromTable')
                    : t('telemetry.logs.fields.addToTable')
                }}
              </n-tooltip>
            </div>

            <!-- Field Details (expanded) -->
            <div
              v-if="expandedFields.has(field.path)"
              class="field-details"
            >
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.pathLabel') }}</span>
                <code class="detail-code">{{ field.path }}</code>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.typeLabel') }}</span>
                <n-tag
                  size="tiny"
                  :style="{
                    backgroundColor: getFieldColor(field.type) + '20',
                    color: getFieldColor(field.type),
                  }"
                >
                  {{ field.type }}
                </n-tag>
              </div>

              <!-- Top Values -->
              <div
                v-if="field.topValues.length > 0"
                class="top-values"
              >
                <div class="detail-label">
                  {{ t('telemetry.logs.fields.topValues') }}
                </div>
                <div
                  v-for="(tv, i) in field.topValues"
                  :key="i"
                  class="top-value-item"
                  @click="addFilterFromField(field, tv.value)"
                >
                  <div class="value-bar">
                    <div
                      class="value-bar-fill"
                      :style="{ width: `${tv.percentage}%` }"
                    />
                  </div>
                  <span class="value-text">{{ displayTopValue(field, tv.value) }}</span>
                  <span class="value-count">{{ tv.count }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Attributes Fields -->
      <div
        v-if="groupedFields.attributes.length > 0"
        class="field-group"
      >
        <div
          class="group-header"
          @click="toggleGroupExpanded('attributes')"
        >
          <TfoIcon
            icon="tag-group"
            class="group-icon attributes"
          />
          <span>{{ t('telemetry.logs.fields.attributes') }}</span>
          <n-tag
            size="tiny"
            round
            class="count-badge"
          >
            {{
              groupedFields.attributes.length
            }}
          </n-tag>
          <TfoIcon
            :icon="
              expandedGroups.has('attributes')
                ? 'chevron-down'
                : 'chevron-right'
            "
            class="expand-icon"
          />
        </div>
        <div
          v-show="expandedGroups.has('attributes')"
          class="field-list"
        >
          <div
            v-for="field in groupedFields.attributes"
            :key="field.path"
            class="field-item"
            :class="{ expanded: expandedFields.has(field.path) }"
          >
            <div
              class="field-row"
              @click="toggleFieldExpanded(field.path)"
            >
              <TfoIcon
                :icon="
                  expandedFields.has(field.path)
                    ? 'chevron-down'
                    : 'chevron-right'
                "
                class="expand-icon"
              />
              <TfoIcon
                :icon="getFieldIcon(field.type)"
                :style="{ color: getFieldColor(field.type) }"
                class="type-icon"
              />
              <span class="field-name">{{ field.name }}</span>
              <n-tooltip>
                <template #trigger>
                  <n-button
                    quaternary
                    size="tiny"
                    @click.stop="toggleFieldSelection(field)"
                  >
                    <template #icon>
                      <TfoIcon
                        :icon="
                          selectedFieldPaths.has(field.path)
                            ? 'checkbox-checked'
                            : 'checkbox'
                        "
                      />
                    </template>
                  </n-button>
                </template>
                {{
                  selectedFieldPaths.has(field.path)
                    ? t('telemetry.logs.fields.removeFromTable')
                    : t('telemetry.logs.fields.addToTable')
                }}
              </n-tooltip>
            </div>

            <!-- Field Details (expanded) -->
            <div
              v-if="expandedFields.has(field.path)"
              class="field-details"
            >
              <div class="detail-row">
                <span class="detail-label">{{ t('telemetry.logs.fields.pathLabel') }}</span>
                <code class="detail-code">{{ field.path }}</code>
              </div>

              <!-- Top Values -->
              <div
                v-if="field.topValues.length > 0"
                class="top-values"
              >
                <div class="detail-label">
                  {{ t('telemetry.logs.fields.topValues') }}
                </div>
                <div
                  v-for="(tv, i) in field.topValues"
                  :key="i"
                  class="top-value-item"
                  @click="addFilterFromField(field, tv.value)"
                >
                  <div class="value-bar">
                    <div
                      class="value-bar-fill"
                      :style="{ width: `${tv.percentage}%` }"
                    />
                  </div>
                  <span class="value-text">{{ displayTopValue(field, tv.value) }}</span>
                  <span class="value-count">{{ tv.count }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div
        v-if="logsStore.extractedFields.length === 0"
        class="empty-state"
      >
        <TfoIcon
          icon="data-table"
          class="empty-icon"
        />
        <p>{{ t('telemetry.logs.fields.emptyTitle') }}</p>
        <p class="empty-hint">
          {{ t('telemetry.logs.fields.emptyHint') }}
        </p>
      </div>
    </template>
  </div>
</template>
