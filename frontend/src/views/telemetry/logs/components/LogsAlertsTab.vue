<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoCard, TfoEmptyState, TfoStatCard, TfoButton, TfoSwitch, timeCell } from "@/platform";
import { useLogsStore } from "@/store";
import type { LogAlertRule, TriggeredAlert, AlertRule, AlertCondition, AlertSeverity } from "@/types";
import { usePagination } from "@/composables/usePagination";
import AlertRuleFormModal from "@/views/alerts/components/AlertRuleFormModal.vue";

const { t } = useI18n();
const logsStore = useLogsStore();

// View mode toggle
const viewMode = ref<"list" | "grid">("list");

// Modal state
const showAlertModal = ref(false);
const editingAlertRule = ref<AlertRule | null>(null);

// Alert History search and pagination
const alertSearchQuery = ref("");
const { paginationConfig: alertPaginationConfig } = usePagination(10);

// Filtered triggered alerts
const filteredTriggeredAlerts = computed(() => {
  if (!alertSearchQuery.value) return logsStore.triggeredAlerts;
  const query = alertSearchQuery.value.toLowerCase();
  return logsStore.triggeredAlerts.filter(
    (a) =>
      a.ruleName.toLowerCase().includes(query) ||
      a.status.toLowerCase().includes(query) ||
      (a.service && a.service.toLowerCase().includes(query)) ||
      a.message.toLowerCase().includes(query),
  );
});

// Fetch alert rules and instances on mount
onMounted(async () => {
  await logsStore.fetchAlertRules();
  await logsStore.fetchTriggeredAlerts();
});

// Severity colors
const severityColors: Record<string, { bg: string; color: string }> = {
  critical: { bg: "#fef2f2", color: "#dc2626" },
  warning: { bg: "#fffbeb", color: "#d97706" },
  info: { bg: "#eff6ff", color: "#2563eb" },
};

// Status colors
const statusColors: Record<string, { bg: string; color: string }> = {
  firing: { bg: "#ef4444", color: "#ffffff" },
  resolved: { bg: "#22c55e", color: "#ffffff" },
};

// Triggered alerts columns
const alertColumns = [
  {
    title: t("telemetry.logs.alerts.colStatus"),
    subtitle: t("telemetry.logs.alerts.colStatusSub"),
    key: "status",
    width: 150,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) =>
      a.status.localeCompare(b.status),
    render: (row: TriggeredAlert) => {
      const style = statusColors[row.status];
      return h(
        "span",
        {
          style: {
            display: "inline-flex",
            alignItems: "center",
            padding: "4px 10px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: "700",
            backgroundColor: style.bg,
            color: style.color,
            textTransform: "uppercase",
          },
        },
        row.status,
      );
    },
  },
  {
    title: t("telemetry.logs.alerts.colAlert"),
    subtitle: t("telemetry.logs.alerts.colAlertSub"),
    key: "ruleName",
    sorter: (a: TriggeredAlert, b: TriggeredAlert) =>
      a.ruleName.localeCompare(b.ruleName),
    render: (row: TriggeredAlert) =>
      h("div", { class: "alert-name-cell" }, [
        h("span", { class: "alert-name" }, row.ruleName),
        h("span", { class: "alert-message" }, row.message),
      ]),
  },
  {
    title: t("telemetry.logs.alerts.colService"),
    subtitle: t("telemetry.logs.alerts.colServiceSub"),
    key: "service",
    width: 150,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) =>
      (a.service || "").localeCompare(b.service || ""),
    render: (row: TriggeredAlert) =>
      row.service
        ? h("span", { class: "alert-service-tag" }, row.service)
        : "-",
  },
  {
    title: t("telemetry.logs.alerts.colFiredAt"),
    subtitle: t("telemetry.logs.alerts.colFiredAtSub"),
    key: "firedAt",
    width: 220,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) => a.firedAt - b.firedAt,
    render: (row: TriggeredAlert) => timeCell(row.firedAt),
  },
  {
    title: t("telemetry.logs.alerts.colResolvedAt"),
    subtitle: t("telemetry.logs.alerts.colResolvedAtSub"),
    key: "resolvedAt",
    width: 220,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) =>
      (a.resolvedAt || 0) - (b.resolvedAt || 0),
    render: (row: TriggeredAlert) => timeCell(row.resolvedAt),
  },
];

// Stats
const stats = computed(() => ({
  totalRules: logsStore.logAlertRules.length,
  enabledRules: logsStore.logAlertRules.filter((r) => r.enabled).length,
  firingAlerts: logsStore.triggeredAlerts.filter((a) => a.status === "firing")
    .length,
  resolvedToday: logsStore.triggeredAlerts.filter(
    (a) =>
      a.status === "resolved" &&
      a.resolvedAt &&
      a.resolvedAt > Date.now() - 86400000,
  ).length,
}));

function formatTimeWindow(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h`;
}

function getTimeSince(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function handleToggleRule(rule: LogAlertRule) {
  logsStore.toggleAlertRule(rule.id, !rule.enabled);
}

// LogAlertCondition uses symbol operators (">", ">=", etc.)
// AlertCondition uses word operators ("gt", "gte", etc.)
// This map handles both forms so editing works regardless of storage format
const SYMBOL_TO_WORD: Record<string, AlertRule['condition']['operator']> = {
  '>': 'gt', '>=': 'gte', '<': 'lt', '<=': 'lte', '==': 'eq', '=': 'eq', '!=': 'neq',
  // pass-through if already word form (e.g. from mock store)
  'gt': 'gt', 'gte': 'gte', 'lt': 'lt', 'lte': 'lte', 'eq': 'eq', 'neq': 'neq',
};

function handleEditRule(rule: LogAlertRule) {
  // Map LogAlertRule → AlertRule shape expected by modal
  const rawOperator = rule.conditions?.[0]?.operator ?? '>';
  editingAlertRule.value = {
    id: rule.id,
    name: rule.name,
    query: rule.query,
    severity: rule.severity as AlertRule['severity'],
    condition: {
      operator: SYMBOL_TO_WORD[rawOperator] ?? 'gt',
      threshold: rule.conditions?.[0]?.value ?? 0,
    },
    duration: rule.conditions?.[0]?.timeWindow
      ? `${Math.floor(rule.conditions[0].timeWindow / 60)}m`
      : '5m',
    description: rule.description,
    enabled: rule.enabled,
    useDefaultChannels: rule.useDefaultChannels !== false,
    channelIds: rule.channelIds ?? [],
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
  } as AlertRule;
  showAlertModal.value = true;
}

function handleCreateRule() {
  editingAlertRule.value = null;
  showAlertModal.value = true;
}

function handleDeleteRule(rule: LogAlertRule) {
  logsStore.deleteAlertRule(rule.id);
}

async function handleModalSave(payload: {
  name: string; query: string; condition: AlertCondition; severity: AlertSeverity;
  duration: string; description?: string; useDefaultChannels: boolean; channelIds?: string[];
}) {
  const conditions = [{ field: 'count', operator: payload.condition.operator, value: payload.condition.threshold, timeWindow: 300 }];
  if (editingAlertRule.value) {
    await logsStore.updateAlertRule(editingAlertRule.value.id, {
      name: payload.name,
      description: payload.description,
      query: payload.query,
      severity: payload.severity,
      conditions,
      useDefaultChannels: payload.useDefaultChannels,
      channelIds: payload.channelIds,
    });
  } else {
    await logsStore.createAlertRule({
      name: payload.name,
      description: payload.description,
      query: payload.query,
      severity: payload.severity,
      conditions,
      useDefaultChannels: payload.useDefaultChannels,
      channelIds: payload.channelIds,
    });
  }
  await logsStore.fetchAlertRules();
}
</script>

<template>
  <div class="alerts-tab">
    <!-- Stats Row -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="rule"
        accent="primary"
        :label="t('telemetry.logs.alerts.statAlertRules')"
        :value="stats.totalRules"
      />
      <TfoStatCard
        icon="checkmark-filled"
        accent="success"
        :label="t('telemetry.logs.alerts.statEnabled')"
        :value="stats.enabledRules"
      />
      <TfoStatCard
        icon="warning-filled"
        accent="error"
        :label="t('telemetry.logs.alerts.statFiring')"
        :value="stats.firingAlerts"
      />
      <TfoStatCard
        icon="checkmark-outline"
        accent="info"
        :label="t('telemetry.logs.alerts.statResolvedToday')"
        :value="stats.resolvedToday"
      />
    </div>

    <!-- Alert Rules -->
    <TfoCard
      :title="t('telemetry.logs.alerts.rulesTitle')"
      icon="rule"
    >
      <template #actions>
        <div class="tfo-inline-actions">
          <!-- View toggle -->
          <div class="tfo-btn-group">
            <button
              class="tfo-btn icon-only is-sm"
              :class="viewMode === 'list' ? 'is-primary' : 'is-ghost'"
              type="button"
              :title="t('telemetry.logs.alerts.listView')"
              @click="viewMode = 'list'"
            >
              <TfoIcon icon="carbon:list" :size="14" />
            </button>
            <button
              class="tfo-btn icon-only is-sm"
              :class="viewMode === 'grid' ? 'is-primary' : 'is-ghost'"
              type="button"
              :title="t('telemetry.logs.alerts.gridView')"
              @click="viewMode = 'grid'"
            >
              <TfoIcon icon="carbon:grid" :size="14" />
            </button>
          </div>
          <TfoButton variant="primary" size="sm" @click="handleCreateRule">
            <template #icon-left><TfoIcon icon="carbon:add" :size="14" /></template>
            {{ t('telemetry.logs.alerts.createRule') }}
          </TfoButton>
        </div>
      </template>

      <!-- Empty state when no rules exist -->
      <TfoEmptyState
        v-if="logsStore.logAlertRules.length === 0"
        icon="carbon:rule"
        :title="t('telemetry.logs.alerts.emptyTitle')"
        :body="t('telemetry.logs.alerts.emptyBody')"
      >
        <template #actions>
          <TfoButton variant="primary" size="sm" @click="handleCreateRule">
            <template #icon-left><TfoIcon icon="carbon:add" :size="14" /></template>
            {{ t('telemetry.logs.alerts.createFirstRule') }}
          </TfoButton>
        </template>
      </TfoEmptyState>

      <div
        v-else
        class="rules-list"
        :class="{ 'rules-grid': viewMode === 'grid' }"
      >
        <div
          v-for="rule in logsStore.logAlertRules"
          :key="rule.id"
          class="rule-card"
          :class="{ disabled: !rule.enabled }"
        >
          <div class="rule-header">
            <div class="rule-info">
              <div class="rule-title-row">
                <span class="rule-name">{{ rule.name }}</span>
                <span
                  class="alert-severity-badge"
                  :style="{
                    background: severityColors[rule.severity]?.bg,
                    color: severityColors[rule.severity]?.color,
                    border: `1px solid ${severityColors[rule.severity]?.color}`,
                  }"
                >{{ rule.severity.toUpperCase() }}</span>
                <span class="alert-signal-badge">{{ t('telemetry.logs.alerts.signalLogs') }}</span>
              </div>
              <p
                v-if="rule.description"
                class="rule-description"
              >
                {{ rule.description.length > 120 ? rule.description.slice(0, 120) + '...' : rule.description }}
              </p>
            </div>
            <div class="rule-actions">
              <!-- Enable/disable toggle -->
              <TfoSwitch
                :value="rule.enabled"
                :title="rule.enabled ? t('telemetry.logs.alerts.disableRule') : t('telemetry.logs.alerts.enableRule')"
                @update:value="handleToggleRule(rule)"
              />
              <!-- Edit / delete -->
              <div class="tfo-btn-group">
                <button class="tfo-btn icon-only is-ghost is-sm" type="button" :title="t('telemetry.logs.alerts.editRule')" @click="handleEditRule(rule)">
                  <TfoIcon icon="carbon:edit" :size="14" />
                </button>
                <button class="tfo-btn icon-only is-ghost is-sm" type="button" :title="t('telemetry.logs.alerts.deleteRule')" @click="handleDeleteRule(rule)">
                  <TfoIcon icon="carbon:trash-can" :size="14" />
                </button>
              </div>
            </div>
          </div>

          <div class="rule-details">
            <div class="rule-query">
              <div class="query-icon-wrapper">
                <TfoIcon
                  icon="search"
                  class="detail-icon"
                />
              </div>
              <n-tooltip
                v-if="rule.query.length > 80"
                :delay="300"
              >
                <template #trigger>
                  <code>{{ rule.query.slice(0, 80) }}...</code>
                </template>
                <code class="tfo-tooltip-code">{{ rule.query }}</code>
              </n-tooltip>
              <code v-else>{{ rule.query }}</code>
            </div>
            <div class="rule-conditions">
              <div class="condition-icon-wrapper">
                <TfoIcon
                  icon="analytics"
                  class="detail-icon"
                />
              </div>
              <span
                v-for="(cond, i) in rule.conditions"
                :key="i"
              >
                {{ cond.field }} {{ cond.operator }} {{ cond.value }} {{ t('telemetry.logs.alerts.inWindow') }}
                {{ formatTimeWindow(cond.timeWindow) }}
                <span v-if="i < rule.conditions.length - 1"> {{ t('telemetry.logs.alerts.and') }} </span>
              </span>
            </div>
          </div>

          <!-- Meta info: created time -->
          <div class="rule-meta">
            <span class="rule-meta-item">
              <TfoIcon
                icon="time"
                :width="13"
                :height="13"
              />
              {{ t('telemetry.logs.alerts.created', { time: getTimeSince(rule.createdAt) }) }}
            </span>
            <span
              v-if="rule.updatedAt !== rule.createdAt"
              class="rule-meta-item"
            >
              <TfoIcon
                icon="edit"
                :width="13"
                :height="13"
              />
              {{ t('telemetry.logs.alerts.updated', { time: getTimeSince(rule.updatedAt) }) }}
            </span>
          </div>

          <!-- Recent triggers for this rule -->
          <div class="rule-triggers">
            <div
              v-for="alert in logsStore.triggeredAlerts
                .filter((a) => a.ruleId === rule.id)
                .slice(0, 2)"
              :key="alert.id"
              class="trigger-item"
            >
              <span
                class="alert-severity-badge"
                :style="alert.status === 'firing'
                  ? { background: '#fef2f2', color: '#dc2626', border: '1px solid #dc2626' }
                  : { background: '#f0fdf4', color: '#16a34a', border: '1px solid #16a34a' }"
              >{{ alert.status }}</span>
              <span class="trigger-time">{{
                getTimeSince(alert.firedAt)
              }}</span>
              <span class="trigger-value">{{ t('telemetry.logs.alerts.matches', { n: alert.value }) }}</span>
              <span
                v-if="alert.service"
                class="trigger-service"
              >{{
                alert.service
              }}</span>
            </div>
          </div>
        </div>
      </div>
    </TfoCard>

    <!-- Triggered Alerts History -->
    <TfoDataTable
      :title="t('telemetry.logs.alerts.historyTitle')"
      icon="notification"
      :columns="alertColumns"
      :data="filteredTriggeredAlerts"
      :row-key="(row: TriggeredAlert) => row.id"
      :scroll-x="1200"
      striped
      exportable
      export-filename="log-alerts"
      show-count
      :count-label="t('telemetry.logs.alerts.countLabel')"
      :pagination="{
        ...alertPaginationConfig,
        itemCount: filteredTriggeredAlerts.length,
      }"
    >
      <template #header-extra-left>
        <div class="tfo-input-wrap has-icon-left" style="min-width: 200px">
          <TfoIcon icon="carbon:search" :size="14" class="leading-icon" />
          <input
            v-model="alertSearchQuery"
            type="search"
            class="tfo-input"
            :placeholder="t('telemetry.logs.alerts.searchPlaceholder')"
          />
        </div>
      </template>
    </TfoDataTable>

    <!-- Alert Rule Create/Edit Modal — saves to logsStore (real backend, queryTarget: "logs") -->
    <AlertRuleFormModal
      v-model:show="showAlertModal"
      :rule="editingAlertRule"
      @save="handleModalSave"
    />
  </div>
</template>
