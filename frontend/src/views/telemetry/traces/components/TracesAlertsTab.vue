<script setup lang="ts">
// TracesAlertsTab — alert rules + triggered history for the TRACES signal,
// mirroring LogsAlertsTab: stat row, rules list (list/grid) with create/edit
// via the shared AlertRuleFormModal (queryTarget: "traces"), and the
// triggered-alerts history table.
import { ref, computed, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoCard, TfoEmptyState, TfoStatCard, TfoButton, TfoSwitch, timeCell } from "@/platform";
import { alertingApi } from "@/api/alerting";
import type { LogAlertRule, TriggeredAlert, AlertRule, AlertCondition, AlertSeverity } from "@/types";
import { usePagination } from "@/composables/usePagination";
import AlertRuleFormModal from "@/views/alerts/components/AlertRuleFormModal.vue";

const { t } = useI18n();

// ── State (local — traces signal only) ──────────────────────────────────────
const loading = ref(false);
const rules = ref<LogAlertRule[]>([]);
const triggeredAlerts = ref<TriggeredAlert[]>([]);
const viewMode = ref<"list" | "grid">("list");
const showAlertModal = ref(false);
const editingAlertRule = ref<AlertRule | null>(null);
const alertSearchQuery = ref("");
const { paginationConfig: alertPaginationConfig } = usePagination(10);

// ── Data loading (queryTarget: "traces") ────────────────────────────────────
async function fetchRules() {
  loading.value = true;
  try {
    const result = await alertingApi.listRules({ queryTarget: "traces" });
    rules.value = result.items;
  } catch (e) {
    console.error("[TracesAlertsTab] fetchRules:", e);
    rules.value = [];
  } finally {
    loading.value = false;
  }
}

async function fetchTriggered() {
  try {
    const result = await alertingApi.listInstances();
    const ruleIds = new Set(rules.value.map((r) => r.id));
    triggeredAlerts.value = result.items.filter((a) => ruleIds.has(a.ruleId));
  } catch (e) {
    console.error("[TracesAlertsTab] fetchTriggered:", e);
    triggeredAlerts.value = [];
  }
}

onMounted(async () => {
  await fetchRules();
  await fetchTriggered();
});

// ── Derived ─────────────────────────────────────────────────────────────────
const filteredTriggeredAlerts = computed(() => {
  if (!alertSearchQuery.value) return triggeredAlerts.value;
  const query = alertSearchQuery.value.toLowerCase();
  return triggeredAlerts.value.filter(
    (a) =>
      a.ruleName.toLowerCase().includes(query) ||
      a.status.toLowerCase().includes(query) ||
      (a.service && a.service.toLowerCase().includes(query)) ||
      a.message.toLowerCase().includes(query),
  );
});

const stats = computed(() => ({
  totalRules: rules.value.length,
  enabledRules: rules.value.filter((r) => r.enabled).length,
  firingAlerts: triggeredAlerts.value.filter((a) => a.status === "firing").length,
  resolvedToday: triggeredAlerts.value.filter(
    (a) => a.status === "resolved" && a.resolvedAt && a.resolvedAt > Date.now() - 86400000,
  ).length,
}));

// ── Colors (Logs Alert parity) ──────────────────────────────────────────────
const severityColors: Record<string, { bg: string; color: string }> = {
  critical: { bg: "#fef2f2", color: "#dc2626" },
  warning: { bg: "#fffbeb", color: "#d97706" },
  info: { bg: "#eff6ff", color: "#2563eb" },
};

const statusColors: Record<string, { bg: string; color: string }> = {
  firing: { bg: "#ef4444", color: "#ffffff" },
  resolved: { bg: "#22c55e", color: "#ffffff" },
};

// ── History table columns (Logs Alert parity) ───────────────────────────────
const alertColumns = computed(() => [
  {
    title: t("telemetry.traces.alerts.colStatus"),
    subtitle: t("telemetry.traces.alerts.colStatusSub"),
    key: "status",
    width: 150,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) => a.status.localeCompare(b.status),
    render: (row: TriggeredAlert) => {
      const style = statusColors[row.status] ?? { bg: "#64748b", color: "#fff" };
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
    title: t("telemetry.traces.alerts.colAlert"),
    subtitle: t("telemetry.traces.alerts.colAlertSub"),
    key: "ruleName",
    sorter: (a: TriggeredAlert, b: TriggeredAlert) => a.ruleName.localeCompare(b.ruleName),
    render: (row: TriggeredAlert) =>
      h("div", { class: "alert-name-cell" }, [
        h("span", { class: "alert-name" }, row.ruleName),
        h("span", { class: "alert-message" }, row.message),
      ]),
  },
  {
    title: t("telemetry.traces.alerts.colService"),
    subtitle: t("telemetry.traces.alerts.colServiceSub"),
    key: "service",
    width: 150,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) => (a.service || "").localeCompare(b.service || ""),
    render: (row: TriggeredAlert) =>
      row.service ? h("span", { class: "alert-service-tag" }, row.service) : "-",
  },
  {
    title: t("telemetry.traces.alerts.colFiredAt"),
    subtitle: t("telemetry.traces.alerts.colFiredAtSub"),
    key: "firedAt",
    width: 220,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) => a.firedAt - b.firedAt,
    render: (row: TriggeredAlert) => timeCell(row.firedAt),
  },
  {
    title: t("telemetry.traces.alerts.colResolvedAt"),
    subtitle: t("telemetry.traces.alerts.colResolvedAtSub"),
    key: "resolvedAt",
    width: 220,
    sorter: (a: TriggeredAlert, b: TriggeredAlert) => (a.resolvedAt || 0) - (b.resolvedAt || 0),
    render: (row: TriggeredAlert) => timeCell(row.resolvedAt),
  },
]);

// ── Helpers ─────────────────────────────────────────────────────────────────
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
  if (hours < 24) return `${hours}d ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// ── Rule CRUD (queryTarget: "traces") ──────────────────────────────────────
async function handleToggleRule(rule: LogAlertRule) {
  const ok = rule.enabled
    ? await alertingApi.disableRule(rule.id)
    : await alertingApi.enableRule(rule.id);
  if (ok) {
    rule.enabled = !rule.enabled;
  }
}

const SYMBOL_TO_WORD: Record<string, AlertRule["condition"]["operator"]> = {
  ">": "gt", ">=": "gte", "<": "lt", "<=": "lte", "==": "eq", "=": "eq", "!=": "neq",
  gt: "gt", gte: "gte", lt: "lt", lte: "lte", eq: "eq", neq: "neq",
};

function handleEditRule(rule: LogAlertRule) {
  const rawOperator = rule.conditions?.[0]?.operator ?? ">";
  editingAlertRule.value = {
    id: rule.id,
    name: rule.name,
    query: rule.query,
    severity: rule.severity as AlertRule["severity"],
    condition: {
      operator: SYMBOL_TO_WORD[rawOperator] ?? "gt",
      threshold: rule.conditions?.[0]?.value ?? 0,
    },
    duration: rule.conditions?.[0]?.timeWindow
      ? `${Math.floor(rule.conditions[0].timeWindow / 60)}m`
      : "5m",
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

async function handleDeleteRule(rule: LogAlertRule) {
  const ok = await alertingApi.deleteRule(rule.id);
  if (ok) rules.value = rules.value.filter((r) => r.id !== rule.id);
}

async function handleModalSave(payload: {
  name: string;
  query: string;
  condition: AlertCondition;
  severity: AlertSeverity;
  duration?: string;
  description?: string;
  useDefaultChannels: boolean;
  channelIds?: string[];
}) {
  const conditions = [
    { field: "count", operator: payload.condition.operator, value: payload.condition.threshold, timeWindow: 300 },
  ];
  const rule = await alertingApi.createRule({
    name: payload.name,
    description: payload.description,
    severity: payload.severity,
    conditions,
    queryString: payload.query,
    queryLanguage: "tfql",
    queryTarget: "traces",
    evaluationInterval: "1m",
    forDuration: payload.duration || "5m",
    notificationChannels: (payload.channelIds ?? []).map((id) => ({
      channelId: id,
      sendOnResolve: true,
    })),
  });
  if (rule) {
    await fetchRules();
    await fetchTriggered();
  }
}
</script>

<template>
  <div class="traces-alerts-tab">
    <!-- Stats Row -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="rule"
        accent="primary"
        :label="t('telemetry.traces.alerts.statAlertRules')"
        :value="stats.totalRules"
      />
      <TfoStatCard
        icon="checkmark-filled"
        accent="success"
        :label="t('telemetry.traces.alerts.statEnabled')"
        :value="stats.enabledRules"
      />
      <TfoStatCard
        icon="warning-filled"
        accent="error"
        :label="t('telemetry.traces.alerts.statFiring')"
        :value="stats.firingAlerts"
      />
      <TfoStatCard
        icon="checkmark-outline"
        accent="info"
        :label="t('telemetry.traces.alerts.statResolvedToday')"
        :value="stats.resolvedToday"
      />
    </div>

    <!-- Alert Rules -->
    <TfoCard
      :title="t('telemetry.traces.alerts.rulesTitle')"
      icon="rule"
    >
      <template #actions>
        <div class="tfo-inline-actions">
          <div class="tfo-btn-group">
            <button
              class="tfo-btn icon-only is-sm"
              :class="viewMode === 'list' ? 'is-primary' : 'is-ghost'"
              type="button"
              :title="t('telemetry.traces.alerts.listView')"
              @click="viewMode = 'list'"
            >
              <TfoIcon icon="carbon:list" :size="14" />
            </button>
            <button
              class="tfo-btn icon-only is-sm"
              :class="viewMode === 'grid' ? 'is-primary' : 'is-ghost'"
              type="button"
              :title="t('telemetry.traces.alerts.gridView')"
              @click="viewMode = 'grid'"
            >
              <TfoIcon icon="carbon:grid" :size="14" />
            </button>
          </div>
          <TfoButton
            variant="primary"
            size="sm"
            @click="handleCreateRule"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:add" :size="14" />
            </template>
            {{ t('telemetry.traces.alerts.createRule') }}
          </TfoButton>
        </div>
      </template>

      <TfoEmptyState
        v-if="rules.length === 0"
        icon="carbon:rule"
        :title="t('telemetry.traces.alerts.emptyTitle')"
        :body="t('telemetry.traces.alerts.emptyBody')"
      >
        <template #actions>
          <TfoButton
            variant="primary"
            size="sm"
            @click="handleCreateRule"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:add" :size="14" />
            </template>
            {{ t('telemetry.traces.alerts.createFirstRule') }}
          </TfoButton>
        </template>
      </TfoEmptyState>

      <div
        v-else
        class="rules-list"
        :class="{ 'rules-grid': viewMode === 'grid' }"
      >
        <div
          v-for="rule in rules"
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
                <span class="alert-signal-badge">{{ t('telemetry.traces.alerts.signalTraces') }}</span>
              </div>
              <p
                v-if="rule.description"
                class="rule-description"
              >
                {{ rule.description.length > 120 ? rule.description.slice(0, 120) + '...' : rule.description }}
              </p>
            </div>
            <div class="rule-actions">
              <TfoSwitch
                :value="rule.enabled"
                :title="rule.enabled ? t('telemetry.traces.alerts.disableRule') : t('telemetry.traces.alerts.enableRule')"
                @update:value="handleToggleRule(rule)"
              />
              <div class="tfo-btn-group">
                <button
                  class="tfo-btn icon-only is-ghost is-sm"
                  type="button"
                  :title="t('telemetry.traces.alerts.editRule')"
                  @click="handleEditRule(rule)"
                >
                  <TfoIcon icon="carbon:edit" :size="14" />
                </button>
                <button
                  class="tfo-btn icon-only is-ghost is-sm"
                  type="button"
                  :title="t('telemetry.traces.alerts.deleteRule')"
                  @click="handleDeleteRule(rule)"
                >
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
                {{ cond.field }} {{ cond.operator }} {{ cond.value }} {{ t('telemetry.traces.alerts.inWindow') }}
                {{ formatTimeWindow(cond.timeWindow) }}
                <span v-if="i < rule.conditions.length - 1"> {{ t('telemetry.traces.alerts.and') }} </span>
              </span>
            </div>
          </div>

          <div class="rule-meta">
            <span class="rule-meta-item">
              <TfoIcon
                icon="time"
                :width="13"
                :height="13"
              />
              {{ t('telemetry.traces.alerts.created', { time: getTimeSince(rule.createdAt) }) }}
            </span>
          </div>

          <div class="rule-triggers">
            <div
              v-for="alert in triggeredAlerts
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
              <span class="trigger-time">{{ getTimeSince(alert.firedAt) }}</span>
              <span class="trigger-value">{{ t('telemetry.traces.alerts.matches', { n: alert.value }) }}</span>
              <span
                v-if="alert.service"
                class="trigger-service"
              >{{ alert.service }}</span>
            </div>
          </div>
        </div>
      </div>
    </TfoCard>

    <!-- Triggered Alerts History -->
    <TfoDataTable
      :title="t('telemetry.traces.alerts.historyTitle')"
      :subtitle="t('telemetry.traces.alerts.historySubtitle')"
      icon="notification"
      :columns="alertColumns"
      :data="filteredTriggeredAlerts"
      :row-key="(row: TriggeredAlert) => row.id"
      :scroll-x="1200"
      striped
      exportable
      export-filename="trace-alerts"
      show-count
      :count-label="t('telemetry.traces.alerts.countLabel')"
      searchable
      :search-placeholder="t('telemetry.traces.alerts.searchPlaceholder')"
      :pagination="{
        ...alertPaginationConfig,
        itemCount: filteredTriggeredAlerts.length,
      }"
    />

    <!-- Alert Rule Create/Edit Modal (queryTarget: "traces") -->
    <AlertRuleFormModal
      v-model:show="showAlertModal"
      :rule="editingAlertRule"
      @save="handleModalSave"
    />
  </div>
</template>

<style scoped lang="scss">
.traces-alerts-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.rules-list {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &.rules-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }
}

.rule-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--n-color);
  transition: border-color 0.15s, opacity 0.15s;

  &:hover {
    border-color: var(--n-primary-color);
  }

  &.disabled {
    opacity: 0.6;
  }
}

.rule-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.rule-info {
  min-width: 0;
  flex: 1;
}

.rule-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.rule-name {
  font-weight: 600;
  font-size: 1rem;
  color: var(--n-text-color);
}

// .alert-severity-badge / .alert-signal-badge come from the shared global
// alert styles (_alerts-index.scss) — same as Logs Alerts. Do NOT redefine
// here so both signals render identically.

.rule-description {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--n-text-color-3);
}

.rule-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

// rule-details — mirror of the Logs Alerts reference (query = blue accent,
// conditions = purple accent, 28px colored icon tiles, hover slide).
.rule-details {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
}

.rule-query,
.rule-conditions {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.8125rem;
  color: var(--n-text-color-2);
  padding: 10px 12px;
  border-radius: 6px;
  border: 2px solid;
  background: var(--n-color);
  transition: all 0.2s ease;

  &:hover {
    transform: translateX(2px);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }

  code {
    font-family: monospace;
    padding: 2px 6px;
    background: var(--n-color-popover);
    border-radius: 4px;
    flex: 1;
  }
}

.rule-query {
  border-color: #3b82f6;
  border-left-width: 4px;
  background: linear-gradient(to right, rgba(59, 130, 246, 0.05), transparent);
}

.rule-conditions {
  border-color: #8b5cf6;
  border-left-width: 4px;
  background: linear-gradient(to right, rgba(139, 92, 246, 0.05), transparent);
}

.query-icon-wrapper,
.condition-icon-wrapper {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.query-icon-wrapper {
  background: rgba(59, 130, 246, 0.15);
  color: #3b82f6;
}

.condition-icon-wrapper {
  background: rgba(139, 92, 246, 0.15);
  color: #8b5cf6;
}

.detail-icon {
  font-size: 16px;
}

.rule-meta {
  display: flex;
  gap: 14px;
  font-size: 0.72rem;
  color: var(--text-tertiary);
}

.rule-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.rule-triggers {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.trigger-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.trigger-time {
  color: var(--text-tertiary);
}

.trigger-service {
  padding: 0 6px;
  border-radius: 4px;
  background: var(--bg-tertiary);
  font-size: 0.7rem;
}

// History table cell styles (deep — TfoDataTable internals)
:deep(.alert-name-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;

  .alert-name {
    font-weight: 600;
    font-size: 0.85rem;
    color: var(--text-primary);
  }

  .alert-message {
    font-size: 0.75rem;
    color: var(--text-tertiary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

:deep(.alert-service-tag) {
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--bg-tertiary);
  font-size: 0.75rem;
}
</style>
