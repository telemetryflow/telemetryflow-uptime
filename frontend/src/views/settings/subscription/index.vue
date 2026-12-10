<script setup lang="ts">
/**
 * Subscription Management View
 * TASK-10: Frontend view for Subscription module
 *
 * Features:
 * - View current subscription and plan
 * - Change plan
 * - View usage metrics
 * - View invoices
 */

import { h, ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import {
  TfoSelect,
  TfoCard,
  TfoSectionCard,
  TfoKeyValueGrid,
  createActionColumn,
  timeCell,
  type KeyValueItem,
} from "@/platform";
import {
  NButton,
  NTag,
  NModal,
  NText,
  NProgress,
  NSpace,
  NGrid,
  NGi,
  NAlert,
  NSpin,
  NResult,
  NTabs,
  NTabPane,
  useMessage,
  useDialog,
} from "naive-ui";

import type { DataTableColumns } from "naive-ui";
import InvoiceDetailDrawer from "./components/InvoiceDetailDrawer.vue";
import InvoicePreviewModal from "./components/InvoicePreviewModal.vue";
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import { subscriptionApi } from "@/api/subscription";
import { getApiErrorMessage } from "@/utils/api-error";
import type {
  Plan,
  Subscription,
  Usage,
  Invoice,
  PlanType,
  BillingCycle,
  UsageMetricType,
} from "@/types/subscription";
import {
  PLAN_TYPES,
  BILLING_CYCLES,
  SUBSCRIPTION_STATUS,
  USAGE_METRICS,
  INVOICE_STATUS,
  formatPrice,
  formatFeatureLimit,
  getUsageColor,
  canUpgrade,
} from "@/types/subscription";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { usePagination } from "@/composables/usePagination";
import { formatTimestamp } from "@/utils/format";

const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();
// ==================== DATA ====================

const plans = ref<Plan[]>([]);
const subscription = ref<Subscription | null>(null);
const usage = ref<Usage | null>(null);
const invoices = ref<Invoice[]>([]);
const loading = ref(false);
const plansLoading = ref(false);
const invoicesLoading = ref(false);
const activeSubTab = ref('overview');

const currentPlan = computed(() => {
  if (!subscription.value) return null;
  return plans.value.find((p) => p.id === subscription.value?.planId);
});

// ==================== STATISTICS ====================

// Stat cards from registry (SUB20001-SUB20004)
const statCards = useStatPanelsFromRegistry(
  ['SUB20001', 'SUB20002', 'SUB20003', 'SUB20004'],
  {
    SUB20001: computed(() => currentPlan.value?.name ?? '-'),
    SUB20002: computed(() => subscription.value ? SUBSCRIPTION_STATUS[subscription.value.status].label : '-'),
    SUB20003: computed(() => subscription.value ? BILLING_CYCLES[subscription.value.billingCycle].label : '-'),
    SUB20004: computed(() => subscription.value?.daysRemainingInPeriod ?? 0),
  },
  undefined,
  { sizeOverride: "default" },
);

// ==================== FETCH ====================

async function fetchPlans() {
  plansLoading.value = true;
  try {
    plans.value = await subscriptionApi.listPlans();
  } catch (error) {
    message.error(t("settings.subscription.messages.fetchPlansError"));
  } finally {
    plansLoading.value = false;
  }
}

async function fetchSubscription() {
  loading.value = true;
  try {
    subscription.value = await subscriptionApi.getSubscription();
  } catch (error) {
    message.error(t("settings.subscription.messages.fetchSubscriptionError"));
    console.error(error);
  } finally {
    loading.value = false;
  }
}

async function fetchUsage() {
  try {
    usage.value = await subscriptionApi.getUsage();
  } catch (error) {
    message.error(t("settings.subscription.messages.fetchUsageError"));
    console.error(error);
  }
}

async function fetchInvoices() {
  invoicesLoading.value = true;
  try {
    invoices.value = await subscriptionApi.listInvoices();
  } catch (error) {
    message.error(t("settings.subscription.messages.fetchInvoicesError"));
    console.error(error);
  } finally {
    invoicesLoading.value = false;
  }
}

// ==================== INVOICE PAGINATION & EXPORT ====================

const { paginationConfig: invoicePaginationConfig } = usePagination(10);

// Curated rows for the TfoDataTable CSV/JSON toolbar (formatted + labeled).
const invoiceExportRows = computed(() =>
  invoices.value.map((inv) => ({
    invoiceNumber: inv.invoiceNumber,
    status: INVOICE_STATUS[inv.status].label,
    total: inv.formattedTotal,
    periodStart: formatTimestamp(inv.periodStart),
    periodEnd: formatTimestamp(inv.periodEnd),
    dueDate: formatTimestamp(inv.dueDate),
    amountDue: inv.formattedAmountDue,
  })),
);

// ==================== INVOICE DETAIL DRAWER ====================

const showInvoiceDrawer = ref(false);
const selectedInvoice = ref<Invoice | null>(null);
const showInvoicePreview = ref(false);

function showInvoiceDetails(invoice: Invoice) {
  selectedInvoice.value = invoice;
  showInvoiceDrawer.value = true;
}

function handleInvoicePreview(invoice: Invoice) {
  selectedInvoice.value = invoice;
  showInvoicePreview.value = true;
}

onMounted(() => {
  fetchPlans();
  fetchSubscription();
  fetchUsage();
  fetchInvoices();
});

// ==================== USAGE METRICS ====================

// All 13 ClickHouse data-volume metrics in the same order as Retention Statistics page.
// Keys are uppercase (matching usage.metrics keys from the backend controller).
// Plan feature codes are lowercase (e.g. "metric_data_points") so lookup uses key.toLowerCase().
const RETENTION_METRIC_ORDER: UsageMetricType[] = [
  'METRIC_DATA_POINTS'       as UsageMetricType,
  'LOG_INGESTION_GB'         as UsageMetricType,
  'TRACE_SPANS'              as UsageMetricType,
  'EXEMPLARS'                as UsageMetricType,
  'UPTIME_CHECKS'            as UsageMetricType,
  'AUDIT_LOGS'               as UsageMetricType,
  'KUBERNETES_METRICS'       as UsageMetricType,
  'LLM_USAGE'                as UsageMetricType,
  'NETWORK_MAP_CONNECTIONS'  as UsageMetricType,
  'NETWORK_MAP_TRAFFIC'      as UsageMetricType,
  'SERVICE_MAP_METRICS'      as UsageMetricType,
  'SIGNAL_CORRELATIONS'      as UsageMetricType,
  'VM_METRICS'               as UsageMetricType,
];

const usageMetrics = computed(() => {
  if (!usage.value || !currentPlan.value) return [];

  // Build feature limits map: code → { limit, unit }
  // Store unit so we can skip "enabled" toggles (e.g. audit_logs: {limit:1, unit:"enabled"})
  // which are feature flags, not data-volume quotas.
  const featureMap: Record<string, { limit: number | undefined; unit: string }> = {};
  currentPlan.value.features.forEach((f) => {
    featureMap[f.code] = { limit: f.limit ?? undefined, unit: f.unit ?? '' };
  });

  return RETENTION_METRIC_ORDER
    .filter((key) => key in usage.value!.metrics)
    .map((key) => {
      const value = (usage.value!.metrics as Record<string, number>)[key] ?? 0;
      const feature = featureMap[key.toLowerCase()];
      // Skip feature toggles (unit="enabled" or limit=1 with no meaningful volume cap)
      // These are boolean flags seeded as limit=1, not data quotas.
      const isToggle = feature?.unit === 'enabled';
      const rawLimit = isToggle ? undefined : feature?.limit;
      // Treat -1 and null/undefined as unlimited
      const limit = (rawLimit === -1 || rawLimit === undefined) ? undefined : rawLimit;
      const percentUsed = limit && limit > 0 ? (value / limit) * 100 : 0;
      return {
        type: key,
        current: value,
        limit,
        percentUsed: Math.min(percentUsed, 100),
      };
    });
});

// ==================== INVOICE COLUMNS ====================

const invoiceColumns = computed<DataTableColumns<Invoice>>(() => [
  {
    title: t("settings.subscription.table.invoice"),
    subtitle: t("settings.subscription.table.invoiceSub"),
    key: "invoiceNumber",
    width: 180,
    sorter: "default",
    render(row) {
      return h(NText, { strong: true, code: true, style: "font-size: 13px" }, { default: () => row.invoiceNumber });
    },
  },
  {
    title: t("settings.subscription.table.status"),
    subtitle: t("settings.subscription.table.statusSub"),
    key: "status",
    width: 110,
    sorter: "default",
    render(row) {
      const statusInfo = INVOICE_STATUS[row.status];
      return h(
        NTag,
        { type: statusInfo.color as "success" | "warning" | "error" | "default", size: "small" },
        { default: () => statusInfo.label }
      );
    },
  },
  {
    title: t("settings.subscription.table.amount"),
    subtitle: t("settings.subscription.table.amountSub"),
    key: "total",
    width: 150,
    sorter: (a, b) => a.total - b.total,
    render(row) {
      return h(NText, { strong: true }, { default: () => row.formattedTotal });
    },
  },
  {
    title: t("settings.subscription.table.period"),
    subtitle: t("settings.subscription.table.periodSub"),
    key: "periodStart",
    minWidth: 220,
    sorter: (a, b) => a.periodStart - b.periodStart,
    render(row) {
      return h("span", { class: "tfo-time-cell" }, `${formatTimestamp(row.periodStart).slice(0, 10)} - ${formatTimestamp(row.periodEnd).slice(0, 10)}`);
    },
  },
  {
    title: t("settings.subscription.table.dueDate"),
    subtitle: t("settings.subscription.table.dueDateSub"),
    key: "dueDate",
    width: 180,
    sorter: (a, b) => a.dueDate - b.dueDate,
    render(row) {
      return timeCell(row.dueDate);
    },
  },
  // Standard right-pinned action column. Up to 3 row actions (view + conditional
  // download/open) — with >2 the builder renders the ⋮ overflow dropdown.
  createActionColumn<Invoice>(
    [
      { key: "view", icon: "magnify", label: t("settings.subscription.actions.viewDetails") },
      { key: "download", icon: "download", label: t("settings.subscription.actions.downloadPdf") },
      { key: "open", icon: "launch", label: t("settings.subscription.actions.openInvoice") },
    ],
    (key, row) => {
      switch (key) {
        case "view":
          showInvoiceDetails(row);
          break;
        case "download":
          if (row.pdfUrl) window.open(row.pdfUrl, "_blank");
          break;
        case "open":
          if (row.hostedInvoiceUrl) window.open(row.hostedInvoiceUrl, "_blank");
          break;
      }
    },
    { title: t("settings.subscription.table.actions") },
  ),
]);

// ==================== CHANGE PLAN ====================

const showChangePlanModal = ref(false);
const changePlanLoading = ref(false);
const selectedPlanType = ref<PlanType | null>(null);
const selectedBillingCycle = ref<BillingCycle>("MONTHLY");

function openChangePlanModal() {
  selectedPlanType.value = subscription.value?.planType || null;
  selectedBillingCycle.value = subscription.value?.billingCycle || "MONTHLY";
  showChangePlanModal.value = true;
}

async function handleChangePlan() {
  if (!selectedPlanType.value) return;

  changePlanLoading.value = true;
  try {
    await subscriptionApi.changePlan({
      planType: selectedPlanType.value,
      billingCycle: selectedBillingCycle.value,
    });
    message.success(t("settings.subscription.messages.changePlanSuccess"));
    showChangePlanModal.value = false;
    fetchSubscription();
  } catch (error: any) {
    const detail = getApiErrorMessage(
      error,
      t("settings.subscription.messages.changePlanError"),
    );
    message.error(detail);
    console.error("[changePlan]", error?.response?.data ?? error);
  } finally {
    changePlanLoading.value = false;
  }
}

// ==================== ACTIONS ====================

async function handleCancelSubscription() {
  dialog.warning({
    title: t("settings.subscription.cancelDialog.title"),
    content: t("settings.subscription.cancelDialog.content"),
    positiveText: t("settings.subscription.cancelDialog.confirm"),
    negativeText: t("settings.subscription.cancelDialog.keep"),
    onPositiveClick: async () => {
      try {
        await subscriptionApi.cancelSubscription();
        message.success(t("settings.subscription.messages.cancelSuccess"));
        fetchSubscription();
      } catch (error) {
        message.error(t("settings.subscription.messages.cancelError"));
        console.error(error);
      }
    },
  });
}

async function handleReactivateSubscription() {
  try {
    await subscriptionApi.reactivateSubscription();
    message.success(t("settings.subscription.messages.reactivateSuccess"));
    fetchSubscription();
  } catch (error) {
    message.error(t("settings.subscription.messages.reactivateError"));
    console.error(error);
  }
}

async function handlePauseSubscription() {
  try {
    await subscriptionApi.pauseSubscription();
    message.success(t("settings.subscription.messages.pauseSuccess"));
    fetchSubscription();
  } catch (error) {
    message.error(t("settings.subscription.messages.pauseError"));
    console.error(error);
  }
}

async function handleResumeSubscription() {
  try {
    await subscriptionApi.resumeSubscription();
    message.success(t("settings.subscription.messages.resumeSuccess"));
    fetchSubscription();
  } catch (error) {
    message.error(t("settings.subscription.messages.resumeError"));
    console.error(error);
  }
}

// ==================== HELPERS ====================

const planOptions = computed(() =>
  plans.value
    .filter((p) => p.isActive)
    .map((p) => ({
      label: `${p.name} - ${formatPrice(p.monthlyPrice)}/mo`,
      value: p.type,
    }))
);

const billingCycleOptions = computed(() => [
  { label: t("settings.subscription.billingMonthly"), value: "MONTHLY" as BillingCycle },
  { label: t("settings.subscription.billingYearly"), value: "YEARLY" as BillingCycle },
]);

function getSelectedPlanPrice(): string {
  const plan = plans.value.find((p) => p.type === selectedPlanType.value);
  if (!plan) return "$0.00";
  const price = selectedBillingCycle.value === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice;
  const period = selectedBillingCycle.value === "YEARLY" ? "/year" : "/month";
  return `${formatPrice(price)}${period}`;
}

// ==================== KEY/VALUE GRID + VERTICAL TABS ====================

// Current subscription details rendered via TfoKeyValueGrid (replaces NDescriptions).
const subscriptionItems = computed<KeyValueItem[]>(() => {
  if (!subscription.value || !currentPlan.value) return [];
  const sub = subscription.value;
  const fmtShort = (ts: number) => formatTimestamp(ts).slice(0, 10);
  const items: KeyValueItem[] = [
    {
      label: t('settings.subscription.plan'),
      value: currentPlan.value!.name,
      icon: PLAN_TYPES[sub.planType].icon,
    },
    {
      label: t('settings.subscription.billingCycle'),
      value: BILLING_CYCLES[sub.billingCycle].label,
    },
    {
      label: t('settings.subscription.currentPeriod'),
      value: `${fmtShort(sub.currentPeriodStart)} - ${fmtShort(sub.currentPeriodEnd)}`,
    },
    {
      label: t('settings.subscription.daysRemaining'),
      value: t('settings.subscription.daysValue', { n: sub.daysRemainingInPeriod }),
    },
  ];
  if (sub.isTrialing && sub.trialEnd !== undefined) {
    items.push({
      label: t('settings.subscription.trialEnds'),
      value: `${fmtShort(sub.trialEnd)} (${t('settings.subscription.daysLeft', { n: sub.daysRemainingInTrial })})`,
    });
  }
  return items;
});
</script>

<template>
  <div class="page subscription-view">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.subscription.title')"
      icon="money"
      :subtitle="t('page.subscription.subtitle')"
    >
      <template #actions>
        <NButton
          type="primary"
          :disabled="!subscription"
          @click="openChangePlanModal"
        >
          <template #icon>
            <TfoIcon icon="carbon:upgrade" />
          </template>
          {{ t('settings.subscription.actions.changePlan') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Loading State -->
    <NSpin :show="loading && !subscription">
      <!-- Statistics Cards -->
      <div
        v-if="subscription"
        class="grid grid--stats"
      >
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

      <!-- Tabs -->
      <NTabs
        v-model:value="activeSubTab"
        type="segment"
        animated
        class="main-tabs"
      >
        <NTabPane name="overview">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:dashboard"
                class="tab-icon"
              />
              <span>{{ t('settings.subscription.tabs.overview') }}</span>
            </div>
          </template>
          <NGrid
            :cols="2"
            :x-gap="16"
            :y-gap="16"
          >
            <!-- Current Subscription -->
            <NGi>
              <TfoCard :title="t('settings.subscription.currentSubscription')">
                <template #actions>
                  <NTag
                    v-if="subscription"
                    :type="(SUBSCRIPTION_STATUS[subscription.status].color as 'success' | 'warning' | 'error' | 'default')"
                  >
                    {{ SUBSCRIPTION_STATUS[subscription.status].label }}
                  </NTag>
                </template>

                <TfoKeyValueGrid
                  v-if="subscription && currentPlan"
                  :items="subscriptionItems"
                  :columns="2"
                />

                <NResult
                  v-else
                  status="info"
                  :title="t('settings.subscription.noSubscription')"
                  :description="t('settings.subscription.noSubscriptionDesc')"
                />

                <template #foot>
                  <NSpace>
                    <NButton
                      v-if="subscription?.cancelAtPeriodEnd"
                      type="success"
                      @click="handleReactivateSubscription"
                    >
                      {{ t('settings.subscription.actions.reactivate') }}
                    </NButton>
                    <NButton
                      v-else-if="subscription?.status === 'PAUSED'"
                      type="success"
                      @click="handleResumeSubscription"
                    >
                      {{ t('settings.subscription.actions.resume') }}
                    </NButton>
                    <template v-else-if="subscription?.isActive">
                      <NButton
                        type="primary"
                        ghost
                        @click="handlePauseSubscription"
                      >
                        {{ t('settings.subscription.actions.pause') }}
                      </NButton>
                      <NButton
                        type="error"
                        @click="handleCancelSubscription"
                      >
                        {{ t('settings.subscription.actions.cancel') }}
                      </NButton>
                    </template>
                  </NSpace>
                </template>
              </TfoCard>
            </NGi>

            <!-- Plan Features -->
            <NGi>
              <TfoCard :title="t('settings.subscription.planFeatures')">
                <div
                  v-if="currentPlan"
                  class="features-list"
                >
                  <div
                    v-for="feature in currentPlan.features"
                    :key="feature.code"
                    class="feature-item"
                  >
                    <TfoIcon
                      icon="carbon:checkmark-filled"
                      class="feature-icon"
                    />
                    <span class="feature-name">{{ feature.name }}</span>
                    <span class="feature-limit">
                      {{ formatFeatureLimit(feature.limit) }}
                      <span
                        v-if="feature.unit"
                        class="feature-unit"
                      >{{ feature.unit }}</span>
                    </span>
                  </div>
                </div>
                <NResult
                  v-else
                  status="info"
                  :title="t('settings.subscription.noPlan')"
                  :description="t('settings.subscription.noPlanDesc')"
                />
              </TfoCard>
            </NGi>
          </NGrid>
        </NTabPane>

        <NTabPane name="usage">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:meter"
                class="tab-icon"
              />
              <span>{{ t('settings.subscription.tabs.usage') }}</span>
            </div>
          </template>
          <TfoSectionCard :title="t('settings.subscription.tabs.usage')">
            <NAlert
              v-if="usage"
              type="info"
              style="margin-bottom: 16px"
            >
              {{ t('settings.subscription.usageResetsOn') }}
              {{ formatTimestamp(usage.periodEnd).slice(0, 10) }}
              {{ t('settings.subscription.daysRemainingText', { n: usage.daysRemaining }) }}
            </NAlert>

            <NGrid
              :cols="2"
              :x-gap="16"
              :y-gap="16"
            >
              <NGi
                v-for="metric in usageMetrics"
                :key="metric.type"
              >
                <TfoCard>
                  <NSpace
                    align="center"
                    :size="8"
                    style="margin-bottom: 8px"
                  >
                    <TfoIcon
                      :icon="USAGE_METRICS[metric.type].icon"
                      style="font-size: 20px"
                    />
                    <NText strong>
                      {{ USAGE_METRICS[metric.type].label }}
                    </NText>
                  </NSpace>
                  <NProgress
                    :percentage="metric.percentUsed"
                    :status="(getUsageColor(metric.percentUsed) as 'success' | 'warning' | 'error')"
                    :show-indicator="true"
                  />
                  <NSpace
                    justify="space-between"
                    style="margin-top: 8px"
                  >
                    <NText depth="3">
                      {{ metric.current.toLocaleString() }} / {{ metric.limit ? metric.limit.toLocaleString() :
                        t('settings.subscription.unlimited')
                      }}
                    </NText>
                    <NText :type="(getUsageColor(metric.percentUsed) as 'success' | 'warning' | 'error')">
                      {{ metric.percentUsed.toFixed(1) }}%
                    </NText>
                  </NSpace>
                </TfoCard>
              </NGi>
            </NGrid>

            <NResult
              v-if="!usageMetrics.length"
              status="info"
              :title="t('settings.subscription.noUsageData')"
              :description="t('settings.subscription.noUsageDataDesc')"
            />
          </TfoSectionCard>
        </NTabPane>

        <NTabPane name="invoices">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:receipt"
                class="tab-icon"
              />
              <span>{{ t('settings.subscription.tabs.invoices') }}</span>
            </div>
          </template>
          <!-- datatableId: SUB30001 — standard TfoDataTable toolbar (title/icon/
               search/export/count) instead of the hand-rolled section header. -->
          <TfoDataTable
            :columns="invoiceColumns"
            :data="invoices"
            :loading="invoicesLoading"
            :row-key="(row: Invoice) => row.id"
            :title="t('settings.subscription.invoiceRecords')"
            icon="carbon:receipt"
            :page-size="invoicePaginationConfig.pageSize"
            :page-sizes="invoicePaginationConfig.pageSizes"
            :scroll-x="960"
            searchable
            :search-placeholder="t('settings.subscription.searchInvoices')"
            exportable
            export-filename="invoices"
            :export-data="invoiceExportRows"
            show-count
            :count-label="t('settings.subscription.table.countLabel')"
            :bordered="false"
            size="small"
          />

          <NResult
            v-if="!invoices.length && !invoicesLoading"
            status="info"
            :title="t('settings.subscription.noInvoices')"
            :description="t('settings.subscription.noInvoicesDesc')"
          />
        </NTabPane>

        <NTabPane name="plans">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:catalog"
                class="tab-icon"
              />
              <span>{{ t('settings.subscription.tabs.plans') }}</span>
            </div>
          </template>
          <NGrid
            :cols="24"
            :x-gap="16"
            :y-gap="16"
            responsive="screen"
            item-responsive
          >
            <NGi
              v-for="plan in plans"
              :key="plan.id"
              span="24 m:12 l:8 xl:6"
            >
              <TfoCard :class="['plan-card', { 'plan-card--current': plan.type === subscription?.planType }]">
                <template #title>
                  <NSpace align="center">
                    <TfoIcon
                      :icon="PLAN_TYPES[plan.type].icon"
                      style="font-size: 24px"
                    />
                    <div>
                      <NText
                        strong
                        style="font-size: 18px"
                      >
                        {{ plan.name }}
                      </NText>
                      <NTag
                        v-if="plan.type === subscription?.planType"
                        type="success"
                        size="small"
                        style="margin-left: 8px"
                      >
                        {{ t('settings.subscription.current') }}
                      </NTag>
                    </div>
                  </NSpace>
                </template>

                <div class="plan-price">
                  <span class="price-amount">{{ formatPrice(plan.monthlyPrice) }}</span>
                  <span class="price-period">{{ t('settings.subscription.perMonth') }}</span>
                </div>

                <NText
                  depth="3"
                  style="display: block; margin-bottom: 16px"
                >
                  {{ plan.description }}
                </NText>

                <div class="plan-features">
                  <div
                    v-for="feature in plan.features.slice(0, 6)"
                    :key="feature.code"
                    class="plan-feature"
                  >
                    <TfoIcon
                      icon="carbon:checkmark"
                      class="feature-check"
                    />
                    {{ feature.name }}: {{ formatFeatureLimit(feature.limit) }}
                  </div>
                  <NText
                    v-if="plan.features.length > 6"
                    depth="3"
                  >
                    {{ t('settings.subscription.moreFeatures', { n: plan.features.length - 6 }) }}
                  </NText>
                </div>

                <template #foot>
                  <NButton
                    v-if="plan.type !== subscription?.planType"
                    :type="canUpgrade(subscription?.planType || 'FREE', plan.type) ? 'primary' : 'default'"
                    block
                    @click="() => { selectedPlanType = plan.type; showChangePlanModal = true; }"
                  >
                    {{ canUpgrade(subscription?.planType || 'FREE', plan.type) ? t('settings.subscription.actions.upgrade') : t('settings.subscription.actions.downgrade') }}
                  </NButton>
                  <NButton
                    v-else
                    disabled
                    block
                  >
                    {{ t('settings.subscription.currentPlan') }}
                  </NButton>
                </template>
              </TfoCard>
            </NGi>
          </NGrid>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- Invoice Detail Drawer -->
    <InvoiceDetailDrawer
      v-model:show="showInvoiceDrawer"
      :invoice="selectedInvoice"
      @preview="handleInvoicePreview"
    />

    <!-- Invoice Preview Modal -->
    <InvoicePreviewModal
      v-model:show="showInvoicePreview"
      :invoice="selectedInvoice"
    />

    <!-- Change Plan Modal -->
    <NModal
      v-model:show="showChangePlanModal"
      preset="card"
      :title="t('settings.subscription.actions.changePlan')"
      style="width: 500px"
    >
      <NSpace
        vertical
        :size="16"
      >
        <div>
          <NText
            depth="3"
            style="display: block; margin-bottom: 8px"
          >
            {{ t('settings.subscription.selectPlan') }}
          </NText>
          <TfoSelect
            v-model:value="selectedPlanType"
            :options="planOptions"
            :placeholder="t('settings.subscription.selectPlanPlaceholder')"
          />
        </div>

        <div>
          <NText
            depth="3"
            style="display: block; margin-bottom: 8px"
          >
            {{ t('settings.subscription.billingCycle') }}
          </NText>
          <TfoSelect
            v-model:value="selectedBillingCycle"
            :options="billingCycleOptions"
          />
        </div>

        <TfoCard>
          <NSpace justify="space-between">
            <NText>{{ t('settings.subscription.newPrice') }}</NText>
            <NText
              strong
              style="font-size: 20px"
            >
              {{ getSelectedPlanPrice() }}
            </NText>
          </NSpace>
        </TfoCard>

        <NAlert type="info">
          {{ t('settings.subscription.changeEffectNote') }}
        </NAlert>
      </NSpace>

      <template #footer>
        <div class="tfo-modal-footer">
          <NButton
            type="primary"
            ghost
            @click="showChangePlanModal = false"
          >
            {{ t('common.cancel') }}
          </NButton>
          <NButton
            type="primary"
            :loading="changePlanLoading"
            :disabled="!selectedPlanType || selectedPlanType === subscription?.planType"
            @click="handleChangePlan"
          >
            {{ t('settings.subscription.actions.confirmChange') }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/subscription/index.scss"></style>